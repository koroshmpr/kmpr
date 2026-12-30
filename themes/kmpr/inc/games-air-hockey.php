<?php
/**
 * «ایرهاکی» online (engine `air-hockey`): two people in the shared rooms (this file), two against two at a table (games-air-hockey-table.php).
 *
 * The puck lives in the browsers: whoever runs the half (or quarter) it is in simulates it and tells the others every hit
 * (javascript/games/engines/air-hockey/relay.js). Those packets go from browser to browser where a direct connection is possible, and
 * always through «the wire» here: one row per seat with that seat's newest packet, no versions and no locks, so nobody waits for anybody.
 *
 * The score lives here. A goal is told by whoever let it in ({a:'goal', e, q, c, w}), so nobody can give themselves one:
 * e = round (`e` in the state), q = goals so far, c = the seat it went past, w = who hit last. `e` grows when the server starts the puck
 * anew (somebody left or came back, or two people say that nothing moves any more: {a:'stuck', e}); what belongs to an older `e` is void.
 * {a:'nap'} / {a:'back'}: the page is hidden / there again.
 *
 * REST: the rooms as always, and POST games/air-hockey/{CODE}/wire { n, p: packet, k: {seat: [newest n, signal number I have]}, g?: {seat: signal}, own? }
 * → { ok, v, r: [[seat, n, packet, signal number, signal for me]] }; `own` = also the last word of my own seat (a page that was opened
 * again goes on from its number and clock). A signal (WebRTC offer or answer) holds the network address of its
 * sender and is only given to the seat it is meant for. No id, no name and no token of anybody travels here.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_AH       = 'air-hockey';
const KMPR_AH_DB    = '1';
const KMPR_AH_TO    = array(3, 5, 7, 10); // goals of a match
const KMPR_AH_NAP   = 15;   // seconds a hidden page may stay away (two people); at a table the robot plays at once
const KMPR_AH_SIZE  = 6000; // bytes of a packet or a signal
const KMPR_AH_LOOKS = 9;   // looks of a mallet (engines/air-hockey/faces.js)

/* =========================================================================
 * Settings: may browsers connect directly, and with whose help
 * ====================================================================== */
/** For the page: null = never directly. Without a STUN server only people in the same network find each other; the wire always works. */
function kmpr_ah_rtc()
{
    $on = function_exists('get_field') ? get_field('gs_rtc_on', 'option') : 1;
    if ($on !== null && !$on) {
        return null;
    }
    $list = preg_split('/[\s,]+/', (string) (function_exists('get_field') ? get_field('gs_rtc_stun', 'option') : ''), -1, PREG_SPLIT_NO_EMPTY);
    return array('stun' => array_values(array_filter($list, fn($u) => preg_match('/^stuns?:[A-Za-z0-9.\-\[\]:]+$/', $u))));
}

/* =========================================================================
 * The wire
 * ====================================================================== */
function kmpr_ah_wire_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_ah_wire';
}

add_action('init', function () {
    if (get_option('kmpr_ah_db') === KMPR_AH_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_ah_wire_table() . " (
  room_id bigint(20) unsigned NOT NULL,
  seat tinyint(3) unsigned NOT NULL,
  n bigint(20) unsigned NOT NULL DEFAULT 0,
  t int(10) unsigned NOT NULL DEFAULT 0,
  d text NULL,
  gn int(10) unsigned NOT NULL DEFAULT 0,
  g text NULL,
  PRIMARY KEY  (room_id,seat),
  KEY t (t)
) {$wpdb->get_charset_collate()};");
    update_option('kmpr_ah_db', KMPR_AH_DB, true);
}, 7);

add_action('kmpr_games_cleanup', function () {
    global $wpdb;
    $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_ah_wire_table() . ' WHERE t < %d', time() - HOUR_IN_SECONDS)); // phpcs:ignore
}, 20);

/** A packet is numbers and nothing else: { e, c, o: look of the mallet, m: [[…]], l: [[…]] } → json, or null. */
function kmpr_ah_packet($p)
{
    if (!is_array($p) || !is_array($p['m'] ?? null) || !is_array($p['l'] ?? null) || count($p['m']) > 4 || count($p['l']) > 80) {
        return null;
    }
    $rows = function ($list, $max) {
        $out = array();
        foreach ($list as $r) {
            if (!is_array($r) || count($r) > $max) {
                return null;
            }
            $out[] = array_map(fn($v) => is_int($v) ? $v : (is_float($v) ? (int) round($v) : 0), array_values($r));
        }
        return $out;
    };
    $m = $rows($p['m'], 400);
    $l = $rows($p['l'], 20);
    $j = $m === null || $l === null ? '' : wp_json_encode(array('e' => (int) ($p['e'] ?? 0), 'c' => (int) ($p['c'] ?? 0), 'o' => max(0, min(KMPR_AH_LOOKS - 1, (int) ($p['o'] ?? 0))), 'm' => $m, 'l' => $l));
    return $j && strlen($j) <= KMPR_AH_SIZE ? $j : null;
}

