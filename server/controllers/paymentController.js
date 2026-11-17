import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import crypto from "crypto";
import { getAuth, clerkClient } from "@clerk/express";
import { cashfreeApiCall, createCashfreeRefund, holdMinutes, commissionPct } from "../configs/cashfree.js";
import { checkAvailability } from "./bookingController.js";
import { claimNights, releaseNights } from "../utils/roomNights.js";
import { createExperienceOrder, findExperienceBookingByOrder, settleExperiencePayment } from "./experienceController.js";
import ExperienceBooking from "../models/ExperienceBooking.js";

const PHONE_RE = /^[6-9]\d{9}$/;

const cleanPhone = (value) => {
  let phone = String(value || "").replace(/\D/g, "");
  if (phone.length === 12 && phone.startsWith("91")) phone = phone.slice(2);
  return PHONE_RE.test(phone) ? phone : "";
};

// Guest's mobile number from their Clerk profile (used only if the booking has none).
const getClerkPhone = async (req) => {
  try {
    const { userId } = getAuth(req);
    if (!userId) return "";
    const clerkUser = await clerkClient.users.getUser(userId);
    return cleanPhone(clerkUser?.phoneNumbers?.[0]?.phoneNumber);
  } catch (error) {
    console.error("Unable to fetch Clerk phone:", error.message);
    return "";
  }
};

const ownerOf = (booking) => booking.user?._id?.toString() || String(booking.user);

// A booking can have several Cashfree orders (one per checkout attempt).
const findBookingByOrder = (orderId) =>
  Booking.findOne({ $or: [{ paymentOrders: orderId }, { paymentId: orderId }] });

const cleanUrl = (value, fallback) => (value || fallback).trim().replace(/\/+$/, "");

// CREATE CASHFREE ORDER
// POST /api/payments/create-order  { bookingId, phone? }
export const createCashfreeOrder = async (req, res) => {
  try {
    const { bookingId, experienceBookingId } = req.body || {};
    if (!bookingId && !experienceBookingId) {
      return res.status(400).json({ success: false, message: "Booking ID is required" });
    }
    if (!process.env.CASHFREE_APP_ID || !process.env.CASHFREE_SECRET_KEY) {
      return res.status(503).json({
        success: false,
        code: "PAYMENTS_NOT_CONFIGURED",
        message: "Online payment isn't switched on yet. Please try again later.",
      });
    }

    const frontendUrl = cleanUrl(process.env.FRONTEND_URL, "https://atstay.in");
    const backendUrl = cleanUrl(process.env.BACKEND_URL, "https://at-stay-t89k.vercel.app");
    if (!frontendUrl.startsWith("https://") || !backendUrl.startsWith("https://")) {
      return res.status(500).json({ success: false, message: "Frontend and backend URLs must use HTTPS" });
    }
    if (!req.user?._id) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    if (experienceBookingId) return createExperienceOrder(req, res, { frontendUrl, backendUrl, clerkPhone: () => getClerkPhone(req) });

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    if (ownerOf(booking) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "This booking does not belong to you" });
    }
    if (booking.isPaid) {
      return res.status(400).json({ success: false, message: "Booking is already paid" });
    }
    if (booking.status === "cancelled") {
      return res.status(400).json({ success: false, message: "This booking was cancelled. Please book again." });
    }

    // The hold ran out: take the dates again if nobody else has them.
    const now = new Date();
    const holdUntil = new Date(now.getTime() + holdMinutes() * 60000);
    if (!booking.holdExpiresAt || booking.holdExpiresAt <= now) {
      const free = await checkAvailability({
        room: booking.room,
        checkInDate: booking.checkInDate,
        checkOutDate: booking.checkOutDate,
        excludeId: booking._id,
      });
      const held = free && (await claimNights({
        room: booking.room,
        booking: booking._id,
        checkIn: booking.checkInDate,
        checkOut: booking.checkOutDate,
        expiresAt: holdUntil,
      }));
      if (!held) {
        booking.paymentStatus = "expired";
        await booking.save();
        return res.status(409).json({
          success: false,
          code: "DATES_TAKEN",
          message: "Sorry, these dates were booked by someone else while your booking was unpaid. Please choose other dates.",
        });
      }
      booking.holdExpiresAt = holdUntil;
    }

    const roomData = await Room.findById(booking.room).populate("hotel");
    if (!roomData || !roomData.hotel) {
      return res.status(404).json({ success: false, message: "Room or hotel not found" });
    }

    const phone = cleanPhone(req.body.phone) || cleanPhone(booking.phone) || (await getClerkPhone(req));
    if (!phone) {
      return res.status(400).json({
        success: false,
        code: "PHONE_REQUIRED",
        message: "Please enter a valid 10-digit mobile number to pay",
      });
    }
    booking.phone = phone;

    const orderAmount = Number(booking.totalPrice);
    if (!Number.isFinite(orderAmount) || orderAmount <= 0) {
      return res.status(400).json({ success: false, message: "Invalid booking amount" });
    }

    const orderId = `ORDER_${booking._id}_${Date.now()}`;
    // Cashfree needs at least 15 minutes; the order lives as long as the hold (max hold + a little).
    const expiry = new Date(Math.max(booking.holdExpiresAt.getTime(), now.getTime() + 16 * 60000));

    const orderResponse = await cashfreeApiCall("/orders", "POST", {
      order_id: orderId,
      order_amount: orderAmount,
      order_currency: "INR",
      order_note: `Booking for ${roomData.hotel.name} - ${roomData.roomType}`.substring(0, 200),
      order_expiry_time: expiry.toISOString(),
      customer_details: {
        customer_id: ownerOf(booking).replace(/[^A-Za-z0-9_-]/g, "_").substring(0, 50),
        customer_name: (req.user.username || "Guest").substring(0, 50),
        customer_email: req.user.email || "guest@example.com",
        customer_phone: phone,
      },
      order_meta: {
        return_url: `${frontendUrl}/payment/callback?bookingId=${booking._id}&order_id={order_id}`,
        notify_url: `${backendUrl}/api/payments/webhook`,
      },
      order_tags: { booking_id: String(booking._id), hotel_id: String(roomData.hotel._id) },
    });

    if (!orderResponse?.payment_session_id) {
      return res.status(502).json({ success: false, message: "Cashfree did not return a payment session ID" });
    }

    // Keep every order: if the guest pays in an older checkout tab, we still find the booking.
    booking.paymentOrders.push(orderId);
    booking.paymentId = orderId;
    booking.paymentMethod = "Online";
    if (!booking.isPaid) booking.paymentStatus = "pending";
    await booking.save();

    return res.status(200).json({
      success: true,
      paymentSessionId: orderResponse.payment_session_id,
      orderId,
      cfOrderId: orderResponse.cf_order_id,
      orderAmount,
      orderStatus: orderResponse.order_status,
      holdExpiresAt: booking.holdExpiresAt,
      message: "Payment order created successfully",
    });
  } catch (error) {
    console.error("Create Cashfree Order Error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to create payment order" });
  }
};

