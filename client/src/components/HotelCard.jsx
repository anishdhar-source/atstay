import React from "react";
import { Link } from "react-router-dom";
import { assets } from "../assets/assets";

const HotelCard  = ({room, index}) =>
{
    return (
<Link   
  to={'/rooms/' + room._id}
  onClick={() => scrollTo(0, 0)}
  key={room._id}
  className='relative w-full max-w-[280px] rounded-xl mt-1 overflow-hidden bg-white text-gray-500/90 shadow-[0px_4px_4px_rgba(0,0,0,0.05)] flex flex-col'
>
  <img
    src={room.images[0]}
    alt={`${room.hotel.name} room image`}
    className="w-full h-[200px] object-cover flex-none"
  />

  {index % 2 === 0 && (
    <p className='px-3 py-1 absolute top-3 left-3 text-xs bg-white text-gray-800 font-medium rounded-full'>
      Best seller
    </p>
  )}

  <div className='p-4 pt-5 flex flex-col flex-1'>
    <div className='flex items-start justify-between gap-3'>
      <p className='font-playfair text-xl font-medium text-gray-800 leading-snug line-clamp-2 min-h-[3.4rem]'>
        {room.hotel.name}
      </p>
      <div className='flex items-center gap-1 flex-none mt-1' aria-label="Rating: 4.5 stars">
        <img src={assets.starIconFilled} alt="star" /> 
        <span>4.5</span>
      </div>
    </div>

    <div className='flex items-start gap-1 text-sm mt-1 min-h-[2.5rem]'>
      <img className='mt-[2px]' src={assets.locationIcon} alt="location-icon" />
      <span className='line-clamp-2'>{room.hotel.address}</span>
    </div>

    <div className='flex items-center justify-between mt-auto pt-4'>
      <p>
        <span className='text-xl text-gray-800'>₹{room.pricePerNight}/night</span>
      </p>
      <button
  className="px-4 py-2 text-sm font-medium border border-gray-300 rounded transition-all cursor-pointer bg-white hover:bg-blue-600 hover:text-white hover:border-blue-600"
>
  Book Now
</button>
    </div>
  </div>
</Link>

    )
}

export default HotelCard;