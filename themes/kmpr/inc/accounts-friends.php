<?php
/**
 * Friends list for visitor accounts (needs inc/accounts.php).
 *
 * Storage = user meta (small int arrays, capped): kmpr_friends, kmpr_freq_in / kmpr_freq_out (uid => time),
 * kmpr_blocked. Public identity = handle (`kmpr_handle`, chosen or auto) + private invite code (`kmpr_fcode`) for
 * the share link /account/?add=CODE. Emails / phones / logins are never exposed; other browsers get a person as `id` = the
 * public id of the lists (kmpr_acct_public_id), never the number of the user.
 *
 * «دوست شویم» wherever players meet (ranks, end of a match, lobby, chat): POST /friends/who says which of the players on the
 * page are members and how I stand with them, POST /friends/request {player} asks. Browser side: javascript/account/doors.js.
 * kmpr_fr_news = who accepted me and I was not told yet (uid => time).
 *
 * Online status = the existing presence transient (inc/games-lobby.php); invites ride on the presence heartbeat
 * response (rest_post_dispatch) — no new polling on game pages. «دعوت به بازی» either sends a room code directly
 * (JS API window.kmprFriends.invite) or leaves an "intent" that is fulfilled when the inviter's next online room
 * is created (POST /games/rooms, or the tables: /games/mench, /games/khal-akhar, /games/hokm4 …).
 * From the moment an invitation goes out: inc/accounts-invites.php (states, notification, settings).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_FRIENDS_MAX = 200;
const KMPR_FREQ_MAX    = 50; // requests that wait for an answer, each way
const KMPR_INVITE_TTL  = 900;

function kmpr_friends_on()
{
    return kmpr_acct_on() && (bool) kmpr_acct_opt('friends_on', 1);
}

/* ---------------------------------------------------------------- storage */

function kmpr_fr_ids($uid, $key)
{
    $v = get_user_meta($uid, $key, true);
    return is_array($v) ? $v : array();
}

function kmpr_fr_set($uid, $key, $val)
{
    update_user_meta($uid, $key, $val);
}

function kmpr_fr_friends($uid)
{
    return array_values(array_unique(array_map('intval', kmpr_fr_ids($uid, 'kmpr_friends'))));
}

function kmpr_fr_is_blocked($by, $who)
{
    return in_array((int) $who, array_map('intval', kmpr_fr_ids($by, 'kmpr_blocked')), true);
}

function kmpr_fr_link($a, $b)
{
    foreach (array(array($a, $b), array($b, $a)) as list($x, $y)) {
        $f = kmpr_fr_friends($x);
        if (!in_array($y, $f, true)) {
            $f[] = $y;
            kmpr_fr_set($x, 'kmpr_friends', array_slice($f, -KMPR_FRIENDS_MAX));
        }
        foreach (array('kmpr_freq_in', 'kmpr_freq_out') as $k) {
            $r = kmpr_fr_ids($x, $k);
            unset($r[$y]);
            kmpr_fr_set($x, $k, $r);
        }
    }
}

/** $uid said yes to $asker: friends on both sides, and the one who asked hears of it once. */
function kmpr_fr_accept($uid, $asker)
{
    kmpr_fr_link($uid, $asker);
    $news       = kmpr_fr_ids($asker, 'kmpr_fr_news');
    $news[$uid] = time();
    kmpr_fr_set($asker, 'kmpr_fr_news', array_slice($news, -10, null, true));
}

function kmpr_fr_full($uid)
{
    return count(kmpr_fr_friends($uid)) >= KMPR_FRIENDS_MAX;
}

/** Why these two cannot become friends now ('' = they can). The other side's list is not my business: said neutrally. */
function kmpr_fr_no_room($uid, $other)
{
    if (kmpr_fr_full($uid)) {
        return kmpr_acct_err('فهرست دوستانت پر است (' . kmpr_fa_num(KMPR_FRIENDS_MAX) . ' نفر). اول یکی را حذف کن، بعد دوباره بزن.', 409, 'full');
    }
    return kmpr_fr_full($other) ? kmpr_fr_later() : null;
}

function kmpr_fr_later()
{
    return kmpr_acct_err('الان نمی‌شود برای این بازیکن درخواست فرستاد. بعداً دوباره امتحان کن.', 409, 'later');
}

function kmpr_fr_unlink($a, $b)
{
    foreach (array(array($a, $b), array($b, $a)) as list($x, $y)) {
        kmpr_fr_set($x, 'kmpr_friends', array_values(array_diff(kmpr_fr_friends($x), array($y))));
        foreach (array('kmpr_freq_in', 'kmpr_freq_out', 'kmpr_fr_news') as $k) {
            $r = kmpr_fr_ids($x, $k);
            unset($r[$y]);
            kmpr_fr_set($x, $k, $r);
        }
    }
}

/** Handle + invite code are created on first use. */
function kmpr_fr_handle($uid)
{
    $h = (string) get_user_meta($uid, 'kmpr_handle', true);
    if ($h === '') {
        do {
            $h = 'player' . wp_rand(10000, 999999);
        } while (kmpr_fr_by_meta('kmpr_handle', $h));
        update_user_meta($uid, 'kmpr_handle', $h);
    }
    return $h;
}

