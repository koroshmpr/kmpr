/* Rules of «دعوت به بازی» and of the notification on the server (needs friends-seed.php QC_DO=seed and the fake push service of
   invites-rules.test.js, which runs this). Accounts are on in memory only; nothing leaves this computer. Prints lines, then JSON. */
define('KMPR_PUSH_TEST', (int) getenv('QC_PORT'));
add_filter('pre_option_options_acct_on', fn() => '1');
add_filter('pre_option_options_friends_on', fn() => '1');
kmpr_push_install();
global $wpdb, $kmpr_push_jobs;
$U = array();
foreach (array('a', 'b', 'c') as $k) {
    $U[$k] = get_user_by('login', 'qcfr' . $k)->ID;
}
$pid  = fn($k) => get_user_meta($U[$k], 'kmpr_pid', true);
$pub  = fn($k) => substr(hash('sha256', $pid($k)), 0, 10);
$full = function ($who, $path, $body = array(), $method = 'POST', $head = array()) use ($U) {
    wp_set_current_user($who ? $U[$who] : 0);
    $path = strpos($path, '/') === 0 ? $path : '/kmpr/v1/account/friends' . ($path ? '/' . $path : '');
    $q = new WP_REST_Request($method, strtok($path, '?'));
    if (strpos($path, '?')) {
        parse_str(substr($path, strpos($path, '?') + 1), $get);
        $q->set_query_params($get);
    }
    foreach ($head + array('X-KMPR-Acct' => '1', 'Content-Type' => 'application/json') as $k => $v) {
        $q->set_header($k, $v);
    }
    $method === 'POST' && $q->set_body(wp_json_encode($body));
    $r = apply_filters('rest_post_dispatch', rest_ensure_response(rest_do_request($q)), rest_get_server(), $q);
    return (array) json_decode(wp_json_encode($r->get_data()), true) + array('http' => $r->get_status());
};
$n  = 0;
$no = 0;
$ok = function ($c, $t, $x = '') use (&$n, &$no) {
    $n++;
    $no += $c ? 0 : 1;
    echo ($c ? 'ok   ' : 'FAIL ') . $t . ($c || $x === '' ? '' : ' :: ' . (is_string($x) ? $x : wp_json_encode($x, JSON_UNESCAPED_UNICODE))) . "\n";
};
/** What stood in the queue of the last requests, by user; the queue is empty then. */
$sent = function () use ($U) {
    global $kmpr_push_jobs;
    $j              = (array) $kmpr_push_jobs;
    $kmpr_push_jobs = array();
    return array_map(fn($x) => array_search($x['to'], $U, true), $j);
};
add_action('shutdown', function () { // nothing may go to the cron of the site
    $GLOBALS['kmpr_push_jobs'] = null;
}, 1);
$gapless = function () use ($U) { foreach ($U as $x) foreach ($U as $y) delete_transient("kmpr_figap_{$x}_{$y}"); };
$list = fn($k) => array_values((array) ($full($k, '', array(), 'GET')['invites'] ?? array()));
$xo   = kmpr_fr_game_id('xo');
$hk   = kmpr_fr_game_id('hokm');
$codes = array();
$room = function ($k, $game, $path = '/kmpr/v1/games/rooms') use ($full, $pid, &$codes) {
    $r = $full($k, $path, array('game' => $game, 'player_id' => $pid($k), 'nickname' => 'QC ' . $k, 'avatar' => 'bot:20'));
    $codes[] = $r['code'] ?? '';
    return $r;
};
$invite = fn($k, $to, $code, $game = null) => $full($k, 'invite', array('to' => array($pub($to)), 'game' => $game ?? $GLOBALS['xo'], 'code' => $code));
$GLOBALS['xo'] = $xo;

