
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Text,
    View,
    ScrollView,
    Pressable,
    Platform,
} from "react-native";

import DateTimePicker, {
    type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";

import axios from "axios";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import type { RootStackParamList } from "../navigation/types";
import API_BASE_URL from "../config/api";

type Props = NativeStackScreenProps<
    RootStackParamList,
    "DoctorAvailability"
>;

interface Slot {
    startTime: string;
    endTime: string;
}

export default function DoctorAvailabilityScreen({ route }: Props) {
    const { doctorId, clinicId, doctorName, clinicName } = route.params;

    const [selectedDate, setSelectedDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);

    const [slots, setSlots] = useState<Slot[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);

    // Format date as YYYY-MM-DD using local date values.
    const formatDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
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
        <ScrollView className="flex-1 bg-white px-5">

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
                                onPress={() => setSelectedSlot(slot)}
                                className={`mb-3 mr-3 rounded-lg border px-4 py-3 ${isSelected
                                    ? "border-blue-600 bg-blue-600"
                                    : "border-green-200 bg-green-50"
                                    }`}
                            >
                                <Text
                                    className={`font-semibold ${isSelected
                                        ? "text-white"
                                        : "text-green-800"
                                        }`}
                                >
                                    {slot.startTime} - {slot.endTime}
                                </Text>
                            </Pressable>
                        );
                    })}

                    {selectedSlot && (
                        <View className="mt-4 rounded-lg bg-blue-50 p-4">
                            <Text className="font-semibold text-blue-900">
                                Selected Appointment Time
                            </Text>

                            <Text className="mt-2 text-blue-700">
                                {selectedSlot.startTime} - {selectedSlot.endTime}
                            </Text>
                        </View>
                    )}
                </View>
            )}

        </ScrollView>
    );
}
