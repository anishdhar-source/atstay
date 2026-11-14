
import Booking from "../models/Booking.js";
import Room from "../models/Room.js";
import axios from "axios";
import crypto from "crypto";
import { getAuth, clerkClient } from "@clerk/express";

// Cashfree configuration
const CASHFREE_API_VERSION = "2023-08-01";

const getCashfreeBaseUrl = () => {
  const environment = process.env.CASHFREE_ENVIRONMENT
    ?.trim()
    .toLowerCase();

  return environment === "production"
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";
};

// Cashfree API helper
const cashfreeApiCall = async (endpoint, method = "POST", data = null) => {
  const config = {
    method,
    url: `${getCashfreeBaseUrl()}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`,
    headers: {
      "x-client-id": process.env.CASHFREE_APP_ID,
      "x-client-secret": process.env.CASHFREE_SECRET_KEY,
      "x-api-version": CASHFREE_API_VERSION,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  };

  if (data) config.data = data;

  try {
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error("Cashfree API Error:", error.response?.data || error.message);
    throw new Error(
      error.response?.data?.message || error.message || "Cashfree API error"
    );
  }
};

// Get valid customer phone from Clerk
const getCustomerPhone = async (req) => {
  let phone = "";

  try {
    const { userId } = getAuth(req);

    if (userId) {
      const clerkUser = await clerkClient.users.getUser(userId);
      const phoneNumber = clerkUser?.phoneNumbers?.[0]?.phoneNumber || "";

      phone = phoneNumber.replace(/\D/g, "");

      if (phone.length === 12 && phone.startsWith("91")) {
        phone = phone.slice(2);
      }
    }
  } catch (error) {
    console.error("Unable to fetch Clerk phone:", error.message);
  }

  return /^[6-9]\d{9}$/.test(phone) ? phone : "";
};

// CREATE CASHFREE ORDER
// POST /api/payments/create-order
export const createCashfreeOrder = async (req, res) => {
  try {
    const { bookingId } = req.body;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: "Booking ID is required",
      });
    }

    if (!process.env.CASHFREE_APP_ID || !process.env.CASHFREE_SECRET_KEY) {
      return res.status(500).json({
        success: false,
        message: "Cashfree credentials are not configured",
      });
    }

    const frontendUrl = (
      process.env.FRONTEND_URL || "https://atstay.in"
    ).trim().replace(/\/+$/, "");

    const backendUrl = (
      process.env.BACKEND_URL || "https://at-stay-t89k.vercel.app"
    ).trim().replace(/\/+$/, "");

    if (!frontendUrl.startsWith("https://") || !backendUrl.startsWith("https://")) {
      return res.status(500).json({
        success: false,
        message: "Frontend and backend URLs must use HTTPS",
      });
    }

    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const booking = await Booking.findById(bookingId).populate("room hotel user");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const bookingUserId =
      booking.user?._id?.toString() ||
      booking.user?.toString() ||
      String(booking.user);

    if (bookingUserId !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "This booking does not belong to you",
      });
    }

    if (booking.isPaid) {
      return res.status(400).json({
        success: false,
        message: "Booking is already paid",
      });
    }

    const roomData = await Room.findById(
      booking.room?._id || booking.room
    ).populate("hotel");

    if (!roomData || !roomData.hotel) {
      return res.status(404).json({
        success: false,
        message: "Room or hotel not found",
      });
    }

    const customerPhone = await getCustomerPhone(req);

    if (!customerPhone) {
      return res.status(400).json({
        success: false,
        message: "Please add a valid 10-digit mobile number to your profile",
      });
    }

    const orderAmount = Number(booking.totalPrice);

    if (!Number.isFinite(orderAmount) || orderAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking amount",
      });
    }

    const orderId = `ORDER_${booking._id}_${Date.now()}`;
    const customerId = bookingUserId.substring(0, 50);

    const orderRequest = {
      order_id: orderId,
      order_amount: orderAmount,
      order_currency: "INR",
      order_note: `Booking for ${roomData.hotel.name} - ${roomData.roomType}`.substring(0, 200),
      customer_details: {
        customer_id: customerId,
        customer_name: (req.user.username || "Guest").substring(0, 50),
        customer_email: req.user.email || "guest@example.com",
        customer_phone: customerPhone,
      },
      order_meta: {
        return_url: `${frontendUrl}/payment/callback?bookingId=${booking._id}&order_id={order_id}`,
        notify_url: `${backendUrl}/api/payments/webhook`,
      },
    };

    const orderResponse = await cashfreeApiCall(
      "/orders",
      "POST",
      orderRequest
    );

    const paymentSessionId = orderResponse.payment_session_id;

    if (!paymentSessionId) {
      return res.status(500).json({
        success: false,
        message: "Cashfree did not return a payment session ID",
      });
    }

    booking.paymentId = orderId;
    booking.paymentStatus = "pending";
    await booking.save();

    return res.status(200).json({
      success: true,
      paymentSessionId,
      orderId,
      cfOrderId: orderResponse.cf_order_id,
      orderAmount,
      orderStatus: orderResponse.order_status,
      message: "Payment order created successfully",
    });
  } catch (error) {
    console.error("Create Cashfree Order Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create payment order",
    });
  }
};

