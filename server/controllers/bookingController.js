import transporter from "../configs/nodemailer.js";
import Booking from "../models/Booking.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import { createCashfreeRefund, holdMinutes, refundAmountFor } from "../configs/cashfree.js";
import { claimNights, releaseNights } from "../utils/roomNights.js";

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

// Bookings that block a room for the given dates: paid bookings, and unpaid ones whose payment hold
// hasn't expired. Unpaid bookings made before holds existed count only for the length of one hold.
// A stay may start on the day another one ends.
export const activeOverlapFilter = ({ room, checkInDate, checkOutDate, excludeId }) => {
  const now = new Date();
  const filter = {
    room,
    status: { $ne: "cancelled" },
    checkInDate: { $lt: startOfDay(checkOutDate) },
    checkOutDate: { $gt: startOfDay(checkInDate) },
    $or: [
      { isPaid: true },
      { holdExpiresAt: { $gt: now } },
      { holdExpiresAt: null, createdAt: { $gt: new Date(now.getTime() - holdMinutes() * 60000) } },
    ],
  };
  if (excludeId) filter._id = { $ne: excludeId };
  return filter;
};

// Function to Check Availability of Room
export const checkAvailability = async ({ checkInDate, checkOutDate, room, excludeId }) => {
  try {
    const clashes = await Booking.countDocuments(activeOverlapFilter({ room, checkInDate, checkOutDate, excludeId }));
    return clashes === 0;
  } catch (error) {
    // Return false on error to be safe
    return false;
  }
};

// API to check availability of room
// POST /api/bookings/check-availability
export const checkAvailabilityAPI = async (req, res) => {
  try {
    const { room, checkInDate, checkOutDate } = req.body;

    // Validation
    if (!room || !checkInDate || !checkOutDate) {
      return res.status(400).json({ 
        success: false, 
        message: "Room, checkInDate, and checkOutDate are required" 
      });
    }

    // Validate dates
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      return res.status(400).json({ 
        success: false, 
        message: "Invalid date format" 
      });
    }

    if (checkIn < today) {
      return res.status(400).json({ 
        success: false, 
        message: "Check-in date cannot be in the past" 
      });
    }

    if (checkOut <= checkIn) {
      return res.status(400).json({ 
        success: false, 
        message: "Check-out date must be after check-in date" 
      });
    }

    const isAvailable = await checkAvailability({ checkInDate, checkOutDate, room });
    
    res.status(200).json({ 
      success: true, 
      isAvailable 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to check availability" 
    });
  }
};

