import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { createCashfreeOrder, verifyPayment, cashfreeWebhook, paymentConfig } from "../controllers/paymentController.js";

const paymentRouter = express.Router();

// Is online payment switched on? (public)
paymentRouter.get("/config", paymentConfig);

// Create payment order (protected route)
paymentRouter.post("/create-order", protect, createCashfreeOrder);

// Verify payment status (protected route)
paymentRouter.get("/verify/:orderId", protect, verifyPayment);

// Webhook endpoint (no protection - Cashfree calls this directly)
paymentRouter.post("/webhook", cashfreeWebhook);

export default paymentRouter;


