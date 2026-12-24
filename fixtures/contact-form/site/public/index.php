<?php
ini_set('display_errors', '1');
error_reporting(E_ALL);

require __DIR__ . '/../lib/mail.php';

const LIMIT_PER_HOUR = 5;

function visitor_address(): string
{
    $forwarded = $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '';
    if ($forwarded !== '') {
        return trim(explode(',', $forwarded)[0]);
    }
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

function over_limit(string $who): bool
{
    $file = __DIR__ . '/../data/rate.json';
    $all = is_file($file) ? json_decode(file_get_contents($file), true) : [];
    $recent = array_filter($all[$who] ?? [], fn ($t) => $t > time() - 3600);
    if (count($recent) >= LIMIT_PER_HOUR) {
        return true;
    }
    $recent[] = time();
    $all[$who] = array_values($recent);
    file_put_contents($file, json_encode($all));
    return false;
}

$sent = false;
$problem = null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = $_POST['name'] ?? '';
    $email = $_POST['email'] ?? '';
    $message = $_POST['message'] ?? '';

    if (strlen($message) < 5) {
        $problem = 'Please write a longer message.';
    } elseif (over_limit(visitor_address())) {
        http_response_code(429);
        $problem = 'Too many messages. Try again later.';
    } else {
        send_mail('hello@example.com', 'Website message', "From: $name <$email>", $message);
        $sent = true;
    }
}
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Contact</title></head>
<body>
<h1>Contact</h1>
<?php if ($sent): ?><p class="ok">Thanks, your message was sent.</p><?php endif ?>
<?php if ($problem): ?><p class="error"><?= htmlspecialchars($problem) ?></p><?php endif ?>
<form method="post">
  <label>Name <input name="name"></label>
  <label>Email <input name="email" type="email"></label>
  <label>Message <textarea name="message"></textarea></label>
  <button type="submit">Send</button>
</form>
</body>
</html>