// API to create a new booking
// POST /api/bookings/book
export const createBooking = async (req, res) => {
  try {
    const { room, checkInDate, checkOutDate, guests, paymentMethod, phone } = req.body;

    // Validate required fields
    if (!room || !checkInDate || !checkOutDate || !guests) {
      return res.status(400).json({ 
        success: false, 
        message: "Missing required fields: room, checkInDate, checkOutDate, guests" 
      });
    }

    // Validate dates
    const checkIn = new Date(checkInDate);
    const checkOut = new Date(checkOutDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (isNaN(checkIn.getTime()) || isNaN(checkOut.getTime())) {
      return res.status(400).json({ 
        success: false, 
        message: "Invalid date format" 
      });
    }

    if (checkIn < today) {
      return res.status(400).json({ 
        success: false, 
        message: "Check-in date cannot be in the past" 
      });
    }

    if (checkOut <= checkIn) {
      return res.status(400).json({ 
        success: false, 
        message: "Check-out date must be after check-in date" 
      });
    }

    // Validate guests
    const guestsNum = Number(guests);
    if (isNaN(guestsNum) || guestsNum < 1 || guestsNum > 10) {
      return res.status(400).json({ 
        success: false, 
        message: "Guests must be between 1 and 10" 
      });
    }

    // User must be authenticated (protected route)
    if (!req.user || !req.user._id) {
      return res.status(401).json({ 
        success: false, 
        message: "Authentication required" 
      });
    }

    const user = req.user._id;
    const userEmail = req.user.email;
    const userName = req.user.username;

    // Before Booking Check Availability
    const isAvailable = await checkAvailability({
      checkInDate,
      checkOutDate,
      room,
    });

    if (!isAvailable) {
      return res.status(409).json({ 
        success: false, 
        message: "Room is not available for the selected dates" 
      });
    }

    // Get totalPrice from Room
    const roomData = await Room.findById(room).populate("hotel");
    
    if (!roomData) {
      return res.status(404).json({ 
        success: false, 
        message: "Room not found" 
      });
    }

    if (!roomData.isAvailable) {
      return res.status(409).json({ 
        success: false, 
        message: "Room is currently unavailable" 
      });
    }

    let totalPrice = roomData.pricePerNight;

    // Calculate totalPrice based on nights
    const timeDiff = checkOut.getTime() - checkIn.getTime();
    const nights = Math.ceil(timeDiff / (1000 * 3600 * 24));

    if (nights <= 0) {
      return res.status(400).json({ 
        success: false, 
        message: "Invalid date range" 
      });
    }

    totalPrice = totalPrice * nights;

    const paymentMethodValue = paymentMethod || "Online";

    // Optional mobile number for checkout; Cashfree needs a valid 10-digit Indian number.
    const cleanPhone = String(phone || "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (phone && !/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ success: false, message: "Enter a valid 10-digit mobile number" });
    }

    // Booking starts unpaid and holds the room for a short time while the guest pays.
    const booking = await Booking.create({
      user,
      room,
      hotel: roomData.hotel._id,
      guests: guestsNum,
      checkInDate: checkIn,
      checkOutDate: checkOut,
      totalPrice,
      paymentMethod: paymentMethodValue,
      phone: cleanPhone,
      isPaid: false,
      paymentStatus: "pending",
      status: "pending", // Booking pending until payment
      holdExpiresAt: new Date(Date.now() + holdMinutes() * 60000),
    });

    // Two guests can pass the availability check at the same moment. Holding each night with a
    // unique lock means only one of them gets the room; the other booking is removed.
    const held = await claimNights({ room, booking: booking._id, checkIn, checkOut, expiresAt: booking.holdExpiresAt });
    if (!held) {
      await Booking.deleteOne({ _id: booking._id });
      return res.status(409).json({ success: false, message: "Room is not available for the selected dates" });
    }

    // Send email notification (optional - won't fail booking if email fails)
    if (process.env.SENDER_EMAIL && process.env.SENDER_PASSWORD && userEmail) {
      try {
        const mailOptions = {
          from: process.env.SENDER_EMAIL,
          to: userEmail,
          subject: 'Your AtStay booking is reserved - complete payment to confirm',
          html: `
              <h2>Your Booking Details</h2>
              <p>Dear ${userName},</p>
              <p>Thank you for your booking! We're holding the room for ${holdMinutes()} minutes. Complete payment from My Bookings to confirm it. Here are your booking details:</p>
              <ul>
                  <li><strong>Booking ID:</strong> ${booking._id}</li>
                  <li><strong>Hotel Name:</strong> ${roomData.hotel.name}</li>
                  <li><strong>Location:</strong> ${roomData.hotel.address}</li>
                  <li><strong>Check-in Date:</strong> ${checkIn.toLocaleDateString()}</li>
                  <li><strong>Check-out Date:</strong> ${checkOut.toLocaleDateString()}</li>
                  <li><strong>Nights:</strong> ${nights}</li>
                  <li><strong>Guests:</strong> ${booking.guests}</li>
                  <li><strong>Total Amount:</strong> ${process.env.CURRENCY || '₹'} ${booking.totalPrice}</li>
              </ul>
              <p>We look forward to welcoming you!</p>
              <p>If you need to make any changes, feel free to contact us.</p>
          `
        };

        await transporter.sendMail(mailOptions);
        // Email sent successfully - don't log in production
      } catch (emailError) {
        // Don't fail the booking if email fails - silently continue
      }
    }

    res.status(201).json({ 
      success: true, 
      message: "Booking created successfully.",
      bookingId: booking._id,
    });

  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to create booking"
    });
  }
};