// Refund a payment we can't use (paid twice, paid after cancelling, or dates already sold).
const refundExtra = async (booking, orderId, amount, reason) => {
  if (booking.extraRefunds.some((r) => r.orderId === orderId)) return;
  const refundId = `AUTO_${orderId}`.substring(0, 40);
  const entry = { orderId, refundId, amount, status: "requested", reason, at: new Date() };
  try {
    const r = await createCashfreeRefund(orderId, amount, refundId, `AtStay auto refund: ${reason}`);
    entry.cfRefundId = r?.cf_refund_id ? String(r.cf_refund_id) : undefined;
    entry.status = String(r?.refund_status || "pending").toLowerCase();
  } catch (error) {
    entry.status = "failed";
    entry.error = error.message;
  }
  booking.extraRefunds.push(entry);
};

// Record a successful payment. Safe to call more than once for the same order
// (Cashfree's webhook and the guest's return page both call it).
export const settlePayment = async (booking, { orderId, amount, cfPaymentId, paymentGroup }) => {
  if (booking.paidOrderId === orderId) return { outcome: "already_recorded" };

  const paid = Number(amount);
  if (Number.isFinite(paid) && Math.abs(paid - Number(booking.totalPrice)) > 0.01) {
    console.error(`Amount mismatch on ${orderId}: paid ${paid}, booking ${booking.totalPrice}`);
    await refundExtra(booking, orderId, paid, "amount did not match booking");
    await booking.save();
    return { outcome: "refunded", reason: "amount_mismatch" };
  }

  if (booking.isPaid) {
    await refundExtra(booking, orderId, paid || booking.totalPrice, "booking was already paid");
    await booking.save();
    return { outcome: "refunded", reason: "duplicate" };
  }
  if (booking.status === "cancelled") {
    await refundExtra(booking, orderId, paid || booking.totalPrice, "booking was cancelled before payment");
    await booking.save();
    return { outcome: "refunded", reason: "cancelled" };
  }

  // Make the nights permanent. Fails only if the hold lapsed and someone else took the dates.
  const sold = await claimNights({
    room: booking.room,
    booking: booking._id,
    checkIn: booking.checkInDate,
    checkOut: booking.checkOutDate,
    expiresAt: null,
  });
  if (!sold) {
    booking.status = "cancelled";
    booking.cancelledAt = new Date();
    booking.paymentStatus = "refunded";
    await refundExtra(booking, orderId, paid || booking.totalPrice, "dates were booked by someone else");
    await booking.save();
    return { outcome: "refunded", reason: "dates_taken" };
  }

  // Atomic: only one order can flip the booking to paid, even if two payments land together.
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, isPaid: false, status: { $ne: "cancelled" } },
    {
      $set: {
        isPaid: true,
        status: "confirmed",
        paymentStatus: "success",
        paymentMethod: "Online",
        paymentId: orderId,
        paidOrderId: orderId,
        paidAt: new Date(),
        cfPaymentId: cfPaymentId ? String(cfPaymentId) : null,
        paymentGroup: paymentGroup || null,
        commissionPct: commissionPct(),
        holdExpiresAt: null,
      },
    },
    { new: true }
  );
  if (!updated) {
    const fresh = await Booking.findById(booking._id);
    if (fresh.paidOrderId === orderId) { booking.set(fresh.toObject()); return { outcome: "already_recorded" }; }
    if (!fresh.isPaid) await releaseNights(fresh._id); // cancelled while we were confirming
    await refundExtra(fresh, orderId, paid || fresh.totalPrice, fresh.isPaid ? "booking was already paid" : "booking was cancelled before payment");
    await fresh.save();
    booking.set(fresh.toObject());
    return { outcome: "refunded", reason: fresh.isPaid ? "duplicate" : "cancelled" };
  }
  booking.set(updated.toObject());
  return { outcome: "confirmed" };
};

