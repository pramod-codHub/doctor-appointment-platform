
import Notification, {
  NotificationType,
} from "../models/Notification";

interface CreateNotificationParams {
  doctorId: string;
  appointmentId: string;
  type: NotificationType;
  title: string;
  message: string;
}

const createDoctorNotification = async ({
  doctorId,
  appointmentId,
  type,
  title,
  message,
}: CreateNotificationParams): Promise<void> => {
  try {
    await Notification.create({
      doctor: doctorId,
      appointment: appointmentId,
      type,
      title,
      message,
    });
  } catch (error) {
    // Notification failure must not interrupt appointment operations.
    console.error("Create doctor notification error:", error);
  }
};

export default createDoctorNotification;
