
export type RootStackParamList = {
  Home: undefined;
  Registration: undefined;
  Login: undefined;
  OTP: {
    name?: string;
    mobile: string;
    flow?: "registration" | "login";
  };
  Dashboard: undefined;
  ClinicDetails: {
    clinicId: string;
  };
  DoctorAvailability: {
  doctorId: string;
  clinicId: string;
  doctorName: string;
  clinicName: string;
};
MyAppointments: undefined;
};
