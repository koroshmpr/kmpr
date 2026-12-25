/* What must never stand on a public page: e-mails, logins and phones of the accounts, ids of players. For profile.test.js, on this computer only. */
global $wpdb;
$w = array();
foreach (get_users(array('fields' => array('user_email', 'user_login'))) as $u) {
    $w[] = $u->user_email;
    if (strlen($u->user_login) > 5) $w[] = $u->user_login;
}
$w = array_merge($w, $wpdb->get_col('SELECT player_id FROM ' . kmpr_games_players_table() . ' LIMIT 500'), $wpdb->get_col('SELECT DISTINCT player_id FROM ' . kmpr_games_table() . ' LIMIT 500'));
$jota = array_search('jota', kmpr_me_games(), true);
echo wp_json_encode(array('game' => $jota, 'words' => array_values(array_unique(array_filter($w))))), "\n";
