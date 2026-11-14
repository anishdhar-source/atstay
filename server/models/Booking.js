import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema({
    user:
    {
        type:String,
        ref: "User",
        required:true
    },

    room:
    {
        type:String,
        ref: "Room",
        required:true
    },

    hotel:
    {
        type:String,
        ref: "Hotel",
        required:true
    },

    checkInDate:
    {
        type:Date,
        required:true
    },

    checkOutDate:
    {
        type:Date,
        required:true
    },

    totalPrice: 
    {
        type:Number,
        required:true, 
        
    },

    guests: 
    {
        type:Number, 
        required:true
    },

    status: 
    {
        type:String,
        enum: ["pending", "confirmed", "cancelled"],
        default: "pending",
    
    },

    paymentMethod: 
    {
        type:String,
        required:true,
        default: "Pay At Hotel",
    },

    isPaid: 
    {
        type:Boolean,
        default:false
    },

    paymentId: 
    {
        type:String,
        default:null
    },

    paymentStatus:
    {
        type:String,
        enum: ["pending", "success", "failed", "expired", "user_dropped", "refunded", "partially_refunded"],
        default: "pending"
    },

    // Guest's mobile number for Cashfree checkout (falls back to the Clerk profile).
    phone: { type: String, default: "" },

    // An unpaid booking blocks the room only until this time.
    holdExpiresAt: { type: Date, default: null },

    // Every Cashfree order created for this booking (the guest may open checkout more than once).
    paymentOrders: { type: [String], default: [] },

    // Filled in when a payment succeeds.
    paidOrderId: { type: String, default: null },
    paidAt: { type: Date, default: null },
    cfPaymentId: { type: String, default: null },
    paymentGroup: { type: String, default: null },
    commissionPct: { type: Number, default: null }, // AtStay commission rate at the time of payment

    cancelledAt: { type: Date, default: null },

    // Refund from a guest cancellation.
    refund: {
        refundId: String,
        cfRefundId: String,
        amount: Number,
        status: String, // requested, pending, success, failed, cancelled, onhold
        error: String,
        at: Date,
    },

    // Automatic refunds of payments that couldn't be used (paid twice, or paid after the dates were taken).
    extraRefunds: {
        type: [{ orderId: String, refundId: String, cfRefundId: String, amount: Number, status: String, reason: String, error: String, at: Date }],
        default: [],
    },



},{timestamps: true});

// Indexes for better query performance
bookingSchema.index({ user: 1 });
bookingSchema.index({ room: 1 });
bookingSchema.index({ hotel: 1 });
bookingSchema.index({ checkInDate: 1, checkOutDate: 1 }); // For availability queries
bookingSchema.index({ status: 1 });
bookingSchema.index({ createdAt: -1 });
bookingSchema.index({ paymentOrders: 1 });
bookingSchema.index({ "refund.refundId": 1 });

const Booking = mongoose.model("Booking", bookingSchema);

export default Booking;