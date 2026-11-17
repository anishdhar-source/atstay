import React, { useEffect, useState } from "react";
import { useAppContext } from "../context/AppContext";
import ExperienceCard from "./ExperienceCard";

// "Things to do nearby" on a room page: experiences run from or near this homestay.
const NearbyExperiences = ({ hotelId, city }) => {
  const { axios } = useAppContext();
  const [list, setList] = useState([]);
  useEffect(() => {
    if (!hotelId) return;
    axios.get("/api/experiences", { params: { hotel: hotelId } }).then(({ data }) => data.success && setList(data.experiences || [])).catch(() => {});
  }, [axios, hotelId]);
  if (!list.length) return null;
  return (
    <div className="mt-16">
      <h2 className="font-playfair text-3xl">Things to do near {city}</h2>
      <p className="text-gray-500 mt-1">Book these with your stay. Pay through AtStay, and cancel for free up to 48 hours before.</p>
      <div className="flex flex-wrap items-stretch gap-6 mt-8">{list.map((e) => <ExperienceCard key={e._id} exp={e} />)}</div>
    </div>
  );
};

export default NearbyExperiences;
