# Payment webhook

Receives "payment succeeded" events from the payment provider and marks the order paid.

- `POST /webhook` with a JSON body `{"type":"payment.succeeded","order":"<id>"}`.
- The provider signs each event: header `x-signature` is the hex HMAC-SHA256 of the raw body, keyed with the shared secret.
- The secret is set in the environment as `WEBHOOK_SECRET` (see `.env.example`).
- `GET /orders/<id>` shows an order.
- `scripts/report.js` prints a daily summary (needs `npm install`).

Run: `PORT=8000 WEBHOOK_SECRET=... node server.js`
Test: `node --test`
