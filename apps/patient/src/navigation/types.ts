
import type { NavigatorScreenParams } from "@react-navigation/native";

export type RootStackParamList = {
  Home: undefined;
  Registration: undefined;
  Login: undefined;
  OTP: {
    name?: string;
    mobile: string;
    flow?: "registration" | "login";
  };
  MainTabs: undefined;
};

export type HomeStackParamList = {
  Dashboard: undefined;
  ClinicDetails: { clinicId: string };
  DoctorAvailability: {
    doctorId: string;
    clinicId: string;
    doctorName: string;
    clinicName: string;
  };
};

export type PatientTabParamList = {
  Dashboard: NavigatorScreenParams<HomeStackParamList> | undefined;
  MyAppointments: undefined;
  Profile: undefined;
};
