
import { useEffect, useState } from "react";
import { View, Text, ActivityIndicator, Alert, FlatList, Pressable } from "react-native";
import axios from "axios";
import * as SecureStore from "expo-secure-store";
import API_BASE_URL from "../config/api";
import { SafeAreaView } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";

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
  specialties: string[];
  isActive: boolean;
}

type Props = NativeStackScreenProps<
  RootStackParamList,
  "Dashboard"
>;

export default function DashboardScreen({ navigation }: Props) {
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [clinicsLoading, setClinicsLoading] = useState(true);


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
        data={clinics}
        keyExtractor={(item) => item._id}
        contentContainerStyle={{ paddingVertical: 24 }}
        ListHeaderComponent={
          <View>
            <Text className="text-3xl font-bold text-blue-900">
              Welcome to Your Dashboard!
            </Text>

            {patient && (
              <View className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-5">
                <Text className="text-xl font-bold text-blue-900">
                  Hello, {patient.name}!
                </Text>

                <Text className="mt-3 text-base text-gray-700">
                  Mobile: {patient.mobile}
                </Text>

                <Text className="mt-2 text-sm text-green-700">
                  {patient.isMobileVerified
                    ? "Mobile number verified"
                    : "Mobile number not verified"}
                </Text>
              </View>
            )}

            <Pressable
              onPress={() => navigation.navigate("MyAppointments")}
              className="mt-5 rounded-xl bg-blue-600 p-4"
            >
              <Text className="text-center text-base font-bold text-white">
                My Appointments
              </Text>

              <Text className="mt-1 text-center text-sm text-blue-100">
                View your bookings and appointment status
              </Text>
            </Pressable>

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
                No clinics available at the moment.
              </Text>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}
