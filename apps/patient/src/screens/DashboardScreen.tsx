
import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, Alert, FlatList, Pressable, TextInput } from "react-native";
import axios from "axios";
import * as SecureStore from "expo-secure-store";
import API_BASE_URL from "../config/api";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { HomeStackParamList, RootStackParamList } from "../navigation/types";

interface PatientProfile {
  id: string;
  name: string;
  mobile: string;
  isMobileVerified: boolean;
  createdAt: string;
}

interface Clinic {
  _id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  pincode?: string;
  specialties: string[];
  isActive: boolean;
}

type Props = NativeStackScreenProps<HomeStackParamList, "Dashboard">

export default function DashboardScreen({ navigation }: Props) {
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicsLoading, setClinicsLoading] = useState(true);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");


  const fetchClinics = async () => {
    try {
      const response = await axios.get(
        `${API_BASE_URL}/clinics`
      );

      setClinics(response.data.clinics);
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;

        Alert.alert(
          "Unable to load clinics",
          typeof message === "string"
            ? message
            : "Please check your internet connection."
        );
      }
    } finally {
      setClinicsLoading(false);
    }
  };

  useEffect(() => {
    const fetchPatientProfile = async () => {
      try {
        // 1. Read the JWT saved after OTP verification
        const token = await SecureStore.getItemAsync("authToken");

        if (!token) {
          Alert.alert(
            "Login required",
            "Your authentication token was not found. Please verify your mobile number again."
          );
          return;
        }

        // 2. Request the authenticated patient's profile
        const response = await axios.get(
          `${API_BASE_URL}/patients/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        // 3. Store the profile returned by the backend
        setPatient(response.data.patient);
      } catch (error: unknown) {
        if (axios.isAxiosError(error)) {
          const message = error.response?.data?.message;

          Alert.alert(
            "Unable to load profile",
            typeof message === "string"
              ? message
              : "Please check your internet connection and try again."
          );
        } else {
          Alert.alert(
            "Error",
            "An unexpected error occurred while loading your profile."
          );
        }
      } finally {
        setLoading(false);
      }
    };

    fetchPatientProfile();
    fetchClinics();
  }, []);

  const specialties = Array.from(
    new Set(
      clinics.flatMap((clinic) => clinic.specialties || [])
    )
  );

  const filteredClinics = selectedSpecialty
    ? clinics.filter((clinic) =>
      clinic.specialties.includes(selectedSpecialty)
    )
    : clinics;

  const displayedClinics = filteredClinics.filter((clinic) => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return true;

    return (
      clinic.name.toLowerCase().includes(query) ||
      clinic.city.toLowerCase().includes(query) ||
      clinic.address.toLowerCase().includes(query) ||
      clinic.specialties.some((specialty) =>
        specialty.toLowerCase().includes(query)
      )
    );
  });

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#2563EB" />
          <Text className="mt-4 text-gray-500">
            Loading your profile...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <FlatList
        className="flex-1 bg-white px-5"
        data={displayedClinics}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingVertical: 24 }}
        ListHeaderComponent={
          <View>

            {/* Dashboard Header */}
            <View className="flex-row items-center justify-between">

              <View>
                <Text className="text-sm text-gray-500">
                  Welcome Back,
                </Text>

                <Text className="text-xl font-bold text-blue-900">
                  {patient?.name || "Patient"}
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  // Notification screen navigation will be added here.
                }}
                className="h-11 w-11 items-center justify-center rounded-full bg-blue-50"
              >
                <Text className="text-xl">🔔</Text>
              </Pressable>

            </View>

            {/* Search Bar */}
            <View className="mt-5 flex-row items-center rounded-xl border border-gray-200 bg-gray-50 px-4">

              <Text className="mr-2 text-lg">
                🔍
              </Text>

              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search doctor or clinic..."
                className="flex-1 py-3 text-gray-800"
              />

            </View>

            {/* Explore Specialties */}
            <View className="mt-6">

              <View className="mb-3 flex-row items-center justify-between">
                <Text className="text-xl font-bold text-gray-900">
                  Explore Specialties
                </Text>

                <Pressable onPress={() => setSelectedSpecialty(null)}>
                  <Text className="font-semibold text-blue-600">
                    See all →
                  </Text>
                </Pressable>
              </View>

              <View className="flex-row flex-wrap justify-between">

                {specialties.map((specialty) => {
                  const isSelected = selectedSpecialty === specialty;

                  const specialtyIcon =
                    specialty === "General Physician" ? "🩺" :
                      specialty === "Cardiologist" ? "❤️" :
                        specialty === "Dermatologist" ? "🧡" :
                          specialty === "Dentist" ? "🦷" : "🏥";

                  return (
                    <Pressable
                      key={specialty}
                      onPress={() =>
                        setSelectedSpecialty(
                          isSelected ? null : specialty
                        )
                      }
                      className={`mb-3 w-[48%] rounded-xl border p-4 ${isSelected
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-100 bg-gray-50"
                        }`}
                    >
                      <Text className="text-2xl">
                        {specialtyIcon}
                      </Text>

                      <Text className="mt-2 font-semibold text-gray-800">
                        {specialty}
                      </Text>
                    </Pressable>
                  );
                })}

              </View>
            </View>

            <Text className="mt-6 text-xl font-bold text-gray-900">
              Nearby Clinics
            </Text>

            <Text className="mt-1 text-sm text-gray-500">
              Explore clinics and find the right doctor for you.
            </Text>
          </View>
        }

        renderItem={({ item }) => (
          <Pressable
            onPress={() =>
              navigation.navigate("ClinicDetails", {
                clinicId: item._id,
              })
            }
            className="mt-4 rounded-xl border border-gray-200 bg-white p-4 active:bg-blue-50"
          >
            <Text className="text-lg font-bold text-blue-900">
              {item.name}
            </Text>

            <Text className="mt-2 text-sm text-gray-600">
              {item.address}, {item.city}, {item.state} - {item.pincode}
            </Text>

            <Text className="mt-3 font-semibold text-gray-800">
              Available Specialties
            </Text>

            <View className="mt-2 flex-row flex-wrap">
              {item.specialties.map((specialty) => (
                <View
                  key={specialty}
                  className="mb-2 mr-2 rounded-full bg-blue-50 px-3 py-2"
                >
                  <Text className="text-xs font-medium text-blue-800">
                    {specialty}
                  </Text>
                </View>
              ))}
            </View>

            <Text className="mt-2 text-sm font-semibold text-blue-600">
              View Clinic Details →
            </Text>
          </Pressable>
        )}

        ListEmptyComponent={
          <View className="mt-8 items-center">
            {clinicsLoading ? (
              <ActivityIndicator size="large" color="#2563EB" />
            ) : (
              <Text className="text-gray-500">
                {searchQuery.trim() || selectedSpecialty
                  ? "No matching clinics found."
                  : "No clinics available at the moment."}
              </Text>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}
