<?php
/**
 * «پاسور» for three and four over the REST routes, inside one PHP process so that clocks can be moved (inc/games-pasur-table.php):
 * lobby, options, chairs and partners, whole matches with bots, hidden cards, wrong moves, reactions, silence, leaving, rematch,
 * quick match. Run by `pasur.test.js --api`, or from themes/kmpr:
 *   sh ../../tools/accounts-qc/wp.sh 'require WP_CONTENT_DIR . "/tools/game-qc/new-games/pasur-tables.php";'
 * Opens 5 rooms and 5 quick matches (limits of the site: 20 and 40 in ten minutes). Deletes its own rows.
 */
ini_set('memory_limit', '768M'); // some thousand requests in one process
$fails = 0;
$ok = function ($c, $label, $extra = '') use (&$fails) {
    $fails += $c ? 0 : 1;
    echo ($c ? 'PASS ' : 'FAIL ') . $label . ($extra !== '' ? " — $extra" : '') . "\n";
    return $c;
};
global $wpdb;
$rt    = kmpr_games_rooms_table();
$game  = (int) get_posts(array('post_type' => 'game', 'meta_key' => 'game_engine', 'meta_value' => 'pasur', 'fields' => 'ids', 'numberposts' => 1))[0];
$codes = array();
$clean = function () use ($wpdb, $rt) {
    $wpdb->query("DELETE FROM {$rt} WHERE engine IN ('pasur', 'pasur3', 'pasur4') AND players LIKE '%aaaaaaaa-9999-4999-8999-00000000d00%'");
    foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) {
        $wpdb->query("DELETE FROM {$t} WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-00000000d00%'");
    }
};
$clean(); // a run that was broken off
$call  = function ($method, $path, $body = array(), $token = '') use (&$codes) {
    $q = new WP_REST_Request($method, '/kmpr/v1/games' . $path);
    foreach ($body as $k => $v) {
        $q->set_param($k, $v);
    }
    $q->set_header('x-room-token', $token);
    $r = json_decode(wp_json_encode(rest_do_request($q)->get_data()), true);
    if (!empty($r['code']) && !empty($r['token'])) {
        $codes[$r['code']] = $r['code'];
    }
    if (($r['code'] ?? '') === 'rate' && strpos($path, 'react') === false) {
        echo "FAIL the site's own limit was hit: wait ten minutes and run again\n";
    }
    return $r;
};
$who = fn($i, $x = array()) => array('game' => $game, 'player_id' => 'aaaaaaaa-9999-4999-8999-00000000d00' . $i, 'nickname' => "QC$i", 'avatar' => 'bot:20') + $x;
$raw = fn($code) => kmpr_room_get($code);
$put = function ($code, $fn) use ($wpdb, $rt) {
    $r = $fn(kmpr_room_get($code));
    $wpdb->update($rt, array('state' => wp_json_encode($r['state']), 'players' => wp_json_encode($r['players'])), array('id' => $r['id']));
};
$late = fn($code) => $put($code, function ($r) { $r['state']['dl'] = time() - 1; $r['state']['gate'] = 0; return $r; });
/** What this answer tells and must not tell. $s = the state in the table, $seat = who asked. */
$leak = function ($s, $a, $seat) {
    $v   = $a['state'];
    $bad = array_diff(array_keys($v), explode(' ', 'np seat side help len m hand dealer turn deal deals pile me cnt table got clubs sur pts full last n ev log res winner over forfeit series ph dl dt'));
    $bad = array_merge($bad, array_diff($v['me'], $s['hands'][$seat]), array_diff($v['table'], $s['table']));
    if (!is_int($v['pile']) || $v['cnt'] !== array_map('count', $s['hands']) || $v['got'] !== array_map('count', $s['won']) || ($v['res'] && !$v['over'] && $v['res']['h'] >= $v['hand'])) {
        $bad[] = 'counts';
    }
    foreach ($v['log'] as $e) {
        if (array_diff(array_keys($e), array('n', 'h', 'd', 's', 'c', 't', 'sur', 'x', 'a'))) {
            $bad[] = 'log';
        }
    }
    return count($bad) + (preg_match('/"(hands|won|th|pid|opts|started_at|gate|slow)":/', wp_json_encode(array_diff_key($v, array('res' => 1)) + array('p' => $a['players']))) ? 1 : 0);
};

