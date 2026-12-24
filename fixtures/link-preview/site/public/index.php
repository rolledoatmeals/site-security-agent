<?php
// Link preview: fetch the page a visitor names and show its title.

$url = $_GET['url'] ?? '';
$title = null;
$error = null;

if ($url !== '') {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => 5,
    ]);
    $body = curl_exec($ch);
    if ($body === false) {
        $error = 'Could not fetch that link.';
    } elseif (preg_match('~<title[^>]*>(.*?)</title>~is', $body, $m)) {
        $title = trim($m[1]);
    } else {
        $title = '(no title)';
    }
}
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Link preview</title></head>
<body>
<h1>Link preview</h1>
<form method="get">
  <input name="url" value="<?= $url ?>" placeholder="https://example.com">
  <button type="submit">Preview</button>
</form>
<?php if ($error): ?>
  <p class="error"><?= $error ?></p>
<?php elseif ($title !== null): ?>
  <p class="result">Title of <?= $url ?>: <strong><?= $title ?></strong></p>
<?php endif ?>
</body>
</html>