/** { seat: { i, y: o|a, d: session description } } → json, or null. */
function kmpr_ah_signal($g, $me)
{
    $out = array();
    foreach (is_array($g) ? $g : array() as $to => $x) {
        if (is_numeric($to) && $to >= 0 && $to < 4 && (int) $to !== $me && is_array($x) && is_string($x['d'] ?? null) && strpos($x['d'], 'v=0') === 0) {
            $out[(int) $to] = array('i' => (int) ($x['i'] ?? 0), 'y' => ($x['y'] ?? '') === 'a' ? 'a' : 'o', 'd' => $x['d']);
        }
    }
    $j = $out ? wp_json_encode((object) $out) : '';
    return $j && strlen($j) <= KMPR_AH_SIZE * 3 ? $j : null;
}

/** Keeps what this seat says and answers with what the others have said since. */
function kmpr_ah_wire($room, $seat, WP_REST_Request $req)
{
    global $wpdb;
    $t = kmpr_ah_wire_table();
    $p = kmpr_ah_packet($req->get_param('p'));
    if ($p !== null) { // requests may overtake each other: the newest packet stays
        $wpdb->query($wpdb->prepare("INSERT INTO {$t} (room_id, seat, n, t, d) VALUES (%d, %d, %d, %d, %s) ON DUPLICATE KEY UPDATE d = IF(VALUES(n) > n, VALUES(d), d), t = VALUES(t), n = GREATEST(n, VALUES(n))", $room['id'], $seat, max(0, (int) $req->get_param('n')), time(), $p)); // phpcs:ignore
    }
    $g = $req->get_param('g') ? kmpr_ah_signal($req->get_param('g'), $seat) : null;
    if ($g !== null) {
        $wpdb->query($wpdb->prepare("INSERT INTO {$t} (room_id, seat, t, gn, g) VALUES (%d, %d, %d, 1, %s) ON DUPLICATE KEY UPDATE g = VALUES(g), gn = gn + 1", $room['id'], $seat, time(), $g)); // phpcs:ignore
    }
    $know = (array) $req->get_param('k');
    $out  = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare("SELECT seat, n, d, gn, g FROM {$t} WHERE room_id = %d", $room['id']), ARRAY_A) as $r) { // phpcs:ignore
        $s = (int) $r['seat'];
        list($n, $gn) = array_pad(array_map('intval', array_values((array) ($know[$s] ?? array()))), 2, 0);
        if ($s === $seat && !$req->get_param('own')) {
            continue;
        }
        $sig = $s !== $seat && (int) $r['gn'] > $gn ? (json_decode((string) $r['g'], true)[$seat] ?? null) : null;
        if ((int) $r['n'] > $n || $sig || (int) $r['gn'] > $gn) {
            $out[] = array($s, (int) $r['n'], (int) $r['n'] > $n ? (string) $r['d'] : '', (int) $r['gn'], $sig);
        }
    }
    return array('ok' => true, 'v' => (int) $room['version'], 'r' => $out);
}

/* =========================================================================
 * The match (both kinds)
 * ====================================================================== */
function kmpr_ah_goals($v, $default)
{
    return in_array((int) $v, KMPR_AH_TO, true) ? (int) $v : $default;
}

/** $run = seat → the person (seat) whose browser holds that mallet. $e goes on from the match before: its packets are void. */
function kmpr_ah_new($to, $run, $m, $e)
{
    return array(
        'm' => $m, 'e' => $e, 'to' => $to, 'score' => array(0, 0), 'goals' => array(0, 0, 0, 0), 'run' => $run, 'sv' => $m % 2, 'at' => kmpr_st_now(), 'gt' => 0,
        'winner' => null, 'over' => false, 'stuck' => array(),
    );
}

/** The puck starts anew: same score, everything on its way is void. */
function kmpr_ah_round($s)
{
    $s['e']++;
    $s['at']    = kmpr_st_now();
    $s['stuck'] = array();
    $s['sv']    = array_sum($s['score']) % 2;
    return $s;
}