function kmpr_fr_code($uid)
{
    $c = (string) get_user_meta($uid, 'kmpr_fcode', true);
    if ($c === '') {
        $c = strtolower(wp_generate_password(10, false));
        update_user_meta($uid, 'kmpr_fcode', $c);
    }
    return $c;
}

function kmpr_fr_by_meta($key, $value)
{
    $ids = get_users(array('meta_key' => $key, 'meta_value' => $value, 'number' => 1, 'fields' => 'ID', 'count_total' => false));
    return $ids ? (int) $ids[0] : 0;
}

/** Members behind public ids: id => user id. Every signed-in player has one, the owner too. */
function kmpr_fr_by_public($ids)
{
    global $wpdb;
    $ids = array_slice(array_values(array_unique(array_filter((array) $ids, fn($v) => is_string($v) && preg_match('/^[0-9a-f]{10}$/', $v)))), 0, 60);
    if (!$ids) {
        return array();
    }
    $in   = implode(',', array_fill(0, count($ids), '%s'));
    $rows = $wpdb->get_results($wpdb->prepare("SELECT user_id, LEFT(SHA2(meta_value, 256), 10) AS pub FROM {$wpdb->usermeta} WHERE meta_key = 'kmpr_pid' AND meta_value <> '' HAVING pub IN ({$in})", $ids), ARRAY_A); // phpcs:ignore
    return array_map('intval', array_column((array) $rows, 'user_id', 'pub'));
}

function kmpr_fr_public($uid)
{
    return kmpr_acct_public_id(kmpr_acct_pid($uid) ?: kmpr_acct_link($uid, ''));
}

/** The person a call is about: `player` or `id` = public id (a page opened before 2026-12-25 still sends the number). */
function kmpr_fr_who(WP_REST_Request $req)
{
    $v = strtolower(trim((string) ($req->get_param('player') ?: $req->get_param('id'))));
    return preg_match('/^[0-9a-f]{10}$/', $v) ? (kmpr_fr_by_public(array($v))[$v] ?? 0) : (ctype_digit($v) ? (int) $v : 0);
}

/** Requests that wait for me, newest first: uid => time. Accounts that are gone do not count. */
function kmpr_fr_incoming($uid)
{
    $in = kmpr_fr_ids($uid, 'kmpr_freq_in');
    cache_users(array_keys($in));
    $in = array_filter($in, fn($id) => (bool) get_userdata($id), ARRAY_FILTER_USE_KEY);
    arsort($in);
    return $in;
}

/** How $uid (0 = guest) stands with a member: friends | asked | sent | add, '' = no button. A block of theirs is not visible here. */
function kmpr_fr_state($uid, $who)
{
    if ($uid === $who) {
        return '';
    }
    if ($uid) {
        if (in_array($who, kmpr_fr_friends($uid), true)) {
            return 'friends';
        }
        if (kmpr_fr_is_blocked($uid, $who)) {
            return '';
        }
        if (isset(kmpr_fr_ids($uid, 'kmpr_freq_in')[$who])) {
            return 'asked';
        }
        if (isset(kmpr_fr_ids($uid, 'kmpr_freq_out')[$who])) {
            return 'sent';
        }
    }
    return get_user_meta($who, 'kmpr_findable', true) === '0' ? '' : 'add';
}

/* ---------- somebody without an account: the request waits on their public id and becomes a real one when they sign up ---------- */

const KMPR_FREQ_GUEST_TTL = 14 * DAY_IN_SECONDS;

function kmpr_fr_guest_asks($pub)
{
    $v = get_transient('kmpr_gfr_' . $pub);
    return is_array($v) ? $v : array();
}

function kmpr_fr_guest_state($uid, $pub)
{
    return $uid && isset(kmpr_fr_guest_asks($pub)[$uid]) ? 'sent' : 'add';
}

function kmpr_fr_guest_ask($uid, $pub)
{
    $list = kmpr_fr_guest_asks($pub);
    if (!isset($list[$uid]) && !isset(kmpr_fr_presence_map()[$pub])) {
        return kmpr_acct_err('همین حالا رفت. وقتی دوباره آمد، درخواست بده.', 404, 'gone');
    }
    $list[$uid] = $list[$uid] ?? time();
    set_transient('kmpr_gfr_' . $pub, array_slice($list, -20, null, true), KMPR_FREQ_GUEST_TTL);
    return kmpr_acct_no_store(array('ok' => true, 'state' => 'sent', 'guest' => true, 'message' => 'درخواستت برایش رفت. هنوز حساب ندارد؛ وقتی بسازد و قبول کند، دوست می‌شوید.'));
}

/** A device got its account: who asked it before stands in the list of requests now. */
add_action('kmpr_acct_linked', function ($uid, $device_pid) {
    $pub  = kmpr_acct_public_id($device_pid);
    $list = $pub ? kmpr_fr_guest_asks($pub) : array();
    if (!$list || !kmpr_friends_on()) {
        return;
    }
    delete_transient('kmpr_gfr_' . $pub);
    $in = kmpr_fr_ids($uid, 'kmpr_freq_in');
    foreach ($list as $who => $t) {
        $who = (int) $who;
        if ($who === (int) $uid || !get_userdata($who) || in_array($who, kmpr_fr_friends($uid), true) || kmpr_fr_is_blocked($uid, $who) || count($in) >= KMPR_FREQ_MAX) {
            continue;
        }
        $in[$who] = $t;
        $out      = kmpr_fr_ids($who, 'kmpr_freq_out');
        $out[$uid] = $t;
        kmpr_fr_set($who, 'kmpr_freq_out', $out);
    }
    kmpr_fr_set($uid, 'kmpr_freq_in', $in);
}, 10, 2);

