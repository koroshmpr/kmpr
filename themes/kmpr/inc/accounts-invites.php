<?php
/**
 * The life of a «دعوت به بازی» between friends (list, delivery inside the site and the rules of who may invite: inc/accounts-friends.php;
 * devices and sending: inc/accounts-push.php; browser: javascript/account/{invites,push}.js, public/js/arcade-sw.js).
 *
 *  - Record: transient kmpr_fi_{number} for KMPR_INVITE_KEEP: from, to, game, code, url, s. The number (32 hex) is known only to the
 *    two friends and stands in the link (`inv`), so a tap on an old notification still finds who invited.
 *  - s = what the inviter sees: sent → got («دعوت رسید») → coming («دارد می‌آید») | no («الان نمی‌تواند»). It never goes back.
 *    Muted, switched off, quiet hours, no device: it simply stays «فرستاده شد»; the reason is never told.
 *  - One friend is bothered once in KMPR_INVITE_GAP: a new room within that time moves the same invitation there without a sound.
 *  - Settings of the invited, user meta kmpr_inv_set: off (nothing at all), quiet [from, to] hours in their own time zone (no
 *    notification; inside the site as usual), mute [user ids] (stands in the friends tab, no toast, no notification).
 *  - A notification carries the nickname, the name of the game and the way into the room. Nothing else.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_INVITE_GAP  = 180;
const KMPR_INVITE_KEEP = 12 * HOUR_IN_SECONDS;
const KMPR_INVITE_STEP = array('sent' => 0, 'got' => 1, 'coming' => 2, 'no' => 2);

/* ---------------------------------------------------------------- settings of the invited */

function kmpr_inv_set($uid)
{
    $s = get_user_meta($uid, 'kmpr_inv_set', true);
    $s = is_array($s) ? $s : array();
    return array('off' => !empty($s['off']), 'quiet' => is_array($s['quiet'] ?? null) ? $s['quiet'] : null, 'tz' => (string) ($s['tz'] ?? ''), 'mute' => array_map('intval', (array) ($s['mute'] ?? array())));
}

function kmpr_inv_muted($uid, $from)
{
    return in_array((int) $from, kmpr_inv_set($uid)['mute'], true);
}

/** Is it a quiet hour for this member now? */
function kmpr_inv_quiet($set, $now = null)
{
    if (!$set['quiet']) {
        return false;
    }
    try {
        $tz = new DateTimeZone($set['tz'] ?: 'Asia/Tehran');
    } catch (Exception $e) {
        $tz = new DateTimeZone('Asia/Tehran');
    }
    $h = (int) wp_date('G', $now ?: time(), $tz);
    list($a, $b) = $set['quiet'];
    return $a < $b ? $h >= $a && $h < $b : $h >= $a || $h < $b;
}

/** The settings as the member's own browser gets them. */
function kmpr_inv_set_out($uid)
{
    $s = kmpr_inv_set($uid);
    return array(
        'on'    => !$s['off'],
        'quiet' => $s['quiet'],
        'mute'  => array_values(array_map(fn($id) => array('id' => kmpr_fr_public($id), 'name' => kmpr_acct_game_name($id)), array_intersect($s['mute'], kmpr_fr_friends($uid)))),
    );
}

/* ---------------------------------------------------------------- records */

function kmpr_inv_get($id)
{
    $r = is_string($id) && preg_match('/^[0-9a-f]{32}$/', $id) ? get_transient('kmpr_fi_' . $id) : null;
    return is_array($r) ? $r : null;
}

function kmpr_inv_put($r)
{
    set_transient('kmpr_fi_' . $r['id'], $r, max(60, $r['t'] + KMPR_INVITE_KEEP - time()));
}

/** Friends still, on both sides, and nobody blocked anybody. */
function kmpr_inv_friends($r)
{
    return in_array($r['to'], kmpr_fr_friends($r['from']), true) && !kmpr_fr_is_blocked($r['to'], $r['from']) && !kmpr_fr_is_blocked($r['from'], $r['to']);
}

/** Can somebody still come into this room? */
function kmpr_inv_open($code)
{
    $room = function_exists('kmpr_room_get') ? kmpr_room_get($code) : null;
    if (!$room || in_array($room['status'], array('closed', 'expired', 'finished'), true) || !empty($room['state']['over'])) {
        return false;
    }
    return $room['status'] === 'waiting' || empty(kmpr_game_room_handlers()[$room['engine']]); // a table keeps chairs free while it plays; the join decides
}

/** Link into the room: tables with partners need the number of the inviter there (`by`, inc/games-chairs.php). */
function kmpr_inv_url($from, $game_id, $code, $id)
{
    $q    = array('room' => $code);
    $room = function_exists('kmpr_room_get') ? kmpr_room_get($code) : null;
    $pid  = kmpr_acct_pid($from);
    foreach ($room && $pid ? (array) $room['players'] : array() as $p) {
        if (($p['pid'] ?? '') === $pid && isset($p['i'])) {
            $q['by'] = (int) $p['i'];
        }
    }
    return add_query_arg($q + array('inv' => $id), get_permalink($game_id));
}

