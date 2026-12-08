
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Pressable,
    RefreshControl,
    Text,
    TextInput,
    View,
} from "react-native";
import axios from "axios";
import * as SecureStore from "expo-secure-store";

import API_BASE_URL from "../config/api";

type Patient = {
    _id: string;
    name: string;
    mobile: string;
    isMobileVerified: boolean;
    totalAppointments: number;
    latestAppointment: {
        _id: string;
        appointmentDate: string;
        startTime: string;
        endTime: string;
        status: "pending" | "approved" | "rejected" | "cancelled";
        clinic: string;
    };
};

const PatientsScreen = () => {
    const [patients, setPatients] = useState<Patient[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const fetchPatients = useCallback(
        async (currentPage = 1, searchText = search) => {
            try {
                const token = await SecureStore.getItemAsync("doctorAuthToken");

                if (!token) {
                    Alert.alert("Login required", "Please log in again.");
                    return;
                }

                const response = await axios.get(
                    `${API_BASE_URL}/appointments/doctor/patients`,
                    {
                        params: {
                            page: currentPage,
                            limit: 10,
                            search: searchText,
                        },
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                setPatients(response.data.patients);
                setTotalPages(response.data.totalPages);
                setPage(response.data.currentPage);
            } catch (error) {
                console.error("Fetch patients error:", error);
                Alert.alert("Error", "Unable to fetch patients.");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [search]
    );

    useEffect(() => {
        fetchPatients(1, search);
    }, [fetchPatients, search]);

    const handleRefresh = () => {
        setRefreshing(true);
        fetchPatients(page, search);
    };

    const formatDate = (date: string) => {
        return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    };

    const renderPatient = ({ item }: { item: Patient }) => (
        <View className="mb-3 rounded-xl border border-gray-200 bg-white p-4">
            <View className="flex-row items-center justify-between">
                <Text className="text-lg font-bold text-gray-800">
                    {item.name}
                </Text>

                {item.isMobileVerified && (
                    <Text className="text-xs font-semibold text-green-600">
                        Verified
                    </Text>
                )}
            </View>

            <Text className="mt-1 text-sm text-gray-600">
                Mobile: {item.mobile}
            </Text>

            <View className="my-3 h-px bg-gray-200" />

            <Text className="text-sm text-gray-700">
                Total appointments: {item.totalAppointments}
            </Text>

            <Text className="mt-1 text-sm text-gray-700">
                Latest appointment:{" "}
                {formatDate(item.latestAppointment.appointmentDate)}
            </Text>

            <Text className="mt-1 text-sm text-gray-700">
                Time: {item.latestAppointment.startTime} -{" "}
                {item.latestAppointment.endTime}
            </Text>

            <Text className="mt-1 text-sm text-gray-700">
                Status: {item.latestAppointment.status.toUpperCase()}
            </Text>
        </View>
    );

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-gray-50">
                <ActivityIndicator size="large" color="#2563eb" />
                <Text className="mt-3 text-gray-600">Loading patients...</Text>
            </View>
        );
    }

    return (
        <View className="flex-1 bg-gray-50 px-4 pt-4">
            <Text className="mb-1 text-2xl font-bold text-gray-900">
                Patients
            </Text>

            <Text className="mb-4 text-sm text-gray-500">
                Patients who have appointments with you
            </Text>

            <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search by patient name or mobile"
                className="mb-4 rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-800"
            />

            <FlatList
                data={patients}
                keyExtractor={(item) => item._id}
                renderItem={renderPatient}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                    />
                }
                ListEmptyComponent={
                    <Text className="mt-10 text-center text-gray-500">
                        No patients found.
                    </Text>
                }
                ListFooterComponent={
                    patients.length > 0 ? (
                        <View className="mb-6 flex-row items-center justify-between">
                            <Pressable
                                disabled={page <= 1}
                                onPress={() => fetchPatients(page - 1)}
                                className={`rounded-lg px-4 py-2 ${page <= 1 ? "bg-gray-300" : "bg-blue-600"
                                    }`}
                            >
                                <Text className="font-semibold text-white">Previous</Text>
                            </Pressable>

                            <Text className="text-sm text-gray-600">
                                Page {page} of {totalPages}
                            </Text>

                            <Pressable
                                disabled={page >= totalPages}
                                onPress={() => fetchPatients(page + 1)}
                                className={`rounded-lg px-4 py-2 ${page >= totalPages ? "bg-gray-300" : "bg-blue-600"
                                    }`}
                            >
                                <Text className="font-semibold text-white">Next</Text>
                            </Pressable>
                        </View>
                    ) : null
                }
            />
        </View>
    );
};

export default PatientsScreen;
