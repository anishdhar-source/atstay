import RoomNight from "../models/RoomNight.js";

const DAY = 86400000;
const utcDay = (d) => { const x = new Date(d); return Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()); };

// Nights of a stay: check-in night up to, not including, the check-out day.
export const nightsOf = (checkIn, checkOut) => {
  const out = [];
  for (let t = utcDay(checkIn); t < utcDay(checkOut); t += DAY) out.push(new Date(t).toISOString().slice(0, 10));
  return out;
};

// Hold or sell every night of a stay for one booking. expiresAt null means sold (permanent).
// A night can be taken if it is free, already this booking's, or held by an expired hold.
// Returns false (and puts back anything it changed) if another booking holds any night.
export const claimNights = async ({ room, booking, checkIn, checkOut, expiresAt }) => {
  const bookingId = String(booking);
  const now = new Date();
  const changed = [];
  for (const night of nightsOf(checkIn, checkOut)) {
    try {
      const prev = await RoomNight.findOneAndUpdate(
        { room: String(room), night, $or: [{ booking: bookingId }, { expiresAt: { $ne: null, $lte: now } }] },
        { $set: { booking: bookingId, expiresAt } },
        { upsert: true, new: false }
      );
      changed.push({ night, prev });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      for (const c of changed) {
        if (c.prev) await RoomNight.updateOne({ room: String(room), night: c.night }, { $set: { booking: c.prev.booking, expiresAt: c.prev.expiresAt } });
        else await RoomNight.deleteOne({ room: String(room), night: c.night, booking: bookingId });
      }
      return false;
    }
  }
  return true;
};

export const releaseNights = (booking) => RoomNight.deleteMany({ booking: String(booking) });
