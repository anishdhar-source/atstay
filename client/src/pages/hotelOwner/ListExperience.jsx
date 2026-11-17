import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import Title from "../../components/Title";
import { useAppContext } from "../../context/AppContext";

// The host's experiences, a switch to pause each one, and upcoming guest bookings.
const ListExperience = () => {
  const { axios, getToken, currency } = useAppContext();
  const [list, setList] = useState([]);
  const [bookings, setBookings] = useState([]);
  const load = useCallback(async () => {
    const h = { headers: { Authorization: `Bearer ${await getToken()}` } };
    try {
      const [a, b] = await Promise.all([axios.get("/api/experiences/owner", h), axios.get("/api/experiences/bookings/host", h)]);
      if (a.data.success) setList(a.data.experiences || []);
      if (b.data.success) setBookings(b.data.bookings || []);
    } catch (error) { toast.error(error?.response?.data?.message || error.message); }
  }, [axios, getToken]);
  useEffect(() => { load(); }, [load]);
  const toggle = async (id) => {
    const { data } = await axios.post("/api/experiences/toggle", { experienceId: id }, { headers: { Authorization: `Bearer ${await getToken()}` } });
    if (data.success) toast.success(data.message); else toast.error(data.message);
    load();
  };
  const paid = bookings.filter((b) => b.isPaid && b.status !== "cancelled");
  const earned = paid.reduce((n, b) => n + Math.round(b.totalPrice * (1 - (b.commissionPct ?? 15) / 100)), 0);

  return (
    <div className="pb-16">
      <Title align="left" font="outfit" title="Experiences" subTitle="What guests can book around your homestay, and who has booked." />
      <div className="flex flex-wrap gap-4 mt-6">
        <div className="bg-blue-50 rounded px-6 py-4"><p className="text-blue-600 text-lg">Paid bookings</p><p className="text-neutral-500">{paid.length}</p></div>
        <div className="bg-blue-50 rounded px-6 py-4"><p className="text-blue-600 text-lg">Your earnings</p><p className="text-neutral-500">{currency} {earned.toLocaleString("en-IN")} <span className="text-xs">after AtStay's commission</span></p></div>
      </div>
      <div className="w-full max-w-4xl text-left border border-gray-300 rounded-lg overflow-x-auto mt-6">
        <table className="w-full min-w-[560px]">
          <thead className="bg-gray-50"><tr><th className="py-3 px-4 text-gray-800 font-medium">Experience</th><th className="py-3 px-4 text-gray-800 font-medium">Price</th><th className="py-3 px-4 text-gray-800 font-medium">Times</th><th className="py-3 px-4 text-gray-800 font-medium text-center">Bookable</th></tr></thead>
          <tbody className="text-sm">
            {list.length === 0 && <tr><td colSpan={4} className="py-6 px-4 text-gray-500">No experiences yet. Use Add Experience to list your first one.</td></tr>}
            {list.map((e) => (
              <tr key={e._id} className="border-t border-gray-300">
                <td className="py-3 px-4 text-gray-700">{e.title}<span className="block text-xs text-gray-500">{e.category} · {e.durationHours} hr · up to {e.maxGuests}</span></td>
                <td className="py-3 px-4 text-gray-700">{currency} {e.pricePerPerson} / person</td>
                <td className="py-3 px-4 text-gray-700">{e.times.join(", ")}</td>
                <td className="py-3 px-4 text-center"><label className="inline-flex items-center cursor-pointer gap-2"><input type="checkbox" className="w-4 h-4 accent-blue-600" checked={e.isActive} onChange={() => toggle(e._id)} aria-label={`${e.title} bookable`} />{e.isActive ? "On" : "Paused"}</label></td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <h2 className="text-xl text-blue-950/70 font-medium mt-10">Guest bookings</h2>
      <div className="w-full max-w-4xl text-left border border-gray-300 rounded-lg overflow-x-auto mt-3">
        <table className="w-full min-w-[560px]">
          <thead className="bg-gray-50"><tr><th className="py-3 px-4 text-gray-800 font-medium">Guest</th><th className="py-3 px-4 text-gray-800 font-medium">Experience</th><th className="py-3 px-4 text-gray-800 font-medium">When</th><th className="py-3 px-4 text-gray-800 font-medium text-center">Status</th></tr></thead>
          <tbody className="text-sm">
            {bookings.length === 0 && <tr><td colSpan={4} className="py-6 px-4 text-gray-500">No bookings yet.</td></tr>}
            {bookings.map((b) => (
              <tr key={b._id} className="border-t border-gray-300">
                <td className="py-3 px-4 text-gray-700">{b.user?.username || "Guest"}<span className="block text-xs text-gray-500">{b.guests} guest{b.guests > 1 ? "s" : ""}</span></td>
                <td className="py-3 px-4 text-gray-700">{b.experience?.title}</td>
                <td className="py-3 px-4 text-gray-700">{new Date(`${b.date}T${b.time}:00`).toDateString()} · {b.time}</td>
                <td className="py-3 px-4 text-center"><span className={`py-1 px-3 text-xs rounded-full ${b.status === "cancelled" ? "bg-gray-100 text-gray-500" : b.isPaid ? "bg-green-200 text-green-600" : "bg-amber-200 text-yellow-700"}`}>{b.status === "cancelled" ? "Cancelled" : b.isPaid ? "Paid" : "Unpaid"}</span></td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ListExperience;
