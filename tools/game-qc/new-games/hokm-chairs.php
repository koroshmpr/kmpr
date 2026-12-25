<?php
/**
 * Partners at a table for four (inc/games-chairs.php) over REST: invitations, requests to change places, mixing.
 * Run: sh ../../tools/accounts-qc/wp.sh 'require WP_CONTENT_DIR . "/tools/game-qc/new-games/hokm-chairs.php";' (theme folder),
 * or `hokm.test.js --rules`. Own rooms are deleted at the end.
 */
$fails = 0;
$ok = function ($c, $label, $extra = '') use (&$fails) {
    $fails += $c ? 0 : 1;
    echo($c ? 'PASS ' : 'FAIL ') . $label . ($extra !== '' ? " — $extra" : '') . "\n";
};
global $wpdb;
$rt = kmpr_games_rooms_table();
$game = (int) get_posts(array('post_type' => 'game', 'meta_key' => 'game_engine', 'meta_value' => 'hokm', 'fields' => 'ids', 'numberposts' => 1))[0];
$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '_transient%kmpr_grl_%'");
$codes = array();
$call = function ($path, $body = null, $token = '') {
    $q = new WP_REST_Request($body === null ? 'GET' : 'POST', '/kmpr/v1/games/hokm4' . $path);
    foreach ((array) $body as $k => $v) {
        $q->set_param($k, $v);
    }
    $q->set_header('x-room-token', $token);
    return json_decode(wp_json_encode(rest_do_request($q)->get_data()), true);
};
$who = fn($i, $x = array()) => array('game' => $game, 'player_id' => 'aaaaaaaa-9999-4999-8999-00000000c00' . $i, 'nickname' => "QC$i", 'avatar' => 'bot:20') + $x;
$T = array(); // tokens
$code = '';
$make = function ($n = 1) use ($call, $who, &$T, &$code, &$codes) {
    $r = $call('', $who($n));
    $T = array($n => $r['token']);
    $codes[] = $code = $r['code'];
    return $r;
};
$join = function ($n, $by = null) use ($call, $who, &$T, &$code) {
    $r = $call("/$code/join", $who($n, $by === null ? array() : array('by' => $by)));
    $T[$n] = $r['token'] ?? '';
    return $r;
};
$mv = function ($n, $m) use ($call, &$T, &$code) { return $call("/$code/move", array('move' => $m), $T[$n]); };
$get = function ($n) use ($call, &$T, &$code) { return $call("/$code", null, $T[$n]); };
$room = function () use (&$code) { return kmpr_room_get($code); };
$put = function ($fn) use ($wpdb, $rt, $room) { $r = $fn($room()); $wpdb->update($rt, array('state' => wp_json_encode($r['state']), 'players' => wp_json_encode($r['players'])), array('id' => $r['id'])); };
/** Chairs as «n:seat» in the order of the people. */
$sit = function () use ($room) { $o = array(); foreach ($room()['players'] as $p) { $o[] = substr($p['nick'], 2) . ':' . $p['seat']; } sort($o); return implode(' ', $o); };
$calm = function () use ($put) { $put(function ($r) { $r['state']['wait'] = array(); return $r; }); };

