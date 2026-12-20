import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useClerk } from "@clerk/clerk-react";
import toast from "react-hot-toast";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/AppContext";
import PayByForm from "../components/PayByForm";
import { PAYMENT_FORM_URL, bookingRef } from "../config/paymentForm";
import { experienceDayBlocked } from "../config/bookingRules";

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// One experience: details, pick a date, time slot and group size, then pay from My Bookings.
const ExperienceDetails = () => {
  const { id } = useParams();
  const { axios, getToken, user, navigate, currency } = useAppContext();
  const { openSignIn } = useClerk();
  const [exp, setExp] = useState(null);
  const [missing, setMissing] = useState(false);
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState([]);
  const [time, setTime] = useState("");
  const [guests, setGuests] = useState(2);
  const [busy, setBusy] = useState(false);
  const [paySummary, setPaySummary] = useState(null);

  useEffect(() => {
    axios.get(`/api/experiences/${id}`).then(({ data }) => (data.success ? setExp(data.experience) : setMissing(true))).catch(() => setMissing(true));
  }, [axios, id]);

  useEffect(() => {
    if (!exp || !date) { setSlots([]); return; }
    axios.post("/api/experiences/availability", { experienceId: exp._id, date }).then(({ data }) => {
      const now = new Date();
      const list = (data.slots || []).map((s) => ({ ...s, past: new Date(`${date}T${s.time}:00`) <= now }));
      setSlots(list);
      setTime((t) => (list.find((s) => s.time === t && s.left > 0 && !s.past) ? t : list.find((s) => s.left > 0 && !s.past)?.time || ""));
    }).catch(() => setSlots([]));
  }, [axios, exp, date]);

  if (missing) return <div className="pt-36 pb-24 px-4 md:px-16 lg:px-24 xl:px-32 text-center text-gray-500">This experience isn't available. <Link to="/experiences" className="underline">See all experiences</Link></div>;
  if (!exp) return <div className="pt-36 pb-24 text-center text-gray-500">Loading…</div>;

  const slot = slots.find((s) => s.time === time);
  const total = exp.pricePerPerson * guests;
  // Interim (Cashfree form): no live spot counts, so only the group size and blocked days limit a booking.
  const dayBlocked = PAYMENT_FORM_URL && date && experienceDayBlocked(exp._id, date);
  const canBook = PAYMENT_FORM_URL ? date && slot && !slot.past && !dayBlocked && guests <= exp.maxGuests : date && slot && !slot.past && guests <= slot.left;
  const hours = exp.durationHours >= 1 ? `${exp.durationHours} hour${exp.durationHours > 1 ? "s" : ""}` : `${exp.durationHours * 60} minutes`;

  const book = async () => {
    if (PAYMENT_FORM_URL) {
      // Interim: pay through AtStay's Cashfree Payment Form (no sign-in needed).
      if (!canBook) { toast.error(!date ? "Pick a date first" : dayBlocked ? "Not running on this day. Please pick another date." : !slot ? "Pick a start time" : slot.past ? "That time has passed" : `Groups are up to ${exp.maxGuests}`); return; }
      const day = new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      setPaySummary({
        ref: bookingRef(exp.title, date),
        title: `${exp.title}, near ${exp.hotel?.name || ""}, ${exp.hotel?.city || ""}`,
        lines: [`${day} at ${time}`, `${guests} guest${guests > 1 ? "s" : ""} · ${currency}${exp.pricePerPerson.toLocaleString("en-IN")} per person`],
        total,
      });
      return;
    }
    if (!user) { openSignIn(); return; }
    if (!canBook) { toast.error(!date ? "Pick a date first" : !slot ? "Pick a start time" : `Only ${slot.left} spots left at ${time}`); return; }
    setBusy(true);
    try {
      const { data } = await axios.post("/api/experiences/book", { experienceId: exp._id, date, time, guests }, { headers: { Authorization: `Bearer ${await getToken()}` } });
      if (data.success) { toast.success(data.message); navigate("/my-bookings"); scrollTo(0, 0); }
      else toast.error(data.message);
    } catch (error) { toast.error(error?.response?.data?.message || error.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="pt-28 md:pt-35 pb-24 px-4 md:px-16 lg:px-24 xl:px-32">
      <p className="text-sm text-gray-500"><Link to="/experiences" className="underline">Experiences</Link> · {exp.hotel?.city}</p>
      <h1 className="font-playfair text-3xl md:text-4xl mt-2">{exp.title}</h1>
      <div className="flex items-center gap-1 text-gray-500 mt-2"><img src={assets.locationIcon} alt="" /><span>Near {exp.hotel?.name}, {exp.hotel?.city}</span></div>

      <div className="flex flex-col lg:flex-row gap-10 mt-8">
        <div className="lg:w-3/5">
          {exp.images?.[0] && <img src={exp.images[0]} alt={exp.title} className="w-full rounded-xl shadow-lg object-cover max-h-[460px]" />}
          {exp.photoCredit && <p className="text-xs text-gray-400 mt-2">Photo: <a href={exp.photoCredit.page} target="_blank" rel="noopener noreferrer" className="underline">{exp.photoCredit.author}, {exp.photoCredit.license}, Wikimedia Commons</a></p>}
          <div className="flex flex-wrap gap-3 mt-6">
            {[exp.category, hours, `Up to ${exp.maxGuests} per group`, `Run by ${exp.providedBy || "your host"}`].map((t) => <span key={t} className="px-3 py-2 rounded-lg bg-gray-100 text-sm">{t}</span>)}
          </div>
          {exp.description && <p className="text-gray-600 mt-6 max-w-2xl">{exp.description}</p>}
          {exp.includes?.length > 0 && (<div className="mt-6"><p className="font-medium text-gray-800">What's included</p><ul className="list-disc pl-5 text-gray-600 mt-2 space-y-1">{exp.includes.map((i) => <li key={i}>{i}</li>)}</ul></div>)}
          {exp.meetingPoint && <p className="text-gray-600 mt-6"><span className="font-medium text-gray-800">Meeting point:</span> {exp.meetingPoint}</p>}
          <p className="text-gray-600 mt-2"><span className="font-medium text-gray-800">Cancellation:</span> full refund up to 48 hours before the start time. No refund after that.</p>
        </div>

        <div className="lg:w-2/5">
          <div className="bg-white rounded-xl shadow-[0px_0px_20px_rgba(0,0,0,0.15)] p-6 flex flex-col gap-4 lg:sticky lg:top-28">
            <p className="text-2xl text-gray-800">{currency}{exp.pricePerPerson.toLocaleString("en-IN")} <span className="text-base text-gray-500">per person</span></p>
            <label className="flex flex-col gap-1 text-gray-800 font-medium" htmlFor="exp-date">Date
              <input id="exp-date" type="date" min={ymd(new Date())} value={date} onChange={(e) => setDate(e.target.value)} className="border border-gray-300 rounded px-3 py-2 font-normal" />
            </label>
            {date && (
              <div><p className="text-gray-800 font-medium mb-2">Start time</p>
                <div className="flex flex-wrap gap-2">{slots.map((s) => (
                  <button key={s.time} type="button" disabled={PAYMENT_FORM_URL ? s.past || dayBlocked : s.left === 0 || s.past} onClick={() => setTime(s.time)} aria-pressed={time === s.time}
                    className={`px-4 py-2 rounded-lg border text-sm ${time === s.time ? "bg-black text-white border-black" : "bg-white border-gray-300"} disabled:opacity-40 disabled:cursor-not-allowed`}>
                    {s.time}{PAYMENT_FORM_URL ? (s.past ? <span className="block text-xs opacity-80">passed</span> : null) : <span className="block text-xs opacity-80">{s.past ? "passed" : s.left === 0 ? "full" : `${s.left} left`}</span>}
                  </button>))}
                </div>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-gray-800 font-medium">Guests</span>
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Fewer guests" disabled={guests <= 1} onClick={() => setGuests((g) => g - 1)} className="w-9 h-9 rounded-full border border-gray-300 disabled:opacity-40">−</button>
                <span className="w-6 text-center" aria-live="polite">{guests}</span>
                <button type="button" aria-label="More guests" disabled={guests >= exp.maxGuests} onClick={() => setGuests((g) => g + 1)} className="w-9 h-9 rounded-full border border-gray-300 disabled:opacity-40">+</button>
              </div>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-3"><span>{currency}{exp.pricePerPerson.toLocaleString("en-IN")} × {guests}</span><b className="font-semibold">Total {currency}{total.toLocaleString("en-IN")}</b></div>
            <button type="button" onClick={book} disabled={busy} className="bg-blue-600 hover:bg-blue-700 text-white rounded-md py-3 font-medium disabled:opacity-60">{PAYMENT_FORM_URL ? "Book & pay" : busy ? "Holding your spots…" : user ? "Book now" : "Sign in to book"}</button>
            <p className="text-xs text-gray-500">{PAYMENT_FORM_URL ? "Pay securely on Cashfree. We confirm your slot with the provider. You pay AtStay, never the provider directly." : "Your spots are held for 30 minutes while you pay from My Bookings. You pay AtStay, never the provider directly."}</p>
          </div>
        </div>
      </div>
      {paySummary && <PayByForm summary={paySummary} onClose={() => setPaySummary(null)} />}
    </div>
  );
};

export default ExperienceDetails;
