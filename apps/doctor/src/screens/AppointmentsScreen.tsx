
import { useCallback, useEffect, useState, ComponentProps } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    LayoutAnimation,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    UIManager,
    View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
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
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [selectedDate, setSelectedDate] = useState<Date | undefined>();

    if (
        Platform.OS === "android" &&
        UIManager.setLayoutAnimationEnabledExperimental
    ) {
        UIManager.setLayoutAnimationEnabledExperimental(true);
    }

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

    type DatePickerChangeHandler = NonNullable<
        ComponentProps<typeof DateTimePicker>["onValueChange"]
    >;

    const handleDatePickerChange: DatePickerChangeHandler = (_event, date) => {
        setShowDatePicker(false);

        if (date) {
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

    const animateLayout = () => {
        LayoutAnimation.configureNext(
            LayoutAnimation.Presets.easeInEaseOut
        );
    };

    const handleStatusFilter = (status: FilterStatus) => {
        animateLayout();
        setPage(1);
        setSelectedStatus(status);
    };

    const handleDateChange = (value: string) => {
        animateLayout();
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



    const getStatusStyle = (status: AppointmentStatus) => {
        switch (status) {
            case "approved":
                return {
                    background: "bg-green-50",
                    text: "text-green-700",
                    icon: "checkmark-circle" as const,
                };
            case "pending":
                return {
                    background: "bg-orange-50",
                    text: "text-orange-700",
                    icon: "time" as const,
                };
            case "rejected":
                return {
                    background: "bg-red-50",
                    text: "text-red-700",
                    icon: "close-circle" as const,
                };
            case "cancelled":
                return {
                    background: "bg-gray-100",
                    text: "text-gray-600",
                    icon: "ban" as const,
                };
        }
    };

    const renderAppointment = ({ item }: { item: Appointment }) => {
        const statusStyle = getStatusStyle(item.status);

        return (
            <View
                className="mb-4 rounded-3xl border border-white bg-white p-4"
                style={{
                    elevation: 4,
                    shadowColor: "#64748B",
                    shadowOpacity: 0.09,
                    shadowRadius: 9,
                    shadowOffset: { width: 0, height: 3 },
                }}
            >
                {/* Patient and status */}
                <View className="flex-row items-center justify-between">
                    <View className="flex-1 flex-row items-center">
                        <View className="mr-3 h-12 w-12 items-center justify-center rounded-2xl bg-blue-50">
                            <Ionicons
                                name="person-outline"
                                size={24}
                                color="#2563EB"
                            />
                        </View>

                        <View className="flex-1">
                            <Text className="text-base font-bold text-gray-900">
                                {item.patient?.name || "Patient"}
                            </Text>

                            <Text className="mt-1 text-xs text-gray-500">
                                {item.patient?.mobile || "N/A"}
                            </Text>
                        </View>
                    </View>

                    <View className={`flex-row items-center rounded-full px-3 py-2 ${statusStyle.background}`}>
                        <Ionicons
                            name={statusStyle.icon}
                            size={13}
                            color={
                                item.status === "approved" ? "#15803D" :
                                    item.status === "pending" ? "#C2410C" :
                                        item.status === "rejected" ? "#B91C1C" :
                                            "#4B5563"
                            }
                        />
                        <Text className={`ml-1 text-[10px] font-bold uppercase ${statusStyle.text}`}>
                            {item.status}
                        </Text>
                    </View>
                </View>

                <View className="my-4 h-px bg-gray-100" />

                {/* Appointment details */}
                <View className="flex-row gap-3">
                    <View className="flex-1 rounded-2xl bg-blue-50 p-3">
                        <Ionicons
                            name="calendar-outline"
                            size={19}
                            color="#2563EB"
                        />
                        <Text className="mt-2 text-xs text-gray-500">
                            Appointment Date
                        </Text>
                        <Text className="mt-1 text-sm font-bold text-gray-800">
                            {formatDate(item.appointmentDate)}
                        </Text>
                    </View>

                    <View className="flex-1 rounded-2xl bg-purple-50 p-3">
                        <Ionicons
                            name="time-outline"
                            size={19}
                            color="#9333EA"
                        />
                        <Text className="mt-2 text-xs text-gray-500">
                            Appointment Time
                        </Text>
                        <Text className="mt-1 text-sm font-bold text-gray-800">
                            {item.startTime} - {item.endTime}
                        </Text>
                    </View>
                </View>

                {/* Clinic */}
                <View className="mt-4 flex-row items-center">
                    <View className="h-9 w-9 items-center justify-center rounded-xl bg-gray-100">
                        <Ionicons
                            name="location-outline"
                            size={19}
                            color="#64748B"
                        />
                    </View>

                    <View className="ml-3 flex-1">
                        <Text className="text-xs text-gray-500">
                            Clinic
                        </Text>
                        <Text className="mt-1 font-semibold text-gray-800">
                            {item.clinic?.name || "N/A"}
                            {item.clinic?.city ? `, ${item.clinic.city}` : ""}
                        </Text>
                    </View>
                </View>

                {item.reason ? (
                    <View className="mt-3 rounded-xl bg-gray-50 p-3">
                        <Text className="text-xs font-semibold text-gray-500">
                            Reason
                        </Text>
                        <Text className="mt-1 text-sm text-gray-700">
                            {item.reason}
                        </Text>
                    </View>
                ) : null}

                {/* Approve and Reject */}
                {item.status === "pending" && (
                    <View className="mt-4 flex-row gap-3">
                        <Pressable
                            disabled={updatingId === item._id}
                            onPress={() =>
                                updateAppointmentStatus(item._id, "approve")
                            }
                            className="flex-1 flex-row items-center justify-center rounded-xl bg-green-600 py-3"
                        >
                            <Ionicons
                                name="checkmark"
                                size={18}
                                color="white"
                            />
                            <Text className="ml-1 font-bold text-white">
                                {updatingId === item._id ? "Please wait..." : "Approve"}
                            </Text>
                        </Pressable>

                        <Pressable
                            disabled={updatingId === item._id}
                            onPress={() =>
                                updateAppointmentStatus(item._id, "reject")
                            }
                            className="flex-1 flex-row items-center justify-center rounded-xl bg-red-50 py-3"
                        >
                            <Ionicons
                                name="close"
                                size={18}
                                color="#DC2626"
                            />
                            <Text className="ml-1 font-bold text-red-600">
                                Reject
                            </Text>
                        </Pressable>
                    </View>
                )}
            </View>
        );
    };



    return (
        <View className="flex-1 bg-[#F3F6FC] px-4 pt-4">

            {/* Screen Header */}
            <View className="mb-5">
                <Text className="text-2xl font-bold text-[#173B70]">
                    Appointments
                </Text>
                <Text className="mt-1 text-sm text-gray-500">
                    Manage and track your patient bookings
                </Text>
            </View>

            {/* Status Filters */}
            <View className="mb-4 rounded-2xl border border-white bg-white py-3"
                style={{
                    elevation: 3,
                    shadowColor: "#64748B",
                    shadowOpacity: 0.07,
                    shadowRadius: 7,
                }}
            >
                <Text className="mb-2 px-3 text-xs font-semibold text-gray-500">
                    FILTER BY STATUS
                </Text>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingHorizontal: 12,
                        alignItems: "center",
                        gap: 8,
                    }}
                >
                    {FILTERS.map((status) => {
                        const active = selectedStatus === status;

                        return (
                            <Pressable
                                key={status}
                                onPress={() => handleStatusFilter(status)}
                                className={`items-center justify-center rounded-full px-4 py-2.5 ${active ? "bg-blue-600" : "bg-gray-100"
                                    }`}
                            >
                                <Text
                                    className={`text-sm font-semibold capitalize ${active ? "text-white" : "text-gray-600"
                                        }`}
                                >
                                    {status}
                                </Text>
                            </Pressable>
                        );
                    })}
                </ScrollView>
            </View>

            {/* Date Filter */}
            <View
                className="mb-4 rounded-2xl border border-white bg-white p-4"
                style={{
                    elevation: 3,
                    shadowColor: "#64748B",
                    shadowOpacity: 0.07,
                    shadowRadius: 7,
                }}
            >
                <View className="flex-row items-center justify-between">
                    <View className="flex-1">
                        <Text className="text-xs font-semibold text-gray-500">
                            FILTER BY DATE
                        </Text>

                        <Text className="mt-1 text-sm font-bold text-gray-800">
                            {selectedDate
                                ? selectedDate.toLocaleDateString("en-IN", {
                                    day: "2-digit",
                                    month: "short",
                                    year: "numeric",
                                })
                                : "All appointment dates"}
                        </Text>
                    </View>

                    <Pressable
                        onPress={() => setShowDatePicker(true)}
                        className="h-11 w-11 items-center justify-center rounded-xl bg-blue-50"
                    >
                        <Ionicons
                            name="calendar-outline"
                            size={22}
                            color="#2563EB"
                        />
                    </Pressable>
                </View>

                {selectedDate && (
                    <Pressable
                        onPress={() => {
                            setSelectedDate(undefined);
                            handleDateChange("");
                        }}
                        className="mt-3 self-start"
                    >
                        <Text className="text-sm font-semibold text-blue-600">
                            Clear date filter
                        </Text>
                    </Pressable>
                )}

                {showDatePicker && (
                    <DateTimePicker
                        value={selectedDate || new Date()}
                        mode="date"
                        display="default"
                        onValueChange={handleDatePickerChange}
                    />
                )}
            </View>

            {/* Appointment List */}
            {loading ? (
                <View className="flex-1 items-center justify-center">
                    <ActivityIndicator size="large" color="#2563EB" />
                    <Text className="mt-3 text-gray-500">
                        Loading appointments...
                    </Text>
                </View>
            ) : (
                <FlatList
                    data={appointments}
                    keyExtractor={(item) => item._id}
                    renderItem={renderAppointment}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingTop: 3,
                        paddingBottom: 25,
                        flexGrow: 1,
                    }}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={handleRefresh}
                            colors={["#2563EB"]}
                        />
                    }
                    ListEmptyComponent={
                        <View className="flex-1 items-center justify-center rounded-3xl border border-white bg-white px-5 py-10">
                            <Ionicons
                                name="calendar-outline"
                                size={42}
                                color="#93C5FD"
                            />
                            <Text className="mt-3 font-bold text-gray-800">
                                No appointments found
                            </Text>
                            <Text className="mt-1 text-center text-sm text-gray-500">
                                Try changing the status or date filter.
                            </Text>
                        </View>
                    }
                    ListFooterComponent={
                        appointments.length > 0 ? (
                            <View className="mb-5 flex-row items-center justify-between rounded-2xl bg-white p-3">
                                <Pressable
                                    disabled={page <= 1}
                                    onPress={() => setPage((current) => current - 1)}
                                    className={`rounded-xl px-4 py-3 ${page <= 1 ? "bg-gray-200" : "bg-blue-600"
                                        }`}
                                >
                                    <Text className={`font-semibold ${page <= 1 ? "text-gray-400" : "text-white"
                                        }`}>
                                        Previous
                                    </Text>
                                </Pressable>

                                <Text className="text-sm font-semibold text-gray-600">
                                    {page} / {totalPages}
                                </Text>

                                <Pressable
                                    disabled={page >= totalPages}
                                    onPress={() => setPage((current) => current + 1)}
                                    className={`rounded-xl px-4 py-3 ${page >= totalPages ? "bg-gray-200" : "bg-blue-600"
                                        }`}
                                >
                                    <Text className={`font-semibold ${page >= totalPages ? "text-gray-400" : "text-white"
                                        }`}>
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
