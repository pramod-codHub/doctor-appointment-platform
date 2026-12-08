
import { useState } from "react";
import {
    View,
    Text,
    TextInput,
    Pressable,
    Alert,
    ActivityIndicator,
} from "react-native";

import axios from "axios";
import * as SecureStore from "expo-secure-store";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import API_BASE_URL from "../config/api";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "OTP">;

export default function OTPScreen({ route, navigation }: Props) {
    const { mobile } = route.params;

    const [otp, setOtp] = useState("");
    const [loading, setLoading] = useState(false);

    const handleVerifyOTP = async () => {
        if (!/^\d{6}$/.test(otp)) {
            Alert.alert("Invalid OTP", "Enter a valid 6-digit OTP.");
            return;
        }

        try {
            setLoading(true);

            const response = await axios.post(
                `${API_BASE_URL}/doctor-auth/verify`,
                {
                    mobile,
                    otp,
                }
            );

            const token = response.data.token;

            if (!token) {
                throw new Error("Authentication token was not returned.");
            }

            await SecureStore.setItemAsync("doctorAuthToken", token);

            await SecureStore.setItemAsync(
                "doctorProfile",
                JSON.stringify(response.data.doctor)
            );

            navigation.replace("Dashboard");

        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                Alert.alert(
                    "Verification Failed",
                    error.response?.data?.message || "Unable to verify OTP."
                );
            } else {
                Alert.alert(
                    "Error",
                    error instanceof Error
                        ? error.message
                        : "Something went wrong."
                );
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <View className="flex-1 justify-center bg-white px-6">
            <Text className="text-3xl font-bold text-blue-900">
                Verify OTP
            </Text>

            <Text className="mt-3 text-gray-500">
                Enter the OTP sent to {mobile}
            </Text>

            <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="Enter 6-digit OTP"
                keyboardType="number-pad"
                maxLength={6}
                className="mt-8 rounded-xl border border-gray-300 p-4 text-center text-xl tracking-widest"
            />

            <Pressable
                onPress={handleVerifyOTP}
                disabled={loading}
                className="mt-6 items-center rounded-xl bg-blue-600 p-4"
            >
                {loading ? (
                    <ActivityIndicator color="white" />
                ) : (
                    <Text className="font-bold text-white">
                        Verify OTP
                    </Text>
                )}
            </Pressable>
        </View>
    );
}
