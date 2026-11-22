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
// Partner photos from the AtStay partner folders (property photos only).
import Stonewood_1 from "../assets/partners/stonewood_1.jpg";
import Stonewood_2 from "../assets/partners/stonewood_2.jpg";
import Kamal_1 from "../assets/partners/kamal_1.jpg";
import Kamal_2 from "../assets/partners/kamal_2.jpg";
import Himri_1 from "../assets/partners/himri_1.jpg";
import Hive_1 from "../assets/partners/hive_1.jpg";
import Hive_2 from "../assets/partners/hive_2.jpg";
import Ramda_2 from "../assets/partners/ramda_2.jpg";
import Pushpanjali_1 from "../assets/partners/pushpanjali_1.jpg";
import Pushpanjali_2 from "../assets/partners/pushpanjali_2.jpg";
import Kanak_1 from "../assets/partners/kanak_1.jpg";
import Kanak_2 from "../assets/partners/kanak_2.jpg";
import Kappu_1 from "../assets/partners/kappu_1.jpg";
import Ubex_Dome from "../assets/partners/ubex_dome.jpg";
import Ubex_Dlx from "../assets/partners/ubex_dlx.jpg";
import Ubex_Std from "../assets/partners/ubex_std.jpg";
import ExRafting from "../assets/experiences/rafting.jpg";
import ExAarti from "../assets/experiences/aarti.jpg";
import ExFort from "../assets/experiences/fort.jpg";
import ExTrain from "../assets/experiences/toytrain.jpg";
import ExCamel from "../assets/experiences/camel.jpg";
import ExThali from "../assets/experiences/thali.jpg";
import ExWaterfall from "../assets/experiences/waterfall.jpg";
import ExYoga from "../assets/experiences/yoga.jpg";

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";

export const DEMO_PEOPLE = {
  guest: { id: "demo_guest", username: "Priya Sharma", email: "priya@demo.atstay" },
  host: { id: "demo_host", username: "Test Host", email: "host@demo.atstay" },
};
export const PERSONA_KEY = "atstay_demo_user";
const DB_KEY = "atstay_demo_db_v5"; // v5: real partner homestays
const HOLD_MIN = 30, FULL_REFUND_DAYS = 7, LATE_REFUND_PCT = 50;

