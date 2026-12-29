<?php
/**
 * «فرستادن بازی برای دوست»: who sent a game, how many came through it, how many of them are new players.
 *  - Link (javascript/games/lib/share.js): utm_source=friend · utm_medium=page|menu|score · utm_campaign=<engine>|karcade ·
 *    utm_content=<public id of the sender> (kmpr_acct_public_id: the id of the leaderboards; the player's own id is a key and never leaves the device).
 *  - Counters: {prefix}kmpr_game_sends, one row per day, sender and game. `sent` = the button was used, `came` = visits (one per browser and day).
 *  - The sender of a new player stays in kmpr_player_env.src_by.
 *  - Shown in /panel/: home «چه کسانی آمده‌اند › دوستان» and on the page of each player.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SENDS_DB = '1';

function kmpr_sends_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_game_sends';
}

add_action('init', function () {
    if (get_option('kmpr_sends_db') === KMPR_SENDS_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_sends_table() . " (
  day date NOT NULL,
  sender char(10) NOT NULL,
  game varchar(24) NOT NULL,
  sent int(10) unsigned NOT NULL DEFAULT 0,
  came int(10) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY  (day,sender,game),
  KEY sender (sender)
) " . $wpdb->get_charset_collate() . ';');
    update_option('kmpr_sends_db', KMPR_SENDS_DB, true);
});

/** Player ids of public ids: [code => player_id]. Ids that were merged into another player lead to that player. */
function kmpr_send_players($codes)
{
    global $wpdb;
    $codes = array_values(array_unique(array_filter((array) $codes, fn($c) => is_string($c) && preg_match('/^[0-9a-f]{10}$/', $c))));
    if (!$codes) {
        return array();
    }
    $in  = implode(',', array_fill(0, count($codes), '%s'));
    $out = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare('SELECT player_id, LEFT(SHA2(player_id, 256), 10) c FROM ' . kmpr_games_players_table() . " WHERE LEFT(SHA2(player_id, 256), 10) IN ({$in})", $codes), ARRAY_A) as $r) { // phpcs:ignore
        $out[$r['c']] = $r['player_id'];
    }
    $left = array_flip(array_diff($codes, array_keys($out)));
    if ($left && function_exists('kmpr_player_merged_to')) {
        $old = array_merge(array_keys((array) get_option(KMPR_ACCT_ALIAS, array())), array_keys((array) get_option('kmpr_player_merged', array())));
        foreach ($old as $pid) {
            $c = kmpr_acct_public_id((string) $pid);
            if (isset($left[$c]) && ($to = kmpr_player_merged_to((string) $pid))) {
                $out[$c] = $to;
            }
        }
    }
    return $out;
}

/** The public id a sender has today; '' = nobody we know. */
function kmpr_send_sender($code)
{
    $code = strtolower((string) $code);
    $pid  = kmpr_send_players(array($code))[$code] ?? '';
    return $pid !== '' ? kmpr_acct_public_id($pid) : '';
}

function kmpr_send_count($code, $game, $col)
{
    global $wpdb;
    $game = sanitize_key((string) $game);
    if (get_option('kmpr_sends_db') !== KMPR_SENDS_DB || !in_array($col, array('sent', 'came'), true) || ($game !== 'karcade' && !isset(kmpr_game_engines()[$game]))
        || preg_match('/bot|crawl|spider|headless/i', (string) ($_SERVER['HTTP_USER_AGENT'] ?? ''))) {
        return;
    }
    $sender = kmpr_send_sender($code);
    if ($sender !== '') {
        $wpdb->query($wpdb->prepare('INSERT INTO ' . kmpr_sends_table() . " (day, sender, game, {$col}) VALUES (%s, %s, %s, 1) ON DUPLICATE KEY UPDATE {$col} = {$col} + 1", wp_date('Y-m-d'), $sender, $game)); // phpcs:ignore
    }
}

/** 'sky-shooter' → «گشنه‌سواران»; 'karcade' → «گیم‌سنتر». */
function kmpr_send_game_title($engine)
{
    static $t = null;
    if ($t === null) {
        $t = array('karcade' => 'گیم‌سنتر');
        foreach (get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => -1, 'fields' => 'ids', 'no_found_rows' => true, 'kmpr_all_games' => true)) as $id) {
            $t[(string) get_post_meta($id, 'game_engine', true)] = get_the_title($id);
        }
    }
    return $t[$engine] ?? $engine;
}

/** The words that go with the link. $g = kmpr_game_data() or null for the whole Game Center. */
function kmpr_send_text($g)
{
    if (!$g) {
        return 'اینجا ' . kmpr_fa_num(kmpr_games_live_count()) . ' بازی فارسی هست، رایگان و بدون نصب. بیا بازی کنیم!';
    }
    return empty(kmpr_game_engines()[$g['engine']]['online'])
        ? 'بازی «' . $g['title'] . '» را امتحان کن' . ($g['tagline'] ? ': ' . $g['tagline'] : '!')
        : 'بیا با هم «' . $g['title'] . '» بازی کنیم!';
}

/** New players a sender brought: rows of env + players. $since = UTC datetime or ''. */
function kmpr_send_new_sql($since = '')
{
    global $wpdb;
    // An old player who opens a friend's link is a visit, not a new player.
    return ' FROM ' . kmpr_env_table() . ' e JOIN ' . kmpr_games_players_table() . " p ON p.player_id = e.player_id WHERE e.src_by <> '' AND p.first_seen >= e.src_at - INTERVAL 1 DAY" . ($since !== '' ? $wpdb->prepare(' AND e.src_at >= %s', $since) : '');
}

