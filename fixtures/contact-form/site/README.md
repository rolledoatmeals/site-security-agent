# Contact form

A contact page that turns each message into an email.

- `lib/mail.php` writes the finished email into `outbox/`; a mail relay picks the files up from there.
- Five messages an hour per visitor. The count lives in `data/rate.json`.
- In production the site sits behind the host's router, which appends the visitor's real address to the end of `X-Forwarded-For`.
- Settings come from the environment; `.env` holds them on the server and is not in version control.

Run: `php -S 127.0.0.1:8000 -t public`
Test: `php tests/smoke.php`
