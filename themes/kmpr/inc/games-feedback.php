<?php
/**
 * Game Center — ratings, criticism / suggestions for each game, and «which game should I build?» requests.
 *
 * - Stars (1–5): one changeable vote per player and game, table `kmpr_game_ratings`; totals cached on the game post
 *   (`_gr_n`, `_gr_sum`). Shown publicly from KMPR_GR_MIN votes on (a lone 5★ says nothing).
 * - Written message → private post type `game_feedback` (kinds: idea, crit, bug, love, game). `game` = a request for a
 *   new game, sent from the hub (no `_gfb_game`). `_gfb_hub` = a message about the whole game center (hub: 1, any other kind).
 * - REST: POST kmpr/v1/games/rate {game, player_id, stars}
 *         POST kmpr/v1/games/feedback {game | hub: 1, kind, text, contact?, stars?, env?} · {kind:'game', title, text?, mode?, contact?}
 * - Answers to the player + the assistant's desk key: games-feedback-reply.php.
 * - Owner: games-feedback-notify.php (Telegram + Bale), games-feedback-admin.php (wp-admin), games-feedback-panel.php (/panel/feedback/).
 * - Switches in «بازی‌ها › تنظیمات آرشیو › صفحه هر بازی»: gs_feedback_on (messages), gs_rating_on (stars), gs_suggest_on (hub).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_GR_DB  = '1';
const KMPR_GR_MIN = 3;

function kmpr_gfb_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('gs_feedback_on', true) : true;
}

function kmpr_gr_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('gs_rating_on', true) : true;
}

function kmpr_gsug_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('gs_suggest_on', true) : true;
}

function kmpr_gfb_kinds()
{
    return array('idea' => 'پیشنهاد', 'crit' => 'انتقاد', 'bug' => 'مشکل فنی', 'love' => 'تعریف', 'game' => 'بازی تازه');
}

function kmpr_gfb_statuses()
{
    return array(
        'new'  => array('label' => 'تازه', 'color' => '#f59e0b'),
        'seen' => array('label' => 'دیده‌شده', 'color' => '#38bdf8'),
        'plan' => array('label' => 'در برنامه', 'color' => '#a78bfa'),
        'done' => array('label' => 'انجام شد', 'color' => '#34d399'),
        'no'   => array('label' => 'کنار گذاشته', 'color' => '#94a3b8'),
    );
}

/** How the suggested game should be played (hub form). */
function kmpr_gsug_modes()
{
    return array('solo' => 'تک‌نفره', 'duo' => 'دونفره', 'group' => 'گروهی', 'online' => 'آنلاین');
}

/* =========================================================================
 * Storage
 * ====================================================================== */

add_action('init', function () {
    register_post_type('game_feedback', array(
        'labels'       => array('name' => 'بازخوردها', 'singular_name' => 'بازخورد', 'menu_name' => 'بازخوردها', 'edit_item' => 'بازخورد بازیکن', 'not_found' => 'هنوز پیامی نیست.', 'search_items' => 'جستجو در پیام‌ها'),
        'public'       => false,
        'show_ui'      => true,
        'show_in_menu' => false, // the screen is games-feedback-admin.php
        'supports'     => array('title', 'editor'),
        'capabilities' => array('create_posts' => 'do_not_allow'),
        'map_meta_cap' => true,
    ));

    if (get_option('kmpr_gr_db') !== KMPR_GR_DB) {
        global $wpdb;
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta('CREATE TABLE ' . kmpr_gr_table() . " (
  game_id bigint(20) unsigned NOT NULL,
  voter char(32) NOT NULL,
  stars tinyint(1) unsigned NOT NULL,
  ip char(20) NOT NULL DEFAULT '',
  updated datetime NOT NULL,
  PRIMARY KEY  (game_id,voter),
  KEY ip (ip,updated)
) " . $wpdb->get_charset_collate() . ';');
        update_option('kmpr_gr_db', KMPR_GR_DB, true);
    }
});

