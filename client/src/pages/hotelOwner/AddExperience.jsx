import React, { useState } from "react";
import toast from "react-hot-toast";
import Title from "../../components/Title";
import { useAppContext } from "../../context/AppContext";

const CATEGORIES = ["Adventure", "Culture", "Food", "Nature", "Wellness"];
const blank = { title: "", category: "Adventure", description: "", durationHours: 2, pricePerPerson: "", maxGuests: 8, times: "09:00, 16:00", includes: "", meetingPoint: "", providedBy: "Your host" };

// Hosts list experiences near their homestay; AtStay sells them and keeps its commission.
const AddExperience = () => {
  const { axios, getToken, navigate } = useAppContext();
  const [f, setF] = useState(blank);
  const [image, setImage] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const field = "border border-gray-300 rounded px-3 py-2 w-full";

  const submit = async (e) => {
    e.preventDefault();
    const times = f.times.split(/[,\s]+/).map((t) => t.trim()).filter(Boolean);
    if (times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) { toast.error("Write start times like 08:00, 15:30"); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      ["title", "category", "description", "durationHours", "pricePerPerson", "maxGuests", "meetingPoint", "providedBy"].forEach((k) => fd.append(k, f[k]));
      fd.append("times", JSON.stringify(times));
      fd.append("includes", JSON.stringify(f.includes.split("\n").map((x) => x.trim()).filter(Boolean)));
      if (image) fd.append("images", image);
      const { data } = await axios.post("/api/experiences", fd, { headers: { Authorization: `Bearer ${await getToken()}` } });
      if (data.success) { toast.success(data.message); setF(blank); setImage(null); navigate("/owner/experiences"); }
      else toast.error(data.message);
    } catch (error) { toast.error(error?.response?.data?.message || error.message); }
    finally { setSaving(false); }
  };

  return (
    <form onSubmit={submit} className="max-w-2xl pb-16">
      <Title align="left" font="outfit" title="Add an Experience" subTitle="Something guests can do near your homestay: a trek, a cooking class, a safari. Guests book and pay through AtStay. You're paid after the experience, minus AtStay's 15% commission." />
      <div className="grid gap-4 mt-8">
        <label className="grid gap-1 text-gray-800" htmlFor="x-title">Name<input id="x-title" className={field} value={f.title} onChange={set("title")} placeholder="e.g. Sunrise trek to Kunjapuri" required /></label>
        <div className="grid sm:grid-cols-2 gap-4">
          <label className="grid gap-1 text-gray-800" htmlFor="x-cat">Type<select id="x-cat" className={field} value={f.category} onChange={set("category")}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="grid gap-1 text-gray-800" htmlFor="x-by">Run by<input id="x-by" className={field} value={f.providedBy} onChange={set("providedBy")} placeholder="Your host, or a partner's name" /></label>
          <label className="grid gap-1 text-gray-800" htmlFor="x-price">Price per person (₹)<input id="x-price" type="number" min="1" className={field} value={f.pricePerPerson} onChange={set("pricePerPerson")} required /></label>
          <label className="grid gap-1 text-gray-800" htmlFor="x-dur">Duration (hours)<input id="x-dur" type="number" min="0.5" step="0.5" className={field} value={f.durationHours} onChange={set("durationHours")} required /></label>
          <label className="grid gap-1 text-gray-800" htmlFor="x-max">Max guests per group<input id="x-max" type="number" min="1" max="100" className={field} value={f.maxGuests} onChange={set("maxGuests")} required /></label>
          <label className="grid gap-1 text-gray-800" htmlFor="x-times">Daily start times<input id="x-times" className={field} value={f.times} onChange={set("times")} placeholder="08:00, 15:30" /></label>
        </div>
        <label className="grid gap-1 text-gray-800" htmlFor="x-desc">Description<textarea id="x-desc" rows={4} className={field} value={f.description} onChange={set("description")} placeholder="What guests do, who it suits and what to bring." /></label>
        <label className="grid gap-1 text-gray-800" htmlFor="x-inc">What's included (one per line)<textarea id="x-inc" rows={3} className={field} value={f.includes} onChange={set("includes")} placeholder={"Local guide\nChai and snacks"} /></label>
        <label className="grid gap-1 text-gray-800" htmlFor="x-meet">Meeting point<input id="x-meet" className={field} value={f.meetingPoint} onChange={set("meetingPoint")} placeholder="e.g. Homestay gate" /></label>
        <label className="grid gap-1 text-gray-800" htmlFor="x-img">Photo<input id="x-img" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files?.[0] || null)} /></label>
        <button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white rounded py-3 px-8 justify-self-start disabled:opacity-60">{saving ? "Saving…" : "Add experience"}</button>
      </div>
    </form>
  );
};

export default AddExperience;
