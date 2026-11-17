import mongoose from "mongoose";

// Something to do near a homestay, run by the host or a local partner and sold through AtStay.
const experienceSchema = new mongoose.Schema({
  hotel: { type: String, ref: "Hotel", required: true },
  owner: { type: String, ref: "User", required: true },
  title: { type: String, required: true, trim: true },
  category: { type: String, enum: ["Adventure", "Food", "Culture", "Nature", "Wellness"], default: "Nature" },
  description: { type: String, default: "" },
  durationHours: { type: Number, required: true, min: 0.5, max: 72 },
  pricePerPerson: { type: Number, required: true, min: 1 },
  maxGuests: { type: Number, required: true, min: 1, max: 100 }, // per time slot
  times: { type: [String], default: ["09:00"] }, // daily start times, HH:MM
  includes: { type: [String], default: [] },
  meetingPoint: { type: String, default: "" },
  providedBy: { type: String, default: "" }, // e.g. "Your host" or a partner's name
  images: { type: [String], default: [] },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

experienceSchema.index({ hotel: 1 });
experienceSchema.index({ owner: 1 });

export default mongoose.model("Experience", experienceSchema);
