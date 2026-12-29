<?php
/**
 * Owner panel › players: list filters, filter choices and the clean-up of test players.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Names used by the QC scripts in tools/ (besides everything starting with QC / تست / test). */
const KMPR_PANEL_TEST_NAMES = array('محمدرضا سینمادوست پرحرف');

/** Filter args of GET panel/players (all optional). */
function kmpr_panel_players_args()
{
    $enum = fn($v) => array('type' => 'string', 'enum' => array_merge(array(''), $v), 'default' => '');
    return array(
        'kind'   => $enum(array('all', 'new', 'played', 'idle', 'members', 'guests', 'app', 'secret')),
        'period' => $enum(array('1', '7', '30', '90')),
        'os'     => $enum(array('android', 'ios', 'desktop')),
        'region' => array('type' => 'string', 'default' => ''),
        'game'   => array('type' => 'integer', 'minimum' => 0, 'default' => 0),
        'src'    => array('type' => 'string', 'default' => ''),
    );
}

/** @return string[] SQL conditions on the players table (prepared). */
function kmpr_panel_players_conds(WP_REST_Request $req)
{
    global $wpdb;
    $c    = array();
    $kind = (string) $req['kind'];
    $days = (int) $req['period'];
    if ($kind === 'new' && !$days) {
        $days = 7;
    }
    if ($days) {
        $c[] = $wpdb->prepare(($kind === 'new' ? 'first_seen' : 'last_seen_at') . ' >= %s', kmpr_panel_day_start($days - 1)); // phpcs:ignore
    }
    if ($kind === '' && !$days && !$req['game'] && !$req['src'] && !$req['region'] && !$req['os'] && trim((string) $req['search']) === '') {
        $c[] = '(plays_total > 0 OR user_id > 0)'; // the plain list: guests who only looked in are under «فقط سر زده» and «همه»
    } elseif ($kind === 'played') {
        $c[] = 'plays_total > 0';
    } elseif ($kind === 'idle') {
        $c[] = 'plays_total = 0';
    } elseif ($kind === 'members') {
        $c[] = 'user_id > 0';
    } elseif ($kind === 'guests') {
        $c[] = '(user_id IS NULL OR user_id = 0)';
    }
    if ($kind === 'secret' && get_option('kmpr_secrets_db') === KMPR_SECRETS_DB) {
        $c[] = 'player_id IN (SELECT player_id FROM ' . kmpr_secrets_table() . ')';
    }
    if ($req['game']) {
        $c[] = $wpdb->prepare('player_id IN (SELECT player_id FROM ' . kmpr_games_table() . ' WHERE game_id = %d)', (int) $req['game']); // phpcs:ignore
    }
    $e = array();
    if ($kind === 'app') {
        $e[] = 'app = 1';
    }
    if ($req['os'] === 'desktop') {
        $e[] = "device = 'desktop'";
    } elseif ($req['os']) {
        $e[] = $wpdb->prepare('os = %s', $req['os']);
    }
    if ((string) $req['region'] === '-') {
        $e[] = "country <> '' AND country <> 'IR'";
    } elseif ((string) $req['region'] !== '') {
        $e[] = $wpdb->prepare("country = 'IR' AND region = %s", sanitize_text_field($req['region']));
    }
    $src = kmpr_src_clean((string) $req['src']);
    if ($src !== '') {
        $e[] = $src === 'friend' ? "src LIKE 'friend/%'" : $wpdb->prepare('src = %s', $src);
    }
    if ($e && get_option('kmpr_env_db') === KMPR_ENV_DB) {
        $c[] = 'player_id IN (SELECT player_id FROM ' . kmpr_env_table() . ' WHERE ' . implode(' AND ', $e) . ')';
    }
    return $c;
}

/** Choices for the filter sheet. */
function kmpr_panel_players_facets()
{
    global $wpdb;
    $regions = array();
    if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
        foreach ((array) $wpdb->get_results('SELECT region, COUNT(*) n FROM ' . kmpr_env_table() . " WHERE country = 'IR' AND region <> '' GROUP BY region ORDER BY n DESC LIMIT 40", ARRAY_A) as $r) { // phpcs:ignore
            $regions[] = array('value' => $r['region'], 'label' => $r['region'], 'n' => (int) $r['n']);
        }
    }
    $games = array();
    $rows  = (array) $wpdb->get_results('SELECT game_id, COUNT(*) n FROM ' . kmpr_games_table() . ' GROUP BY game_id ORDER BY n DESC LIMIT 100', ARRAY_A); // phpcs:ignore
    _prime_post_caches(array_map('intval', array_column($rows, 'game_id')), false, false);
    foreach ($rows as $r) {
        $t = get_the_title((int) $r['game_id']);
        if ($t !== '') {
            $games[] = array('value' => (int) $r['game_id'], 'label' => $t, 'n' => (int) $r['n']);
        }
    }
    return array('regions' => $regions, 'games' => $games);
}

