<?php
/**
 * «منچ» online: server rules without a browser (mench-online.test.js --rules). From themes/kmpr:
 *   sh ../../tools/accounts-qc/wp.sh 'require WP_CONTENT_DIR . "/tools/game-qc/new-games/mench-rules.php";'
 * 1) hundreds of simulated matches, every step checked by a second, plain copy of the rules, 2) the table over REST: chairs,
 * start, wrong moves, double tap, time limit, leaving and return, places after the winner, rematch, lobby. Cleans up after itself.
 * MENCH_DUMP=<file>: writes the states of some matches; the engine in the browser plays them again (mench-online.test.js, part «replay»).
 */
$fails = 0;
$ok = function ($c, $label, $extra = '') use (&$fails) {
    $fails += $c ? 0 : 1;
    echo ($c ? 'PASS ' : 'FAIL ') . $label . ($extra !== '' ? " — $extra" : '') . "\n";
    return $c;
};

/* ---------- 1) rules ---------- */
$SAFE = array(0, 8, 13, 21, 26, 34, 39, 47);
/** Plain second opinion: one event on a state with only tok, turn, dice, six, try, place, seats. */
$ref = function ($r, $c, $goal) use ($SAFE) {
    $pass = function ($r) {
        do {
            $r['turn'] = ($r['turn'] + 1) % 4;
        } while (!in_array($r['turn'], $r['seats'], true) || in_array($r['turn'], $r['place'], true));
        $r['six'] = $r['try'] = $r['dice'] = 0;
        return $r;
    };
    $t = $r['turn'];
    $clear = function ($r, $seat) {
        foreach ($r['tok'][$seat] as $k => $p) {
            $r['tok'][$seat][$k] = $p === 56 ? 56 : -1;
        }
        return $r;
    };
    if ($c === 'm') {
        return $pass($clear($r, $r['place'][0]));
    }
    if (ctype_digit($c)) {
        $v = (int) $c;
        if ($v === 6 && ++$r['six'] === 3) {
            return $pass($r);
        }
        $any = $way = false;
        foreach ($r['tok'][$t] as $p) {
            $any = $any || ($p === -1 && $v === 6) || ($p >= 0 && $p + $v <= 56 && $p !== 56);
            $way = $way || ($p >= 0 && $p < 56);
        }
        if ($any) {
            $r['dice'] = $v;
            return $r;
        }
        return $v !== 6 && ($way || ++$r['try'] >= 3) ? $pass($r) : $r;
    }
    $k = ord($c) - 97;
    $v = $r['dice'];
    $r['dice'] = 0;
    $r['tok'][$t][$k] = $p = $r['tok'][$t][$k] === -1 ? 0 : $r['tok'][$t][$k] + $v;
    $again = $v === 6 || $p === 56;
    $a = ($t * 13 + $p) % 52;
    if ($p < 51 && !in_array($a, $SAFE, true)) {
        foreach ($r['seats'] as $o) {
            foreach ($r['tok'][$o] as $j => $q) {
                if ($o !== $t && $q >= 0 && $q < 51 && ($o * 13 + $q) % 52 === $a) {
                    $r['tok'][$o][$j] = -1;
                    $again = true;
                }
            }
        }
    }
    if (count(array_filter($r['tok'][$t], fn($x) => $x === 56)) >= $goal) {
        $r['place'][] = $t;
        $left = array_values(array_diff($r['seats'], $r['place']));
        if (count($left) === 1) {
            $r['place'][] = $left[0];
            return $r;
        }
        return count($r['place']) === 1 ? $r : $pass($clear($r, $t));
    }
    if (!$again) {
        return $pass($r);
    }
    $r['six'] = $v === 6 ? $r['six'] : 0;
    $r['try'] = 0;
    return $r;
};
$t0 = microtime(true);
$done = $bad = $big = $events = $caps = $burnt = 0;
$dice = array_fill(1, 6, 0);
$wins = $firsts = array(0, 0, 0, 0);
$len = array(2 => array(), 4 => array());
$dump = array();
$sets = array(array(0, 2), array(1, 2), array(0, 1, 3), array(0, 1, 2, 3));
for ($g = 0; $g < 600; $g++) {
    $goal = $g % 3 ? 2 : 4;
    $s = kmpr_mn_new($sets[$g % 4], $goal);
    $r = array('tok' => $s['tok'], 'turn' => $s['turn'], 'dice' => 0, 'six' => 0, 'try' => 0, 'place' => array(), 'seats' => $s['seats']);
    $firsts[$s['turn']]++;
    $steps = array();
    $kept = 0;
    for ($i = 0; $i < 6000; $i++) {
        if ($s['over']) {
            if ($s['more'] || count($s['place']) === count($s['seats'])) {
                break;
            }
            $x = kmpr_mn_more($s);
        } else {
            // pieces chosen by the bot and by chance in turn
            $can = $s['dice'] ? kmpr_mn_legal($s, $s['turn'], $s['dice']) : array();
            $x = $can && $i % 2 ? kmpr_mn_go($s, $can[array_rand($can)]) : kmpr_mn_bot($s);
        }
        $new = substr($x['log'], -($x['n'] - $s['n']));
        $x = json_decode(wp_json_encode($x), true); // as stored
        foreach (str_split($new) as $c) {
            $burnt += $c === '6' && $r['six'] === 2 ? 1 : 0;
            $r = $ref($r, $c, $goal);
            $events++;
            if (ctype_digit($c)) {
                $dice[(int) $c]++;
            }
        }
        foreach (array('tok', 'turn', 'dice', 'six', 'try', 'place') as $key) {
            if (($key === 'turn' || $key === 'six' || $key === 'try') && $x['over']) {
                continue;
            }
            if ($r[$key] !== $x[$key]) {
                $bad++;
                if ($bad < 4) {
                    echo "  differs: $key " . wp_json_encode(array($new, $r[$key], $x[$key])) . "\n";
                }
                break 2;
            }
        }
        $s = $x;
        if ($g < 24 && ($s['n'] - $kept > 40 || $s['over'])) { // steps for the engine in the browser
            $kept = $s['n'];
            $steps[] = $s;
        }
        $big = max($big, strlen(wp_json_encode($s)));
    }
    if ($s['over'] && count($s['place']) === count($s['seats'])) {
        $done++;
        $wins[$s['place'][0]]++;
        $len[$goal][] = $s['n'] / count($s['seats']);
    }
    $caps += array_sum($s['caps']);
    $bad += array_sum($s['caps']) === array_sum($s['lost']) ? 0 : 1;
    if ($g < 24) {
        $dump[] = $steps;
    }
}
$ok($done === 600 && !$bad, "600 matches played to the last place, $events events agree with the second copy of the rules", "$done done, $bad differ, " . round(microtime(true) - $t0, 1) . ' s');
$ok($caps > 500 && $burnt > 20, 'captures and three sixes happened', "$caps / $burnt");
$sum = array_sum($dice);
$chi = array_sum(array_map(fn($n) => ($n - $sum / 6) ** 2 / ($sum / 6), $dice));
$ok($chi < 25, 'the die is fair', "chi² " . round($chi, 1) . " of $sum throws");
$ok($big < 700, 'state is small', "$big bytes");
$ok(min($firsts) > 60, 'every colour may begin', implode('/', $firsts));
$avg = fn($a) => round(array_sum($a) / count($a));
echo "     events per player to the last place: short {$avg($len[2])}, full {$avg($len[4])}\n";
if (getenv('MENCH_DUMP')) {
    file_put_contents(getenv('MENCH_DUMP'), wp_json_encode($dump));
}

