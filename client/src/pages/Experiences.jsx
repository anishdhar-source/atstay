import React, { useEffect, useMemo, useState } from "react";
import Title from "../components/Title";
import ExperienceCard from "../components/ExperienceCard";
import { useAppContext } from "../context/AppContext";

const CATEGORIES = ["All", "Adventure", "Culture", "Food", "Nature", "Wellness"];

// Experiences around AtStay homestays, sold as add-ons to a stay or on their own.
const Experiences = () => {
  const { axios } = useAppContext();
  const [list, setList] = useState(null);
  const [category, setCategory] = useState("All");
  const [city, setCity] = useState("All");
  useEffect(() => {
    axios.get("/api/experiences").then(({ data }) => setList(data.success ? data.experiences || [] : [])).catch(() => setList([]));
  }, [axios]);
  const cities = useMemo(() => ["All", ...new Set((list || []).map((e) => e.hotel?.city).filter(Boolean))], [list]);
  const shown = (list || []).filter((e) => (category === "All" || e.category === category) && (city === "All" || e.hotel?.city === city));
  const chip = (on) => `px-4 py-1.5 rounded-full text-sm border transition-all ${on ? "bg-black text-white border-black" : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"}`;
  return (
    <div className="pt-28 md:pt-35 pb-24 px-4 md:px-16 lg:px-24 xl:px-32">
      <Title align="left" title="Experiences" subTitle="Rafting, desert safaris, heritage walks and home-cooked meals near our homestays. Run by your host or trusted local partners, and paid through AtStay." />
      <div className="flex flex-wrap gap-2 mt-8" role="group" aria-label="Type of experience">
        {CATEGORIES.map((c) => <button key={c} type="button" className={chip(category === c)} aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}
      </div>
      {cities.length > 2 && (
        <div className="flex flex-wrap gap-2 mt-3" role="group" aria-label="Destination">
          {cities.map((c) => <button key={c} type="button" className={chip(city === c)} aria-pressed={city === c} onClick={() => setCity(c)}>{c === "All" ? "All places" : c}</button>)}
        </div>
      )}
      {list === null ? <p className="text-gray-500 mt-16">Loading experiences…</p>
        : shown.length ? <div className="flex flex-wrap items-stretch gap-6 mt-10">{shown.map((e) => <ExperienceCard key={e._id} exp={e} />)}</div>
        : <p className="text-gray-500 mt-16">No experiences match yet. Try another type or place.</p>}
    </div>
  );
};

export default Experiences;