/** A goal or a «nothing moves» of the person on $seat; $people = how many are here. The new state (the same when it is known already) or an error. */
function kmpr_ah_act($s, $seat, $move, $people)
{
    $a = $move['a'] ?? '';
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    if ((int) ($move['e'] ?? 0) !== $s['e']) {
        return new WP_Error('stale', 'بازی از نو شروع شده است.');
    }
    if ($a === 'goal') {
        $q = (int) ($move['q'] ?? -1);
        $c = (int) ($move['c'] ?? -1);
        $w = (int) ($move['w'] ?? -1);
        if ($q < array_sum($s['score'])) {
            return $s; // sent again
        }
        if (($s['run'][$c] ?? null) !== $seat) {
            return new WP_Error('move', 'این گل را کسی می‌گوید که خورده است.');
        }
        if ($q > array_sum($s['score']) || kmpr_st_now() - $s['gt'] < 900) {
            return new WP_Error('early', 'یک لحظه صبر کن.'); // the goal before it is still on its way
        }
        $team = 1 - ($c & 1);
        $s['score'][$team]++;
        $s['gt']    = kmpr_st_now();
        $s['stuck'] = array();
        if (isset($s['run'][$w]) && ($w & 1) === $team) {
            $s['goals'][$w]++;
        }
        if ($s['score'][$team] >= $s['to']) {
            $s['winner'] = $team;
            $s['over']   = true;
        }
        return $s;
    }
    if ($a === 'stuck') {
        $now               = kmpr_st_now();
        $s['stuck'][$seat] = $now;
        $fresh             = array_filter($s['stuck'], fn($t) => $now - $t < 8000);
        return $now - max($s['at'], $s['gt']) > 5000 && count($fresh) >= min(2, $people) ? kmpr_ah_round($s) : $s;
    }
    return new WP_Error('move', 'این حرکت را نمی‌شناسم.');
}

/* =========================================================================
 * Two people: the shared rooms
 * ====================================================================== */
add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers[KMPR_AH] = array('init' => 'kmpr_room_ah_init', 'move' => 'kmpr_room_ah_move', 'view' => 'kmpr_room_ah_view', 'tick' => 'kmpr_room_ah_tick', 'left' => 'kmpr_room_ah_left', 'away' => 20, 'concurrent' => true);
    return $handlers;
});

function kmpr_room_ah_init($opts, $prev = null)
{
    $s           = kmpr_ah_new(kmpr_ah_goals($opts['target'] ?? 0, 5), array(0, 1), (int) ($prev['m'] ?? 0) + 1, (int) ($prev['e'] ?? 0) + 1);
    $s['nap']    = array(0, 0);
    $s['series'] = $prev['series'] ?? array(0, 0, 0);
    return $s;
}

function kmpr_room_ah_move($s, $seat, $move)
{
    $a = $move['a'] ?? '';
    if ($a === 'nap' || $a === 'back') {
        if (!empty($s['over'])) {
            return $s;
        }
        $s['nap'][$seat] = $a === 'nap' ? time() : 0;
        return $s;
    }
    $n = kmpr_ah_act($s, $seat, $move, 2);
    if (!is_wp_error($n) && $n['over'] && !$s['over']) {
        $n['series'][$n['winner']]++;
    }
    return $n;
}

/** A page that stays hidden has given up. */
function kmpr_room_ah_tick($s)
{
    foreach (empty($s['over']) ? array(0, 1) : array() as $seat) {
        if (!empty($s['nap'][$seat]) && time() - $s['nap'][$seat] > KMPR_AH_NAP) {
            return kmpr_room_ah_left($s, $seat);
        }
    }
    return null;
}

function kmpr_room_ah_left($s, $seat)
{
    $s['over']    = true;
    $s['winner']  = 1 - $seat;
    $s['forfeit'] = $seat;
    $s['series'][1 - $seat]++;
    return $s;
}

function kmpr_room_ah_view($s, $seat)
{
    return array_intersect_key($s, array_flip(array('m', 'e', 'to', 'score', 'goals', 'run', 'sv', 'at', 'nap', 'winner', 'over', 'series', 'forfeit'))) + array('now' => kmpr_st_now());
}

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/' . KMPR_AH . '/(?P<code>[A-Za-z0-9]{6})/wire', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            $room = kmpr_room_get($req['code']);
            if (!$room || !in_array($room['engine'], array(KMPR_AH, KMPR_AH4), true)) {
                return kmpr_room_err(new WP_Error('no_room', 'اتاق پیدا نشد یا منقضی شده است.'));
            }
            $token = (string) $req->get_header('x-room-token');
            if ($room['engine'] === KMPR_AH4) {
                $at = kmpr_ah4_look($room, $token);
                if (is_wp_error($at)) {
                    return kmpr_room_err($at);
                }
                list($room, $seat) = $at;
            } else {
                $seat = kmpr_room_seat_by_token($room, $token);
                if ($seat === null) {
                    return kmpr_room_err(new WP_Error('auth', 'شما عضو این اتاق نیستید.'));
                }
                kmpr_room_touch($room, $seat);
                $room['seen' . $seat] = time();
                $next                 = kmpr_room_housekeep($room);
                $room                 = is_wp_error($next) ? $room : $next;
            }
            $res = rest_ensure_response(kmpr_ah_wire($room, $seat, $req));
            $res->header('Cache-Control', 'no-store');
            return $res;
        },
    ));
});

require_once __DIR__ . '/games-air-hockey-table.php';
