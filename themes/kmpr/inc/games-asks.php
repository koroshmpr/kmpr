<?php
/**
 * «درخواست بازی» to anybody who is here now: no friendship and no account needed (friends: inc/accounts-invites.php, with notification).
 *
 *  1. Lobby: POST /games/ask {player_id, to, game} keeps the wish; the browser opens the game with ?create=1.
 *  2. The next room the same player makes for that game becomes the request (rest_post_dispatch, any room game or table).
 *  3. The other one gets it with the heartbeat (`asks`), says «قبول» or «نه»: POST /games/ask/answer {player_id, id, s}.
 *  4. Who asked sees it in the waiting room: the poll of the room carries `ask` {name, s} when asked with ?ask=1:
 *     sent → got → coming | no. Nobody comes: POST /games/ask/open {code} (room token) puts the room into the lobby for everybody.
 *
 * People are public ids everywhere. Records are transients: kmpr_ask_{id}, kmpr_askin_{to} (ids), kmpr_askint_{from} (the wish),
 * kmpr_askroom_{code} (id). A block between members, or invitations switched off, is never told: it stays «فرستاده شد».
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_ASK_TTL = 300; // seconds a request stands
const KMPR_ASK_GAP = 45;  // the same person again
const KMPR_ASK_NO  = 600; // … after «نه»

function kmpr_ask_get($id)
{
    $r = is_string($id) && preg_match('/^[0-9a-f]{16}$/', $id) ? get_transient('kmpr_ask_' . $id) : null;
    return is_array($r) ? $r : null;
}

function kmpr_ask_put($r)
{
    set_transient('kmpr_ask_' . $r['id'], $r, KMPR_ASK_TTL * 2);
}

/** The account behind a public id, 0 = a guest. */
function kmpr_ask_member($pub)
{
    return function_exists('kmpr_friends_on') && kmpr_friends_on() ? (kmpr_fr_by_public(array($pub))[$pub] ?? 0) : 0;
}

/** May $from reach $to? (blocked, or no invitations wanted) */
function kmpr_ask_reaches($from, $to)
{
    $b = kmpr_ask_member($to);
    if (!$b) {
        return true;
    }
    $a = kmpr_ask_member($from);
    return !kmpr_inv_set($b)['off'] && !($a && (kmpr_fr_is_blocked($b, $a) || kmpr_inv_muted($b, $a)));
}

/** Left the tab a moment ago: a member who has notifications on hears of the request all the same. */
function kmpr_ask_push($r)
{
    $uid = kmpr_ask_member($r['to']);
    $row = kmpr_fr_presence_map()[$r['to']] ?? null;
    if (!$uid || !function_exists('kmpr_push_queue') || ($row && time() - (int) $row['t'] < 30) || kmpr_inv_quiet(kmpr_inv_set($uid))) {
        return;
    }
    kmpr_push_queue($uid, array('n' => $r['name'], 'g' => html_entity_decode(get_the_title($r['game']), ENT_QUOTES, 'UTF-8'), 'u' => wp_make_link_relative($r['url'])), KMPR_ASK_TTL, $r['id']);
}

/** Is the one who asked still sitting in the room, and is there a free chair? */
function kmpr_ask_open($r)
{
    $room = kmpr_room_get($r['code']);
    return $room && $room['status'] === 'waiting' && time() - (int) $room['seen0'] < 40 && kmpr_inv_open($r['code']);
}

/** Requests for this player, newest first; what is served here has arrived. */
function kmpr_asks_for($pub)
{
    $out = array();
    foreach (array_reverse((array) (get_transient('kmpr_askin_' . $pub) ?: array())) as $id) {
        $r = kmpr_ask_get($id);
        if (!$r || $r['to'] !== $pub || in_array($r['s'], array('no', 'coming'), true) || time() - $r['t'] > KMPR_ASK_TTL || !kmpr_ask_open($r)) {
            continue;
        }
        if ($r['s'] === 'sent') {
            $r['s'] = 'got';
            kmpr_ask_put($r);
        }
        $out[] = array('id' => $r['id'], 'player' => $r['from'], 'name' => $r['name'], 'avatar' => $r['avatar'], 'game' => $r['game'], 'title' => get_the_title($r['game']), 'code' => $r['code'], 'url' => $r['url']);
    }
    return $out;
}

