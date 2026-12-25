/* Members for friends.test.js / friends-rules.php: three accounts «QC …» with a score in snake and XP. QC_DO=seed|clean. Prints JSON.
   Run: tools/accounts-qc/wp.sh "$(cat friends-seed.php)" */
global $wpdb;
require_once ABSPATH . 'wp-admin/includes/user.php';
$snake = (int) (get_posts(array('post_type' => 'game', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'game_engine', 'meta_value' => 'snake'))[0] ?? 0);
$uids  = get_users(array('search' => 'qcfr*', 'search_columns' => array('user_login'), 'fields' => 'ID'));
$uids  = array_merge($uids, get_users(array('search' => 'qcfr*', 'search_columns' => array('user_email'), 'fields' => 'ID')));
foreach (array_unique($uids) as $u) {
    $pid = get_user_meta($u, 'kmpr_pid', true);
    if ($pid) {
        $wpdb->delete(kmpr_games_table(), array('player_id' => $pid));
        $wpdb->delete(kmpr_games_players_table(), array('player_id' => $pid));
        $wpdb->delete(kmpr_chat_table(), array('pid' => substr(hash('sha256', $pid), 0, 10)));
    }
    foreach (array('frq', 'fwho', 'fidev') as $k) {
        kmpr_acct_reset_count($k, $k === 'fwho' ? 'u' . $u : (string) $u);
    }
    foreach ((array) (get_transient('kmpr_fout_' . $u) ?: array()) as $i) { // invitations of the test before
        delete_transient('kmpr_fi_' . $i);
    }
    foreach ($uids as $w) {
        delete_transient("kmpr_figap_{$u}_{$w}");
    }
    delete_transient('kmpr_fout_' . $u);
    delete_transient('kmpr_finv_' . $u);
    delete_transient('kmpr_fint_' . $u);
    wp_delete_user($u);
}
foreach (array('127.0.0.1', '::1') as $ip) { // the test signs up once a run; the limit is 5 an hour
    $_SERVER['REMOTE_ADDR'] = $ip;
    kmpr_acct_reset_count('reg', kmpr_acct_ip_key());
}
$al = get_option('kmpr_acct_alias', array());
$n  = count($al);
$al = array_filter($al, fn($u) => !in_array((string) $u, array_map('strval', $uids), true));
if (count($al) !== $n) {
    update_option('kmpr_acct_alias', $al, false);
}
$wpdb->query("DELETE FROM " . kmpr_games_players_table() . " WHERE player_id LIKE 'aaaaaaaa-5555-%'");
$wpdb->query("DELETE FROM " . kmpr_games_table() . " WHERE player_id LIKE 'aaaaaaaa-5555-%'");
$wpdb->query("DELETE FROM " . kmpr_games_rooms_table() . " WHERE players LIKE '%aaaaaaaa-5555-%'");
$list = get_transient('kmpr_presence');
if (is_array($list)) {
    set_transient('kmpr_presence', array_filter($list, fn($r) => strpos($r['n'], 'QC') !== 0), 140);
}
$out = array();
if (getenv('QC_DO') === 'seed') {
    $now = current_time('mysql', true);
    foreach (array('a' => 'QC آرش', 'b' => 'QC بهار', 'c' => 'QC چنور') as $k => $name) {
        $pid = 'aaaaaaaa-5555-4555-8555-00000000000' . array('a' => 1, 'b' => 2, 'c' => 3)[$k];
        $uid = wp_insert_user(array('user_login' => 'qcfr' . $k, 'user_pass' => wp_generate_password(24), 'user_email' => 'qcfr' . $k . '@example.com', 'display_name' => $name, 'role' => 'subscriber'));
        update_user_meta($uid, 'kmpr_acct', 1);
        update_user_meta($uid, 'kmpr_pid', $pid);
        $xp = array('a' => 900100, 'b' => 900300, 'c' => 900200)[$k];
        kmpr_game_profile_row($pid, true);
        $wpdb->update(kmpr_games_players_table(), array('nickname' => $name, 'xp' => $xp, 'user_id' => $uid, 'last_seen_at' => gmdate('Y-m-d H:i:s', time() - 2 * DAY_IN_SECONDS)), array('player_id' => $pid));
        $wpdb->insert(kmpr_games_table(), array('game_id' => $snake, 'player_id' => $pid, 'nickname' => $name, 'score' => $xp, 'duration_ms' => 60000, 'plays' => 3, 'user_id' => $uid, 'created_at' => $now, 'last_played_at' => $now));
        $exp = time() + 7200;
        $tok = WP_Session_Tokens::get_instance($uid)->create($exp);
        $out[$k] = array('uid' => $uid, 'pid' => $pid, 'pub' => substr(hash('sha256', $pid), 0, 10), 'name' => $name, 'cookie' => LOGGED_IN_COOKIE, 'value' => wp_generate_auth_cookie($uid, $exp, 'logged_in', $tok));
    }
    // a visitor without an account on the same board
    $wpdb->insert(kmpr_games_table(), array('game_id' => $snake, 'player_id' => 'aaaaaaaa-5555-4555-8555-000000000009', 'nickname' => 'QC مهمان', 'score' => 900000, 'duration_ms' => 60000, 'plays' => 1, 'created_at' => $now, 'last_played_at' => $now));
}
$wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '\\_transient%kmpr\\_rb\\_{$snake}\\_%' OR option_name LIKE '\\_transient%kmpr\\_games\\_top\\_players'");
$out['snake'] = $snake ? get_post_field('post_name', $snake) : '';
$out['left']  = count(get_users(array('search' => 'qcfr*', 'search_columns' => array('user_login', 'user_email'), 'fields' => 'ID')));
echo wp_json_encode($out);
