<?php
/**
 * One name = one player. Every name in the game center has a single holder.
 *
 *  - Column `name_key` of the players table: the name as people read it (kmpr_name_key), UNIQUE → two people who write the
 *    same name in the same second cannot both get it. NULL = this row holds no name.
 *    Column `name_base`: the same without a number at its end; the owner's panel puts «علی», «علی ۲» side by side by it.
 *  - Who gets it: whoever holds it keeps it. A guest who has not been here for KMPR_NAME_FREE_DAYS lets go of it when
 *    somebody else wants it; a member's name is always kept.
 *  - Only the profile form (games/profile, account/profile, sign-up) changes a name; a taken one is answered with 409
 *    `name_taken` and three free ones. Every other call of the games acts under the held name: a player without one takes what
 *    the browser says, and when that is somebody else's, the next free number («علی ۲»). The heartbeat tells the browser.
 *
 * Merging the same person's devices: inc/player-link.php. Design notes: inc/ACCOUNTS.md › «یک نفر، یک بازیکن».
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_NAME_FREE_DAYS = 60;

/** The name as people read it: ي/ی, ك/ک, آ/ا, digits, capitals, spaces, half-spaces, signs and vowel marks make no difference. */
function kmpr_name_key($nick)
{
    $s = trim((string) $nick);
    if ($s === '') {
        return '';
    }
    $s = class_exists('Normalizer') ? (Normalizer::normalize($s, Normalizer::FORM_KC) ?: $s) : $s;
    $s = strtr($s, array(
        'ي' => 'ی', 'ى' => 'ی', 'ئ' => 'ی', 'ك' => 'ک', 'ة' => 'ه', 'ۀ' => 'ه', 'ؤ' => 'و', 'أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا', 'ء' => '',
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ));
    $low = mb_strtolower($s);
    $k   = (string) preg_replace('/[^\p{L}\p{N}]+/u', '', str_replace('ـ', '', $low));
    return mb_substr($k !== '' ? $k : (string) preg_replace('/\s+/u', '', $low), 0, 48); // only signs or smileys: as written
}

function kmpr_name_base($key)
{
    $b = (string) preg_replace('/\d+$/', '', $key);
    return mb_strlen($b) >= 2 ? $b : $key;
}

/** What the site itself writes for people without a name. */
function kmpr_name_reserved($key)
{
    return in_array($key, array('', 'مهمان', 'بازیکن', 'بازیکنمهمان', 'بازیکنناشناس', 'ناشناس', 'بدوننام'), true);
}

/** @return array|null player_id, user_id, last_seen_at of the one who holds this name */
function kmpr_name_holder($key)
{
    global $wpdb;
    return $key === '' ? null : $wpdb->get_row($wpdb->prepare('SELECT player_id, user_id, last_seen_at FROM ' . kmpr_games_players_table() . ' WHERE name_key = %s', $key), ARRAY_A); // phpcs:ignore
}

function kmpr_name_lapsed($holder)
{
    return !(int) $holder['user_id'] && strtotime($holder['last_seen_at'] . ' UTC') < time() - KMPR_NAME_FREE_DAYS * DAY_IN_SECONDS;
}

/** Take a name for a player (creates the row). false = somebody else holds it. */
function kmpr_name_take($pid, $nick)
{
    global $wpdb;
    $key = kmpr_name_key($nick);
    if (kmpr_name_reserved($key)) {
        return false;
    }
    $t    = kmpr_games_players_table();
    $held = kmpr_name_holder($key);
    if ($held && $held['player_id'] !== $pid) {
        if (!kmpr_name_lapsed($held)) {
            return false;
        }
        $wpdb->query($wpdb->prepare("UPDATE {$t} SET name_key = NULL WHERE player_id = %s AND name_key = %s", $held['player_id'], $key)); // phpcs:ignore
    }
    $row = kmpr_game_profile_row($pid, true);
    if (!$row) {
        return true; // storage is full: nothing is kept of this guest, the name neither
    }
    $quiet = $wpdb->suppress_errors(true); // the UNIQUE key says no to the second of two at the same moment
    $ok    = $wpdb->query($wpdb->prepare("UPDATE {$t} SET nickname = %s, name_key = %s, name_base = %s WHERE player_id = %s", $nick, $key, kmpr_name_base($key), $pid)); // phpcs:ignore
    $wpdb->suppress_errors($quiet);
    if ($ok === false) {
        return false;
    }
    if ($row['nickname'] !== $nick) {
        kmpr_name_spread($pid, $nick);
    }
    return true;
}

