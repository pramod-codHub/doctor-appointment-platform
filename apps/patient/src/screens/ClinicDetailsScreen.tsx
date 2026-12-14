
import { useEffect, useState, type ReactNode } from "react";
import {
    ActivityIndicator,
    ScrollView,
    Text,
    View,
    Pressable,
} from "react-native";

import axios from "axios";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import API_BASE_URL from "../config/api";
import type { HomeStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<
    HomeStackParamList,
    "ClinicDetails"
>;


interface Clinic {
    _id: string;
    name: string;
    address: string;
    city: string;
    state: string;
    pincode: string;
    phone: string;
    specialties: string[];
    isActive: boolean;
}
interface DoctorClinic {
    clinic: {
        _id: string;
        name: string;
    };
    consultationFee: number;
}

interface Doctor {
    _id: string;
    name: string;
    specialty: string;
    qualification: string;
    experience: number;
    clinics: DoctorClinic[];
}
export default function ClinicDetailsScreen({ route, navigation }: Readonly<Props>) {
    const { clinicId } = route.params;

    const [clinic, setClinic] = useState<Clinic | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [doctors, setDoctors] = useState<Doctor[]>([]);
    const [doctorsLoading, setDoctorsLoading] = useState(true);
    const [doctorsError, setDoctorsError] = useState("");

    const fetchDoctors = async () => {
        try {
            const response = await axios.get(
                `${API_BASE_URL}/doctors/clinic/${clinicId}`
            );

            setDoctors(response.data.doctors);
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                const message = error.response?.data?.message;

                setDoctorsError(
                    typeof message === "string"
                        ? message
                        : "Unable to load doctors."
                );
            } else {
                setDoctorsError("An unexpected error occurred.");
            }
        } finally {
            setDoctorsLoading(false);
        }
    };

    useEffect(() => {
        const fetchClinicDetails = async () => {
            try {
                const response = await axios.get(
                    `${API_BASE_URL}/clinics/${clinicId}`
                );

                setClinic(response.data.clinic);
            } catch (error: unknown) {
                if (axios.isAxiosError(error)) {
                    const message = error.response?.data?.message;

                    setError(
                        typeof message === "string"
                            ? message
                            : "Unable to load clinic details."
                    );
                } else {
                    setError("An unexpected error occurred.");
                }
            } finally {
                setLoading(false);
            }
        };

        void fetchClinicDetails();
        void fetchDoctors();
    }, [clinicId]);

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-white">
                <ActivityIndicator size="large" color="#2563EB" />
                <Text className="mt-4 text-gray-500">
                    Loading clinic details...
                </Text>
            </View>
        );
    }

    if (error || !clinic) {
        return (
            <View className="flex-1 items-center justify-center bg-white px-6">
                <Text className="text-center text-red-600">
                    {error || "Clinic details not found."}
                </Text>
            </View>
        );
    }

    let doctorsContent: ReactNode;
    if (doctorsLoading) {
        doctorsContent = (
            <ActivityIndicator
                size="large"
                color="#2563EB"
                className="mt-5"
            />
        );
    } else if (doctorsError) {
        doctorsContent = (
            <Text className="mt-4 text-red-600">{doctorsError}</Text>
        );
    } else if (doctors.length === 0) {
        doctorsContent = (
            <Text className="mt-4 text-gray-500">
                No doctors available at this clinic.
            </Text>
        );
    } else {
        doctorsContent = doctors.map((doctor) => {
            const clinicInfo = doctor.clinics.find(
                (item) => item.clinic._id === clinicId
            );


            return (
                <Pressable
                    key={doctor._id}
                    onPress={() =>
                        navigation.navigate("DoctorAvailability", {
                            doctorId: doctor._id,
                            clinicId: clinicId,
                            doctorName: doctor.name,
                            clinicName: clinic.name,
                        })
                    }
                    className="mt-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm active:bg-blue-50"
                >
                    <View className="flex-row items-center">
                        <View className="h-14 w-14 items-center justify-center rounded-full bg-blue-100">
                            <Text className="text-2xl font-bold text-blue-700">
                                {doctor.name.charAt(0).toUpperCase()}
                            </Text>
                        </View>

                        <View className="ml-3 flex-1">
                            <Text className="text-lg font-bold text-gray-900">
                                Dr. {doctor.name}
                            </Text>

                            <Text className="mt-1 text-sm text-blue-600">
                                {doctor.specialty}
                            </Text>
                        </View>
                    </View>

                    <View className="mt-4 rounded-xl bg-gray-50 p-3">
                        <Text className="text-sm text-gray-700">
                            Qualification: {doctor.qualification}
                        </Text>

                        <Text className="mt-2 text-sm text-gray-700">
                            Experience: {doctor.experience} years
                        </Text>
                    </View>

                    <View className="mt-4 flex-row items-center justify-between">
                        <View>
                            <Text className="text-xs text-gray-500">
                                Consultation Fee
                            </Text>

                            <Text className="mt-1 text-lg font-bold text-green-700">
                                ₹{clinicInfo?.consultationFee ?? "N/A"}
                            </Text>
                        </View>

                        <View className="rounded-xl bg-blue-600 px-4 py-3">
                            <Text className="font-semibold text-white">
                                Book Now →
                            </Text>
                        </View>
                    </View>
                </Pressable>
            );

        });
    }

    return (
        <ScrollView
            className="flex-1 bg-gray-50 px-5"
            contentContainerStyle={{ paddingBottom: 30 }}
        >

            <View className="mt-5 rounded-2xl bg-blue-600 p-5">
                <Text className="text-2xl font-bold text-white">
                    {clinic.name}
                </Text>

                <View className="mt-4 flex-row items-start">
                    <Text className="mr-3 text-lg">📍</Text>
                    <View className="flex-1">
                        <Text className="text-sm font-semibold text-blue-100">
                            Clinic Address
                        </Text>
                        <Text className="mt-1 text-sm leading-6 text-white">
                            {clinic.address}, {clinic.city}, {clinic.state} - {clinic.pincode}
                        </Text>
                    </View>
                </View>

                <View className="mt-4 flex-row items-center">
                    <Text className="mr-3 text-lg">📞</Text>
                    <View>
                        <Text className="text-sm font-semibold text-blue-100">
                            Contact Number
                        </Text>
                        <Text className="mt-1 text-sm text-white">
                            {clinic.phone}
                        </Text>
                    </View>
                </View>
            </View>

            <View className="mt-7">
                <Text className="text-xl font-bold text-gray-900">
                    Available Specialties
                </Text>

                <View className="mt-3 flex-row flex-wrap">
                    {clinic.specialties.map((specialty) => (
                        <View
                            key={specialty}
                            className="mb-2 mr-2 rounded-full border border-blue-100 bg-blue-50 px-4 py-2"
                        >
                            <Text className="text-sm font-semibold text-blue-700">
                                {specialty}
                            </Text>
                        </View>
                    ))}
                </View>
            </View>

            <Text className="mt-8 text-xl font-bold text-gray-900">
                Available Doctors
            </Text>

            {doctorsContent}

            {/* {clinic.specialties.map((specialty) => (
                <View
                    key={specialty}
                    className="mt-3 rounded-lg border border-gray-200 p-4"
                >
                    <Text className="text-base font-semibold text-blue-900">
                        {specialty}
                    </Text>
                </View>
            ))} */}
        </ScrollView>
    );
}
