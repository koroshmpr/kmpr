<?php
/**
 * «حکم»: server rules without a browser. Run from themes/kmpr:
 *   sh ../../tools/accounts-qc/wp.sh 'require WP_CONTENT_DIR . "/tools/game-qc/new-games/hokm-rules.php";'
 * 1) thousands of two-player rounds with random legal moves + wrong moves (strict turns, leaks, time limit), 2) bot-only matches of
 * three and four + the end of a round for three, 3) tables of four and three over the REST routes: chairs, start, leaks, wrong
 * moves, leaving, 30 s away, coming back, late friend, rematch. Cleans up after itself.
 * HOKM_DUMP=<file>: writes bot decisions for the comparison with the JS bot (hokm.test.js --rules).
 */
$fails = 0;
$ok = function ($c, $label, $extra = '') use (&$fails) {
    $fails += $c ? 0 : 1;
    echo ($c ? 'PASS ' : 'FAIL ') . $label . ($extra !== '' ? " — $extra" : '') . "\n";
    return $c;
};
$err = fn($x) => is_wp_error($x) ? $x->get_error_code() : '';
/** Cards in a view that this seat must not see. */
$leak = function ($s, $seat) {
    $v = kmpr_hokm_view($s, $seat);
    $may = array_merge($s['hands'][$seat], $s['plays'], $s['cut'], $s['lr']['plays'] ?? array());
    $n = array_merge($v['hand'], $v['plays']);
    $bad = array_diff($n, $may);
    $keys = array_diff(array_keys($v), array('n', 'm', 'target', 'pts', 'round', 'cut', 'hakem', 'trump', 'ph', 'turn', 'won', 'plays', 'lr', 'winner', 'over', 'series', 'forfeit', 'hand', 'cnt', 'burnt', 'acts', 'up', 'saw', 'dl', 'dt', 'lay', 'kp', 'pk'));
    if ($s['n'] === 2) {
        // the open card: only the top one of the pile, only for the seat in turn; `saw` = my own last turn, nothing of the other
        if ($v['up'] !== null && ($s['ph'] !== 'draw' || $s['turn'] !== $seat || $v['up'] !== $s['pile'][2 * count($s['acts'])])) {
            $bad[] = 'up';
        }
        if ($v['saw'] !== null && (!in_array($v['saw'][2], $s['dead'][$seat], true) || $v['saw'] !== $s['saw'][$seat])) {
            $bad[] = 'saw';
        }
        $other = array_merge($s['hands'][1 - $seat], $s['dead'][1 - $seat]);
        if (array_intersect(array_merge($v['hand'], $v['saw'] ? array_slice($v['saw'], 1) : array(), $v['up'] === null ? array() : array($v['up'])), $other)) {
            $bad[] = 'other';
        }
    }
    return $bad || $keys;
};

