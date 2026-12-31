/* The numbers of the owner's panel against the database, and each number of «خانه» against the screen it opens.
   Run: sh tools/accounts-qc/wp.sh "$(cat tools/site-qc/panel-numbers.test.php)"   (local site, reads only) */
wp_set_current_user(get_users(['role' => 'administrator', 'number' => 1, 'fields' => 'ids'])[0]);
global $wpdb;
$get = function ($p, $q = []) {
	$r = new WP_REST_Request('GET', '/kmpr/v1/panel/' . $p);
	$r->set_query_params($q);
	$x = rest_do_request($r);
	return $x->get_status() === 200 ? json_decode(json_encode($x->get_data()), true) : exit("FAIL $p: HTTP " . $x->get_status() . "\n");
};
$bad = 0;
$same = function ($what, ...$n) use (&$bad) {
	$ok = count(array_unique($n)) === 1;
	$bad += $ok ? 0 : 1;
	echo $ok ? 'ok   ' : 'FAIL ', $what, ' ', implode(' = ', $n), "\n";
};
$one = fn($sql) => (int) $wpdb->get_var($sql);
$pt  = kmpr_games_players_table();
$st  = kmpr_games_table();
$tz  = new DateTimeZone('Asia/Tehran');
$day = fn($back) => (new DateTime("today -$back days", $tz))->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s');
$key = fn($back) => (new DateTime("today -$back days", $tz))->format('Ymd');
$raw = kmpr_am_stats_raw();
$plays = function ($from, $to) use ($raw, $key) {
	$n = 0;
	for ($i = $from; $i <= $to; $i++) foreach ((array) ($raw[$key($i)] ?? []) as $k => $v) $n += preg_match('/^pl\.\d+$/', $k) ? (int) $v : 0;
	return $n;
};

foreach ([1, 7, 30] as $d) {
	$h = $get('dashboard', ['days' => $d]);
	$c = $h['cards'];
	$f = $day($d - 1);
	$same("$d days: active players, database, list", $c['active']['cur'], $one("SELECT COUNT(*) FROM $pt WHERE last_seen_at >= '$f'"), $get('players', ['period' => (string) $d])['total']);
	$same("$d days: new players, database, list", $c['players']['cur'], $one("SELECT COUNT(*) FROM $pt WHERE first_seen >= '$f'"), $get('players', ['period' => (string) $d, 'kind' => 'new'])['total']);
	$same("$d days: new players of the period before", $c['players']['was'], $one("SELECT COUNT(*) FROM $pt WHERE first_seen >= '{$day(2 * $d - 1)}' AND first_seen < '$f'"));
	$same("$d days: games played", $c['plays']['cur'], $plays(0, $d - 1));
	$same("$d days: games played before", $c['plays']['was'], $plays($d, 2 * $d - 1));
	$same("$d days: sum of the best games is not more than all", 1, (int) (array_sum(array_column($h['top'], 'plays')) <= $c['plays']['cur']));
}
$h = $get('dashboard', ['days' => 7]);
$same('14 bars', 14, count($h['trend']));
$same('the last seven bars are the week', array_sum(array_slice(array_column($h['trend'], 'n'), -7)), $h['cards']['plays']['week']);
$b = $get('badges');
$same('numbers in the menu and on «خانه»', json_encode($b), json_encode($h['badges']));

$rows = function ($p, $q) use ($get) { // walks through all pages, as «بیشتر» does
	for ($n = 0, $off = 0; $off !== null; $n += count($x['items']), $off = $x['next']) $x = $get($p, $q + ['offset' => $off]);
	return $n;
};
$fb = $get('feedback');
$count = fn($list, $key) => array_column($list, 'count', 'key')[$key] ?? -1;
$same('new feedback: menu, screen, database', $b['feedback'], $count($fb['statuses'], 'new'), $one("SELECT COUNT(*) FROM {$wpdb->posts} p LEFT JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_gfb_status' WHERE p.post_type = 'game_feedback' AND p.post_status = 'private' AND (m.meta_value = 'new' OR m.meta_value IS NULL)"), $rows('feedback', ['status' => 'new']));
$same('all feedback', $fb['total'], $one("SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_type = 'game_feedback' AND post_status = 'private'"));
$rq = $get('requests');
$same('all requests', $rq['total'], $one("SELECT COUNT(*) FROM {$wpdb->posts} WHERE post_type = 'project_request' AND post_status = 'publish'"));
$same('new requests: number on the tab, rows behind it', $count($rq['statuses'], 'new'), $rows('requests', ['status' => 'new']));
$wait = $one("SELECT COUNT(DISTINCT p.ID) FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON m.post_id = p.ID WHERE p.post_type = 'project_request' AND p.post_status = 'publish' AND ((m.meta_key = '_kmpr_status' AND m.meta_value = 'new') OR m.meta_key = '_kmpr_unread')");
$same('requests that wait: menu, database', $b['requests'], $wait);
$same('comments: menu, «خانه», database', $b['comments'], $h['cards']['comments']['pending'], $one("SELECT COUNT(*) FROM {$wpdb->comments} WHERE comment_approved = '0'"));
$sub = $get('subs');
$same('subscriptions that wait: menu, screen', $b['subs'], $sub['pending'], count(array_filter($sub['requests'], fn($r) => ($r['status'] ?? '') === 'pending')));
$rm = $get('roadmap');
$same('roadmap: menu, screen', $b['roadmap'], array_sum(array_map(fn($p) => $p['counts']['inbox'] ?? 0, $rm['products'])));
$ch = $get('channels');
$same('channels that failed: menu, screen', $b['channels'], $ch['counts']['failed_24h']);
$on = $get('online');
$same('running rooms: menu, «خانه», screen', $b['live'], $h['cards']['matches']['live'], count($on['rooms']));
$rec = $get('records');
$same('records: total, database', $rec['total'], $one("SELECT COUNT(*) FROM $st WHERE score > 0"));
$same('players: list, database', $get('players')['total'], $one("SELECT COUNT(*) FROM $pt WHERE plays_total > 0 OR user_id > 0"));
$same('everybody who ever came: «همه», database', $get('players', ['kind' => 'all'])['total'], $h['cards']['active']['total'], $one("SELECT COUNT(*) FROM $pt"));
$ga = $get('games')['items'];
$pl = array_column($ga, 'plays7', 'id');
$same('games: plays of the week per game against «خانه»', 0, count(array_filter($h['top'], fn($t) => ($pl[$t['id']] ?? -1) !== $t['plays'])));
echo $bad ? "$bad FAILED\n" : "all ok\n";