/** Last $days days: [{pid, name, sent, came, fresh, games}], the ones who brought most first. */
function kmpr_send_rows($days = 30, $limit = 8)
{
    global $wpdb;
    if (get_option('kmpr_sends_db') !== KMPR_SENDS_DB) {
        return array();
    }
    $rows = array();
    $row  = fn() => array('sent' => 0, 'came' => 0, 'fresh' => 0, 'games' => array());
    foreach ((array) $wpdb->get_results($wpdb->prepare('SELECT sender, game, SUM(sent) s, SUM(came) c FROM ' . kmpr_sends_table() . ' WHERE day >= %s GROUP BY sender, game ORDER BY s + c DESC', wp_date('Y-m-d', time() - ($days - 1) * DAY_IN_SECONDS)), ARRAY_A) as $r) { // phpcs:ignore
        $x            = &$rows[$r['sender']];
        $x            = $x ?? $row();
        $x['sent']   += (int) $r['s'];
        $x['came']   += (int) $r['c'];
        $x['games'][] = kmpr_send_game_title($r['game']);
        unset($x);
    }
    if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
        foreach ((array) $wpdb->get_results('SELECT e.src_by b, COUNT(*) n' . kmpr_send_new_sql(gmdate('Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS)) . ' GROUP BY e.src_by', ARRAY_A) as $r) { // phpcs:ignore
            $rows[$r['b']]          = $rows[$r['b']] ?? $row();
            $rows[$r['b']]['fresh'] = (int) $r['n'];
        }
    }
    uasort($rows, fn($a, $b) => array($b['fresh'], $b['came'], $b['sent']) <=> array($a['fresh'], $a['came'], $a['sent']));
    $rows = array_slice($rows, 0, $limit, true);
    $pids = kmpr_send_players(array_map('strval', array_keys($rows)));
    $out  = array();
    foreach ($rows as $code => $r) {
        if ($pid = $pids[$code] ?? '') {
            $out[] = array('pid' => $pid, 'name' => (string) (kmpr_game_profile_row($pid)['nickname'] ?? '')) + array('games' => array_slice($r['games'], 0, 3)) + $r;
        }
    }
    return $out;
}

/** For the page of one player: what they sent, whom they brought, who brought them. */
function kmpr_send_of($pid, $src_by = '')
{
    global $wpdb;
    $out = array('sent' => 0, 'came' => 0, 'games' => array(), 'fresh' => array(), 'by' => null);
    if (get_option('kmpr_sends_db') !== KMPR_SENDS_DB) {
        return $out;
    }
    $code = kmpr_acct_public_id($pid);
    foreach ((array) $wpdb->get_results($wpdb->prepare('SELECT game, SUM(sent) s, SUM(came) c FROM ' . kmpr_sends_table() . ' WHERE sender = %s GROUP BY game ORDER BY s + c DESC', $code), ARRAY_A) as $r) { // phpcs:ignore
        $out['sent']   += (int) $r['s'];
        $out['came']   += (int) $r['c'];
        $out['games'][] = kmpr_send_game_title($r['game']);
    }
    $out['games'] = array_slice($out['games'], 0, 5);
    if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
        $out['fresh'] = array_map(fn($r) => array('pid' => $r['player_id'], 'name' => (string) $r['nickname']), (array) $wpdb->get_results('SELECT p.player_id, p.nickname' . kmpr_send_new_sql() . $wpdb->prepare(' AND e.src_by = %s ORDER BY e.src_at DESC LIMIT 20', $code), ARRAY_A)); // phpcs:ignore
    }
    if ($src_by !== '' && ($by = kmpr_send_players(array($src_by))[$src_by] ?? '')) {
        $out['by'] = array('pid' => $by, 'name' => (string) (kmpr_game_profile_row($by)['nickname'] ?? ''));
    }
    return $out;
}

/** Two players became one: the sender's numbers move along. */
add_action('kmpr_player_moved', function ($old, $new) {
    global $wpdb;
    $a = kmpr_acct_public_id($old);
    $b = kmpr_acct_public_id($new);
    if ($a === $b || $a === '' || $b === '') {
        return;
    }
    if (get_option('kmpr_sends_db') === KMPR_SENDS_DB) {
        $t = kmpr_sends_table();
        $wpdb->query($wpdb->prepare("INSERT INTO {$t} (day, sender, game, sent, came) SELECT * FROM (SELECT day, %s AS sender, game, sent AS s, came AS c FROM {$t} WHERE sender = %s) x ON DUPLICATE KEY UPDATE sent = {$t}.sent + x.s, came = {$t}.came + x.c", $b, $a)); // phpcs:ignore
        $wpdb->delete($t, array('sender' => $a));
    }
    if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
        $wpdb->update(kmpr_env_table(), array('src_by' => $b), array('src_by' => $a));
    }
}, 20, 2);

add_action('kmpr_players_deleted', function ($ids) {
    global $wpdb;
    foreach (array_filter((array) $ids) as $pid) {
        $code = kmpr_acct_public_id((string) $pid);
        if (get_option('kmpr_sends_db') === KMPR_SENDS_DB) {
            $wpdb->delete(kmpr_sends_table(), array('sender' => $code));
        }
        if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
            $wpdb->update(kmpr_env_table(), array('src_by' => ''), array('src_by' => $code));
        }
    }
});