const UNPAID_STATUS = { FAILED: "failed", USER_DROPPED: "user_dropped", EXPIRED: "expired", TERMINATED: "failed" };

// VERIFY PAYMENT (guest returns from Cashfree checkout)
// GET /api/payments/verify/:orderId
export const verifyPayment = async (req, res) => {
  try {
    const { orderId } = req.params;
    if (!orderId) return res.status(400).json({ success: false, message: "Order ID is required" });
    if (!req.user?._id) return res.status(401).json({ success: false, message: "Authentication required" });

    const booking = await findBookingByOrder(orderId);
    if (!booking) {
      // Not a room booking: it may be an experience booking.
      const eb = await findExperienceBookingByOrder(orderId);
      if (!eb) return res.status(404).json({ success: false, message: "Booking not found" });
      if (String(eb.user) !== String(req.user._id)) return res.status(403).json({ success: false, message: "Unauthorized booking access" });
      const order = await cashfreeApiCall(`/orders/${encodeURIComponent(orderId)}`, "GET");
      let result = null;
      if (order.order_status === "PAID") {
        let payment = null;
        try { const ps = await cashfreeApiCall(`/orders/${encodeURIComponent(orderId)}/payments`, "GET"); payment = (Array.isArray(ps) ? ps : []).find((x) => x.payment_status === "SUCCESS") || null; } catch { /* details are optional */ }
        result = await settleExperiencePayment(eb, { orderId, amount: payment?.payment_amount ?? order.order_amount, cfPaymentId: payment?.cf_payment_id });
      } else if (UNPAID_STATUS[order.order_status] && !eb.isPaid && eb.paymentId === orderId) { eb.paymentStatus = UNPAID_STATUS[order.order_status]; await eb.save(); }
      return res.status(200).json({ success: true, kind: "experience", orderStatus: order.order_status, paymentStatus: eb.paymentStatus, isPaid: eb.isPaid && eb.paidOrderId === orderId, outcome: result?.outcome || null, reason: result?.reason || null, booking: eb });
    }
    if (ownerOf(booking) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "Unauthorized booking access" });
    }

    const order = await cashfreeApiCall(`/orders/${encodeURIComponent(orderId)}`, "GET");
    let result = null;

    if (order.order_status === "PAID") {
      let payment = null;
      try {
        const payments = await cashfreeApiCall(`/orders/${encodeURIComponent(orderId)}/payments`, "GET");
        payment = (Array.isArray(payments) ? payments : []).find((p) => p.payment_status === "SUCCESS") || null;
      } catch (error) {
        console.error("Could not load payment details:", error.message);
      }
      result = await settlePayment(booking, {
        orderId,
        amount: payment?.payment_amount ?? order.order_amount,
        cfPaymentId: payment?.cf_payment_id,
        paymentGroup: payment?.payment_group,
      });
    } else if (UNPAID_STATUS[order.order_status] && !booking.isPaid && booking.paymentId === orderId) {
      booking.paymentStatus = UNPAID_STATUS[order.order_status];
      await booking.save();
    }

    await booking.populate("room hotel");
    return res.status(200).json({
      success: true,
      orderStatus: order.order_status,
      paymentStatus: booking.paymentStatus,
      isPaid: booking.isPaid && booking.paidOrderId === orderId,
      outcome: result?.outcome || null,
      reason: result?.reason || null,
      booking,
    });
  } catch (error) {
    console.error("Verify Payment Error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to verify payment" });
  }
};

