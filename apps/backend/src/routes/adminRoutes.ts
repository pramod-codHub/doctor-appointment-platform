
import express, { Request, Response } from "express";
import mongoose from "mongoose";

import DoctorApplication from "../models/DoctorApplication";
import Doctor from "../models/Doctor";
import Clinic from "../models/Clinic";
import { authenticateAdmin } from "../middleware/adminAuthMiddleware";

const router = express.Router();

// All routes in this file require Admin authentication.
router.use(authenticateAdmin);

// Helper: safely extract an ID from Express route params.
const getParamId = (value: string | string[] | undefined) => {
  return typeof value === "string" ? value : null;
};

// 1. GET /doctor-applications
// List applications with optional status filter and pagination.
router.get(
  "/doctor-applications",
  async (req: Request, res: Response) => {
    try {
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(
        100,
        Math.max(1, Number(req.query.limit) || 10)
      );

      const filter: {
        status?: "pending" | "approved" | "rejected";
      } = {};

      const status = req.query.status;

      if (status !== undefined) {
        if (
          typeof status !== "string" ||
          !["pending", "approved", "rejected"].includes(status)
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid application status.",
          });
        }

        filter.status = status as
          | "pending"
          | "approved"
          | "rejected";
      }

      const [applications, total] = await Promise.all([
        DoctorApplication.find(filter)
          .populate("clinics.clinic", "name address")
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),

        DoctorApplication.countDocuments(filter),
      ]);

      return res.status(200).json({
        success: true,
        data: applications,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      console.error("Get doctor applications error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch doctor applications.",
      });
    }
  }
);

// 2. GET /doctor-applications/:id
// Get one application with clinic details.
router.get(
  "/doctor-applications/:id",
  async (req: Request, res: Response) => {
    try {
      const id = getParamId(req.params.id);

      if (!id || !mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid application ID.",
        });
      }

      const application = await DoctorApplication.findById(id)
        .populate("clinics.clinic", "name address");

      if (!application) {
        return res.status(404).json({
          success: false,
          message: "Doctor application not found.",
        });
      }

      return res.status(200).json({
        success: true,
        data: application,
      });
    } catch (error) {
      console.error("Get application details error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch application details.",
      });
    }
  }
);

// 3. PATCH /doctor-applications/:id/approve
// Approve application and create an active Doctor account.

router.patch(
  "/doctor-applications/:id/approve",
  async (req: Request, res: Response) => {
    let createdDoctorId: mongoose.Types.ObjectId | null = null;

    try {
      const id = getParamId(req.params.id);

      if (!id || !mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid application ID.",
        });
      }

      // 1. Fetch the application.
      const application = await DoctorApplication.findById(id);

      if (!application) {
        return res.status(404).json({
          success: false,
          message: "Doctor application not found.",
        });
      }

      if (application.status !== "pending") {
        return res.status(409).json({
          success: false,
          message: `Application is already ${application.status}.`,
        });
      }

      // 2. Check for an existing Doctor.
      const existingDoctor = await Doctor.findOne({
        mobile: application.mobile,
      });

      if (existingDoctor) {
        return res.status(409).json({
          success: false,
          message: "A doctor with this mobile number already exists.",
        });
      }

      // 3. Validate clinics.
      if (!application.clinics.length) {
        return res.status(400).json({
          success: false,
          message: "Application must contain at least one clinic.",
        });
      }

      const clinicIds = application.clinics.map(
        (item) => item.clinic
      );

      const activeClinics = await Clinic.find({
        _id: { $in: clinicIds },
        isActive: true,
      }).select("_id");

      if (activeClinics.length !== application.clinics.length) {
        return res.status(400).json({
          success: false,
          message: "One or more selected clinics are unavailable.",
        });
      }

      // 4. Atomically claim the pending application.
      const claimedApplication =
        await DoctorApplication.findOneAndUpdate(
          { _id: id, status: "pending" },
          {
            $set: {
              status: "approving",
            },
          },
          { new: true }
        );

      if (!claimedApplication) {
        return res.status(409).json({
          success: false,
          message: "Application has already been reviewed.",
        });
      }

      try {
        // 5. Create the Doctor account.
        const doctor = await Doctor.create({
          name: application.name,
          mobile: application.mobile,
          email: application.email,
          specialty: application.specialty,
          qualification: application.qualification,
          experience: application.experience,
          medicalRegistrationNumber:
            application.medicalRegistrationNumber,
          registrationCouncil:
            application.registrationCouncil,
          clinics: application.clinics,
          isActive: true,
          isMobileVerified: false,
        });

        createdDoctorId = doctor._id;

        // 6. Mark application approved.
        const approvedApplication =
          await DoctorApplication.findOneAndUpdate(
            { _id: id, status: "approving" },
            {
              $set: {
                status: "approved",
                reviewedAt: new Date(),
              },
              $unset: {
                rejectionReason: 1,
              },
            },
            { new: true }
          );

        if (!approvedApplication) {
          throw new Error(
            "Failed to finalize doctor application approval."
          );
        }

        return res.status(200).json({
          success: true,
          message: "Doctor application approved successfully.",
          data: {
            application: approvedApplication,
            doctor: {
              id: doctor._id,
              name: doctor.name,
              mobile: doctor.mobile,
              isActive: doctor.isActive,
            },
          },
        });
      } catch (creationError) {
        // 7. Compensate if account creation or finalization fails.
        if (createdDoctorId) {
          await Doctor.deleteOne({ _id: createdDoctorId });
        }

        await DoctorApplication.updateOne(
          { _id: id, status: "approving" },
          {
            $set: {
              status: "pending",
            },
            $unset: {
              reviewedAt: 1,
            },
          }
        );

        throw creationError;
      }
    } catch (error: any) {
      console.error("Approve doctor application error:", error);

      if (error?.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "A doctor with this mobile number already exists.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Failed to approve doctor application.",
      });
    }
  }
);


// 4. PATCH /doctor-applications/:id/reject
// Reject application and save the reason.
router.patch(
  "/doctor-applications/:id/reject",
  async (req: Request, res: Response) => {
    try {
      const id = getParamId(req.params.id);

      if (!id || !mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: "Invalid application ID.",
        });
      }

      const { rejectionReason } = req.body;

      if (
        typeof rejectionReason !== "string" ||
        !rejectionReason.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Rejection reason is required.",
        });
      }

      const application =
        await DoctorApplication.findOneAndUpdate(
          { _id: id, status: "pending" },
          {
            $set: {
              status: "rejected",
              rejectionReason: rejectionReason.trim(),
              reviewedAt: new Date(),
            },
          },
          { new: true }
        );

      if (!application) {
        const exists = await DoctorApplication.exists({ _id: id });

        return res.status(exists ? 409 : 404).json({
          success: false,
          message: exists
            ? "Application has already been reviewed."
            : "Doctor application not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Doctor application rejected successfully.",
        data: application,
      });
    } catch (error) {
      console.error("Reject doctor application error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to reject doctor application.",
      });
    }
  }
);

export default router;