/* ---------- 2) the table over REST ---------- */
global $wpdb;
$rt = kmpr_games_rooms_table();
$game = (int) get_posts(array('post_type' => 'game', 'meta_key' => 'game_engine', 'meta_value' => 'mench', 'fields' => 'ids', 'numberposts' => 1))[0];
$pid = fn($i) => 'aaaaaaaa-9999-4999-8999-00000000c00' . $i;
$codes = array();
$call = function ($method, $path, $body = array(), $token = '') {
    $q = new WP_REST_Request($method, '/kmpr/v1/games' . $path);
    foreach ($body as $k => $v) {
        $q->set_param($k, $v);
    }
    $q->set_header('x-room-token', $token);
    return json_decode(wp_json_encode(rest_do_request($q)->get_data()), true);
};
$who = fn($i) => array('game' => $game, 'player_id' => $pid($i), 'nickname' => "QC$i", 'avatar' => 'bot:20');
$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'"); // own rate counters (local only)
$a = $call('POST', '/mench', $who(1));
$code = $a['code'];
$codes[] = $code;
$mv = function ($p, $m) use (&$code, $call) { return $call('POST', "/mench/$code/move", array('move' => $m), $p['token']); };
$get = function ($p, $v = 0) use (&$code, $call) { return $call('GET', "/mench/$code", array('v' => $v), $p['token']); };
$raw = function () use (&$code) { return kmpr_room_get($code); };
$put = function ($state, $players = null) use (&$code, $wpdb, $rt) {
    $r = kmpr_room_get($code);
    $wpdb->update($rt, array('state' => wp_json_encode($state + $r['state']), 'players' => wp_json_encode($players ?: $r['players'])), array('id' => $r['id']));
};
$ok($a['ok'] && $a['state']['ph'] === 'lobby' && $a['host'] && $a['seat'] === 0 && $a['state']['opts'] === array('size' => 4, 'bots' => 0, 'goal' => 4), 'table: created');
$ok($mv($a, array('a' => 'start'))['code'] === 'few', 'table: one person cannot start');
$b = $call('POST', "/mench/$code/join", $who(2));
$ok($b['seat'] === 2 && count($b['players']) === 2, 'table: the second person sits opposite');
$ok(!$call('POST', "/rooms/$code/join", $who(3))['ok'] && !$call('POST', "/rooms/$code/leave", array(), $b['token'])['ok'] && !$call('POST', '/rooms', $who(3))['ok'], 'table: the generic 2-seat routes refuse it');
$ok($call('GET', "/rooms/$code")['state'] === null && !$call('GET', "/mench/$code", array(), 'nope')['ok'] && !$call('GET', "/hokm4/$code", array(), $a['token'])['ok'], 'table: nothing without a token or through another game');
$ok(!$mv($b, array('a' => 'seat', 'c' => 0))['ok'] && !$mv($b, array('a' => 'seat', 'c' => 7))['ok'] && $mv($b, array('a' => 'seat', 'c' => 3))['seat'] === 3, 'table: only a free colour can be taken');
$ok($mv($b, array('a' => 'start'))['code'] === 'host' && $mv($b, array('a' => 'opts', 'size' => 2))['code'] === 'host', 'table: only the host starts and sets');
$ok(!$mv($a, array('a' => 'opts', 'size' => 5))['ok'] && !$mv($a, array('a' => 'opts', 'goal' => 0))['ok'] && $mv($a, array('a' => 'opts', 'size' => 2))['state']['opts']['size'] === 2, 'table: unknown settings are refused');
$ok($call('POST', "/mench/$code/join", $who(3))['code'] === 'full', 'table: a table for two takes two');
$mv($a, array('a' => 'opts', 'size' => 3));
$c = $call('POST', "/mench/$code/join", $who(3));
$ok($c['ok'] && $mv($a, array('a' => 'opts', 'size' => 2))['code'] === 'size', 'table: not smaller than the people at it');
$call('POST', "/mench/$code/leave", array(), $c['token']);
$ok(count($raw()['players']) === 2, 'table: leaving the lobby frees the chair');

