# AtStay Pay

Pay-by-link for AtStay. Your team creates a payment request (customer, amount, what it's for),
shares the link on WhatsApp, and the customer pays by UPI, card or net banking through Cashfree.
The request is marked paid automatically.

- **Team page:** `/admin` (one shared team password). Create requests, copy or WhatsApp links,
  see paid and pending totals, cancel requests, download a CSV.
- **Customer page:** `/p/<id>`. Shows the amount and purpose, opens Cashfree checkout, then a receipt.
- **Payment confirmation:** Cashfree's signed webhook (`/webhook/cashfree`) and a check with
  Cashfree when the customer returns. A closed browser tab doesn't lose a payment.
- **Safety:** links can expire (1, 3, 7 or 30 days, or never); a paid link can't be paid again;
  if a customer somehow pays twice, the request is flagged "paid twice" so you can refund it.

It is separate from the AtStay booking site (which takes payment for stays and experiences),
but uses the same Cashfree merchant account and can use the same MongoDB cluster.

## Run it locally

```bash
cd pay
cp .env.example .env     # set ADMIN_PASSWORD, SESSION_SECRET and Cashfree test keys
npm ci
npm start                # http://localhost:4000/admin
npm test                 # 32 end-to-end checks against a fake Cashfree server
```

Without `MONGODB_URI`, requests are kept in `data/requests.json` (local testing only).

## Go live (Render, free tier is enough to start)

1. In Render, choose New → Blueprint and pick this repository. `render.yaml` at the repo root
   sets up the `atstay-pay` web service from the `pay/` folder.
2. In the service's Environment settings, fill in:
   - `PUBLIC_URL`: the portal's address, for example `https://pay.atstay.in`
   - `ADMIN_PASSWORD`: the team password
   - `SESSION_SECRET`: a long random string
   - `MONGODB_URI`: from MongoDB Atlas
   - `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`: from the Cashfree dashboard
   - `CASHFREE_ENVIRONMENT`: `sandbox` while testing, `production` with live keys
3. In Cashfree → Developers → Webhooks, add `https://<PUBLIC_URL>/webhook/cashfree`
   (payment success, failed and user dropped; version 2023-08-01).
4. Optional: give it your own address, for example `pay.atstay.in` or `pay.atraski.com`
   (Render → Settings → Custom domain, then add the CNAME record Render shows at your domain provider),
   and set `PUBLIC_URL` to that address.

5. Test with sandbox keys, then switch to live keys and make one ₹1 payment before using it with customers.

To run it under the Atraski name instead of AtStay, also set `BRAND_NAME=Atraski` and
`BRAND_SITE` to your Atraski website. The pages, WhatsApp message and receipt then say Atraski.

Never put real keys in this repository; they belong only in the hosting settings.
