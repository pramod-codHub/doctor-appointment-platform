
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";

import axios from "axios";
import * as SecureStore from "expo-secure-store";
import DateTimePicker from "@react-native-community/datetimepicker";
import API_BASE_URL from "../config/api";

type AppointmentStatus =
    | "pending"
    | "approved"
    | "rejected"
    | "cancelled";

type FilterStatus = "all" | AppointmentStatus;

interface Appointment {
    _id: string;
    patient: {
        name: string;
        mobile: string;
    };
    clinic: {
        name: string;
        city: string;
    };
    appointmentDate: string;
    startTime: string;
    endTime: string;
    status: AppointmentStatus;
    reason?: string;
}

const FILTERS: FilterStatus[] = [
    "all",
    "pending",
    "approved",
    "rejected",
    "cancelled",
];

export default function AppointmentsScreen() {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [selectedStatus, setSelectedStatus] = useState<FilterStatus>("all");
    const [appointmentDate, setAppointmentDate] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [dateInput, setDateInput] = useState("");
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [selectedDate, setSelectedDate] = useState<Date | undefined>();

    const loadAppointments = useCallback(async () => {
        try {
            const token = await SecureStore.getItemAsync("doctorAuthToken");

            if (!token) {
                Alert.alert("Login required", "Please log in again.");
                return;
            }

            const params: Record<string, string | number> = {
                page,
                limit: 10,
            };

            if (selectedStatus !== "all") {
                params.status = selectedStatus;
            }

            if (appointmentDate.trim()) {
                params.appointmentDate = appointmentDate.trim();
            }

            const response = await axios.get(
                `${API_BASE_URL}/appointments/doctor`,
                {
                    params,
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setAppointments(response.data.appointments || []);
            setTotalPages(response.data.totalPages || 1);
        } catch (error) {
            console.error("Appointments loading error:", error);

            const message = axios.isAxiosError(error)
                ? error.response?.data?.message
                : undefined;

            Alert.alert(
                "Error",
                message || "Unable to load appointments."
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [page, selectedStatus, appointmentDate]);

    const formatApiDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    };

    const handleDatePickerChange = (
        event: { type: string },
        date?: Date
    ) => {
        setShowDatePicker(false);

        if (event.type === "set" && date) {
            setSelectedDate(date);
            handleDateChange(formatApiDate(date));
        }
    };

    useEffect(() => {
        loadAppointments();
    }, [loadAppointments]);

    const handleRefresh = () => {
        setRefreshing(true);
        loadAppointments();
    };

    const handleStatusFilter = (status: FilterStatus) => {
        setPage(1);
        setSelectedStatus(status);
    };

    const handleDateChange = (value: string) => {
        setPage(1);
        setAppointmentDate(value);
    };

    const formatDate = (date: string) => {
        const [year, month, day] = date.slice(0, 10).split("-");

        return `${day}-${month}-${year}`;
    };

    const updateAppointmentStatus = (
        appointmentId: string,
        action: "approve" | "reject"
    ) => {
        const actionText = action === "approve" ? "approve" : "reject";

        Alert.alert(
            `${actionText.charAt(0).toUpperCase()}${actionText.slice(1)} Appointment`,
            `Are you sure you want to ${actionText} this appointment?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Confirm",
                    onPress: async () => {
                        try {
                            setUpdatingId(appointmentId);

                            const token = await SecureStore.getItemAsync(
                                "doctorAuthToken"
                            );

                            if (!token) {
                                Alert.alert("Login required", "Please log in again.");
                                return;
                            }

                            const response = await axios.patch(
                                `${API_BASE_URL}/appointments/${appointmentId}/${action}`,
                                {},
                                {
                                    headers: {
                                        Authorization: `Bearer ${token}`,
                                    },
                                }
                            );

                            Alert.alert("Success", response.data.message);
                            await loadAppointments();
                        } catch (error) {
                            console.error("Status update error:", error);

                            const message = axios.isAxiosError(error)
                                ? error.response?.data?.message
                                : undefined;

                            Alert.alert(
                                "Error",
                                message || "Unable to update appointment."
                            );
                        } finally {
                            setUpdatingId(null);
                        }
                    },
                },
            ]
        );
    };

    const getStatusColor = (status: AppointmentStatus) => {
        switch (status) {
            case "approved":
                return "text-green-700 bg-green-100";
            case "pending":
                return "text-orange-700 bg-orange-100";
            case "rejected":
                return "text-red-700 bg-red-100";
            case "cancelled":
                return "text-gray-700 bg-gray-200";
        }
    };

    const renderAppointment = ({ item }: { item: Appointment }) => (
        <View className="mb-3 rounded-xl bg-white p-4">
            <View className="flex-row items-center justify-between">
                <Text className="flex-1 text-lg font-bold text-gray-900">
                    {item.patient?.name || "Patient"}
                </Text>

                <View className={`rounded-full px-3 py-1 ${getStatusColor(item.status)}`}>
                    <Text className="text-xs font-bold">
                        {item.status.toUpperCase()}
                    </Text>
                </View>
            </View>

            <Text className="mt-2 text-gray-600">
                Mobile: {item.patient?.mobile || "N/A"}
            </Text>

            <Text className="mt-2 text-gray-600">
                Date: {formatDate(item.appointmentDate)}
            </Text>

            <Text className="mt-1 text-gray-600">
                Time: {item.startTime} - {item.endTime}
            </Text>

            <Text className="mt-1 text-gray-600">
                Clinic: {item.clinic?.name || "N/A"}
                {item.clinic?.city ? `, ${item.clinic.city}` : ""}
            </Text>

            {item.reason ? (
                <Text className="mt-1 text-gray-600">
                    Reason: {item.reason}
                </Text>
            ) : null}

            {item.status === "pending" && (
                <View className="mt-4 flex-row gap-3">
                    <Pressable
                        disabled={updatingId === item._id}
                        onPress={() =>
                            updateAppointmentStatus(item._id, "approve")
                        }
                        className="flex-1 rounded-lg bg-green-600 p-3"
                    >
                        <Text className="text-center font-bold text-white">
                            {updatingId === item._id ? "Please wait..." : "Approve"}
                        </Text>
                    </Pressable>

                    <Pressable
                        disabled={updatingId === item._id}
                        onPress={() =>
                            updateAppointmentStatus(item._id, "reject")
                        }
                        className="flex-1 rounded-lg bg-red-600 p-3"
                    >
                        <Text className="text-center font-bold text-white">
                            Reject
                        </Text>
                    </Pressable>
                </View>
            )}
        </View>
    );

    return (
        <View className="flex-1 bg-gray-100 px-4 pt-4">
            <Text className="mb-1 text-2xl font-bold text-gray-900">
                Appointments
            </Text>

            <Text className="mb-4 text-sm text-gray-500">
                Manage all your patient appointments
            </Text>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="mb-4 max-h-11"
            >
                <View className="flex-row gap-2">
                    {FILTERS.map((status) => (
                        <Pressable
                            key={status}
                            onPress={() => handleStatusFilter(status)}
                            className={`rounded-full px-4 py-2 ${selectedStatus === status
                                ? "bg-blue-600"
                                : "bg-white"
                                }`}
                        >
                            <Text
                                className={`font-semibold capitalize ${selectedStatus === status
                                    ? "text-white"
                                    : "text-gray-700"
                                    }`}
                            >
                                {status}
                            </Text>
                        </Pressable>
                    ))}
                </View>
            </ScrollView>

            <View className="mb-4">
                <Pressable
                    onPress={() => setShowDatePicker(true)}
                    className="flex-row items-center justify-between rounded-xl border border-gray-300 bg-white px-4 py-3"
                >
                    <View>
                        <Text className="text-xs text-gray-500">
                            Filter by appointment date
                        </Text>

                        <Text className="mt-1 font-semibold text-gray-800">
                            {selectedDate
                                ? selectedDate.toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                })
                                : "Select appointment date"}
                        </Text>
                    </View>

                    <Text className="text-lg">📅</Text>
                </Pressable>

                {selectedDate && (
                    <Pressable
                        onPress={() => {
                            setSelectedDate(undefined);
                            handleDateChange("");
                        }}
                        className="mt-2 self-end"
                    >
                        <Text className="font-semibold text-blue-600">
                            Clear date filter
                        </Text>
                    </Pressable>
                )}

                {showDatePicker && (
                    <DateTimePicker
                        value={selectedDate || new Date()}
                        mode="date"
                        display="default"
                        onChange={handleDatePickerChange}
                    />
                )}
            </View>

            {loading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color="#2563EB" />
                    <Text className="mt-3 text-gray-600">
                        Loading appointments...
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={appointments}
                    keyExtractor={(item) => item._id}
                    renderItem={renderAppointment}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={handleRefresh}
                        />
                    }
                    ListEmptyComponent={
                        <Text className="mt-10 text-center text-gray-500">
                            No appointments found.
                        </Text>
                    }
                    ListFooterComponent={
                        appointments.length > 0 ? (
                            <View className="mb-6 flex-row items-center justify-between">
                                <Pressable
                                    disabled={page <= 1}
                                    onPress={() => setPage((current) => current - 1)}
                                    className={`rounded-lg px-4 py-2 ${page <= 1 ? "bg-gray-300" : "bg-blue-600"
                                        }`}
                                >
                                    <Text className="font-semibold text-white">
                                        Previous
                                    </Text>
                                </Pressable>

                                <Text className="text-gray-600">
                                    Page {page} of {totalPages}
                                </Text>

                                <Pressable
                                    disabled={page >= totalPages}
                                    onPress={() => setPage((current) => current + 1)}
                                    className={`rounded-lg px-4 py-2 ${page >= totalPages ? "bg-gray-300" : "bg-blue-600"
                                        }`}
                                >
                                    <Text className="font-semibold text-white">
                                        Next
                                    </Text>
                                </Pressable>
                            </View>
                        ) : null
                    }
                />
            )}
        </View>
    );
}
