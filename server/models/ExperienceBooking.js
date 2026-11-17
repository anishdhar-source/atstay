import mongoose from "mongoose";

const experienceBookingSchema = new mongoose.Schema({
  user: { type: String, ref: "User", required: true },
  experience: { type: String, ref: "Experience", required: true },
  hotel: { type: String, ref: "Hotel", required: true },
  date: { type: String, required: true }, // YYYY-MM-DD
  time: { type: String, required: true }, // HH:MM
  guests: { type: Number, required: true, min: 1 },
  totalPrice: { type: Number, required: true },
  phone: { type: String, default: "" },
  status: { type: String, enum: ["pending", "confirmed", "cancelled"], default: "pending" },
  isPaid: { type: Boolean, default: false },
  paymentStatus: { type: String, enum: ["pending", "success", "failed", "expired", "user_dropped", "refunded", "partially_refunded"], default: "pending" },
  holdExpiresAt: { type: Date, default: null }, // unpaid bookings hold their spots only until this time
  paymentId: { type: String, default: null },
  paymentOrders: { type: [String], default: [] },
  paidOrderId: { type: String, default: null },
  paidAt: { type: Date, default: null },
  cfPaymentId: { type: String, default: null },
  commissionPct: { type: Number, default: null },
  cancelledAt: { type: Date, default: null },
  refund: { refundId: String, cfRefundId: String, amount: Number, status: String, error: String, at: Date },
  extraRefunds: { type: [{ orderId: String, refundId: String, cfRefundId: String, amount: Number, status: String, reason: String, error: String, at: Date }], default: [] },
}, { timestamps: true });

experienceBookingSchema.index({ experience: 1, date: 1, time: 1 });
experienceBookingSchema.index({ user: 1 });
experienceBookingSchema.index({ hotel: 1 });
experienceBookingSchema.index({ paymentOrders: 1 });
experienceBookingSchema.index({ "refund.refundId": 1 });

export default mongoose.model("ExperienceBooking", experienceBookingSchema);