/** Two people play on until $stop($state) is true; wrong moves are tried on the way. */
$tries = $refused = $early = 0;
$play = function ($people, $stop, $max = 3000) use ($raw, $mv, $get, &$tries, &$refused, &$early, $ok) {
    for ($i = 0; $i < $max; $i++) {
        $s = $raw()['state'];
        if ($s['over'] || $stop($s)) {
            return $i;
        }
        $me = $people[$s['turn']] ?? null;
        if (!$me) { // bots among themselves make a pause
            $GLOBALS['mn_unwait']();
            $get(reset($people));
            continue;
        }
        $n = $s['n'];
        if ($i % 7 === 0) {
            $o = reset(array_filter($people, fn($p) => $p !== $me));
            $k = $s['dice'] ? array_values(array_diff(range(0, 3), kmpr_mn_legal($s, $s['turn'], $s['dice'])))[0] ?? 9 : 0;
            foreach (array(array($o, array('a' => 'roll', 'n' => $n)), array($me, array('a' => 'roll', 'n' => $n - 1)), array($me, array('a' => 'roll')), array($me, array('a' => 'go', 'k' => $k, 'n' => $n)), array($me, array('a' => 'go', 'k' => 'x', 'n' => $n)), array($me, array('a' => $s['dice'] ? 'roll' : 'go', 'k' => 0, 'n' => $n, 'v' => 6)), array($me, array('a' => 'more')), array($me, array('a' => 'again')), array($me, array('a' => 'seat', 'c' => 1))) as $w) {
                if (!$w[0] || ($w[1]['a'] === 'more')) {
                    continue;
                }
                $tries++;
                $refused += $mv($w[0], $w[1])['ok'] ? 0 : 1;
            }
            // before the throw nothing about it is told, stored or guessable
            $v = $get($me)['state'];
            $early += array_diff(array_keys($v), array('ph', 'm', 'goal', 'seats', 'first', 'turn', 'dice', 'six', 'try', 'tok', 'caps', 'lost', 'place', 'more', 'over', 'n', 'log', 'dl')) || $v['n'] !== $n || $v['dice'] !== $s['dice'] ? 1 : 0;
        }
        $res = $mv($me, $s['dice'] ? array('a' => 'go', 'k' => kmpr_mn_legal($s, $s['turn'], $s['dice'])[0], 'n' => $n) : array('a' => 'roll', 'n' => $n, 'v' => 6, 'dice' => 6));
        if (empty($res['ok'])) {
            $ok(false, 'table: legal move refused', wp_json_encode($res));
            return $i;
        }
    }
    return -1;
};
$GLOBALS['mn_unwait'] = function () use ($put) { $put(array('wt' => 0)); };
// two people, short match
$mv($a, array('a' => 'opts', 'goal' => 2));
$x = $mv($a, array('a' => 'start'));
$ok($x['state']['ph'] === 'play' && $x['state']['seats'] === array(0, 3) && $x['state']['goal'] === 2 && $x['state']['dl'] > time() + 20, 'table: starts with two people, no bots');
$two = array(0 => $a, 3 => $b);
// a double tap is one throw
$s = $raw()['state'];
$me = $two[$s['turn']];
$mv($me, array('a' => 'roll', 'n' => $s['n']));
$ok($mv($me, array('a' => 'roll', 'n' => $s['n']))['ok'] === false, 'table: the second tap of a double tap throws nothing');
$i = $play($two, fn($s) => false);
$r = $raw();
$ok($i > 0 && $r['state']['over'] && $r['status'] === 'finished' && count($r['state']['place']) === 2, 'table: a whole match of two people', "$i human moves");
$ok($refused === $tries, "table: $tries wrong moves refused", (string) ($tries - $refused));
$ok(!$early, 'table: no throw exists before it is asked for');
$xp = array_map(fn($i) => (int) kmpr_game_profile_row($pid($i))['wins'], array(1, 2));
$ok(array_sum($xp) === 1, 'table: one win was counted', implode('/', $xp));
$ok($mv($a, array('a' => 'more'))['ok'] === false, 'table: two players have no lower places');
// three people + a bot: places after the winner
$ok($mv($b, array('a' => 'again'))['state']['ph'] === 'lobby' && $raw()['status'] === 'waiting', 'table: rematch returns to the lobby');
$mv($a, array('a' => 'opts', 'size' => 4, 'bots' => 1));
$c = $call('POST', "/mench/$code/join", $who(3));
$x = $mv($a, array('a' => 'start'));
$ok($x['state']['seats'] === array(0, 1, 2, 3) && count($x['players']) === 3, 'table: three people and a bot');
$people = array();
foreach (array($a, $b, $c) as $p) {
    $people[$get($p)['seat']] = $p;
}
$late = $call('POST', "/mench/$code/join", $who(4));
$ok($late['ok'] && !isset($people[$late['seat']]), 'table: a late friend takes over the bot');
$ok($call('POST', "/mench/$code/join", $who(5))['code'] === 'full', 'table: then it is full');
$call('POST', "/mench/$code/leave", array(), $late['token']);
$s = $raw()['state'];
$ok($raw()['status'] === 'playing', 'table: the game goes on when somebody leaves');
$play($people, fn($s) => false);
$s = $raw()['state'];
$w = $s['place'][0];
$ok($s['over'] && count($s['place']) === 1, 'table: the first one home ends the match');
$xp = $wpdb->get_var("SELECT SUM(wins + losses) FROM " . kmpr_games_players_table() . " WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-00000000c%'");
if (isset($people[$w])) {
    $ok($mv($people[$w], array('a' => 'more'))['ok'] === false, 'table: the winner cannot ask for more');
}
$loser = reset(array_diff_key($people, array($w => 1)));
$x = $mv($loser, array('a' => 'more'));
$ok($x['ok'] && !$x['state']['over'] && $x['status'] === 'playing' && strpos($raw()['state']['log'], 'm') !== false && $x['state']['turn'] !== $w, 'table: the others play on for their places');
$play($people, fn($s) => false);
$s = $raw()['state'];
$ok($s['over'] && (count($s['place']) === 4 || substr($s['log'], -1) === 'x'), 'table: places are played out', implode(',', $s['place']));
$ok($xp === $wpdb->get_var("SELECT SUM(wins + losses) FROM " . kmpr_games_players_table() . " WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-00000000c%'"), 'table: lower places do not count a second match');
// the winner alone: nobody to play for
$mv($a, array('a' => 'again'));
$x = $mv($a, array('a' => 'start'));
$seatA = $get($a)['seat'];
$put(array('place' => array($seatA), 'over' => true, 'tok' => array_replace($x['state']['tok'], array($seatA => array(56, 56, -1, -1)))));
$x = $mv($b, array('a' => 'more'));
$call('POST', "/mench/$code/leave", array(), $b['token']);
$call('POST', "/mench/$code/leave", array(), $c['token']);
$s = $get($a)['state'];
$ok($s['over'] && substr($s['log'], -1) === 'x', 'table: without anybody left to play for a place it stops');

