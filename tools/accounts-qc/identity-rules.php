// Rules of «one person, one player» on the server. Run: sh wp.sh "$(cat identity-rules.php)"  (inc/player-names.php, inc/player-link.php)
global $wpdb; $bad = 0; $T = kmpr_games_players_table();
$ok = function ($c, $t, $x = null) use (&$bad) { $bad += $c ? 0 : 1; echo ($c ? 'PASS ' : 'FAIL ') . $t . ($c ? '' : ' ' . wp_json_encode($x, JSON_UNESCAPED_UNICODE)) . "\n"; };
$P = fn($n) => sprintf('aaaaaaaa-7777-4777-8777-%012d', $n);
$clean = function () use ($wpdb, $T) {
	foreach ((array) $wpdb->get_col("SELECT DISTINCT user_id FROM $T WHERE player_id LIKE 'aaaaaaaa-7777-%' AND user_id > 0") as $u) { require_once ABSPATH . 'wp-admin/includes/user.php'; wp_delete_user((int) $u); }
	foreach (get_users(array('search' => 'qcid*', 'search_columns' => array('user_email'))) as $u) { require_once ABSPATH . 'wp-admin/includes/user.php'; $wpdb->delete($T, array('user_id' => $u->ID)); wp_delete_user($u->ID); }
	$wpdb->query("DELETE FROM $T WHERE player_id LIKE 'aaaaaaaa-7777-%'"); $wpdb->query('DELETE FROM ' . kmpr_games_table() . " WHERE player_id LIKE 'aaaaaaaa-7777-%'");
	foreach (array('kmpr_acct_alias', 'kmpr_player_merged') as $o) { $m = (array) get_option($o, array()); foreach (array_keys($m) as $k) { if (strpos($k, 'aaaaaaaa-7777-') === 0) unset($m[$k]); } update_option($o, $m, false); }
	$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '\\_transient%kmpr\\_ar\\_%' OR option_name LIKE '\\_transient%kmpr\\_grl\\_%' OR option_name LIKE '\\_transient%kmpr\\_l_\\_%'"); wp_cache_flush();
};
$call = function ($route, $body) { $r = new WP_REST_Request('POST', '/kmpr/v1/' . $route); $r->set_header('X-KMPR-Acct', '1'); $r->set_header('Content-Type', 'application/json'); $r->set_body(wp_json_encode($body)); $x = rest_do_request($r); $s = rest_get_server(); $x = apply_filters('rest_post_dispatch', $x, $s, $r); $d = $x->get_data(); $d = is_array($d) ? $d : array(); $d['_s'] = $x->get_status(); return $d; };
$name = fn($n) => (string) $wpdb->get_var($wpdb->prepare("SELECT nickname FROM $T WHERE player_id = %s", $P($n)));
$held = fn($n) => $wpdb->get_var($wpdb->prepare("SELECT name_key FROM $T WHERE player_id = %s", $P($n)));
add_filter('pre_option_options_acct_notify_signup', fn() => '0');
$_SERVER['REMOTE_ADDR'] = '127.0.0.1'; $clean(); wp_set_current_user(0); @ob_start();

