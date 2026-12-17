
import { Router } from "express";
import mongoose from "mongoose";

import Appointment from "../models/Appointment";
import Doctor from "../models/Doctor";
import Clinic from "../models/Clinic";
import Patient from "../models/Patient";
import DoctorAvailability from "../models/DoctorAvailability";
import { authenticateToken } from "../middleware/authMiddleware";
import { authenticateDoctorToken } from "../middleware/doctorAuthMiddleware";
import createDoctorNotification from "../utils/createDoctorNotification";

const router = Router();


// GET: Fetch appointments of the logged-in patient

router.get("/my-appointments", authenticateToken, async (req, res) => {
  try {
    // 1. Get logged-in patient ID
    const patientId = res.locals.patientId;

    if (!patientId) {
      return res.status(401).json({
        success: false,
        message: "Patient authentication required.",
      });
    }

    // 2. Read pagination parameters
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    // 3. Validate pagination parameters
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be at least 1 and limit must be between 1 and 50.",
      });
    }

    // 4. Validate optional appointment status
    const allowedStatuses = [
      "pending",
      "approved",
      "rejected",
      "cancelled",
    ] as const;

    const requestedStatus = req.query.status;

    if (
      requestedStatus !== undefined &&
      (
        typeof requestedStatus !== "string" ||
        !allowedStatuses.includes(
          requestedStatus as (typeof allowedStatuses)[number]
        )
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status.",
      });
    }

    // 5. Build MongoDB filter
    const filter: {
      patient: typeof patientId;
      status?: (typeof allowedStatuses)[number];
    } = {
      patient: patientId,
    };

    if (typeof requestedStatus === "string") {
      filter.status =
        requestedStatus as (typeof allowedStatuses)[number];
    }

    // 6. Calculate how many records to skip
    const skip = (page - 1) * limit;

    // 7. Fetch appointments and total count together
    const [appointments, totalAppointments] = await Promise.all([
      Appointment.find(filter)
        .populate("doctor", "name specialty qualification experience")
        .populate("clinic", "name address city state pincode")
        .sort({
          appointmentDate: -1,
          startTime: 1,
        })
        .skip(skip)
        .limit(limit),

      Appointment.countDocuments(filter),
    ]);

    // 8. Calculate pagination details
    const totalPages = Math.ceil(totalAppointments / limit);

    // 9. Return response
    return res.status(200).json({
      success: true,
      message: "Patient appointments fetched successfully.",
      count: appointments.length,
      totalAppointments,
      currentPage: page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
      appointments,
    });

  } catch (error) {
    console.error("Fetch patient appointments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch patient appointments.",
    });
  }
});



