// Cashfree Payment Gateway, API version 2023-08-01.
import crypto from "crypto";

const API_VERSION = "2023-08-01";

export const cashfreeMode = () => (process.env.CASHFREE_ENVIRONMENT === "production" ? "production" : "sandbox");
export const cashfreeReady = () => Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY);

function baseUrl() {
  // CASHFREE_BASE_URL is only for automated tests against a fake Cashfree server.
  if (process.env.CASHFREE_BASE_URL) return process.env.CASHFREE_BASE_URL.replace(/\/+$/, "");
  return cashfreeMode() === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
}

async function call(method, path, body) {
  const res = await fetch(baseUrl() + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "x-api-version": API_VERSION,
      "x-client-id": process.env.CASHFREE_APP_ID,
      "x-client-secret": process.env.CASHFREE_SECRET_KEY,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Cashfree returned ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const createOrder = (order) => call("POST", "/orders", order);
export const getOrder = (orderId) => call("GET", `/orders/${encodeURIComponent(orderId)}`);
export const getOrderPayments = (orderId) => call("GET", `/orders/${encodeURIComponent(orderId)}/payments`);

// Cashfree signs each webhook: base64(HMAC-SHA256(timestamp + rawBody, secretKey)).
export function webhookSignatureValid(rawBody, timestamp, signature) {
  const secret = process.env.CASHFREE_SECRET_KEY;
  if (!secret || !rawBody || !timestamp || !signature) return false;
  const expected = crypto.createHmac("sha256", secret).update(String(timestamp) + rawBody.toString("utf8")).digest("base64");
  const a = Buffer.from(String(signature));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