/* ---------- 1) two players ---------- */
$rounds = $matches = $wrong = $leaks = $badWrong = $strict = 0;
$hakemStart = array(0, 0);
$pts = array();
$t0 = microtime(true);
for ($g = 0; $g < 400; $g++) {
    $s = json_decode(wp_json_encode(kmpr_room_hokm_init(array('best_of' => array(3, 5, 7, 99)[$g % 4]))), true);
    $hakemStart[$s['hakem']]++;
    $lastRound = 1;
    $guard = 0;
    while (empty($s['over']) && $guard++ < 3000) {
        $seat = $s['turn'] >= 0 ? $s['turn'] : random_int(0, 1);
        $h = $s['hands'][$seat];
        $leaks += $leak($s, $seat) || $leak($s, 1 - $seat) ? 1 : 0;
        $try = array();
        if ($s['ph'] === 'trump') {
            $m = array('a' => 'trump', 'c' => random_int(0, 3));
            $try = array(array(1 - $seat, $m), array($seat, array('a' => 'trump', 'c' => 4)), array($seat, array('a' => 'play', 'c' => $h[0])));
        } elseif ($s['ph'] === 'burn') {
            if ($s['burnt'][$seat]) {
                $seat = 1 - $seat;
                $h = $s['hands'][$seat];
            }
            $n = $seat === $s['hakem'] ? 3 : 2;
            $m = array('a' => 'burn', 'c' => array_slice($h, 0, $n));
            $try = array(array($seat, array('a' => 'burn', 'c' => array_slice($h, 0, 5 - $n))), array($seat, array('a' => 'burn', 'c' => array($h[0], $h[0], $h[0]))), array($seat, array('a' => 'burn', 'c' => array_slice($s['pile'], 0, $n))), array($seat, array('a' => 'keep', 'k' => 0)));
        } elseif ($s['ph'] === 'draw') {
            $k = count($s['acts']);
            $strict += $seat === ($k % 2 ? 1 - $s['hakem'] : $s['hakem']) && count($s['pile']) === 42 ? 0 : 1;
            $m = array('a' => random_int(0, 1) ? 'keep' : 'pass', 'k' => $k);
            $up = kmpr_hokm_view($s, $seat)['up'];
            $try = array(array(1 - $seat, $m), array($seat, array('a' => 'keep', 'k' => $k - 1)), array($seat, array('a' => 'keep')), array($seat, array('a' => 'play', 'c' => $h[0])), array(1 - $seat, array('a' => 'burn', 'c' => array_slice($s['hands'][1 - $seat], 0, 2))));
        } else {
            $legal = kmpr_hokm_legal($h, kmpr_hokm_trick($s));
            $m = array('a' => 'play', 'c' => $legal[array_rand($legal)]);
            $try = array(array(1 - $seat, array('a' => 'play', 'c' => $s['hands'][1 - $seat][0] ?? 99)), array($seat, array('a' => 'play', 'c' => $s['hands'][1 - $seat][0] ?? 99)), array($seat, array('a' => 'play')));
            if ($no = array_diff($h, $legal)) {
                $try[] = array($seat, array('a' => 'play', 'c' => reset($no)));
            }
        }
        foreach ($try as $x) {
            $wrong++;
            $badWrong += is_wp_error(kmpr_room_hokm_move($s, $x[0], $x[1])) ? 0 : 1;
        }
        $was = $s;
        $s = kmpr_room_hokm_move($s, $seat, $m);
        if (is_wp_error($s)) {
            $ok(false, 'legal move refused', $s->get_error_message() . wp_json_encode($m));
            break 2;
        }
        if ($m['a'] === 'keep' || $m['a'] === 'pass') {
            $sw = $s['saw'][$seat];
            if (($m['a'] === 'keep') !== ($sw[1] === $up) || ($m['a'] === 'pass') !== ($sw[2] === $up) || !in_array($sw[1], $s['hands'][$seat], true) || in_array($sw[2], $s['hands'][$seat], true) || end($s['acts']) !== $sw[0]) {
                $ok(false, 'draw gave the wrong card');
            }
        }
        if ($was['ph'] === 'draw' && $s['ph'] === 'play' && (count($s['hands'][0]) !== 13 || count($s['hands'][1]) !== 13 || array_intersect($s['hands'][0], $s['hands'][1]) || $s['turn'] !== $s['hakem'] || $s['pile'] || count($s['acts']) !== 21 || count($s['dead'][$s['hakem']]) !== 14 || count($s['dead'][1 - $s['hakem']]) !== 12)) {
            $ok(false, 'deal does not end in 13 + 13');
        }
        $s = json_decode(wp_json_encode($s), true); // as stored
        if ($s['lr'] && ($s['round'] !== $lastRound || $s['over'])) {
            $lr = $s['lr'];
            $lastRound = $s['round'];
            $rounds++;
            $kot = min($lr['won']) === 0;
            $want = $kot ? ($lr['w'] === $lr['hakem'] ? 2 : 3) : 1;
            $pts[$lr['pts']] = ($pts[$lr['pts']] ?? 0) + 1;
            if (max($lr['won']) !== 7 || $lr['pts'] !== $want || $s['hakem'] !== $lr['w'] || $lr['tie']) {
                $ok(false, 'round result', wp_json_encode($lr));
            }
        }
    }
    $matches += !empty($s['over']) && $s['pts'][$s['winner']] >= $s['target'] && $s['pts'][1 - $s['winner']] < $s['target'] ? 1 : 0;
}
$ok($matches === 400, "two players: 400 matches finished ($rounds rounds, points " . wp_json_encode($pts) . ')', round(microtime(true) - $t0, 1) . ' s');
$ok(!$badWrong, "two players: $wrong wrong moves all refused", $badWrong ? "$badWrong accepted" : '');
$ok(!$leaks, 'two players: a view never holds an unknown card (first, second, burnt)');
$ok(!$strict, 'two players: the hakem draws first, then strictly in turn');
$ok(min($hakemStart) > 130, 'first ace: both seats can become hakem', implode('/', $hakemStart));
$one = kmpr_room_hokm_init(array());
$ok(strlen(wp_json_encode($one)) < 950, 'two players: state is small', strlen(wp_json_encode($one)) . ' bytes');

// nobody answers: the server decides like the bot, step by step, to the end of the match
$s = kmpr_room_hokm_init(array('best_of' => 3));
$ok($s['dl'] - time() > 45 && kmpr_room_hokm_tick($s) === null, 'time limit: nothing happens before the time is up');
$steps = $noDl = 0;
$phases = array();
while (empty($s['over']) && $steps++ < 2000) {
    $phases[$s['ph']] = 1;
    $s['dl'] = time() - 1;
    $n = kmpr_room_hokm_tick($s);
    if (!$n) {
        break;
    }
    $noDl += empty($n['over']) && $n['dl'] <= time() ? 1 : 0;
    $s = $n;
}
$ok(!empty($s['over']) && count($phases) === 4 && !$noDl, 'time limit: a match with nobody there ends by itself', "$steps steps");
$s = kmpr_room_hokm_init(array());
$s['dl'] = time() - 1;
$s = kmpr_room_hokm_tick($s);
$h = $s['hakem'];
$ok($s['ph'] === 'burn' && $s['slow'][$h] === true && $s['dl'] - time() < 15, 'time limit: short for somebody who missed a turn');
$s = kmpr_room_hokm_move($s, $h, array('a' => 'burn', 'c' => array_slice($s['hands'][$h], 0, 3)));
$ok($s['slow'][$h] === false, 'time limit: whoever plays again gets the full time');

$old = array('rv' => 1, 'ph' => 'draw', 'drawn' => array(3, 2)) + kmpr_room_hokm_init(array());
unset($old['acts'], $old['dead']);
$ok(is_array(kmpr_hokm_view($old, 0)) && is_wp_error(kmpr_room_hokm_move($old, 0, array('a' => 'keep', 'k' => 0))) && kmpr_room_hokm_tick($old)['ph'] === 'trump' && kmpr_room_hokm_tick($old)['round'] === 1, 'a room from before the new order: this round is dealt again, no crash');

