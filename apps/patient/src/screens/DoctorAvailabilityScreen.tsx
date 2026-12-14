
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Text,
    View,
    ScrollView,
    Pressable,
    Alert,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import DateTimePicker, {
    type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";

import axios from "axios";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import API_BASE_URL from "../config/api";
import type { HomeStackParamList } from "../navigation/types";
type Props = NativeStackScreenProps<
    HomeStackParamList,
    "DoctorAvailability"
>;

interface Slot {
    startTime: string;
    endTime: string;
    isBooked: boolean;
}

export default function DoctorAvailabilityScreen({ navigation, route }: Readonly<Props>) {
    const { doctorId, clinicId, doctorName, clinicName } = route.params;
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [slots, setSlots] = useState<Slot[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
    const [booking, setBooking] = useState(false);

    // Format date as YYYY-MM-DD using local date values.
    const formatDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    };

    const handleBookAppointment = async () => {
        if (!selectedSlot) {
            Alert.alert("Select a slot", "Please select an appointment time.");
            return;
        }

        try {
            setBooking(true);

            // Get the patient's JWT saved after OTP verification.
            const token = await SecureStore.getItemAsync("authToken");

            if (!token) {
                Alert.alert(
                    "Login required",
                    "Please log in again to book an appointment."
                );
                return;
            }

            // Send the booking request to the backend.
            const response = await axios.post(
                `${API_BASE_URL}/appointments`,
                {
                    doctorId,
                    clinicId,
                    appointmentDate: formatDate(selectedDate),
                    startTime: selectedSlot.startTime,
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setSelectedSlot(null);

            setSelectedSlot(null);

            // Return to the Dashboard in the Home Stack.
            navigation.popToTop();

            Alert.alert(
                "Booking successful",
                response.data.message || "Your appointment request has been submitted."
            );
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                const status = error.response?.status;
                const message = error.response?.data?.message;

                if (status === 409) {
                    Alert.alert(
                        "Slot unavailable",
                        message || "This appointment slot is already reserved. Please select another slot."
                    );
                } else if (status === 401) {
                    Alert.alert(
                        "Session expired",
                        "Please log in again to continue."
                    );
                } else {
                    Alert.alert(
                        "Booking failed",
                        typeof message === "string"
                            ? message
                            : "Unable to book your appointment. Please try again."
                    );
                }
            } else {
                Alert.alert(
                    "Error",
                    "An unexpected error occurred. Please try again."
                );
            }
        } finally {
            setBooking(false);
        }
    };

    // Handle date picker confirmation and cancellation.
    const handleDateChange = (
        event: DateTimePickerEvent,
        date?: Date
    ) => {
        setShowDatePicker(false);

        if (event.type === "set" && date) {
            setSelectedDate(date);
        }
    };

    // Fetch available slots whenever the selected date changes.
    useEffect(() => {
        setSelectedSlot(null);
        const fetchAvailableSlots = async () => {
            try {
                setLoading(true);
                setError("");
                setSlots([]);

                const response = await axios.get(
                    `${API_BASE_URL}/availability/slots`,
                    {
                        params: {
                            doctorId,
                            clinicId,
                            date: formatDate(selectedDate),
                        },
                    }
                );

                setSlots(response.data.slots);
            } catch (error: unknown) {
                if (axios.isAxiosError(error)) {
                    const message = error.response?.data?.message;

                    setError(
                        typeof message === "string"
                            ? message
                            : "Unable to fetch available slots."
                    );
                } else {
                    setError("An unexpected error occurred.");
                }
            } finally {
                setLoading(false);
            }
        };

        fetchAvailableSlots();
    }, [selectedDate, doctorId, clinicId]);

    const showEmptyState = !loading && !error && slots.length === 0;
    const showSlots = !loading && !error && slots.length > 0;

    return (
        <View className="flex-1 bg-gray-50">
            <ScrollView
                className="flex-1 px-5"
                contentContainerStyle={{ paddingBottom: 25 }}
            >

                {/* Doctor and clinic details */}
                <View className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-5">
                    <Text className="text-xl font-bold text-blue-900">
                        {doctorName}
                    </Text>

                    <Text className="mt-2 text-gray-600">
                        {clinicName}
                    </Text>
                </View>

                {/* Date selection */}
                <Text className="mt-7 text-xl font-bold text-gray-900">
                    Select Appointment Date
                </Text>

                <Pressable
                    onPress={() => setShowDatePicker(true)}
                    className="mt-3 rounded-xl border border-gray-300 bg-white p-4"
                >
                    <Text className="text-base font-semibold text-blue-700">
                        {formatDate(selectedDate)}
                    </Text>

                    <Text className="mt-1 text-sm text-gray-500">
                        Tap here to change appointment date
                    </Text>
                </Pressable>

                {/* Show date picker only after tapping the date button */}
                {showDatePicker && (
                    <DateTimePicker
                        value={selectedDate}
                        mode="date"
                        display="default"
                        minimumDate={new Date()}
                        onChange={handleDateChange}
                    />
                )}

                {/* Available time slots */}
                <Text className="mt-7 text-xl font-bold text-gray-900">
                    Available Time Slots
                </Text>

                {loading && (
                    <ActivityIndicator
                        size="large"
                        color="#2563EB"
                        className="mt-6"
                    />
                )}

                {!loading && error !== "" && (
                    <Text className="mt-4 text-red-600">
                        {error}
                    </Text>
                )}

                {showEmptyState && (
                    <Text className="mt-4 text-gray-500">
                        No available slots for this date.
                        Please select another date.
                    </Text>
                )}


                {showSlots && (
                    <View className="mt-4 flex-row flex-wrap">
                        {slots.map((slot) => {
                            const isSelected =
                                selectedSlot?.startTime === slot.startTime;

                            return (
                                <Pressable
                                    key={slot.startTime}
                                    disabled={slot.isBooked || booking}
                                    onPress={() => setSelectedSlot(slot)}
                                    className={`mb-3 mr-3 rounded-xl border px-4 py-3 ${slot.isBooked
                                        ? "border-red-200 bg-red-100"
                                        : isSelected
                                            ? "border-blue-600 bg-blue-600"
                                            : "border-green-200 bg-green-50"
                                        }`}
                                >
                                    <Text
                                        className={`font-semibold ${slot.isBooked
                                            ? "text-red-700"
                                            : isSelected
                                                ? "text-white"
                                                : "text-green-800"
                                            }`}
                                    >
                                        {slot.startTime} - {slot.endTime}
                                    </Text>

                                    <Text
                                        className={`mt-1 text-xs ${slot.isBooked
                                            ? "text-red-700"
                                            : isSelected
                                                ? "text-blue-100"
                                                : "text-green-700"
                                            }`}
                                    >
                                        {slot.isBooked
                                            ? "Booked"
                                            : isSelected
                                                ? "Selected"
                                                : "Available"}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                )}



            </ScrollView>

            {/* Fixed booking button */}
            <View className="px-4 pt-3 pb-3">
                <Pressable
                    onPress={handleBookAppointment}
                    disabled={!selectedSlot || booking || selectedSlot.isBooked}
                    className={`w-full items-center justify-center border py-3 ${!selectedSlot || booking || selectedSlot.isBooked
                        ? "border-gray-400 bg-gray-400"
                        : "border-blue-600 bg-blue-600"
                        }`}
                >
                    {booking ? (
                        <View className="flex-row items-center">
                            <ActivityIndicator color="#FFFFFF" />
                            <Text className="ml-3 font-bold text-white">
                                Booking your appointment...
                            </Text>
                        </View>
                    ) : (
                        <Text className="text-base font-bold text-white">
                            {selectedSlot
                                ? "Book Appointment"
                                : "Select an Available Slot"}
                        </Text>
                    )}
                </Pressable>
            </View>
        </View >

    );
}
