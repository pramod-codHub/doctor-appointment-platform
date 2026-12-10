
import { useCallback, useEffect, useState } from "react";

import {
  View,
  Text,
  Pressable,
  ActivityIndicator,
  Alert,
  ScrollView,
  RefreshControl,
} from "react-native";

import axios from "axios";
import * as SecureStore from "expo-secure-store";

import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/types";

import API_BASE_URL from "../config/api";
import { useFocusEffect } from "@react-navigation/native";

type Props = NativeStackScreenProps<
  RootStackParamList,
  "Dashboard"
>;

interface Doctor {
  _id: string;
  name: string;
  mobile: string;
  email?: string;
  specialty: string;
  qualification: string;
  experience: number;
  isMobileVerified: boolean;
  clinics: {
    clinic: {
      name: string;
      city: string;
    };
    consultationFee: number;
  }[];
}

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
  status: "pending" | "approved" | "rejected" | "cancelled";
  reason?: string;
}

export default function DashboardScreen({ navigation }: Props) {
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingAppointmentId, setUpdatingAppointmentId] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadDashboard = useCallback(async () => {
    try {
      // 1. Get saved doctor token
      const token = await SecureStore.getItemAsync(
        "doctorAuthToken"
      );

      if (!token) {
        navigation.replace("Login");
        return;
      }

      // 2. Prepare authorization header
      const config = {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      };

      // 3. Fetch profile and appointments together
      const [profileResponse, appointmentResponse] =
        await Promise.all([
          axios.get(
            `${API_BASE_URL}/doctor-auth/me`,
            config
          ),
          axios.get(
            `${API_BASE_URL}/appointments/doctor`,
            config
          ),
        ]);

      // 4. Save latest doctor profile
      const doctorData = profileResponse.data.doctor;

      setDoctor(doctorData);

      await SecureStore.setItemAsync(
        "doctorProfile",
        JSON.stringify(doctorData)
      );

      // 5. Save appointment list
      setAppointments(
        appointmentResponse.data.appointments || []
      );

    } catch (error) {
      console.error("Dashboard loading error:", error);

      // 6. Handle expired or invalid token
      if (
        axios.isAxiosError(error) &&
        (error.response?.status === 401 ||
          error.response?.status === 403)
      ) {
        await SecureStore.deleteItemAsync("doctorAuthToken");
        await SecureStore.deleteItemAsync("doctorProfile");

        navigation.replace("Login");
        return;
      }

      Alert.alert(
        "Error",
        "Unable to load dashboard. Please try again."
      );
    }
  }, [navigation]);

  const loadUnreadCount = useCallback(async () => {
    try {
      const token = await SecureStore.getItemAsync("doctorAuthToken");

      if (!token) {
        navigation.replace("Login");
        return;
      }

      const response = await axios.get(
        `${API_BASE_URL}/notifications/doctor`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setUnreadCount(response.data.unreadCount || 0);

    } catch (error) {
      console.error("Notification count error:", error);
    }
  }, [navigation]);

  // 7. Load dashboard when screen opens
  useEffect(() => {
    const initializeDashboard = async () => {
      setLoading(true);
      await loadDashboard();
      setLoading(false);
    };

    initializeDashboard();
  }, [loadDashboard]);

  useFocusEffect(
    useCallback(() => {
      loadUnreadCount();
    }, [loadUnreadCount])
  );

  // 8. Pull-to-refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboard();
    setRefreshing(false);
  };

  // 9. Logout
  const handleLogout = () => {
    Alert.alert(
      "Logout",
      "Are you sure you want to log out?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Logout",
          style: "destructive",
          onPress: async () => {
            await SecureStore.deleteItemAsync("doctorAuthToken");
            await SecureStore.deleteItemAsync("doctorProfile");

            navigation.replace("Login");
          },
        },
      ]
    );
  };

  // 10. Get today's date in YYYY-MM-DD format
  const today = (() => {
    const date = new Date();

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  })();

  // 11. Filter today's appointments
  const todaysAppointments = appointments.filter(
    (appointment) =>
      appointment.appointmentDate.slice(0, 10) === today
  );

  // 12. Count pending requests
  const pendingCount = appointments.filter(
    (appointment) => appointment.status === "pending"
  ).length;

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-100">
        <ActivityIndicator size="large" color="#2563EB" />

        <Text className="mt-3 text-gray-600">
          Loading dashboard...
        </Text>
      </View>
    );
  }

  const updateAppointmentStatus = (
    appointmentId: string,
    action: "approve" | "reject"
  ) => {
    const actionText = action === "approve" ? "approve" : "reject";

    Alert.alert(
      `${actionText.charAt(0).toUpperCase()}${actionText.slice(1)} Appointment`,
      `Are you sure you want to ${actionText} this appointment?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setUpdatingAppointmentId(appointmentId);

              const token = await SecureStore.getItemAsync(
                "doctorAuthToken"
              );

              if (!token) {
                navigation.replace("Login");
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

              // Refresh dashboard with updated appointment status
              await loadDashboard();

            } catch (error) {
              console.error("Appointment status update error:", error);

              const message = axios.isAxiosError(error)
                ? error.response?.data?.message
                : undefined;

              Alert.alert(
                "Error",
                message || "Unable to update appointment status."
              );
            } finally {
              setUpdatingAppointmentId(null);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      className="flex-1 bg-gray-100"
      contentContainerStyle={{ padding: 20 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />
      }
    >
      {/* Header */}
      <View className="flex-row items-center justify-between">
        <View>
          <Text className="text-sm text-gray-500">
            Welcome back,
          </Text>

          <Text className="text-2xl font-bold text-blue-900">
            {doctor?.name || "Doctor"}
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => navigation.navigate("Notifications")}
            className="rounded-lg bg-blue-100 px-3 py-2"
          >
            <Text className="font-semibold text-blue-700">
              Notifications {unreadCount > 0 ? `(${unreadCount})` : ""}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleLogout}
            className="rounded-lg bg-red-100 px-3 py-2"
          >
            <Text className="font-semibold text-red-600">
              Logout
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Doctor Profile */}
      <View className="mt-6 rounded-xl bg-white p-5">
        <Text className="text-lg font-bold text-gray-900">
          My Profile
        </Text>

        <Text className="mt-3 text-gray-600">
          Specialty: {doctor?.specialty}
        </Text>

        <Text className="mt-2 text-gray-600">
          Qualification: {doctor?.qualification}
        </Text>

        <Text className="mt-2 text-gray-600">
          Experience: {doctor?.experience} years
        </Text>

        <Text className="mt-2 text-gray-600">
          Mobile: {doctor?.mobile}
        </Text>
      </View>

      <Pressable
        onPress={() => navigation.navigate("Profile")}
        className="mt-3 rounded-xl bg-purple-600 p-4"
      >
        <Text className="text-center font-bold text-white">
          My Profile
        </Text>
      </Pressable>

      {/* Dashboard Statistics */}
      <Pressable
        onPress={() => navigation.navigate("Appointments")}
        className="mt-3 rounded-xl bg-green-600 p-4"
      >
        <Text className="text-center font-bold text-white">
          View All Appointments
        </Text>
      </Pressable>
      <Text className="mb-3 mt-6 text-lg font-bold text-gray-900">
        Overview
      </Text>
      {/* Navigate to Patients Screen */}
      <Pressable
        onPress={() => navigation.navigate("Patients")}
        className="mt-6 rounded-xl bg-blue-600 p-4"
      >
        <Text className="text-center text-base font-bold text-white">
          View All Patients
        </Text>
      </Pressable>

      <View className="flex-row gap-3">
        <View className="flex-1 rounded-xl bg-blue-600 p-4">
          <Text className="text-sm text-white">
            Today's Appointments
          </Text>

          <Text className="mt-2 text-3xl font-bold text-white">
            {todaysAppointments.length}
          </Text>
        </View>

        <View className="flex-1 rounded-xl bg-orange-500 p-4">
          <Text className="text-sm text-white">
            Pending Requests
          </Text>

          <Text className="mt-2 text-3xl font-bold text-white">
            {pendingCount}
          </Text>
        </View>
      </View>

      {/* Today's Appointments */}
      <Text className="mb-3 mt-6 text-lg font-bold text-gray-900">
        Today's Appointments
      </Text>

      {todaysAppointments.length === 0 ? (
        <View className="rounded-xl bg-white p-5">
          <Text className="text-center text-gray-500">
            No appointments scheduled for today.
          </Text>
        </View>
      ) : (
        todaysAppointments.map((appointment) => (
          <View
            key={appointment._id}
            className="mb-3 rounded-xl bg-white p-4"
          >
            <Text className="text-lg font-bold text-gray-900">
              {appointment.patient?.name || "Patient"}
            </Text>

            <Text className="mt-2 text-gray-600">
              Mobile: {appointment.patient?.mobile || "N/A"}
            </Text>

            <Text className="mt-2 text-gray-600">
              Time: {appointment.startTime} - {appointment.endTime}
            </Text>

            <Text className="mt-2 text-gray-600">
              Clinic: {appointment.clinic?.name || "N/A"}
            </Text>

            <View className="mt-3 self-start rounded-full bg-gray-100 px-3 py-1">
              <Text
                className={`font-semibold ${appointment.status === "approved"
                  ? "text-green-600"
                  : appointment.status === "pending"
                    ? "text-orange-600"
                    : appointment.status === "rejected"
                      ? "text-red-600"
                      : "text-gray-600"
                  }`}
              >
                {appointment.status.toUpperCase()}
              </Text>
            </View>
            {appointment.status === "pending" && (
              <View className="mt-4 flex-row gap-3">
                <Pressable
                  disabled={updatingAppointmentId === appointment._id}
                  onPress={() =>
                    updateAppointmentStatus(appointment._id, "approve")
                  }
                  className="flex-1 rounded-lg bg-green-600 p-3"
                >
                  <Text className="text-center font-bold text-white">
                    {updatingAppointmentId === appointment._id
                      ? "Please wait..."
                      : "Approve"}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={updatingAppointmentId === appointment._id}
                  onPress={() =>
                    updateAppointmentStatus(appointment._id, "reject")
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
        ))
      )}
    </ScrollView>
  );
}
