
import { Router } from "express";
import { createHash, randomInt, timingSafeEqual } from "crypto";

import Doctor from "../models/Doctor";
import { generateDoctorAuthToken } from "../utils/jwt";
import { authenticateDoctorToken } from "../middleware/doctorAuthMiddleware";

const router = Router();

// GET: Fetch logged-in doctor's profile
router.get("/me", authenticateDoctorToken, async (req, res) => {
  try {
    // 1. Get authenticated doctor ID from middleware
    const doctorId = res.locals.doctorId;

    // 2. Fetch doctor details from MongoDB
    const doctor = await Doctor.findById(doctorId)
      .select(
        "name mobile email specialty qualification experience clinics isMobileVerified isActive createdAt"
      )
      .populate(
        "clinics.clinic",
        "name address city state pincode"
      );

    // 3. Check doctor existence
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found.",
      });
    }

    // 4. Return doctor profile
    return res.status(200).json({
      success: true,
      message: "Doctor profile fetched successfully.",
      doctor,
    });
  } catch (error) {
    console.error("Fetch doctor profile error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch doctor profile.",
    });
  }
});

// POST: Send OTP to registered doctor
router.post("/send", async (req, res) => {
  try {
    const { mobile } = req.body;

    // 1. Validate mobile number
    if (typeof mobile !== "string" || !/^\d{10}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid 10-digit mobile number.",
      });
    }

    // 2. Find active doctor
    const doctor = await Doctor.findOne({
      mobile,
      isActive: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Active doctor not found.",
      });
    }

    // 3. Generate six-digit OTP
    const otp = randomInt(100000, 1000000).toString();

    // 4. Hash OTP before storing
    doctor.otpHash = createHash("sha256")
      .update(otp)
      .digest("hex");

    // 5. Set OTP expiry to five minutes
    doctor.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

    doctor.otpAttempts = 0;

    await doctor.save();

    // 6. Development-only OTP logging
    if (process.env.NODE_ENV !== "production") {
      console.log(`Doctor OTP for ${mobile}: ${otp}`);
    }

    return res.status(200).json({
      success: true,
      message: "Doctor OTP sent successfully.",
    });
  } catch (error) {
    console.error("Send doctor OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to send doctor OTP.",
    });
  }
});

// POST: Verify doctor OTP
router.post("/verify", async (req, res) => {
  try {
    const { mobile, otp } = req.body;

    // 1. Validate input
    if (
      typeof mobile !== "string" ||
      !/^\d{10}$/.test(mobile) ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid mobile number and six-digit OTP.",
      });
    }

    // 2. Find doctor and include hidden OTP fields
    const doctor = await Doctor.findOne({
      mobile,
      isActive: true,
    }).select("+otpHash +otpExpiresAt");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Active doctor not found.",
      });
    }

    // 3. Check OTP availability
    if (!doctor.otpHash || !doctor.otpExpiresAt) {
      return res.status(400).json({
        success: false,
        message: "Please request an OTP first.",
      });
    }

    // 4. Check maximum attempts
    if (doctor.otpAttempts >= 5) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP attempts exceeded. Please request a new OTP.",
      });
    }

    // 5. Check OTP expiry
    if (doctor.otpExpiresAt.getTime() < Date.now()) {
      doctor.otpHash = undefined;
      doctor.otpExpiresAt = undefined;
      doctor.otpAttempts = 0;
      await doctor.save();

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new OTP.",
      });
    }

    // 6. Compare OTP hashes safely
    const submittedHash = createHash("sha256")
      .update(otp)
      .digest("hex");

    const storedHash = doctor.otpHash;

    const isOtpValid = timingSafeEqual(
      Buffer.from(submittedHash, "hex"),
      Buffer.from(storedHash, "hex")
    );

    if (!isOtpValid) {
      doctor.otpAttempts += 1;
      await doctor.save();

      return res.status(400).json({
        success: false,
        message: "Invalid OTP.",
        attemptsRemaining: 5 - doctor.otpAttempts,
      });
    }

    // 7. Mark mobile as verified and clear OTP
    doctor.isMobileVerified = true;
    doctor.otpHash = undefined;
    doctor.otpExpiresAt = undefined;
    doctor.otpAttempts = 0;

    await doctor.save();

    // 8. Generate doctor-specific JWT
    const token = generateDoctorAuthToken(doctor._id.toString());

    return res.status(200).json({
      success: true,
      message: "Doctor login successful.",
      token,
      doctor: {
        id: doctor._id,
        name: doctor.name,
        mobile: doctor.mobile,
        specialty: doctor.specialty,
        isMobileVerified: doctor.isMobileVerified,
      },
    });
  } catch (error) {
    console.error("Verify doctor OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to verify doctor OTP.",
    });
  }
});

export default router;
