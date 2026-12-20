// Interim payments: until AtStay's Cashfree Payment Gateway API is approved, guests pay
// through AtStay's Cashfree Payment Form. Set VITE_PAYMENT_FORM_URL to switch this on.
// The guest copies a booking summary into the form, so the AtStay team can match every
// payment in the Cashfree dashboard to a homestay, dates and guests.
export const PAYMENT_FORM_URL = (import.meta.env.VITE_PAYMENT_FORM_URL || "").trim();


// Short code the team can search for in Cashfree, e.g. AT-BHIM-2412-7K3F.
export const bookingRef = (name, ymd) => {
  const word = String(name || "AT").replace(/[^A-Za-z ]/g, "").split(" ").find((w) => w.length > 2) || "STAY";
  const [, m, d] = String(ymd || "").split("-");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AT-${word.slice(0, 4).toUpperCase()}-${d || "00"}${m || "00"}-${rand}`;
};

export const nightsBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