/* ---------- 2) three and four hands, bots only ---------- */
$dump = array('two' => array(), 'three' => array(), 'four' => array());
foreach (array(3 => 'three', 4 => 'four') as $N => $name) {
    $bad = $rounds = $ties = 0;
    $wins = array_fill(0, $N, 0);
    for ($g = 0; $g < ($N === 3 ? 500 : 150); $g++) {
        $s = kmpr_hokm_match($N, 3);
        $bad += count($s['hands'][0]) !== ($N === 3 ? 17 : 13) || in_array(26, $N === 3 ? array_merge(...$s['hands']) : array(), true) ? 1 : 0;
        for ($i = 0; $i < 3000 && !$s['over']; $i++) {
            if ($s['ph'] === 'play') {
                $seat = $s['turn'];
                list($pl, $vo) = kmpr_hokm_seen($s);
                $t = kmpr_hokm_trick($s);
                $c = $N === 3 ? kmpr_hokm_bot3($s['hands'][$seat], $t, $s['trump'], $pl, $vo, $seat, $s['won'], $s['hakem']) : kmpr_hokm_bot($s['hands'][$seat], $t, $s['trump'], $pl, $vo, $seat);
                $bad += is_wp_error(kmpr_hokm_move($s, $seat, array('a' => 'play', 'c' => $c))) ? 1 : 0;
                if (getenv('HOKM_DUMP') && count($dump[$name]) < 4000) {
                    $dump[$name][] = wp_json_encode(array($s['hands'][$seat], $s['hakem'], $s['plays'], $s['trump'], $seat, $c, $s['won']));
                }
            }
            $r = $s['round'];
            $s = kmpr_hokm_bot_step($s);
            if ($s['round'] !== $r || $s['over']) {
                $rounds++;
                $lr = $s['lr'];
                $ties += $lr['tie'] ? 1 : 0;
                if ($N === 3) {
                    $o = $lr['won'];
                    rsort($o);
                    $want = $lr['tie'] ? $o[0] === 6 && $o[1] === 6 && $lr['won'][$lr['w']] === $o[2] && $o[2] < 6 : $lr['won'][$lr['w']] === 7 && $o[1] < 7 && $lr['kot'] === ($o[1] + $o[2] === 0);
                    $next = $lr['w'] === $lr['hakem'] ? $lr['hakem'] : ($lr['hakem'] + 1) % 3;
                    $bad += $want && $s['hakem'] === $next && $lr['pts'] === ($lr['kot'] ? ($lr['w'] === $lr['hakem'] ? 2 : 3) : 1) ? 0 : 1;
                }
            }
        }
        $bad += $s['over'] ? 0 : 1;
        $wins[$s['winner']]++;
    }
    $ok(!$bad, "$name hands: " . ($N === 3 ? 500 : 150) . " bot matches ($rounds rounds), every card legal, every result right", implode('/', $wins) . ", $ties ties");
}
$cases = array(array(array(7, 5, 3), 0, array(0, 1, false)), array(array(3, 7, 5), 0, array(1, 1, false)), array(array(6, 6, 0), 0, array(2, 1, true)), array(array(6, 6, 5), 1, array(2, 1, true)), array(array(5, 6, 6), 1, array(0, 1, true)), array(array(6, 0, 6), 2, array(1, 1, true)), array(array(7, 0, 0), 0, array(0, 2, false)), array(array(0, 7, 0), 0, array(1, 3, false)), array(array(7, 1, 0), 0, array(0, 1, false)), array(array(6, 5, 5), 0, null), array(array(6, 5, 0), 0, null), array(array(8, 3, 1), 0, array(0, 1, false)));
$wrongCase = 0;
foreach ($cases as list($w, $hk, $want)) {
    $x = kmpr_hokm_result(3, $w, $hk);
    $wrongCase += ($x ? array($x['w'], $x['pts'], $x['tie']) : null) === $want ? 0 : 1;
}
$ok(!$wrongCase, 'three hands: 7 tricks win, two at 6 → the third one, sweep 2 / 3 points, an old round with 8 ends');
/* the card for somebody whose time ran out: last in a trick it is easy to say what is sensible */
$silly = array(2 => 0, 3 => 0, 4 => 0);
$seen = array(2 => 0, 3 => 0, 4 => 0);
for ($g = 0; $g < 240; $g++) {
    $N = 2 + $g % 3;
    $s = $N === 2 ? kmpr_room_hokm_init(array('best_of' => 3)) : kmpr_hokm_match($N, 3);
    for ($i = 0; $i < 400 && !$s['over']; $i++) {
        $t = $s['ph'] === 'play' ? kmpr_hokm_trick($s) : array();
        $seat = $s['turn'];
        $h = $seat >= 0 ? $s['hands'][$seat] : array();
        $was = $s;
        $s = $N === 2 ? kmpr_hokm2_apply($s, $q = $seat < 0 ? ($s['burnt'][0] ? 1 : 0) : $seat, kmpr_hokm_duel_bot($s, $q)) : kmpr_hokm_bot_step($s);
        if (count($t) !== $N - 1 || count($legal = kmpr_hokm_legal($h, $t)) < 2) {
            continue;
        }
        $all = $s['round'] !== $was['round'] || $s['over'] ? $s['lr']['plays'] : $s['plays'];
        $c = end($all);
        $seen[$N]++;
        $wi = kmpr_hokm_winner($t, $was['trump']);
        $beats = fn($x) => kmpr_hokm_beats($x, $t[$wi], $was['trump']);
        $mate = $N === 4 && $wi === 1;
        $lower = array_filter($legal, fn($x) => kmpr_hokm_suit($x) === kmpr_hokm_suit($c) && $x < $c);
        $plain = array_filter($legal, fn($x) => kmpr_hokm_suit($x) !== $was['trump']);
        if ($beats($c)) {
            $silly[$N] += array_filter($lower, $beats) || ($mate && array_filter($legal, fn($x) => !$beats($x))) ? 1 : 0; // dearer than needed, or over the partner
        } else {
            $silly[$N] += ($N !== 3 && !$mate && array_filter($legal, $beats)) || ($plain && kmpr_hokm_suit($c) === $was['trump']) || $lower ? 1 : 0; // given away, a trump for nothing, a high card for nothing
        }
    }
}
$ok(!array_sum($silly), 'the card for a lost turn is sensible (last in ' . implode(' / ', $seen) . ' tricks at 2 / 3 / 4)', wp_json_encode($silly));
/* three hands: the bot knows «two at 6 → the third one» (last in the trick, the leader is $wi) */
$know = array('not the second 6' => 0, 'leaves the trick to the one with 5' => 0, 'stops the 7th' => 0);
$had = $know;
for ($g = 0; $g < 6000; $g++) {
    $d = kmpr_hokm_deck(3);
    $hand = array_slice($d, 0, 4);
    $t = array_slice($d, 4, 2);
    $tr = $g % 4;
    $wi = kmpr_hokm_winner($t, $tr);
    $legal = kmpr_hokm_legal($hand, $t);
    $yes = array_filter($legal, fn($x) => kmpr_hokm_beats($x, $t[$wi], $tr));
    if (!$yes || count($yes) === count($legal)) {
        continue;
    }
    $pl = array_fill(0, 52, false);
    foreach (array_slice($d, 6, 33) as $x) {
        $pl[$x] = true;
    }
    $vo = array_fill(0, 4, array(false, false, false, false));
    // seat 0 is last, seat 1 led, seat 2 second
    foreach (array('not the second 6' => array(5, $wi ? 6 : 2, $wi ? 2 : 6), 'leaves the trick to the one with 5' => array(2, $wi ? 6 : 5, $wi ? 5 : 6), 'stops the 7th' => array(3, $wi ? 4 : 6, $wi ? 6 : 4)) as $k => $w) {
        if ($k === 'not the second 6') { // the trick lies with the one who has 2: my 6th would hand the round to him
            $w = array(5, $wi ? 6 : 2, $wi ? 2 : 6);
        }
        $c = kmpr_hokm_bot3($hand, $t, $tr, $pl, $vo, 0, $w, 1);
        $had[$k]++;
        $know[$k] += in_array($c, $yes, true) === ($k === 'stops the 7th') ? 1 : 0;
    }
}
$ok($know === $had && min($had) > 500, 'three hands: the bot plays for the 6 – 6 rule', wp_json_encode($know));
for ($g = 0; getenv('HOKM_DUMP') && $g < 25; $g++) {
    for ($s = kmpr_room_hokm_init(array('best_of' => 3)); empty($s['over']); ) {
        $seat = $s['turn'] < 0 ? ($s['burnt'][0] ? 1 : 0) : $s['turn'];
        $m = kmpr_hokm_duel_bot($s, $seat);
        if ($s['ph'] !== 'trump') {
            $dump['two'][] = wp_json_encode(array(array('lr' => null) + $s, $seat, $m));
        }
        $s = kmpr_hokm2_apply($s, $seat, $m);
    }
}
if (getenv('HOKM_DUMP')) {
    $dump['ends'] = array(); // every score of three players, for the JS side
    for ($i = 0; $i < 7 * 7 * 7 * 3 * 2; $i++) {
        $w = array($i % 7 + ($i >= 1029 ? 1 : 0), intdiv($i, 7) % 7, intdiv($i, 49) % 7);
        $dump['ends'][] = wp_json_encode(array($w, intdiv($i, 343) % 3, kmpr_hokm_result(3, $w, intdiv($i, 343) % 3)));
    }
    file_put_contents(getenv('HOKM_DUMP'), '{' . implode(',', array_map(fn($k) => '"' . $k . '":[' . implode(',', $dump[$k]) . ']', array_keys($dump))) . '}');
    $dump = array();
}

