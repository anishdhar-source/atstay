// AtStay Pay: the team creates a payment request, shares /p/<id>, the customer pays through Cashfree.
import express from "express";
import crypto from "crypto";
import { makeStore } from "./lib/store.js";
import * as cf from "./lib/cashfree.js";
import * as auth from "./lib/auth.js";
import * as views from "./lib/views.js";

export function createApp() {
  const store = makeStore();
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  const baseUrl = () => (process.env.PUBLIC_URL || "http://localhost:" + (process.env.PORT || 4000)).replace(/\/+$/, "");
  const secureCookies = () => baseUrl().startsWith("https://");
  const ready = store.connect();
  app.use(async (req, res, next) => { try { await ready; next(); } catch (e) { next(e); } });

  app.use((req, res, next) => {
    res.set({ "X-Content-Type-Options": "nosniff", "Referrer-Policy": "same-origin", "X-Frame-Options": "DENY" });
    next();
  });

  // Cashfree webhook needs the exact raw bytes to check the signature, so it comes before the body parsers.
  app.post("/webhook/cashfree", express.raw({ type: "*/*", limit: "1mb" }), async (req, res) => {
    const ok = cf.webhookSignatureValid(req.body, req.get("x-webhook-timestamp"), req.get("x-webhook-signature"));
    if (!ok) return res.status(400).json({ message: "Invalid signature" });
    let evt; try { evt = JSON.parse(req.body.toString("utf8")); } catch { return res.status(400).json({ message: "Bad JSON" }); }
    const orderId = evt?.data?.order?.order_id;
    const id = requestIdFromOrder(orderId);
    if (id && evt?.data?.payment?.payment_status === "SUCCESS") {
      try { await settle(id, orderId); } catch (e) { console.error("webhook settle failed", e.message); return res.status(500).json({ message: "retry" }); }
    }
    res.json({ ok: true });
  });

  app.use(express.urlencoded({ extended: false, limit: "20kb" }));
  app.use(express.json({ limit: "20kb" }));

  app.get("/", (req, res) => res.redirect(302, "/admin"));
  app.get("/healthz", (req, res) => res.json({ ok: true, cashfree: cf.cashfreeReady(), mode: cf.cashfreeMode() }));

  // ---------------- Team pages ----------------
  app.get("/admin/login", (req, res) => res.send(views.loginPage()));
  app.post("/admin/login", (req, res) => {
    if (!process.env.ADMIN_PASSWORD || !process.env.SESSION_SECRET) return res.status(500).send(views.loginPage("Sign-in isn't set up: add ADMIN_PASSWORD and SESSION_SECRET in the hosting settings."));
    if (!auth.loginAllowed(req.ip)) return res.status(429).send(views.loginPage("Too many attempts. Try again in 15 minutes."));
    if (!auth.passwordMatches(req.body.password)) { auth.recordFailedLogin(req.ip); return res.status(401).send(views.loginPage("That password isn't right.")); }
    res.set("Set-Cookie", auth.sessionCookie(String(req.body.name || "Team").trim() || "Team", secureCookies()));
    res.redirect(303, "/admin");
  });
  app.post("/admin/logout", (req, res) => { res.set("Set-Cookie", auth.clearCookie()); res.redirect(303, "/admin/login"); });

  app.get("/admin", auth.requireAdmin, async (req, res) => {
    const requests = await Promise.all((await store.list()).map(expireIfDue));
    const flash = req.query.created ? `Payment link created. <a href="/admin/r/${views.esc(req.query.created)}">Open it to copy or WhatsApp the link →</a>` : req.query.cancelled ? "Request cancelled." : "";
    res.send(views.adminHome({ requests, flash, cfReady: cf.cashfreeReady(), mode: cf.cashfreeMode(), baseUrl: baseUrl(), me: req.admin.n }));
  });

  app.post("/admin/requests", auth.requireAdmin, async (req, res) => {
    const b = req.body;
    const amount = Number(String(b.amount || "").replace(/[,₹\s]/g, ""));
    const name = String(b.customerName || "").trim();
    const purpose = String(b.purpose || "").trim();
    const phone = String(b.customerPhone || "").replace(/[^\d+]/g, "");
    const email = String(b.customerEmail || "").trim();
    const errors = [];
    if (!name) errors.push("customer name");
    if (!purpose) errors.push("what it's for");
    if (!(amount >= 1 && amount <= 500000) || Math.round(amount * 100) !== amount * 100) errors.push("an amount between ₹1 and ₹5,00,000");
    if (phone && !/^(\+?91)?[6-9]\d{9}$/.test(phone)) errors.push("a valid Indian mobile number");
    if (errors.length) return res.status(400).send(views.page("Check the form", `<main style="max-width:560px"><div class="notice bad">Please add ${views.esc(errors.join(", "))}.</div><a class="btn alt" href="/admin">← Back</a></main>`, { admin: true }));
    const days = Number(b.expiresDays);
    const doc = await store.create({
      _id: newId(), customerName: name.slice(0, 80), customerPhone: phone.replace(/^\+?91(?=\d{10}$)/, ""), customerEmail: email.slice(0, 120),
      purpose: purpose.slice(0, 140), amount, note: String(b.note || "").trim().slice(0, 200), createdBy: req.admin.n,
      expiresAt: [1, 3, 7, 30].includes(days) ? new Date(Date.now() + days * 86400e3) : null,
    });
    res.redirect(303, `/admin?created=${doc._id}`);
  });

  app.get("/admin/r/:id", auth.requireAdmin, async (req, res) => {
    const r = await store.get(req.params.id);
    if (!r) return res.status(404).send(views.notFoundPage());
    res.send(views.adminDetail({ r: await expireIfDue(r), baseUrl: baseUrl() }));
  });

  app.post("/admin/r/:id/cancel", auth.requireAdmin, async (req, res) => {
    const r = await store.get(req.params.id);
    if (r && r.status === "pending") await store.update(r._id, { status: "cancelled", cancelledAt: new Date() });
    res.redirect(303, "/admin?cancelled=1");
  });

  app.get("/admin/export.csv", auth.requireAdmin, async (req, res) => {
    const cols = ["_id", "customerName", "customerPhone", "customerEmail", "purpose", "amount", "status", "createdAt", "createdBy", "paidAt", "paymentGroup", "cfPaymentId", "paidOrderId", "note"];
    const cell = (v) => { let s = v instanceof Date ? v.toISOString() : String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const lines = [cols.join(","), ...(await store.list()).map((r) => cols.map((c) => cell(r[c])).join(","))];
    res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="atstay-payments-${new Date().toISOString().slice(0, 10)}.csv"` });
    res.send("﻿" + lines.join("\n"));
  });

  // ---------------- Customer pages ----------------
  app.get("/p/:id", async (req, res) => {
    let r = await store.get(req.params.id);
    if (!r) return res.status(404).send(views.notFoundPage());
    r = await expireIfDue(r);
    let message = null;
    // Back from Cashfree checkout: check the order before showing anything.
    const orderId = String(req.query.order_id || "");
    if (orderId && r.status === "pending" && r.orders.includes(orderId) && cf.cashfreeReady()) {
      try {
        const settled = await settle(r._id, orderId);
        if (settled) r = settled;
        else message = { kind: "warn", text: "The payment wasn't completed. You can try again." };
      } catch { message = { kind: "warn", text: "We couldn't confirm the payment yet. If money left your account, it will show here within a few minutes." }; }
    }
    const state = r.status === "pending" && !cf.cashfreeReady() ? "unavailable" : r.status;
    res.set("Cache-Control", "no-store").send(views.payPage({ r, state, mode: cf.cashfreeMode(), message }));
  });

  app.post("/p/:id/order", async (req, res) => {
    let r = await store.get(req.params.id);
    if (!r) return res.status(404).json({ message: "Link not found." });
    r = await expireIfDue(r);
    if (r.status === "paid") return res.json({ paid: true });
    if (r.status !== "pending") return res.status(409).json({ message: "This link is no longer active." });
    if (!cf.cashfreeReady()) return res.status(503).json({ message: "Online payment isn't switched on yet." });
    const phone = (r.customerPhone || String(req.body?.phone || "")).replace(/\D/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ message: "Please enter a valid 10-digit mobile number." });
    const orderId = `PAY_${r._id}_${Date.now()}`;
    try {
      const order = await cf.createOrder({
        order_id: orderId,
        order_amount: Number(r.amount),
        order_currency: "INR",
        order_note: r.purpose.slice(0, 200),
        customer_details: { customer_id: `pay_${r._id}`, customer_name: r.customerName, customer_phone: phone, ...(r.customerEmail ? { customer_email: r.customerEmail } : {}) },
        order_meta: { return_url: `${baseUrl()}/p/${r._id}?order_id={order_id}`, notify_url: `${baseUrl()}/webhook/cashfree` },
        order_expiry_time: new Date(Date.now() + 60 * 60e3).toISOString(),
      });
      await store.addOrder(r._id, orderId);
      if (!r.customerPhone) await store.update(r._id, { customerPhone: phone });
      res.json({ paymentSessionId: order.payment_session_id, mode: cf.cashfreeMode() });
    } catch (e) {
      console.error("create order failed", e.message);
      res.status(502).json({ message: "The payment gateway didn't respond. Please try again in a minute." });
    }
  });

  app.use((req, res) => res.status(404).send(views.notFoundPage()));
  app.use((err, req, res, next) => { console.error(err); res.status(500).send(views.page("Something went wrong", `<main><h1>Something went wrong</h1><p class="sub">Please try again.</p></main>`)); });

  // ---------------- helpers ----------------
  // Ask Cashfree whether an order is paid; if so, mark the request paid (once). Returns the paid request or null.
  async function settle(id, orderId) {
    const order = await cf.getOrder(orderId);
    if (order.order_status !== "PAID") return null;
    let payment = {};
    try { const ps = await cf.getOrderPayments(orderId); payment = (Array.isArray(ps) ? ps : []).find((p) => p.payment_status === "SUCCESS") || {}; } catch { /* details are optional */ }
    const done = await store.markPaid(id, { paidOrderId: orderId, cfPaymentId: payment.cf_payment_id ? String(payment.cf_payment_id) : null, paymentGroup: payment.payment_group || null, paidAt: new Date() });
    if (done) return done;
    // Already paid by another order: the customer paid twice. Flag it so the team refunds the extra payment.
    const r = await store.get(id);
    if (r && r.paidOrderId && r.paidOrderId !== orderId && !(r.extraPaidOrders || []).includes(orderId)) {
      return store.update(id, { extraPaidOrders: [...(r.extraPaidOrders || []), orderId] });
    }
    return r;
  }

  async function expireIfDue(r) {
    if (r.status === "pending" && r.expiresAt && new Date(r.expiresAt) < new Date()) return (await store.update(r._id, { status: "expired" })) || r;
    return r;
  }

  return app;
}

const ALPHABET = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newId() {
  const bytes = crypto.randomBytes(10);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}
function requestIdFromOrder(orderId) {
  const m = /^PAY_([A-Za-z0-9]{10})_\d+$/.exec(String(orderId || ""));
  return m ? m[1] : null;
}
