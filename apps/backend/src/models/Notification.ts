
import mongoose, { Schema, Document } from "mongoose";

export type NotificationType =
    | "appointment_booked"
    | "appointment_cancelled"
    | "appointment_rescheduled";

export interface INotification extends Document {
    doctor: mongoose.Types.ObjectId;
    appointment: mongoose.Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
    {
        doctor: {
            type: Schema.Types.ObjectId,
            ref: "Doctor",
            required: true,
        },
        appointment: {
            type: Schema.Types.ObjectId,
            ref: "Appointment",
            required: true,
        },
        type: {
            type: String,
            enum: [
                "appointment_booked",
                "appointment_cancelled",
                "appointment_rescheduled",
            ],
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
        },
        message: {
            type: String,
            required: true,
            trim: true,
        },
        isRead: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

notificationSchema.index({
    doctor: 1,
    isRead: 1,
    createdAt: -1,
});

const Notification = mongoose.model<INotification>(
    "Notification",
    notificationSchema
);

export default Notification;
