import { v2 as cloudinary } from "cloudinary";
import Experience from "../models/Experience.js";
import ExperienceBooking from "../models/ExperienceBooking.js";
import Hotel from "../models/Hotel.js";
import { cashfreeApiCall, createCashfreeRefund, holdMinutes, commissionPct } from "../configs/cashfree.js";

// Experiences near a homestay: guests book a date, time slot and group size and pay AtStay;
// AtStay keeps its commission and pays the host or partner who runs it.
const CATEGORIES = ["Adventure", "Food", "Culture", "Nature", "Wellness"];
const FULL_REFUND_HOURS = 48;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PHONE_RE = /^[6-9]\d{9}$/;

const todayYmd = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const startsAt = (eb) => new Date(`${eb.date}T${eb.time}:00`);
const cleanPhone = (v) => { let p = String(v || "").replace(/\D/g, ""); if (p.length === 12 && p.startsWith("91")) p = p.slice(2); return PHONE_RE.test(p) ? p : ""; };

// Spots already taken in one time slot: paid bookings plus unpaid ones still inside their hold.
const spotsTaken = async (experienceId, date, time, exceptId = null) => {
  const now = new Date();
  const list = await ExperienceBooking.find({
    experience: experienceId, date, time, status: { $ne: "cancelled" },
    ...(exceptId ? { _id: { $ne: exceptId } } : {}),
    $or: [{ isPaid: true }, { holdExpiresAt: { $gt: now } }],
  }).select("guests");
  return list.reduce((n, b) => n + b.guests, 0);
};