/* names */
$ok(kmpr_name_key('علي  كاظمي') === kmpr_name_key('علی‌کاظمی') && kmpr_name_key('Ali ۲') === 'ali2' && kmpr_name_key('آرش') === kmpr_name_key('ارش') && kmpr_name_key('😀') !== '' && kmpr_name_key('😀') !== kmpr_name_key('😎'), 'the same name in every spelling', array(kmpr_name_key('علي  كاظمي'), kmpr_name_key('😀')));
$r = $call('games/profile', array('player_id' => $P(1), 'nickname' => 'کیوسی یگانه')); $ok($r['ok'] && $name(1) === 'کیوسی یگانه', 'a free name is taken', $r);
$r = $call('games/profile', array('player_id' => $P(2), 'nickname' => 'كيوسي  يگانه')); $ok($r['_s'] === 409 && $r['code'] === 'name_taken' && count($r['suggest']) === 3 && !kmpr_name_holder(kmpr_name_key($r['suggest'][0])), 'the same in Arabic letters is refused, three free ones offered', $r);
$ok($name(2) === '', 'nothing was saved for the second');
$r = $call('games/presence', array('player_id' => $P(2), 'nickname' => 'کیوسی یگانه', 'where' => 'hub')); $ok(($r['name']['now'] ?? '') === 'کیوسی یگانه ۲' && $r['name']['taken'] === true && $name(2) === 'کیوسی یگانه ۲', 'an old browser with a taken name plays under a number and is told', $r['name'] ?? null);
$ok(in_array('کیوسی یگانه ۲', array_column($r['online'], 'nick'), true), 'the list of who is here shows the number');
$r = $call('games/presence', array('player_id' => $P(2), 'nickname' => 'کیوسی یگانه ۲', 'where' => 'hub')); $ok(!isset($r['name']), 'told once: the browser now says the same');
$r = $call('games/presence', array('player_id' => $P(1), 'nickname' => 'چیز دیگر', 'where' => 'hub')); $ok(($r['name']['now'] ?? '') === 'کیوسی یگانه' && !$r['name']['taken'] && $name(1) === 'کیوسی یگانه', 'the heartbeat never changes a name', $r['name'] ?? null);
$r = $call('games/profile', array('player_id' => $P(1), 'nickname' => 'کیوسی دوم')); $ok($r['ok'] && $name(1) === 'کیوسی دوم', 'the holder may take another one');
$r = $call('games/profile', array('player_id' => $P(2), 'nickname' => 'کیوسی یگانه')); $ok($r['ok'], 'and leaves the old one free', $r);
$r = $call('games/profile', array('player_id' => $P(3), 'nickname' => 'مهمان')); $ok($r['_s'] === 409, 'nobody can be called «مهمان»');
$r = $call('games/presence', array('player_id' => $P(3), 'nickname' => 'مهمان', 'where' => 'hub')); $ok(!isset($r['name']) && $held(3) === null, 'the word of the site for the nameless holds no name');
$wpdb->update($T, array('last_seen_at' => gmdate('Y-m-d H:i:s', time() - 59 * 86400)), array('player_id' => $P(1)));
$r = $call('games/profile', array('player_id' => $P(3), 'nickname' => 'کیوسی دوم')); $ok($r['_s'] === 409, '59 days away: still theirs');
$wpdb->update($T, array('last_seen_at' => gmdate('Y-m-d H:i:s', time() - 61 * 86400)), array('player_id' => $P(1)));
$r = $call('games/profile', array('player_id' => $P(3), 'nickname' => 'کیوسی دوم')); $ok($r['ok'] && $held(1) === null, '61 days away: free for the next');
$r = $call('games/presence', array('player_id' => $P(1), 'nickname' => 'کیوسی دوم', 'where' => 'hub')); $ok(($r['name']['now'] ?? '') === 'کیوسی دوم ۲', 'back after that: a number, records stay', $r['name'] ?? null);
$q = $wpdb->suppress_errors(true); $two = $wpdb->query($wpdb->prepare("UPDATE $T SET name_key = %s WHERE player_id = %s", $held(3), $P(1))); $wpdb->suppress_errors($q); $ok($two === false, 'the database itself refuses two holders');

/* members */
$d = fn($snake) => array('v' => 1, 'games' => array('snake' => array('best' => $snake, 'plays' => 3, 'time' => 9, 'ach' => array('a' . $snake), 'last' => 1, 'at' => $snake)), 'kv' => array('kmpr_lessons_done' => "[$snake]"));
$r = $call('account/register', array('name' => 'کیوسی یگانه', 'email' => 'qcid1@example.com', 'password' => 'Qc-pass-4242', 'pid' => $P(4), 'data' => $d(1))); $ok($r['_s'] === 409 && $r['code'] === 'name_taken' && !email_exists('qcid1@example.com'), 'a new account does not take a guest\'s name', $r);
$r = $call('account/register', array('name' => 'کیوسی دوم', 'email' => 'qcid1@example.com', 'password' => 'Qc-pass-4242', 'pid' => $P(3), 'data' => $d(1))); $ok(!empty($r['user']) && $r['pid'] === $P(3) && $r['user']['light'] === false, 'with the name of this very device it does', $r);
$m1 = (int) ($r['user']['id'] ?? 0); $wpdb->update($T, array('last_seen_at' => '2020-01-01 00:00:00'), array('player_id' => $P(3)));
wp_set_current_user(0); $r = $call('games/profile', array('player_id' => $P(5), 'nickname' => 'کیوسی دوم')); $ok($r['_s'] === 409, 'a member\'s name is kept however long they are away');

