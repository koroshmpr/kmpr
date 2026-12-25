/* Rows for profile.test.js. QC_DO=seed | clean. Only ids that begin with aaaaaaaa-7777-4777-8777-, names with «QC». */
global $wpdb;
$t = kmpr_games_table();
$p = kmpr_games_players_table();
$pre = 'aaaaaaaa-7777-4777-8777-';
$like = $wpdb->esc_like($pre) . '%';
$n = (int) $wpdb->query($wpdb->prepare("DELETE FROM {$t} WHERE player_id LIKE %s", $like)) + (int) $wpdb->query($wpdb->prepare("DELETE FROM {$p} WHERE player_id LIKE %s", $like));
$games = array_flip(kmpr_me_games());
$use = array('snake', 'jota', 'type-code', 'stack-memory', 'math-sprint');
if (getenv('QC_DO') === 'seed') {
    $id = fn($k) => $pre . str_pad((string) $k, 12, '0', STR_PAD_LEFT);
    $names = array(1 => 'QC نگار', 2 => 'QC سهراب', 3 => 'QC مهسا', 4 => 'QC یک اسم خیلی خیلی دراز', 5 => 'QC آرش');
    $faces = array(1 => 'gorbeh', 2 => 'bot', 3 => 'gorbeh', 4 => 'bot', 5 => 'gorbeh');
    $xp = array(1 => 5200, 2 => 5320, 3 => 9400, 4 => 3100, 5 => 12400);
    foreach ($names as $k => $name) {
        $wpdb->insert($p, array('player_id' => $id($k), 'nickname' => $name, 'avatar' => $faces[$k] . ':' . 40 * $k, 'xp' => $xp[$k], 'wins' => 3 * $k, 'losses' => $k, 'draws' => $k === 1 ? 1 : 0, 'last_seen_at' => '2026-12-01 10:00:0' . $k, 'first_seen' => '2026-12-01 09:00:00'));
        if ($wpdb->last_error) echo $wpdb->last_error, "\n";
    }
    $row = function ($e, $k, $score, $at) use ($wpdb, $t, $games, $id, &$names) {
        $wpdb->insert($t, array('game_id' => $games[$e], 'player_id' => $id($k), 'nickname' => $names[$k], 'score' => $score, 'plays' => 4, 'created_at' => $at));
        if ($wpdb->last_error) echo $wpdb->last_error, "\n";
    };
    $max = fn($e) => (int) $wpdb->get_var($wpdb->prepare("SELECT MAX(score) FROM {$t} WHERE game_id = %d", $games[$e]));
    $m = $max('snake'); // first
    $row('snake', 2, $m + 40, '2026-12-02 10:00:00'); $row('snake', 1, $m + 100, '2026-12-02 11:00:00');
    $m = $max('jota'); // third, 21 behind
    $row('jota', 3, $m + 500, '2026-12-02 10:00:00'); $row('jota', 2, $m + 30, '2026-12-02 10:00:00'); $row('jota', 1, $m + 10, '2026-12-02 10:00:00');
    $m = $max('type-code'); // the same score, later
    $row('type-code', 4, $m + 10, '2026-12-02 10:00:00'); $row('type-code', 1, $m + 10, '2026-12-03 10:00:00');
    foreach (array(2, 3, 4, 5) as $i => $k) $row('stack-memory', $k, 5 + $i, '2026-12-02 10:00:00'); // last
    $row('stack-memory', 1, 1, '2026-12-04 10:00:00');
    // far below the twenty on the page; twelve of the others and I made our records today
    for ($k = 101; $k <= 124; $k++) {
        $names[$k] = 'QC ردیف ' . ($k - 100);
        $row('math-sprint', $k, 400 + $k, $k > 112 ? gmdate('Y-m-d H:i:s', time() - 3600) : '2026-12-02 10:00:00');
    }
    $row('math-sprint', 1, 420, gmdate('Y-m-d H:i:s', time() - 60));
}
foreach ($use as $e) kmpr_game_bust_cache($games[$e]);
delete_transient('kmpr_me_boards');
delete_transient('kmpr_games_top_players');
echo getenv('QC_DO') === 'seed' ? 'seeded' : "cleaned {$n}", "\n";
