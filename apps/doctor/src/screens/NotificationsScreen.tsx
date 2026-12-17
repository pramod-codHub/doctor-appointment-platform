import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Pressable,
    RefreshControl,
    Text,
    View,
} from "react-native";
import axios from "axios";
import * as SecureStore from "expo-secure-store";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CommonActions } from "@react-navigation/native";
import API_BASE_URL from "../config/api";
import type { HomeStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<
    HomeStackParamList,
    "Notifications"
>;

interface DoctorNotification {
    _id: string;
    type: "appointment_booked" | "appointment_cancelled" | "appointment_rescheduled";
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
}

export default function NotificationsScreen({ navigation }: Props) {
    const [notifications, setNotifications] = useState<DoctorNotification[]>([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [updatingId, setUpdatingId] = useState<string | null>(null);
    const [markingAll, setMarkingAll] = useState(false);

    const navigateToLogin = () => {
        navigation.getParent()?.getParent()?.dispatch(
            CommonActions.reset({
                index: 0,
                routes: [{ name: "Login" }],
            })
        );
    };

    const getAuthConfig = async () => {
        const token = await SecureStore.getItemAsync("doctorAuthToken");
        if (!token) {
            navigateToLogin()
            return null;
        }
        return { headers: { Authorization: `Bearer ${token}` } };
    };

    const loadNotifications = useCallback(async () => {
        try {
            const config = await getAuthConfig();
            if (!config) return;

            const response = await axios.get(
                `${API_BASE_URL}/notifications/doctor?page=1&limit=50`,
                config
            );
            setNotifications(response.data.notifications ?? []);
            setUnreadCount(response.data.unreadCount ?? 0);
        } catch (error) {
            console.error("Load notifications error:", error);
            if (
                axios.isAxiosError(error) &&
                (error.response?.status === 401 || error.response?.status === 403)
            ) {
                await SecureStore.deleteItemAsync("doctorAuthToken");
                await SecureStore.deleteItemAsync("doctorProfile");
                navigateToLogin()
                return;
            }
            Alert.alert("Error", "Unable to load notifications. Please try again.");
        }
    }, [navigation]);

    useEffect(() => {
        const initialize = async () => {
            setLoading(true);
            await loadNotifications();
            setLoading(false);
        };
        initialize();
    }, [loadNotifications]);

    const handleRefresh = async () => {
        setRefreshing(true);
        await loadNotifications();
        setRefreshing(false);
    };

    const markAsRead = async (item: DoctorNotification) => {
        if (item.isRead) return;
        try {
            setUpdatingId(item._id);
            const config = await getAuthConfig();
            if (!config) return;

            await axios.patch(
                `${API_BASE_URL}/notifications/doctor/${item._id}/read`,
                {},
                config
            );
            setNotifications((current) =>
                current.map((notification) =>
                    notification._id === item._id
                        ? { ...notification, isRead: true }
                        : notification
                )
            );
            setUnreadCount((count) => Math.max(0, count - 1));
        } catch (error) {
            console.error("Mark notification read error:", error);
            Alert.alert("Error", "Unable to update this notification.");
        } finally {
            setUpdatingId(null);
        }
    };

    const markAllAsRead = async () => {
        if (unreadCount === 0) return;
        try {
            setMarkingAll(true);
            const config = await getAuthConfig();
            if (!config) return;

            await axios.patch(`${API_BASE_URL}/notifications/doctor/read-all`, {}, config);
            setNotifications((current) =>
                current.map((item) => ({ ...item, isRead: true }))
            );
            setUnreadCount(0);
        } catch (error) {
            console.error("Mark all notifications read error:", error);
            Alert.alert("Error", "Unable to mark all notifications as read.");
        } finally {
            setMarkingAll(false);
        }
    };

    const formatDate = (value: string) => {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
    };

    const typeLabel = (type: DoctorNotification["type"]) => {
        switch (type) {
            case "appointment_booked": return "NEW BOOKING";
            case "appointment_cancelled": return "CANCELLED";
            case "appointment_rescheduled": return "RESCHEDULED";
        }
    };

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-gray-100">
                <ActivityIndicator size="large" color="#2563EB" />
                <Text className="mt-3 text-gray-600">Loading notifications...</Text>
            </View>
        );
    }

    return (
        <View className="flex-1 bg-gray-100 px-4 pt-4">
            <View className="mb-4 flex-row items-center justify-between">
                <View>
                    <Text className="text-xl font-bold text-gray-900">Notifications</Text>
                    <Text className="mt-1 text-sm text-gray-500">{unreadCount} unread</Text>
                </View>
                <Pressable
                    disabled={unreadCount === 0 || markingAll}
                    onPress={markAllAsRead}
                    className={`rounded-lg px-3 py-2 ${unreadCount === 0 || markingAll ? "bg-gray-300" : "bg-blue-600"
                        }`}
                >
                    <Text className="font-semibold text-white">
                        {markingAll ? "Please wait..." : "Mark all read"}
                    </Text>
                </Pressable>
            </View>

            <FlatList
                data={notifications}
                keyExtractor={(item) => item._id}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
                contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
                ListEmptyComponent={
                    <View className="mt-10 rounded-xl bg-white p-6">
                        <Text className="text-center text-base font-semibold text-gray-700">
                            No notifications yet
                        </Text>
                        <Text className="mt-2 text-center text-sm text-gray-500">
                            Appointment updates will appear here.
                        </Text>
                    </View>
                }
                renderItem={({ item }) => (
                    <Pressable
                        onPress={() => markAsRead(item)}
                        disabled={item.isRead || updatingId === item._id}
                        className={`mb-3 rounded-xl border p-4 ${item.isRead ? "border-gray-200 bg-white" : "border-blue-200 bg-blue-50"
                            }`}
                    >
                        <View className="flex-row items-start justify-between">
                            <Text className="flex-1 text-base font-bold text-gray-900">{item.title}</Text>
                            {!item.isRead && <View className="ml-2 mt-1 h-2.5 w-2.5 rounded-full bg-blue-600" />}
                        </View>
                        <Text className="mt-2 text-sm leading-5 text-gray-700">{item.message}</Text>
                        <View className="mt-3 flex-row items-center justify-between">
                            <Text className="text-xs font-semibold text-blue-700">{typeLabel(item.type)}</Text>
                            <Text className="text-xs text-gray-500">{formatDate(item.createdAt)}</Text>
                        </View>
                        {!item.isRead && (
                            <Text className="mt-3 text-xs font-semibold text-blue-700">
                                {updatingId === item._id ? "Updating..." : "Tap to mark as read"}
                            </Text>
                        )}
                    </Pressable>
                )}
            />
        </View>
    );
}
