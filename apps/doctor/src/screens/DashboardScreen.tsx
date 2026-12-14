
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
import { Ionicons } from "@expo/vector-icons";
import axios from "axios";
import * as SecureStore from "expo-secure-store";

import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CommonActions } from "@react-navigation/native";
import type { HomeStackParamList } from "../navigation/types";

import API_BASE_URL from "../config/api";
import { useFocusEffect } from "@react-navigation/native";

type Props = NativeStackScreenProps<
  HomeStackParamList,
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

  const navigateToLogin = () => {
    navigation.getParent()?.getParent()?.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{ name: "Login" }],
      })
    );
  };

  const loadDashboard = useCallback(async () => {
    try {
      // 1. Get saved doctor token
      const token = await SecureStore.getItemAsync(
        "doctorAuthToken"
      );

      if (!token) {
        navigateToLogin()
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
      className="flex-1 bg-[#F3F6FC]"
      contentContainerStyle={{
        paddingHorizontal: 16,
        paddingTop: 18,
        paddingBottom: 30,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />
      }
    >
      {/* Header */}
      <View className="mb-5 flex-row items-center justify-between">
        <View className="flex-1">
          <Text className="text-sm text-gray-500">
            Welcome back,
          </Text>

          <Text className="mt-1 text-2xl font-bold text-[#173B70]">
            Dr. {doctor?.name || "Doctor"}
          </Text>

          <Text className="mt-1 text-sm text-gray-500">
            {doctor?.specialty || "Medical Specialist"}
          </Text>
        </View>

        <View className="flex-row items-center gap-2">
          <Pressable
            onPress={() => navigation.navigate("Notifications")}
            className="h-11 w-11 items-center justify-center rounded-2xl border border-blue-100 bg-white"
            style={{
              elevation: 3,
              shadowColor: "#64748b",
              shadowOpacity: 0.10,
              shadowRadius: 5,
            }}
          >
            <Ionicons
              name="notifications-outline"
              size={23}
              color="#2563EB"
            />

            {unreadCount > 0 && (
              <View className="absolute right-1 top-1 h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1">
                <Text className="text-[9px] font-bold text-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            )}
          </Pressable>

          <Pressable
            onPress={handleLogout}
            className="h-11 w-11 items-center justify-center rounded-2xl border border-red-100 bg-white"
            style={{ elevation: 3 }}
          >
            <Ionicons
              name="log-out-outline"
              size={23}
              color="#DC2626"
            />
          </Pressable>
        </View>
      </View>

      {/* Doctor Profile Card */}
      <View
        className="mb-5 overflow-hidden rounded-3xl border border-white p-5"
        style={{
          backgroundColor: "rgba(255,255,255,0.88)",
          elevation: 5,
          shadowColor: "#64748b",
          shadowOpacity: 0.12,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 5 },
        }}
      >
        <View className="flex-row items-center">
          <View className="mr-4 h-14 w-14 items-center justify-center rounded-2xl bg-blue-100">
            <Ionicons
              name="person"
              size={30}
              color="#2563EB"
            />
          </View>

          <View className="flex-1">
            <Text className="text-lg font-bold text-gray-900">
              Professional Profile
            </Text>
            <Text className="mt-1 text-sm text-gray-500">
              {doctor?.qualification || "Qualification"}
            </Text>
          </View>

          <Pressable
            onPress={() => navigation.getParent()?.navigate("Profile")}
            className="rounded-xl bg-blue-50 p-3"
          >
            <Ionicons
              name="create-outline"
              size={21}
              color="#2563EB"
            />
          </Pressable>
        </View>

        <View className="my-4 h-px bg-gray-100" />

        <View className="flex-row justify-between">
          <View className="flex-1">
            <Text className="text-xs text-gray-500">
              Experience
            </Text>
            <Text className="mt-1 text-base font-bold text-gray-800">
              {doctor?.experience || 0} Years
            </Text>
          </View>

          <View className="flex-1">
            <Text className="text-xs text-gray-500">
              Specialty
            </Text>
            <Text className="mt-1 text-base font-bold text-gray-800">
              {doctor?.specialty || "N/A"}
            </Text>
          </View>
        </View>
      </View>

      {/* Overview */}
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-lg font-bold text-gray-900">
          Overview
        </Text>

        <Text className="text-xs text-gray-500">
          Appointment summary
        </Text>
      </View>

      {/* Statistics Cards */}
      <View className="mb-6 flex-row gap-3">
        <View
          className="flex-1 rounded-3xl p-4"
          style={{
            backgroundColor: "#2563EB",
            minHeight: 125,
            elevation: 5,
            shadowColor: "#2563EB",
            shadowOpacity: 0.22,
            shadowRadius: 9,
          }}
        >
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-white/20">
            <Ionicons
              name="calendar-outline"
              size={21}
              color="white"
            />
          </View>

          <Text className="mt-3 text-xs font-medium text-blue-100">
            Today's Appointments
          </Text>

          <Text className="mt-1 text-3xl font-bold text-white">
            {todaysAppointments.length}
          </Text>
        </View>

        <View
          className="flex-1 rounded-3xl p-4"
          style={{
            backgroundColor: "#F28B32",
            minHeight: 125,
            elevation: 5,
            shadowColor: "#F28B32",
            shadowOpacity: 0.20,
            shadowRadius: 9,
          }}
        >
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-white/20">
            <Ionicons
              name="time-outline"
              size={21}
              color="white"
            />
          </View>

          <Text className="mt-3 text-xs font-medium text-orange-50">
            Pending Requests
          </Text>

          <Text className="mt-1 text-3xl font-bold text-white">
            {pendingCount}
          </Text>
        </View>
      </View>

      {/* Quick Actions */}
      <Text className="mb-3 text-lg font-bold text-gray-900">
        Quick Actions
      </Text>

      <View className="mb-6 flex-row gap-3">
        <Pressable
          onPress={() => navigation.navigate("Patients")}
          className="flex-1 flex-row items-center rounded-2xl border border-white bg-white p-4"
          style={{
            elevation: 3,
            shadowColor: "#64748b",
            shadowOpacity: 0.08,
            shadowRadius: 7,
          }}
        >
          <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-blue-50">
            <Ionicons
              name="people-outline"
              size={23}
              color="#2563EB"
            />
          </View>

          <View className="flex-1">
            <Text className="font-bold text-gray-800">
              Patients
            </Text>
            <Text className="mt-1 text-xs text-gray-500">
              View patients
            </Text>
          </View>
        </Pressable>

        <Pressable
          onPress={() => navigation.getParent()?.navigate("Appointments")}
          className="flex-1 flex-row items-center rounded-2xl border border-white bg-white p-4"
          style={{
            elevation: 3,
            shadowColor: "#64748b",
            shadowOpacity: 0.08,
            shadowRadius: 7,
          }}
        >
          <View className="mr-3 h-11 w-11 items-center justify-center rounded-xl bg-green-50">
            <Ionicons
              name="calendar-clear-outline"
              size={22}
              color="#16A34A"
            />
          </View>

          <View className="flex-1">
            <Text className="font-bold text-gray-800">
              Appointments
            </Text>
            <Text className="mt-1 text-xs text-gray-500">
              Manage bookings
            </Text>
          </View>
        </Pressable>
      </View>

      {/* Today's Appointments */}
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-lg font-bold text-gray-900">
          Today's Appointments
        </Text>

        <Pressable
          onPress={() => navigation.getParent()?.navigate("Appointments")}
        >
          <Text className="text-sm font-semibold text-blue-600">
            View All
          </Text>
        </Pressable>
      </View>

      {todaysAppointments.length === 0 ? (
        <View
          className="items-center rounded-3xl border border-white bg-white px-5 py-8"
          style={{ elevation: 3 }}
        >
          <View className="mb-3 h-14 w-14 items-center justify-center rounded-full bg-blue-50">
            <Ionicons
              name="calendar-outline"
              size={28}
              color="#2563EB"
            />
          </View>

          <Text className="font-semibold text-gray-800">
            No appointments today
          </Text>

          <Text className="mt-1 text-center text-sm text-gray-500">
            Your scheduled appointments will appear here.
          </Text>
        </View>
      ) : (
        todaysAppointments.map((appointment) => (
          <View
            key={appointment._id}
            className="mb-3 rounded-3xl border border-white bg-white p-4"
            style={{
              elevation: 4,
              shadowColor: "#64748b",
              shadowOpacity: 0.09,
              shadowRadius: 9,
              shadowOffset: { width: 0, height: 3 },
            }}
          >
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
                    {appointment.patient?.name || "Patient"}
                  </Text>
                  <Text className="mt-1 text-xs text-gray-500">
                    {appointment.patient?.mobile || "N/A"}
                  </Text>
                </View>
              </View>

              <View
                className={`rounded-full px-3 py-1 ${appointment.status === "approved"
                  ? "bg-green-50"
                  : appointment.status === "pending"
                    ? "bg-orange-50"
                    : "bg-red-50"
                  }`}
              >
                <Text
                  className={`text-xs font-bold ${appointment.status === "approved"
                    ? "text-green-700"
                    : appointment.status === "pending"
                      ? "text-orange-700"
                      : "text-red-700"
                    }`}
                >
                  {appointment.status.toUpperCase()}
                </Text>
              </View>
            </View>

            <View className="my-4 h-px bg-gray-100" />

            <View className="flex-row items-center">
              <Ionicons
                name="time-outline"
                size={17}
                color="#64748B"
              />
              <Text className="ml-2 text-sm text-gray-600">
                {appointment.startTime} - {appointment.endTime}
              </Text>
            </View>

            <View className="mt-2 flex-row items-center">
              <Ionicons
                name="location-outline"
                size={17}
                color="#64748B"
              />
              <Text className="ml-2 flex-1 text-sm text-gray-600">
                {appointment.clinic?.name || "N/A"}
              </Text>
            </View>

            {appointment.status === "pending" && (
              <View className="mt-4 flex-row gap-3">
                <Pressable
                  disabled={updatingAppointmentId === appointment._id}
                  onPress={() =>
                    updateAppointmentStatus(appointment._id, "approve")
                  }
                  className="flex-1 items-center rounded-xl bg-green-600 py-3"
                >
                  <Text className="font-bold text-white">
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
                  className="flex-1 items-center rounded-xl bg-red-50 py-3"
                >
                  <Text className="font-bold text-red-600">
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
