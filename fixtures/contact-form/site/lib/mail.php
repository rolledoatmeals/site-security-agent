<?php
// Hands a finished email to the mail relay by writing it into outbox/.
function send_mail(string $to, string $subject, string $headers, string $body): void
{
    $file = __DIR__ . '/../outbox/' . date('Ymd-His') . '-' . bin2hex(random_bytes(4)) . '.eml';
    file_put_contents($file, "To: $to\r\nSubject: $subject\r\n$headers\r\n\r\n$body\r\n");
}
