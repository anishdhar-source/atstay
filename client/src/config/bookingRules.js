// Booking rules for the interim "pay through the Cashfree form" period.
// The AtStay team edits this file when a host says dates are taken, then pushes to GitHub;
// the site updates in about 3 minutes. No guest details here: dates only.

// Nights already taken, per room. Each range is check-in to check-out, like a booking:
// ["2026-12-24", "2026-12-27"] blocks the nights of 24, 25 and 26 Dec (27 is free to check in).
// Room ids: r_bhimkothi, r_mowgli, r_ubex_std, r_ubex_dlx, r_ubex_dome, r_stonewood_dlx,
// r_stonewood_fam, r_shimla, r_himri, r_kappu, r_ramda, r_hive, r_kanak_2, r_kanak_3, r_pushpanjali
export const BLOCKED_NIGHTS = {
  // r_bhimkothi: [["2026-12-24", "2026-12-27"]],
};

// Days an experience can't run, per experience id (demo_x1 ... demo_x8), as "YYYY-MM-DD".
export const BLOCKED_EXPERIENCE_DAYS = {
  // demo_x1: ["2027-01-01"],
};

// Most guests per room. Rooms not listed use the room type: triple or "room for 3" = 3,
// family suite = 4, anything else = 2.
export const ROOM_MAX_GUESTS = {
  // r_hive: 4,
};

export const maxGuestsFor = (room) => {
  if (!room) return 2;
  if (ROOM_MAX_GUESTS[room._id]) return ROOM_MAX_GUESTS[room._id];
  const t = String(room.roomType || "").toLowerCase();
  if (t.includes("family")) return 4;
  if (t.includes("triple") || t.includes("for 3")) return 3;
  return 2;
};

// First blocked range that overlaps the stay, or null when the dates are free.
export const clashFor = (roomId, checkIn, checkOut) =>
  (BLOCKED_NIGHTS[roomId] || []).find(([from, to]) => checkIn < to && from < checkOut) || null;

export const experienceDayBlocked = (expId, ymd) => (BLOCKED_EXPERIENCE_DAYS[expId] || []).includes(ymd);
