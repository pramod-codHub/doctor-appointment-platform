
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    Pressable,
    RefreshControl,
    Text,
    View,
    Alert,
} from "react-native";

import axios from "axios";
import * as SecureStore from "expo-secure-store";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import DateTimePicker from "@react-native-community/datetimepicker";
import API_BASE_URL from "../config/api";
import type { RootStackParamList } from "../navigation/types";
import { useFocusEffect } from "@react-navigation/native";

type AppointmentStatus =
    | "pending"
    | "approved"
    | "rejected"
    | "cancelled";

type Props = NativeStackScreenProps<
    RootStackParamList,
    "MyAppointments"
>;

interface Appointment {
    _id: string;
    doctor: {
        _id: string;
        name: string;
        specialty: string;
        qualification: string;
        experience: number;
    };
    clinic: {
        _id: string;
        name: string;
        address: string;
        city: string;
        state: string;
        pincode: string;
    };
    appointmentDate: string;
    startTime: string;
    endTime: string;
    status: "pending" | "approved" | "rejected" | "cancelled";
    reason?: string;
}

interface AvailableSlot {
    startTime: string;
    endTime: string;
}

export default function MyAppointmentsScreen() {
    const [appointments, setAppointments] = useState<Appointment[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [selectedStatus, setSelectedStatus] = useState<AppointmentStatus | "all">("all");
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalAppointments, setTotalAppointments] = useState(0);
    const [showReschedulePicker, setShowReschedulePicker] =
        useState(false);

    const [selectedAppointment, setSelectedAppointment] =
        useState<Appointment | null>(null);

    const [rescheduleDate, setRescheduleDate] =
        useState(new Date());

    const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
    const [loadingSlots, setLoadingSlots] = useState(false);
    const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
    const [rescheduling, setRescheduling] = useState(false);

    const fetchAvailableSlots = async (date: Date) => {
        if (!selectedAppointment) return;

        try {
            setLoadingSlots(true);
            setAvailableSlots([]);
            setSelectedSlot(null);

            const token = await SecureStore.getItemAsync("authToken");

            if (!token) {
                Alert.alert("Login Required", "Please log in again.");
                return;
            }

            const formattedDate = [
                date.getFullYear(),
                String(date.getMonth() + 1).padStart(2, "0"),
                String(date.getDate()).padStart(2, "0"),
            ].join("-");

            const response = await axios.get(
                `${API_BASE_URL}/availability/slots`,
                {
                    params: {
                        doctorId: selectedAppointment.doctor._id,
                        clinicId: selectedAppointment.clinic._id,
                        date: formattedDate,
                    },
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setAvailableSlots(response.data.slots);
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                Alert.alert(
                    "Unable to Load Slots",
                    error.response?.data?.message || "Please try another date."
                );
            } else {
                Alert.alert("Error", "An unexpected error occurred.");
            }
        } finally {
            setLoadingSlots(false);
        }
    };

    const handleRescheduleDateChange = (
        event: any,
        date?: Date
    ) => {
        setShowReschedulePicker(false);

        if (event.type === "set" && date) {
            setRescheduleDate(date);
            fetchAvailableSlots(date);
        }
    };

    const handleRescheduleAppointment = async () => {
        if (!selectedAppointment || !selectedSlot) {
            Alert.alert("Select Slot", "Please select an available time slot.");
            return;
        }

        try {
            setRescheduling(true);

            const token = await SecureStore.getItemAsync("authToken");

            if (!token) {
                Alert.alert("Login Required", "Please log in again.");
                return;
            }

            const appointmentDate = [
                rescheduleDate.getFullYear(),
                String(rescheduleDate.getMonth() + 1).padStart(2, "0"),
                String(rescheduleDate.getDate()).padStart(2, "0"),
            ].join("-");

            await axios.patch(
                `${API_BASE_URL}/appointments/${selectedAppointment._id}/reschedule`,
                {
                    appointmentDate,
                    startTime: selectedSlot.startTime,
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            Alert.alert(
                "Success",
                "Your appointment has been rescheduled successfully."
            );

            setSelectedAppointment(null);
            setAvailableSlots([]);
            setSelectedSlot(null);

            await fetchAppointments(false, currentPage);
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                Alert.alert(
                    "Rescheduling Failed",
                    error.response?.data?.message ||
                    "Unable to reschedule appointment."
                );
            } else {
                Alert.alert("Error", "An unexpected error occurred.");
            }
        } finally {
            setRescheduling(false);
        }
    };

    const fetchAppointments = useCallback(
        async (isRefresh = false, page = currentPage) => {
            try {
                if (isRefresh) {
                    setRefreshing(true);
                } else {
                    setLoading(true);
                }

                setError("");

                const token = await SecureStore.getItemAsync("authToken");

                if (!token) {
                    setError("Your login session was not found. Please log in again.");
                    return;
                }

                const response = await axios.get(
                    `${API_BASE_URL}/appointments/my-appointments`,
                    {
                        params: {
                            page,
                            limit: 10,
                            ...(selectedStatus !== "all" && {
                                status: selectedStatus,
                            }),
                        },
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );
                setAppointments(response.data.appointments);
                setCurrentPage(response.data.currentPage);
                setTotalPages(response.data.totalPages);
                setTotalAppointments(response.data.totalAppointments);

            } catch (error: unknown) {
                if (axios.isAxiosError(error)) {
                    const message = error.response?.data?.message;

                    setError(
                        typeof message === "string"
                            ? message
                            : "Unable to load your appointments."
                    );
                } else {
                    setError("An unexpected error occurred.");
                }
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        }, [selectedStatus, currentPage]);

    useFocusEffect(
        useCallback(() => {
            fetchAppointments();
        }, [fetchAppointments])
    );

    const handleCancelAppointment = (appointmentId: string) => {
        Alert.alert(
            "Cancel Appointment",
            "Are you sure you want to cancel this appointment?",
            [
                {
                    text: "No",
                    style: "cancel",
                },
                {
                    text: "Yes, Cancel",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const token =
                                await SecureStore.getItemAsync("authToken");

                            if (!token) {
                                Alert.alert(
                                    "Login Required",
                                    "Please log in again."
                                );
                                return;
                            }

                            await axios.patch(
                                `${API_BASE_URL}/appointments/${appointmentId}/cancel`,
                                {},
                                {
                                    headers: {
                                        Authorization: `Bearer ${token}`,
                                    },
                                }
                            );

                            Alert.alert(
                                "Success",
                                "Your appointment has been cancelled."
                            );

                            await fetchAppointments(false, currentPage);
                        } catch (error: unknown) {
                            if (axios.isAxiosError(error)) {
                                Alert.alert(
                                    "Cancellation Failed",
                                    error.response?.data?.message ||
                                    "Unable to cancel appointment."
                                );
                            } else {
                                Alert.alert(
                                    "Error",
                                    "An unexpected error occurred."
                                );
                            }
                        }
                    },
                },
            ]
        );
    };



    const formatDate = (dateString: string) => {
        const [year, month, day] = dateString.split("-").map(Number);

        const date = new Date(year, month - 1, day);

        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "long",
            year: "numeric",
        });
    };

    const getStatusStyle = (status: AppointmentStatus) => {
        switch (status) {
            case "pending":
                return {
                    container: "bg-yellow-100",
                    text: "text-yellow-800",
                };

            case "approved":
                return {
                    container: "bg-green-100",
                    text: "text-green-800",
                };

            case "rejected":
                return {
                    container: "bg-red-100",
                    text: "text-red-800",
                };

            case "cancelled":
                return {
                    container: "bg-gray-200",
                    text: "text-gray-700",
                };

            default:
                return {
                    container: "bg-gray-100",
                    text: "text-gray-700",
                };
        }
    };

    const renderAppointment = ({ item }: { item: Appointment }) => {
        const statusStyle = getStatusStyle(item.status);


        return (
            <View className="mt-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">

                {/* Doctor and Status */}
                <View className="flex-row items-center justify-between">
                    <View className="flex-1 pr-2">
                        <Text className="text-lg font-bold text-gray-900">
                            Dr. {item.doctor.name}
                        </Text>

                        <Text className="mt-1 text-sm text-gray-500">
                            {item.doctor.specialty}
                        </Text>
                    </View>

                    <View className={`rounded-full px-3 py-2 ${statusStyle.container}`}>
                        <Text className={`text-xs font-bold ${statusStyle.text}`}>
                            {item.status.toUpperCase()}
                        </Text>
                    </View>
                </View>

                {/* Qualification */}
                <Text className="mt-2 text-xs text-gray-500">
                    {item.doctor.qualification}
                    {item.doctor.experience
                        ? ` · ${item.doctor.experience} years experience`
                        : ""}
                </Text>

                {/* Clinic */}
                <View className="mt-4 flex-row items-center rounded-xl bg-gray-50 p-3">
                    <Text className="mr-3 text-xl">🏥</Text>

                    <View className="flex-1">
                        <Text className="font-semibold text-gray-800">
                            {item.clinic.name}
                        </Text>

                        <Text className="mt-1 text-xs text-gray-500">
                            {item.clinic.address}, {item.clinic.city}
                        </Text>
                    </View>
                </View>

                {/* Date and Time */}
                <View className="mt-4 flex-row gap-3">

                    <View className="flex-1 rounded-xl bg-blue-50 p-3">
                        <Text className="text-xs text-blue-600">
                            📅 Appointment Date
                        </Text>

                        <Text className="mt-2 font-bold text-gray-900">
                            {formatDate(item.appointmentDate)}
                        </Text>
                    </View>

                    <View className="flex-1 rounded-xl bg-blue-50 p-3">
                        <Text className="text-xs text-blue-600">
                            🕒 Appointment Time
                        </Text>

                        <Text className="mt-2 font-bold text-gray-900">
                            {item.startTime} - {item.endTime}
                        </Text>
                    </View>

                </View>

                {/* Reason */}
                {item.reason && (
                    <View className="mt-3 rounded-xl bg-gray-50 p-3">
                        <Text className="text-xs font-semibold text-gray-500">
                            Appointment Reason
                        </Text>

                        <Text className="mt-1 text-sm text-gray-700">
                            {item.reason}
                        </Text>
                    </View>
                )}

                {/* Actions */}
                {(item.status === "pending" ||
                    item.status === "approved") && (
                        <View className="mt-4 flex-row gap-3">

                            <Pressable
                                onPress={() => handleCancelAppointment(item._id)}
                                className="flex-1 rounded-xl border border-red-200 bg-white p-3"
                            >
                                <Text className="text-center font-semibold text-red-600">
                                    Cancel
                                </Text>
                            </Pressable>

                            <Pressable
                                onPress={() => {
                                    setSelectedAppointment(item);
                                    setRescheduleDate(new Date());
                                    setAvailableSlots([]);
                                    setSelectedSlot(null);
                                    setShowReschedulePicker(true);
                                }}
                                className="flex-1 rounded-xl bg-blue-600 p-3"
                            >
                                <Text className="text-center font-semibold text-white">
                                    Reschedule
                                </Text>
                            </Pressable>

                        </View>
                    )}

            </View>
        );

    };

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-white">
                <ActivityIndicator size="large" color="#2563EB" />

                <Text className="mt-4 text-gray-500">
                    Loading your appointments...
                </Text>
            </View>
        );
    }

    return (

        <View className="flex-1 bg-gray-50 px-5">
            <FlatList
                data={appointments}
                keyExtractor={(item) => item._id}
                renderItem={renderAppointment}
                contentContainerStyle={{ paddingBottom: 24 }}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => fetchAppointments(true)}
                    />
                }
                ListHeaderComponent={
                    <View className="mt-6">
                        <Text className="text-2xl font-bold text-blue-900">
                            My Appointments
                        </Text>

                        <Text className="mt-2 text-sm text-gray-500">
                            View and track your appointment bookings.
                        </Text>
                        <View className="mt-5">
                            <Text className="mb-3 text-base font-bold text-gray-900">
                                Filter Appointments
                            </Text>

                            <View className="flex-row flex-wrap">
                                {[
                                    { label: "All", value: "all" },
                                    { label: "Pending", value: "pending" },
                                    { label: "Approved", value: "approved" },
                                    { label: "Rejected", value: "rejected" },
                                    { label: "Cancelled", value: "cancelled" },
                                ].map((filter) => {
                                    const isSelected = selectedStatus === filter.value;

                                    return (
                                        <Pressable
                                            key={filter.value}
                                            onPress={() => {
                                                setCurrentPage(1);
                                                setSelectedStatus(
                                                    filter.value as AppointmentStatus | "all"
                                                );
                                            }}
                                            className={`mb-2 mr-2 rounded-full border px-4 py-2 ${isSelected
                                                ? "border-blue-600 bg-blue-600"
                                                : "border-gray-300 bg-white"
                                                }`}
                                        >
                                            <Text
                                                className={`text-sm font-semibold ${isSelected
                                                    ? "text-white"
                                                    : "text-gray-700"
                                                    }`}
                                            >
                                                {filter.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    </View>
                }
                ListEmptyComponent={
                    <View className="mt-12 items-center">
                        {error ? (
                            <>
                                <Text className="text-center text-red-600">
                                    {error}
                                </Text>

                                <Pressable
                                    onPress={() => fetchAppointments()}
                                    className="mt-4 rounded-lg bg-blue-600 px-5 py-3"
                                >
                                    <Text className="font-semibold text-white">
                                        Try Again
                                    </Text>
                                </Pressable>
                            </>
                        ) : (
                            <Text className="text-gray-500">
                                {selectedStatus === "all"
                                    ? "You haven't booked any appointments yet."
                                    : `No ${selectedStatus} appointments found.`}
                            </Text>
                        )}
                    </View>
                }
            />

            {showReschedulePicker && (
                <DateTimePicker
                    value={rescheduleDate}
                    mode="date"
                    display="default"
                    minimumDate={new Date()}
                    onChange={handleRescheduleDateChange}
                />
            )}

            {selectedAppointment && (
                <View className="mb-4 rounded-xl bg-blue-50 p-4">
                    <Text className="font-bold text-blue-900">
                        Reschedule Appointment
                    </Text>

                    <Text className="mt-2 text-gray-700">
                        Doctor: {selectedAppointment.doctor.name}
                    </Text>

                    <Text className="mt-1 text-gray-700">
                        Selected Date: {rescheduleDate.toLocaleDateString("en-IN")}
                    </Text>
                </View>
            )}

            {loadingSlots && (
                <ActivityIndicator size="large" color="#2563EB" />
            )}

            {!loadingSlots && availableSlots.length > 0 && (
                <View className="mb-4">
                    <Text className="mb-3 font-bold text-gray-900">
                        Available Time Slots
                    </Text>

                    <View className="flex-row flex-wrap">
                        {availableSlots.map((slot) => {
                            const isSelected =
                                selectedSlot?.startTime === slot.startTime;

                            return (
                                <Pressable
                                    key={slot.startTime}
                                    onPress={() => setSelectedSlot(slot)}
                                    className={`mb-2 mr-2 rounded-lg border p-3 ${isSelected
                                        ? "border-blue-600 bg-blue-600"
                                        : "border-gray-300 bg-white"
                                        }`}
                                >
                                    <Text
                                        className={
                                            isSelected
                                                ? "font-semibold text-white"
                                                : "font-semibold text-gray-800"
                                        }
                                    >
                                        {slot.startTime} - {slot.endTime}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            )}

            {selectedSlot && (
                <Pressable
                    disabled={rescheduling}
                    onPress={handleRescheduleAppointment}
                    className={`mb-5 rounded-lg p-4 ${rescheduling ? "bg-gray-400" : "bg-blue-600"
                        }`}
                >
                    {rescheduling ? (
                        <ActivityIndicator color="#FFFFFF" />
                    ) : (
                        <Text className="text-center font-bold text-white">
                            Confirm Reschedule
                        </Text>
                    )}
                </Pressable>
            )}

            {!loadingSlots && selectedAppointment && availableSlots.length === 0 && (
                <Text className="mb-4 text-center text-gray-500">
                    No available slots for this date.
                </Text>
            )}

            <View className="flex-row items-center justify-between border-t border-gray-200 py-4">
                <Pressable
                    disabled={currentPage === 1 || loading}
                    onPress={() => fetchAppointments(false, currentPage - 1)}
                    className={`rounded-lg px-5 py-3 ${currentPage === 1 || loading
                        ? "bg-gray-200"
                        : "bg-blue-600"
                        }`}
                >
                    <Text className="font-semibold text-white">
                        Previous
                    </Text>
                </Pressable>

                <View className="items-center">
                    <Text className="font-semibold text-gray-800">
                        Page {currentPage} of {totalPages}
                    </Text>

                    <Text className="mt-1 text-xs text-gray-500">
                        {totalAppointments} appointments
                    </Text>
                </View>

                <Pressable
                    disabled={currentPage >= totalPages || loading}
                    onPress={() => fetchAppointments(false, currentPage + 1)}
                    className={`rounded-lg px-5 py-3 ${currentPage >= totalPages || loading
                        ? "bg-gray-200"
                        : "bg-blue-600"
                        }`}
                >
                    <Text className="font-semibold text-white">
                        Next
                    </Text>
                </Pressable>
            </View>


            {error && appointments.length > 0 && (
                <Text className="mb-3 text-center text-red-600">
                    {error}
                </Text>
            )}
        </View>
    );
}