/* ---------- 3) the table over REST ---------- */
global $wpdb;
$rt = kmpr_games_rooms_table();
$game = (int) get_posts(array('post_type' => 'game', 'meta_key' => 'game_engine', 'meta_value' => 'hokm', 'fields' => 'ids', 'numberposts' => 1))[0];
$pid = fn($i) => 'aaaaaaaa-9999-4999-8999-00000000a00' . $i;
$codes = array();
$call = function ($method, $path, $body = array(), $token = '') {
    $q = new WP_REST_Request($method, '/kmpr/v1/games' . $path);
    foreach ($body as $k => $v) {
        $q->set_param($k, $v);
    }
    $q->set_header('x-room-token', $token);
    $r = rest_do_request($q)->get_data();
    return json_decode(wp_json_encode($r), true);
};
$who = fn($i, $x = array()) => array('game' => $game, 'player_id' => $pid($i), 'nickname' => "QC$i", 'avatar' => 'bot:20') + $x;
$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'"); // own rate counters (local only)
$a = $call('POST', '/hokm4', $who(1, array('options' => array('best_of' => 5))));
$code = $a['code'];
$codes[] = $code;
$mv = fn($p, $m) => $call('POST', "/hokm4/$code/move", array('move' => $m), $p['token']);
$get = fn($p, $v = 0) => $call('GET', "/hokm4/$code", array('v' => $v), $p['token']);
$ok(!empty($a['ok']) && $a['state']['ph'] === 'lobby' && $a['host'] && $a['state']['target'] === 5, 'table: created');
$ok($mv($a, array('a' => 'start'))['code'] === 'few', 'table: one person cannot start');
$b = $call('POST', "/hokm4/$code/join", $who(2));
$ok($b['seat'] === 2 && count($b['players']) === 2, 'table: the first friend sits as partner');
$ok($call('POST', "/rooms/$code/join", $who(3))['ok'] === false, 'table: the generic 2-seat route refuses it');
$ok($call('GET', "/rooms/$code")['state'] === null, 'table: generic look shows no state');
$ok($call('POST', "/rooms/$code/leave", array(), $b['token'])['ok'] === false, 'table: generic actions refuse it');
$ok($mv($b, array('a' => 'seat', 'c' => 0))['ok'] === false && $mv($b, array('a' => 'seat', 'c' => 1))['seat'] === 1, 'table: only an empty chair can be taken');
$ok($mv($b, array('a' => 'start'))['code'] === 'host' && $mv($b, array('a' => 'opts', 'target' => 3))['code'] === 'host', 'table: only the host starts and sets');
$ok($mv($a, array('a' => 'opts', 'target' => 4))['ok'] === false && $mv($a, array('a' => 'opts', 'target' => 3))['state']['target'] === 3, 'table: target 3 / 5 / 7 only');
$x = $mv($a, array('a' => 'mix'));
$ok(array_column($x['players'], 'seat') === array(0, 2), 'table: «mix» moves the others round');
$ok(empty($call('GET', "/hokm4/$code", array(), 'nope')['ok']), 'table: nothing without a token');
$a = $mv($a, array('a' => 'start')) + $a;
$ok($a['state']['ph'] !== 'lobby' && $a['state']['n'] === 4, 'table: starts with two people');
$raw = fn() => kmpr_room_get($code);
$sneak = 0;
$refused = $tries = 0;
$pl = array(0 => $a, 2 => $b);
for ($i = 0; $i < 900; $i++) {
    $r = $raw();
    $s = $r['state'];
    if ($s['over'] || $i > 700) {
        break;
    }
    foreach ($pl as $seat => $p) {
        $v = $get($p)['state'];
        $may = array_merge($s['hands'][$seat], $s['plays'], $s['cut'], $s['lr']['plays'] ?? array());
        $sneak += array_diff(array_merge($v['hand'], $v['plays'], $v['lr']['plays'] ?? array()), $may) || isset($v['hands']) || isset($v['pile']) || count($v['hand']) > 13 || ($v['ph'] === 'trump' && count($v['hand']) !== 5) ? 1 : 0;
    }
    $t = $s['turn'];
    if (!isset($pl[$t])) {
        $ok(false, 'table: waits for a bot');
        break;
    }
    $h = $s['hands'][$t];
    $o = $t ? 0 : 2;
    foreach (array(array($o, array('a' => $s['ph'], 'c' => $s['ph'] === 'trump' ? 1 : $s['hands'][$o][0] ?? 99)), array($t, array('a' => 'play', 'c' => $s['hands'][1][0] ?? 99)), array($t, array('a' => 'trump', 'c' => 9)), array($t, array('a' => 'burn', 'c' => array()))) as $w) {
        $tries++;
        $refused += $mv($pl[$w[0]], $w[1])['ok'] ? 0 : 1;
    }
    $res = $mv($pl[$t], $s['ph'] === 'trump' ? array('a' => 'trump', 'c' => 1) : array('a' => 'play', 'c' => kmpr_hokm_legal($h, kmpr_hokm_trick($s))[0]));
    if (empty($res['ok'])) {
        $ok(false, 'table: legal move refused', wp_json_encode($res));
        break;
    }
}
$r = $raw();
$ok($r['state']['over'] && $r['status'] === 'finished', 'table: whole match, 2 people + 2 bots', 'points ' . implode(':', $r['state']['pts']) . ", $i human moves");
$ok($refused === $tries, "table: $tries wrong moves refused", (string) ($tries - $refused));
$ok(!$sneak, 'table: no foreign card in any answer');
$ok(strlen(wp_json_encode($r['state'])) < 1500, 'table: state is small', strlen(wp_json_encode($r['state'])) . ' bytes');
// rematch: back to the lobby, then a public look, late friend, leaving, away, returning
$ok($mv($b, array('a' => 'again'))['state']['ph'] === 'lobby' && $raw()['status'] === 'waiting', 'table: rematch returns to the lobby');
$a = $mv($a, array('a' => 'start')) + $a;
$c = $call('POST', "/hokm4/$code/join", $who(3));
$ok(!empty($c['ok']) && $c['seat'] === 1, 'table: a late friend takes over a bot chair');
$call('POST', "/hokm4/$code/leave", array(), $c['token']);
$ok($raw()['status'] === 'playing' && $raw()['state']['turn'] !== 1, 'table: after leaving the bot plays that chair');
$back = $call('POST', "/hokm4/$code/join", $who(3));
$ok(!empty($back['ok']) && $back['seat'] === 1, 'table: the one who left can come back');
$call('POST', "/hokm4/$code/leave", array(), $back['token']);
// b (seat 2) goes silent: make the heartbeat and the join time old
$old = function ($i) use ($wpdb, $rt, $raw) {
    $r = $raw();
    foreach ($r['players'] as $k => $p) {
        $r['players'][$k]['j'] = $p['i'] === $i ? time() - 99 : $p['j'];
    }
    $wpdb->update($rt, array('players' => wp_json_encode($r['players'])), array('id' => $r['id']));
    $wpdb->update(kmpr_nq_seen_table(), array('t' => time() - 31), array('room_id' => $r['id'], 'seat' => $i));
};
$bot2 = 0;
for ($i = 0; $i < 12; $i++) {
    $old(1);
    $v = $get($a);
    $s = $raw()['state'];
    if ($s['over'] || $s['turn'] !== 0) {
        $bot2 = -99;
        break;
    }
    $mv($a, $s['ph'] === 'trump' ? array('a' => 'trump', 'c' => 1) : array('a' => 'play', 'c' => kmpr_hokm_legal($s['hands'][0], kmpr_hokm_trick($s))[0]));
    $bot2++;
}
$ok($bot2 === 12, 'table: 31 s away → the bot plays for them, the game goes on');
$get($b);
for ($i = 0; $i < 6 && $raw()['state']['turn'] === 0; $i++) {
    $s = $raw()['state'];
    $mv($a, $s['ph'] === 'trump' ? array('a' => 'trump', 'c' => 1) : array('a' => 'play', 'c' => kmpr_hokm_legal($s['hands'][0], kmpr_hokm_trick($s))[0]));
}
$ok($raw()['state']['turn'] === 2, 'table: back again → it is their own turn');
// b is here but never answers: the clock runs out
$r = $raw();
$r['state']['dl'] = time() - 1;
$wpdb->update($rt, array('state' => wp_json_encode($r['state'])), array('id' => $r['id']));
$get($b);
$ok($raw()['players'][1]['auto'] === false && $raw()['players'][1]['miss'] === 1 && array($raw()['state']['round'], $raw()['state']['ph'], $raw()['state']['plays']) !== array($r['state']['round'], $r['state']['ph'], $r['state']['plays']), 'table: silent for 40 s → that turn is played by the bot');
$put = function ($fn) use ($raw, $wpdb, $rt) {
    $r = $fn($raw());
    $wpdb->update($rt, array('state' => wp_json_encode($r['state']), 'players' => wp_json_encode($r['players'])), array('id' => $r['id']));
};
$turnOf2 = function () use ($raw, $mv, $a) {
    for ($i = 0; $i < 8 && $raw()['state']['turn'] === 0; $i++) {
        $s = $raw()['state'];
        $mv($a, $s['ph'] === 'trump' ? array('a' => 'trump', 'c' => 1) : array('a' => 'play', 'c' => kmpr_hokm_legal($s['hands'][0], kmpr_hokm_trick($s))[0]));
    }
    return $raw()['state'];
};
$s = $turnOf2();
$v = $get($b)['state'];
$ok($s['turn'] === 2 && $s['dt'] === 6 && $v['dt'] === 6 && $v['dl'] > time() && $get($a)['state']['dl'] === $v['dl'], 'table: the next turn of somebody who was away is short, everybody sees the same clock');
$mv($b, $s['ph'] === 'trump' ? array('a' => 'trump', 'c' => 1) : array('a' => 'play', 'c' => kmpr_hokm_legal($s['hands'][2], kmpr_hokm_trick($s))[0]));
$s = $turnOf2();
$ok($raw()['players'][1]['miss'] === 0 && $s['dt'] === 40, 'table: after a card of their own the full time again');
for ($i = 0; $i < 2; $i++) {
    $turnOf2();
    $put(function ($r) { $r['state']['dl'] = time() - 1; return $r; });
    $get($a);
}
$ok($raw()['players'][1]['auto'] === true, 'table: silent twice → the bot plays on for them');
$mv($b, array('a' => 'back'));
$ok($raw()['players'][1]['auto'] === false && $raw()['players'][1]['miss'] === 0, 'table: «back» takes the chair again');

