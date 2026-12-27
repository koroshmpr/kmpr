/* Rules of the friend requests on the server (needs friends-seed.php QC_DO=seed; accounts are on in memory only).
   Run: tools/accounts-qc/wp.sh "$(cat friends-rules.php)" */
add_filter('pre_option_options_acct_on', fn() => '1');
add_filter('pre_option_options_friends_on', fn() => '1');
$U = array();
foreach (array('a', 'b', 'c') as $k) {
    $U[$k] = get_user_by('login', 'qcfr' . $k)->ID;
}
$pub  = fn($k) => substr(hash('sha256', get_user_meta($U[$k], 'kmpr_pid', true)), 0, 10);
$call = function ($who, $path, $body = array(), $method = 'POST') use ($U) {
    wp_set_current_user($who ? $U[$who] : 0);
    $q = new WP_REST_Request($method, strpos($path, '/') === 0 ? $path : '/kmpr/v1/account/friends' . ($path ? '/' . $path : ''));
    $q->set_header('X-KMPR-Acct', '1');
    $q->set_header('Content-Type', 'application/json');
    $q->set_body(wp_json_encode($body));
    $r = apply_filters('rest_post_dispatch', rest_ensure_response(rest_do_request($q)), rest_get_server(), $q);
    return json_decode(wp_json_encode($r->get_data()), true) + array('http' => $r->get_status());
};
$n  = 0;
$no = 0;
$ok = function ($c, $t, $x = '') use (&$n, &$no) {
    $n++;
    $no += $c ? 0 : 1;
    echo ($c ? 'ok   ' : 'FAIL ') . $t . ($c || $x === '' ? '' : ' :: ' . (is_string($x) ? $x : wp_json_encode($x, JSON_UNESCAPED_UNICODE))) . "\n";
};
$wipe = function () use ($U) {
    foreach ($U as $u) {
        foreach (array('kmpr_friends', 'kmpr_freq_in', 'kmpr_freq_out', 'kmpr_blocked', 'kmpr_findable', 'kmpr_fr_news') as $k) {
            delete_user_meta($u, $k);
        }
        kmpr_acct_reset_count('frq', (string) $u);
    }
};
$who   = fn($me, $k) => $call($me, 'who', array('players' => array($pub($k), 'ffffffffff', 'nonsense')))['who'][$pub($k)] ?? '';
$ask   = fn($me, $k) => $call($me, 'request', array('player' => $pub($k)));
$fake  = fn($n) => range(8000001, 8000000 + $n);
$beat  = fn($k) => $call($k, '/kmpr/v1/games/presence', array('player_id' => get_user_meta($U[$k], 'kmpr_pid', true), 'nickname' => 'QC', 'where' => 'hub'));