/* ---------------------------------------------------------------- search */

/** One spelling for names: Persian letters and digits, no half spaces. */
function kmpr_fr_norm($s)
{
    $s = strtr((string) $s, array('ي' => 'ی', 'ى' => 'ی', 'ك' => 'ک', 'ة' => 'ه', 'أ' => 'ا', 'إ' => 'ا', "\u{200c}" => ' ', "\u{200f}" => '', "\u{200e}" => ''));
    $s = strtr($s, array_combine(array('۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'), array_merge(range(0, 9), range(0, 9))));
    return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $s)));
}

/** q = part of a nickname, or @handle → members who may be found, and guests who are here now. */
function kmpr_fr_rest_find(WP_REST_Request $req)
{
    global $wpdb;
    $uid = get_current_user_id();
    if (kmpr_acct_count('ffind', $uid ? 'u' . $uid : kmpr_acct_ip_key(), 10 * MINUTE_IN_SECONDS) > 120) {
        return kmpr_acct_err('کمی آهسته‌تر! چند لحظه دیگر دوباره بنویس.', 429, 'rate');
    }
    $at = strpos(ltrim((string) $req->get_param('q')), '@') === 0;
    $q  = mb_substr(kmpr_fr_norm(ltrim(trim((string) $req->get_param('q')), '@')), 0, 24);
    if (mb_strlen($q) < 2) {
        return kmpr_acct_no_store(array('ok' => true, 'list' => array()));
    }
    // Wide in the database (ی/ي, digits), exact below. Never by the account's own name of staff, e-mail or login: only what players see.
    $like = '%' . str_replace(array('ی', 'ک', ' '), '_', $wpdb->esc_like($q)) . '%';
    $like = preg_replace('/[0-9]/', '%', $like);
    $ids  = $wpdb->get_col($wpdb->prepare("SELECT u.ID FROM {$wpdb->users} u JOIN {$wpdb->usermeta} p ON p.user_id = u.ID AND p.meta_key = 'kmpr_pid' AND p.meta_value <> ''
        LEFT JOIN {$wpdb->usermeta} m ON m.user_id = u.ID AND m.meta_key IN ('kmpr_game_nick', 'kmpr_handle')
        WHERE u.display_name LIKE %s OR m.meta_value LIKE %s GROUP BY u.ID ORDER BY u.ID DESC LIMIT 200", $like, $like));
    $ids  = array_map('intval', $ids);
    cache_users($ids);
    $pre  = kmpr_fr_presence_map();
    $out  = array();
    $rank = fn($name) => $name === $q ? 0 : (mb_strpos($name, $q) === 0 ? 1 : 2);
    foreach ($ids as $id) {
        $name = kmpr_fr_norm(kmpr_acct_game_name($id));
        $h    = strtolower(kmpr_fr_handle($id));
        if (!(!$at && mb_strpos($name, $q) !== false) && strpos($h, $q) !== 0) {
            continue;
        }
        $s = kmpr_fr_state($uid, $id);
        if ($s === '') { // me, blocked by me, does not want to be found
            continue;
        }
        $out[] = array('uid' => $id, 'state' => $s, 'r' => min($rank($name), $h === $q ? 0 : 3), 'on' => isset($pre[kmpr_fr_public($id)]));
    }
    usort($out, fn($a, $b) => array($b['on'], $b['state'] === 'friends', $a['r']) <=> array($a['on'], $a['state'] === 'friends', $b['r']));
    $out = array_slice($out, 0, 12);
    $av  = kmpr_fr_avatars(array_column($out, 'uid'));
    $res = array_values(array_filter(array_map(fn($x) => ($c = kmpr_fr_card($x['uid'], $pre)) ? $c + array('state' => $x['state'], 'avatar' => $av[$x['uid']] ?? array()) : null, $out)));
    $known = kmpr_fr_by_public(array_keys($pre));
    $me    = $uid ? kmpr_fr_public($uid) : '';
    foreach ($at ? array() : $pre as $pub => $row) {
        if (!isset($known[$pub]) && $pub !== $me && count($res) < 20 && mb_strpos(kmpr_fr_norm($row['n']), $q) !== false) {
            $res[] = array('id' => (string) $pub, 'name' => $row['n'], 'initials' => kmpr_acct_initials($row['n']), 'handle' => '', 'online' => true, 'where' => $row['w'], 'status' => kmpr_fr_where_title($row['w']), 'state' => kmpr_fr_guest_state($uid, $pub), 'avatar' => $row['a']);
        }
    }
    return kmpr_acct_no_store(array('ok' => true, 'list' => $res));
}

/** Pictures of members: user id => avatar. */
function kmpr_fr_avatars($uids)
{
    global $wpdb;
    $pids = array();
    foreach ((array) $uids as $u) {
        $pids[kmpr_acct_pid($u)] = (int) $u;
    }
    unset($pids['']);
    if (!$pids || !function_exists('kmpr_games_players_table')) {
        return array();
    }
    $in  = implode(',', array_fill(0, count($pids), '%s'));
    $out = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare('SELECT player_id, avatar FROM ' . kmpr_games_players_table() . " WHERE player_id IN ({$in})", array_keys($pids)), ARRAY_A) as $r) { // phpcs:ignore
        $out[$pids[$r['player_id']]] = kmpr_game_avatar_clean($r['avatar']);
    }
    return $out;
}

