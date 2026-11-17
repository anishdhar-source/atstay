import express from "express";
import cors from "cors";
import rateLimit from "express-rate-limit";
import connectDB from "./configs/db.js";
import { clerkMiddleware } from "@clerk/express";
import userRouter from "./routes/userRoutes.js";
import hotelRouter from "./routes/hotelRoutes.js";
import roomRouter from "./routes/roomRoutes.js";
import bookingRouter from "./routes/bookingRoutes.js";
import paymentRouter from "./routes/paymentRoutes.js";
import experienceRouter from "./routes/experienceRoutes.js";
import clerkWebhooks from "./controllers/clerkWebhooks.js";
import connectCloudinary from "./configs/cloudinary.js";
import mongoose from "mongoose";


const app = express();
app.set("trust proxy", 1); // behind Netlify/Render proxies, so rate limits see the real client IP

// On Netlify the API runs as a function; requests can arrive with the function prefix.
app.use((req, res, next) => {
  if (req.url.startsWith("/.netlify/functions/api")) req.url = "/api" + req.url.slice("/.netlify/functions/api".length);
  next();
});

// Connect to MongoDB once per server instance (serverless functions reuse warm instances).
let cloudinaryReady = false;
export const ensureConnections = async () => {
  if (!cloudinaryReady) { await connectCloudinary(); cloudinaryReady = true; }
  if (mongoose.connection.readyState === 1) return;
  await connectDB();
};

// Rate limiting
const limiter = rateLimit({
  // Cashfree and Clerk call these from their own servers; never rate-limit them.
  skip: (req) => req.originalUrl.startsWith("/api/payments/webhook") || req.originalUrl.startsWith("/api/clerk"),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { success: false, message: 'Too many requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', limiter);

// CORS configuration
const allowedOrigins = (process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
  : [
      'https://atstay.in',
      'http://localhost:5173',
      'https://at-stay-hz8t.vercel.app',
    ]);
 
    console.log(allowedOrigins);
    

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin || allowedOrigins.includes(origin)) {
      console.log("allowed");
      
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  credentials: true,
}));


// Clerk webhook needs the raw body for its signature check, so it goes before express.json().
app.use("/api/clerk", express.raw({ type: 'application/json' }), clerkWebhooks);

// Parse JSON, keeping the exact bytes for the Cashfree webhook signature check.
app.use(express.json({
  limit: '10mb',
  verify: (req, res, buf) => {
    if (req.originalUrl.startsWith("/api/payments/webhook")) req.rawBody = Buffer.from(buf);
  },
}));
app.use(clerkMiddleware());

// Health check endpoint
app.get("/health", (req, res) => {
  res.status(200).json({ 
    success: true, 
    message: "Server is healthy",
    timestamp: new Date().toISOString()
  });
});

app.get("/", (req, res) => res.send("API is working"));

// Everything below needs the database.
app.use("/api", async (req, res, next) => {
  if (req.path === "/payments/config" || req.path === "/test") return next();
  try { await ensureConnections(); next(); }
  catch (error) { res.status(503).json({ success: false, message: "The test site's database isn't connected yet." }); }
});
app.get("/api/test", (req, res) => res.json({ success: true, message: "Test route working" }));
app.use("/api/user", userRouter);
app.use("/api/hotels", hotelRouter);
app.use("/api/rooms", roomRouter);
app.use("/api/bookings", bookingRouter);
app.use("/api/payments", paymentRouter);
app.use("/api/experiences", experienceRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    message: `Route ${req.method} ${req.path} not found` 
  });
});

// Global error handler middleware
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  // CORS error
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ 
      success: false, 
      message: 'CORS: Origin not allowed' 
    });
  }

  // Default error
  res.status(err.status || 500).json({ 
    success: false, 
    message: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

export default app;