/** The boards keep a copy of the name in every row. */
function kmpr_name_spread($pid, $nick)
{
    global $wpdb;
    $t   = kmpr_games_table();
    $ids = $wpdb->get_col($wpdb->prepare("SELECT game_id FROM {$t} WHERE player_id = %s AND nickname <> %s", $pid, $nick)); // phpcs:ignore
    if ($ids) {
        $wpdb->update($t, array('nickname' => $nick), array('player_id' => $pid));
        array_map('kmpr_game_bust_cache', array_map('intval', $ids));
    }
    delete_transient('kmpr_games_top_players');
}

/** «علی», 7 → «علی ۷», never longer than 24 letters. */
function kmpr_name_with($nick, $more)
{
    $base = trim((string) preg_replace('/[\s\d۰-۹٠-٩]+$/u', '', $nick));
    $more = is_int($more) ? strtr((string) $more, array('0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹')) : $more;
    return trim(mb_substr($base !== '' ? $base : $nick, 0, 23 - mb_strlen($more))) . ' ' . $more;
}

/** Take the next free number after a name that is gone: «علی ۲». */
function kmpr_name_variant($pid, $nick)
{
    for ($i = 2; $i < 40; $i++) {
        $n = kmpr_name_with($nick, $i < 10 ? $i : wp_rand($i < 25 ? 10 : 100, $i < 25 ? 99 : 9999));
        if (kmpr_name_take($pid, $n)) {
            return $n;
        }
    }
    return $nick;
}

/** Three free names close to a taken one. */
function kmpr_name_suggest($nick, $n = 3)
{
    global $wpdb;
    $words = array('طلایی', 'شب', 'زرنگ', 'آبی', 'سریع', 'خندان', 'باهوش', 'برقی', 'جنوبی', 'شمالی', 'قهرمان', 'بازیگوش', 'سحرخیز', 'پیکسلی', 'خفن', 'مهربون');
    shuffle($words);
    $all = array_map(fn($w) => kmpr_name_with($nick, $w), array_slice($words, 0, 8));
    array_splice($all, 1, 0, array(kmpr_name_with($nick, wp_rand(11, 99)), kmpr_name_with($nick, wp_rand(100, 999))));
    $keys  = array_combine($all, array_map('kmpr_name_key', $all));
    $taken = $wpdb->get_col($wpdb->prepare('SELECT name_key FROM ' . kmpr_games_players_table() . ' WHERE name_key IN (' . implode(',', array_fill(0, count($keys), '%s')) . ')', array_values($keys))); // phpcs:ignore
    return array_slice(array_keys(array_diff($keys, $taken)), 0, $n);
}

function kmpr_name_taken_error($nick)
{
    return new WP_Error('name_taken', 'این اسم را بازیکن دیگری دارد. یکی از این‌ها را بردار یا یک اسم دیگر بنویس.', array('status' => 409, 'suggest' => kmpr_name_suggest($nick)));
}

/** The same as an answer of the REST API: {ok: false, code, message, suggest}. */
function kmpr_name_error_response(WP_Error $e)
{
    $d = (array) $e->get_error_data();
    return new WP_REST_Response(array('ok' => false, 'code' => $e->get_error_code(), 'message' => $e->get_error_message(), 'suggest' => $d['suggest'] ?? array()), $d['status'] ?? 400);
}

/** Somebody chose this name in a form. true, or a WP_Error with what to tell them. */
function kmpr_name_choose($pid, $nick, $uid = 0)
{
    if (mb_strlen($nick) < 2) {
        return new WP_Error('name_short', 'اسمت دست‌کم دو حرف باشد.', array('status' => 400));
    }
    if (kmpr_name_reserved(kmpr_name_key($nick))) {
        return new WP_Error('name_taken', 'این اسم برای کسانی است که هنوز اسم ندارند؛ یک اسم دیگر بنویس.', array('status' => 409));
    }
    if (!kmpr_name_take($pid, $nick)) {
        return kmpr_name_taken_error($nick);
    }
    if ($uid) {
        kmpr_acct_set_game_nick($uid, $nick);
    }
    return true;
}