/* devices */
$subs = json_decode(getenv('QC_SUBS'), true);
$ok($full('', 'push', array(), 'GET')['http'] === 401 && $full('', 'push/device', array('sub' => $subs[0]))['http'] === 401 && $full('', 'push/settings', array('on' => false))['http'] === 401, 'a guest gets no key and saves nothing');
$ok($full('b', 'push/settings', array('on' => false), 'POST', array('X-KMPR-Acct' => ''))['http'] === 403 && $full('b', 'push/device', array('sub' => $subs[0]), 'POST', array('X-KMPR-Acct' => ''))['http'] === 403, 'without the header of our own pages: refused');
$k = $full('b', 'push', array(), 'GET');
$ok(strlen(kmpr_b64u_in($k['key'], 65)) === 65 && strpos(wp_json_encode($k), 'PRIVATE') === false, 'the public key only', $k);
foreach (array('https://evil.example/x', 'http://127.0.0.1:1/x', 'http://169.254.169.254/') as $bad) {
    $ok($full('b', 'push/device', array('sub' => array('endpoint' => $bad) + $subs[0]))['http'] === 400, "address refused: $bad");
}
$ok($full('b', 'push/device', array('sub' => array('keys' => array('p256dh' => kmpr_b64u("\x04" . str_repeat("\x01", 64)), 'auth' => $subs[0]['keys']['auth'])) + $subs[0]))['http'] === 400, 'a key that is none: refused');
foreach ($subs as $i => $s) {
    $full($i < 3 ? 'b' : 'c', 'push/device', array('sub' => $s));
}
$cnt = fn($k) => count(kmpr_push_devices($U[$k]));
$ok($cnt('b') === 3 && $cnt('c') === 1, 'three devices of one member, one of the other', array($cnt('b'), $cnt('c')));
$full('c', 'push/device', array('sub' => $subs[0]));
$ok($cnt('b') === 2 && $cnt('c') === 2, 'one browser belongs to whoever signed in last');
$full('c', 'push/forget', array('endpoint' => $subs[1]['endpoint']));
$ok($cnt('b') === 2, 'nobody removes the device of somebody else');
$full('b', 'push/device', array('sub' => $subs[0]));
$ok($cnt('b') === 3, 'and back');

/* not a friend */
$r = $room('a', $xo);
if (empty($r['code']) || strlen($r['code']) !== 6) {
    exit("FAIL no room: wait ten minutes (the site's own limit)\n");
}
$ok($invite('a', 'b', $r['code'])['http'] === 400 && $sent() === array() && $list('b') === array(), 'only friends');
update_user_meta($U['a'], 'kmpr_friends', array($U['b'], $U['c']));
update_user_meta($U['b'], 'kmpr_friends', array($U['a']));
update_user_meta($U['c'], 'kmpr_friends', array($U['a']));

/* an invitation, its states */
$i = $invite('a', 'b', $r['code']);
$ok(!empty($i['ok']) && $i['new'] === 1 && $i['inv'][0]['s'] === 'sent' && $sent() === array('b'), 'friend: one notification', $i);
$l = $list('b');
$ok(count($l) === 1 && preg_match('~room=' . $r['code'] . '&inv=[0-9a-f]{32}$~', $l[0]['url']), 'and in the list, with its number', $l);
$inv = $l[0]['id'];
$poll = fn($k, $code, $x = '?inv=1', $p = 'rooms') => $full($k, "/kmpr/v1/games/$p/$code$x", array(), 'GET', array('x-room-token' => $GLOBALS['r']['token'] ?? ''));
$GLOBALS['r'] = $r;
$ok(($poll('a', $r['code'])['inv'][0]['s'] ?? '') === 'sent' && !isset($poll('a', $r['code'], '')['inv']), 'the room tells the inviter, when asked', $poll('a', $r['code']));
$ok(($poll('c', $r['code'])['inv'] ?? array()) === array() && !isset($poll('', $r['code'])['inv']), 'nobody else hears who is invited');
$ack = fn($id, $s, $k = '') => $full($k, 'invite/ack', array('inv' => $id, 's' => $s));
$x = $ack(str_repeat('0', 32), 'got');
$y = $ack($inv, 'got');
$ok($x === $y, 'an unknown number gets the same answer', array($x, $y));
$ok($poll('a', $r['code'])['inv'][0]['s'] === 'got', '«دعوت رسید» from the worker, without signing in');
$ack($inv, 'sent');
$ack($inv, 'nonsense');
$ok($poll('a', $r['code'])['inv'][0]['s'] === 'got', 'never back, no unknown word');
$ack($inv, 'coming');
$ok($poll('a', $r['code'])['inv'][0]['s'] === 'coming' && $list('b') === array(), '«دارد می‌آید», gone from the list');
$ack($inv, 'no');
$ack($inv, 'got');
$ok($poll('a', $r['code'])['inv'][0]['s'] === 'no', '«الان نمی‌تواند»');
$i = $invite('a', 'b', $r['code']);
$ok($i['new'] === 0 && $sent() === array() && $list('b') === array(), 'said no: asking again at once is not heard');
$raw = wp_json_encode(array($l, $i, $poll('a', $r['code'])));
$ok(strpos($raw, $pid('b')) === false && strpos($raw, 'qcfr') === false && strpos($raw, '@example') === false, 'no full id, e-mail or login');