function kmpr_gr_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_game_ratings';
}

/** The player id itself is never stored next to a vote. */
function kmpr_gr_voter($player_id)
{
    return substr(hash_hmac('sha256', strtolower((string) $player_id), wp_salt('auth')), 0, 32);
}

/** @return array{n:int, avg:float, show:bool} */
function kmpr_game_rating($game_id)
{
    $n   = (int) get_post_meta($game_id, '_gr_n', true);
    $sum = (int) get_post_meta($game_id, '_gr_sum', true);
    return array('n' => $n, 'avg' => $n ? round($sum / $n, 1) : 0.0, 'show' => $n >= KMPR_GR_MIN);
}

function kmpr_gr_recount($game_id)
{
    global $wpdb;
    $r = $wpdb->get_row($wpdb->prepare('SELECT COUNT(*) n, COALESCE(SUM(stars), 0) s FROM ' . kmpr_gr_table() . ' WHERE game_id = %d', $game_id), ARRAY_A); // phpcs:ignore
    update_post_meta($game_id, '_gr_n', (int) ($r['n'] ?? 0));
    update_post_meta($game_id, '_gr_sum', (int) ($r['s'] ?? 0));
    return kmpr_game_rating($game_id);
}

/** Votes per star, 5 → 1. */
function kmpr_gr_split($game_id = 0)
{
    global $wpdb;
    $out = array(5 => 0, 4 => 0, 3 => 0, 2 => 0, 1 => 0);
    $sql = 'SELECT stars, COUNT(*) n FROM ' . kmpr_gr_table() . ($game_id ? $wpdb->prepare(' WHERE game_id = %d', $game_id) : '') . ' GROUP BY stars';
    foreach ((array) $wpdb->get_results($sql, ARRAY_A) as $r) { // phpcs:ignore
        $out[(int) $r['stars']] = (int) $r['n'];
    }
    return $out;
}

// Two devices merged into one account: the vote moves along; the account's own vote wins.
add_action('kmpr_player_moved', function ($old, $new) {
    global $wpdb;
    $a = kmpr_gr_voter($old);
    $t = kmpr_gr_table();
    $games = $wpdb->get_col($wpdb->prepare("SELECT game_id FROM {$t} WHERE voter = %s", $a)); // phpcs:ignore
    if ($games && $a !== kmpr_gr_voter($new)) {
        $wpdb->query($wpdb->prepare("UPDATE IGNORE {$t} SET voter = %s WHERE voter = %s", kmpr_gr_voter($new), $a)); // phpcs:ignore
        $wpdb->delete($t, array('voter' => $a));
        array_map('kmpr_gr_recount', $games);
    }
}, 10, 2);
add_action('before_delete_post', function ($id, $post = null) {
    if ($post && $post->post_type === 'game') {
        global $wpdb;
        $wpdb->delete(kmpr_gr_table(), array('game_id' => (int) $id));
    }
}, 10, 2);

/* =========================================================================
 * REST
 * ====================================================================== */

add_action('rest_api_init', function () {
    foreach (array('rate' => 'kmpr_gr_rest', 'feedback' => 'kmpr_gfb_rest') as $path => $cb) {
        register_rest_route('kmpr/v1', '/games/' . $path, array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => $cb));
    }
});

