
import mongoose, { Schema, Document } from "mongoose";

export interface ICertification extends Document {
  doctor: mongoose.Types.ObjectId;
  title: string;
  issuingOrganization: string;
  certificateNumber?: string;
  issueDate?: Date;
  expiryDate?: Date;
  certificateUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const certificationSchema = new Schema<ICertification>(
  {
    doctor: {
      type: Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    issuingOrganization: {
      type: String,
      required: true,
      trim: true,
    },
    certificateNumber: {
      type: String,
      trim: true,
    },
    issueDate: Date,
    expiryDate: Date,
    certificateUrl: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

const Certification = mongoose.model<ICertification>(
  "Certification",
  certificationSchema
);

export default Certification;