/* who keeps the won tricks (a = seat 0, b = seat 2 are partners against two robots) */
$fresh = function ($turn, $won = array(1, 1)) use ($put) {
    $put(function ($r) use ($turn, $won) {
        $s = kmpr_hokm_set_trump(kmpr_hokm_deal(array('hakem' => 0, 'over' => false, 'pts' => array(0, 0)) + $r['state']), 1);
        $s['turn'] = $turn;
        $s['won'] = $won;
        $s['kp']['by'][1] = 1;
        $s['dl'] = time() + 40;
        $s['lay'] = $s['lt'] = $s['pk'] = $s['pt'] = null;
        $r['state'] = array_filter($s, fn($x) => $x !== null);
        return $r;
    });
};
$fresh(0);
$ok($raw()['state']['kp']['by'] === array(2, 1), 'keeper: the partner of the hakem from the start');
$t = kmpr_hokm_deal(array('hakem' => 1) + $raw()['state']);
$t = kmpr_hokm_set_trump($t, 0);
$n = 0;
while (!$t['won'][0] && $n++ < 60) {
    $w = $t;
    $t = kmpr_hokm_bot_step($t);
}
$ok($t['round'] !== $w['round'] || ($t['kp']['by'][0] === $t['turn'] && $t['kp']['by'][1] === 3), 'keeper: the other side: whoever takes its first trick');
$v0 = $raw()['version'];
$dl = $raw()['state']['dl'];
$ok($mv($a, array('a' => 'lay', 'w' => 3))['code'] === 'keeper' && $mv($b, array('a' => 'lay', 'w' => 9))['ok'] && ($raw()['state']['lay'][2] ?? 0) === 0, 'arrangement: the partner who does not keep them cannot, nor an unknown one');
$ok($mv($b, array('a' => 'lay', 'w' => 3))['ok'] && $get($a)['state']['lay'][2] === 3 && $mv($b, array('a' => 'lay', 'w' => 4))['ok'] && $raw()['state']['lay'][2] === 3, 'arrangement: everybody sees the choice of the keeper, one change in 3 s');
$ok($call('POST', "/hokm4/$code/move", array('move' => array('a' => 'lay', 'w' => 1)), 'nope')['code'] === 'auth', 'arrangement: not for a stranger');
$ok($raw()['state']['dl'] === $dl && $raw()['state']['turn'] === 0, 'arrangement: clock and turn stay as they were');
$ok($mv($b, array('a' => 'ask'))['ok'] === false, 'keeper: not while the partner has to think');
$ok($mv($a, array('a' => 'ask'))['state']['kp']['ask'][0] === 0 && $get($b)['state']['kp']['ask'][0] === 0, 'keeper: the request reaches the partner');
$other = kmpr_hokm_view($raw()['state'], 1);
$ok($other['kp']['ask'] === null, 'keeper: the others are not told of it');
$ok($mv($a, array('a' => 'ask'))['ok'] === false && $mv($a, array('a' => 'yes'))['ok'] === false, 'keeper: one request at a time, nobody answers himself');
$x = $mv($b, array('a' => 'yes'));
$ok($x['state']['kp']['by'][0] === 0 && $x['state']['kp']['mv'] === 1 && $x['state']['won'] === array(1, 1) && $mv($a, array('a' => 'lay', 'w' => 5))['ok'] && $get($b)['state']['lay'][0] === 5, 'keeper: «باشه» moves them, the score stays, the new keeper arranges');
$ok($mv($a, array('a' => 'ask'))['ok'] === false && $get($a)['state']['kp']['by'][0] === 0, 'keeper: a second change in the same hand is refused, a new look shows the same keeper');
$fresh(0);
$mv($a, array('a' => 'ask'));
$x = $mv($b, array('a' => 'no'));
$ok($x['state']['kp']['by'][0] === 2 && $x['state']['kp']['mv'] === 2 && $mv($a, array('a' => 'ask'))['ok'] === false, 'keeper: after «نه» no new request in this hand');
$fresh(0);
$mv($a, array('a' => 'ask'));
$put(function ($r) { $r['state']['kp']['ask'][0][1] = time() - 1; return $r; });
$late = $mv($b, array('a' => 'yes'));
$x = $get($a)['state']['kp'];
$ok($late['ok'] === false && $x['ask'] === null && $x['mv'] === 2 && $x['by'][0] === 2, 'keeper: no answer in time = no');
$fresh(0);
$mv($a, array('a' => 'ask'));
$old(1);
$x = $get($a)['state']['kp'];
$ok($x['by'][0] === 0 && $x['mv'] === 1, 'keeper: the partner goes away while asked → the robot in the chair says yes');
$get($b);
$fresh(0, array(0, 1));
$ok($mv($a, array('a' => 'ask'))['ok'] === false, 'keeper: nothing to ask for without a trick');
$fresh(0);
$ok($mv($a, array('a' => 'peek', 'c' => 1))['ok'] && $raw()['state']['pk'][1] === 1 && !isset($get($b)['state']['pk']) && $mv($a, array('a' => 'peek', 'c' => 3))['ok'] && $raw()['state']['pk'][3] === 0 && $mv($b, array('a' => 'peek', 'c' => 0))['ok'] === false, 'a finger near the tricks: the owner learns it, once in 20 s, never between partners');
foreach (array($a, $b) as $p) {
    $call('POST', "/hokm4/$code/leave", array(), $p['token']);
}
$ok($raw()['status'] === 'closed', 'table: closed when everybody left');
// lobby, quick match and the separation from two-player rooms
$q1 = $call('POST', '/hokm4/quick', $who(1));
$codes[] = $q1['code'];
$d1 = $call('POST', '/rooms/quick', $who(4));
$codes[] = $d1['code'];
$ok($d1['engine'] === 'hokm' && $d1['matched'] === false, 'quick match for two never lands on a table');
// a table of three
$t3 = $call('POST', '/hokm3', $who(1, array('options' => array('best_of' => 3))));
$codes[] = $c3 = $t3['code'];
$u3 = $call('POST', "/hokm3/$c3/join", $who(2));
$ok($t3['engine'] === 'hokm3' && $u3['seat'] === 1 && $call('POST', "/hokm4/$c3/join", $who(3))['ok'] === false && $call('POST', "/rooms/$c3/join", $who(3))['ok'] === false, 'three: own kind of table, the other routes refuse it');
$m3 = fn($p, $m) => $call('POST', "/hokm3/$c3/move", array('move' => $m), $p['token']);
$ok($m3($u3, array('a' => 'seat', 'c' => 3))['ok'] === false && $m3($u3, array('a' => 'seat', 'c' => 2))['seat'] === 2 && $m3($t3, array('a' => 'mix'))['ok'] === false, 'three: chairs 0 to 2, nobody to mix');
$t3 = $m3($t3, array('a' => 'start')) + $t3;
$sneak = $refused = $tries = 0;
$pl = array(0 => $t3, 2 => $u3);
for ($i = 0; $i < 900 && !kmpr_room_get($c3)['state']['over']; $i++) {
    $s = kmpr_room_get($c3)['state'];
    foreach ($pl as $seat => $p) {
        $v = $call('GET', "/hokm3/$c3", array('v' => 0), $p['token'])['state'];
        $sneak += array_diff(array_merge($v['hand'], $v['plays'], $v['lr']['plays'] ?? array()), array_merge($s['hands'][$seat], $s['plays'], $s['cut'], $s['lr']['plays'] ?? array())) || isset($v['hands']) || count($v['hand']) > 17 || ($v['ph'] === 'trump' && count($v['hand']) !== 5) ? 1 : 0;
    }
    $t = $s['turn'];
    if (!isset($pl[$t])) {
        $ok(false, 'three: waits for a bot');
        break;
    }
    $tries++;
    $refused += $m3($pl[2 - $t], array('a' => $s['ph'], 'c' => $s['ph'] === 'trump' ? 1 : $s['hands'][2 - $t][0] ?? 0))['ok'] ? 0 : 1;
    if (empty($m3($pl[$t], $s['ph'] === 'trump' ? array('a' => 'trump', 'c' => 1) : array('a' => 'play', 'c' => kmpr_hokm_legal($s['hands'][$t], kmpr_hokm_trick($s))[0]))['ok'])) {
        $ok(false, 'three: legal move refused');
        break;
    }
}
$r = kmpr_room_get($c3);
$ok($r['state']['over'] && count($r['state']['pts']) === 3 && max($r['state']['pts']) >= 3, 'three: whole match, 2 people + 1 bot', implode(':', $r['state']['pts']) . ", $i moves");
$ok(!$sneak && $refused === $tries, "three: no foreign card in any answer, $tries wrong moves refused");
$ok($m3($u3, array('a' => 'again'))['state']['ph'] === 'lobby', 'three: rematch returns to the lobby');
$q3 = $call('POST', '/hokm3/quick', $who(7));
$codes[] = $q3['code'];
$ok($q3['code'] !== $q1['code'] && $q3['engine'] === 'hokm3', 'quick match for three opens its own table');
$list = array_values(array_filter($call('GET', '/rooms/lobby', array('game' => $game))['rooms'], fn($x) => in_array($x['code'], $codes, true)));
$ok(count($list) >= 1 && array_unique(array_column($list, 'engine')) === array('hokm') && in_array('hokm4', array_column($list, 'kind'), true) && in_array('hokm3', array_column($list, 'kind'), true), 'hub lobby lists the tables under the same game');
$q2 = $call('POST', '/hokm4/quick', $who(2));
$ok($q2['code'] === $q1['code'], 'quick match for four finds the open table');
$d2 = $call('POST', '/rooms/quick', $who(5));
$ok($d2['code'] === $d1['code'] && $d2['state']['n'] === 2, 'quick match for two finds the two-player room');
$g2 = $call('GET', "/rooms/{$d1['code']}");
$ok(!isset($g2['state']['hands']) && !isset($g2['state']['pile']) && !isset($g2['state']['hand']), 'two players: look without a token shows no cards', implode(',', array_keys((array) $g2['state'])));
$ok(!array_diff($d2['state']['hand'], $x = kmpr_room_get($d1['code'])['state']['hands'][1]) && !isset($d2['state']['pile']), 'two players: seat 1 gets only its own hand');
// the two-player room over REST: the time runs out while nobody moves
$rm = kmpr_room_get($d1['code']);
$rm['state']['dl'] = time() - 1;
$wpdb->update($rt, array('state' => wp_json_encode($rm['state'])), array('id' => $rm['id']));
$g3 = $call('GET', "/rooms/{$d1['code']}", array('v' => 0), $d1['token']);
$ok($g3['state']['ph'] === 'burn' && $g3['state']['trump'] >= 0 && $g3['state']['dl'] > time(), 'two players: time up → the look of the other one moves the game on');
$code = $q1['code'];
$call('POST', "/hokm4/$code/join", $who(3));
$f = $call('POST', "/hokm4/$code/join", $who(6));
$ok($f['state']['go'] > time() && kmpr_room_get($code)['status'] === 'playing', 'full public table: starts by itself and leaves the lobby list');
// silence at a table of three: naming trump, playing
$s3 = $call('POST', '/hokm3', $who(1));
$codes[] = $c3 = $s3['code'];
$z3 = $call('POST', "/hokm3/$c3/join", $who(2));
$call('POST', "/hokm3/$c3/move", array('move' => array('a' => 'start')), $s3['token']);
$phs = array();
for ($i = 0; $i < 12; $i++) {
    $rm = kmpr_room_get($c3);
    foreach ($rm['players'] as $k => $p) {
        $rm['players'][$k]['auto'] = false;
        $rm['players'][$k]['miss'] = 0;
    }
    $n = count($rm['state']['plays']);
    $phs[$rm['state']['ph']] = 1;
    if (!$i) { // whoever is hakem: a person has to name trump
        $rm['state'] = kmpr_hokm_deal(array('hakem' => 0) + $rm['state']);
        $phs[$rm['state']['ph']] = 1;
    }
    $rm['state']['dl'] = time() - 1;
    $wpdb->update($rt, array('state' => wp_json_encode($rm['state']), 'players' => wp_json_encode($rm['players'])), array('id' => $rm['id']));
    $call('GET', "/hokm3/$c3", array('v' => 0), $z3['token']);
    $now = kmpr_room_get($c3)['state'];
    if ($now['ph'] === $rm['state']['ph'] && count($now['plays']) === $n && $now['round'] === $rm['state']['round']) {
        $phs['stuck'] = 1;
    }
}
$ok(isset($phs['trump'], $phs['play']) && !isset($phs['stuck']), 'three: silence while naming trump and while playing → the game goes on');
$rm = kmpr_room_get($c3);
$rm['state'] = array('won' => array(8, 3, 1), 'plays' => array(), 'ph' => 'play', 'trump' => 1, 'turn' => 0) + $rm['state'];
$rd = $rm['state']['round'];
$wpdb->update($rt, array('state' => wp_json_encode($rm['state'])), array('id' => $rm['id']));
$x = $call('GET', "/hokm3/$c3", array('v' => 0), $z3['token'])['state'];
$ok($x['round'] === $rd + 1 || $x['over'], 'three: an open round with more than 7 tricks is finished at once');
// clean up
$wpdb->query("DELETE FROM {$rt} WHERE code IN ('" . implode("','", array_map('esc_sql', $codes)) . "')");
foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) {
    $wpdb->query("DELETE FROM {$t} WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-00000000a%'");
}
echo $fails ? "\n$fails FAILED\n" : "\nall passed\n";