// POST: Patient requests an appointment
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      doctorId,
      clinicId,
      appointmentDate,
      startTime,
      reason,
    } = req.body;

    // 1. Get logged-in patient ID from JWT middleware
    const patientId = res.locals.patientId;

    if (!patientId) {
      return res.status(401).json({
        success: false,
        message: "Patient authentication required.",
      });
    }

    // 2. Validate required fields
    if (
      !doctorId ||
      !clinicId ||
      !appointmentDate ||
      !startTime
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide doctorId, clinicId, appointmentDate and startTime.",
      });
    }

    // 3. Validate MongoDB IDs
    if (
      !mongoose.Types.ObjectId.isValid(doctorId) ||
      !mongoose.Types.ObjectId.isValid(clinicId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid doctor ID or clinic ID.",
      });
    }

    // 4. Validate date format and calendar date
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    if (!dateRegex.test(appointmentDate)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format.",
      });
    }

    const [year, month, day] = appointmentDate
      .split("-")
      .map(Number);

    const selectedDate = new Date(
      Date.UTC(year, month - 1, day)
    );

    if (
      selectedDate.getUTCFullYear() !== year ||
      selectedDate.getUTCMonth() !== month - 1 ||
      selectedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid calendar date.",
      });
    }

    // 5. Validate appointment time
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (!timeRegex.test(startTime)) {
      return res.status(400).json({
        success: false,
        message: "Start time must be in HH:mm format.",
      });
    }

    // 6. Find logged-in patient
    const patient = await Patient.findById(patientId);

    if (!patient || !patient.isMobileVerified) {
      return res.status(404).json({
        success: false,
        message: "Verified patient not found.",
      });
    }

    // 7. Find active doctor
    const doctor = await Doctor.findOne({
      _id: doctorId,
      isActive: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Active doctor not found.",
      });
    }

    // 8. Find active clinic
    const clinic = await Clinic.findOne({
      _id: clinicId,
      isActive: true,
    });

    if (!clinic) {
      return res.status(404).json({
        success: false,
        message: "Active clinic not found.",
      });
    }

    // 9. Verify doctor-clinic association
    const worksAtClinic = doctor.clinics.some(
      (item) => item.clinic.toString() === clinicId
    );

    if (!worksAtClinic) {
      return res.status(400).json({
        success: false,
        message: "Doctor is not associated with this clinic.",
      });
    }

    // 10. Find doctor's schedule for selected weekday
    const dayOfWeek = selectedDate.getUTCDay();

    const schedule = await DoctorAvailability.findOne({
      doctor: doctorId,
      clinic: clinicId,
      dayOfWeek,
      isAvailable: true,
    });

    if (!schedule) {
      return res.status(400).json({
        success: false,
        message: "Doctor is not available on this date.",
      });
    }

    // 11. Convert time to minutes
    const toMinutes = (time: string): number => {
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes;
    };

    const requestedStart = toMinutes(startTime);
    const scheduleStart = toMinutes(schedule.startTime);
    const scheduleEnd = toMinutes(schedule.endTime);

    const duration = schedule.slotDurationMinutes;
    const requestedEnd = requestedStart + duration;

    // 12. Check whether selected time is a valid slot
    const isWithinWorkingHours =
      requestedStart >= scheduleStart &&
      requestedEnd <= scheduleEnd;

    const isCorrectSlot =
      (requestedStart - scheduleStart) % duration === 0;

    if (!isWithinWorkingHours || !isCorrectSlot) {
      return res.status(400).json({
        success: false,
        message: "Selected time is not a valid appointment slot.",
      });
    }

    // 13. Check break overlap
    if (schedule.breakStartTime && schedule.breakEndTime) {
      const breakStart = toMinutes(schedule.breakStartTime);
      const breakEnd = toMinutes(schedule.breakEndTime);

      const overlapsBreak =
        requestedStart < breakEnd &&
        requestedEnd > breakStart;

      if (overlapsBreak) {
        return res.status(400).json({
          success: false,
          message: "Selected time overlaps with doctor's break.",
        });
      }
    }

    // 14. Create appointment
    // The database unique index prevents duplicate active bookings.
    const appointment = await Appointment.create({
      patient: patientId,
      doctor: doctorId,
      clinic: clinicId,
      appointmentDate,
      startTime,
      endTime: (() => {
        const hours = Math.floor(requestedEnd / 60);
        const minutes = requestedEnd % 60;

        return `${String(hours).padStart(2, "0")}:${String(
          minutes
        ).padStart(2, "0")}`;
      })(),
      status: "pending",
      reason,
    });

    // Notify the doctor about the new appointment request.
    await createDoctorNotification({
      doctorId: doctor._id.toString(),
      appointmentId: appointment._id.toString(),
      type: "appointment_booked",
      title: "New appointment request",
      message: `${patient.name} requested an appointment for ${appointmentDate} at ${startTime}.`,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment request submitted successfully.",
      appointment,
    });
    

  } catch (error: any) {
    // Duplicate active appointment slot
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This appointment slot is already reserved.",
      });
    }

    console.error("Create appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create appointment.",
    });
  }
});


// GET: Fetch appointments assigned to the logged-in doctor

