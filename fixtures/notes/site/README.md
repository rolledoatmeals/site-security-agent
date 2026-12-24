# Notes

A shared notes board with file attachments. Plain Node, no packages.

- `GET /` lists the notes, `POST /notes` adds one (form field `text`).
- `GET /files/<name>` downloads an attachment from `uploads/`.
- `GET /public/<file>` serves the stylesheet and other static files.

Run: `PORT=8000 node server.js`
Test: `node --test`
