import { useState, useMemo } from 'react';
import { assets } from '../assets/assets';
import { useAppContext } from '../context/AppContext.jsx';
import { useSearchParams } from 'react-router-dom';

const CheckBox = ({ label, selected = true, onChange = () => {} }) => {
  return (
    <label className="flex gap-3 items-center cursor-pointer mt-2 text-sm">
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => onChange(e.target.checked, label)}
      />
      <span className="font-light select-none">{label}</span>
    </label>
  );
};

const RadioButton = ({ label, selected = true, onChange = () => {} }) => {
  return (
    <label className="flex gap-3 items-center cursor-pointer mt-2 text-sm">
      <input
        type="radio"
        name="sortOption"
        checked={selected}
        onChange={() => onChange(label)}
      />
      <span className="font-light select-none">{label}</span>
    </label>
  );
};

const AllRooms = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { facilityIcons, navigate, rooms, currency } = useAppContext();
  const [openFilters, setOpenFilters] = useState(false);
  const [loading, setLoading] = useState(false);

  // Selected filters
  const [selectedFilters, setSelectedFilters] = useState({
    roomType: [],
    priceRange: [],
  });
  const [selectedSort, setSelectedSort] = useState('');

  const roomTypes = [...new Set((rooms || []).map((r) => r.roomType).filter(Boolean))].sort();

  const priceRanges = ['0 to 2000', '2000 to 3000', '3000 to 4000', '4000 to 100000'];
  const fmt = (n) => `${currency}${Number(n).toLocaleString('en-IN')}`;
  const priceLabel = (range) => { const [min, max] = range.split(' to ').map(Number); return min === 0 ? `Under ${fmt(max)}` : max >= 100000 ? `${fmt(min)} and above` : `${fmt(min)} to ${fmt(max)}`; };

  const sortOptions = ['Price Low to High', 'Price High to Low', 'Newest First'];

  const handleFilterChange = (checked, value, type) => {
    setSelectedFilters((prev) => {
      const updated = { ...prev };
      if (checked) updated[type].push(value);
      else updated[type] = updated[type].filter((item) => item !== value);
      return updated;
    });
  };

  const handleSortChange = (sortOption) => setSelectedSort(sortOption);

  const matchesRoomType = (room) =>
    selectedFilters.roomType.length === 0 ||
    selectedFilters.roomType.includes(room.roomType);

  const matchesPriceRange = (room) =>
    selectedFilters.priceRange.length === 0 ||
    selectedFilters.priceRange.some((range) => {
      const [min, max] = range.split(' to ').map(Number);
      return room.pricePerNight >= min && room.pricePerNight <= max;
    });

  const sortRooms = (a, b) => {
    if (selectedSort === 'Price Low to High') return a.pricePerNight - b.pricePerNight;
    if (selectedSort === 'Price High to Low') return b.pricePerNight - a.pricePerNight;
    if (selectedSort === 'Newest First')
      return new Date(b.createdAt) - new Date(a.createdAt);
    return 0;
  };

  const filterDestination = (room) => {
    const destination = searchParams.get('destination');
    if (!destination) return true;
    return room.hotel?.city?.toLowerCase().includes(destination.toLowerCase()) ?? false;
  };

  const filteredRooms = useMemo(() => {
    return rooms
      .filter((room) => matchesRoomType(room) && matchesPriceRange(room) && filterDestination(room))
      .sort(sortRooms);
  }, [rooms, selectedFilters, selectedSort, searchParams]);

  // Helper: get first valid image url
  const getCover = (images) =>
    Array.isArray(images) ? images.find((u) => typeof u === 'string' && u.trim()) : undefined;

  const clearFilters = () => {
    setSelectedFilters({ roomType: [], priceRange: [] });
    setSelectedSort('');
    setSearchParams({});
  };

  return (
    <div className="flex flex-col-reverse lg:flex-row items-start justify-between pt-28 md:pt-35 px-4 md:px-16 lg:px-24 xl:px-32">
      <div>
        {/* Main Title */}
        <div className="flex flex-col items-start text-left">
          <h1 className="font-playfair text-4xl md:text-[40px]">Homestays</h1>
          <p className="text-sm md:text-base text-gray-500/90 mt-2 max-w-174">
            Homestays across India. Filter by room type and price, and sort to find your stay.
          </p>
        </div>

        {filteredRooms.length === 0 ? (
          <div className="py-20 text-center">
            <p className="text-gray-500 text-lg">No rooms found matching your criteria.</p>
            <button 
              onClick={clearFilters}
              className="mt-4 px-4 py-2 text-sm font-medium border border-gray-300 rounded bg-white hover:bg-gray-50 transition-all cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          filteredRooms.map((room) => {
            const cover = getCover(room.images);
            return (
              <div
                key={room._id}
                className="flex flex-col md:flex-row items-start py-10 gap-6 border-b border-gray-300 last:pb-30 last:border-0"
              >
              {/* Room Image */}
              {cover ? (
                <img
                  title="View Room Details"
                  onClick={() => {
                    navigate(`/rooms/${room._id}`);
                    scrollTo(0, 0);
                  }}
                  src={cover}
                  alt={`${room?.hotel?.name || 'Room'} image`}
                  className="max-h-65 md:w-1/2 rounded-xl shadow-lg object-cover cursor-pointer"
                />
              ) : null}

              <div className="md:w-1/2 flex flex-col gap-2">
                <p className="text-gray-500">{room?.hotel?.city}</p>
                <p
                  onClick={() => {
                    navigate(`/rooms/${room._id}`);
                    scrollTo(0, 0);
                  }}
                  className="text-gray-800 text-3xl font-playfair cursor-pointer"
                  title="View Room Details"
                >
                  {room?.hotel?.name}
                </p>


                <div className="flex items-center gap-1 text-gray-500 mt-2 text-sm">
                  <img src={assets.locationIcon} alt="location-icon" />
                  <span>{room?.hotel?.address}</span>
                </div>

                {/* Room Amenities */}
                <div className="flex flex-wrap items-center mt-3 mb-6 gap-4">
                  {Array.isArray(room.amenities) &&
                    room.amenities.map((item, index) => {
                      const iconSrc = facilityIcons?.[item];
                      return (
                        <div
                          key={index}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#F5F5FF]/70"
                        >
                          {iconSrc ? (
                            <img src={iconSrc} alt={item} className="w-5 h-5" />
                          ) : null}
                          <p className="text-xs">{item}</p>
                        </div>
                      );
                    })}
                </div>

                {/* Room Price per Night */}
                <p className="text-xl font-medium text-gray-700">
                  {currency}
                  {room.pricePerNight} /night
                </p>
              </div>
            </div>
          );
          })
        )}
      </div>

      {/* Filters */}
      <div className="bg-white w-80 border border-gray-300 text-gray-600 max-lg:mb-8 min-lg:mt-16">
        <div
          className={`flex items-center justify-between px-5 py-2.5 min-lg:border-b border-gray-300 ${
            openFilters ? 'border-b' : ''
          }`}
        >
          <p className="text-base font-medium text-gray-800">FILTERS</p>
          <div className="text-xs cursor-pointer">
            <span onClick={() => setOpenFilters(!openFilters)} className="lg:hidden">
              {openFilters ? 'HIDE' : 'SHOW'}
            </span>
            <span onClick={clearFilters} className="hidden lg:block">
              CLEAR
            </span>
          </div>
        </div>

        <div
          className={`${
            openFilters ? 'h-auto' : 'h-0 lg:h-auto'
          } overflow-hidden transition-all duration-700`}
        >
          <div className="px-5 pt-5">
            <p className="font-medium text-gray-800 pb-2">Popular filters</p>
            {roomTypes.map((room, index) => (
              <CheckBox
                key={index}
                label={room}
                selected={selectedFilters.roomType.includes(room)}
                onChange={(checked) => handleFilterChange(checked, room, 'roomType')}
              />
            ))}
          </div>

          <div className="px-5 pt-5">
            <p className="font-medium text-gray-800 pb-2">Price Range</p>
            {priceRanges.map((range, index) => (
              <CheckBox
                key={index}
                label={priceLabel(range)}
                selected={selectedFilters.priceRange.includes(range)}
                onChange={(checked) => handleFilterChange(checked, range, 'priceRange')}
              />
            ))}
          </div>

          <div className="px-5 pt-5 pb-7">
            <p className="font-medium text-gray-800 pb-2">Sort By</p>
            {sortOptions.map((option, index) => (
              <RadioButton
                key={index}
                label={option}
                selected={selectedSort === option}
                onChange={() => handleSortChange(option)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AllRooms;