router.get("/doctor", authenticateDoctorToken, async (req, res) => {
  try {
    // 1. Get authenticated doctor ID
    const doctorId = res.locals.doctorId;

    if (!doctorId) {
      return res.status(401).json({
        success: false,
        message: "Doctor authentication required.",
      });
    }

    // 2. Read pagination parameters
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 10);

    // 3. Validate pagination
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Page must be at least 1 and limit must be between 1 and 50.",
      });
    }

    // 4. Validate appointment status
    const allowedStatuses = [
      "pending",
      "approved",
      "rejected",
      "cancelled",
    ] as const;

    const requestedStatus = req.query.status;

    if (
      requestedStatus !== undefined &&
      (
        typeof requestedStatus !== "string" ||
        !allowedStatuses.includes(
          requestedStatus as (typeof allowedStatuses)[number]
        )
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment status.",
      });
    }

    // 5. Validate appointment date
    const requestedDate = req.query.appointmentDate;

    if (requestedDate !== undefined) {
      if (
        typeof requestedDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment date. Use YYYY-MM-DD format.",
        });
      }

      const parsedDate = new Date(`${requestedDate}T00:00:00.000Z`);

      if (
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== requestedDate
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment date.",
        });
      }
    }

    // 6. Build MongoDB filter
    const filter: {
      doctor: typeof doctorId;
      status?: (typeof allowedStatuses)[number];
      appointmentDate?: string;
    } = {
      doctor: doctorId,
    };

    if (typeof requestedStatus === "string") {
      filter.status =
        requestedStatus as (typeof allowedStatuses)[number];
    }

    if (typeof requestedDate === "string") {
      filter.appointmentDate = requestedDate;
    }

    // 7. Calculate records to skip
    const skip = (page - 1) * limit;

    // 8. Fetch appointments and total count
    const [appointments, totalAppointments] = await Promise.all([
      Appointment.find(filter)
        .populate("patient", "name mobile isMobileVerified")
        .populate("clinic", "name address city state pincode")
        .sort({
          appointmentDate: 1,
          startTime: 1,
        })
        .skip(skip)
        .limit(limit),

      Appointment.countDocuments(filter),
    ]);

    // 9. Calculate pagination details
    const totalPages = Math.ceil(totalAppointments / limit);

    // 10. Return response
    return res.status(200).json({
      success: true,
      message: "Doctor appointments fetched successfully.",
      count: appointments.length,
      totalAppointments,
      currentPage: page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
      appointments,
    });

  } catch (error) {
    console.error("Fetch doctor appointments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch doctor appointments.",
    });
  }
});


// GET: Fetch unique patients who have appointments with the logged-in doctor
router.get(
  "/doctor/patients",
  authenticateDoctorToken,
  async (req, res) => {
    try {
      const doctorId = res.locals.doctorId;

      if (!doctorId) {
        return res.status(401).json({
          success: false,
          message: "Doctor authentication required.",
        });
      }

      // 1. Read pagination and search parameters
      const page = Number(req.query.page ?? 1);
      const limit = Number(req.query.limit ?? 10);
      const search =
        typeof req.query.search === "string"
          ? req.query.search.trim()
          : "";

      if (
        !Number.isInteger(page) ||
        !Number.isInteger(limit) ||
        page < 1 ||
        limit < 1 ||
        limit > 50
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid pagination parameters.",
        });
      }

      // 2. Escape special regex characters in search
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      // 3. Group appointments by patient
      const pipeline: any[] = [
        {
          $match: {
            doctor: new mongoose.Types.ObjectId(doctorId),
          },
        },
        {
          $sort: {
            appointmentDate: -1,
            startTime: -1,
          },
        },
        {
          $group: {
            _id: "$patient",
            totalAppointments: { $sum: 1 },
            latestAppointment: { $first: "$$ROOT" },
          },
        },
        {
          $lookup: {
            from: "patients",
            localField: "_id",
            foreignField: "_id",
            as: "patient",
          },
        },
        {
          $unwind: "$patient",
        },
      ];

      // 4. Apply search by patient name or mobile
      if (escapedSearch) {
        pipeline.push({
          $match: {
            $or: [
              {
                "patient.name": {
                  $regex: escapedSearch,
                  $options: "i",
                },
              },
              {
                "patient.mobile": {
                  $regex: escapedSearch,
                },
              },
            ],
          },
        });
      }

      // 5. Paginate unique patients
      pipeline.push({
        $facet: {
          patients: [
            { $sort: { "latestAppointment.appointmentDate": -1 } },
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                _id: "$patient._id",
                name: "$patient.name",
                mobile: "$patient.mobile",
                isMobileVerified: "$patient.isMobileVerified",
                totalAppointments: 1,
                latestAppointment: {
                  _id: "$latestAppointment._id",
                  appointmentDate:
                    "$latestAppointment.appointmentDate",
                  startTime: "$latestAppointment.startTime",
                  endTime: "$latestAppointment.endTime",
                  status: "$latestAppointment.status",
                  clinic: "$latestAppointment.clinic",
                },
              },
            },
          ],
          total: [{ $count: "count" }],
        },
      });

      const [result] = await Appointment.aggregate(pipeline);

      const patients = result?.patients ?? [];
      const totalPatients = result?.total?.[0]?.count ?? 0;
      const totalPages = Math.ceil(totalPatients / limit);

      return res.status(200).json({
        success: true,
        message: "Doctor patients fetched successfully.",
        count: patients.length,
        totalPatients,
        currentPage: page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
        patients,
      });
    } catch (error) {
      console.error("Fetch doctor patients error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to fetch doctor patients.",
      });
    }
  }
);