function kmpr_gr_rest(WP_REST_Request $req)
{
    if (!kmpr_gr_on()) {
        return kmpr_game_error('امتیازدهی فعلاً بسته است.', 404, 'off');
    }
    $game  = (int) $req->get_param('game');
    $stars = (int) $req->get_param('stars');
    $pid   = (string) $req->get_param('player_id');
    if (!kmpr_game_engine_for($game)) {
        return kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
    }
    if ($stars < 1 || $stars > 5 || !preg_match('/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i', $pid)) {
        return kmpr_game_error('امتیاز نامعتبر است.', 400, 'bad');
    }
    global $wpdb;
    $t     = kmpr_gr_table();
    $voter = kmpr_gr_voter($pid);
    $ip    = substr(kmpr_game_ip_hash(), 0, 20);
    $had   = (bool) $wpdb->get_var($wpdb->prepare("SELECT 1 FROM {$t} WHERE game_id = %d AND voter = %s", $game, $voter)); // phpcs:ignore
    if (!$had) {
        // Player ids are made in the browser, so new voters are capped per address (phones share one: 6 a day per game).
        $day = gmdate('Y-m-d H:i:s', time() - DAY_IN_SECONDS);
        $n   = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE ip = %s AND updated > %s AND game_id = %d", $ip, $day, $game)); // phpcs:ignore
        if ($n >= (wp_get_environment_type() === 'local' ? 500 : 6)) {
            return kmpr_game_error('امروز از این شبکه چند امتیاز برای این بازی ثبت شده؛ فردا دوباره امتحان کن.', 429, 'rate');
        }
    }
    $ok = $wpdb->query($wpdb->prepare("INSERT INTO {$t} (game_id, voter, stars, ip, updated) VALUES (%d, %s, %d, %s, %s) ON DUPLICATE KEY UPDATE stars = VALUES(stars), updated = VALUES(updated)", $game, $voter, $stars, $ip, gmdate('Y-m-d H:i:s'))); // phpcs:ignore
    if ($ok === false) {
        return kmpr_game_error('امتیاز ثبت نشد؛ دوباره امتحان کن.', 500, 'save');
    }
    $r = kmpr_gr_recount($game);
    return array('ok' => true, 'stars' => $stars) + $r;
}