/** The request of this room as its host sees it. */
function kmpr_ask_of_room($code)
{
    $r = kmpr_ask_get(get_transient('kmpr_askroom_' . $code));
    return $r ? array('player' => $r['to'], 'name' => $r['to_name'], 'avatar' => $r['to_avatar'], 's' => $r['s']) : null;
}

add_action('rest_api_init', function () {
    $r = fn($path, $cb) => register_rest_route('kmpr/v1', '/games/ask' . $path, array('methods' => 'POST', 'permission_callback' => '__return_true', 'callback' => $cb));
    $r('', 'kmpr_ask_rest_send');
    $r('/answer', 'kmpr_ask_rest_answer');
    $r('/open', 'kmpr_ask_rest_open');
});

function kmpr_ask_rest_send(WP_REST_Request $req)
{
    $pid = strtolower((string) $req->get_param('player_id'));
    $to  = (string) $req->get_param('to');
    if (!kmpr_game_valid_player($pid) || !preg_match('/^[0-9a-f]{10}$/', $to)) {
        return kmpr_game_error('درخواست درست نبود. صفحه را تازه کن.', 400, 'bad');
    }
    $me = substr(hash('sha256', $pid), 0, 10);
    if ($me === $to) {
        return kmpr_game_error('این خودتی!', 400, 'self');
    }
    if (!kmpr_room_rate('ask', 60, 10 * MINUTE_IN_SECONDS)) {
        return kmpr_game_error('درخواست‌های زیادی فرستادی؛ کمی صبر کن.', 429, 'rate');
    }
    $game = kmpr_fr_game_id($req->get_param('game'));
    $h    = kmpr_game_room_handlers()[kmpr_game_engine_for($game)] ?? null;
    if (!$game || kmpr_game_is_off($game) || !in_array($game, array_column(kmpr_fr_online_games(), 'id'), true)) {
        return kmpr_game_error('این بازی الان آنلاین نیست. یکی دیگر را انتخاب کن.', 400, 'game');
    }
    if (!empty($h['friends'])) {
        return kmpr_game_error('این بازی برای دو دوست است. اول با هم دوست شوید.', 400, 'friends');
    }
    $row = kmpr_fr_presence_map()[$to] ?? null;
    if (!$row) {
        return kmpr_game_error('همین حالا رفت. یک نفر دیگر را انتخاب کن.', 404, 'gone');
    }
    $wait = (int) get_transient("kmpr_askgap_{$me}_{$to}");
    if ($wait > time()) {
        return kmpr_game_error($wait - time() > KMPR_ASK_GAP ? 'گفت الان نمی‌تواند. کمی بعد دوباره امتحان کن.' : 'تازه برایش درخواست فرستادی. کمی صبر کن.', 429, 'wait');
    }
    set_transient('kmpr_askint_' . $me, array('to' => $to, 'name' => $row['n'], 'avatar' => $row['a'], 'game' => $game), KMPR_ASK_TTL);
    return rest_ensure_response(array('ok' => true, 'url' => add_query_arg('create', '1', get_permalink($game))));
}

function kmpr_ask_rest_answer(WP_REST_Request $req)
{
    $me = substr(hash('sha256', strtolower((string) $req->get_param('player_id'))), 0, 10);
    $r  = kmpr_ask_get($req->get_param('id'));
    $s  = (string) $req->get_param('s');
    if (!$r || $r['to'] !== $me || !in_array($s, array('coming', 'no'), true)) {
        return kmpr_game_error('این درخواست دیگر باز نیست.', 404, 'gone');
    }
    if ($s === 'coming' && !kmpr_ask_open($r)) {
        return kmpr_game_error($r['name'] . ' دیگر منتظر نیست.', 410, 'gone');
    }
    $r['s'] = $s;
    kmpr_ask_put($r);
    if ($s === 'no') {
        set_transient("kmpr_askgap_{$r['from']}_{$me}", time() + KMPR_ASK_NO, KMPR_ASK_NO);
    }
    return rest_ensure_response(array('ok' => true, 'url' => $r['url']));
}

