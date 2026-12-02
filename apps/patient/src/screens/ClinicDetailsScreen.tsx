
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
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<
    RootStackParamList,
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
                    className="mt-4 rounded-xl border border-gray-200 bg-white p-4 active:bg-blue-50"
                >
                    <Text className="text-lg font-bold text-blue-900">
                        {doctor.name}
                    </Text>

                    <Text className="mt-2 text-sm text-gray-700">
                        Specialty: {doctor.specialty}
                    </Text>

                    <Text className="mt-1 text-sm text-gray-700">
                        Qualification: {doctor.qualification}
                    </Text>

                    <Text className="mt-1 text-sm text-gray-700">
                        Experience: {doctor.experience} years
                    </Text>

                    <Text className="mt-2 text-base font-bold text-green-700">
                        Consultation Fee: ₹{clinicInfo?.consultationFee ?? "N/A"}
                    </Text>

                    <Text className="mt-3 text-sm font-semibold text-blue-600">
                        View Available Slots →
                    </Text>
                </Pressable>
            );
        });
    }

    return (
        <ScrollView className="flex-1 bg-white px-5">
            <View className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-5">
                <Text className="text-2xl font-bold text-blue-900">
                    {clinic.name}
                </Text>

                <Text className="mt-4 text-base font-semibold text-gray-800">
                    Clinic Address
                </Text>

                <Text className="mt-2 text-base text-gray-600">
                    {clinic.address}, {clinic.city}, {clinic.state} - {clinic.pincode}
                </Text>

                <Text className="mt-4 text-base font-semibold text-gray-800">
                    Contact Number
                </Text>

                <Text className="mt-2 text-base text-gray-600">
                    {clinic.phone}
                </Text>
            </View>

            {/* <Text className="mt-7 text-xl font-bold text-gray-900">
                Available Specialties
            </Text> */}

            <Text className="mt-8 text-xl font-bold text-gray-900">
                Available Doctors
            </Text>

            {doctorsContent}

            {clinic.specialties.map((specialty) => (
                <View
                    key={specialty}
                    className="mt-3 rounded-lg border border-gray-200 p-4"
                >
                    <Text className="text-base font-semibold text-blue-900">
                        {specialty}
                    </Text>
                </View>
            ))}
        </ScrollView>
    );
}