// CASHFREE WEBHOOK SIGNATURE: base64(HMAC-SHA256(timestamp + raw body, secret key))
export const verifyWebhookSignature = (req) => {
  const signature = req.headers["x-webhook-signature"];
  const timestamp = req.headers["x-webhook-timestamp"];
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!signature || !timestamp || !secret || !req.rawBody) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(timestamp + req.rawBody.toString("utf8"))
    .digest("base64");
  const a = Buffer.from(String(signature));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const recordRefundEvent = async (refund) => {
  const refundId = refund?.refund_id;
  if (!refundId) return false;
  const status = String(refund.refund_status || "").toLowerCase();
  const q = { $or: [{ "refund.refundId": refundId }, { "extraRefunds.refundId": refundId }] };
  const booking = (await Booking.findOne(q)) || (await ExperienceBooking.findOne(q));
  if (!booking) return false;
  if (booking.refund?.refundId === refundId) {
    booking.refund.status = status;
    if (refund.cf_refund_id) booking.refund.cfRefundId = String(refund.cf_refund_id);
  } else {
    const entry = booking.extraRefunds.find((r) => r.refundId === refundId);
    entry.status = status;
    if (refund.cf_refund_id) entry.cfRefundId = String(refund.cf_refund_id);
  }
  await booking.save();
  return true;
};

// CASHFREE WEBHOOK
// POST /api/payments/webhook
export const cashfreeWebhook = async (req, res) => {
  try {
    if (!verifyWebhookSignature(req)) {
      return res.status(400).json({ success: false, message: "Invalid Cashfree webhook signature" });
    }
    const { data, type } = req.body || {};

    if (data?.refund) {
      const found = await recordRefundEvent(data.refund);
      return res.status(200).json({ success: true, message: found ? "Refund updated" : "Refund not found; acknowledged", event: type });
    }

    const orderId = data?.order?.order_id;
    const payment = data?.payment || {};
    if (!orderId) {
      return res.status(200).json({ success: true, message: "No order in webhook; acknowledged", event: type });
    }

    const booking = await findBookingByOrder(orderId);
    if (!booking) {
      const eb = await findExperienceBookingByOrder(orderId);
      if (!eb) return res.status(200).json({ success: true, message: "Booking not found; webhook acknowledged" });
      let outcome = null;
      if (payment.payment_status === "SUCCESS") ({ outcome } = await settleExperiencePayment(eb, { orderId, amount: payment.payment_amount ?? data.order.order_amount, cfPaymentId: payment.cf_payment_id }));
      else if (UNPAID_STATUS[payment.payment_status] && !eb.isPaid && eb.paymentId === orderId) { eb.paymentStatus = UNPAID_STATUS[payment.payment_status]; await eb.save(); }
      return res.status(200).json({ success: true, message: "Webhook processed", event: type, outcome });
    }

    let outcome = null;
    if (payment.payment_status === "SUCCESS") {
      ({ outcome } = await settlePayment(booking, {
        orderId,
        amount: payment.payment_amount ?? data.order.order_amount,
        cfPaymentId: payment.cf_payment_id,
        paymentGroup: payment.payment_group,
      }));
    } else if (UNPAID_STATUS[payment.payment_status] && !booking.isPaid && booking.paymentId === orderId) {
      booking.paymentStatus = UNPAID_STATUS[payment.payment_status];
      await booking.save();
    }

    return res.status(200).json({ success: true, message: "Webhook processed", event: type, outcome });
  } catch (error) {
    console.error("Cashfree Webhook Error:", error);
    // 500 makes Cashfree retry later.
    return res.status(500).json({ success: false, message: "Webhook processing failed" });
  }
};

// Tells the app whether online payment is switched on (no secrets returned).
// GET /api/payments/config
export const paymentConfig = (req, res) =>
  res.json({
    success: true,
    enabled: Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY),
    environment: process.env.CASHFREE_ENVIRONMENT?.trim().toLowerCase() === "production" ? "production" : "sandbox",
    holdMinutes: holdMinutes(),
  });