// ---------- browsing ----------
// GET /api/experiences?city=&hotel=&category=
export const listExperiences = async (req, res) => {
  try {
    const filter = { isActive: true };
    if (req.query.hotel) filter.hotel = String(req.query.hotel);
    if (req.query.category && CATEGORIES.includes(req.query.category)) filter.category = req.query.category;
    let list = await Experience.find(filter).populate("hotel", "name city address").sort({ createdAt: -1 });
    if (req.query.city) { const c = String(req.query.city).toLowerCase(); list = list.filter((e) => e.hotel?.city?.toLowerCase().includes(c)); }
    res.json({ success: true, experiences: list });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// GET /api/experiences/:id
export const getExperience = async (req, res) => {
  try {
    const e = await Experience.findById(req.params.id).populate("hotel", "name city address");
    if (!e) return res.status(404).json({ success: false, message: "Experience not found" });
    res.json({ success: true, experience: e });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// POST /api/experiences/availability { experienceId, date }  -> spots left in each time slot
export const experienceAvailability = async (req, res) => {
  try {
    const { experienceId, date } = req.body || {};
    if (!DATE_RE.test(String(date))) return res.status(400).json({ success: false, message: "Pick a date" });
    const e = await Experience.findById(experienceId);
    if (!e || !e.isActive) return res.status(404).json({ success: false, message: "Experience not found" });
    const slots = await Promise.all(e.times.map(async (time) => ({ time, left: Math.max(0, e.maxGuests - (await spotsTaken(e._id, date, time))) })));
    res.json({ success: true, slots });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// ---------- hosts ----------
// POST /api/experiences  (multipart: title, category, description, durationHours, pricePerPerson, maxGuests, times JSON, includes JSON, meetingPoint, providedBy, images[])
export const createExperience = async (req, res) => {
  try {
    const hotel = await Hotel.findOne({ owner: req.user._id });
    if (!hotel) return res.status(404).json({ success: false, message: "Register your homestay before adding experiences" });
    const b = req.body || {};
    const parseList = (v) => { try { const a = JSON.parse(v || "[]"); return Array.isArray(a) ? a.map(String) : []; } catch { return []; } };
    const times = parseList(b.times).filter((t) => TIME_RE.test(t));
    const price = Number(b.pricePerPerson), duration = Number(b.durationHours), max = Number(b.maxGuests);
    const err = !b.title || String(b.title).trim().length < 3 ? "Give the experience a name"
      : !(price > 0) ? "Price per person must be more than 0"
      : !(duration >= 0.5) ? "Duration must be at least half an hour"
      : !(max >= 1) ? "Group size must be at least 1"
      : !times.length ? "Add at least one start time, like 09:00" : "";
    if (err) return res.status(400).json({ success: false, message: err });
    let images = [];
    if (req.files?.length) images = await Promise.all(req.files.map((f) => cloudinary.uploader.upload(f.path).then((r) => r.secure_url)));
    const e = await Experience.create({
      hotel: hotel._id, owner: req.user._id, title: String(b.title).trim().slice(0, 100),
      category: CATEGORIES.includes(b.category) ? b.category : "Nature", description: String(b.description || "").slice(0, 2000),
      durationHours: duration, pricePerPerson: price, maxGuests: max, times, includes: parseList(b.includes).slice(0, 12),
      meetingPoint: String(b.meetingPoint || "").slice(0, 200), providedBy: String(b.providedBy || "Your host").slice(0, 100), images,
    });
    res.json({ success: true, message: "Experience added. Guests can book it now.", experience: e });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// GET /api/experiences/owner
export const ownerExperiences = async (req, res) => {
  try { res.json({ success: true, experiences: await Experience.find({ owner: req.user._id }).populate("hotel", "name city").sort({ createdAt: -1 }) }); }
  catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// POST /api/experiences/toggle { experienceId }
export const toggleExperience = async (req, res) => {
  try {
    const e = await Experience.findOne({ _id: req.body?.experienceId, owner: req.user._id });
    if (!e) return res.status(404).json({ success: false, message: "Experience not found" });
    e.isActive = !e.isActive; await e.save();
    res.json({ success: true, message: e.isActive ? "Experience is bookable again" : "Experience paused" });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// GET /api/experiences/bookings/host
export const hostExperienceBookings = async (req, res) => {
  try {
    const mine = await Experience.find({ owner: req.user._id }).select("_id");
    const list = await ExperienceBooking.find({ experience: { $in: mine.map((e) => e._id) } }).populate("experience", "title").populate("user", "username").sort({ date: 1, time: 1 });
    res.json({ success: true, bookings: list });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// ---------- guests ----------
// POST /api/experiences/book { experienceId, date, time, guests, phone? }
export const bookExperience = async (req, res) => {
  try {
    const { experienceId, date, time } = req.body || {};
    const guests = Math.floor(Number(req.body?.guests));
    const e = await Experience.findById(experienceId);
    if (!e || !e.isActive) return res.status(404).json({ success: false, message: "Experience not found" });
    if (!DATE_RE.test(String(date)) || date < todayYmd()) return res.status(400).json({ success: false, message: "Pick a date from today onwards" });
    if (!e.times.includes(time)) return res.status(400).json({ success: false, message: "Pick one of the listed start times" });
    if (!(guests >= 1)) return res.status(400).json({ success: false, message: "Add at least one guest" });
    if (new Date(`${date}T${time}:00`) <= new Date()) return res.status(400).json({ success: false, message: "That time has already passed. Pick a later slot." });
    const left = e.maxGuests - (await spotsTaken(e._id, date, time));
    if (guests > left) return res.status(409).json({ success: false, message: left > 0 ? `Only ${left} spot${left === 1 ? "" : "s"} left at ${time}` : `${time} is full on this date` });
    const eb = await ExperienceBooking.create({
      user: req.user._id, experience: e._id, hotel: e.hotel, date, time, guests, totalPrice: e.pricePerPerson * guests,
      phone: cleanPhone(req.body?.phone), holdExpiresAt: new Date(Date.now() + holdMinutes() * 60000),
    });
    // Two guests can book the last spots at the same moment; if that pushed the slot over, release this one.
    if ((await spotsTaken(e._id, date, time)) > e.maxGuests) { await eb.deleteOne(); return res.status(409).json({ success: false, message: `${time} just filled up. Pick another slot.` }); }
    res.json({ success: true, message: `Spots held for ${holdMinutes()} minutes. Pay from My Bookings to confirm.`, booking: eb });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// GET /api/experiences/bookings/user
export const userExperienceBookings = async (req, res) => {
  try {
    const list = await ExperienceBooking.find({ user: req.user._id }).populate({ path: "experience", populate: { path: "hotel", select: "name city" } }).sort({ date: -1 });
    res.json({ success: true, bookings: list });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// POST /api/experiences/bookings/:id/cancel   Full refund up to 48 hours before the start time, none after.
export const cancelExperienceBooking = async (req, res) => {
  try {
    const eb = await ExperienceBooking.findById(req.params.id);
    if (!eb || String(eb.user) !== String(req.user._id)) return res.status(404).json({ success: false, message: "Booking not found" });
    if (eb.status === "cancelled") return res.status(400).json({ success: false, message: "This booking is already cancelled" });
    if (startsAt(eb) <= new Date()) return res.status(400).json({ success: false, message: "This experience has already started" });
    const refundAmount = eb.isPaid && startsAt(eb) - Date.now() >= FULL_REFUND_HOURS * 3600e3 ? eb.totalPrice : 0;
    Object.assign(eb, { status: "cancelled", cancelledAt: new Date(), holdExpiresAt: null });
    if (refundAmount > 0) {
      const refundId = `EXREF_${eb._id}_${Date.now()}`.slice(0, 40);
      eb.refund = { refundId, amount: refundAmount, status: "requested", at: new Date() };
      try {
        const r = await createCashfreeRefund(eb.paidOrderId, refundAmount, refundId, "Guest cancelled experience");
        eb.refund.cfRefundId = r?.cf_refund_id ? String(r.cf_refund_id) : undefined;
        eb.refund.status = String(r?.refund_status || "pending").toLowerCase();
        eb.paymentStatus = "refunded";
      } catch (error) { eb.refund.status = "failed"; eb.refund.error = error.message; }
    }
    await eb.save();
    res.json({ success: true, refundAmount, message: !eb.isPaid ? "Booking cancelled." : refundAmount ? `Cancelled. ₹${refundAmount} will be refunded in 5–7 working days.` : "Cancelled. Experiences cancelled within 48 hours of the start aren't refunded." });
  } catch (error) { res.status(500).json({ success: false, message: error.message }); }
};

// ---------- payments (called from paymentController) ----------
export const findExperienceBookingByOrder = (orderId) => ExperienceBooking.findOne({ $or: [{ paymentOrders: orderId }, { paymentId: orderId }] });

// POST /api/payments/create-order { experienceBookingId, phone? }
export const createExperienceOrder = async (req, res, { frontendUrl, backendUrl, clerkPhone }) => {
  const eb = await ExperienceBooking.findById(req.body.experienceBookingId).populate("experience");
  if (!eb || String(eb.user) !== String(req.user._id)) return res.status(404).json({ success: false, message: "Booking not found" });
  if (eb.isPaid) return res.status(400).json({ success: false, message: "Booking is already paid" });
  if (eb.status === "cancelled") return res.status(400).json({ success: false, message: "This booking was cancelled. Please book again." });
  if (startsAt(eb) <= new Date()) return res.status(400).json({ success: false, message: "This experience has already started" });
  if (!eb.holdExpiresAt || eb.holdExpiresAt <= new Date()) {
    // Hold ran out: take the spots again if they're still free.
    const left = eb.experience.maxGuests - (await spotsTaken(eb.experience._id, eb.date, eb.time, eb._id));
    if (eb.guests > left) { eb.paymentStatus = "expired"; await eb.save(); return res.status(409).json({ success: false, code: "SPOTS_TAKEN", message: "Those spots were booked by someone else. Please pick another slot." }); }
    eb.holdExpiresAt = new Date(Date.now() + holdMinutes() * 60000);
  }
  const phone = cleanPhone(req.body.phone) || eb.phone || (await clerkPhone());
  if (!phone) return res.status(400).json({ success: false, code: "PHONE_REQUIRED", message: "Please enter a valid 10-digit mobile number to pay" });
  eb.phone = phone;
  const orderId = `EXP_${eb._id}_${Date.now()}`;
  const order = await cashfreeApiCall("/orders", "POST", {
    order_id: orderId, order_amount: eb.totalPrice, order_currency: "INR",
    order_note: `${eb.experience.title} · ${eb.date} ${eb.time}`.substring(0, 200),
    order_expiry_time: new Date(Math.max(eb.holdExpiresAt.getTime(), Date.now() + 16 * 60000)).toISOString(),
    customer_details: { customer_id: String(req.user._id).replace(/[^A-Za-z0-9_-]/g, "_").substring(0, 50), customer_name: (req.user.username || "Guest").substring(0, 50), customer_email: req.user.email || "guest@example.com", customer_phone: phone },
    order_meta: { return_url: `${frontendUrl}/payment/callback?experienceBookingId=${eb._id}&order_id={order_id}`, notify_url: `${backendUrl}/api/payments/webhook` },
    order_tags: { kind: "experience", experience_booking_id: String(eb._id) },
  });
  if (!order?.payment_session_id) return res.status(502).json({ success: false, message: "Cashfree did not return a payment session ID" });
  eb.paymentOrders.push(orderId); eb.paymentId = orderId; eb.paymentStatus = "pending";
  await eb.save();
  return res.json({ success: true, paymentSessionId: order.payment_session_id, orderId, orderAmount: eb.totalPrice, holdExpiresAt: eb.holdExpiresAt });
};

// Record a successful experience payment. Safe to call twice for the same order.
export const settleExperiencePayment = async (eb, { orderId, amount, cfPaymentId }) => {
  if (eb.paidOrderId === orderId) return { outcome: "already_recorded" };
  const refundExtra = async (reason) => {
    if (eb.extraRefunds.some((r) => r.orderId === orderId)) return;
    const refundId = `AUTO_${orderId}`.slice(0, 40), entry = { orderId, refundId, amount: Number(amount) || eb.totalPrice, status: "requested", reason, at: new Date() };
    try { const r = await createCashfreeRefund(orderId, entry.amount, refundId, `AtStay auto refund: ${reason}`); entry.cfRefundId = r?.cf_refund_id ? String(r.cf_refund_id) : undefined; entry.status = String(r?.refund_status || "pending").toLowerCase(); }
    catch (error) { entry.status = "failed"; entry.error = error.message; }
    eb.extraRefunds.push(entry); await eb.save();
  };
  if (Number.isFinite(Number(amount)) && Math.abs(Number(amount) - eb.totalPrice) > 0.01) { await refundExtra("amount did not match booking"); return { outcome: "refunded", reason: "amount_mismatch" }; }
  const updated = await ExperienceBooking.findOneAndUpdate({ _id: eb._id, isPaid: false, status: { $ne: "cancelled" } },
    { $set: { isPaid: true, status: "confirmed", paymentStatus: "success", paidOrderId: orderId, paymentId: orderId, paidAt: new Date(), cfPaymentId: cfPaymentId ? String(cfPaymentId) : null, commissionPct: commissionPct(), holdExpiresAt: null } }, { new: true });
  if (!updated) { const fresh = await ExperienceBooking.findById(eb._id); eb.set(fresh.toObject()); await refundExtra(fresh.isPaid ? "booking was already paid" : "booking was cancelled before payment"); return { outcome: "refunded", reason: fresh.isPaid ? "duplicate" : "cancelled" }; }
  eb.set(updated.toObject());
  return { outcome: "confirmed" };
};