/* ---------------------------------------------------------------- views */

function kmpr_fr_presence_map()
{
    $list = get_transient('kmpr_presence');
    $out  = array();
    $now  = time();
    foreach (is_array($list) ? $list : array() as $k => $row) {
        if ($now - (int) $row['t'] <= (defined('KMPR_PRESENCE_TTL') ? KMPR_PRESENCE_TTL : 70)) {
            $out[$k] = $row;
        }
    }
    return $out;
}

function kmpr_fr_where_title($w)
{
    if ($w === 'hub' || $w === '') {
        return 'در گیم‌سنتر';
    }
    $label = function_exists('kmpr_game_engines') ? (kmpr_game_engines()[$w]['label'] ?? $w) : $w;
    return 'در حال بازی: ' . preg_replace('/\s*\(.*\)$/u', '', $label);
}

function kmpr_fr_card($uid, $presence = null, $with_scores = false)
{
    global $wpdb;
    $u = get_userdata($uid);
    if (!$u) {
        return null;
    }
    $pub  = kmpr_fr_public($uid);
    $pid  = kmpr_acct_pid($uid);
    $name = kmpr_acct_game_name($u); // the nickname, not the account's own name
    $card = array('id' => $pub, 'name' => $name, 'initials' => kmpr_acct_initials($name), 'handle' => kmpr_fr_handle($uid), 'online' => false, 'status' => '');
    if ($presence !== null && $pub && isset($presence[$pub])) {
        $card['online'] = true;
        $card['where']  = $presence[$pub]['w'];
        $card['status'] = kmpr_fr_where_title($presence[$pub]['w']);
    }
    if ($with_scores && !$card['online'] && function_exists('kmpr_games_players_table')) {
        $card['seen'] = kmpr_fr_seen_text((string) $wpdb->get_var($wpdb->prepare('SELECT last_seen_at FROM ' . kmpr_games_players_table() . ' WHERE player_id = %s', $pid))); // phpcs:ignore
    }
    if ($with_scores && $pid && function_exists('kmpr_games_table')) {
        $rows = $wpdb->get_results($wpdb->prepare('SELECT game_id, score FROM ' . kmpr_games_table() . ' WHERE player_id = %s AND score > 0 ORDER BY last_played_at DESC LIMIT 4', $pid), ARRAY_A); // phpcs:ignore
        $card['best'] = array();
        foreach ((array) $rows as $r) {
            if (get_post_status((int) $r['game_id']) === 'publish') {
                $card['best'][] = array('title' => get_the_title((int) $r['game_id']), 'score' => (int) $r['score'], 'url' => get_permalink((int) $r['game_id']));
            }
        }
    }
    return $card;
}

/** «آخرین بار دیروز» from the date the game center keeps anyway (last play or saved profile, UTC). */
function kmpr_fr_seen_text($utc)
{
    $t = $utc !== '' ? strtotime($utc . ' UTC') : 0;
    if (!$t || $t < 1000000000) {
        return '';
    }
    $d = (int) round((strtotime(wp_date('Y-m-d') . ' UTC') - strtotime(wp_date('Y-m-d', $t) . ' UTC')) / DAY_IN_SECONDS);
    if ($d < 2) {
        return $d < 1 ? 'امروز اینجا بود' : 'دیروز اینجا بود';
    }
    if ($d < 30) {
        return kmpr_fa_num($d < 7 ? $d : intdiv($d, 7)) . ($d < 7 ? ' روز' : ' هفته') . ' پیش اینجا بود';
    }
    return 'خیلی وقت است نیامده';
}

/** The invitations as my browser gets them. `quiet` = from somebody I muted: in the list, without a toast. */
function kmpr_fr_invites_out($uid)
{
    if (kmpr_inv_set($uid)['off']) {
        return array();
    }
    $friends = kmpr_fr_friends($uid);
    $gone    = fn($i) => strlen($i['code']) === 6 && !kmpr_inv_open($i['code']); // a room that is closed by now
    $list    = array_filter(kmpr_fr_invites($uid), fn($i) => in_array((int) $i['from'], $friends, true) && !$gone($i));
    return array_values(array_map(fn($i) => array('from' => kmpr_fr_public((int) $i['from']), 'quiet' => kmpr_inv_muted($uid, $i['from'])) + $i, $list));
}

function kmpr_fr_invites($uid)
{
    $inv = get_transient('kmpr_finv_' . $uid);
    $now = time();
    $out = array();
    foreach (is_array($inv) ? $inv : array() as $i) {
        if ($now - (int) $i['t'] < KMPR_INVITE_TTL && !kmpr_fr_is_blocked($uid, $i['from'])) {
            $out[] = $i;
        }
    }
    return $out;
}