/**
 * $from invites $to into a room. The caller has checked that they are friends.
 * @return array the record; `new` = the friend hears of it now (false within KMPR_INVITE_GAP of the last one)
 */
function kmpr_inv_send($from, $to, $game_id, $code)
{
    $from = (int) $from;
    $to   = (int) $to;
    $gap  = "kmpr_figap_{$from}_{$to}";
    $r    = kmpr_inv_get(get_transient($gap));
    $new  = !$r || ($r['s'] === 'coming' && $r['code'] !== $code); // came to the last one: «یک دست دیگر» is a new invitation
    if ($new) {
        $r = array('id' => bin2hex(random_bytes(16)), 'from' => $from, 'to' => $to, 's' => 'sent', 't' => time());
        set_transient($gap, $r['id'], KMPR_INVITE_GAP);
    }
    $r = array('game' => (int) $game_id, 'code' => $code, 'url' => kmpr_inv_url($from, $game_id, $code, $r['id'])) + $r;
    kmpr_inv_put($r);
    $mine = array_filter((array) (get_transient('kmpr_fout_' . $from) ?: array()), fn($id) => $id !== $r['id']);
    set_transient('kmpr_fout_' . $from, array_slice(array_merge($mine, array($r['id'])), -10), KMPR_INVITE_TTL);

    $set = kmpr_inv_set($to);
    if ($set['off'] || $r['s'] === 'no') { // said «الان نمی‌توانم» to this very invitation
        return $r + array('new' => $new);
    }
    kmpr_fr_push_invite($r);
    if ($new && kmpr_inv_open($code) && !in_array($from, $set['mute'], true) && !kmpr_inv_quiet($set)) {
        kmpr_push_queue($to, kmpr_inv_note($r), KMPR_INVITE_TTL, $r['id']);
    }
    return $r + array('new' => $new);
}

/** What the notification carries: nickname, game, the way into the room. */
function kmpr_inv_note($r)
{
    return array('n' => kmpr_acct_game_name($r['from']), 'g' => html_entity_decode(get_the_title($r['game']), ENT_QUOTES, 'UTF-8'), 'u' => wp_make_link_relative($r['url']));
}

/** One step forward (sent → got → coming | no); from «نمی‌توانم» to «می‌آیم» and back is allowed. */
function kmpr_inv_step($r, $s)
{
    if ($r['s'] === $s || KMPR_INVITE_STEP[$s] < KMPR_INVITE_STEP[$r['s']]) {
        return $r;
    }
    $r['s'] = $s;
    kmpr_inv_put($r);
    if (KMPR_INVITE_STEP[$s] === 2) { // answered: it leaves the list
        $list = array_values(array_filter(kmpr_fr_invites($r['to']), fn($i) => ($i['id'] ?? '') !== $r['id']));
        set_transient('kmpr_finv_' . $r['to'], $list, KMPR_INVITE_TTL);
    }
    return $r;
}

/** Whom I have invited into this room and how it stands. */
function kmpr_inv_mine($uid, $code)
{
    $out = array();
    foreach ((array) (get_transient('kmpr_fout_' . $uid) ?: array()) as $id) {
        $r = kmpr_inv_get($id);
        if ($r && $r['from'] === (int) $uid && $r['code'] === $code && kmpr_inv_friends($r)) {
            $out[$r['to']] = array('id' => kmpr_fr_public($r['to']), 'name' => kmpr_acct_game_name($r['to']), 's' => $r['s']); // asked again: the newest counts
        }
    }
    return array_values($out);
}

/* ---------------------------------------------------------------- REST */

add_action('rest_api_init', function () {
    if (!kmpr_friends_on()) {
        return;
    }
    $r = function ($path, $method, $cb, $perm = 'kmpr_acct_perm_user') {
        register_rest_route('kmpr/v1', '/account/friends' . $path, array('methods' => $method, 'callback' => $cb, 'permission_callback' => $perm));
    };
    // The service worker has no nonce of WordPress: the number of the invitation (128 bit, known to the invited device only) is the key.
    $r('/invite/ack', 'POST', 'kmpr_inv_rest_ack', 'kmpr_acct_perm_public');
    $r('/invite/about', 'GET', 'kmpr_inv_rest_about');
    $r('/push', 'GET', 'kmpr_inv_rest_push');
    $r('/push/device', 'POST', 'kmpr_inv_rest_device');
    $r('/push/forget', 'POST', 'kmpr_inv_rest_forget');
    $r('/push/settings', 'POST', 'kmpr_inv_rest_settings');
});

