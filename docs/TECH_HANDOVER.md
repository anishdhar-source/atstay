# AtStay: technical handover

Everything a developer needs to run, deploy and extend AtStay. Last updated December 2026.

- **Code:** https://github.com/anishdhar-source/atstay (branch `main`)
- **Test site (demo mode, no backend):** https://anishdhar-source.github.io/atstay/
- **Production site:** atstay.in. It is not running this code yet; see [Going live](#going-live).

## 1. Stack

| Part | Technology | Folder |
|---|---|---|
| Web app | React 19, Vite 7, Tailwind CSS 4, React Router 7, axios | `client/` |
| API | Node 20 or later, Express 5, Mongoose 8 | `server/` |
| Database | MongoDB (Atlas), database name `AtStay` | — |
| Sign-in | Clerk (`@clerk/clerk-react`, `@clerk/express`, webhooks via Svix) | — |
| Payments | Cashfree Payment Gateway, API version 2023-08-01 | `server/configs/cashfree.js` |
| Images | Cloudinary (uploads through multer) | `server/configs/cloudinary.js` |
| Email | Nodemailer over SMTP | `server/configs/nodemailer.js` |
| Hosting | Netlify (web app plus API as a function), or any Node host for the API | `netlify.toml`, `netlify/functions/api.mjs` |
| Test site | GitHub Pages, built by `.github/workflows/pages.yml` | — |

## 2. Folder map

```
client/
  src/main.jsx              app entry: picks the router, demo banner, Clerk provider
  src/App.jsx               routes
  src/context/AppContext.jsx  axios instance (VITE_BACKEND_URL), user, rooms, owner flag
  src/pages/                guest pages (Home, AllRooms, RoomDetails, MyBookings, Experiences, ...)
  src/pages/hotelOwner/     host dashboard (Dashboard, AddRoom, ListRoom, AddExperience, ListExperience)
  src/demo/                 demo mode only: clerkShim.jsx (fake sign-in), demoApi.js (fake API in localStorage)
  src/assets/               images, including partners/ (real partner photos)
server/
  app.js                    Express app: CORS, rate limit, webhooks, Clerk, routes
  server.js                 long-running server (local / VPS / Render)
  configs/                  db, cashfree (+ money rules), cloudinary, nodemailer
  controllers/              booking, payment, experience, hotel, room, user, clerkWebhooks
  middleware/               authMiddleware.js (protect), uploadMiddleware.js (multer)
  models/                   Mongoose schemas (section 4)
  routes/                   API routes (section 5)
  utils/roomNights.js       per-night room locks
  scripts/seedPartners.js   loads docs/partner-data.json into MongoDB
netlify/functions/api.mjs   wraps server/app.js for Netlify Functions
docs/partner-data.json      the 11 real partner homestays and 15 rooms
CASHFREE_SETUP.md           step-by-step Cashfree setup and test plan
```

## 3. Run it locally

Requirements: Node 20, a MongoDB Atlas database (the free tier is fine), and Clerk, Cloudinary and Cashfree **test** accounts.

```bash
git clone https://github.com/anishdhar-source/atstay.git && cd atstay
cp server/.env.example server/.env    # fill in test values
cp client/.env.example client/.env    # fill in test values
npm ci --prefix server && npm ci --prefix client
npm run dev --prefix server           # API on http://localhost:3000
npm run dev --prefix client           # web app on http://localhost:5173
```

To try the app with no accounts at all, set `VITE_DEMO_MODE=true` in `client/.env`. Sign-in, data and payments are then simulated in the browser.

### Environment variables

The full lists with comments are in **`server/.env.example`** and **`client/.env.example`**. No real keys are stored in the repository or anywhere in this project. Each value comes from the service's own dashboard and goes into the host's environment settings.

| Variable | Where it comes from |
|---|---|
| `MONGODB_URI` | MongoDB Atlas → Connect → Drivers |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` | Clerk → API Keys |
| `CLERK_WEBHOOK_SECRET` | Clerk → Webhooks → endpoint `/api/clerk` |
| `CLOUDINARY_*` | Cloudinary → Settings → API Keys |
| `SENDER_EMAIL`, `SENDER_PASSWORD` | SMTP provider (see known issues: the transport config needs one fix) |
| `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY` | Cashfree merchant dashboard → Developers → API Keys |
| `CASHFREE_ENVIRONMENT`, `VITE_CASHFREE_MODE` | `sandbox` or `production`; the two must match |
| `FRONTEND_URL`, `BACKEND_URL` | the public HTTPS addresses of the site and API |
| `ALLOWED_ORIGINS` | comma-separated origins allowed by CORS |
| `COMMISSION_PCT` and other money rules | business settings (section 6) |

## 4. Database

MongoDB, database `AtStay`. IDs for `User` are Clerk user IDs (strings); every other collection uses ObjectIds, stored as strings in references.

| Collection | Purpose | Key fields |
|---|---|---|
| `users` | one per Clerk user | `_id` (Clerk id), `username`, `email`, `image`, `role` (`user` / `hotelOwner`), `recentSearchedCities` |
| `hotels` | a homestay | `name`, `address`, `city`, `contact`, `owner` (User id) |
| `rooms` | a bookable room type | `hotel`, `roomType`, `pricePerNight` (₹, tax inclusive), `amenities[]`, `images[]` (Cloudinary URLs), `isAvailable` |
| `bookings` | a stay | `user`, `room`, `hotel`, `checkInDate`, `checkOutDate`, `guests`, `totalPrice`, `status` (`pending` / `confirmed` / `cancelled`), `isPaid`, `paymentStatus`, `holdExpiresAt`, `paymentOrders[]`, `paidOrderId`, `paidAt`, `cfPaymentId`, `commissionPct`, `refund{}`, `extraRefunds[]` |
| `roomnights` | lock: one row per room per night held or sold | `room`, `night` (YYYY-MM-DD), `booking`, `expiresAt` (null once paid). **Unique index on `{room, night}`** prevents double booking |
| `experiences` | an activity sold near a homestay | `hotel`, `owner`, `title`, `category`, `durationHours`, `pricePerPerson`, `maxGuests` (per slot), `times[]` (HH:MM), `includes[]`, `meetingPoint`, `providedBy`, `images[]`, `isActive` |
| `experiencebookings` | spots on an experience | `user`, `experience`, `hotel`, `date`, `time`, `guests`, `totalPrice`, then the same payment and refund fields as `bookings` |

Indexes are declared in each model under `server/models/`.

### Loading the real partner data

`docs/partner-data.json` holds the 11 partner homestays and 15 rooms shown on the test site, with photo file paths in this repository. Owner phone numbers, emails and documents are deliberately not included. The prices are the tax-inclusive "Our prices" column of the 2023 partner sheet and must be re-confirmed with each owner.

```bash
cd server
node scripts/seedPartners.js --dry-run              # checks the data and photos, writes nothing
node scripts/seedPartners.js --owner <clerkUserId>  # uploads photos to Cloudinary and creates hotels + rooms
```

All hotels are created under one AtStay operations account (sign in once with it first). When an owner signs up, move their hotel by setting `hotels.owner` to their Clerk user id and their `role` to `hotelOwner`. The script is safe to re-run; it does not duplicate data.

## 5. API

Base path `/api`. Routes marked 🔒 need a Clerk session token (`Authorization: Bearer <token>`); `protect` creates the local user from Clerk on first use.

| Method | Path | What it does |
|---|---|---|
| GET 🔒 | `/user` | current user, role and recent searches |
| POST 🔒 | `/user/store-recent-search` | save a searched city |
| POST 🔒 | `/hotels` | register a homestay (makes the user a `hotelOwner`) |
| GET | `/rooms` | all available rooms with their hotel |
| GET | `/rooms/:id` | one room |
| GET 🔒 | `/rooms/owner` | the host's rooms |
| POST 🔒 | `/rooms` | add a room (multipart, up to 5 `images`) |
| POST 🔒 | `/rooms/toggle-availability` | switch a room on or off |
| POST | `/bookings/check-availability` | are these dates free |
| POST 🔒 | `/bookings/book` | create a booking; holds the nights for `PAYMENT_HOLD_MINUTES` |
| GET 🔒 | `/bookings/user` | guest's bookings |
| GET 🔒 | `/bookings/hotel` | host's bookings and revenue |
| POST 🔒 | `/bookings/:id/cancel` | cancel; refunds by policy through Cashfree |
| GET | `/payments/config` | is Cashfree configured, which mode |
| POST 🔒 | `/payments/create-order` | Cashfree order for a booking or experience booking |
| GET 🔒 | `/payments/verify/:orderId` | confirm a payment after the guest returns |
| POST | `/payments/webhook` | Cashfree webhook (signature checked on the raw body) |
| GET | `/experiences` | list experiences (`?hotel=`, `?category=`, `?city=`) |
| GET | `/experiences/:id` | one experience |
| POST | `/experiences/availability` | spots left per time slot on a date |
| GET 🔒 | `/experiences/owner` | host's experiences |
| POST 🔒 | `/experiences` | add an experience (multipart, up to 5 `images`) |
| POST 🔒 | `/experiences/toggle` | switch an experience on or off |
| POST 🔒 | `/experiences/book` | hold spots for 30 minutes |
| GET 🔒 | `/experiences/bookings/user` | guest's experience bookings |
| GET 🔒 | `/experiences/bookings/host` | host's experience bookings |
| POST 🔒 | `/experiences/bookings/:id/cancel` | cancel; full refund 48 hours or more before start |
| POST | `/clerk` | Clerk webhook (raw body, Svix signature) |

## 6. Money rules

| Rule | Where | Value |
|---|---|---|
| Payment hold | `PAYMENT_HOLD_MINUTES` | 30 minutes |
| Commission | `COMMISSION_PCT`, saved on each paid booking as `commissionPct` | the code default is 15. **The Founding 15 deck promises 10%: set `COMMISSION_PCT=10`** |
| Stay refunds | `FULL_REFUND_DAYS`, `LATE_REFUND_PCT` | full refund 7+ days before check-in, 50% after |
| Experience refunds | `FULL_REFUND_HOURS` in `experienceController.js` | full refund 48+ hours before start, none after |
| Where money goes | Cashfree | all guest payments settle to AtStay's Cashfree account |
| Host payouts | not automated | the deck promises payout within 24 hours of check-in; done by hand until Cashfree Payouts is added |

Cashfree order IDs: stays use `ORDER_<bookingId>_<time>`, experiences use `EXP_<bookingId>_<time>`; automatic refunds use `AUTO_…`. Paying twice, or paying after the dates were lost, is refunded automatically (`extraRefunds`). See `CASHFREE_SETUP.md` for webhook setup and the sandbox test plan.

## 7. Deploying

**Netlify (one site for web app and API).** `netlify.toml` builds the client into `client/dist` and serves the API as a function at `/api/*`. Set all server variables and the `VITE_*` variables in Site settings → Environment variables, with `VITE_BACKEND_URL` set to the site's own URL. The current Netlify account has used up its build credits, so the team needs a paid plan or a new account.

**Separate API host (Render, Railway, a VPS).** Run `npm start --prefix server` (uses `server/server.js`). Deploy the web app anywhere static (Netlify, Vercel), with `VITE_BACKEND_URL` set to the API's URL and that site's origin in `ALLOWED_ORIGINS`.

**After deploying:** add the Cashfree webhook `https://<BACKEND_URL>/api/payments/webhook` and the Clerk webhook `https://<BACKEND_URL>/api/clerk`.

**Test site:** every push to `main` rebuilds GitHub Pages in demo mode (no backend, no keys).

## 8. Known issues and gaps

1. **Email transport:** `configs/nodemailer.js` sets both `service: "gmail"` and a Brevo `host`; `service` wins. Pick one provider and remove the other.
2. **No admin panel:** nobody can approve hosts or see all bookings and payments in the app yet.
3. **Host payouts are manual:** add Cashfree Payouts (or Easy Split) to automate the 24-hour payout.
4. **Seasonal prices are not supported:** one `pricePerNight` per room. Ramda's December–January rate needs this.
5. **Experience minimum group size is not enforced** (needed for the waterfall breakfast, minimum 4).
6. **The Refund Policy page doesn't match the coded rules.** Rewrite `client/src/pages/RefundPolicy.jsx` before Cashfree's live review.
7. **Unused dependency:** `stripe` in `server/package.json` can be removed.
8. **The repository is public** and contains partner photos and prices. Make it private once the test site is no longer needed (GitHub Pages on a private repository needs a paid GitHub plan).
9. `AtStay-Cashfree-changes.patch` at the root is a record of the original payment fix; it can be deleted.

## Going live

1. Create production MongoDB, Clerk, Cloudinary and Cashfree accounts (Cashfree KYC must be approved).
2. Deploy (section 7) with `CASHFREE_ENVIRONMENT=production`, `VITE_CASHFREE_MODE=production`, `VITE_DEMO_MODE=false`, `COMMISSION_PCT=10`.
3. Load the partner data with `seedPartners.js` after owners re-confirm prices and photo consent.
4. Fix the Refund Policy page and email transport.
5. Run the sandbox test plan in `CASHFREE_SETUP.md`, then one live ₹1 payment and refund.
6. Point atstay.in at the new deployment.