/* connect by code */
$wpdb->insert(kmpr_games_table(), array('game_id' => 1, 'player_id' => $P(2), 'nickname' => 'کیوسی یگانه', 'score' => 70, 'duration_ms' => 1, 'plays' => 2, 'created_at' => gmdate('Y-m-d H:i:s'), 'last_played_at' => gmdate('Y-m-d H:i:s')));
$wpdb->insert(kmpr_games_table(), array('game_id' => 1, 'player_id' => $P(6), 'nickname' => 'x', 'score' => 90, 'duration_ms' => 1, 'plays' => 5, 'created_at' => gmdate('Y-m-d H:i:s'), 'last_played_at' => gmdate('Y-m-d H:i:s')));
$r = $call('account/link/new', array('pid' => $P(99), 'data' => $d(1))); $ok($r['_s'] === 400, 'no code for somebody without a name');
$t = $call('account/link/new', array('pid' => $P(2), 'data' => $d(10))); $ok(preg_match('/^\d{8}$/', $t['code'] ?? '') && strlen($t['token']) === 40, 'a guest gets a code');
$r = $call('account/link/look', array('code' => '00000000')); $ok($r['_s'] === 404, 'a wrong code says nothing');
$fa = strtr($t['code'], array_combine(array_map('strval', range(0, 9)), array('۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹')));
$r = $call('account/link/look', array('code' => mb_substr($fa, 0, 4) . ' ' . mb_substr($fa, 4), 'pid' => $P(6))); $ok(($r['who']['nickname'] ?? '') === 'کیوسی یگانه' && $r['same'] === false && strpos(wp_json_encode($r), 'aaaaaaaa-7777') === false, 'the code in Persian digits shows who it is, never the player id', $r);
$ok($call('account/link/look', array('code' => $t['code'], 'pid' => $P(2)))['same'] === true, 'the same device is recognised');
$r = $call('account/link/join', array('code' => $t['code'], 'pid' => $P(6), 'data' => $d(20))); $L = (int) ($r['user']['id'] ?? 0);
$ok($L && $r['user']['light'] && $r['pid'] === $P(2) && $r['user']['nick'] === 'کیوسی یگانه', 'the second device is that player now', $r);
$ok($r['data']['games']['snake']['best'] === 20 && $r['data']['games']['snake']['ach'] === array('a10', 'a20') && $r['data']['kv']['kmpr_lessons_done'] === '[10,20]', 'and has the data of both', $r['data'] ?? null);
$row = $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . kmpr_games_table() . ' WHERE game_id = 1 AND player_id = %s', $P(2)), ARRAY_A); $ok((int) $row['score'] === 90 && (int) $row['plays'] === 7 && !$wpdb->get_var($wpdb->prepare('SELECT COUNT(*) FROM ' . kmpr_games_table() . ' WHERE player_id = %s', $P(6))), 'one line on the board, the better record, plays added', $row);
wp_set_current_user(0); $r = $call('account/link/join', array('code' => $t['code'], 'pid' => $P(7), 'data' => $d(1))); $ok($r['_s'] === 404, 'a code works once');
$r = $call('account/link/join', array('token' => $t['token'], 'pid' => $P(7), 'data' => $d(1))); $ok($r['_s'] === 404, 'the link too');
$ok($call('account/link/state', array('token' => $t['token']))['state'] === 'done', 'the first device hears of it');
$r = $call('account/device', array('pid' => $P(2))); $ok(!empty($r['signed']) && get_current_user_id() === $L, 'and gets its session with its own player id', $r);
wp_set_current_user(0); $r = $call('account/device', array('pid' => $P(3))); $ok(empty($r['signed']) && !empty($r['member']), 'an account with e-mail never opens that way', $r);
/* direction: whoever types receives */
$t = $call('account/link/new', array('pid' => $P(5) , 'data' => $d(1))); $ok($t['_s'] === 400, 'no name, no code (again)');
$call('games/profile', array('player_id' => $P(5), 'nickname' => 'کیوسی مهاجم')); $t = $call('account/link/new', array('pid' => $P(5), 'data' => $d(1)));
wp_set_current_user($m1); $r = $call('account/link/join', array('token' => $t['token'], 'pid' => $P(3), 'data' => $d(1))); $ok($r['_s'] === 409 && $r['code'] === 'turn' && !kmpr_acct_pid_owner($P(5)), 'a guest\'s link cannot get into the account of a member who opens it', $r);
$t = $call('account/link/new', array('pid' => $P(3), 'data' => null)); wp_set_current_user($L); $r = $call('account/link/join', array('token' => $t['token'], 'pid' => $P(2), 'data' => $d(30)));
$ok(($r['user']['id'] ?? 0) === $m1 && !get_userdata($L) && !$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $T WHERE player_id = %s", $P(2))) && kmpr_acct_pid_owner($P(2)) === $m1 && kmpr_acct_pid_owner($P(6)) === $m1, 'an account without e-mail goes into the other one with everything', $r);
$ok($r['data']['games']['snake']['best'] === 30, 'with its data', $r['data']['games'] ?? null);
wp_set_current_user(0); $r = $call('games/presence', array('player_id' => $P(6), 'nickname' => 'هر چه', 'where' => 'hub')); $ok(($r['name']['now'] ?? '') === 'کیوسی دوم', 'an old device id of theirs is still them', $r['name'] ?? null);
$adm = get_users(array('role' => 'administrator', 'number' => 1, 'fields' => 'ID'))[0]; wp_set_current_user((int) $adm); $ok($call('account/link/new', array('pid' => '', 'data' => null))['_s'] === 403, 'no code for an account with rights on the site'); wp_set_current_user(0);
/* e-mail for a light account */
$t = $call('account/link/new', array('pid' => $P(5), 'data' => $d(1))); $r = $call('account/link/join', array('token' => $t['token'], 'pid' => $P(8), 'data' => $d(2))); $L = (int) $r['user']['id'];
$r = $call('account/secure', array('email' => 'qcid1@example.com', 'password' => 'Qc-pass-4242')); $ok($r['_s'] === 409 && $r['code'] === 'taken', 'an e-mail address that is in use is refused');
$r = $call('account/secure', array('email' => 'qcid2@example.com', 'password' => 'Qc-pass-4242')); $ok($r['ok'] && !$r['user']['light'] && $r['user']['hasEmail'] && wp_check_password('Qc-pass-4242', get_userdata($L)->user_pass, $L), 'e-mail and password on the same account', $r);
wp_set_current_user(0); $ok(empty($call('account/device', array('pid' => $P(5)))['signed']), 'from then on only these open it');
for ($i = 0; $i < 14; $i++) { $r = $call('account/link/look', array('code' => '1111111' . $i % 10)); } $ok($r['_s'] === 429, 'guessing codes ends after twelve');
/* the owner's panel */
$tw = kmpr_panel_rest_players_twins(); $ok(is_array($tw['groups']), 'the panel lists people with the same name'); $wpdb->query($wpdb->prepare("INSERT INTO $T (player_id, nickname, last_seen_at, first_seen, plays_total, name_key, name_base) VALUES (%s,'کیوسی همنام',UTC_TIMESTAMP(),UTC_TIMESTAMP(),4,'کیوسیهمنام','کیوسیهمنام'),(%s,'کیوسی همنام ۲',UTC_TIMESTAMP(),UTC_TIMESTAMP(),2,'کیوسیهمنام2','کیوسیهمنام')", $P(20), $P(21)));
$g = array_values(array_filter(kmpr_panel_rest_players_twins()['groups'], fn($g) => $g['name'] === 'کیوسی همنام')); $ok(count($g) === 1 && count($g[0]['items']) === 2, '«…» and «… ۲» stand together', $g);
$q = new WP_REST_Request('POST', '/'); $q->set_param('pids', array($P(20), $P(21))); $r = kmpr_panel_rest_players_merge($q); $ok(!is_wp_error($r) && $r['player']['plays'] === 6 && $r['player']['nickname'] === 'کیوسی همنام' && kmpr_player_merged_to($P(21)) === $P(20), 'one press makes them one', $r);
@ob_end_flush(); $clean(); echo $bad ? "$bad FAILED\n" : "all passed\n";
