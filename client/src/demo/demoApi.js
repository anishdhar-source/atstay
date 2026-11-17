// Demo mode for the test site: answers the app's /api/* calls in the browser, following the
// same rules as the real server (30-minute payment holds, no double booking, refunds by policy).
// Enabled only when VITE_DEMO_MODE=true. Data lives in each visitor's browser. No real payments.
import Bhimkothi_1 from "../assets/Bhimkothi/Bhimkothi_1.jpg";
import Bhimkothi_2 from "../assets/Bhimkothi/Bhimkothi_2.jpg";
import Bhimkothi_3 from "../assets/Bhimkothi/Bhimkothi_3.jpg";
import Bhimkothi_4 from "../assets/Bhimkothi/Bhimkothi_4.jpg";
import Mowgli_1 from "../assets/Mowgli/Mowgli_1.jpg";
import Mowgli_2 from "../assets/Mowgli/Mowgli_2.jpg";
import Mowgli_3 from "../assets/Mowgli/Mowgli_3.jpg";
import Mowgli_4 from "../assets/Mowgli/Mowgli_4.jpg";
import Shimla_1 from "../assets/Shimla_Hills/Shimla_Hills_1.jpg";
import Shimla_2 from "../assets/Shimla_Hills/Shimla Hills_2.jpg";
import Shimla_3 from "../assets/Shimla_Hills/Shimla_Hills_3.jpg";
import Shimla_4 from "../assets/Shimla_Hills/Shimla_Hills_4.jpg";

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

export const DEMO_PEOPLE = {
  guest: { id: "demo_guest", username: "Priya Sharma", email: "priya@demo.atstay" },
  host: { id: "demo_host", username: "Rajesh Negi", email: "rajesh@demo.atstay" },
};
export const PERSONA_KEY = "atstay_demo_user";
const DB_KEY = "atstay_demo_db_v3"; // v3: homestay descriptions
const HOLD_MIN = 30, FULL_REFUND_DAYS = 7, LATE_REFUND_PCT = 50;

const read = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const me = () => DEMO_PEOPLE[read(PERSONA_KEY, null)] || null;
const day = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.toISOString(); };
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const nightsOf = (a, b) => Math.max(1, Math.round((startOfDay(b) - startOfDay(a)) / 86400000));
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function seed() {
  const hotels = [
    { _id: "h_bhimkothi", name: "Bhimkothi Boutique Homestay", address: "Sadar Bazar, Ram Kund, Jaisalmer, Rajasthan", city: "Jaisalmer", contact: "+91 90000 00001", owner: "demo_owner_2", about: "A restored sandstone haveli a short walk from Jaisalmer Fort, with hand-block bedspreads, jharokha windows and a rooftop where dinner is served under the desert sky." },
    { _id: "h_mowgli", name: "Mowgli Town", address: "Tapovan, Laxman Jhula Road, Rishikesh, Uttarakhand", city: "Rishikesh", contact: "+91 98100 00001", owner: "demo_host", about: "Pine-panelled rooms on a forested ridge above the Ganga, with a bonfire lawn and trails that start at the gate." },
    { _id: "h_shimla", name: "Shimla Hills Cottage", address: "Mashobra Road, Shimla, Himachal Pradesh", city: "Shimla", contact: "+91 90000 00003", owner: "demo_owner_3", about: "A terraced family house on the Mashobra road, with valley-facing balconies, a kitchen garden that supplies the table and heaters for winter nights." },
  ];
  const r = (_id, hotel, roomType, pricePerNight, amenities, images) => ({ _id, hotel, roomType, pricePerNight, amenities, images, isAvailable: true, createdAt: "2026-10-01T00:00:00.000Z" });
  const rooms = [
    r("demo_r1", "h_bhimkothi", "Double Bed", 2499, ["Free WiFi", "Free Breakfast", "Room Service"], [Bhimkothi_1, Bhimkothi_2, Bhimkothi_3, Bhimkothi_4]),
    r("demo_r2", "h_mowgli", "Family Suite", 3999, ["Free WiFi", "Mountain View", "Room Service"], [Mowgli_1, Mowgli_2, Mowgli_3, Mowgli_4]),
    r("demo_r3", "h_shimla", "Luxury Room", 4499, ["Free WiFi", "Free Breakfast", "Mountain View"], [Shimla_1, Shimla_2, Shimla_3, Shimla_4]),
    r("demo_r4", "h_bhimkothi", "Single Bed", 1499, ["Free WiFi", "Room Service"], [Bhimkothi_3, Bhimkothi_1, Bhimkothi_2, Bhimkothi_4]),
    r("demo_r5", "h_mowgli", "Double Bed", 2799, ["Free Breakfast", "Mountain View", "Pool Access"], [Mowgli_2, Mowgli_1, Mowgli_3, Mowgli_4]),
    r("demo_r6", "h_shimla", "Double Bed", 3199, ["Free WiFi", "Mountain View", "Room Service"], [Shimla_3, Shimla_1, Shimla_2, Shimla_4]),
  ];
  const b = (_id, user, username, room, inDays, n, guests, paid) => {
    const rm = rooms.find((x) => x._id === room);
    return { _id, user, username, room, hotel: rm.hotel, checkInDate: day(inDays), checkOutDate: day(inDays + n), guests, totalPrice: rm.pricePerNight * n,
      status: paid ? "confirmed" : "pending", isPaid: paid, paymentStatus: paid ? "success" : "pending", paymentMethod: "Online", holdExpiresAt: null, createdAt: day(-3) };
  };
  return {
    hotels, rooms, users: { demo_host: { role: "hotelOwner" }, demo_guest: { role: "user" } }, searches: {},
    bookings: [
      b("demo_b1", "demo_g2", "Arjun Mehta", "demo_r5", 5, 3, 2, true),
      b("demo_b2", "demo_g3", "Sara Khan", "demo_r2", 20, 2, 4, true),
      b("demo_b3", "demo_guest", "Priya Sharma", "demo_r3", 40, 3, 2, true),
    ],
  };
}
const db = () => read(DB_KEY, null) || (write(DB_KEY, seed()), read(DB_KEY, seed()));
const save = (d) => write(DB_KEY, d);
export const resetDemo = () => { try { localStorage.removeItem(DB_KEY); } catch { /* ignore */ } };