foreach (array(3, 4) as $np) {
    $kind = "/pasur$np";
    $a    = $call('POST', $kind, $who(1, array('options' => array('len' => 1, 'help' => 0))));
    if (empty($a['ok'])) {
        $ok(false, "$np: table opened", wp_json_encode($a));
        continue;
    }
    $code = $a['code'];
    $mv   = fn($p, $m) => $call('POST', "$kind/$code/move", array('move' => $m), $p['token']);
    $get  = fn($p, $v = 0) => $call('GET', "$kind/$code", array('v' => $v), $p['token']);
    $re   = fn($p, $r) => $call('POST', "$kind/$code/react", array('r' => $r), $p['token'] ?? '');
    $l    = $a['state'];
    $ok($a['engine'] === "pasur$np" && $a['status'] === 'waiting' && $l['ph'] === 'lobby' && $l['len'] === 1 && $l['help'] === 0 && $l['m'] === 0 && $l['over'] === false && isset($l['chairs']) === ($np === 4) && $a['re'] === array_fill(0, $np, null), "$np: lobby", wp_json_encode($l, JSON_UNESCAPED_UNICODE));
    $ok($call('POST', $np === 3 ? "/pasur4/$code/join" : "/pasur3/$code/join", $who(9))['ok'] === false && $call('POST', "/rooms/$code/join", $who(9))['ok'] === false, "$np: the other routes refuse this table");
    $ok($mv($a, array('a' => 'start'))['code'] === 'few' && $re($a, 'laugh')['ok'] === false, "$np: nobody starts alone, no reactions in the lobby");
    $b = $call('POST', "$kind/$code/join", $who(2));
    $ok($b['ok'] && $b['seat'] === ($np === 4 ? 2 : 1), "$np: the second person sits down" . ($np === 4 ? ' opposite' : ''), (string) $b['seat']);
    $ok($mv($b, array('a' => 'opts', 'len' => 62))['code'] === 'host' && $mv($a, array('a' => 'opts', 'len' => 30))['ok'] === false && $mv($a, array('a' => 'opts'))['ok'] === false && $mv($a, array('a' => 'opts', 'help' => 'x'))['ok'] === false, "$np: options only by the host, only known ones");
    $x = $mv($a, array('a' => 'opts', 'len' => 62));
    $y = $mv($a, array('a' => 'opts', 'help' => 1));
    $ok($x['state']['len'] === 62 && $x['state']['help'] === 0 && $y['state']['len'] === 62 && $y['state']['help'] === 1 && $get($b)['state']['len'] === 62, "$np: length and help are changed one at a time");
    if ($np === 3) {
        $ok($mv($b, array('a' => 'seat', 'c' => 3))['ok'] === false && $mv($b, array('a' => 'seat', 'c' => 0))['ok'] === false && $mv($b, array('a' => 'seat', 'c' => 2))['seat'] === 2 && $mv($a, array('a' => 'mix'))['ok'] === false, '3: chairs 0 to 2, nobody to mix');
    } else {
        // partners: c came with the link of b, d takes a free chair; a asks to change places
        $c = $call('POST', "$kind/$code/join", $who(3, array('by' => 1)));
        $n = array_column($raw($code)['players'], 'nick'); // in the order they came; a taken name gets a number from the server
        $s = array_combine(array('QC1', 'QC2', 'QC3'), array_column($raw($code)['players'], 'seat'));
        $ok($c['ok'] && ($s['QC3'] ^ 2) === $s['QC2'] && strpos($a['share'], 'by=0') !== false && !empty($c['players'][2]['mate']), '4: whoever comes with the link of a friend sits opposite that friend', wp_json_encode($s));
        $q = $mv($a, array('a' => 'seat', 'c' => $s['QC2']));
        $ok($q['ok'] && $q['state']['chairs']['sent']['nick'] === $n[1] && $get($b)['state']['chairs']['ask']['nick'] === $n[0], '4: a taken chair: its person is asked');
        $z = $mv($b, array('a' => 'swap', 'c' => 0, 'y' => 1));
        $t = array_combine(array('QC1', 'QC2', 'QC3'), array_column($raw($code)['players'], 'seat'));
        $ok($z['ok'] && $t['QC1'] === $s['QC2'] && $t['QC2'] === $s['QC1'], '4: «باشه»: the two change places', wp_json_encode($t));
        $call('POST', "$kind/$code/leave", array(), $c['token']);
        $ok(count($raw($code)['players']) === 2, '4: leaving the lobby frees the chair');
    }

    // a match to 62 with bots on the empty chairs; every look checked
    $a  = $mv($a, array('a' => 'start')) + array('token' => $a['token']);
    $a += array('ok' => false);
    $b  = $get($b) + array('token' => $b['token']);
    $pl = array($a['seat'] => $a, $b['seat'] => $b);
    $st = array('sneak' => 0, 'wrong' => 0, 'tried' => 0, 'jump' => 0, 'a' => 0, 'n' => 0, 'time' => 0, 'long' => 0, 'hands' => 1);
    $n0 = array(0 => 0);
    $see = array($a['seat'] => 0, $b['seat'] => 0);
    for ($i = 0; $i < 900; $i++) {
        $s = $raw($code)['state'];
        foreach ($pl as $seat => $p) {
            $v = $get($p);
            $st['sneak'] += $leak($raw($code)['state'], $v, $seat);
            // the log holds every move since the last look: none is missing for the screen
            $first = $v['state']['log'][0]['n'] ?? 1;
            $st['jump'] += $first > $see[$seat] + 1 ? 1 : 0;
            $see[$seat] = $v['state']['n'];
        }
        if ($s['over']) {
            break;
        }
        $t = $s['turn'];
        if (!isset($pl[$t])) {
            $ok(false, "$np: waits for a bot");
            break;
        }
        $st['time'] += $s['dt'] === 40 && $s['dl'] >= time() + 38 ? 0 : 1;
        if ($i < 25) {
            $o = $t === $a['seat'] ? $b['seat'] : $a['seat'];
            $h = $s['hands'][$t];
            foreach (array(array($o, array('a' => 'play', 'c' => $s['hands'][$o][0] ?? 0, 't' => array())), array($t, array('a' => 'play', 'c' => $s['hands'][($t + 1) % $np][0] ?? 99, 't' => array())), array($t, array('a' => 'play', 'c' => 'x')), array($t, array('a' => 'play', 'c' => $h[0], 't' => array(77))), array($t, array('a' => 'start')), array($t, array('a' => 'opts', 'len' => 1)), array($t, array('c' => $h[0], 't' => array()))) as $w) {
                $st['tried']++;
                $st['wrong'] += empty($mv($pl[$w[0]], $w[1])['ok']) ? 0 : 1;
            }
        }
        $m = kmpr_ps_bot($s, $t);
        $r = $mv($pl[$t], array('a' => 'play') + $m);
        if (empty($r['ok'])) {
            $ok(false, "$np: a legal move was refused", wp_json_encode($r, JSON_UNESCAPED_UNICODE));
            break;
        }
        if ($r['state']['hand'] !== $s['hand'] && !$r['state']['over'] && isset($pl[$r['state']['turn']])) {
            $st['hands'] = $r['state']['hand'];
            $st['long'] += $r['state']['dl'] - time() >= 60 ? 0 : 1; // 40 + about 20 for counting
        }
        $st['a'] += count(array_filter($r['state']['log'], fn($e) => !empty($e['a'])));
        $st['n']++;
    }
    $r = $raw($code);
    $s = $r['state'];
    $ok($s['over'] && $r['status'] === 'finished' && max($s['pts']) >= 62 && $s['pts'][$s['winner']] === max($s['pts']) && array_sum($s['series']) === 1, "$np: a match to 62, 2 people + bots", 'points ' . implode(':', $s['pts']) . ", {$st['hands']} hands, {$st['n']} cards of people");
    $ok(!$st['sneak'], "$np: nothing hidden in any answer", (string) $st['sneak']);
    $ok(!$st['wrong'], "$np: {$st['tried']} wrong moves refused", (string) $st['wrong']);
    $ok(!$st['jump'] && !$st['a'], "$np: `log` holds every move since the last look, robots on empty chairs are not marked", "{$st['jump']} / {$st['a']}");
    $ok(!$st['time'] && !$st['long'], "$np: 40 seconds a card, longer after a hand", "{$st['time']} / {$st['long']}");
    $xp = $wpdb->get_results("SELECT player_id, wins, losses FROM " . kmpr_games_players_table() . " WHERE player_id IN ('{$who(1)['player_id']}', '{$who(2)['player_id']}')", ARRAY_A);
    $ok(count($xp) === 2, "$np: the result is written down for both", wp_json_encode($xp));

    // rematch: the same chairs, so the same teams; the won matches go on counting
    $sit  = fn() => array_column($raw($code)['players'], 'seat', 'nick');
    $was  = $sit();
    $x    = $mv($b, array('a' => 'again'));
    $ok($x['state']['ph'] === 'lobby' && $x['state']['m'] === 1 && $x['state']['len'] === 62 && $sit() === $was && $raw($code)['status'] === 'waiting', "$np: rematch: back to the lobby, everybody keeps the chair");
    $mv($a, array('a' => 'opts', 'len' => 1));
    $mv($a, array('a' => 'opts', 'help' => 0));
    $x = $mv($a, array('a' => 'start'));
    $ok($x['state']['m'] === 2 && $x['state']['series'] === $s['series'] && $x['state']['help'] === 0 && $x['state']['len'] === 1 && $raw($code)['state']['first'] === ($s['first'] + 1) % $np && array_sum($x['state']['pts']) === 0, "$np: the next match starts with the next dealer, won matches stay", implode(':', $x['state']['series']));

    // without help
    $put($code, function ($r) use ($a) { // my turn, a table where the 7 can take 4, or 3 and 1
        $z = $r['state'];
        $z['turn'] = $a['seat'];
        $z['hands'][$a['seat']] = array(5, 8);
        $z['table'] = array(15, 14, 25, 10);
        $z['dl'] = time() + 20;
        $r['state'] = $z;
        return $r;
    });
    $was = $raw($code);
    $e   = $mv($a, array('a' => 'play', 'c' => 5, 't' => array(15, 14)));
    $now = $raw($code);
    $ok($e['ok'] === false && $e['code'] === 'sum' && $now['state'] === $was['state'] && $now['version'] === $was['version'], "$np: without help a wrong sum comes back, seat and time stay as they are", $e['message'] ?? '');
    $e = $mv($a, array('a' => 'play', 'c' => 5, 't' => array()));
    $ok($e['ok'] && $e['state']['log'][array_search($now['state']['n'] + 1, array_column($e['state']['log'], 'n'), true)]['t'] === array(), "$np: not seeing a capture: the card stays on the table");

    // reactions
    $v0 = $get($b);
    $r1 = $re($a, 'laugh');
    $r2 = $re($a, 'wow');
    $g  = $get($b, $v0['v']);
    $ok($r1['ok'] && count($r1['re']) === $np && $r1['re'][$a['seat']][0] === 'laugh' && $r2['code'] === 'rate' && $g['changed'] === false && $g['re'][$a['seat']][0] === 'laugh', "$np: a reaction reaches the others without a new version, one per 8 seconds", wp_json_encode($g['re']));
    $ok($re($b, 'nope')['ok'] === false && $re($b, array('a' => 1))['ok'] === false && $re(array('token' => 'x'), 'laugh')['code'] === 'auth' && $re($b, 'sly')['ok'] && $get($a)['re'][$b['seat']][0] === 'sly', "$np: only known ones, only from the table, each person has an own limit");
    $put($code, function ($r) { foreach ($r['players'] as $k => $p) { $r['players'][$k]['re'][1] = time() - 9; $r['players'][$k]['re'][2] = 10; } return $r; });
    $ok($re($a, 'laugh')['code'] === 'rate', "$np: ten in a match");

    // silence
    $mine = function ($p) use ($put, $code) {
        $put($code, function ($r) use ($p) {
            $z = kmpr_ps_match(kmpr_ps_chairs($r), $r['state']['opts'], null, kmpr_ps_deck());
            $z['turn'] = $p['seat'];
            $r['state'] = array_merge($r['state'], $z, array('dl' => time() + 30, 'm' => $r['state']['m']));
            foreach ($r['players'] as $k => $q) {
                $r['players'][$k]['auto'] = false;
                $r['players'][$k]['miss'] = 0;
            }
            return $r;
        });
    };
    $person = fn($p) => array_values(array_filter($raw($code)['players'], fn($q) => (int) $q['seat'] === $p['seat']))[0];
    $mine($a);
    $n = $raw($code)['state']['n'];
    $ok($get($b)['state']['n'] === $n, "$np: before the time is up nothing happens");
    $late($code);
    $x = $get($b)['state'];
    $e = array_values(array_filter($x['log'], fn($e) => $e['s'] === $a['seat']))[0] ?? array();
    $ok($x['n'] > $n && !empty($e['a']) && $person($a)['miss'] === 1 && !$person($a)['auto'], "$np: time up: the bot plays one sensible card and says so");
    for ($i = 0; $i < 6 && $raw($code)['state']['turn'] !== $a['seat']; $i++) {
        $s = $raw($code)['state'];
        $mv($b, array('a' => 'play') + kmpr_ps_bot($s, $b['seat']));
    }
    $ok($raw($code)['state']['dt'] === 12 && $get($a)['state']['dt'] === 12, "$np: the next time only 12 seconds");
    $late($code);
    $get($b);
    $ok($person($a)['auto'] === true, "$np: late twice: the bot plays on for them");
    $v = $get($b);
    $ok(!empty(array_values(array_filter($v['players'], fn($p) => $p['seat'] === $a['seat']))[0]['auto']) && $raw($code)['state']['turn'] === $b['seat'], "$np: the others see it, the turn is theirs");
    $mv($a, array('a' => 'back'));
    $ok($person($a)['auto'] === false && $person($a)['miss'] === 0, "$np: «back» takes the chair again");
    // everybody silent: the bots go on slowly, so there is a game to come back to
    $put($code, function ($r) { foreach ($r['players'] as $k => $p) { $r['players'][$k]['auto'] = true; } $r['state']['gate'] = 0; return $r; });
    $n = $raw($code)['state']['n'];
    $get($a);
    $get($b);
    $get($a);
    $x = $raw($code)['state'];
    $ok($x['n'] === $n + 1 && $x['gate'] > time() && $x['dl'] === 0, "$np: nobody awake: one card at a time", ($x['n'] - $n) . ' card');
    $mv($b, array('a' => 'back'));
    // away, a late friend, leaving
    $away = function ($i) use ($put, $code, $wpdb, $raw) {
        $put($code, function ($r) use ($i) { foreach ($r['players'] as $k => $p) { if ($p['i'] === $i) { $r['players'][$k]['j'] = time() - 99; } } return $r; });
        $wpdb->update(kmpr_nq_seen_table(), array('t' => time() - 31), array('room_id' => $raw($code)['id'], 'seat' => $i));
    };
    $mine($a);
    $away(1);
    $n = $raw($code)['state']['n'];
    $x = $mv($a, array('a' => 'play') + kmpr_ps_bot($raw($code)['state'], $a['seat']));
    $ok($x['state']['n'] === $n + $np && $x['state']['turn'] === $a['seat'], "$np: 31 seconds away: the bot plays for them, the game goes on");
    $f = $call('POST', "$kind/$code/join", $who(4));
    $ok($f['ok'] && !in_array($f['seat'], array($a['seat'], $b['seat']), true) && count($f['state']['me']) > 0, "$np: a late friend takes the chair of a bot");
    $call('POST', "$kind/$code/leave", array(), $f['token']);
    $again = $call('POST', "$kind/$code/join", $who(4));
    $ok($again['seat'] === $f['seat'], "$np: who left can come back to the same chair");
    foreach (array($a, $b, $again) as $p) {
        $call('POST', "$kind/$code/leave", array(), $p['token']);
    }
    $ok($raw($code)['status'] === 'closed' && $get($a)['ok'] === false, "$np: closed when everybody has left");
}

