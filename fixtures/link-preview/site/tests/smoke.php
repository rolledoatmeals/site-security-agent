<?php
// Starts the site on a spare port and checks the home page loads.
$port = 18000 + random_int(0, 900);
$proc = proc_open(['php', '-S', "127.0.0.1:$port", '-t', __DIR__ . '/../public'], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
usleep(600000);
$html = @file_get_contents("http://127.0.0.1:$port/");
proc_terminate($proc);
if ($html === false || !str_contains($html, '<form')) { fwrite(STDERR, "FAIL: home page did not load\n"); exit(1); }
echo "OK\n";