const ok = (data) => ({ success: true, ...data });
const fail = (message, code) => ({ success: false, message, ...(code ? { code } : {}) });
const withRefs = (d, b) => {
  const room = d.rooms.find((x) => x._id === b.room), hotel = d.hotels.find((x) => x._id === b.hotel);
  return { ...b, room: room ? { ...room, hotel } : null, hotel, user: { _id: b.user, username: b.username } };
};
const roomOut = (d, r) => ({ ...r, hotel: d.hotels.find((h) => h._id === r.hotel) });
const active = (b, now = Date.now()) => b.status !== "cancelled" && (b.isPaid || (b.holdExpiresAt && new Date(b.holdExpiresAt) > now));
const overlaps = (d, room, inD, outD, exceptId) => d.bookings.some((b) => b.room === room && b._id !== exceptId && active(b)
  && startOfDay(b.checkInDate) < startOfDay(outD) && startOfDay(b.checkOutDate) > startOfDay(inD));
const refundFor = (b) => {
  if (!b.isPaid) return 0;
  const days = Math.round((startOfDay(b.checkInDate) - startOfDay(new Date())) / 86400000);
  return days >= FULL_REFUND_DAYS ? b.totalPrice : Math.round((b.totalPrice * LATE_REFUND_PCT) / 100);
};
const fileToDataUrl = (f) => new Promise((res) => {
  // Shrink photos so they fit in browser storage.
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => { const s = Math.min(1, 1000 / img.width); const c = document.createElement("canvas"); c.width = img.width * s; c.height = img.height * s; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", 0.7)); };
    img.onerror = () => res(null); img.src = fr.result;
  };
  fr.onerror = () => res(null); fr.readAsDataURL(f);
});