// away, silent, back
$mv($a, array('a' => 'again'));
$b = $call('POST', "/mench/$code/join", $who(2));
$mv($a, array('a' => 'opts', 'size' => 2, 'goal' => 4));
$mv($a, array('a' => 'start'));
$sa = $get($a)['seat'];
$sb = $get($b)['seat'];
$people = array($sa => $a, $sb => $b);
$ib = array_column($raw()['players'], 'i', 'seat')[$sb];
$play($people, fn($s) => $s['turn'] === $sb && !$s['dice']);
$n = $raw()['state']['n'];
$put(array('dl' => time() - 1));
$get($a);
$p = array_column($raw()['players'], null, 'seat')[$sb];
$ok($raw()['state']['turn'] === $sa && $raw()['state']['n'] > $n && empty($p['auto']) && $p['miss'] === 1, 'table: silent for one turn → the bot plays that turn only');
$play($people, fn($s) => $s['turn'] === $sb && !$s['dice']);
$ok(array_column($raw()['players'], 'miss', 'seat')[$sb] === 1, 'table: next turn is theirs again');
$put(array('dl' => time() - 1));
$get($a);
$ok($raw()['state']['turn'] === $sa && array_column($get($a)['players'], 'auto', 'seat')[$sb] === true, 'table: silent twice in a row → the bot stays');
$ok($mv($b, array('a' => 'back'))['ok'] && array_column($raw()['players'], 'auto', 'seat')[$sb] === false, 'table: «back» takes the chair again');
$old = function ($i) use ($wpdb, $raw, $put) {
    $r = $raw();
    $put(array(), array_map(fn($p) => $p['i'] === $i ? array('j' => time() - 99) + $p : $p, $r['players']));
    $wpdb->update(kmpr_nq_seen_table(), array('t' => time() - 31), array('room_id' => $r['id'], 'seat' => $i));
};
$play($people, fn($s) => $s['turn'] === $sb && !$s['dice']);
$old($ib);
$n = $raw()['state']['n'];
$x = $get($a);
$ok($raw()['state']['n'] > $n && $x['state']['turn'] === $sa && array_column($x['players'], 'online', 'seat')[$sb] === false, 'table: 31 s away → the bot plays');
$get($b);
$play($people, fn($s) => $s['turn'] === $sb && !$s['dice']);
$ok($raw()['state']['turn'] === $sb, 'table: back again → it is their own turn');
// everybody away on b's turn: nothing moves, and b comes back with the full time
$old($ib);
$old(array_column($raw()['players'], 'i', 'seat')[$sa]);
$put(array('dl' => time() - 50));
$n = $raw()['state']['n'];
$x = $get($b);
$ok($x['state']['n'] === $n && $x['state']['dl'] > time() + 20, 'table: the first one back finds their turn as it was');
$get($a);
$call('POST', "/mench/$code/leave", array(), $b['token']);
$ok($raw()['state']['turn'] === $sa || $raw()['state']['wt'] > time(), 'table: after leaving a bot plays that chair');
$b = $call('POST', "/mench/$code/join", $who(2));
$ok($b['ok'] && $b['seat'] === $sb, 'table: the one who left can come back');
// nobody active: the bots do not run through the whole match at once
$r = $raw();
$put(array('dl' => time() - 1, 'wt' => 0), array_map(fn($p) => array('auto' => true) + $p, $r['players']));
$n = $r['state']['n'];
$get($a);
$n1 = $raw()['state']['n'];
$get($a);
$ok($n1 > $n && $n1 - $n < 20 && $raw()['state']['n'] === $n1, 'table: bots among themselves keep a watchable pace', ($n1 - $n) . ' events');
$ok($get($a, $raw()['version'])['changed'] === false, 'table: a poll without news is short');
foreach (array($a, $b) as $p) {
    $call('POST', "/mench/$code/leave", array(), $p['token']);
}
$ok($raw()['status'] === 'closed' && $get($a)['code'] === 'no_room', 'table: closed when everybody left');

