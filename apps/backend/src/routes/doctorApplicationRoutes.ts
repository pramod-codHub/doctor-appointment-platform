import express, { Request, Response } from "express";
import mongoose from "mongoose";

import DoctorApplication from "../models/DoctorApplication";
import Doctor from "../models/Doctor";
import Clinic from "../models/Clinic";

const router = express.Router();

// POST /api/doctor-applications
// Public API: submit a doctor registration application.
router.post("/", async (req: Request, res: Response) => {
  try {
    const {
      name,
      mobile,
      email,
      specialty,
      qualification,
      experience,
      medicalRegistrationNumber,
      registrationCouncil,
      clinics,
    } = req.body;

    // 1. Validate required fields.
    if (
      typeof name !== "string" ||
      !name.trim() ||
      typeof mobile !== "string" ||
      !mobile.trim() ||
      typeof specialty !== "string" ||
      !specialty.trim() ||
      typeof qualification !== "string" ||
      !qualification.trim() ||
      typeof medicalRegistrationNumber !== "string" ||
      !medicalRegistrationNumber.trim() ||
      typeof registrationCouncil !== "string" ||
      !registrationCouncil.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required doctor details.",
      });
    }

    if (
      typeof experience !== "number" ||
      !Number.isFinite(experience) ||
      experience < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Experience must be a valid non-negative number.",
      });
    }

    if (
      email !== undefined &&
      email !== null &&
      typeof email !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Email must be a valid string.",
      });
    }

    // 2. Validate clinic selections.
    if (!Array.isArray(clinics) || clinics.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please select at least one clinic.",
      });
    }

    const clinicIds: string[] = [];

    for (const item of clinics) {
      if (
        !item ||
        typeof item.clinic !== "string" ||
        !mongoose.Types.ObjectId.isValid(item.clinic) ||
        typeof item.consultationFee !== "number" ||
        !Number.isFinite(item.consultationFee) ||
        item.consultationFee < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid clinic IDs and consultation fees.",
        });
      }

      clinicIds.push(item.clinic);
    }

    // Prevent duplicate clinic selections.
    if (new Set(clinicIds).size !== clinicIds.length) {
      return res.status(400).json({
        success: false,
        message: "A clinic cannot be selected more than once.",
      });
    }

    // 3. Check that all selected clinics exist and are active.
    const activeClinics = await Clinic.find({
      _id: { $in: clinicIds },
      isActive: true,
    }).select("_id");

    if (activeClinics.length !== clinicIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more selected clinics are unavailable.",
      });
    }

    const normalizedMobile = mobile.trim();

    // 4. Prevent an existing doctor from applying again.
    const existingDoctor = await Doctor.findOne({
      mobile: normalizedMobile,
    });

    if (existingDoctor) {
      return res.status(409).json({
        success: false,
        message: "A doctor with this mobile number already exists.",
      });
    }

    // 5. Prevent multiple pending applications for the same mobile.
    const pendingApplication = await DoctorApplication.findOne({
      mobile: normalizedMobile,
      status: "pending",
    });

    if (pendingApplication) {
      return res.status(409).json({
        success: false,
        message: "An application with this mobile number is already pending.",
      });
    }

    // 6. Save the application.
    const application = await DoctorApplication.create({
      name: name.trim(),
      mobile: normalizedMobile,
      email: email?.trim().toLowerCase() || undefined,
      specialty: specialty.trim(),
      qualification: qualification.trim(),
      experience,
      medicalRegistrationNumber: medicalRegistrationNumber.trim(),
      registrationCouncil: registrationCouncil.trim(),
      clinics: clinics.map((item: {
        clinic: string;
        consultationFee: number;
      }) => ({
        clinic: new mongoose.Types.ObjectId(item.clinic),
        consultationFee: item.consultationFee,
      })),
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Doctor registration application submitted successfully.",
      data: {
        applicationId: application._id,
        name: application.name,
        mobile: application.mobile,
        status: application.status,
      },
    });
  } catch (error) {
    console.error("Submit doctor application error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit doctor application.",
    });
  }
});

export default router;