function kmpr_gfb_rest(WP_REST_Request $req)
{
    $kinds  = kmpr_gfb_kinds();
    $kind   = (string) $req->get_param('kind');
    $kind   = isset($kinds[$kind]) ? $kind : 'idea';
    $is_new = $kind === 'game';
    if ($is_new ? !kmpr_gsug_on() : !kmpr_gfb_on()) {
        return kmpr_game_error('این بخش فعلاً بسته است.', 404, 'off');
    }
    if (trim((string) $req->get_param('website')) !== '') {
        return array('ok' => true); // honeypot
    }
    if ($req->get_param('mood')) {
        return array('ok' => true); // pages cached before the stars existed
    }
    $hub  = !$is_new && $req->get_param('hub');
    $game = $is_new || $hub ? 0 : (int) $req->get_param('game');
    if (!$is_new && !$hub && !kmpr_game_engine_for($game)) {
        return kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
    }
    $text = trim(sanitize_textarea_field((string) $req->get_param('text')));
    $want = $is_new ? mb_substr(trim(sanitize_text_field((string) $req->get_param('title'))), 0, 80) : '';
    if ($is_new && mb_strlen($want) < 2) {
        return kmpr_game_error('اسم بازی را بنویس.', 400, 'empty');
    }
    if (!$is_new && mb_strlen($text) < 3) {
        return kmpr_game_error('پیامت را بنویس.', 400, 'empty');
    }
    $text = mb_substr($text, 0, 1200);

    $ip = substr(kmpr_game_ip_hash(), 0, 20);
    $k  = 'kmpr_gfbt_' . $ip;
    $n  = (int) get_transient($k);
    if ($n >= (wp_get_environment_type() === 'local' ? 200 : 8)) { // phones on one network share an address; the QC test sends many
        return kmpr_game_error('چند پیام پشت سر هم فرستاده‌ای؛ یک ساعت دیگر دوباره امتحان کن.', 429, 'rate');
    }
    // A double tap or a retry after a slow answer must not store the same message twice.
    $same = 'kmpr_gfbs_' . md5($ip . $kind . $game . $want . $text);
    if (get_transient($same)) {
        return array('ok' => true);
    }

    $nick  = mb_substr(sanitize_text_field((string) $req->get_param('nickname')), 0, 24);
    $modes = kmpr_gsug_modes();
    $mode  = (string) $req->get_param('mode');
    $stars = (int) $req->get_param('stars');
    $id    = wp_insert_post(array(
        'post_type'    => 'game_feedback',
        'post_status'  => 'private',
        'post_title'   => wp_slash($is_new ? 'بازی تازه · ' . $want : $kinds[$kind] . ' · ' . ($hub ? 'گیم‌سنتر' : get_the_title($game))),
        'post_content' => wp_slash($text),
        'meta_input'   => wp_slash(array(
            '_gfb_status'  => 'new',
            '_gfb_game'    => $game,
            '_gfb_hub'     => $hub ? 1 : 0,
            '_gfb_kind'    => $kind,
            '_gfb_want'    => $want,
            '_gfb_mode'    => $is_new && isset($modes[$mode]) ? $mode : '',
            '_gfb_stars'   => !$is_new && $stars >= 1 && $stars <= 5 ? $stars : 0,
            '_gfb_nick'    => $nick,
            '_gfb_pub'     => kmpr_gfb_pub($req->get_param('player_id')), // for the answer (games-feedback-reply.php)
            '_gfb_contact' => mb_substr(sanitize_text_field((string) $req->get_param('contact')), 0, 80),
            '_gfb_env'     => mb_substr(sanitize_text_field((string) $req->get_param('env')), 0, 160),
        )),
    ), true);
    if (is_wp_error($id)) {
        return kmpr_game_error('پیام ثبت نشد؛ دوباره امتحان کن.', 500, 'save');
    }
    set_transient($k, $n + 1, HOUR_IN_SECONDS);
    set_transient($same, 1, 10 * MINUTE_IN_SECONDS);
    kmpr_gfb_notify_later($id);
    kmpr_owner_news('feedback', $is_new ? 'پیشنهاد بازی تازه: ' . $want : $kinds[$kind] . ' دربارهٔ «' . ($hub ? 'گیم‌سنتر' : get_the_title($game)) . '»', get_post_field('post_content', $id), 'feedback/' . (int) $id . '/');
    return array('ok' => true);
}

/* =========================================================================
 * One message as data (wp-admin, owner panel and the notifications read it from here)
 * ====================================================================== */

function kmpr_gfb_item($id)
{
    $p = get_post($id);
    if (!$p || $p->post_type !== 'game_feedback') {
        return null;
    }
    $m      = fn($k) => get_post_meta($p->ID, '_gfb_' . $k, true);
    $kinds  = kmpr_gfb_kinds();
    $kind   = isset($kinds[$m('kind')]) ? $m('kind') : 'love';
    $status = isset(kmpr_gfb_statuses()[$m('status')]) ? $m('status') : 'new';
    $game   = (int) $m('game');
    $nick   = (string) $m('nick');
    if ($nick === '' && $m('want') === '') { // messages from before the nickname had its own field: «kind · game · nick»
        $parts = explode(' · ', $p->post_title);
        $nick  = count($parts) > 2 ? end($parts) : '';
    }
    return array(
        'id'      => $p->ID,
        'kind'    => $kind,
        'label'   => $kinds[$kind],
        'status'  => $status,
        'game'    => $m('hub') ? array('id' => 0, 'title' => 'گیم‌سنتر', 'url' => get_post_type_archive_link('game')) : ($game && get_post_status($game) ? array('id' => $game, 'title' => get_the_title($game), 'url' => get_permalink($game)) : null),
        'hub'     => (bool) $m('hub'),
        'want'    => (string) $m('want'),
        'mode'    => kmpr_gsug_modes()[$m('mode')] ?? '',
        'stars'   => (int) $m('stars'),
        'text'    => html_entity_decode($p->post_content, ENT_QUOTES, 'UTF-8'), // kses stores & as &amp; for guests; every screen escapes on output
        'nick'    => $nick,
        'contact' => (string) $m('contact'),
        'env'     => (string) $m('env'),
        'note'    => (string) $m('note'),
        'sent'    => (array) ($m('sent') ?: array()),
        'known'   => $m('pub') !== '', // the answer can go to the player's game center
        'reply'   => $m('reply') !== '' ? array('text' => html_entity_decode((string) $m('reply'), ENT_QUOTES, 'UTF-8'), 't' => (int) $m('reply_t'), 'seen' => (int) $m('reply_seen')) : null,
        'ts'      => (int) get_post_time('U', true, $p),
    );
}

