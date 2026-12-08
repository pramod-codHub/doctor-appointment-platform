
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
import type { NativeStackScreenProps } from "@react-navigation/native-stack";

import API_BASE_URL from "../config/api";
import type { RootStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
    const [mobile, setMobile] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSendOTP = async () => {
        if (!/^\d{10}$/.test(mobile)) {
            Alert.alert("Invalid Mobile", "Enter a valid 10-digit mobile number.");
            return;
        }

        try {
            setLoading(true);

            await axios.post(`${API_BASE_URL}/doctor-auth/send`, {
                mobile,
            });

            navigation.navigate("OTP", { mobile });
        } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                Alert.alert(
                    "Login Failed",
                    error.response?.data?.message || "Unable to send OTP."
                );
            } else {
                Alert.alert("Error", "Something went wrong.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <View className="flex-1 justify-center bg-white px-6">
            <Text className="text-3xl font-bold text-blue-900">
                Doctor Login
            </Text>

            <Text className="mt-2 text-gray-500">
                Enter your registered mobile number.
            </Text>

            <Text className="mt-8 font-semibold text-gray-800">
                Mobile Number
            </Text>

            <TextInput
                value={mobile}
                onChangeText={setMobile}
                placeholder="Enter 10-digit mobile number"
                keyboardType="number-pad"
                maxLength={10}
                className="mt-2 rounded-xl border border-gray-300 p-4 text-base"
            />

            <Pressable
                onPress={handleSendOTP}
                disabled={loading}
                className="mt-6 items-center rounded-xl bg-blue-600 p-4"
            >
                {loading ? (
                    <ActivityIndicator color="white" />
                ) : (
                    <Text className="font-bold text-white">
                        Send OTP
                    </Text>
                )}
            </Pressable>
        </View>
    );
}