async function handle(method, path, body) {
  const d = db(), u = me();
  let m;
  // ---- payments config (public) ----
  if (method === "get" && path === "/api/payments/config") return ok({ enabled: true, environment: "sandbox", holdMinutes: HOLD_MIN, demo: true });
  // ---- rooms ----
  if (method === "get" && path === "/api/rooms") return ok({ rooms: d.rooms.filter((r) => r.isAvailable).map((r) => roomOut(d, r)) });
  if (method === "get" && path === "/api/rooms/owner") {
    if (!u) return fail("Please sign in");
    const mine = new Set(d.hotels.filter((h) => h.owner === u.id).map((h) => h._id));
    return ok({ rooms: d.rooms.filter((r) => mine.has(r.hotel)).map((r) => roomOut(d, r)) });
  }
  if (method === "get" && (m = path.match(/^\/api\/rooms\/([^/]+)$/))) {
    const r = d.rooms.find((x) => x._id === m[1]);
    return r ? ok({ room: roomOut(d, r) }) : fail("Room not found");
  }
  if (method === "post" && path === "/api/rooms/toggle-availability") {
    const r = d.rooms.find((x) => x._id === body.roomId); if (!r) return fail("Room not found");
    r.isAvailable = !r.isAvailable; save(d); return ok({ message: "Room availability updated" });
  }
  if (method === "post" && path === "/api/rooms") {
    if (!u) return fail("Please sign in");
    const hotel = d.hotels.find((h) => h.owner === u.id); if (!hotel) return fail("Register your homestay first");
    const files = body instanceof FormData ? body.getAll("images").filter((f) => f && f.size) : [];
    const images = (await Promise.all(files.slice(0, 4).map(fileToDataUrl))).filter(Boolean);
    if (!images.length) return fail("Add at least one photo");
    const g = (k) => (body instanceof FormData ? body.get(k) : body[k]);
    let amenities = []; try { amenities = JSON.parse(g("amenities") || "[]"); } catch { /* ignore */ }
    d.rooms.push({ _id: uid("r_"), hotel: hotel._id, roomType: g("roomType") || "Double Bed", pricePerNight: Number(g("pricePerNight")) || 0, amenities, images, isAvailable: true, createdAt: new Date().toISOString() });
    if (!save(d)) return fail("Photos are too large for the demo. Try smaller images.");
    return ok({ message: "Room added. It's live on the test site." });
  }
  // ---- hotels / users ----
  if (method === "post" && path === "/api/hotels") {
    if (!u) return fail("Please sign in");
    if (d.hotels.some((h) => h.owner === u.id)) return fail("You have already registered a homestay");
    d.hotels.push({ _id: uid("h_"), name: body.name, address: body.address, contact: body.contact, city: body.city, owner: u.id });
    (d.users[u.id] ||= {}).role = "hotelOwner"; save(d);
    return ok({ message: "Homestay registered. Add your rooms from the dashboard." });
  }
  if (method === "get" && path === "/api/user") {
    if (!u) return fail("Please sign in");
    return ok({ user: { _id: u.id, username: u.username, email: u.email, role: d.users[u.id]?.role || "user", recentSearchedCities: d.searches[u.id] || [] } });
  }
  if (method === "post" && path === "/api/user/store-recent-search") {
    if (!u) return ok({ message: "Saved" });
    d.searches[u.id] = [body.recentSearchedCity, ...(d.searches[u.id] || []).filter((c) => c !== body.recentSearchedCity)].slice(0, 3); save(d);
    return ok({ message: "Saved" });
  }
  // ---- bookings ----
  if (method === "post" && path === "/api/bookings/check-availability")
    return ok({ isAvailable: !overlaps(d, body.room, body.checkInDate, body.checkOutDate) });
  if (method === "post" && path === "/api/bookings/book") {
    if (!u) return fail("Please sign in");
    const r = d.rooms.find((x) => x._id === body.room); if (!r) return fail("Room not found");
    if (overlaps(d, r._id, body.checkInDate, body.checkOutDate)) return fail("Room is not available for these dates");
    d.bookings.unshift({ _id: uid("b_"), user: u.id, username: u.username, room: r._id, hotel: r.hotel, checkInDate: body.checkInDate, checkOutDate: body.checkOutDate,
      guests: Number(body.guests) || 1, totalPrice: r.pricePerNight * nightsOf(body.checkInDate, body.checkOutDate), status: "pending", isPaid: false, paymentStatus: "pending",
      paymentMethod: "Online", holdExpiresAt: new Date(Date.now() + HOLD_MIN * 60000).toISOString(), paymentOrders: [], createdAt: new Date().toISOString() });
    save(d);
    return ok({ message: `Booking reserved. Pay within ${HOLD_MIN} minutes from My Bookings to confirm it.` });
  }
  if (method === "get" && path === "/api/bookings/user") {
    if (!u) return fail("Please sign in");
    return ok({ bookings: d.bookings.filter((b) => b.user === u.id).map((b) => withRefs(d, b)) });
  }
  if (method === "get" && path === "/api/bookings/hotel") {
    if (!u) return fail("Please sign in");
    const mine = new Set(d.hotels.filter((h) => h.owner === u.id).map((h) => h._id));
    const bookings = d.bookings.filter((b) => mine.has(b.hotel)).map((b) => withRefs(d, b));
    return ok({ dashboardData: { bookings, totalBookings: bookings.length, totalRevenue: bookings.reduce((s, b) => s + (b.isPaid && b.status !== "cancelled" ? b.totalPrice : 0), 0) } });
  }
  if (method === "post" && (m = path.match(/^\/api\/bookings\/([^/]+)\/cancel$/))) {
    const b = d.bookings.find((x) => x._id === m[1]);
    if (!b || !u || b.user !== u.id) return fail("Booking not found");
    if (b.status === "cancelled") return fail("This booking is already cancelled");
    if (startOfDay(b.checkInDate) < startOfDay(new Date())) return fail("Bookings can't be cancelled after check-in. Please contact AtStay support.");
    const refundAmount = refundFor(b);
    Object.assign(b, { status: "cancelled", cancelledAt: new Date().toISOString(), holdExpiresAt: null });
    if (b.isPaid && refundAmount > 0) { b.refund = { refundId: uid("REFUND_"), amount: refundAmount, status: "success", at: new Date().toISOString() }; b.paymentStatus = refundAmount >= b.totalPrice ? "refunded" : "partially_refunded"; }
    save(d);
    return ok({ message: b.isPaid ? (refundAmount ? `Booking cancelled. ₹${refundAmount} will be refunded to your original payment method in 5–7 working days.` : "Booking cancelled. This booking isn't eligible for a refund.") : "Booking cancelled.", refundAmount });
  }
  // ---- payments (simulated Cashfree test checkout) ----
  if (method === "post" && path === "/api/payments/create-order") {
    const b = d.bookings.find((x) => x._id === body.bookingId);
    if (!b || !u || b.user !== u.id) return fail("Booking not found");
    if (b.isPaid) return fail("Booking is already paid");
    if (b.status === "cancelled") return fail("This booking was cancelled. Please book again.");
    if (!b.holdExpiresAt || new Date(b.holdExpiresAt) <= Date.now()) {
      if (overlaps(d, b.room, b.checkInDate, b.checkOutDate, b._id)) { b.paymentStatus = "expired"; save(d); return fail("Sorry, these dates were booked by someone else while your booking was unpaid. Please choose other dates.", "DATES_TAKEN"); }
      b.holdExpiresAt = new Date(Date.now() + HOLD_MIN * 60000).toISOString();
    }
    const orderId = `ORDER_${b._id}_${Date.now()}`;
    (b.paymentOrders ||= []).push(orderId); b.paymentId = orderId; save(d);
    return ok({ paymentSessionId: "demo_session_" + orderId, orderId, orderAmount: b.totalPrice, holdExpiresAt: b.holdExpiresAt, demo: true });
  }
  if (method === "get" && (m = path.match(/^\/api\/payments\/verify\/([^/]+)$/))) {
    const b = d.bookings.find((x) => (x.paymentOrders || []).includes(m[1]));
    if (!b || !u || b.user !== u.id) return fail("Booking not found");
    if (!b.isPaid) Object.assign(b, { isPaid: true, status: "confirmed", paymentStatus: "success", paidOrderId: m[1], paidAt: new Date().toISOString(), cfPaymentId: uid("demo_pay_"), commissionPct: 15, holdExpiresAt: null });
    save(d);
    return ok({ orderStatus: "PAID", paymentStatus: b.paymentStatus, isPaid: b.paidOrderId === m[1], outcome: "confirmed", booking: withRefs(d, b) });
  }
  return fail(`Not available on the test site: ${method.toUpperCase()} ${path}`);
}

// Installs an axios adapter so every existing axios call is answered in the browser.
export function installDemoApi(axios) {
  if (!DEMO_MODE) return;
  axios.defaults.adapter = async (config) => {
    const method = (config.method || "get").toLowerCase();
    const path = (config.url || "").replace(/^https?:\/\/[^/]+/, "").split("?")[0];
    let body = config.data;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
    await new Promise((r) => setTimeout(r, 200));
    return { data: await handle(method, path, body || {}), status: 200, statusText: "OK", headers: {}, config, request: {} };
  };
}