/** Puts an invitation ($r of kmpr_inv_send) on the list of the invited: one per inviter, the newest counts. */
function kmpr_fr_push_invite($r)
{
    $list   = array_values(array_filter(kmpr_fr_invites($r['to']), fn($i) => (int) $i['from'] !== $r['from']));
    $list[] = array(
        'id'    => $r['id'],
        'code'  => $r['code'],
        'from'  => $r['from'],
        'name'  => kmpr_acct_game_name($r['from']),
        'game'  => $r['game'],
        'title' => get_the_title($r['game']),
        'url'   => $r['url'],
        't'     => time(),
    );
    set_transient('kmpr_finv_' . $r['to'], array_slice($list, -10), KMPR_INVITE_TTL);
}

/** Published games that have an online-room mode. */
function kmpr_fr_online_games()
{
    $engines = function_exists('kmpr_game_room_handlers') ? array_keys(kmpr_game_room_handlers()) : array();
    $engines = apply_filters('kmpr_friends_invite_engines', $engines);
    if (!$engines) {
        return array();
    }
    $ids = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'numberposts' => 100, 'fields' => 'ids', 'meta_query' => array(array('key' => 'game_engine', 'value' => $engines, 'compare' => 'IN'))));
    $out = array();
    foreach ($ids as $id) {
        $out[] = array('id' => (int) $id, 'title' => get_the_title($id), 'engine' => (string) get_post_meta($id, 'game_engine', true));
    }
    return $out;
}

/** Game by id or engine slug. */
function kmpr_fr_game_id($game)
{
    if (is_numeric($game)) {
        return get_post_type((int) $game) === 'game' && get_post_status((int) $game) === 'publish' ? (int) $game : 0;
    }
    $slug = sanitize_key((string) $game);
    if ($slug === '') {
        return 0;
    }
    $ids = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'numberposts' => 1, 'fields' => 'ids', 'meta_key' => 'game_engine', 'meta_value' => $slug));
    if (!$ids) {
        $p   = get_page_by_path($slug, OBJECT, 'game');
        $ids = $p ? array($p->ID) : array();
    }
    return $ids ? (int) $ids[0] : 0;
}

/* ---------------------------------------------------------------- REST */

add_action('rest_api_init', function () {
    if (!kmpr_friends_on()) {
        return;
    }
    $r = function ($path, $method, $cb) {
        register_rest_route('kmpr/v1', '/account/friends' . $path, array('methods' => $method, 'callback' => $cb, 'permission_callback' => 'kmpr_acct_perm_user'));
    };
    $r('', 'GET', 'kmpr_fr_rest_list');
    register_rest_route('kmpr/v1', '/account/friends/who', array('methods' => 'POST', 'callback' => 'kmpr_fr_rest_who', 'permission_callback' => 'kmpr_acct_perm_public')); // guests see the button too
    register_rest_route('kmpr/v1', '/account/friends/find', array('methods' => 'POST', 'callback' => 'kmpr_fr_rest_find', 'permission_callback' => 'kmpr_acct_perm_public'));
    $r('/seen', 'POST', 'kmpr_fr_rest_seen');
    $r('/request', 'POST', 'kmpr_fr_rest_request');
    $r('/respond', 'POST', 'kmpr_fr_rest_respond');
    $r('/remove', 'POST', 'kmpr_fr_rest_remove');
    $r('/block', 'POST', 'kmpr_fr_rest_block');
    $r('/settings', 'POST', 'kmpr_fr_rest_settings');
    $r('/invite', 'POST', 'kmpr_fr_rest_invite');
    $r('/invite/dismiss', 'POST', 'kmpr_fr_rest_dismiss');
});

function kmpr_fr_rest_list(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    $pre = kmpr_fr_presence_map();
    $ids = kmpr_fr_friends($uid);
    $in  = array_keys(kmpr_fr_incoming($uid));
    $out = array_keys(kmpr_fr_ids($uid, 'kmpr_freq_out'));
    cache_users(array_merge($ids, $in, $out));
    $mute    = kmpr_inv_set($uid)['mute'];
    $av      = kmpr_fr_avatars(array_merge($ids, $in, $out));
    $pic     = fn($id, $c) => $c ? $c + array('avatar' => $av[(int) $id] ?? array()) : null;
    $friends = array_values(array_filter(array_map(function ($id) use ($pre, $mute, $pic) {
        $c = $pic($id, kmpr_fr_card($id, $pre, true));
        return $c && in_array($id, $mute, true) ? $c + array('mute' => true) : $c;
    }, $ids)));
    usort($friends, fn($a, $b) => ($b['online'] <=> $a['online']) ?: strcmp($a['name'], $b['name']));
    $blocked = array_values(array_filter(array_map(fn($id) => kmpr_fr_card($id), array_map('intval', kmpr_fr_ids($uid, 'kmpr_blocked')))));
    return kmpr_acct_no_store(array(
        'ok'       => true,
        'me'       => array(
            'handle'   => kmpr_fr_handle($uid),
            'link'     => add_query_arg('add', kmpr_fr_code($uid), function_exists('kmpr_me_url') ? kmpr_me_url('friends') : home_url('/account/')), // guests are sent on to /account/ (inc/games-me.php)
            'findable' => get_user_meta($uid, 'kmpr_findable', true) !== '0',
        ),
        'friends'  => $friends,
        'incoming' => array_values(array_filter(array_map(fn($id) => $pic($id, kmpr_fr_card((int) $id, $pre)), $in))),
        'outgoing' => array_values(array_filter(array_map(fn($id) => $pic($id, kmpr_fr_card((int) $id, $pre)), $out))),
        'blocked'  => $blocked,
        'invites'  => kmpr_fr_invites_out($uid),
        'games'    => kmpr_fr_online_games(),
    ));
}

