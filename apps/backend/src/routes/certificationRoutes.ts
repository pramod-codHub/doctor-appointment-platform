
import { Router, Request, Response } from "express";
import mongoose from "mongoose";

import Certification from "../models/Certification";
import { authenticateDoctorToken } from "../middleware/doctorAuthMiddleware";

const router = Router();

// Helper: validate optional dates
function isValidDate(value: unknown): boolean {
  return value === undefined || value === null || value === "" ||
    (!Number.isNaN(new Date(value as string).getTime()));
}

// GET: Logged-in doctor's certifications
router.get(
  "/my-certifications",
  authenticateDoctorToken,
  async (req: Request, res: Response) => {
    try {
      const doctorId = res.locals.doctorId;

      const certifications = await Certification.find({
        doctor: doctorId,
      }).sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        count: certifications.length,
        certifications,
      });
    } catch (error) {
      console.error("Fetch certifications error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to fetch certifications.",
      });
    }
  }
);

// POST: Add certification
router.post(
  "/",
  authenticateDoctorToken,
  async (req: Request, res: Response) => {
    try {
      const doctorId = res.locals.doctorId;

      const {
        title,
        issuingOrganization,
        certificateNumber,
        issueDate,
        expiryDate,
        certificateUrl,
      } = req.body;

      if (
        !title?.trim() ||
        !issuingOrganization?.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Certification title and issuing organization are required.",
        });
      }

      if (!isValidDate(issueDate) || !isValidDate(expiryDate)) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid certification dates.",
        });
      }

      if (
        issueDate && expiryDate &&
        new Date(expiryDate) < new Date(issueDate)
      ) {
        return res.status(400).json({
          success: false,
          message: "Expiry date cannot be before issue date.",
        });
      }

      const certification = await Certification.create({
        doctor: doctorId,
        title: title.trim(),
        issuingOrganization: issuingOrganization.trim(),
        certificateNumber: certificateNumber?.trim() || undefined,
        issueDate: issueDate || undefined,
        expiryDate: expiryDate || undefined,
        certificateUrl: certificateUrl?.trim() || undefined,
      });

      return res.status(201).json({
        success: true,
        message: "Certification added successfully.",
        certification,
      });
    } catch (error) {
      console.error("Add certification error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to add certification.",
      });
    }
  }
);

// PUT: Update certification
router.put(
  "/:id",
  authenticateDoctorToken,
  async (req: Request, res: Response) => {
    try {
      const doctorId = res.locals.doctorId;
      const { id } = req.params;

      if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

      const certification = await Certification.findOne({
        _id: id,
        doctor: doctorId,
      });

      if (!certification) {
        return res.status(404).json({
          success: false,
          message: "Certification not found.",
        });
      }

      const {
        title,
        issuingOrganization,
        certificateNumber,
        issueDate,
        expiryDate,
        certificateUrl,
      } = req.body;

      if (
        title !== undefined &&
        (typeof title !== "string" || !title.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Certification title cannot be empty.",
        });
      }

      if (
        issuingOrganization !== undefined &&
        (typeof issuingOrganization !== "string" ||
          !issuingOrganization.trim())
      ) {
        return res.status(400).json({
          success: false,
          message: "Issuing organization cannot be empty.",
        });
      }

      if (!isValidDate(issueDate) || !isValidDate(expiryDate)) {
        return res.status(400).json({
          success: false,
          message: "Please provide valid certification dates.",
        });
      }

      const nextIssueDate =
        issueDate !== undefined
          ? issueDate
          : certification.issueDate;

      const nextExpiryDate =
        expiryDate !== undefined
          ? expiryDate
          : certification.expiryDate;

      if (
        nextIssueDate &&
        nextExpiryDate &&
        new Date(nextExpiryDate) < new Date(nextIssueDate)
      ) {
        return res.status(400).json({
          success: false,
          message: "Expiry date cannot be before issue date.",
        });
      }

      if (title !== undefined) certification.title = title.trim();

      if (issuingOrganization !== undefined) {
        certification.issuingOrganization = issuingOrganization.trim();
      }

      if (certificateNumber !== undefined) {
        certification.certificateNumber =
          certificateNumber?.trim() || undefined;
      }

      if (issueDate !== undefined) {
        certification.issueDate = issueDate || undefined;
      }

      if (expiryDate !== undefined) {
        certification.expiryDate = expiryDate || undefined;
      }

      if (certificateUrl !== undefined) {
        certification.certificateUrl =
          certificateUrl?.trim() || undefined;
      }

      await certification.save();

      return res.status(200).json({
        success: true,
        message: "Certification updated successfully.",
        certification,
      });
    } catch (error) {
      console.error("Update certification error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to update certification.",
      });
    }
  }
);

// DELETE: Delete certification
router.delete(
  "/:id",
  authenticateDoctorToken,
  async (req: Request, res: Response) => {
    try {
      const doctorId = res.locals.doctorId;
      const { id } = req.params;

     if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

      const certification = await Certification.findOneAndDelete({
        _id: id,
        doctor: doctorId,
      });

      if (!certification) {
        return res.status(404).json({
          success: false,
          message: "Certification not found.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Certification deleted successfully.",
      });
    } catch (error) {
      console.error("Delete certification error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to delete certification.",
      });
    }
  }
);

export default router;
