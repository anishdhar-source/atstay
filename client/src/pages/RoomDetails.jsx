import React, { useState } from 'react'
import { useParams } from 'react-router-dom'
import {assets, facilityIcons} from '../assets/assets'
import { useEffect } from 'react'
import { useAppContext } from './../context/AppContext'
import { roomCommonData } from '../assets/assets'
import NearbyExperiences from '../components/NearbyExperiences'
import PayByForm from '../components/PayByForm'
import { PAYMENT_FORM_URL, bookingRef, nightsBetween } from '../config/paymentForm'
import { clashFor, maxGuestsFor } from '../config/bookingRules'
import toast from 'react-hot-toast';
import { useAuth, useClerk } from '@clerk/clerk-react';
const RoomDetails = () => {
    const {id} = useParams();
    const { rooms, getToken, axios, navigate } = useAppContext();
    const { isSignedIn } = useAuth();
    const { openSignIn } = useClerk();
    const [room, setRoom] = useState(null);
    const [mainImage, setMainImage] = useState(null);
    const[checkInDate, setCheckInDate] = useState(null);
    const[checkOutDate, setCheckOutDate] = useState(null);
    const [guests, setGuests] = useState(1);
    const [isAvailable, setIsAvailable] = useState(false);
    const [pendingBooking, setPendingBooking] = useState(false);
    const [loading, setLoading] = useState(false);
    const [checkingAvailability, setCheckingAvailability] = useState(false);
    const [paySummary, setPaySummary] = useState(null);

    //Check if the Room is available 

    const checkAvailability = async ()=>
    {
      setCheckingAvailability(true);
      try {
        //Check is Check-In Date is greater than Check-Out Date
        if(checkInDate >= checkOutDate)
        {
          toast.error('Check-In Date should be less than Check-Out Date')
          return;
        }
        const {data} = await axios.post('/api/bookings/check-availability', 
          {room: id, checkInDate, checkOutDate})
          if(data.success)
          {
            if(data.isAvailable)
            {
              setIsAvailable(true)
              toast.success('Room is available')

            }
            else 
            {
              setIsAvailable(false)
              toast.error('Room is not available')
            }
          }
          else 
          {
            toast.error(data.message || 'Failed to check availability')
          }
      } catch (error) {
        const errorMessage = error?.response?.data?.message || error.message || 'Failed to check availability';
        toast.error(errorMessage)
        
      } finally {
        setCheckingAvailability(false);
      }
    }

    //OnSubmitHandler function to check availability & book the room 
    const OnSubmitHandler = async (e) => {
      try {
        e.preventDefault();
        // Interim: pay through AtStay's Cashfree Payment Form (no sign-in needed).
        if (PAYMENT_FORM_URL) {
          if (!checkInDate || !checkOutDate || checkInDate >= checkOutDate) {
            toast.error('Check-out must be after check-in');
            return;
          }
          const maxGuests = maxGuestsFor(room);
          if (Number(guests) < 1 || Number(guests) > maxGuests) {
            toast.error(`This room sleeps up to ${maxGuests} guests`);
            return;
          }
          const clash = clashFor(room._id, checkInDate, checkOutDate);
          if (clash) {
            const d = (x) => new Date(`${x}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
            toast.error(`Already booked from ${d(clash[0])} to ${d(clash[1])}. Please pick other dates.`);
            return;
          }
          const nights = nightsBetween(checkInDate, checkOutDate);
          const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
          setPaySummary({
            ref: bookingRef(room.hotel.name, checkInDate),
            title: `${room.hotel.name}, ${room.roomType}`,
            lines: [
              `${fmt(checkInDate)} to ${fmt(checkOutDate)} (${nights} night${nights > 1 ? 's' : ''})`,
              `${guests} guest${Number(guests) > 1 ? 's' : ''} · ₹${room.pricePerNight.toLocaleString('en-IN')} a night, taxes included`,
            ],
            total: room.pricePerNight * nights,
          });
          return;
        }
        setLoading(true);
        
        if(!isAvailable) {
          setLoading(false);
          return checkAvailability();
        }
        
        // Check if user is signed in
        if (!isSignedIn) {
          // User not logged in - set pending booking and open Clerk sign-in modal
          setPendingBooking(true);
          openSignIn();
          setLoading(false);
          return;
        }
        
        // User is authenticated - proceed with booking
        const {data} = await axios.post('/api/bookings/book', {
          room: id, 
          checkInDate, 
          checkOutDate, 
          guests, 
          paymentMethod: "Pay At Hotel"
        }, {headers: {Authorization: `Bearer ${await getToken()}`}})
        
        if(data.success) {
          toast.success(data.message || 'Booking created! Please complete payment from My Bookings.')
          navigate('/my-bookings')
          scrollTo(0,0)
        } else {
          toast.error(data.message || 'Failed to book room')
        }
        
      } catch (error) {
        const errorMessage = error?.response?.data?.message || error.message || 'Failed to book room';
        toast.error(errorMessage)
      } finally {
        setLoading(false);
      }
    }
           
    
    useEffect(()=>
        {
          // Re-run when the room id changes too, so moving between rooms shows the right one.
          const room = rooms.find(room => room._id === id)
          setRoom(room || null)
          setMainImage(room ? room.images[0] : null)
          setPaySummary(null)
        },[rooms, id])

    // Handle booking after successful sign-in
    useEffect(() => {
      const completeBookingAfterSignIn = async () => {
        if (isSignedIn && pendingBooking && isAvailable) {
          try {
            setPendingBooking(false); // Reset pending state
            
            const {data} = await axios.post('/api/bookings/book', {
              room: id, 
              checkInDate, 
              checkOutDate, 
              guests, 
              paymentMethod: "Pay At Hotel"
            }, {headers: {Authorization: `Bearer ${await getToken()}`}})
            
            if(data.success) {
              toast.success(data.message)
              navigate('/my-bookings')
              scrollTo(0,0)
            } else {
              toast.error(data.message || 'Failed to complete booking')
            }
          } catch (error) {
            const errorMessage = error?.response?.data?.message || error.message || 'Failed to complete booking';
            toast.error(errorMessage)
          }
        }
      };

      completeBookingAfterSignIn();
    }, [isSignedIn, pendingBooking, isAvailable, id, checkInDate, checkOutDate, guests, axios, getToken, navigate]);

   if (!room) {
     return (
       <div className='py-28 md:py-35 px-4 md:px-16 lg:px-24 xl:px-32 text-center'>
         <p className="text-gray-500 text-lg">Loading room details...</p>
       </div>
     );
   }

   return (
    <div className = 'py-28 md:py-35 px-4 md:px-16 lg:px-24 xl:px-32'>

      {/* Room Details */}
      <div className='flex flex-col md:flex-row items-start md:items-center gap-2'>
        <h1 className='text-3xl md:text-4xl font-playfair'> 
          {room.hotel.name} <span className='font-inter text-sm'>({room.roomType})</span></h1>
      </div>




      {/* Room Address */}
      <div className='flex items-center gap-1 text-gray-500 mt-2'>
        <img src={assets.locationIcon} alt="location-icon" />
        <span>{room.hotel.address}</span>
      </div>

      {/* Room Images */}

      <div className='flex flex-col lg:flex-row mt-6 gap-6'>
        <div className='lg:w-1/2 w-full'>
          <img src={mainImage} alt="Room Image"
          className='w-full rounded-xl shadow-lg object-cover' />
        </div>
        <div className='grid grid-cols-2 gap-4 lg:w-1/2 w-full'>
          {room?.images.length > 1 && room.images.map((image, index)=>(
            <img onClick = {()=> setMainImage(image)}
            key = {index} src = {image} alt = "Room Image"
            className = {`w-full rounded-xl shadow-md object-cover 
            cursor-pointer ${mainImage === image && 'outline-3 outline-orange-500'}`} />
          ))}
        </div>
      </div>

      {/* Room Highights */}
      <div className='flex flex-col md:flex-row md:justify-between mt-10'>
          <div className='flex flex-col'>
            <h1 className = 'text-3xl md:text-4xl font-playfair'>{room.roomType} in {room.hotel.city}</h1>
            <div className='flex flex-wrap items-center mt-3 mb-6 gap-4'>
              {room.amenities.map((item, index)=>(

                <div key = {index} className='flex items-center gap-2 px-3 py-2 rounde-lg bg-gray-100'>
                  <img src= {facilityIcons[item]} alt="item" className='w-5 h-5' />
                  <p className='text-xs'>{item}</p>
                </div>
              ))}
            </div>
          </div>
          {/* Room Price  */}
          <p className='text-2xl font-medium'>₹{room.pricePerNight}/night</p>
      </div>

      {/* CheckIn CheckOut Form */}
      <form onSubmit = {OnSubmitHandler} className='flex flex-col md:flex-row items-start md:items-center justify-between bg-white shadow-[0px_0px_20px_rgba(0,0,0,0.15)] p-6 rounded-xl 
      mx-auto mt-16 max-w-6xl'>
        <div className='flex flex-col flex-wrap md:flex-row items-start
        md:items-center gap-4 md:gap-10 text-gray-500'>
          

          <div className='flex flex-col'>
            <label htmlFor='checkInDate' className = 'font-medium'>Check In</label>
            <input onChange={(e)=>setCheckInDate(e.target.value)}
            min = {new Date().toISOString().split('T') [0]} 
            type= "date" id = "checkInDate" placeholder='Check-In' 
            className='w-full rounded border border-gray-300 px-3 py-2 mt-1.5 outline-none' required />
          </div>
          <div className='w-px h-15 bg-gray-300/70 max-md:hidden'></div>

           <div className='flex flex-col'>
            <label htmlFor='checkOutDate' className = 'font-medium'>Check Out</label>
            <input onChange={(e)=>setCheckOutDate(e.target.value)}
            min = {checkInDate} disabled={!checkInDate}
            type= "date" id = "checkOutDate" placeholder='Check-Out' 
            className='w-full rounded border border-gray-300 px-3 py-2 mt-1.5 outline-none' required />
          </div>

          <div className='w-px h-15 bg-gray-300/70 max-md:hidden'></div>

           <div className='flex flex-col'>
  <label htmlFor='guests' className='font-medium'>Guests{PAYMENT_FORM_URL ? ` (max ${maxGuestsFor(room)})` : ''}</label>
  <input onChange={(e)=>setGuests(e.target.value)} value={guests}
    type="number" 
    id="guests" 
    placeholder='1' 
    min="1"
    max={PAYMENT_FORM_URL ? maxGuestsFor(room) : undefined}
    className='max-w-20 rounded border border-gray-300 px-3 py-2 mt-1.5 outline-none' 
    required 
  />
</div>


        </div>
        <button 
          type = 'submit' 
          disabled={loading || checkingAvailability}
          className='bg-primary hover:bg-primary-dull
          active:scale-95 transition-all text-white rounded-md max-md:w-full 
          max-md:mt-6 md:px-25 py-3 md:py-4 text-base cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed'>
          {PAYMENT_FORM_URL ? "Book & Pay" : loading ? "Processing..." : checkingAvailability ? "Checking..." : isAvailable ? "Book Now" : "Check Availability"} 
          </button>

      </form>
      {paySummary && <PayByForm summary={paySummary} onClose={() => setPaySummary(null)} />}

       {/* Common Specifications */}
       <div className='mt-25 space-y-4'>
        {roomCommonData.map((spec, index)=>(
          <div key = {index} className='flex items-start gap-2'>
            <img src={spec.icon} alt= {`${spec.title}-icon`} className='w-6.5' />
            <div>
              <p className='text-base'>{spec.title}</p>
              <p className='text-gray-500'>{spec.description}</p>
            </div>
          </div>


        ))}
       </div>

       <div className='max-w-3xl border-y border-gray-300 my-15 py-10 text-gray-500'>
        {room.hotel.about && <p className='mb-4'>{room.hotel.about}</p>}
        <p>You're booking a {room.roomType.toLowerCase()} at {room.hotel.name}, {room.hotel.city}. The price shown is for the room per night, taxes included.</p>
       </div>

       <NearbyExperiences hotelId={room.hotel._id} city={room.hotel.city} />

       {/* Hosted By */}
       <div className='flex flex-col items-start gap-4'>
        <div className='flex gap-4'>
          {room.hotel.owner?.image
            ? <img src={room.hotel.owner.image} alt={`Host of ${room.hotel.name}`} className='h-14 w-14 md:h-18 md:w-18 rounded-full object-cover' />
            : <div aria-hidden="true" className='h-14 w-14 md:h-18 md:w-18 rounded-full bg-gray-100 text-gray-700 grid place-items-center text-lg font-medium'>{room.hotel.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div>}
          <div>
            <p className='text-lg md:text-xl'>Hosted by {room.hotel.name}</p>
            <p className='text-gray-500 mt-1'>{room.hotel.address}</p>
          </div>

        </div>
        <button onClick={()=> navigate('/contact')} className='px-6 py-2.5 mt-4 rounded text-white bg-primary hover:bg-primary-dull transition-all cursor-pointer'>Contact Now</button>

       </div>
      

    </div>
  )
}

export default RoomDetails