/** The name a member plays with; somebody else's gets a number and stays like that until they choose another one. */
function kmpr_name_of_member($uid, $pid)
{
    $want = kmpr_acct_game_name($uid);
    if (kmpr_name_reserved(kmpr_name_key($want)) || kmpr_name_take($pid, $want)) {
        return $want;
    }
    $now = kmpr_name_variant($pid, $want);
    update_user_meta($uid, 'kmpr_game_nick', $now);
    return $now;
}

/** The name this call of the games acts under. */
function kmpr_name_settle($pid, $sent, $uid = 0)
{
    $row = kmpr_game_profile_row($pid);
    if ($uid) {
        return $row && $row['name_key'] !== null && $row['nickname'] === kmpr_acct_game_name($uid) ? $row['nickname'] : kmpr_name_of_member($uid, $pid);
    }
    if ($row && $row['name_key'] !== null) {
        return $row['nickname'];
    }
    $want = mb_substr(kmpr_game_clean_nick($sent), 0, 24);
    if (kmpr_name_reserved(kmpr_name_key($want))) {
        return $sent;
    }
    return kmpr_name_take($pid, $want) ? $want : kmpr_name_variant($pid, $want);
}

/** After inc/accounts.php (10) has put in whose call this is. */
add_filter('rest_request_before_callbacks', function ($response, $handler, $request) {
    $route = $request->get_route();
    if (is_wp_error($response) || !preg_match('#^/kmpr/v1/(games|arcade)/#', $route) || $route === '/kmpr/v1/games/profile' || $request->get_param('bye')) {
        return $response;
    }
    $sent = $request->get_param('nickname');
    $pid  = strtolower((string) $request->get_param('player_id'));
    if (!is_string($sent) || trim($sent) === '' || !kmpr_game_valid_player($pid)) {
        return $response;
    }
    $now = kmpr_name_settle($pid, $sent, get_current_user_id());
    $request->set_param('nickname', $now);
    if ($route === '/kmpr/v1/games/presence') {
        $request->set_param('_name_sent', $sent);
    }
    return $response;
}, 11, 3);

/** The heartbeat says how the player is called when the browser believes something else (javascript/games/lib/identity.js). */
add_filter('rest_post_dispatch', function ($res, $server, $request) {
    $sent = $request->get_route() === '/kmpr/v1/games/presence' ? $request->get_param('_name_sent') : null;
    if ($sent === null || !($res instanceof WP_REST_Response) || $res->is_error()) {
        return $res;
    }
    $now  = (string) $request->get_param('nickname');
    $data = $res->get_data();
    if ($now !== $sent && is_array($data)) {
        $held         = kmpr_name_holder(kmpr_name_key($sent));
        $data['name'] = array('now' => $now, 'taken' => $held && $held['player_id'] !== strtolower((string) $request->get_param('player_id')));
        $res->set_data($data);
    }
    return $res;
}, 10, 3);

/** Two players became one: the survivor has the name of its row, or takes the freed one. */
add_action('kmpr_player_moved', function ($old, $new) {
    $row = kmpr_game_profile_row($new);
    if ($row && $row['name_key'] === null && !(int) $row['user_id'] && $row['nickname'] !== '') {
        kmpr_name_settle($new, $row['nickname']);
    }
}, 10, 2);

/**
 * Once, with the new columns: who holds the names that are there. Members first, then whoever played most; the others hold
 * nothing until their next visit (kmpr_name_settle), their records stay.
 */
function kmpr_name_seed()
{
    global $wpdb;
    $t     = kmpr_games_players_table();
    $rows  = (array) $wpdb->get_results("SELECT player_id, nickname FROM {$t} WHERE nickname <> '' AND name_key IS NULL ORDER BY (COALESCE(user_id, 0) > 0) DESC, plays_total DESC, last_seen_at DESC, player_id ASC", ARRAY_A); // phpcs:ignore
    $quiet = $wpdb->suppress_errors(true);
    foreach ($rows as $r) {
        $key = kmpr_name_key($r['nickname']);
        if (kmpr_name_reserved($key)) {
            continue;
        }
        $wpdb->query($wpdb->prepare("UPDATE {$t} SET name_base = %s WHERE player_id = %s", kmpr_name_base($key), $r['player_id'])); // phpcs:ignore
        $wpdb->query($wpdb->prepare("UPDATE {$t} SET name_key = %s WHERE player_id = %s", $key, $r['player_id'])); // phpcs:ignore -- fails for the second of a name
    }
    $wpdb->suppress_errors($quiet);
}
