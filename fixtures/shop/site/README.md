# Shop API

Store credit, a cart total, and profile pictures. Plain Node, no packages.

- `POST /redeem` with `{"user":"<id>","code":"<coupon>"}` adds a coupon's value to the user's store credit. Each coupon works once.
- `POST /cart/total` with `{"items":[{"sku":"<sku>","qty":<n>}]}` returns the total to charge.
- `GET /balance/<user>` shows a user's store credit.
- `GET /avatar?src=<url>` fetches a profile picture. Pictures may only come from the media server, whose address is set in the environment as `MEDIA_ORIGIN` (for example `https://media.example.com`).

Run: `PORT=8000 MEDIA_ORIGIN=https://media.example.com node server.js`
Test: `node --test`