/** players[] = public ids on the page → {id: add|sent|asked|friends}; whoever is not in the answer gets no button. */
function kmpr_fr_rest_who(WP_REST_Request $req)
{
    if (kmpr_acct_count('fwho', is_user_logged_in() ? 'u' . get_current_user_id() : kmpr_acct_ip_key(), 10 * MINUTE_IN_SECONDS) > 300) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    $uid = get_current_user_id();
    $ids = kmpr_fr_by_public($req->get_param('players'));
    update_meta_cache('user', array_values($ids));
    $who = array_filter(array_map(fn($who) => kmpr_fr_state($uid, $who), $ids));
    $me  = $uid ? kmpr_fr_public($uid) : '';
    foreach (array_diff_key(array_intersect_key(kmpr_fr_presence_map(), array_flip(array_filter((array) $req->get_param('players'), 'is_string'))), $ids) as $pub => $row) { // here now, without an account
        if ($pub !== $me) {
            $who[$pub] = kmpr_fr_guest_state($uid, $pub);
        }
    }
    return kmpr_acct_no_store(array('ok' => true, 'who' => (object) $who));
}

/** «حالا دوست توست» was shown: not again. */
function kmpr_fr_rest_seen(WP_REST_Request $req)
{
    $uid  = get_current_user_id();
    $news = array_diff_key(kmpr_fr_ids($uid, 'kmpr_fr_news'), array_flip(kmpr_fr_by_public($req->get_param('players'))));
    kmpr_fr_set($uid, 'kmpr_fr_news', $news);
    return kmpr_acct_no_store(array('ok' => true));
}

