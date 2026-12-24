
import mongoose, { Schema, Document } from "mongoose";

export type DoctorApplicationStatus =
  | "pending"
  | "approved"
  | "approving"
  | "rejected";

export interface IDoctorApplication extends Document {
  name: string;
  mobile: string;
  email?: string;
  specialty: string;
  qualification: string;
  experience: number;

  // Professional registration details
  medicalRegistrationNumber: string;
  registrationCouncil: string;

  clinics: {
    clinic: mongoose.Types.ObjectId;
    consultationFee: number;
  }[];

  status: DoctorApplicationStatus;
  rejectionReason?: string;
  reviewedAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const doctorApplicationSchema =
  new Schema<IDoctorApplication>(
    {
      name: {
        type: String,
        required: true,
        trim: true,
      },

      mobile: {
        type: String,
        required: true,
        trim: true,
      },

      email: {
        type: String,
        trim: true,
        lowercase: true,
      },

      specialty: {
        type: String,
        required: true,
        trim: true,
      },

      qualification: {
        type: String,
        required: true,
        trim: true,
      },

      experience: {
        type: Number,
        required: true,
        min: 0,
      },

      medicalRegistrationNumber: {
        type: String,
        required: true,
        trim: true,
      },

      registrationCouncil: {
        type: String,
        required: true,
        trim: true,
      },

      clinics: [
        {
          clinic: {
            type: Schema.Types.ObjectId,
            ref: "Clinic",
            required: true,
          },

          consultationFee: {
            type: Number,
            required: true,
            min: 0,
          },
        },
      ],

      status: {
        type: String,
        enum: ["pending", "approving", "approved", "rejected"],
        default: "pending",
      },

      rejectionReason: {
        type: String,
        trim: true,
      },

      reviewedAt: {
        type: Date,
      },
    },
    {
      timestamps: true,
    }
  );

doctorApplicationSchema.index({
  mobile: 1,
  status: 1,
});

const DoctorApplication =
  mongoose.model<IDoctorApplication>(
    "DoctorApplication",
    doctorApplicationSchema
  );

export default DoctorApplication;