// VERIFY PAYMENT
// GET /api/payments/verify/:orderId
export const verifyPayment = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID is required",
      });
    }

    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const booking = await Booking.findOne({
      paymentId: orderId,
    }).populate("user room hotel");

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found",
      });
    }

    const bookingUserId =
      booking.user?._id?.toString() ||
      booking.user?.toString() ||
      String(booking.user);

    if (bookingUserId !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized booking access",
      });
    }

    const orderResponse = await cashfreeApiCall(
      `/orders/${encodeURIComponent(orderId)}`,
      "GET"
    );

    let paymentStatus = "PENDING";

    if (orderResponse.order_status === "PAID") {
      paymentStatus = "SUCCESS";
    } else if (orderResponse.order_status === "EXPIRED") {
      paymentStatus = "EXPIRED";
    } else if (orderResponse.order_status === "TERMINATED") {
      paymentStatus = "FAILED";
    }

    if (paymentStatus === "SUCCESS") {
      booking.isPaid = true;
      booking.paymentStatus = "success";
      booking.status = "confirmed";
      await booking.save();
    } else if (paymentStatus === "FAILED" || paymentStatus === "EXPIRED") {
      booking.paymentStatus = paymentStatus.toLowerCase();
      await booking.save();
    }

    return res.status(200).json({
      success: true,
      paymentStatus: paymentStatus.toLowerCase(),
      isPaid: booking.isPaid,
      booking,
    });
  } catch (error) {
    console.error("Verify Payment Error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to verify payment",
    });
  }
};

// CASHFREE WEBHOOK SIGNATURE VERIFICATION
const verifyWebhookSignature = (req) => {
  const signature = req.headers["x-webhook-signature"];
  const timestamp = req.headers["x-webhook-timestamp"];
  const secret = process.env.CASHFREE_SECRET_KEY;

  if (!signature || !timestamp || !secret || !req.rawBody) {
    return false;
  }

  const signedPayload = timestamp + req.rawBody.toString("utf8");

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(signedPayload)
    .digest("base64");

  const received = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);

  return (
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected)
  );
};

// CASHFREE WEBHOOK
// POST /api/payments/webhook
export const cashfreeWebhook = async (req, res) => {
  try {
    if (!verifyWebhookSignature(req)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Cashfree webhook signature",
      });
    }

    const { data, type } = req.body;

    const orderId = data?.order?.order_id;
    const paymentStatus = data?.payment?.payment_status;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        message: "Order ID missing in webhook",
      });
    }

    const booking = await Booking.findOne({
      paymentId: orderId,
    });

    if (!booking) {
      return res.status(200).json({
        success: true,
        message: "Booking not found; webhook acknowledged",
      });
    }

    if (paymentStatus === "SUCCESS") {
      booking.isPaid = true;
      booking.paymentStatus = "success";
      booking.status = "confirmed";
      await booking.save();
    } else if (
      paymentStatus === "FAILED" ||
      paymentStatus === "USER_DROPPED"
    ) {
      if (!booking.isPaid) {
        booking.paymentStatus = paymentStatus.toLowerCase();
        await booking.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Webhook processed",
      event: type,
    });
  } catch (error) {
    console.error("Cashfree Webhook Error:", error);

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed",
    });
  }
};