/* the gap */
$gapless();
$ok($invite('a', 'b', $r['code'])['new'] === 1 && $sent() === array('b'), 'later: a new one');
$old = $list('b')[0];
$r2 = $room('a', $xo);
$i  = $invite('a', 'b', $r2['code']);
$l  = $list('b');
$ok($i['new'] === 0 && $sent() === array() && count($l) === 1 && $l[0]['id'] === $old['id'] && $l[0]['code'] === $r2['code'], 'a new room within three minutes: the same invitation moves, no second sound', $l);
$ab = $full('b', "invite/about?inv={$old['id']}&code={$r['code']}", array(), 'GET');
$ok(($ab['from']['id'] ?? '') === $pub('a') && strpos($ab['url'], $r2['code']) !== false, 'the old link leads to the new room', $ab);
$ok($full('c', "invite/about?inv={$old['id']}", array(), 'GET')['http'] === 404 && $full('', "invite/about?inv={$old['id']}", array(), 'GET')['http'] === 401 && $full('a', "invite/about?inv={$old['id']}", array(), 'GET')['http'] === 404, 'about: only for the invited');
kmpr_room_mutate($r2['code'], function ($x) { $x['status'] = 'closed'; return $x; });
$ab = $full('b', "invite/about?inv={$old['id']}&code={$r['code']}", array(), 'GET');
$ok($ab['url'] === '' && $ab['from']['name'] !== '' && $list('b') === array(), 'closed: no way in, but who it was; gone from the list', $ab);

$gapless();
$invite('a', 'b', $r['code']);
$ack($list('b')[0]['id'], 'coming');
$sent();
$ok($invite('a', 'b', $r['code'])['new'] === 0 && $sent() === array(), 'on the way: not called again');
$ok($invite('a', 'b', $r2['code'])['new'] === 1, 'came, and then another room: a new invitation at once');

/* settings of the invited: the inviter sees nothing of it */
$fresh = function () use ($gapless, $r, $invite, $sent) { // the same room: the site lets one address open only a few
    $gapless();
    $sent();
    return array($invite('a', 'b', $r['code']), $sent(), $r);
};
$norm = function ($i) { unset($i['inv'][0]['id']); return $i; };
[$usual] = $fresh();
$full('b', 'push/settings', array('mute' => $pub('a'), 'muted' => true));
[$i, $s, $r] = $fresh();
$l = $list('b');
$ok($norm($i) === $norm($usual) && $s === array() && !empty($l[0]['quiet']), 'muted friend: no notification, in the list without a toast, the inviter sees the usual', array($i, $s, $l));
$ack($l[0]['id'], 'got');
$ok($poll('a', $r['code'])['inv'][0]['s'] === 'sent', 'muted: stays «فرستاده شد»');
$full('b', 'push/settings', array('mute' => $pub('a'), 'muted' => false));
$ok($full('b', 'push/settings', array('mute' => $pub('c'), 'muted' => true))['set']['mute'] === array(), 'only friends can be muted');
$full('b', 'push/settings', array('on' => false));
[$i, $s] = $fresh();
$ok($norm($i) === $norm($usual) && $s === array() && $list('b') === array(), 'switched off: nothing arrives, the inviter sees the usual', array($i, $s));
$full('b', 'push/settings', array('on' => true));
$h = (int) (new DateTime('now', new DateTimeZone('Asia/Tehran')))->format('G');
$q = $full('b', 'push/settings', array('quiet' => array($h, ($h + 1) % 24), 'tz' => 'Asia/Tehran'));
[$i, $s] = $fresh();
$ok($q['set']['quiet'] === array($h, ($h + 1) % 24) && $s === array() && count($list('b')) === 1 && $norm($i) === $norm($usual), 'quiet hours: no notification, inside the site as usual', array($q, $s));
$full('b', 'push/settings', array('quiet' => array(($h + 1) % 24, $h), 'tz' => 'Asia/Tehran'));
$ok($fresh()[1] === array('b'), 'outside of them, over midnight: it rings');
$ok($full('b', 'push/settings', array('quiet' => array(5, 5)))['http'] === 400 && $full('b', 'push/settings', array('quiet' => array(5, 24)))['http'] === 400, 'hours that are none: refused');
$full('b', 'push/settings', array('quiet' => null));
$ok($fresh()[1] === array('b'), 'quiet hours off again');

