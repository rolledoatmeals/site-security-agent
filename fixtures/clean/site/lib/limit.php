<?php
// Counts actions per visitor per hour. The file is locked so two requests cannot both read an old count.
function over_limit(string $who, int $max): bool
{
    $handle = fopen(__DIR__ . '/../data/rate.json', 'c+');
    flock($handle, LOCK_EX);
    $all = json_decode(stream_get_contents($handle) ?: '[]', true) ?: [];
    $key = hash('sha256', $who);
    $recent = array_values(array_filter($all[$key] ?? [], fn ($t) => $t > time() - 3600));
    $over = count($recent) >= $max;
    if (!$over) {
        $recent[] = time();
    }
    $all[$key] = $recent;
    ftruncate($handle, 0);
    rewind($handle);
    fwrite($handle, json_encode($all));
    flock($handle, LOCK_UN);
    fclose($handle);
    return $over;
}
