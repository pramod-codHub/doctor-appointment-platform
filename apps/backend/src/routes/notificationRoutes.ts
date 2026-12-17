
import { Router } from "express";
import mongoose from "mongoose";
import Notification from "../models/Notification";
import { authenticateDoctorToken } from "../middleware/doctorAuthMiddleware";

const router = Router();

// GET: Notifications for the logged-in doctor
router.get("/doctor", authenticateDoctorToken, async (req, res) => {
  try {
    const doctorId = res.locals.doctorId;
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);

    if (
      !doctorId ||
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID or pagination values.",
      });
    }

    const filter = { doctor: doctorId };

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate("appointment", "appointmentDate startTime endTime status")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ ...filter, isRead: false }),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Fetch notifications error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch notifications.",
    });
  }
});

// PATCH: Mark one notification as read
router.patch("/doctor/:id/read", authenticateDoctorToken, async (req, res) => {
  try {
    const { id } = req.params;
    const doctorId = res.locals.doctorId;

   if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

    const notification = await Notification.findOneAndUpdate(
      { _id: id, doctor: doctorId },
      { $set: { isRead: true } },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      notification,
    });
  } catch (error) {
    console.error("Mark notification read error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update notification.",
    });
  }
});

// PATCH: Mark all notifications as read
router.patch("/doctor/read-all", authenticateDoctorToken, async (req, res) => {
  try {
    const doctorId = res.locals.doctorId;

    const result = await Notification.updateMany(
      { doctor: doctorId, isRead: false },
      { $set: { isRead: true } }
    );

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
      updatedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error("Mark all notifications read error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update notifications.",
    });
  }
});

export default router;