function kmpr_fr_rest_request(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    if (kmpr_acct_count('frq', (string) $uid, HOUR_IN_SECONDS) > 30) {
        return kmpr_acct_err('درخواست‌های زیادی فرستادی؛ کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    $code   = strtolower(preg_replace('/[^a-z0-9]/i', '', (string) $req->get_param('code')));
    $handle = strtolower(ltrim(trim((string) $req->get_param('handle')), '@'));
    $to     = 0;
    $mine_in = kmpr_fr_ids($uid, 'kmpr_freq_in');
    if ($code !== '') {
        $to = kmpr_fr_by_meta('kmpr_fcode', $code); // share link works even when not findable
    } else {
        if ($req->get_param('player')) {
            $to = kmpr_fr_who($req);
        } elseif (preg_match('/^[a-z][a-z0-9_]{2,19}$/', $handle)) {
            $to = kmpr_fr_by_meta('kmpr_handle', $handle);
        }
        if ($to && get_user_meta($to, 'kmpr_findable', true) === '0' && !isset($mine_in[$to]) && !in_array($to, kmpr_fr_friends($uid), true)) {
            $to = 0;
        }
    }
    $pub = strtolower((string) $req->get_param('player'));
    if (!$to && preg_match('/^[0-9a-f]{10}$/', $pub) && !kmpr_fr_by_public(array($pub)) && $pub !== kmpr_fr_public($uid)) {
        return kmpr_fr_guest_ask($uid, $pub);
    }
    if (!$to || !kmpr_acct_pid($to)) { // a member = somebody who plays signed in, the owner too
        return kmpr_acct_err($req->get_param('player') ? 'الان نمی‌شود با این بازیکن دوست شد.' : 'بازیکنی با این مشخصات پیدا نشد.', 404, 'not_found');
    }
    if ($to === $uid) {
        return kmpr_acct_err('این خودتی!', 400, 'self');
    }
    if (in_array($to, kmpr_fr_friends($uid), true)) {
        return kmpr_acct_no_store(array('ok' => true, 'state' => 'friends', 'message' => 'از قبل با هم دوستید.'));
    }
    if (kmpr_fr_is_blocked($uid, $to)) {
        return kmpr_acct_err('این بازیکن را مسدود کرده‌ای. اول در بخش دوستان از «مسدودشده‌ها» آزادش کن.', 409, 'my_block');
    }
    if (isset($mine_in[$to])) { // they already asked me → accept
        $no = kmpr_fr_no_room($uid, $to);
        if ($no) {
            return $no;
        }
        kmpr_fr_accept($uid, $to);
        return kmpr_acct_no_store(array('ok' => true, 'state' => 'friends', 'message' => 'حالا با هم دوستید!'));
    }
    $sent     = array('ok' => true, 'state' => 'sent', 'message' => 'درخواست دوستی فرستاده شد.');
    $mine_out = kmpr_fr_ids($uid, 'kmpr_freq_out');
    if (isset($mine_out[$to])) {
        return kmpr_acct_no_store(array('message' => 'درخواستت را قبلاً فرستاده‌ای؛ منتظر جواب است.') + $sent);
    }
    // my own lists first: the answer about them must not depend on the other side
    if (kmpr_fr_full($uid)) {
        return kmpr_fr_no_room($uid, $to);
    }
    if (count($mine_out) >= KMPR_FREQ_MAX) {
        return kmpr_acct_err(kmpr_fa_num(KMPR_FREQ_MAX) . ' درخواستت هنوز بی‌جواب مانده. چندتا را در بخش دوستان لغو کن، بعد دوباره بزن.', 409, 'full');
    }
    $mine_out[$to] = time();
    if (!kmpr_fr_is_blocked($to, $uid)) {
        $their_in = kmpr_fr_ids($to, 'kmpr_freq_in');
        if (count($their_in) >= KMPR_FREQ_MAX || kmpr_fr_full($to)) {
            return kmpr_fr_later();
        }
        $their_in[$uid] = time();
        kmpr_fr_set($to, 'kmpr_freq_in', $their_in);
    } // else: never reveal a block; for the sender it waits like any other request
    kmpr_fr_set($uid, 'kmpr_freq_out', $mine_out);
    return kmpr_acct_no_store($sent);
}

function kmpr_fr_rest_respond(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    $from = kmpr_fr_who($req);
    $in  = kmpr_fr_ids($uid, 'kmpr_freq_in');
    if (!isset($in[$from])) {
        return kmpr_acct_err('درخواستی پیدا نشد.', 404, 'not_found');
    }
    if ($req->get_param('accept')) {
        $no = kmpr_fr_no_room($uid, $from);
        if ($no) {
            return $no;
        }
        kmpr_fr_accept($uid, $from);
    } else {
        kmpr_fr_unlink($uid, $from); // clears both request lists
    }
    return kmpr_fr_rest_list($req);
}

function kmpr_fr_rest_remove(WP_REST_Request $req)
{
    kmpr_fr_unlink(get_current_user_id(), kmpr_fr_who($req));
    return kmpr_fr_rest_list($req);
}

function kmpr_fr_rest_block(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    $who = kmpr_fr_who($req);
    $b   = array_map('intval', kmpr_fr_ids($uid, 'kmpr_blocked'));
    if ($req->get_param('unblock')) {
        $b = array_values(array_diff($b, array($who)));
        $o = kmpr_fr_ids($who, 'kmpr_freq_out'); // a request of theirs that never came through: they can ask again
        if (isset($o[$uid]) && !isset(kmpr_fr_ids($uid, 'kmpr_freq_in')[$who])) {
            unset($o[$uid]);
            kmpr_fr_set($who, 'kmpr_freq_out', $o);
        }
    } elseif ($who && $who !== $uid && get_userdata($who)) {
        kmpr_fr_unlink($uid, $who);
        $b[] = $who;
        $b   = array_slice(array_values(array_unique($b)), -500);
    }
    kmpr_fr_set($uid, 'kmpr_blocked', $b);
    return kmpr_fr_rest_list($req);
}

function kmpr_fr_rest_settings(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    if ($req->get_param('findable') !== null) {
        update_user_meta($uid, 'kmpr_findable', $req->get_param('findable') ? '1' : '0');
    }
    if ($req->get_param('handle') !== null) {
        $h = strtolower(trim((string) $req->get_param('handle')));
        if (!preg_match('/^[a-z][a-z0-9_]{2,19}$/', $h)) {
            return kmpr_acct_err('شناسه باید با حرف انگلیسی شروع شود و ۳ تا ۲۰ حرف/عدد/خط‌زیر باشد.', 400, 'handle');
        }
        $owner = kmpr_fr_by_meta('kmpr_handle', $h);
        if ($owner && $owner !== $uid) {
            return kmpr_acct_err('این شناسه را کس دیگری برداشته.', 409, 'taken');
        }
        update_user_meta($uid, 'kmpr_handle', $h);
    }
    if ($req->get_param('new_link')) {
        delete_user_meta($uid, 'kmpr_fcode'); // old share links stop working
    }
    return kmpr_fr_rest_list($req);
}

function kmpr_fr_rest_invite(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    if (kmpr_acct_count('finv', (string) $uid, 10 * MINUTE_IN_SECONDS) > 30) {
        return kmpr_acct_err('دعوت‌های زیادی فرستادی؛ کمی صبر کن.', 429, 'rate');
    }
    $to   = (array) $req->get_param('to');
    $to   = array_merge(array_values(kmpr_fr_by_public($to)), array_map('intval', array_filter($to, 'is_int')));
    $to   = array_values(array_intersect($to, kmpr_fr_friends($uid)));
    $game = kmpr_fr_game_id($req->get_param('game'));
    if (!$to || !$game) {
        return kmpr_acct_err('دوست یا بازی معتبر نیست.', 400, 'bad');
    }
    if (function_exists('kmpr_game_is_off') && kmpr_game_is_off($game)) {
        return kmpr_acct_err('این بازی فعلاً برای کار فنی بسته است.', 423, 'off');
    }
    $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) $req->get_param('code')));
    if ($code !== '') {
        if (strlen($code) < 4 || strlen($code) > 12) {
            return kmpr_acct_err('کد اتاق معتبر نیست.', 400, 'code');
        }
        // Built-in rooms: only a player of that room may invite into it.
        if (function_exists('kmpr_room_get') && strlen($code) === 6 && ($room = kmpr_room_get($code))) {
            $pid = kmpr_acct_pid($uid);
            if (!in_array($pid, array_column((array) $room['players'], 'pid'), true)) {
                return kmpr_acct_err('فقط بازیکن‌های همین اتاق می‌توانند دعوت کنند.', 403, 'room');
            }
            $game = (int) $room['game_id']; // the room knows best what is played there
        }
        $new = 0;
        foreach (array_slice($to, 0, 10) as $t) {
            if (!kmpr_fr_is_blocked($t, $uid)) {
                $new += kmpr_inv_send($uid, $t, $game, $code)['new'] ? 1 : 0;
            }
        }
        return kmpr_acct_no_store(array('ok' => true, 'sent' => count($to), 'new' => $new, 'inv' => kmpr_inv_mine($uid, $code)));
    }
    // No room yet: remember the intent; the inviter's next room for this game delivers it.
    set_transient('kmpr_fint_' . $uid, array('to' => array_slice($to, 0, 10), 'game' => $game, 't' => time()), 10 * MINUTE_IN_SECONDS);
    return kmpr_acct_no_store(array('ok' => true, 'url' => add_query_arg('create', '1', get_permalink($game))));
}

