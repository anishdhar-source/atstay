// Where payment requests are kept.
// Production: MongoDB (set MONGODB_URI). Local testing: one JSON file (DATA_FILE), single process only.
import fs from "fs";
import path from "path";
import mongoose from "mongoose";

// One payment request = what the customer is asked to pay, plus what happened.
const fields = {
  _id: { type: String },                       // short id used in the link: /p/<id>
  customerName: { type: String, required: true },
  customerPhone: { type: String, default: "" },
  customerEmail: { type: String, default: "" },
  purpose: { type: String, required: true },   // what the payment is for, shown to the customer
  amount: { type: Number, required: true },    // rupees, the final amount the customer pays
  note: { type: String, default: "" },         // internal note, never shown to the customer
  status: { type: String, enum: ["pending", "paid", "cancelled", "expired"], default: "pending" },
  expiresAt: { type: Date, default: null },
  createdBy: { type: String, default: "" },
  orders: { type: [String], default: [] },     // every Cashfree order opened for this request
  paidOrderId: { type: String, default: null },
  cfPaymentId: { type: String, default: null },
  paymentGroup: { type: String, default: null }, // upi, credit_card, net_banking, ...
  paidAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  extraPaidOrders: { type: [String], default: [] }, // paid twice: these orders need a refund
};

class MongoStore {
  constructor(uri) {
    this.uri = uri;
    const schema = new mongoose.Schema(fields, { timestamps: true, _id: false });
    schema.index({ orders: 1 });
    schema.index({ createdAt: -1 });
    this.Model = mongoose.models.PaymentRequest || mongoose.model("PaymentRequest", schema);
  }
  async connect() {
    if (mongoose.connection.readyState === 1) return;
    await mongoose.connect(this.uri, { dbName: process.env.MONGODB_DB || "AtStayPay", serverSelectionTimeoutMS: 8000 });
  }
  async create(doc) { return (await this.Model.create(doc)).toObject(); }
  async get(id) { return this.Model.findById(id).lean(); }
  async list() { return this.Model.find().sort({ createdAt: -1 }).limit(1000).lean(); }
  async update(id, patch) { return this.Model.findByIdAndUpdate(id, patch, { new: true }).lean(); }
  // Mark paid only if not already paid; returns the updated doc, or null if it was already paid.
  async markPaid(id, patch) {
    return this.Model.findOneAndUpdate({ _id: id, status: { $ne: "paid" } }, { ...patch, status: "paid" }, { new: true }).lean();
  }
  async addOrder(id, orderId) { return this.Model.findByIdAndUpdate(id, { $addToSet: { orders: orderId } }, { new: true }).lean(); }
}

class FileStore {
  constructor(file) {
    this.file = file;
    this.queue = Promise.resolve();
  }
  async connect() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    if (!fs.existsSync(this.file)) fs.writeFileSync(this.file, "[]");
  }
  read() { return JSON.parse(fs.readFileSync(this.file, "utf8")).map(revive); }
  write(all) { fs.writeFileSync(this.file + ".tmp", JSON.stringify(all, null, 1)); fs.renameSync(this.file + ".tmp", this.file); }
  // Serialise writes so two requests can't overwrite each other.
  locked(fn) { const run = this.queue.then(fn); this.queue = run.catch(() => {}); return run; }
  async create(doc) {
    return this.locked(() => {
      const all = this.read();
      const now = new Date();
      const full = { status: "pending", orders: [], paidOrderId: null, cfPaymentId: null, paymentGroup: null, paidAt: null, cancelledAt: null, extraPaidOrders: [], note: "", customerPhone: "", customerEmail: "", createdBy: "", expiresAt: null, ...doc, createdAt: now, updatedAt: now };
      all.push(full); this.write(all); return full;
    });
  }
  async get(id) { return this.read().find((d) => d._id === id) || null; }
  async list() { return this.read().sort((a, b) => b.createdAt - a.createdAt); }
  async update(id, patch) {
    return this.locked(() => {
      const all = this.read(); const d = all.find((x) => x._id === id); if (!d) return null;
      Object.assign(d, patch, { updatedAt: new Date() }); this.write(all); return d;
    });
  }
  async markPaid(id, patch) {
    return this.locked(() => {
      const all = this.read(); const d = all.find((x) => x._id === id); if (!d || d.status === "paid") return null;
      Object.assign(d, patch, { status: "paid", updatedAt: new Date() }); this.write(all); return d;
    });
  }
  async addOrder(id, orderId) {
    return this.locked(() => {
      const all = this.read(); const d = all.find((x) => x._id === id); if (!d) return null;
      if (!d.orders.includes(orderId)) d.orders.push(orderId);
      this.write(all); return d;
    });
  }
}

const DATES = ["expiresAt", "paidAt", "cancelledAt", "createdAt", "updatedAt"];
function revive(d) { for (const k of DATES) if (d[k]) d[k] = new Date(d[k]); return d; }

export function makeStore() {
  if (process.env.MONGODB_URI) return new MongoStore(process.env.MONGODB_URI);
  if (process.env.NODE_ENV === "production") throw new Error("Set MONGODB_URI in production. The file store is for local testing only.");
  return new FileStore(process.env.DATA_FILE || path.resolve("data/requests.json"));
}