function kmpr_inv_rest_ack(WP_REST_Request $req)
{
    if (kmpr_acct_count('fiack', kmpr_acct_ip_key(), 10 * MINUTE_IN_SECONDS) > 300) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    $s = (string) $req->get_param('s');
    $r = kmpr_inv_get($req->get_param('inv'));
    if ($r && isset(KMPR_INVITE_STEP[$s]) && $s !== 'sent' && kmpr_inv_friends($r) && !kmpr_inv_muted($r['to'], $r['from'])) {
        kmpr_inv_step($r, $s);
    }
    return kmpr_acct_no_store(array('ok' => true)); // the same answer for a number that does not exist
}

/** I came by an invitation and the room is gone: who was it, and do they wait somewhere else by now? */
function kmpr_inv_rest_about(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    $r   = kmpr_inv_get($req->get_param('inv'));
    if (!$r || $r['to'] !== $uid || !kmpr_inv_friends($r)) {
        return kmpr_acct_err('این دعوت دیگر معتبر نیست.', 404, 'not_found');
    }
    $was = strtoupper((string) $req->get_param('code'));
    return kmpr_acct_no_store(array(
        'ok'   => true,
        'from' => array('id' => kmpr_fr_public($r['from']), 'name' => kmpr_acct_game_name($r['from'])),
        'game' => $r['game'],
        'url'  => $was !== $r['code'] && kmpr_inv_open($r['code']) ? $r['url'] : '',
    ));
}

function kmpr_inv_rest_push(WP_REST_Request $req)
{
    $keys = kmpr_push_keys();
    return kmpr_acct_no_store(array('ok' => true, 'key' => $keys ? $keys['pub'] : '', 'set' => kmpr_inv_set_out(get_current_user_id())));
}

function kmpr_inv_rest_device(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    if (kmpr_acct_count('fidev', (string) $uid, HOUR_IN_SECONDS) > 40) {
        return kmpr_acct_err('کمی آهسته‌تر!', 429, 'rate');
    }
    if (!kmpr_push_save($uid, $req->get_param('sub'))) {
        return kmpr_acct_err('این مرورگر نشانی درستی برای خبر دادن نداد.', 400, 'sub');
    }
    return kmpr_acct_no_store(array('ok' => true));
}

function kmpr_inv_rest_forget(WP_REST_Request $req)
{
    kmpr_push_forget(get_current_user_id(), $req->get_param('endpoint'));
    return kmpr_acct_no_store(array('ok' => true));
}

function kmpr_inv_rest_settings(WP_REST_Request $req)
{
    $uid = get_current_user_id();
    $s   = kmpr_inv_set($uid);
    if ($req->get_param('on') !== null) {
        $s['off'] = !$req->get_param('on');
    }
    if ($req->has_param('quiet')) {
        $q = $req->get_param('quiet');
        $q = is_array($q) && count($q) === 2 ? array_map('intval', array_values($q)) : null;
        if ($q && (min($q) < 0 || max($q) > 23 || $q[0] === $q[1])) {
            return kmpr_acct_err('ساعت شروع و پایان باید فرق داشته باشند.', 400, 'quiet');
        }
        $s['quiet'] = $q;
        $tz         = (string) $req->get_param('tz');
        $s['tz']    = in_array($tz, timezone_identifiers_list(DateTimeZone::ALL_WITH_BC), true) ? $tz : 'Asia/Tehran';
    }
    if ($req->get_param('mute') !== null) {
        $who = kmpr_fr_by_public(array($req->get_param('mute')));
        $who = $who ? (int) reset($who) : 0;
        $s['mute'] = array_values(array_diff($s['mute'], array($who)));
        if ($req->get_param('muted') && in_array($who, kmpr_fr_friends($uid), true)) {
            $s['mute'][] = $who;
        }
        $s['mute'] = array_slice($s['mute'], -KMPR_FRIENDS_MAX);
    }
    update_user_meta($uid, 'kmpr_inv_set', $s);
    return kmpr_acct_no_store(array('ok' => true, 'set' => kmpr_inv_set_out($uid)));
}

/* The state of my invitations rides on the poll of the room I wait in (any room game: GET /games/…/{CODE}), only when asked: ?inv=1. */
add_filter('rest_post_dispatch', function ($response, $server, $request) {
    if ($request->get_param('inv') !== '1' || $request->get_method() !== 'GET' || !($response instanceof WP_REST_Response) || $response->get_status() !== 200
        || !preg_match('#^/kmpr/v1/games/[a-z0-9]+/([A-Za-z0-9]{6})$#', $request->get_route(), $m) || !kmpr_friends_on() || !is_user_logged_in()) {
        return $response;
    }
    $data = $response->get_data();
    if (is_array($data)) {
        $data['inv'] = kmpr_inv_mine(get_current_user_id(), strtoupper($m[1]));
        $response->set_data($data);
    }
    return $response;
}, 10, 3);
