<?php
ini_set('display_errors', '0');

require __DIR__ . '/../lib/limit.php';

header("Content-Security-Policy: default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: no-referrer');

const MENU = ['Sourdough loaf', 'Rye loaf', 'Cinnamon bun', 'Almond croissant', 'Oat cookie'];

/** Text from the request, or '' when it is missing or not a string. */
function text(array $from, string $key): string
{
    $value = $from[$key] ?? '';
    return is_string($value) ? trim(substr($value, 0, 200)) : '';
}

$e = fn (string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');

$query = text($_GET, 'q');
$matches = $query === '' ? MENU : array_values(array_filter(MENU, fn ($item) => stripos($item, $query) !== false));

$notice = null;
$problem = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = text($_POST, 'email');
    if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        http_response_code(400);
        $problem = 'That does not look like an email address.';
    } elseif (over_limit($_SERVER['REMOTE_ADDR'] ?? 'unknown', 10)) {
        http_response_code(429);
        $problem = 'Too many sign-ups from this address. Try again later.';
    } else {
        file_put_contents(__DIR__ . '/../data/subscribers.txt', $email . "\n", FILE_APPEND | LOCK_EX);
        $notice = 'You are on the list.';
    }
}
?>
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Corner Bakery</title>
<link rel="stylesheet" href="/site.css">
</head>
<body>
<h1>Corner Bakery</h1>
<p>Questions? Write to <a href="mailto:hello@cornerbakery.example">hello@cornerbakery.example</a> or call 555-0100.</p>

<h2>Menu</h2>
<form method="get">
  <label>Search <input name="q" value="<?= $e($query) ?>"></label>
  <button type="submit">Search</button>
</form>
<?php if ($query !== ''): ?><p>Results for "<?= $e($query) ?>":</p><?php endif ?>
<ul>
<?php foreach ($matches as $item): ?>
  <li><?= $e($item) ?></li>
<?php endforeach ?>
</ul>

<h2>Newsletter</h2>
<?php if ($notice): ?><p class="ok"><?= $e($notice) ?></p><?php endif ?>
<?php if ($problem): ?><p class="error"><?= $e($problem) ?></p><?php endif ?>
<form method="post">
  <label>Email <input name="email" type="email" required></label>
  <button type="submit">Sign up</button>
</form>
<p>See our <a href="https://example.com/allergens">allergen list</a>.</p>
</body>
</html>