function kmpr_fr_rest_dismiss(WP_REST_Request $req)
{
    $uid  = get_current_user_id();
    $code = strtoupper((string) $req->get_param('code'));
    $list = array_values(array_filter(kmpr_fr_invites($uid), fn($i) => $i['code'] !== $code));
    set_transient('kmpr_finv_' . $uid, $list, KMPR_INVITE_TTL);
    return kmpr_acct_no_store(array('ok' => true));
}

/* ---------------------------------------------------------------- hooks into the game REST */

add_filter('rest_post_dispatch', function ($response, $server, $request) {
    if (!kmpr_friends_on() || !($response instanceof WP_REST_Response) || $response->get_status() !== 200) {
        return $response;
    }
    $route = $request->get_route();
    if (!is_user_logged_in()) {
        if ($route === '/kmpr/v1/games/presence' && ($asks = kmpr_fr_guest_asks(kmpr_acct_public_id(strtolower((string) $request->get_param('player_id')))))) { // somebody wants to be friends with this guest
            arsort($asks);
            $data = $response->get_data();
            $data['guestAsks'] = array_values(array_filter(array_map(fn($id) => ($n = kmpr_acct_game_name($id)) === '' ? null : array('player' => kmpr_fr_public($id), 'name' => $n, 't' => (int) $asks[$id]), array_slice(array_keys($asks), 0, 5))));
            $response->set_data($data);
        }
        return $response;
    }
    $uid   = get_current_user_id();
    if ($route === '/kmpr/v1/games/presence') {
        // Piggyback: friends' online status + pending invites on the 25s heartbeat.
        $data = $response->get_data();
        $pre  = kmpr_fr_presence_map();
        $ids  = kmpr_fr_friends($uid);
        cache_users($ids);
        $data['friends'] = array_values(array_filter(array_map(fn($id) => kmpr_fr_card($id, $pre), $ids)));
        $data['invites'] = kmpr_fr_invites_out($uid);
        $in     = kmpr_fr_incoming($uid);
        $news   = kmpr_fr_ids($uid, 'kmpr_fr_news');
        $person = fn($id) => array('player' => kmpr_fr_public($id), 'name' => kmpr_acct_game_name($id));
        $data['friendReqs'] = count($in);
        $data['friendAsks'] = array_map(fn($id) => $person($id) + array('t' => (int) $in[$id]), array_slice(array_keys($in), 0, 5));
        $data['friendNews'] = array_values(array_filter(array_map($person, array_keys($news)), fn($p) => $p['name'] !== ''));
        $response->set_data($data);
    } elseif (preg_match('#^/kmpr/v1/games/(draw/)?[a-z0-9]+$#', $route) && $request->get_method() === 'POST' && !empty($response->get_data()['token'])) { // a room was made: two players, or a table with its own routes
        $intent = get_transient('kmpr_fint_' . $uid);
        $data   = $response->get_data();
        if (is_array($intent) && !empty($data['code']) && (int) $intent['game'] === (int) $request->get_param('game')) {
            delete_transient('kmpr_fint_' . $uid);
            foreach ($intent['to'] as $t) {
                if (in_array((int) $t, kmpr_fr_friends($uid), true) && !kmpr_fr_is_blocked($t, $uid)) {
                    kmpr_inv_send($uid, (int) $t, (int) $intent['game'], (string) $data['code']);
                }
            }
            $data['invited'] = count($intent['to']);
            $data['inv']     = kmpr_inv_mine($uid, (string) $data['code']);
            $response->set_data($data);
        }
    }
    return $response;
}, 10, 3);

/* How many requests wait, for the badge of the first paint (after inc/accounts.php has put its data there). */
add_action('wp_enqueue_scripts', function () {
    if (kmpr_friends_on() && is_user_logged_in()) {
        wp_add_inline_script('kmpr-account', 'window.kmprAccount.reqs=' . count(kmpr_fr_incoming(get_current_user_id())) . ';', 'before');
    }
}, 6);
