import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";

// Interim payments: until AtStay's Cashfree Payment Gateway API is approved, guests pay
// through AtStay's Cashfree Payment Form. Set VITE_PAYMENT_FORM_URL to switch this on.
// The guest copies a booking summary into the form, so the AtStay team can match every
// payment in the Cashfree dashboard to a homestay, dates and guests.
export const PAYMENT_FORM_URL = (import.meta.env.VITE_PAYMENT_FORM_URL || "").trim();

const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const fmt = (ymd) => new Date(`${ymd}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

// Short code the team can search for in Cashfree, e.g. AT-BHIM-2412-7K3F.
export const bookingRef = (name, ymd) => {
  const word = String(name || "AT").replace(/[^A-Za-z ]/g, "").split(" ").find((w) => w.length > 2) || "STAY";
  const [, m, d] = String(ymd || "").split("-");
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `AT-${word.slice(0, 4).toUpperCase()}-${d || "00"}${m || "00"}-${rand}`;
};

export const nightsBetween = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);

// summary: { ref, title, lines: [string], total }
const PayByForm = ({ summary, onClose }) => {
  const [copied, setCopied] = useState(false);
  const text = [summary.ref, summary.title, ...summary.lines, `Total ${inr(summary.total)}`].join(" | ");

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); } finally { t.remove(); }
    }
    setCopied(true);
    toast.success("Booking details copied");
  };

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="pbf-title" className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onClose}>
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-6 max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <h2 id="pbf-title" className="text-2xl font-playfair text-gray-900">Book &amp; pay</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-700 text-2xl leading-none">×</button>
        </div>

        <div className="mt-4 rounded-xl bg-gray-50 border border-gray-200 p-4">
          <p className="font-medium text-gray-900">{summary.title}</p>
          {summary.lines.map((l) => <p key={l} className="text-sm text-gray-600 mt-1">{l}</p>)}
          <div className="flex items-end justify-between mt-3 pt-3 border-t border-gray-200">
            <span className="text-sm text-gray-500">Booking reference<br /><b className="text-gray-900 font-mono text-base">{summary.ref}</b></span>
            <span className="text-right text-sm text-gray-500">Amount to pay<br /><b className="text-gray-900 text-2xl">{inr(summary.total)}</b></span>
          </div>
        </div>

        <ol className="mt-5 space-y-3 text-sm text-gray-700">
          <li className="flex gap-3"><b className="shrink-0 w-6 h-6 rounded-full bg-gray-900 text-white grid place-items-center text-xs">1</b><span>Copy your booking details.</span></li>
          <li className="flex gap-3"><b className="shrink-0 w-6 h-6 rounded-full bg-gray-900 text-white grid place-items-center text-xs">2</b><span>Open AtStay's secure Cashfree page. Pay <b>{inr(summary.total)}</b> and paste your booking details in the form, with your name, phone and email.</span></li>
          <li className="flex gap-3"><b className="shrink-0 w-6 h-6 rounded-full bg-gray-900 text-white grid place-items-center text-xs">3</b><span>We confirm your stay with the host and send the confirmation to your phone and email. If the host can't take you on these dates, you get a full refund.</span></li>
        </ol>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button type="button" onClick={copy} className="flex-1 rounded-md border border-gray-900 py-3 font-medium text-gray-900 hover:bg-gray-50">{copied ? "Copied ✓" : "1 · Copy details"}</button>
          <a href={PAYMENT_FORM_URL} target="_blank" rel="noopener noreferrer" onClick={() => { if (!copied) copy(); }}
            className="flex-1 rounded-md bg-primary hover:bg-primary-dull text-white py-3 font-medium text-center">2 · Pay {inr(summary.total)} on Cashfree</a>
        </div>
        <p className="text-xs text-gray-400 mt-4">Payments are processed by Cashfree Payments. You pay AtStay, never the host directly. UPI, cards and net banking accepted.</p>
      </div>
    </div>
  );
};

export default PayByForm;
