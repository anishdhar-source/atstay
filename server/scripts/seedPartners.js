// Loads the real partner homestays (docs/partner-data.json) into MongoDB.
// Photos are uploaded to Cloudinary and the returned URLs are stored on each room.
//
// Usage (from server/, with server/.env filled in):
//   node scripts/seedPartners.js --dry-run                 # check the data, touch nothing
//   node scripts/seedPartners.js --owner <clerkUserId>     # create hotels owned by this Clerk user
//
// Every hotel is created under one AtStay operations account until each owner signs up;
// then move a hotel to its owner by setting Hotel.owner to the owner's Clerk user id and
// that user's role to "hotelOwner". Re-running is safe: hotels are matched on name + city
// and rooms on hotel + room type, so nothing is duplicated.
import "dotenv/config";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import connectDB from "../configs/db.js";
import Hotel from "../models/Hotel.js";
import Room from "../models/Room.js";
import User from "../models/User.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const data = JSON.parse(fs.readFileSync(path.join(root, "docs/partner-data.json"), "utf8"));
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const owner = args[args.indexOf("--owner") + 1];

const missing = data.rooms.flatMap((r) => r.images).filter((f) => !fs.existsSync(path.join(root, f)));
console.log(`${data.hotels.length} hotels, ${data.rooms.length} rooms, ${missing.length} missing image files`);
if (missing.length) { console.error(missing); process.exit(1); }
if (dryRun) { console.log("Dry run: data is valid. Nothing written."); process.exit(0); }
if (!owner || owner.startsWith("--")) { console.error("Pass --owner <clerkUserId> (the AtStay operations account)."); process.exit(1); }

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploaded = new Map();
const upload = async (file) => {
  if (!uploaded.has(file)) {
    const res = await cloudinary.uploader.upload(path.join(root, file), { folder: "atstay/partners", resource_type: "image" });
    uploaded.set(file, res.secure_url);
  }
  return uploaded.get(file);
};

await connectDB();
if (!(await User.findById(owner))) { console.error(`No User ${owner} in the database. Sign in once with that account first.`); process.exit(1); }
await User.findByIdAndUpdate(owner, { role: "hotelOwner" });

const hotelIds = {};
for (const h of data.hotels) {
  const doc = await Hotel.findOneAndUpdate(
    { name: h.name, city: h.city },
    { $set: { address: h.address }, $setOnInsert: { name: h.name, city: h.city, owner, contact: "Book through AtStay" } },
    { upsert: true, new: true },
  );
  hotelIds[h.id] = String(doc._id);
  console.log(`hotel  ${h.name} -> ${doc._id}`);
}
for (const r of data.rooms) {
  const hotel = hotelIds[r.hotel];
  const images = [];
  for (const f of r.images) images.push(await upload(f));
  const doc = await Room.findOneAndUpdate(
    { hotel, roomType: r.roomType },
    { $set: { pricePerNight: r.pricePerNight, amenities: r.amenities, images }, $setOnInsert: { hotel, roomType: r.roomType, isAvailable: true } },
    { upsert: true, new: true },
  );
  console.log(`room   ${r.roomType} @ ${r.hotel} -> ${doc._id}`);
}
await mongoose.disconnect();
console.log("Done.");
