
import { Request, Response, NextFunction } from "express";
import Doctor from "../models/Doctor";
import { verifyDoctorAuthToken } from "../utils/jwt";

export async function authenticateDoctorToken(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    // 1. Get Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Doctor authentication token is required.",
      });
    }

    // 2. Extract JWT
    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    // 3. Verify doctor JWT
    const decoded = verifyDoctorAuthToken(token);

    // 4. Check whether doctor exists and is active
    const doctor = await Doctor.findOne({
      _id: decoded.doctorId,
      isActive: true,
    });

    if (!doctor) {
      return res.status(401).json({
        success: false,
        message: "Doctor not found or account is inactive.",
      });
    }

    // 5. Store doctor ID for the next route
    res.locals.doctorId = doctor._id.toString();

    // 6. Continue to the requested API
    return next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired doctor authentication token.",
    });
  }
}
