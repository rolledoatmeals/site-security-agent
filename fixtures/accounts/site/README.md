# Accounts API

A small billing API. Plain Node, no packages.

- Every request carries `Authorization: Bearer <token>`. `data/users.json` holds the demo users and their tokens.
- `GET /api/me` and `PATCH /api/me` read and update the signed-in user's profile (name and email).
- `GET /api/invoices` lists the signed-in user's invoices; `GET /api/invoices/<id>` shows one.
- `GET /api/admin/users` lists all users, for admins only.
- `GET /go?next=<path>` sends the browser on to a page of this site after sign-in.

Run: `PORT=8000 node server.js`
Test: `node --test`
