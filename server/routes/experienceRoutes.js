import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import {
  listExperiences, getExperience, experienceAvailability, createExperience, ownerExperiences, toggleExperience,
  hostExperienceBookings, bookExperience, userExperienceBookings, cancelExperienceBooking,
} from "../controllers/experienceController.js";

const experienceRouter = express.Router();

experienceRouter.get("/", listExperiences);
experienceRouter.post("/availability", experienceAvailability);
experienceRouter.get("/owner", protect, ownerExperiences);
experienceRouter.post("/", upload.array("images", 5), protect, createExperience);
experienceRouter.post("/toggle", protect, toggleExperience);
experienceRouter.post("/book", protect, bookExperience);
experienceRouter.get("/bookings/user", protect, userExperienceBookings);
experienceRouter.get("/bookings/host", protect, hostExperienceBookings);
experienceRouter.post("/bookings/:id/cancel", protect, cancelExperienceBooking);
experienceRouter.get("/:id", getExperience);

export default experienceRouter;