/** «هر کسی بیاید»: the room stands in the lobby from now on. */
function kmpr_ask_rest_open(WP_REST_Request $req)
{
    global $wpdb;
    $room = kmpr_room_get(strtoupper((string) $req->get_param('code')));
    if (!$room || kmpr_room_seat_by_token($room, (string) $req->get_header('x-room-token')) === null) {
        return kmpr_game_error('این اتاق دیگر باز نیست.', 404, 'no_room');
    }
    if ($room['status'] !== 'waiting' || !empty(kmpr_game_room_handlers()[$room['engine']]['friends'])) {
        return kmpr_game_error('این اتاق را نمی‌شود برای همه باز کرد.', 409, 'busy');
    }
    $wpdb->update(kmpr_games_rooms_table(), array('is_public' => 1), array('id' => (int) $room['id']));
    return rest_ensure_response(array('ok' => true));
}

add_filter('rest_post_dispatch', function ($response, $server, $request) {
    if (!($response instanceof WP_REST_Response) || $response->get_status() !== 200 || strpos($request->get_route(), '/kmpr/v1/games/') !== 0) {
        return $response;
    }
    $route = $request->get_route();
    $data  = $response->get_data();
    if (!is_array($data)) {
        return $response;
    }
    if ($request->get_method() === 'POST' && !empty($data['token']) && !empty($data['code']) && preg_match('#^/kmpr/v1/games/(draw/)?[a-z0-9]+$#', $route)) { // a room was made
        $pid  = strtolower((string) $request->get_param('player_id'));
        $me   = substr(hash('sha256', $pid), 0, 10);
        $wish = get_transient('kmpr_askint_' . $me);
        $code = (string) $data['code'];
        $room = is_array($wish) && (int) $wish['game'] === (int) $request->get_param('game') ? kmpr_room_get($code) : null;
        $host = $room ? ($room['players'][0] ?? array()) : array();
        if (($host['pid'] ?? '') !== $pid) {
            return $response;
        }
        delete_transient('kmpr_askint_' . $me);
        $q = array('room' => $code) + (isset($host['i']) ? array('by' => (int) $host['i']) : array());
        $r = array(
            'id' => bin2hex(random_bytes(8)), 'from' => $me, 'to' => $wish['to'], 'to_name' => $wish['name'], 'to_avatar' => $wish['avatar'],
            'name' => (string) $host['nick'], 'avatar' => kmpr_game_avatar_clean($host['avatar'] ?? ''),
            'game' => (int) $wish['game'], 'code' => $code, 'url' => add_query_arg($q, get_permalink((int) $wish['game'])), 's' => 'sent', 't' => time(),
        );
        kmpr_ask_put($r);
        set_transient('kmpr_askroom_' . $code, $r['id'], KMPR_ASK_TTL * 2);
        set_transient("kmpr_askgap_{$me}_{$r['to']}", time() + KMPR_ASK_GAP, KMPR_ASK_GAP);
        if (kmpr_ask_reaches($me, $r['to'])) {
            $list   = array_filter((array) (get_transient('kmpr_askin_' . $r['to']) ?: array()), fn($id) => (kmpr_ask_get($id)['from'] ?? $me) !== $me); // one per person, the newest counts
            $list[] = $r['id'];
            set_transient('kmpr_askin_' . $r['to'], array_slice(array_values($list), -8), KMPR_ASK_TTL);
            kmpr_ask_push($r);
        }
        $data['ask'] = kmpr_ask_of_room($code);
        $response->set_data($data);
    } elseif ($request->get_method() === 'GET' && $request->get_param('ask') === '1' && preg_match('#^/kmpr/v1/games/[a-z0-9]+/([A-Za-z0-9]{6})$#', $route, $m)) {
        $data['ask'] = kmpr_ask_of_room(strtoupper($m[1]));
        $response->set_data($data);
    }
    return $response;
}, 11, 3);