/** GET panel/players/tests — players that look like test runs. `sure` ones come ticked; members never do. */
function kmpr_panel_rest_players_tests()
{
    global $wpdb;
    $pt    = kmpr_games_players_table();
    $names = implode(',', array_map(fn($n) => $wpdb->prepare('%s', $n), KMPR_PANEL_TEST_NAMES));
    $where = "nickname LIKE 'qc%' OR nickname LIKE 'test%' OR nickname LIKE 'تست%' OR nickname IN ({$names})";
    $items = array();
    foreach ((array) $wpdb->get_results("SELECT player_id, nickname, plays_total, xp, user_id, last_seen_at FROM {$pt} WHERE {$where} ORDER BY last_seen_at DESC LIMIT 500", ARRAY_A) as $r) { // phpcs:ignore
        $items[] = array(
            'pid'      => $r['player_id'],
            'nickname' => (string) $r['nickname'],
            'plays'    => (int) $r['plays_total'],
            'member'   => (int) $r['user_id'] > 0,
            'sure'     => !(int) $r['user_id'] && (in_array($r['nickname'], KMPR_PANEL_TEST_NAMES, true) || preg_match('/^(qc|test|تستر?)(?![\p{L}])/iu', (string) $r['nickname'])),
            'lastSeen' => kmpr_panel_when(kmpr_panel_ts($r['last_seen_at'])),
        );
    }
    return array('items' => $items, 'total' => (int) $wpdb->get_var("SELECT COUNT(*) FROM {$pt} WHERE {$where}")); // phpcs:ignore
}

/** POST panel/players/delete {pids: [...]} */
function kmpr_panel_rest_players_delete(WP_REST_Request $req)
{
    return array('ok' => true, 'deleted' => kmpr_game_delete_players(array_slice((array) $req['pids'], 0, 500)));
}

/**
 * GET panel/players/twins — people with the same name («علی», «علی ۲»): probably one person on several devices, or not.
 * Only the owner can tell; device, place and dates stand side by side. New ones hardly come up any more (inc/player-names.php).
 */
function kmpr_panel_rest_players_twins()
{
    global $wpdb;
    $pt     = kmpr_games_players_table();
    $like   = array_map(fn($n) => $wpdb->prepare('name_base NOT LIKE %s', $n), array('qc%', 'test%', 'تست%')); // those have their own clean-up
    $where  = "name_base <> '' AND " . implode(' AND ', $like);
    $bases  = $wpdb->get_col("SELECT name_base FROM {$pt} WHERE {$where} GROUP BY name_base HAVING COUNT(*) > 1 AND SUM(plays_total) > 0 ORDER BY MAX(last_seen_at) DESC LIMIT 60"); // phpcs:ignore
    $groups = array();
    if ($bases) {
        $in    = implode(',', array_fill(0, count($bases), '%s'));
        $rows  = (array) $wpdb->get_results($wpdb->prepare("SELECT * FROM {$pt} WHERE name_base IN ({$in}) ORDER BY (COALESCE(user_id, 0) > 0) DESC, plays_total DESC, last_seen_at DESC LIMIT 600", $bases), ARRAY_A); // phpcs:ignore
        $env   = kmpr_env_rows(array_column($rows, 'player_id'));
        $by    = array_fill_keys($bases, array());
        foreach ($rows as $r) {
            $it            = kmpr_panel_player_item($r);
            $e             = (array) ($env[$r['player_id']] ?? array());
            $it['env']     = implode(' · ', array_filter(array(kmpr_env_device_short($e), ($e['country'] ?? '') !== '' ? kmpr_env_place_label($e) : '')));
            $by[$r['name_base']][] = $it;
        }
        foreach ($by as $list) {
            if (count($list) > 1) {
                $groups[] = array('name' => $list[0]['nickname'], 'items' => array_slice($list, 0, 20));
            }
        }
    }
    return array('groups' => $groups);
}

/** POST panel/players/merge {pids: [...]} — these are one person (kmpr_players_merge: an account wins, else whoever played most). */
function kmpr_panel_rest_players_merge(WP_REST_Request $req)
{
    $pids = array_values(array_filter(array_map('strtolower', array_slice((array) $req['pids'], 0, 20)), 'kmpr_acct_uuid_ok'));
    // Accounts without e-mail may go into another one; two with e-mail addresses stay two (kmpr_players_merge says so).
    $own  = array_values(array_unique(array_filter(array_map('kmpr_acct_pid_owner', $pids))));
    if (count($own) > 1) {
        usort($own, fn($a, $b) => (int) kmpr_acct_is_light($a) <=> (int) kmpr_acct_is_light($b));
        if (!kmpr_acct_is_light($own[1])) {
            return kmpr_panel_err('دو تا از این‌ها حساب با ایمیل دارند و یکی نمی‌شوند.', 409, 'merge');
        }
        $keep = $own[0];
        foreach (array_slice($own, 1) as $u) {
            $pids = array_values(array_diff($pids, array(kmpr_acct_pid($u))));
            if (!kmpr_link_fold($u, $keep)) {
                return kmpr_panel_err('یکی کردن کامل نشد؛ دوباره امتحان کنید.', 500, 'merge');
            }
        }
        $pids = array_values(array_unique(array_merge($pids, array(kmpr_acct_pid($keep)))));
        if (count($pids) < 2) {
            kmpr_panel_bust_boards();
            return array('ok' => true, 'player' => kmpr_panel_player_item(kmpr_game_profile_row($pids[0])));
        }
    }
    $to = kmpr_players_merge($pids);
    if (is_wp_error($to)) {
        return kmpr_panel_err($to->get_error_message(), 409, 'merge');
    }
    kmpr_panel_bust_boards();
    return array('ok' => true, 'player' => kmpr_panel_player_item(kmpr_game_profile_row($to)));
}