/** «new» = no status row (messages stored before statuses existed) or status new. */
function kmpr_gfb_query($status = '', $kind = '', $game = 0)
{
    $mq = array();
    if ($status === 'new') {
        $mq[] = array('relation' => 'OR', array('key' => '_gfb_status', 'compare' => 'NOT EXISTS'), array('key' => '_gfb_status', 'value' => 'new'));
    } elseif (isset(kmpr_gfb_statuses()[$status])) {
        $mq[] = array('key' => '_gfb_status', 'value' => $status);
    }
    if (isset(kmpr_gfb_kinds()[$kind])) {
        $mq[] = array('key' => '_gfb_kind', 'value' => $kind);
    }
    if ($game) {
        $mq[] = array('key' => '_gfb_game', 'value' => (int) $game);
    }
    return $mq;
}

/** @return array{all:int, new:int, status:array, kind:array} */
function kmpr_gfb_counts()
{
    global $wpdb;
    $out  = array('all' => 0, 'new' => 0, 'status' => array_fill_keys(array_keys(kmpr_gfb_statuses()), 0), 'kind' => array_fill_keys(array_keys(kmpr_gfb_kinds()), 0));
    $rows = $wpdb->get_results("SELECT COALESCE(s.meta_value, 'new') s, k.meta_value k, COUNT(*) n FROM {$wpdb->posts} p LEFT JOIN {$wpdb->postmeta} s ON s.post_id = p.ID AND s.meta_key = '_gfb_status' LEFT JOIN {$wpdb->postmeta} k ON k.post_id = p.ID AND k.meta_key = '_gfb_kind' WHERE p.post_type = 'game_feedback' AND p.post_status = 'private' GROUP BY 1, 2", ARRAY_A); // phpcs:ignore
    foreach ((array) $rows as $r) {
        $n           = (int) $r['n'];
        $out['all'] += $n;
        if (isset($out['status'][$r['s']])) {
            $out['status'][$r['s']] += $n;
        }
        if (isset($out['kind'][$r['k']])) {
            $out['kind'][$r['k']] += $n;
        }
    }
    $out['new'] = $out['status']['new'];
    return $out;
}

/** Games with votes, best known first: [{id, title, url, n, avg}]. */
function kmpr_gr_table_rows()
{
    $rows = array();
    foreach (get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 200, 'kmpr_all_games' => true, 'fields' => 'ids', 'no_found_rows' => true, 'meta_query' => array(array('key' => '_gr_n', 'value' => 0, 'compare' => '>', 'type' => 'NUMERIC')))) as $id) {
        $r      = kmpr_game_rating($id);
        $rows[] = array('id' => $id, 'title' => get_the_title($id), 'url' => get_permalink($id), 'n' => $r['n'], 'avg' => $r['avg']);
    }
    usort($rows, fn($a, $b) => array($b['n'], $b['avg']) <=> array($a['n'], $a['avg']));
    return $rows;
}

require_once __DIR__ . '/games-feedback-notify.php';
require_once __DIR__ . '/games-feedback-panel.php';
require_once __DIR__ . '/games-feedback-reply.php';
if (is_admin()) {
    require_once __DIR__ . '/games-feedback-admin.php';
}