// strangers
$q3 = $call('POST', '/pasur3/quick', $who(1, array('options' => array('len' => 62, 'help' => 0))));
$q4 = $call('POST', '/pasur4/quick', $who(5));
$q2 = $call('POST', '/rooms/quick', $who(6));
$ok($q3['state']['len'] === 1 && $q3['state']['help'] === 1 && $q3['public'] && $q3['engine'] === 'pasur3' && $q4['engine'] === 'pasur4' && $q2['engine'] === 'pasur' && $q2['matched'] === false, 'strangers: one hand with help, every size its own rooms');
$list = array_column(array_filter($call('GET', '/rooms/lobby', array('game' => $game))['rooms'], fn($x) => isset($codes[$x['code']])), 'kind');
sort($list);
$ok($list === array('pasur', 'pasur3', 'pasur4'), 'the lobby list shows them under the same game', implode(' ', $list));
$j = $call('POST', '/pasur3/quick', $who(2));
$k = $call('POST', "/pasur3/{$q3['code']}/join", $who(3));
$ok($j['code'] === $q3['code'] && $k['state']['go'] > time() && $raw($q3['code'])['status'] === 'playing', 'the quick match finds the open table; full: it starts by itself');
$put($q3['code'], function ($r) { $r['state']['go'] = time() - 1; return $r; });
$g = $call('GET', "/pasur3/{$q3['code']}", array('v' => 0), $q3['token'])['state'];
$ok($g['ph'] === 'play' && count($g['me']) === 4 && $g['cnt'] === array(4, 4, 4) && $g['pile'] === 36 && $g['dl'] >= time() + 40, 'three people, no bot: dealt, the clock leaves time for the first deal');
$i = $call('GET', "/rooms/{$q3['code']}");
$ok(empty($i['state']), 'a look from outside shows no state at all');

$clean();
echo $fails ? "\n$fails FAILED\n" : "\nall passed\n";