// Approve a pending appointment (doctor only)
router.patch(
  "/:id/approve",
  authenticateDoctorToken,
  async (req, res) => {
    try {
      const { id } = req.params;
      const doctorId = res.locals.doctorId;

      // 1. Validate appointment ID
      if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

      // 2. Check that this appointment belongs to the logged-in doctor
      const appointment = await Appointment.findOne({
        _id: id,
        doctor: doctorId,
      });

      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: "Appointment not found.",
        });
      }

      // 3. Only pending appointments can be approved
      if (appointment.status !== "pending") {
        return res.status(409).json({
          success: false,
          message: `Cannot approve an appointment with status: ${appointment.status}.`,
        });
      }

      // 4. Update atomically to prevent two simultaneous status changes
      const updatedAppointment = await Appointment.findOneAndUpdate(
        {
          _id: id,
          doctor: doctorId,
          status: "pending",
        },
        {
          $set: { status: "approved" },
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!updatedAppointment) {
        return res.status(409).json({
          success: false,
          message: "Appointment status has already changed. Please refresh.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Appointment approved successfully.",
        appointment: updatedAppointment,
      });
    } catch (error) {
      console.error("Approve appointment error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to approve appointment.",
      });
    }
  }
);



// Reject a pending appointment (doctor only)
router.patch(
  "/:id/reject",
  authenticateDoctorToken,
  async (req, res) => {
    try {
      const { id } = req.params;
      const doctorId = res.locals.doctorId;

      // 1. Validate appointment ID
     if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

      // 2. Find appointment assigned to this doctor
      const appointment = await Appointment.findOne({
        _id: id,
        doctor: doctorId,
      });

      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: "Appointment not found.",
        });
      }

      // 3. Only pending appointments can be rejected
      if (appointment.status !== "pending") {
        return res.status(409).json({
          success: false,
          message: `Cannot reject an appointment with status: ${appointment.status}.`,
        });
      }

      // 4. Update appointment status atomically
      const updatedAppointment = await Appointment.findOneAndUpdate(
        {
          _id: id,
          doctor: doctorId,
          status: "pending",
        },
        {
          $set: { status: "rejected" },
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!updatedAppointment) {
        return res.status(409).json({
          success: false,
          message: "Appointment status has already changed. Please refresh.",
        });
      }

      return res.status(200).json({
        success: true,
        message: "Appointment rejected successfully.",
        appointment: updatedAppointment,
      });
    } catch (error) {
      console.error("Reject appointment error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to reject appointment.",
      });
    }
  }
);



