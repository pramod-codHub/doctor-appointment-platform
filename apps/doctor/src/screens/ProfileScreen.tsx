
import { useCallback, useEffect, useState } from "react";

import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";

import axios from "axios";
import * as SecureStore from "expo-secure-store";
import { CommonActions } from "@react-navigation/native";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import type { DoctorTabParamList } from "../navigation/types";
import DateTimePicker from "@react-native-community/datetimepicker";
import API_BASE_URL from "../config/api";


interface Certification {
    _id: string;
    title: string;
    issuingOrganization: string;
    certificateNumber?: string;
    issueDate?: string;
    expiryDate?: string;
    certificateUrl?: string;
}

interface CertificationForm {
    title: string;
    issuingOrganization: string;
    certificateNumber: string;
    issueDate: string;
    certificateUrl?: string;
}

const emptyCertificationForm: CertificationForm = {
    title: "",
    issuingOrganization: "",
    certificateNumber: "",
    issueDate: "",
    certificateUrl: "",
};


type Props = BottomTabScreenProps<DoctorTabParamList, "Profile">;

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
            _id?: string;
            name: string;
            address?: string;
            city: string;
            state?: string;
        };
        consultationFee: number;
    }[];
}

export default function ProfileScreen({ navigation }: Props) {
    const [doctor, setDoctor] = useState<Doctor | null>(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    const [certifications, setCertifications] = useState<Certification[]>([]);
    const [certificationsLoading, setCertificationsLoading] = useState(false);
    const [certificationSaving, setCertificationSaving] = useState(false);
    const [showCertificationForm, setShowCertificationForm] = useState(false);
    const [editingCertificationId, setEditingCertificationId] = useState<string | null>(null);
    const [showIssueDatePicker, setShowIssueDatePicker] = useState(false);

    const [certificationForm, setCertificationForm] =
        useState<CertificationForm>(emptyCertificationForm);

    const navigateToLogin = () => {
        navigation.getParent()?.dispatch(
            CommonActions.reset({
                index: 0,
                routes: [{ name: "Login" }],
            })
        );
    };
    // Fetch logged-in doctor's profile
    const loadProfile = useCallback(async () => {
        try {
            const token = await SecureStore.getItemAsync(
                "doctorAuthToken"
            );

            if (!token) {
                navigateToLogin();
                return;
            }

            const response = await axios.get(
                `${API_BASE_URL}/doctor-auth/me`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const doctorData = response.data.doctor;

            setDoctor(doctorData);

            await SecureStore.setItemAsync(
                "doctorProfile",
                JSON.stringify(doctorData)
            );

        } catch (error) {
            console.error("Profile loading error:", error);

            if (
                axios.isAxiosError(error) &&
                (error.response?.status === 401 ||
                    error.response?.status === 403)
            ) {
                await SecureStore.deleteItemAsync("doctorAuthToken");
                await SecureStore.deleteItemAsync("doctorProfile");

                navigateToLogin();
                return;
            }

            Alert.alert(
                "Error",
                "Unable to load doctor profile."
            );
        } finally {
            setLoading(false);
        }
    }, [navigation]);

    const loadCertifications = useCallback(async () => {
        try {
            setCertificationsLoading(true);

            const token = await SecureStore.getItemAsync("doctorAuthToken");

            if (!token) {
                navigateToLogin();
                return;
            }

            const response = await axios.get(
                `${API_BASE_URL}/certifications/my-certifications`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setCertifications(response.data.certifications || []);
        } catch (error) {
            console.error("Certification loading error:", error);

            Alert.alert(
                "Error",
                "Unable to load certifications."
            );
        } finally {
            setCertificationsLoading(false);
        }
    }, [navigation]);

    const formatDate = (date: Date) => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    };

    const handleEditCertification = (item: Certification) => {
        setCertificationForm({
            title: item.title || "",
            issuingOrganization: item.issuingOrganization || "",
            certificateNumber: item.certificateNumber || "",
            issueDate: item.issueDate
                ? item.issueDate.substring(0, 10)
                : "",
        });

        setEditingCertificationId(item._id);
        setShowIssueDatePicker(false);
        setShowCertificationForm(true);
    };

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    useEffect(() => {
        loadCertifications();
    }, [loadCertifications]);


    const resetCertificationForm = () => {
        setCertificationForm(emptyCertificationForm);
        setEditingCertificationId(null);
        setShowCertificationForm(false);
    };

    const handleAddCertification = () => {
        setCertificationForm(emptyCertificationForm);
        setEditingCertificationId(null);
        setShowCertificationForm(true);
    };


    const handleSaveCertification = async () => {
        if (
            !certificationForm.title.trim() ||
            !certificationForm.issuingOrganization.trim()
        ) {
            Alert.alert(
                "Validation Error",
                "Certification title and issuing organization are required."
            );
            return;
        }

        const datePattern = /^\d{4}-\d{2}-\d{2}$/;

        for (const date of [
            certificationForm.issueDate,
        ]) {
            if (date && !datePattern.test(date)) {
                Alert.alert(
                    "Validation Error",
                    "Please enter dates in YYYY-MM-DD format."
                );
                return;
            }

            if (date && Number.isNaN(Date.parse(`${date}T00:00:00`))) {
                Alert.alert("Validation Error", "Please enter valid dates.");
                return;
            }
        }

        try {
            setCertificationSaving(true);

            const token = await SecureStore.getItemAsync("doctorAuthToken");

            if (!token) {
                navigateToLogin();
                return;
            }

            const payload = {
                title: certificationForm.title.trim(),
                issuingOrganization: certificationForm.issuingOrganization.trim(),
                certificateNumber:
                    certificationForm.certificateNumber.trim(),
                issueDate: certificationForm.issueDate || undefined,
            };

            const config = {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            };

            if (editingCertificationId) {
                await axios.put(
                    `${API_BASE_URL}/certifications/${editingCertificationId}`,
                    payload,
                    config
                );
            } else {
                await axios.post(
                    `${API_BASE_URL}/certifications`,
                    payload,
                    config
                );
            }

            resetCertificationForm();
            await loadCertifications();

            Alert.alert(
                "Success",
                editingCertificationId
                    ? "Certification updated successfully."
                    : "Certification added successfully."
            );
        } catch (error) {
            console.error("Save certification error:", error);

            const message = axios.isAxiosError(error)
                ? error.response?.data?.message
                : undefined;

            Alert.alert(
                "Error",
                message || "Unable to save certification."
            );
        } finally {
            setCertificationSaving(false);
        }
    };

    const handleDeleteCertification = (id: string) => {
        Alert.alert(
            "Delete Certification",
            "Are you sure you want to delete this certification?",
            [
                {
                    text: "Cancel",
                    style: "cancel",
                },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const token = await SecureStore.getItemAsync(
                                "doctorAuthToken"
                            );

                            if (!token) {
                                navigateToLogin();
                                return;
                            }

                            await axios.delete(
                                `${API_BASE_URL}/certifications/${id}`,
                                {
                                    headers: {
                                        Authorization: `Bearer ${token}`,
                                    },
                                }
                            );

                            setCertifications((previous) =>
                                previous.filter((item) => item._id !== id)
                            );

                            Alert.alert(
                                "Success",
                                "Certification deleted successfully."
                            );
                        } catch (error) {
                            console.error("Delete certification error:", error);

                            Alert.alert(
                                "Error",
                                "Unable to delete certification."
                            );
                        }
                    },
                },
            ]
        );
    };


    // Update profile
    const handleSaveProfile = async () => {
        if (!doctor) return;

        if (
            !doctor.name.trim() ||
            !doctor.specialty.trim() ||
            !doctor.qualification.trim()
        ) {
            Alert.alert(
                "Validation Error",
                "Please fill in all required fields."
            );
            return;
        }

        if (
            doctor.experience < 0 ||
            !Number.isFinite(Number(doctor.experience))
        ) {
            Alert.alert(
                "Validation Error",
                "Please enter valid experience."
            );
            return;
        }

        try {
            setSaving(true);

            const token = await SecureStore.getItemAsync(
                "doctorAuthToken"
            );

            if (!token) {
                navigateToLogin();
                return;
            }

            const payload = {
                name: doctor.name.trim(),
                email: doctor.email?.trim() || "",
                specialty: doctor.specialty.trim(),
                qualification: doctor.qualification.trim(),
                experience: Number(doctor.experience),
            };

            const response = await axios.put(
                `${API_BASE_URL}/doctors/${doctor._id}`,
                payload,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            const updatedDoctor = response.data.doctor;

            setDoctor(updatedDoctor);

            await SecureStore.setItemAsync(
                "doctorProfile",
                JSON.stringify(updatedDoctor)
            );

            setIsEditing(false);

            Alert.alert(
                "Success",
                "Your profile has been updated successfully."
            );

        } catch (error) {
            console.error("Profile update error:", error);

            const message = axios.isAxiosError(error)
                ? error.response?.data?.message
                : undefined;

            Alert.alert(
                "Update Failed",
                message || "Unable to update profile."
            );
        } finally {
            setSaving(false);
        }
    };

    const updateField = (
        field: keyof Doctor,
        value: string
    ) => {
        setDoctor((previous) =>
            previous
                ? {
                    ...previous,
                    [field]:
                        field === "experience"
                            ? Number(value)
                            : value,
                }
                : previous
        );
    };

    const renderField = (
        label: string,
        field: keyof Doctor,
        keyboardType: "default" | "email-address" | "numeric" = "default"
    ) => (
        <View className="mb-4">
            <Text className="mb-2 font-semibold text-gray-600">
                {label}
            </Text>

            <TextInput
                value={String(doctor?.[field] ?? "")}
                editable={isEditing && !saving}
                onChangeText={(value) => updateField(field, value)}
                keyboardType={keyboardType}
                autoCapitalize={
                    keyboardType === "email-address"
                        ? "none"
                        : "sentences"
                }
                className={`rounded-xl border px-4 py-3 text-gray-900 ${isEditing
                    ? "border-blue-400 bg-white"
                    : "border-gray-200 bg-gray-100"
                    }`}
            />
        </View>
    );

    if (loading) {
        return (
            <View className="flex-1 items-center justify-center bg-gray-100">
                <ActivityIndicator size="large" color="#2563EB" />

                <Text className="mt-3 text-gray-600">
                    Loading profile...
                </Text>
            </View>
        );
    }

    if (!doctor) {
        return (
            <View className="flex-1 items-center justify-center bg-gray-100 p-5">
                <Text className="text-gray-600">
                    Doctor profile not available.
                </Text>

                <Pressable
                    onPress={loadProfile}
                    className="mt-4 rounded-lg bg-blue-600 px-5 py-3"
                >
                    <Text className="font-bold text-white">
                        Retry
                    </Text>
                </Pressable>
            </View>
        );
    }

    return (
        <ScrollView
            className="flex-1 bg-gray-100"
            contentContainerStyle={{ padding: 20 }}
            keyboardShouldPersistTaps="handled"
        >
            {/* Profile Header */}
            <View className="mb-6 items-center rounded-xl bg-blue-900 p-6">
                <View className="mb-3 h-20 w-20 items-center justify-center rounded-full bg-white">
                    <Text className="text-3xl font-bold text-blue-900">
                        {doctor.name.charAt(0).toUpperCase()}
                    </Text>
                </View>

                <Text className="text-xl font-bold text-white">
                    {doctor.name}
                </Text>

                <Text className="mt-1 text-blue-100">
                    {doctor.specialty}
                </Text>

                <Text className="mt-2 text-xs text-blue-100">
                    {doctor.isMobileVerified
                        ? "Verified Doctor"
                        : "Mobile Not Verified"}
                </Text>
            </View>

            {/* Personal Information */}
            <View className="rounded-xl bg-white p-5">
                <View className="mb-5 flex-row items-center justify-between">
                    <Text className="text-lg font-bold text-gray-900">
                        Personal Information
                    </Text>

                    {!isEditing && (
                        <Pressable
                            onPress={() => setIsEditing(true)}
                        >
                            <Text className="font-bold text-blue-600">
                                Edit
                            </Text>
                        </Pressable>
                    )}
                </View>

                {renderField("Full Name", "name")}

                {renderField(
                    "Email Address",
                    "email",
                    "email-address"
                )}

                {renderField("Specialty", "specialty")}

                {renderField(
                    "Qualification",
                    "qualification"
                )}

                {renderField(
                    "Experience (Years)",
                    "experience",
                    "numeric"
                )}

                {/* Mobile is read-only because changing it requires OTP verification */}
                <View className="mb-4">
                    <Text className="mb-2 font-semibold text-gray-600">
                        Mobile Number
                    </Text>

                    <TextInput
                        value={doctor.mobile}
                        editable={false}
                        className="rounded-xl border border-gray-200 bg-gray-100 px-4 py-3 text-gray-500"
                    />

                    <Text className="mt-1 text-xs text-gray-400">
                        Mobile number cannot be changed here.
                    </Text>
                </View>

                {isEditing && (
                    <View className="mt-3 flex-row gap-3">
                        <Pressable
                            disabled={saving}
                            onPress={() => {
                                setIsEditing(false);
                                loadProfile();
                            }}
                            className="flex-1 rounded-xl bg-gray-200 p-4"
                        >
                            <Text className="text-center font-bold text-gray-700">
                                Cancel
                            </Text>
                        </Pressable>

                        <Pressable
                            disabled={saving}
                            onPress={handleSaveProfile}
                            className="flex-1 rounded-xl bg-blue-600 p-4"
                        >
                            <Text className="text-center font-bold text-white">
                                {saving ? "Saving..." : "Save Changes"}
                            </Text>
                        </Pressable>
                    </View>
                )}
            </View>

            {/* Clinic Information */}
            <View className="mt-5 rounded-xl bg-white p-5">
                <Text className="mb-4 text-lg font-bold text-gray-900">
                    Clinic Information
                </Text>

                {doctor.clinics?.length ? (
                    doctor.clinics.map((item, index) => (
                        <View
                            key={item.clinic._id || index}
                            className="mb-3 rounded-lg bg-gray-50 p-4"
                        >
                            <Text className="font-bold text-gray-900">
                                {item.clinic.name}
                            </Text>

                            <Text className="mt-1 text-gray-600">
                                {item.clinic.address
                                    ? `${item.clinic.address}, `
                                    : ""}
                                {item.clinic.city}
                                {item.clinic.state
                                    ? `, ${item.clinic.state}`
                                    : ""}
                            </Text>

                            <Text className="mt-2 font-semibold text-green-700">
                                Consultation Fee: ₹{item.consultationFee}
                            </Text>
                        </View>
                    ))
                ) : (
                    <Text className="text-gray-500">
                        No clinic information available.
                    </Text>
                )}
            </View>


            {/* Certifications Section */}

            {/* Certification Title */}
            <View className="mb-3">
                <Text className="mb-2 font-semibold text-gray-600">
                    Certification Title
                </Text>

                <TextInput
                    value={certificationForm.title}
                    onChangeText={(value) =>
                        setCertificationForm((previous) => ({
                            ...previous,
                            title: value,
                        }))
                    }
                    editable={!certificationSaving}
                    placeholder="Enter certification title"
                    className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
            </View>

            {/* Issuing Organization */}
            <View className="mb-3">
                <Text className="mb-2 font-semibold text-gray-600">
                    Issuing Organization
                </Text>

                <TextInput
                    value={certificationForm.issuingOrganization}
                    onChangeText={(value) =>
                        setCertificationForm((previous) => ({
                            ...previous,
                            issuingOrganization: value,
                        }))
                    }
                    editable={!certificationSaving}
                    placeholder="Enter issuing organization"
                    className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
            </View>

            {/* Certificate Number */}
            <View className="mb-3">
                <Text className="mb-2 font-semibold text-gray-600">
                    Certificate Number (Optional)
                </Text>

                <TextInput
                    value={certificationForm.certificateNumber}
                    onChangeText={(value) =>
                        setCertificationForm((previous) => ({
                            ...previous,
                            certificateNumber: value,
                        }))
                    }
                    editable={!certificationSaving}
                    placeholder="Enter certificate number"
                    className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-gray-900"
                />
            </View>

            {/* Issue Date */}
            <View className="mb-4">
                <Text className="mb-2 font-semibold text-gray-600">
                    Issue Date
                </Text>

                <Pressable
                    disabled={certificationSaving}
                    onPress={() => setShowIssueDatePicker(true)}
                    className="flex-row items-center justify-between rounded-xl border border-gray-300 bg-white px-4 py-3"
                >
                    <Text className={
                        certificationForm.issueDate
                            ? "text-gray-900"
                            : "text-gray-400"
                    }>
                        {certificationForm.issueDate || "Select issue date"}
                    </Text>

                    <Text className="text-blue-600">
                        Select Date
                    </Text>
                </Pressable>

                {showIssueDatePicker && (
                    <DateTimePicker
                        value={
                            certificationForm.issueDate
                                ? new Date(`${certificationForm.issueDate}T00:00:00`)
                                : new Date()
                        }
                        mode="date"
                        display="default"
                        maximumDate={new Date()}
                        onChange={(event, selectedDate) => {
                            setShowIssueDatePicker(false);

                            if (event.type === "set" && selectedDate) {
                                setCertificationForm((previous) => ({
                                    ...previous,
                                    issueDate: formatDate(selectedDate),
                                }));
                            }
                        }}
                    />
                )}
            </View>

            {/* Certificate Upload - Disabled for now */}
            <View className="mb-4">
                <Text className="mb-2 font-semibold text-gray-600">
                    Upload Certification
                </Text>

                <View className="items-center rounded-xl border-2 border-dashed border-gray-300 bg-gray-100 p-5">
                    <Text className="mb-2 text-2xl text-gray-400">
                        📄
                    </Text>

                    <Text className="font-semibold text-gray-500">
                        Upload Certificate
                    </Text>

                    <Text className="mt-1 text-center text-xs text-gray-400">
                        PDF or image upload functionality
                    </Text>

                    <View className="mt-3 rounded-lg bg-gray-300 px-4 py-2">
                        <Text className="font-bold text-gray-500">
                            Coming Soon
                        </Text>
                    </View>
                </View>
            </View>


        </ScrollView>
    );
}
