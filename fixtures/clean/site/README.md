# Bakery site

A small brochure site with a menu search and a newsletter sign-up.

- Sign-ups are appended to `data/subscribers.txt`, ten an hour per visitor at most.
- The site is served directly, with no proxy in front, so the visitor's address is the connection's address.
- The contact address on the page is the shop's public one.

Run: `php -S 127.0.0.1:8000 -t public`
Test: `php tests/smoke.php`
