import React, { useEffect, useState, useCallback } from "react";
import Title from "../components/Title";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/AppContext";
import toast from "react-hot-toast";
import { load } from "@cashfreepayments/cashfree-js";
import { DEMO_MODE } from "../demo/demoApi";

const MyBookings = () => {
  const { axios, getToken, user, navigate } = useAppContext();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(null);

  // Cashfree SDK. VITE_CASHFREE_MODE must match the server's CASHFREE_ENVIRONMENT
  // ("sandbox" for test keys, "production" for live keys).
  const [cashfree, setCashfree] = useState(null);
  const [payConfig, setPayConfig] = useState(null);
  const [cancelling, setCancelling] = useState(null);

  useEffect(() => {
    const mode = import.meta.env.VITE_CASHFREE_MODE === "production" ? "production" : "sandbox";
    load({ mode })
      .then(setCashfree)
      .catch((error) => console.error("Failed to initialize Cashfree SDK:", error));
    axios
      .get("/api/payments/config")
      .then(({ data }) => setPayConfig(data))
      .catch(() => setPayConfig({ enabled: false }));
  }, [axios]);

  const fetchUserBookings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await axios.get("/api/bookings/user", {
        headers: { Authorization: `Bearer ${await getToken()}` },
      });

      // Now, access the `data` property from the resolved `response` object
      const { data } = response;

      if (data.success) {
        setBookings(data.bookings || []);
      } else {
        toast.error(data.message || "Failed to load bookings");
      }
    } catch (error) {
      const errorMessage =
        error?.response?.data?.message ||
        error.message ||
        "Failed to load bookings";
      toast.error(errorMessage);
    } finally {
      setLoading(false);
    }
  }, [axios, getToken]);

  useEffect(() => {
    if (user) {
      fetchUserBookings();
    }
  }, [user, fetchUserBookings]);

  // Experiences booked around stays (rafting, safaris, walks...).
  const [expBookings, setExpBookings] = useState([]);
  const fetchExperienceBookings = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/experiences/bookings/user", { headers: { Authorization: `Bearer ${await getToken()}` } });
      if (data.success) setExpBookings(data.bookings || []);
    } catch { /* experiences are optional on this page */ }
  }, [axios, getToken]);
  useEffect(() => { if (user) fetchExperienceBookings(); }, [user, fetchExperienceBookings]);
  const cancelExperience = async (b) => {
    const starts = new Date(`${b.date}T${b.time}:00`), full = starts - Date.now() >= 48 * 3600e3;
    if (!window.confirm(b.isPaid ? (full ? "Cancel this experience? You'll get a full refund." : "Cancel this experience? It starts within 48 hours, so there's no refund.") : "Cancel this unpaid experience?")) return;
    setCancelling(b._id);
    try {
      const { data } = await axios.post(`/api/experiences/bookings/${b._id}/cancel`, {}, { headers: { Authorization: `Bearer ${await getToken()}` } });
      if (data.success) toast.success(data.message); else toast.error(data.message);
      fetchExperienceBookings();
    } catch (error) { toast.error(error?.response?.data?.message || error.message); }
    finally { setCancelling(null); }
  };

  const errorOf = (error, fallback) => error?.response?.data?.message || error.message || fallback;

  // Pay Now: create a Cashfree order and open checkout in this tab.
  const handlePayNow = async (bookingId, phone, kind = "room") => {
    if (!cashfree && !DEMO_MODE) {
      toast.error("Payment gateway is loading. Please try again in a moment.");
      return;
    }
    setProcessingPayment(bookingId);
    try {
      const { data } = await axios.post(
        "/api/payments/create-order",
        { ...(kind === "experience" ? { experienceBookingId: bookingId } : { bookingId }), ...(phone ? { phone } : {}) },
        { headers: { Authorization: `Bearer ${await getToken()}` } },
      );
      if (!data.success || !data.paymentSessionId) throw new Error(data.message || "Failed to create payment order");
      if (DEMO_MODE) {
        // Test site: skip Cashfree's page and go straight to the return step, as after a successful test payment.
        toast.success("Test payment approved. No money was charged.");
        navigate(`/payment/callback?${kind === "experience" ? "experienceBookingId" : "bookingId"}=${bookingId}&order_id=${encodeURIComponent(data.orderId)}`);
        return;
      }
      cashfree.checkout({ paymentSessionId: String(data.paymentSessionId).trim(), redirectTarget: "_self" });
    } catch (error) {
      const code = error?.response?.data?.code;
      setProcessingPayment(null);
      if (code === "PHONE_REQUIRED") {
        const entered = window.prompt("Cashfree needs your 10-digit mobile number to take the payment:");
        if (entered) return handlePayNow(bookingId, entered.trim(), kind);
        return;
      }
      toast.error(errorOf(error, "Failed to start payment"));
      if (code === "DATES_TAKEN" || code === "SPOTS_TAKEN") { fetchUserBookings(); fetchExperienceBookings(); }
    }
  };

  // Cancel: paid bookings are refunded by the cancellation policy.
  const handleCancel = async (booking) => {
    const msg = booking.isPaid
      ? "Cancel this booking? Your refund depends on how close check-in is (see the Refund Policy)."
      : "Cancel this unpaid booking?";
    if (!window.confirm(msg)) return;
    setCancelling(booking._id);
    try {
      const { data } = await axios.post(
        `/api/bookings/${booking._id}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${await getToken()}` } },
      );
      if (data.success) toast.success(data.message);
      else toast.error(data.message);
      fetchUserBookings();
    } catch (error) {
      toast.error(errorOf(error, "Failed to cancel booking"));
    } finally {
      setCancelling(null);
    }
  };

  const statusOf = (b) => {
    if (b.status === "cancelled") {
      if (b.refund?.amount) {
        const done = b.refund.status === "success";
        return { dot: "bg-gray-400", text: `Cancelled · ₹${b.refund.amount} refund ${done ? "done" : b.refund.status === "failed" ? "delayed - our team will process it" : "in progress"}` };
      }
      return { dot: "bg-gray-400", text: "Cancelled" };
    }
    if (b.isPaid) return { dot: "bg-green-500", text: "Paid · Confirmed", cls: "text-green-600" };
    const held = b.holdExpiresAt && new Date(b.holdExpiresAt) > new Date();
    if (held) {
      const t = new Date(b.holdExpiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return { dot: "bg-amber-500", text: `Unpaid · dates held until ${t}` };
    }
    return { dot: "bg-red-500", text: "Unpaid · hold expired, pay to re-check dates" };
  };

  const canCancel = (b) => b.status !== "cancelled" && new Date(b.checkInDate) >= new Date(new Date().setHours(0, 0, 0, 0));

  return (
    <div className="py-28 md:pb-35 md:pt-32 px-4 md:px-16 lg:px-24 xl:px-32">
      <Title
        title="My-Bookings"
        subTitle="Easily manage your past, current and upcoming hotel reservations in one place. Plan your trips seamlessly with just a few clicks"
        align="left"
      />

      <div className="max-w-6xl mt-8 w-full text-gray-800">
        {loading ? (
          <div className="py-20 text-center">
            <p className="text-gray-500 text-lg">Loading your bookings...</p>
          </div>
        ) : bookings.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-gray-500 text-lg">No bookings found.</p>
          </div>
        ) : (
          <>
            <div className="hidden md:grid grid-cols-3 w-full border-b border-gray-300 font-medium text-base py-3">
              <div className="text-left">Hotels</div>
              <div className="text-center">Date & Timings</div>
              <div className="text-right">Payment</div>
            </div>

            {bookings.map((booking) => (
              <div
                key={booking._id}
                className="grid grid-cols-1 md:grid-cols-3 w-full border-b border-gray-300 py-6 first:border-t gap-6"
              >
                {/* Hotel Details */}
                <div className="flex gap-4">
                  <img
                    src={booking.room.images[0]}
                    alt="hotel-img"
                    className="w-28 h-28 md:w-36 md:h-36 rounded shadow object-cover"
                  />
                  <div className="flex flex-col justify-between">
                    <p className="font-playfair text-lg md:text-xl">
                      {booking.hotel.name}{" "}
                      <span className="font-normal">
                        ({booking.room.roomType})
                      </span>
                    </p>
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <img
                        src={assets.locationIcon}
                        alt="location-icon"
                        className="w-3 h-3"
                      />
                      <span>{booking.hotel.address}</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <img
                        src={assets.guestsIcon}
                        alt="guests-icon"
                        className="w-3 h-3"
                      />
                      <span>Guests: {booking.guests}</span>
                    </div>
                    <p className="text-sm md:text-base font-medium">
                      Total: ₹{booking.totalPrice}
                    </p>
                  </div>
                </div>

                {/* Date & Timings */}
                <div className="flex flex-col justify-center items-center text-sm text-gray-700">
                  <p>
                    <span className="font-medium">Check-In:</span>{" "}
                    {new Date(booking.checkInDate).toDateString()}
                  </p>
                  <p className="mt-1">
                    <span className="font-medium">Check-Out:</span>{" "}
                    {new Date(booking.checkOutDate).toDateString()}
                  </p>
                </div>

                {/* Payment Status */}
                <div className="flex flex-col items-start justify-center pt-3 md:pl-10">
                  {(() => {
                    const st = statusOf(booking);
                    return (
                      <div className="flex items-center gap-2">
                        <div className={`h-3 w-3 rounded-full ${st.dot}`}></div>
                        <p className={`text-sm ${st.cls || ""}`}>{st.text}</p>
                      </div>
                    );
                  })()}
                  {booking.extraRefunds?.length > 0 && (
                    <p className="text-xs text-gray-500 mt-1">
                      Extra payment of ₹{booking.extraRefunds.reduce((a, r) => a + (r.amount || 0), 0)} is being refunded automatically.
                    </p>
                  )}
                  <div className="flex gap-2 mt-4">
                    {!booking.isPaid && booking.status !== "cancelled" && (
                      payConfig && payConfig.enabled === false ? (
                        <p className="text-xs text-gray-500">Online payment opens soon.</p>
                      ) : (
                        <button
                          onClick={() => handlePayNow(booking._id)}
                          disabled={processingPayment === booking._id}
                          className={`px-4 py-2 text-sm border border-gray-400 rounded-full hover:bg-gray-50 transition-all cursor-pointer ${processingPayment === booking._id ? "opacity-50 cursor-not-allowed" : ""}`}
                        >
                          {processingPayment === booking._id ? "Processing..." : "Pay Now"}
                        </button>
                      )
                    )}
                    {canCancel(booking) && (
                      <button
                        onClick={() => handleCancel(booking)}
                        disabled={cancelling === booking._id}
                        className="px-4 py-2 text-sm text-red-600 border border-red-200 rounded-full hover:bg-red-50 transition-all cursor-pointer disabled:opacity-50"
                      >
                        {cancelling === booking._id ? "Cancelling..." : "Cancel"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {expBookings.length > 0 && (
        <div className="max-w-6xl mt-16 w-full text-gray-800">
          <h2 className="font-playfair text-3xl">Experiences</h2>
          <p className="text-gray-500 mt-1">Activities you've booked around your stays. Full refund if you cancel 48 hours or more before the start.</p>
          <div className="mt-6 border-t border-gray-300">
            {expBookings.map((b) => {
              const e = b.experience || {}, starts = new Date(`${b.date}T${b.time}:00`), upcoming = starts > new Date();
              const held = !b.isPaid && b.holdExpiresAt && new Date(b.holdExpiresAt) > new Date();
              const st = b.status === "cancelled" ? { dot: "bg-gray-400", text: b.refund?.amount ? `Cancelled · ₹${b.refund.amount} refund ${b.refund.status === "success" ? "done" : "in progress"}` : "Cancelled" }
                : b.isPaid ? { dot: "bg-green-500", text: upcoming ? "Paid · Confirmed" : "Completed", cls: "text-green-600" }
                : held ? { dot: "bg-amber-500", text: `Unpaid · spots held until ${new Date(b.holdExpiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` }
                : { dot: "bg-red-500", text: "Unpaid · hold expired, pay to re-check spots" };
              return (
                <div key={b._id} className="grid grid-cols-1 md:grid-cols-3 gap-6 py-6 border-b border-gray-300">
                  <div className="flex gap-4">
                    {e.images?.[0] && <img src={e.images[0]} alt={e.title} className="w-28 h-24 md:w-36 md:h-28 rounded object-cover shadow" />}
                    <div className="flex flex-col gap-1"><p className="font-playfair text-lg md:text-xl">{e.title}</p><p className="text-xs text-gray-500">Near {e.hotel?.name}, {e.hotel?.city}</p><p className="text-sm">Guests: {b.guests} · Total: ₹{b.totalPrice}</p></div>
                  </div>
                  <div className="flex flex-col justify-center md:items-center text-sm text-gray-700">
                    <p><span className="font-medium">Date:</span> {starts.toDateString()}</p><p className="mt-1"><span className="font-medium">Starts:</span> {b.time}</p>
                  </div>
                  <div className="flex flex-col items-start justify-center md:pl-10">
                    <div className="flex items-center gap-2"><div className={`h-3 w-3 rounded-full ${st.dot}`}></div><p className={`text-sm ${st.cls || ""}`}>{st.text}</p></div>
                    <div className="flex gap-2 mt-4">
                      {!b.isPaid && b.status !== "cancelled" && upcoming && (
                        <button onClick={() => handlePayNow(b._id, undefined, "experience")} disabled={processingPayment === b._id} className="px-4 py-2 text-sm border border-gray-400 rounded-full hover:bg-gray-50 cursor-pointer disabled:opacity-50">
                          {processingPayment === b._id ? "Processing..." : "Pay Now"}
                        </button>
                      )}
                      {b.status !== "cancelled" && upcoming && (
                        <button onClick={() => cancelExperience(b)} disabled={cancelling === b._id} className="px-4 py-2 text-sm text-red-600 border border-red-200 rounded-full hover:bg-red-50 cursor-pointer disabled:opacity-50">
                          {cancelling === b._id ? "Cancelling..." : "Cancel"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default MyBookings;
