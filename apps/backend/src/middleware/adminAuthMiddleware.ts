
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export const authenticateAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Admin authentication token is required.",
      });
    }

    const token = authHeader.split(" ")[1];
    const secret = process.env.ADMIN_JWT_SECRET;

    if (!secret) {
      return res.status(500).json({
        success: false,
        message: "Admin authentication is not configured.",
      });
    }

    const decoded = jwt.verify(token, secret);

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      decoded.role !== "admin"
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin only.",
      });
    }

    res.locals.adminEmail = decoded.email;
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired admin token.",
    });
  }
};