const read = (k, f) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch { return f; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const me = () => DEMO_PEOPLE[read(PERSONA_KEY, null)] || null;
const day = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d.toISOString(); };
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const nightsOf = (a, b) => Math.max(1, Math.round((startOfDay(b) - startOfDay(a)) / 86400000));
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function seed() {
  // Real AtStay partners. Rates are the tax-inclusive "Our prices" column of the partner sheet.
  // Only public details here: no owner names, phone numbers or documents.
  const H = (_id, name, address, city, owner, about) => ({ _id, name, address, city, contact: "Book through AtStay", owner, about });
  const hotels = [
    H("h_bhimkothi", "Bhimkothi Boutique Homestay", "Patwa Haveli Road, Jaisalmer, Rajasthan", "Jaisalmer", "demo_owner_2", "A boutique homestay on Patwa Haveli Road in the old city, a short walk from Jaisalmer Fort and the Patwon ki Haveli."),
    H("h_mowgli", "Mowgli Town", "Jeolikote, near Nainital, Uttarakhand", "Nainital", "demo_host", "A homestay in Jeolikote, the hill village on the road up to Nainital. Every stay includes welcome tea, an evening bonfire and a guided trek. Rooms sleep up to 3."),
    H("h_ubex", "UbEx Home Rishikesh", "Tapovan, Rishikesh, Uttarakhand", "Rishikesh", "demo_owner_ubex", "A traveller-friendly stay in Tapovan with private rooms and a rooftop where you can sleep in a dome tent and watch films on the big screen. The team also runs rafting, yoga and day trips."),
    H("h_stonewood", "Stonewood Homestay", "Khalini, Shimla, Himachal Pradesh", "Shimla", "demo_owner_4", "Wood-ceilinged rooms in Khalini, Shimla, and a glass-walled lounge at the top of the house that looks out over the hills at sunset."),
    H("h_shimla", "Shimla Hills Homestay", "Badhai, Shimla, Himachal Pradesh", "Shimla", "demo_owner_3", "A family homestay in Badhai village outside Shimla, with balconies over terraced fields and the forested valley."),
    H("h_himri", "Himri Mountains Homestay", "Shimla, Himachal Pradesh", "Shimla", "demo_owner_5", "A quiet family home in the hills around Shimla. Breakfast and dinner are included in the rate."),
    H("h_kappu", "Kappu Home Stay", "Sainj, Himachal Pradesh", "Sainj", "demo_owner_6", "A wood-panelled village home in the Sainj valley, with rugs and low seating in the local style. The best-value stay on AtStay."),
    H("h_ramda", "Ramda Guest House", "Near Binsar, Almora, Uttarakhand", "Almora", "demo_owner_7", "A hilltop guest house on the road to Binsar, looking out over the Kumaon hills. December and January are ₹1,848 a night."),
    H("h_hive", "The Hive Pushkar", "Pushkar, Rajasthan", "Pushkar", "demo_owner_8", "A stone-walled house with a big garden at the foot of the Aravalli hills. The lawn can be set up for small celebrations."),
    H("h_kanak", "Kanak Homestay", "Varanasi, Uttar Pradesh", "Varanasi", "demo_owner_9", "A family-run homestay in Varanasi with simple, spacious rooms and a shared lounge with a table-tennis table."),
    H("h_pushpanjali", "Pushpanjali Homestay", "Varanasi, Uttar Pradesh", "Varanasi", "demo_owner_10", "A boutique homestay in Varanasi with its own dining room. An extra bed is ₹739 a night."),
  ];
  const r = (_id, hotel, roomType, pricePerNight, amenities, images) => ({ _id, hotel, roomType, pricePerNight, amenities, images, isAvailable: true, createdAt: "2026-10-01T00:00:00.000Z" });
  const MV = ["Mountain View"];
  const rooms = [
    r("r_bhimkothi", "h_bhimkothi", "Double Room", 2217, [], [Bhimkothi_1, Bhimkothi_2, Bhimkothi_3, Bhimkothi_4]),
    r("r_mowgli", "h_mowgli", "Room for 3", 2094, MV, [Mowgli_1, Mowgli_2, Mowgli_3, Mowgli_4]),
    r("r_ubex_std", "h_ubex", "Standard Room", 2183, [], [Ubex_Std, Ubex_Dlx, Ubex_Dome]),
    r("r_ubex_dlx", "h_ubex", "Deluxe Room", 2351, [], [Ubex_Dlx, Ubex_Std, Ubex_Dome]),
    r("r_ubex_dome", "h_ubex", "Rooftop Dome Tent", 1119, [], [Ubex_Dome, Ubex_Std]),
    r("r_stonewood_dlx", "h_stonewood", "Deluxe Room", 3080, MV, [Stonewood_2, Stonewood_1]),
    r("r_stonewood_fam", "h_stonewood", "Family Suite", 4681, MV, [Stonewood_1, Stonewood_2]),
    r("r_shimla", "h_shimla", "Double Room", 3696, MV, [Shimla_1, Kamal_1, Kamal_2, Shimla_3, Shimla_2, Shimla_4].slice(0, 4)),
    r("r_himri", "h_himri", "Double Room", 3080, ["Free Breakfast", "Mountain View"], [Himri_1]),
    r("r_kappu", "h_kappu", "Double Room", 985, MV, [Kappu_1]),
    r("r_ramda", "h_ramda", "Double Room", 1478, MV, [Ramda_2]),
    r("r_hive", "h_hive", "Double Room", 8288, [], [Hive_1, Hive_2]),
    r("r_kanak_2", "h_kanak", "Deluxe Room", 1355, [], [Kanak_1, Kanak_2]),
    r("r_kanak_3", "h_kanak", "Triple Room", 1540, [], [Kanak_1, Kanak_2]),
    r("r_pushpanjali", "h_pushpanjali", "Deluxe Room", 2800, [], [Pushpanjali_2, Pushpanjali_1]),
  ];
  const b = (_id, user, username, room, inDays, n, guests, paid) => {
    const rm = rooms.find((x) => x._id === room);
    return { _id, user, username, room, hotel: rm.hotel, checkInDate: day(inDays), checkOutDate: day(inDays + n), guests, totalPrice: rm.pricePerNight * n,
      status: paid ? "confirmed" : "pending", isPaid: paid, paymentStatus: paid ? "success" : "pending", paymentMethod: "Online", holdExpiresAt: null, createdAt: day(-3) };
  };
  const credit = (author, license, page) => ({ author, license, page });
  const ex = (_id, hotel, owner, title, category, durationHours, pricePerPerson, maxGuests, times, includes, meetingPoint, providedBy, image, photoCredit, description) =>
    ({ _id, hotel, owner, title, category, durationHours, pricePerPerson, maxGuests, times, includes, meetingPoint, providedBy, images: [image], photoCredit, description, isActive: true, createdAt: "2026-10-05T00:00:00.000Z" });
  const experiences = [
    ex("demo_x1", "h_ubex", "demo_owner_ubex", "White-water rafting from Shivpuri", "Adventure", 3, 1200, 10, ["08:00", "13:00"], ["Certified river guide", "Life jacket and helmet", "Jeep from UbEx Home and back"], "UbEx Home reception, Tapovan", "UbEx Home team", ExRafting, credit("EzhilanG", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Rafting_in_rishikesh.jpg"), "16 km of grade II–III rapids on the Ganga, from Shivpuri back towards Rishikesh. No experience needed; you must be 14 or older and able to swim a little. Runs September to June."),
    ex("demo_x2", "h_ubex", "demo_owner_ubex", "Evening Ganga aarti walk", "Culture", 2.5, 500, 12, ["17:00"], ["Walk with someone from the UbEx team", "Masala chai on the way back"], "UbEx Home reception, Tapovan", "UbEx Home team", ExAarti, credit("NITINRAJ0202", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:GANGA_AARTI,_Rishikesh,INDIA,2024.jpg"), "Walk down from Tapovan to the riverside for the evening aarti, with time to light a diya, then chai on the way back."),
    ex("demo_x7", "h_ubex", "demo_owner_ubex", "Breakfast by the waterfall", "Food", 3, 400, 12, ["08:00"], ["Walk to the falls with the UbEx team", "Breakfast at the waterfall"], "UbEx Home reception, Tapovan", "UbEx Home team", ExWaterfall, credit("Wittystef", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Neer_Garh_Waterfall.jpg"), "A short trip from Tapovan to a forest waterfall, with breakfast by the water. Runs for groups of 4 or more."),
    ex("demo_x8", "h_ubex", "demo_owner_ubex", "Morning yoga drop-in", "Wellness", 1, 299, 15, ["05:00"], ["One yoga class", "Mat provided"], "UbEx Home, Tapovan", "UbEx Home team", ExYoga, credit("Yogasadhanaguru", "CC BY 4.0", "https://commons.wikimedia.org/wiki/File:Kundalini_Yoga_Teacher_Training_in_Rishikesh.jpg"), "An early-morning yoga class in Tapovan, the yoga quarter of Rishikesh. All levels welcome; come on an empty stomach."),
    ex("demo_x3", "h_bhimkothi", "demo_owner_2", "Sunset camel safari at Sam dunes", "Adventure", 4, 1800, 8, ["15:30"], ["Jeep to Sam and back", "Camel ride into the dunes", "Chai at sunset"], "Bhimkothi reception", "Partner desert camp", ExCamel, credit("Dinesh Valke", "CC BY-SA 2.0", "https://commons.wikimedia.org/wiki/File:Camels_at_Sam_sand_dunes,_Jaisalmer_(44753465845).jpg"), "A 40 km drive west to the Sam dunes, a camel ride out to watch the sunset, and back by 7:30 pm."),
    ex("demo_x4", "h_bhimkothi", "demo_owner_2", "Jaisalmer Fort heritage walk", "Culture", 2, 700, 10, ["08:00", "16:00"], ["Local guide", "Entry to the Jain temples"], "Fort main gate (Akhey Pol)", "Your host", ExFort, credit("Clément Bardot", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Jaisalmer_Fort,_India.jpg"), "Walk the lanes of a fort people still live in: the havelis, the Jain temples and the ramparts."),
    ex("demo_x5", "h_bhimkothi", "demo_owner_2", "Rajasthani thali dinner", "Food", 1.5, 650, 12, ["19:30"], ["Dal baati churma, ker sangri and more"], "Bhimkothi Boutique Homestay", "Your host", ExThali, credit("Manasi nafde", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Rajasthani_Thali_at_Rajdhani.jpg"), "A home-cooked Rajasthani thali. Vegetarian; tell your host about any allergies."),
    ex("demo_x6", "h_shimla", "demo_owner_3", "Kalka–Shimla toy train ride", "Culture", 5, 1100, 6, ["10:30"], ["Train tickets", "Taxi back to Shimla"], "Shimla railway station", "Your host", ExTrain, credit("Rajani Gairshail", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Train_at_Summer_Hill_railway_station_on_the_Kalka%E2%80%93Shimla_Railway,1.jpg"), "Ride the UNESCO-listed mountain railway from Shimla through tunnels and pine forest to Barog, then a taxi back."),
  ];
  const xb = (_id, user, username, experience, inDays, time, guests, paid) => {
    const e = experiences.find((x) => x._id === experience), d = new Date(); d.setDate(d.getDate() + inDays);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    return { _id, user, username, experience, hotel: e.hotel, date, time, guests, totalPrice: e.pricePerPerson * guests, status: paid ? "confirmed" : "pending", isPaid: paid, paymentStatus: paid ? "success" : "pending", holdExpiresAt: null, paymentOrders: [], createdAt: day(-2) };
  };
  return {
    experiences, experienceBookings: [xb("demo_xb1", "demo_g2", "Arjun Mehta", "demo_x1", 6, "08:00", 2, true)],
    hotels, rooms, users: { demo_host: { role: "hotelOwner" }, demo_guest: { role: "user" } }, searches: {},
    bookings: [
      b("demo_b1", "demo_g2", "Arjun Mehta", "r_mowgli", 5, 3, 2, true),
      b("demo_b2", "demo_g3", "Sara Khan", "r_mowgli", 20, 2, 3, true),
      b("demo_b3", "demo_guest", "Priya Sharma", "r_stonewood_dlx", 40, 3, 2, true),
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
  if (method === "post" && path === "/api/payments/create-order" && body.experienceBookingId) {
    const b = (d.experienceBookings || []).find((x) => x._id === body.experienceBookingId);
    if (!b || !u || b.user !== u.id) return fail("Booking not found");
    if (b.isPaid) return fail("Booking is already paid");
    if (b.status === "cancelled") return fail("This booking was cancelled. Please book again.");
    const orderId = `EXP_${b._id}_${Date.now()}`; (b.paymentOrders ||= []).push(orderId); b.paymentId = orderId;
    if (!b.holdExpiresAt || new Date(b.holdExpiresAt) <= Date.now()) b.holdExpiresAt = new Date(Date.now() + HOLD_MIN * 60000).toISOString();
    save(d);
    return ok({ paymentSessionId: "demo_session_" + orderId, orderId, orderAmount: b.totalPrice, demo: true });
  }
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
  if (method === "get" && (m = path.match(/^\/api\/payments\/verify\/([^/]+)$/)) && m[1].startsWith("EXP_")) {
    const b = (d.experienceBookings || []).find((x) => (x.paymentOrders || []).includes(m[1]));
    if (!b || !u || b.user !== u.id) return fail("Booking not found");
    if (!b.isPaid) Object.assign(b, { isPaid: true, status: "confirmed", paymentStatus: "success", paidOrderId: m[1], paidAt: new Date().toISOString(), commissionPct: 15, holdExpiresAt: null });
    save(d);
    return ok({ kind: "experience", orderStatus: "PAID", paymentStatus: b.paymentStatus, isPaid: b.paidOrderId === m[1], outcome: "confirmed" });
  }
  if (method === "get" && (m = path.match(/^\/api\/payments\/verify\/([^/]+)$/))) {
    const b = d.bookings.find((x) => (x.paymentOrders || []).includes(m[1]));
    if (!b || !u || b.user !== u.id) return fail("Booking not found");
    if (!b.isPaid) Object.assign(b, { isPaid: true, status: "confirmed", paymentStatus: "success", paidOrderId: m[1], paidAt: new Date().toISOString(), cfPaymentId: uid("demo_pay_"), commissionPct: 15, holdExpiresAt: null });
    save(d);
    return ok({ orderStatus: "PAID", paymentStatus: b.paymentStatus, isPaid: b.paidOrderId === m[1], outcome: "confirmed", booking: withRefs(d, b) });
  }
  // ---- experiences ----
  d.experiences ||= []; d.experienceBookings ||= [];
  const exOut = (e) => ({ ...e, hotel: d.hotels.find((h) => h._id === e.hotel) });
  const xActive = (b) => b.status !== "cancelled" && (b.isPaid || (b.holdExpiresAt && new Date(b.holdExpiresAt) > Date.now()));
  const taken = (id, date, time, except) => d.experienceBookings.filter((b) => b.experience === id && b.date === date && b.time === time && b._id !== except && xActive(b)).reduce((n, b) => n + b.guests, 0);
  const startsAt = (b) => new Date(`${b.date}T${b.time}:00`);
  const xbOut = (b) => { const e = d.experiences.find((x) => x._id === b.experience); return { ...b, experience: e ? exOut(e) : null, user: { _id: b.user, username: b.username } }; };
  if (method === "get" && path === "/api/experiences") return ok({ experiences: d.experiences.filter((e) => e.isActive && (!body.hotel || e.hotel === body.hotel)).map(exOut) });
  if (method === "get" && path === "/api/experiences/owner") { if (!u) return fail("Please sign in"); return ok({ experiences: d.experiences.filter((e) => e.owner === u.id).map(exOut) }); }
  if (method === "post" && path === "/api/experiences/availability") { const e = d.experiences.find((x) => x._id === body.experienceId); if (!e) return fail("Experience not found"); return ok({ slots: e.times.map((time) => ({ time, left: Math.max(0, e.maxGuests - taken(e._id, body.date, time)) })) }); }
  if (method === "post" && path === "/api/experiences/toggle") { const e = d.experiences.find((x) => x._id === body.experienceId && x.owner === u?.id); if (!e) return fail("Experience not found"); e.isActive = !e.isActive; save(d); return ok({ message: e.isActive ? "Experience is bookable again" : "Experience paused" }); }
  if (method === "get" && path === "/api/experiences/bookings/user") { if (!u) return fail("Please sign in"); return ok({ bookings: d.experienceBookings.filter((b) => b.user === u.id).map(xbOut) }); }
  if (method === "get" && path === "/api/experiences/bookings/host") { if (!u) return fail("Please sign in"); const mine = new Set(d.experiences.filter((e) => e.owner === u.id).map((e) => e._id)); return ok({ bookings: d.experienceBookings.filter((b) => mine.has(b.experience)).map(xbOut) }); }
  if (method === "post" && path === "/api/experiences") {
    if (!u) return fail("Please sign in");
    const hotel = d.hotels.find((h) => h.owner === u.id); if (!hotel) return fail("Register your homestay before adding experiences");
    const g = (k) => (body instanceof FormData ? body.get(k) : body[k]);
    const list = (k) => { try { const a = JSON.parse(g(k) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };
    const times = list("times").filter((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));
    const price = Number(g("pricePerPerson")), dur = Number(g("durationHours")), max = Number(g("maxGuests"));
    const err = !g("title") || String(g("title")).trim().length < 3 ? "Give the experience a name" : !(price > 0) ? "Price per person must be more than 0" : !(dur >= 0.5) ? "Duration must be at least half an hour" : !(max >= 1) ? "Group size must be at least 1" : !times.length ? "Add at least one start time, like 09:00" : "";
    if (err) return fail(err);
    const files = body instanceof FormData ? body.getAll("images").filter((f) => f && f.size) : [];
    const images = (await Promise.all(files.slice(0, 3).map(fileToDataUrl))).filter(Boolean);
    d.experiences.unshift({ _id: uid("x_"), hotel: hotel._id, owner: u.id, title: String(g("title")).trim(), category: g("category") || "Nature", durationHours: dur, pricePerPerson: price, maxGuests: max, times, includes: list("includes"), meetingPoint: g("meetingPoint") || "", providedBy: g("providedBy") || "Your host", description: g("description") || "", images, isActive: true, createdAt: new Date().toISOString() });
    if (!save(d)) return fail("Photos are too large for the demo. Try a smaller image.");
    return ok({ message: "Experience added. Guests can book it now." });
  }
  if (method === "post" && path === "/api/experiences/book") {
    if (!u) return fail("Please sign in");
    const e = d.experiences.find((x) => x._id === body.experienceId); if (!e || !e.isActive) return fail("Experience not found");
    const guestsN = Math.floor(Number(body.guests));
    if (!body.date || !e.times.includes(body.time) || !(guestsN >= 1)) return fail("Pick a date, a start time and the number of guests");
    if (new Date(`${body.date}T${body.time}:00`) <= new Date()) return fail("That time has already passed. Pick a later slot.");
    const left = e.maxGuests - taken(e._id, body.date, body.time);
    if (guestsN > left) return fail(left > 0 ? `Only ${left} spot${left === 1 ? "" : "s"} left at ${body.time}` : `${body.time} is full on this date`);
    d.experienceBookings.unshift({ _id: uid("xb_"), user: u.id, username: u.username, experience: e._id, hotel: e.hotel, date: body.date, time: body.time, guests: guestsN, totalPrice: e.pricePerPerson * guestsN, status: "pending", isPaid: false, paymentStatus: "pending", holdExpiresAt: new Date(Date.now() + HOLD_MIN * 60000).toISOString(), paymentOrders: [], createdAt: new Date().toISOString() });
    save(d);
    return ok({ message: `Spots held for ${HOLD_MIN} minutes. Pay from My Bookings to confirm.` });
  }
  if (method === "post" && (m = path.match(/^\/api\/experiences\/bookings\/([^/]+)\/cancel$/))) {
    const b = d.experienceBookings.find((x) => x._id === m[1]); if (!b || b.user !== u?.id) return fail("Booking not found");
    if (b.status === "cancelled") return fail("This booking is already cancelled");
    if (startsAt(b) <= new Date()) return fail("This experience has already started");
    const refundAmount = b.isPaid && startsAt(b) - Date.now() >= 48 * 3600e3 ? b.totalPrice : 0;
    Object.assign(b, { status: "cancelled", cancelledAt: new Date().toISOString(), holdExpiresAt: null });
    if (refundAmount) { b.refund = { amount: refundAmount, status: "success", at: new Date().toISOString() }; b.paymentStatus = "refunded"; }
    save(d);
    return ok({ refundAmount, message: !b.isPaid ? "Booking cancelled." : refundAmount ? `Cancelled. ₹${refundAmount} will be refunded in 5–7 working days.` : "Cancelled. Experiences cancelled within 48 hours of the start aren't refunded." });
  }
  if (method === "get" && (m = path.match(/^\/api\/experiences\/([^/]+)$/))) { const e = d.experiences.find((x) => x._id === m[1]); return e ? ok({ experience: exOut(e) }) : fail("Experience not found"); }
  return fail(`Not available on the test site: ${method.toUpperCase()} ${path}`);
}

// Installs an axios adapter so every existing axios call is answered in the browser.
export function installDemoApi(axios) {
  if (!DEMO_MODE) return;
  axios.defaults.adapter = async (config) => {
    const method = (config.method || "get").toLowerCase();
    const full = (config.url || "").replace(/^https?:\/\/[^/]+/, "");
    const path = full.split("?")[0];
    let body = config.data;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
    await new Promise((r) => setTimeout(r, 200));
    if (method === "get") body = { ...Object.fromEntries(new URLSearchParams(full.split("?")[1] || "")), ...(config.params || {}) };
    return { data: await handle(method, path, body || {}), status: 200, statusText: "OK", headers: {}, config, request: {} };
  };
}
