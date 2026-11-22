import React, { useState } from 'react'
import Title from '../../components/Title'
import { assets } from '../../assets/assets'
import { useAppContext } from '../../context/AppContext'
import toast from 'react-hot-toast'

const AddRoom = () => {

  const {axios, getToken} = useAppContext(


  )
  const [images, setImages] = useState({
    1: null,
    2: null,
    3: null,
    4: null,
  })

  const [inputs, setInputs] = useState({
    roomType: '',
    pricePerNight: 0,
    amenities: {
      'Free WiFi': false,
      'Free Breakfast': false,
      'Room Service': false,
      'Mountain View': false,
      'Pool Access': false,
    },
  })

  // Sahi ✅
const [loading, setLoading] = useState(false);

  const onSubmitHandler = async(e)=>
  {
    e.preventDefault()
    //Check if all inputs are filled
    if(!inputs.roomType || !inputs.pricePerNight || !inputs.amenities ||
      !Object.values(images).some(image => image))
      {
        toast.error("Please fill in all the details")
        return;

  }
  setLoading(true);
  try {
    const formData = new FormData()
    formData.append('roomType', inputs.roomType)
    formData.append('pricePerNight', inputs.pricePerNight)
    //Converting Anenities to Array & keeping only enabled Amenities

    const amenities = Object.keys(inputs.amenities).filter(key =>inputs.
      amenities[key])
      formData.append('amenities', JSON.stringify(amenities))

      //Adding images to form data
      Object.keys(images).forEach((key)=>
      {
        images[key] && formData.append('images', images[key])
      })

      const { data } = await axios.post('/api/rooms', formData, {headers:
        {
          authorization: `Bearer ${await getToken()}`
        }
      })

      if(data.success)
      {
        toast.success(data.message)
        setInputs(
          {
            roomType: "",
            pricePerNight: 0,
            amenities: 
            {
              'Free WiFi': false,
              'Free Breakfast': false,
              'Room Service': false,
              'Mountain View': false,
              'Pool Access': false
            }

          }
        )
        setImages({1:null, 2:null, 3:null, 4:null})
      }
      else 
      {
        toast.error(data.message || 'Failed to add room')
      }

    
  } catch (error) {
    const errorMessage = error?.response?.data?.message || error.message || 'Failed to add room';
    toast.error(errorMessage)
    
  }
  finally
  {
    setLoading(false);
  }
  
}

  return (
    <div>
      <form onSubmit={onSubmitHandler}>
        <Title
          align="left"
          font="outfit"
          title="Add Room"
          subTitle="Fill in the details carefully and accurate room details, pricing, and amenities, to enhance the user booking experience."
        />

        {/* Upload Area For Images */}
        <p className="text-gray-800 mt-10">Images</p>
        <div className="grid grid-cols-2 sm:flex gap-4 my-2 flex-wrap">
          {Object.keys(images).map((key) => (
            <label htmlFor={`roomImage${key}`} key={key}>
              <img
                className="max-h-28 w-28 object-cover border rounded-md cursor-pointer opacity-80"
                src={
                  images[key]
                    ? URL.createObjectURL(images[key])
                    : assets.uploadArea
                }
                alt=""
              />
              <input
                type="file"
                accept="image/*"
                id={`roomImage${key}`}
                hidden
                onChange={(e) =>
                  setImages({ ...images, [key]: e.target.files[0] })
                }
              />
            </label>
          ))}
        </div>

        <div className='w-full flex max-sm:flex-col sm:gap-4 mt-4'>
          <div className='flex-1 max-w-48'>
            <p className='text-gray-800 mt-4'>Room Type</p>
            <select value={inputs.roomType} onChange={e=>setInputs({...inputs, roomType:e.target.value})} className='border opacity-70 border-gray-300 mt-1 rounded p-2 w-full'>
              <option value="">Select Room Type</option>
              <option value="Single Room">Single Room</option>
              <option value="Double Room">Double Room</option>
              <option value="Room for 3">Room for 3</option>
              <option value="Deluxe Room">Deluxe Room</option>
              <option value="Super Deluxe Room">Super Deluxe Room</option>
              <option value="Family Suite">Family Suite</option>
              <option value="Studio">Studio</option>
              <option value="Dome Tent">Dome Tent</option>
              <option value="Dorm Bed">Dorm Bed</option>
            </select>
          </div>

          <div>
            <p className='mt-4 text-gray-800'>
              Price <span className='text-xs'>/night</span>
            </p>
           <input
  type="number"
  placeholder="0"
  min="0"
  className="border border-gray-300 mt-1 rounded p-2 w-24 appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
  value={inputs.pricePerNight}
  onChange={(e) => {
    let value = e.target.value;
    if (value.length > 1 && value.startsWith('0')) {
      value = value.replace(/^0+/, '');
    }

    // Ensure number and min 0
    setInputs({
      ...inputs,
      pricePerNight: Math.max(0, Number(value)),
    });
    }}
  />

          </div>
          
            
        </div>

        <p className='text-gray-800 mt-4'>Amenities</p>

        <div className='flex flex-col flex-wrap mt-1 text-gray-400 max-w-sm'>
          {Object.keys(inputs.amenities).map((amenity, index)=>(
            <div key = {index}>
              <input type = 'checkbox' id={`amenities${index+1}`} checked={inputs.amenities[amenity]}
              onChange={() =>setInputs({...inputs, amenities: {...inputs.amenities, [amenity]: !inputs.amenities 
              [amenity]}})} />

              <label htmlFor={`amenities${index+1}`} > {amenity}</label>

            </div>
          ))}

        </div>
        <button className='bg-primary text-white px-8 py-2 rounded mt-8 cursor-pointer' disabled={loading}>
        {loading ? 'Adding...': "Add Room"}
        </button>
      </form>
    </div>
  )
}


export default AddRoom;