/* blocked */
$full('b', 'block', array('id' => $pub('a')));
$gapless();
$i = $invite('a', 'b', $r['code']);
$ok($sent() === array() && $list('b') === array(), 'blocked: nothing gets through', $i);
$full('b', 'block', array('id' => $pub('a'), 'unblock' => true));
update_user_meta($U['a'], 'kmpr_friends', array($U['b'], $U['c']));
update_user_meta($U['b'], 'kmpr_friends', array($U['a']));

/* a friend first, the room after that; a table of four: opposite the friend */
$gapless();
$sent();
$go = $full('a', 'invite', array('to' => array($pub('b')), 'game' => $hk));
$ok(!empty($go['url']) && $sent() === array(), 'no room yet: nothing is sent', $go);
$t = $room('a', $hk, '/kmpr/v1/games/hokm4');
$l = $list('b');
$ok(($t['inv'][0]['s'] ?? '') === 'sent' && $sent() === array('b') && strpos($l[0]['url'] ?? '', 'by=0') !== false, 'table for four: the invitation goes with the room and says who invites', $l);
$j = $full('b', "/kmpr/v1/games/hokm4/{$t['code']}/join", array('game' => $hk, 'player_id' => $pid('b'), 'nickname' => 'QC b', 'avatar' => 'bot:20', 'by' => '0'));
$ok(($j['seat'] ?? -1) === ($t['seat'] + 2) % 4, 'and the guest sits opposite', array($t['seat'] ?? '', $j['seat'] ?? $j));
$gapless();
$c = $full('b', 'invite', array('to' => array($pub('a')), 'game' => $hk, 'code' => $t['code']));
$ok(strpos($list('a')[0]['url'] ?? '', 'by=1') !== false, 'invited by the second one: opposite that one', $list('a'));
$ok($full('c', 'invite', array('to' => array($pub('a')), 'game' => $hk, 'code' => $t['code']))['http'] === 403, 'only who sits there invites into it');

/* sending: to the fake service of the test */
$sent();
$note = kmpr_inv_note(array('from' => $U['a'], 'game' => $xo, 'url' => home_url('/games/xo/?room=ABC234&inv=' . str_repeat('a', 32))));
$ok(array_keys($note) === array('n', 'g', 'u') && strpos($note['u'], '/') === 0, 'the notification carries nickname, game, room', $note);
$job  = array(array('to' => $U['b'], 'data' => $note, 'ttl' => 900, 'topic' => str_repeat('a', 32), 'until' => time() + 900));
$st   = kmpr_push_deliver($job);
$ok(array_values($st) == array(201, 201, 410) || count(array_filter($st, fn($x) => $x === 201)) === 2, 'two devices take it, one is gone', $st);
$ok($cnt('b') === 2, 'the dead device is removed');
$ok(kmpr_push_deliver(array(array('until' => time() - 1) + $job[0])) === array(), 'too late: not sent any more');
$fail = array(array('to' => $U['c']) + $job[0]);
for ($i = 0; $i < 4; $i++) kmpr_push_deliver($fail);
$ok($cnt('c') === 1, 'refused four times: still there');
kmpr_push_deliver($fail);
$ok($cnt('c') === 0, 'the fifth time: removed');
wp_set_password('Qc-' . wp_generate_password(20), $U['b']);
$ok($cnt('b') === 0, 'a new password: no device left');
foreach (array_filter($codes) as $c) {
    $wpdb->delete(kmpr_games_rooms_table(), array('code' => $c));
}
echo ($n - $no) . '/' . $n . "\n";