$wipe();
$r = $call('', 'who', array('players' => array($pub('b'), 'ffffffffff')));
$ok(($r['who'][$pub('b')] ?? '') === 'add' && empty($r['who']['ffffffffff']), 'guest: member known, stranger not', $r);
$ok($call('', 'request', array('player' => $pub('b')))['http'] === 401, 'guest cannot ask');
$ok($who('a', 'a') === '', 'nothing for myself');
$ok(($ask('a', 'a')['code'] ?? '') === 'self', 'not myself');
$ok(($ask('a', 'b')['state'] ?? '') === 'sent' && $who('a', 'b') === 'sent' && $who('b', 'a') === 'asked', 'request by player');
$ok(($call('a', 'request', array('player' => 'ffffffffff'))['http']) === 404, 'unknown player 404');
$ok(($call('a', 'request', array('player' => get_user_meta($U['b'], 'kmpr_pid', true)))['http']) === 404, 'a full id is not accepted');
$b = $beat('b');
$ok($b['friendReqs'] === 1 && $b['friendAsks'][0]['player'] === $pub('a') && !isset($b['friendAsks'][0]['id']), 'heartbeat tells of the request', $b['friendAsks'] ?? '');
$r = $call('b', 'respond', array('player' => $pub('a'), 'accept' => true));
$ok($r['ok'] && $r['friends'][0]['id'] === $pub('a') && $who('a', 'b') === 'friends', 'accept by public id');
$a = $beat('a');
$ok(count($a['friendNews']) === 1 && $a['friendNews'][0]['player'] === $pub('b'), 'the one who asked hears of it');
$call('a', 'seen', array('players' => array($pub('b'))));
$ok($beat('a')['friendNews'] === array(), 'and only once');
$l   = $call('a', '', array(), 'GET');
$raw = wp_json_encode(array($l, $a, $b));
$ok(strpos($raw, 'aaaaaaaa-5555') === false && strpos($raw, 'qcfr') === false && strpos($raw, '@example') === false && !preg_match('/"(id|from)":' . $U['b'] . '\b/', $raw), 'no full id, number, e-mail or login');
$ok(($l['friends'][0]['seen'] ?? '') !== '' || $l['friends'][0]['online'], 'last seen in words', $l['friends'][0]);
$call('a', 'remove', array('id' => $pub('b')));
$ok($who('a', 'b') === 'add' && $who('b', 'a') === 'add', 'remove');
$ask('a', 'b');
$ok(($ask('b', 'a')['state'] ?? '') === 'friends', 'both ask = friends');
$wipe();
$ask('a', 'b');
$call('b', 'respond', array('player' => $pub('a'), 'accept' => false));
$ok($who('a', 'b') === 'add' && $beat('a')['friendNews'] === array(), 'refuse is silent');
// a block looks like any other request
$wipe();
$normal = $ask('a', 'c');
$call('b', 'block', array('id' => $pub('a')));
$blocked = $ask('a', 'b');
$ok($normal === $blocked, 'blocked: the same answer', $blocked);
$ok($who('a', 'b') === 'sent' && count($call('a', '', array(), 'GET')['outgoing']) === 2, 'blocked: looks sent, also later');
$ok($beat('b')['friendReqs'] === 0 && $call('b', '', array(), 'GET')['incoming'] === array(), 'blocked: nothing arrives');
$ok($who('b', 'a') === '' && ($ask('b', 'a')['code'] ?? '') === 'my_block', 'my own block: no button, honest word');
$call('b', 'block', array('id' => $pub('a'), 'unblock' => true));
$ok($who('a', 'b') === 'add', 'unblocked: can ask again');
// not findable
$wipe();
update_user_meta($U['b'], 'kmpr_findable', '0');
$ok($who('a', 'b') === '' && $who('', 'b') === '' && $ask('a', 'b')['http'] === 404, 'not findable: no button, 404');
$ok(($ask('b', 'a')['state'] ?? '') === 'sent' && ($ask('a', 'b')['state'] ?? '') === 'friends', 'not findable, but asked me: I can accept');
// caps
$wipe();
update_user_meta($U['b'], 'kmpr_freq_in', array_fill_keys($fake(50), time()));
$r = $ask('a', 'b');
$ok($r['http'] === 409 && $r['code'] === 'later' && $who('a', 'b') === 'add' && strpos($r['message'], 'پر') === false, 'their requests are full: neutral', $r);
$wipe();
update_user_meta($U['b'], 'kmpr_friends', $fake(200));
$ok(($ask('a', 'b')['code'] ?? '') === 'later', 'their list is full: neutral');
$wipe();
update_user_meta($U['a'], 'kmpr_friends', $fake(200));
$r = $ask('a', 'b');
$ok(($r['code'] ?? '') === 'full' && strpos($r['message'], '۲۰۰') !== false, 'my list is full: said', $r);
$call('b', 'block', array('id' => $pub('a')));
$ok($ask('a', 'b') === $r, 'my list is full: the same when blocked');
$wipe();
$ask('b', 'a');
update_user_meta($U['a'], 'kmpr_friends', $fake(200));
$ok(($call('a', 'respond', array('player' => $pub('b'), 'accept' => true))['code'] ?? '') === 'full' && count(get_user_meta($U['a'], 'kmpr_friends', true)) === 200, 'accept with a full list drops nobody');
$wipe();
update_user_meta($U['a'], 'kmpr_freq_out', array_fill_keys($fake(50), time()));
$ok(($ask('a', 'b')['code'] ?? '') === 'full', '50 of mine without an answer');
$wipe();
for ($i = 0; $i < 30; $i++) {
    $last = $ask('a', 'b');
}
$ok(!empty($last['ok']) && $ask('a', 'b')['http'] === 429, '30 an hour');
// invitations with public ids
$wipe();
$ask('a', 'b');
$ask('b', 'a');
$xo = kmpr_fr_game_id('xo');
$ok(!empty($call('a', 'invite', array('to' => array($pub('b')), 'game' => $xo, 'code' => 'QCQCQ1234'))['ok']), 'invite by public id');
$i = $beat('b')['invites'];
$ok(count($i) === 1 && $i[0]['from'] === $pub('a'), 'invitation arrives, from = public id', $i);
$wipe();
delete_transient('kmpr_finv_' . $U['b']);
echo ($n - $no) . '/' . $n . "\n";
