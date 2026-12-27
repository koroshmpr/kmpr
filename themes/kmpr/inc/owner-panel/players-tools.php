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
        'kind'   => $enum(array('new', 'played', 'idle', 'members', 'guests', 'app', 'secret')),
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
    if ($kind === 'played') {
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
        $e[] = $wpdb->prepare('src = %s', $src);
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
