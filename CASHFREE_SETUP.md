# Cashfree setup for AtStay

The payment code is ready. Until the keys below are added, the site shows
"Online payment opens soon" on unpaid bookings instead of an error.

## 1. Get test keys (no real money)
1. Log in at merchant.cashfree.com and switch to **Test mode**.
2. Developers → API Keys → copy **App ID** and **Secret Key**.

## 2. Add them to the backend (never commit them to git)
See `server/.env.cashfree.example`. Set `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`,
`CASHFREE_ENVIRONMENT=sandbox`, `FRONTEND_URL`, `BACKEND_URL`. Redeploy.

## 3. Frontend
Set `VITE_CASHFREE_MODE=sandbox` (see `client/.env.cashfree.example`). Redeploy.

## 4. Webhook (confirms payments even if the guest closes the tab)
Cashfree dashboard → Developers → Webhooks → add
`https://<BACKEND_URL>/api/payments/webhook`
Subscribe to: Payment success, Payment failed, Payment user dropped, Refund status.
Use webhook version 2023-08-01.

## 5. Test in sandbox
- Book a room → My Bookings → Pay Now → pay with Cashfree's test card/UPI.
- Check the booking turns "Paid · Confirmed".
- Cancel a paid booking → refund shows "in progress", then "done" after the refund webhook.
- Check field names against Cashfree's docs during this test (order_status, payment_status,
  refund_status, cf_payment_id, payment_group). The code follows API version 2023-08-01.

## 6. Go live
Get KYC approved, switch to Production keys, set `CASHFREE_ENVIRONMENT=production` and
`VITE_CASHFREE_MODE=production`, add the same webhook in Production mode.

## What changed in the code
| Problem in the original | Fix |
|---|---|
| Webhook always rejected (raw body never saved) | `server.js` keeps raw bytes for `/api/payments/webhook` |
| Clerk webhook broke (JSON parsed before raw) | `/api/clerk` mounted before `express.json` |
| Webhooks could be rate-limited | Limiter skips webhook routes |
| Unpaid bookings blocked rooms forever | 30-min hold (`holdExpiresAt`), re-checked on Pay Now |
| Two guests could book the same nights at once | `RoomNight` lock per room per night (unique index) |
| Back-to-back stays blocked | Check-out day no longer counts as booked |
| New Pay Now lost payments from an older tab | Every order kept in `paymentOrders` |
| Paid twice / paid after cancel / dates lost | Automatic refund (`extraRefunds`) |
| Missing statuses (expired, user dropped, refunds) | Added to the booking model |
| Client hard-coded to production | `VITE_CASHFREE_MODE` |
| No cancellation | `POST /api/bookings/:id/cancel` with policy-based Cashfree refund |
| No phone = no payment | Guest can enter a mobile number at Pay Now |
| Commission not tracked | `commissionPct` saved on each paid booking |
