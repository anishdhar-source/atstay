import React from "react";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";
import { useAppContext } from "../context/AppContext";

// One experience near a homestay, sold through AtStay.
const ExperienceCard = ({ exp }) => {
  const { currency } = useAppContext();
  const hours = exp.durationHours >= 1 ? `${exp.durationHours} hr${exp.durationHours > 1 ? "s" : ""}` : `${exp.durationHours * 60} min`;
  return (
    <Link to={`/experiences/${exp._id}`} onClick={() => scrollTo(0, 0)}
      className="w-full max-w-[280px] rounded-xl overflow-hidden bg-white text-gray-500/90 shadow-[0px_4px_4px_rgba(0,0,0,0.05)] flex flex-col">
      <div className="relative h-[190px] bg-gray-100 flex-none">
        {exp.images?.[0] && <img src={exp.images[0]} alt={exp.title} className="w-full h-full object-cover" />}
        <span className="absolute top-3 left-3 px-3 py-1 text-xs bg-white text-gray-800 font-medium rounded-full">{exp.category}</span>
      </div>
      <div className="p-4 pt-4 flex flex-col flex-1">
        <p className="font-playfair text-xl font-medium text-gray-800 leading-snug line-clamp-2 min-h-[3.4rem]">{exp.title}</p>
        <div className="flex items-center gap-1 text-sm mt-1">
          <img src={assets.locationIcon} alt="" />
          <span className="line-clamp-1">{exp.hotel?.city} · near {exp.hotel?.name}</span>
        </div>
        <div className="flex items-center justify-between mt-auto pt-4">
          <p><span className="text-xl text-gray-800">{currency}{exp.pricePerPerson.toLocaleString("en-IN")}</span><span className="text-sm"> / person</span></p>
          <span className="text-sm">{hours}</span>
        </div>
      </div>
    </Link>
  );
};

export default ExperienceCard;