// API to get all bookings for a user
// GET /api/bookings/user
export const getUserBookings = async (req, res) => {
  try {
    if (!req.user || !req.user._id) {
      return res.status(401).json({ 
        success: false, 
        message: "Authentication required" 
      });
    }

    const user = req.user._id;
    const bookings = await Booking.find({ user })
      .populate("room hotel")
      .sort({ createdAt: -1 })
      .lean();
    
    res.status(200).json({ 
      success: true, 
      bookings: bookings || [] 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to fetch bookings" 
    });
  }
};


export const getHotelBookings = async (req, res) => {
  try {
    if (!req.auth || !req.auth.userId) {
      return res.status(401).json({ 
        success: false, 
        message: "Authentication required" 
      });
    }

    const hotel = await Hotel.findOne({ owner: req.auth.userId });
    if (!hotel) {
      return res.status(404).json({ 
        success: false, 
        message: "No hotel found for this user" 
      });
    }

    const bookings = await Booking.find({ hotel: hotel._id })
      .populate("room hotel user")
      .sort({ createdAt: -1 })
      .lean();

    // Total Bookings
    const totalBookings = bookings.length;

    // Total Revenue (only from paid bookings)
    const totalRevenue = bookings
      .filter(booking => booking.isPaid)
      .reduce((acc, booking) => acc + (booking.totalPrice || 0), 0);

    res.status(200).json({ 
      success: true, 
      dashboardData: { 
        totalBookings, 
        totalRevenue, 
        bookings: bookings || [] 
      } 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      message: error.message || "Failed to fetch bookings" 
    });
  }
};


// API for a guest to cancel their booking. Paid bookings are refunded through Cashfree
// by the cancellation policy: full refund FULL_REFUND_DAYS or more before check-in,
// LATE_REFUND_PCT after that.
// POST /api/bookings/:id/cancel
export const cancelBooking = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ success: false, message: "Authentication required" });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    if (String(booking.user) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: "This booking does not belong to you" });
    }
    if (booking.status === "cancelled") {
      return res.status(400).json({ success: false, message: "This booking is already cancelled" });
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(booking.checkInDate) < today) {
      return res.status(400).json({ success: false, message: "Bookings can't be cancelled after check-in. Please contact AtStay support." });
    }

    const refundAmount = refundAmountFor(booking);
    booking.status = "cancelled";
    booking.cancelledAt = new Date();
    booking.holdExpiresAt = null;

    if (booking.isPaid && refundAmount > 0) {
      const refundId = `REFUND_${booking._id}_${Date.now()}`;
      booking.refund = { refundId, amount: refundAmount, status: "requested", at: new Date() };
      await booking.save();
      await releaseNights(booking._id);
      try {
        const r = await createCashfreeRefund(booking.paidOrderId || booking.paymentId, refundAmount, refundId, "Guest cancelled booking");
        booking.refund.cfRefundId = r?.cf_refund_id ? String(r.cf_refund_id) : undefined;
        booking.refund.status = String(r?.refund_status || "pending").toLowerCase();
        booking.paymentStatus = refundAmount >= booking.totalPrice ? "refunded" : "partially_refunded";
      } catch (error) {
        // The booking stays cancelled; the AtStay team can retry the refund from Cashfree.
        booking.refund.status = "failed";
        booking.refund.error = error.message;
      }
      await booking.save();
    } else {
      await booking.save();
      await releaseNights(booking._id);
    }

    return res.status(200).json({
      success: true,
      message: booking.isPaid
        ? refundAmount > 0
          ? `Booking cancelled. ₹${refundAmount} will be refunded to your original payment method in 5–7 working days.`
          : "Booking cancelled. This booking isn't eligible for a refund under the cancellation policy."
        : "Booking cancelled.",
      refundAmount,
      refundStatus: booking.refund?.status || null,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message || "Failed to cancel booking" });
  }
};
