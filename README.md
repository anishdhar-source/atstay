# AtStay

Homestays across India, from Himalayan villages to Kerala's backwaters, plus experiences around each stay.

**Test site:** https://anishdhar-source.github.io/atstay/

The test site runs in demo mode: real AtStay partner homestays with sample experiences, demo sign-in (Priya the guest or a test host) and simulated Cashfree test payments. Bookings stay in each visitor's browser. No real money moves.

## What's in this repository

| Folder | What it is |
|---|---|
| `client/` | React website (Vite, Tailwind, Clerk sign-in, Cashfree checkout) |
| `server/` | Express API with MongoDB: homestays, rooms, bookings, experiences, Cashfree payments and refunds |
| `netlify/functions/` | Runs the API as a Netlify Function |
| `.github/workflows/pages.yml` | Publishes the demo-mode test site to GitHub Pages on every push to `main` |
| `CASHFREE_SETUP.md` | How to connect Cashfree test and live keys |

## Going live with real data

The real site needs a MongoDB database, Clerk keys, Cashfree keys and Cloudinary for photos. See `docs/TECH_HANDOVER.md` (setup, database, API, deployment), `server/.env.example`, `client/.env.example` and `CASHFREE_SETUP.md`. Never commit keys to this repository; add them in the hosting provider's settings.

## AtStay Pay (pay-by-link portal)

`pay/` is a separate small app: the team creates a payment request, shares the link on WhatsApp,
and the customer pays through Cashfree. See `pay/README.md`. Deploys to Render with `render.yaml`.