/* ---------- 3) public tables ---------- */
$q1 = $call('POST', '/mench/quick', $who(1));
$code = $codes[] = $q1['code'];
$list = array_values(array_filter(kmpr_games_waiting_rooms(), fn($x) => $x['code'] === $code));
$ok(count($list) === 1 && $list[0]['engine'] === 'mench' && $list[0]['host'] === 'QC1', 'public: the lobby and the badge list the open table');
$q2 = $call('POST', '/mench/quick', $who(2));
$ok($q2['code'] === $code && $q2['state']['go'] > time() + 20, 'public: a random player finds it; with two it starts by itself after a while');
$q3 = $call('POST', '/mench/quick', $who(3));
$ok($q3['code'] === $code && $raw()['status'] === 'waiting', 'public: still open for more');
$q4 = $call('POST', '/mench/quick', $who(4));
$ok($q4['state']['go'] <= time() + 6 && $raw()['status'] === 'playing' && !array_filter(kmpr_games_waiting_rooms(), fn($x) => $x['code'] === $code), 'public: full → starts at once and leaves the list');
$put(array('go' => time() - 1));
$x = $get($q1);
$ok($x['state']['ph'] === 'play' && count($x['state']['seats']) === 4, 'public: it did start');
$ok(strlen(wp_json_encode($x)) < 1700, 'public: a full answer is small', strlen(wp_json_encode($x)) . ' bytes');

$wpdb->query("DELETE FROM {$rt} WHERE code IN ('" . implode("','", array_map('esc_sql', $codes)) . "')");
foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) {
    $wpdb->query("DELETE FROM {$t} WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-00000000c%'");
}
echo $fails ? "\n$fails FAILED\n" : "\nall passed\n";
