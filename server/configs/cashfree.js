import axios from "axios";

// Cashfree Payment Gateway (PG) API, version 2023-08-01.
export const CASHFREE_API_VERSION = "2023-08-01";

export const getCashfreeBaseUrl = () => {
  // CASHFREE_BASE_URL is only for local testing against a fake Cashfree server.
  if (process.env.CASHFREE_BASE_URL) return process.env.CASHFREE_BASE_URL.trim().replace(/\/+$/, "");
  const environment = process.env.CASHFREE_ENVIRONMENT?.trim().toLowerCase();
  return environment === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
};

export const cashfreeApiCall = async (endpoint, method = "POST", data = null) => {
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
    timeout: 20000,
  };
  if (data) config.data = data;
  try {
    const response = await axios(config);
    return response.data;
  } catch (error) {
    console.error("Cashfree API Error:", error.response?.data || error.message);
    throw new Error(error.response?.data?.message || error.message || "Cashfree API error");
  }
};

// Refund part or all of a paid order. refundId must be unique per refund.
export const createCashfreeRefund = (orderId, amount, refundId, note) =>
  cashfreeApiCall(`/orders/${encodeURIComponent(orderId)}/refunds`, "POST", {
    refund_amount: Math.round(amount * 100) / 100,
    refund_id: refundId,
    refund_note: (note || "AtStay booking refund").substring(0, 100),
  });

// ---- Booking money rules (set in the server's environment) ----
const num = (v, d) => (Number.isFinite(Number(v)) && v !== undefined && v !== "" ? Number(v) : d);
export const holdMinutes = () => num(process.env.PAYMENT_HOLD_MINUTES, 30);
export const commissionPct = () => num(process.env.COMMISSION_PCT, 15);
export const fullRefundDays = () => num(process.env.FULL_REFUND_DAYS, 7);
export const lateRefundPct = () => num(process.env.LATE_REFUND_PCT, 50);

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

// Refund owed if a paid booking is cancelled today.
export const refundAmountFor = (booking, now = new Date()) => {
  if (!booking.isPaid) return 0;
  const days = Math.round((startOfDay(booking.checkInDate) - startOfDay(now)) / 86400000);
  const pct = days >= fullRefundDays() ? 100 : lateRefundPct();
  return Math.round((booking.totalPrice * pct) / 100 * 100) / 100;
};
