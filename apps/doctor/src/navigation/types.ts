import type { NavigatorScreenParams } from "@react-navigation/native";

export type RootStackParamList = {
    Login: undefined;
    OTP: { mobile: string };
    MainTabs: undefined;
};

export type HomeStackParamList = {
    Dashboard: undefined;
    Patients: undefined;
    Notifications: undefined;
};

export type DoctorTabParamList = {
    Dashboard: NavigatorScreenParams<HomeStackParamList> | undefined;
    Appointments: undefined;
    Profile: undefined;
};