router.patch("/:id/cancel", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const patientId = res.locals.patientId;

    if (!patientId) {
    return res.status(401).json({
    success: false,
    message: "Patient authentication required.",
     });
    }

    // 1. Validate appointment ID
  if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

    // 2. Find appointment belonging to logged-in patient
    const appointment = await Appointment.findOne({
      _id: id,
      patient: patientId,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // 3. Allow cancellation only for pending or approved appointments
    if (!["pending", "approved"].includes(appointment.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot cancel an appointment with status: ${appointment.status}.`,
      });
    }

    // 4. Prevent cancellation of past appointments
    const appointmentDateTime = new Date(
      `${appointment.appointmentDate}T${appointment.startTime}:00+05:30`
    );

    if (appointmentDateTime <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Past appointments cannot be cancelled.",
      });
    }

    // 5. Update status atomically
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: id,
        patient: patientId,
        status: { $in: ["pending", "approved"] },
      },
      {
        $set: { status: "cancelled" },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedAppointment) {
      return res.status(409).json({
        success: false,
        message: "Appointment status has already changed. Please refresh.",
      });
    }

    // Notify the doctor that the patient cancelled the appointment.
    await createDoctorNotification({
      doctorId: appointment.doctor.toString(),
      appointmentId: updatedAppointment._id.toString(),
      type: "appointment_cancelled",
      title: "Appointment cancelled",
      message: `An appointment scheduled for ${appointment.appointmentDate} at ${appointment.startTime} was cancelled.`,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully.",
      appointment: updatedAppointment,
    });
  } catch (error) {
    console.error("Cancel appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel appointment.",
    });
  }
});



// Reschedule an appointment (patient only)
router.patch("/:id/reschedule", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { appointmentDate, startTime } = req.body;
    const patientId = res.locals.patientId;

    // 1. Validate patient authentication
    if (!patientId) {
      return res.status(401).json({
        success: false,
        message: "Patient authentication required.",
      });
    }

    // 2. Validate appointment ID
   if (
    typeof id !== "string" ||
    !mongoose.Types.ObjectId.isValid(id)
) {
    return res.status(400).json({
        success: false,
        message: "Invalid ID.",
    });
}

    // 3. Validate required fields
    if (!appointmentDate || !startTime) {
      return res.status(400).json({
        success: false,
        message: "Please provide appointmentDate and startTime.",
      });
    }

    // 4. Find appointment belonging to this patient
    const appointment = await Appointment.findOne({
      _id: id,
      patient: patientId,
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found.",
      });
    }

    // 5. Only pending or approved appointments can be rescheduled
    if (!["pending", "approved"].includes(appointment.status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot reschedule an appointment with status: ${appointment.status}.`,
      });
    }

    // 6. Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

    if (!dateRegex.test(appointmentDate)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format.",
      });
    }

    const [year, month, day] = appointmentDate.split("-").map(Number);

    const selectedDate = new Date(Date.UTC(year, month - 1, day));

    if (
      selectedDate.getUTCFullYear() !== year ||
      selectedDate.getUTCMonth() !== month - 1 ||
      selectedDate.getUTCDate() !== day
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid calendar date.",
      });
    }

    // 7. Validate start time
    const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

    if (!timeRegex.test(startTime)) {
      return res.status(400).json({
        success: false,
        message: "Start time must be in HH:mm format.",
      });
    }

    // 8. Prevent rescheduling to a past date or time
    // This project currently uses India Standard Time (UTC+05:30).
    const requestedDateTime = new Date(
      `${appointmentDate}T${startTime}:00+05:30`
    );

    if (requestedDateTime <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Past appointment dates and times are not allowed.",
      });
    }

    // 9. Check active doctor and clinic
    const doctor = await Doctor.findOne({
      _id: appointment.doctor,
      isActive: true,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Active doctor not found.",
      });
    }

    const clinic = await Clinic.findOne({
      _id: appointment.clinic,
      isActive: true,
    });

    if (!clinic) {
      return res.status(404).json({
        success: false,
        message: "Active clinic not found.",
      });
    }

    // 10. Verify doctor-clinic association
    const worksAtClinic = doctor.clinics.some(
      (item) => item.clinic.toString() === appointment.clinic.toString()
    );

    if (!worksAtClinic) {
      return res.status(400).json({
        success: false,
        message: "Doctor is not associated with this clinic.",
      });
    }

    // 11. Find doctor's availability for the selected weekday
    const dayOfWeek = selectedDate.getUTCDay();

    const schedule = await DoctorAvailability.findOne({
      doctor: appointment.doctor,
      clinic: appointment.clinic,
      dayOfWeek,
      isAvailable: true,
    });

    if (!schedule) {
      return res.status(400).json({
        success: false,
        message: "Doctor is not available on this date.",
      });
    }

    // 12. Convert time into minutes
    const toMinutes = (time: string): number => {
      const [hours, minutes] = time.split(":").map(Number);
      return hours * 60 + minutes;
    };

    const requestedStart = toMinutes(startTime);
    const scheduleStart = toMinutes(schedule.startTime);
    const scheduleEnd = toMinutes(schedule.endTime);

    const duration = schedule.slotDurationMinutes;
    const requestedEnd = requestedStart + duration;

    // 13. Validate working hours and slot alignment
    const isWithinWorkingHours =
      requestedStart >= scheduleStart &&
      requestedEnd <= scheduleEnd;

    const isCorrectSlot =
      (requestedStart - scheduleStart) % duration === 0;

    if (!isWithinWorkingHours || !isCorrectSlot) {
      return res.status(400).json({
        success: false,
        message: "Selected time is not a valid appointment slot.",
      });
    }

    // 14. Check doctor's break time
    if (schedule.breakStartTime && schedule.breakEndTime) {
      const breakStart = toMinutes(schedule.breakStartTime);
      const breakEnd = toMinutes(schedule.breakEndTime);

      const overlapsBreak =
        requestedStart < breakEnd &&
        requestedEnd > breakStart;

      if (overlapsBreak) {
        return res.status(400).json({
          success: false,
          message: "Selected time overlaps with doctor's break.",
        });
      }
    }

    // 15. Check whether another active appointment has reserved this slot
    const existingAppointment = await Appointment.findOne({
      _id: { $ne: id },
      doctor: appointment.doctor,
      clinic: appointment.clinic,
      appointmentDate,
      startTime,
      status: { $in: ["pending", "approved"] },
    });

    if (existingAppointment) {
      return res.status(409).json({
        success: false,
        message: "This appointment slot is already reserved.",
      });
    }

    // 16. Calculate new end time
    const endHours = Math.floor(requestedEnd / 60);
    const endMinutes = requestedEnd % 60;

    const endTime = `${String(endHours).padStart(2, "0")}:${String(
      endMinutes
    ).padStart(2, "0")}`;

    // 17. Update appointment without changing its status
    const updatedAppointment = await Appointment.findOneAndUpdate(
      {
        _id: id,
        patient: patientId,
        status: appointment.status,
        appointmentDate: appointment.appointmentDate,
        startTime: appointment.startTime,
      },
      {
        $set: {
          appointmentDate,
          startTime,
          endTime,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedAppointment) {
      return res.status(409).json({
        success: false,
        message: "Appointment status has changed. Please refresh.",
      });
    }

    // Notify the doctor with the old and new appointment timings.
    await createDoctorNotification({
      doctorId: appointment.doctor.toString(),
      appointmentId: updatedAppointment._id.toString(),
      type: "appointment_rescheduled",
      title: "Appointment rescheduled",
      message: `An appointment was rescheduled from ${appointment.appointmentDate} at ${appointment.startTime} to ${appointmentDate} at ${startTime}.`,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment rescheduled successfully.",
      appointment: updatedAppointment,
    });
  } catch (error: any) {
    // Handle a slot reserved by another request at the same time
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This appointment slot is already reserved.",
      });
    }

    console.error("Reschedule appointment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reschedule appointment.",
    });
  }
});





export default router;