// two pairs: 2 comes by itself, 3 with the link of 2, 4 with the link of 1
$a = $make();
$ok(strpos($a['share'], 'by=0') !== false && $a['state']['chairs']['mix'] === true, 'the link says who invites', $a['share']);
$b = $join(2);
$ok($b['seat'] === 2 && strpos($b['share'], 'by=1') !== false && empty($b['players'][1]['mate']), 'without an invitation: opposite the host, not a pair');
$c = $join(3, 1);
$ok($sit() === '1:1 2:2 3:0' && $c['seat'] === 0 && !empty($c['players'][2]['mate']) && $get(1)['state']['chairs']['tell']['k'] === 'moved', 'invited by 2: sits opposite 2, who sat there by chance moves and is told', $sit());
$d = $join(4, '0');
$ok($sit() === '1:1 2:2 3:0 4:3' && $d['seat'] === 3 && count(array_filter(array_column($d['players'], 'mate'))) === 4, 'invited by 1: opposite 1 → two pairs', $sit());
$ok($call("/$code/join", $who(5, array('by' => 0)))['ok'] === false, 'a full table stays full');
$ok($mv(1, array('a' => 'mix'))['code'] === 'pair' && $get(1)['state']['chairs']['mix'] === false && $sit() === '1:1 2:2 3:0 4:3', 'the host cannot split a pair of two others');
// a request
$ok($mv(1, array('a' => 'seat', 'c' => 3))['ok'] === false && $mv(1, array('a' => 'seat', 'c' => 1))['ok'] === false && $mv(1, array('a' => 'seat', 'c' => 4))['ok'] === false && $mv(1, array('a' => 'seat', 'c' => -1))['ok'] === false, 'own chair, the partner and chairs that do not exist: refused');
$q = $mv(1, array('a' => 'seat', 'c' => 2));
$ok($q['ok'] && $q['state']['chairs']['sent']['nick'] === 'QC2' && $sit() === '1:1 2:2 3:0 4:3' && $get(2)['state']['chairs']['ask']['nick'] === 'QC1' && $get(3)['state']['chairs']['ask'] === null, 'a taken chair: its person is asked, nobody moves yet');
$ok($mv(4, array('a' => 'seat', 'c' => 2))['code'] === 'swap' && $mv(2, array('a' => 'seat', 'c' => 3))['code'] === 'swap' && $mv(1, array('a' => 'seat', 'c' => 0))['code'] === 'swap', 'one open request per person');
$ok($mv(3, array('a' => 'swap', 'c' => 0, 'y' => 1))['ok'] === false && $mv(1, array('a' => 'swap', 'c' => 0, 'y' => 1))['ok'] === false && $mv(2, array('a' => 'swap', 'c' => 3, 'y' => 1))['ok'] === false && $sit() === '1:1 2:2 3:0 4:3', 'only the person who was asked answers, and only that request');
$n = $mv(2, array('a' => 'swap', 'c' => 0, 'y' => 0));
$ok($n['ok'] && $sit() === '1:1 2:2 3:0 4:3' && $get(1)['state']['chairs']['tell']['k'] === 'no' && $n['state']['chairs']['ask'] === null, '«نه»: nothing moves, the other one is told');
$ok($mv(1, array('a' => 'seat', 'c' => 2))['code'] === 'wait', 'not again right after a no');
$calm();
$mv(1, array('a' => 'seat', 'c' => 2));
$y = $mv(2, array('a' => 'swap', 'c' => 0, 'y' => 1));
$ok($sit() === '1:2 2:1 3:0 4:3' && $get(1)['state']['chairs']['tell']['k'] === 'yes', '«باشه»: the two change places', $sit());
$m = array_column($get(1)['players'], 'mate', 'nick');
$ok($m['QC1'] && $m['QC3'] && !$m['QC2'] && !$m['QC4'], 'the new partners are a pair, the others are not');
// no answer
$calm();
$mv(4, array('a' => 'seat', 'c' => 2));
$put(function ($r) { $r['state']['swap'][0][2] = time() - 1; return $r; });
$ok($mv(1, array('a' => 'swap', 'c' => 3, 'y' => 1))['ok'] === false && $sit() === '1:2 2:1 3:0 4:3', 'an answer after the time is refused');
$ok($get(4)['state']['chairs']['tell']['k'] === 'no' && $room()['state']['swap'] === array(), 'no answer = no');
// somebody leaves while asked; the chair of a robot changes at once
$calm();
$mv(4, array('a' => 'seat', 'c' => 0));
$call("/$code/leave", array(), $T[3]);
$ok($room()['state']['swap'] === array() && $mv(4, array('a' => 'seat', 'c' => 0))['seat'] === 0 && $sit() === '1:2 2:1 4:0', 'the asked one leaves: the request is over; a free chair changes at once', $sit());
// start during a request, then the rematch
$calm();
$mv(2, array('a' => 'seat', 'c' => 2));
$ok($mv(1, array('a' => 'start'))['state']['ph'] !== 'lobby' && $mv(1, array('a' => 'swap', 'c' => 1, 'y' => 1))['ok'] === false && $mv(1, array('a' => 'seat', 'c' => 3))['ok'] === false && $sit() === '1:2 2:1 4:0', 'the start ends an open request; no chairs change in a match');
$put(function ($r) { $r['state']['over'] = true; return $r; });
$mv(2, array('a' => 'again'));
$ok($get(1)['state']['ph'] === 'lobby' && $sit() === '1:2 2:1 4:0' && $mv(1, array('a' => 'seat', 'c' => 3))['seat'] === 3, 'rematch: the same chairs, and they can be changed again');
// chosen chair, wrong numbers
$make(5);
$join(6);
$mv(6, array('a' => 'seat', 'c' => 1));
$join(7);
$mv(7, array('a' => 'seat', 'c' => 3));
$e = $join(8, 1);
$ok($sit() === '5:0 6:1 7:3 8:2' && $e['state']['chairs']['tell']['k'] === 'taken' && $get(6)['state']['chairs']['tell']['k'] === 'came', 'the chair was chosen: the guest sits elsewhere, both are told', $sit());
$ok($mv(5, array('a' => 'mix'))['ok'] && $sit() !== '5:0 6:1 7:3 8:2', 'nobody is a pair: the host mixes');
$make(1);
$seats = array();
foreach (array(99, '-1', "0' OR 1=1", array(0)) as $i => $bad) {
    $x = $join(2 + $i, $bad);
    $seats[] = empty($x['ok']) ? 'refused' : $x['seat'] . (array_filter(array_column($x['players'], 'mate')) ? 'pair' : '');
    if ($i < 3 && $i > 0) $call("/$code/leave", array(), $T[2 + $i]);
}
$ok($seats === array('2', '1', '1', '1'), 'a wrong number of an inviter counts as none', implode(' ', $seats));
// the host's own pair may be mixed by the host
$make(1);
$join(2, 0);
$ok($get(1)['state']['chairs']['mix'] && $mv(1, array('a' => 'mix'))['ok'] && !array_filter(array_column($get(1)['players'], 'mate')), 'the host may leave the own pair');
$ok($mv(2, array('a' => 'mix'))['code'] === 'host', 'only the host mixes');
$ok(strlen(wp_json_encode($room()['state'])) < 400, 'the lobby stays small', strlen(wp_json_encode($room()['state'])) . ' bytes');

foreach ($codes as $x) {
    $wpdb->delete($rt, array('code' => $x));
}
foreach (array(kmpr_games_table(), kmpr_games_players_table()) as $t) {
    $wpdb->query("DELETE FROM $t WHERE player_id LIKE 'aaaaaaaa-9999-4999-8999-00000000c00%'");
}
echo $fails ? "$fails FAILED\n" : "all passed\n";
