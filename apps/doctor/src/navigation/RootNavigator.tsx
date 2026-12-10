
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    Text,
    View,
} from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NavigationContainer } from "@react-navigation/native";
import axios from "axios";
import * as SecureStore from "expo-secure-store";
import type { RootStackParamList } from "./types";
import LoginScreen from "../screens/LoginScreen";
import DashboardScreen from "../screens/DashboardScreen";
import OTPScreen from "../screens/OTPScreen";
import PatientsScreen from "../screens/PatientsScreen";
import AppointmentsScreen from "../screens/AppointmentsScreen";
import ProfileScreen from "../screens/ProfileScreen";
import API_BASE_URL from "../config/api";
import NotificationsScreen from "../screens/NotificationsScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [status, setStatus] = useState<
        "checking" | "ready" | "error"
    >("checking");

    const checkAuthentication = async () => {
        try {
            setStatus("checking");

            // 1. Read saved doctor token
            const token = await SecureStore.getItemAsync(
                "doctorAuthToken"
            );

            // 2. If token does not exist, open Login
            if (!token) {
                setIsAuthenticated(false);
                setStatus("ready");
                return;
            }

            // 3. Verify token by calling protected profile API
            const response = await axios.get(
                `${API_BASE_URL}/doctor-auth/me`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            // 4. Save latest doctor profile
            await SecureStore.setItemAsync(
                "doctorProfile",
                JSON.stringify(response.data.doctor)
            );

            // 5. Open Dashboard
            setIsAuthenticated(true);
            setStatus("ready");

        } catch (error) {
            // 6. Clear credentials only if token is invalid
            if (
                axios.isAxiosError(error) &&
                (error.response?.status === 401 ||
                    error.response?.status === 403)
            ) {
                await SecureStore.deleteItemAsync("doctorAuthToken");
                await SecureStore.deleteItemAsync("doctorProfile");

                setIsAuthenticated(false);
                setStatus("ready");
                return;
            }

            // Network/server errors should not delete the token
            console.error("Doctor authentication check failed:", error);
            setStatus("error");
        }
    };

    // Run authentication check when the app starts
    useEffect(() => {
        checkAuthentication();
    }, []);

    // 7. Show loading screen while checking token
    if (status === "checking") {
        return (
            <View className="flex-1 items-center justify-center bg-white">
                <ActivityIndicator size="large" color="#16A34A" />
                <Text className="mt-3 text-gray-600">
                    Checking authentication...
                </Text>
            </View>
        );
    }

    // 8. Show retry option if backend is unavailable
    if (status === "error") {
        return (
            <View className="flex-1 items-center justify-center bg-white px-6">
                <Text className="mb-4 text-center text-lg font-semibold">
                    Unable to connect to the server.
                </Text>

                <Pressable
                    onPress={checkAuthentication}
                    className="rounded-lg bg-green-600 px-6 py-3"
                >
                    <Text className="font-semibold text-white">
                        Retry
                    </Text>
                </Pressable>
            </View>
        );
    }

    // 9. Display navigation after authentication check
    return (
        <NavigationContainer>
            <Stack.Navigator
                initialRouteName={
                    isAuthenticated ? "Dashboard" : "Login"
                }
            >
                <Stack.Screen
                    name="Login"
                    component={LoginScreen}
                    options={{ title: "Doctor Login" }}
                />

                <Stack.Screen
                    name="Dashboard"
                    component={DashboardScreen}
                    options={{ title: "Dashboard" }}
                />

                <Stack.Screen
                    name="OTP"
                    component={OTPScreen}
                    options={{ title: "Verify OTP" }}
                />

                <Stack.Screen
                    name="Patients"
                    component={PatientsScreen}
                />

                <Stack.Screen
                    name="Appointments"
                    component={AppointmentsScreen}
                    options={{ title: "All Appointments" }}
                />

                <Stack.Screen
                    name="Profile"
                    component={ProfileScreen}
                    options={{ title: "My Profile" }}
                />

                <Stack.Screen
                    name="Notifications"
                    component={NotificationsScreen}
                    options={{ title: "Notifications" }}
                />
            </Stack.Navigator>
        </NavigationContainer>
    );
}
