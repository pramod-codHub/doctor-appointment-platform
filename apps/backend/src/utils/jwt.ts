
import jwt from "jsonwebtoken";

// Patient token payload
export interface AuthTokenPayload extends jwt.JwtPayload {
  patientId: string;
}

// Doctor token payload
export interface DoctorAuthTokenPayload extends jwt.JwtPayload {
  doctorId: string;
  role: "doctor";
}

// Get JWT secret
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return secret;
}

// Generate patient JWT
export function generateAuthToken(patientId: string): string {
  const expiresIn = (
    process.env.JWT_EXPIRES_IN || "1d"
  ) as jwt.SignOptions["expiresIn"];

  return jwt.sign(
    { patientId },
    getJwtSecret(),
    { expiresIn }
  );
}

// Verify patient JWT
export function verifyAuthToken(token: string): AuthTokenPayload {
  const decoded = jwt.verify(token, getJwtSecret());

  if (
    typeof decoded === "string" ||
    typeof decoded.patientId !== "string"
  ) {
    throw new Error("Invalid authentication token.");
  }

  return decoded as AuthTokenPayload;
}

// Generate doctor JWT
export function generateDoctorAuthToken(doctorId: string): string {
  const expiresIn = (
    process.env.JWT_EXPIRES_IN || "1d"
  ) as jwt.SignOptions["expiresIn"];

  return jwt.sign(
    {
      doctorId,
      role: "doctor",
    },
    getJwtSecret(),
    { expiresIn }
  );
}

// Verify doctor JWT
export function verifyDoctorAuthToken(
  token: string
): DoctorAuthTokenPayload {
  const decoded = jwt.verify(token, getJwtSecret());

  if (
    typeof decoded === "string" ||
    typeof decoded.doctorId !== "string" ||
    decoded.role !== "doctor"
  ) {
    throw new Error("Invalid doctor authentication token.");
  }

  return decoded as DoctorAuthTokenPayload;
}
