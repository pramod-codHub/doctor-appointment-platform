
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { useFocusEffect, CommonActions } from "@react-navigation/native";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import axios from "axios";
import * as SecureStore from "expo-secure-store";

import API_BASE_URL from "../config/api";
import type { PatientTabParamList } from "../navigation/types";

type Props = BottomTabScreenProps<PatientTabParamList, "Profile">;

interface PatientProfile {
    id: string;
    name: string;
    mobile: string;
    isMobileVerified: boolean;
}

export default function ProfileScreen({ navigation }: Props) {
    const [profile, setProfile] = useState<PatientProfile | null>(null);
    const [loading, setLoading] = useState(true);

    const loadProfile = async () => {
        try {
            const token = await SecureStore.getItemAsync("authToken");

            if (!token) {
                throw new Error("Authentication token not found");
            }

            const response = await axios.get(
                `${API_BASE_URL}/patients/me`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setProfile(response.data.patient || response.data);
        } catch (error) {
            console.log("Profile loading error:", error);
            Alert.alert("Error", "Unable to load your profile.");
        } finally {
            setLoading(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            loadProfile();
        }, [])
    );

    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure you want to log out?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await SecureStore.deleteItemAsync("authToken");

                            navigation.getParent()?.dispatch(
                                CommonActions.reset({
                                    index: 0,
                                    routes: [{ name: "Home" }],
                                })
                            );
                        } catch {
                            Alert.alert("Error", "Unable to log out.");
                        }
                    },
                },
            ]
        );
    };

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-gray-50">
                <ActivityIndicator size="large" color="#2563EB" />
            </View>
        );
    }

    return (
        <ScrollView className="flex-1 bg-gray-50">
            <View className="p-5">
                <Text className="text-2xl font-bold text-gray-900">
                    My Profile
                </Text>

                <View className="mt-6 items-center rounded-2xl bg-white p-6">
                    <View className="h-20 w-20 items-center justify-center rounded-full bg-blue-100">
                        <Text className="text-3xl font-bold text-blue-600">
                            {profile?.name?.charAt(0).toUpperCase() || "P"}
                        </Text>
                    </View>

                    <Text className="mt-4 text-xl font-bold text-gray-900">
                        {profile?.name || "Patient"}
                    </Text>

                    <Text className="mt-1 text-gray-500">
                        +91 {profile?.mobile}
                    </Text>

                    <Text className="mt-3 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
                        {profile?.isMobileVerified
                            ? "Mobile Verified"
                            : "Not Verified"}
                    </Text>
                </View>

                <Text className="mb-3 mt-7 text-lg font-bold text-gray-900">
                    Account Settings
                </Text>

                <Pressable
                    onPress={() => Alert.alert("Coming Soon", "Edit Profile will be available soon.")}
                    className="mb-3 rounded-xl bg-white p-4"
                >
                    <Text className="font-semibold text-gray-800">
                        Edit Profile
                    </Text>
                    <Text className="mt-1 text-sm text-gray-500">
                        Update your personal information
                    </Text>
                </Pressable>

                <Pressable
                    onPress={handleLogout}
                    className="mt-5 rounded-xl border border-red-200 bg-white p-4"
                >
                    <Text className="text-center font-bold text-red-600">
                        Logout
                    </Text>
                </Pressable>
            </View>
        </ScrollView>
    );
}
