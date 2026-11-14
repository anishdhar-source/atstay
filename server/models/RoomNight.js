import mongoose from "mongoose";

// One document per room per night that is held or sold. The unique index makes it impossible
// for two bookings to hold the same room on the same night, even when requests arrive together.
const roomNightSchema = new mongoose.Schema({
  room: { type: String, required: true },
  night: { type: String, required: true }, // YYYY-MM-DD
  booking: { type: String, required: true },
  expiresAt: { type: Date, default: null }, // null once the booking is paid
}, { timestamps: true });

roomNightSchema.index({ room: 1, night: 1 }, { unique: true });
roomNightSchema.index({ booking: 1 });

const RoomNight = mongoose.model("RoomNight", roomNightSchema);

export default RoomNight;
