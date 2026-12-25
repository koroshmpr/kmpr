<?php
/**
 * «حکم سه‌نفره و چهارنفره» online: one table, people + bots on the empty chairs (rules + bots: games-hokm.php).
 *
 * Rooms live in the shared table with engine `hokm3` or `hokm4` (= chairs), so the hub lobby lists public tables and the
 * hourly cleanup removes them, while the generic 2-seat routes refuse them (no entry in kmpr_game_room_handlers). Heartbeats
 * per person use the small table of «نقاش‌باشی» (kmpr_nq_touch / kmpr_nq_seen_map; room ids are unique across games).
 *
 * players[]: i = the person's own number (heartbeat), seat = chair 0..n-1 (four: team = seat & 1), left, auto (missed a turn,
 * the bot plays until they touch the game again). The first in the list is the host.
 * No cron and no timers: whoever asks for the state also moves the table on («tick»): bots answer in the same request,
 * someone away for KMPR_HOKM4_AWAY seconds is played by the bot; someone silent for KMPR_HOKM4_TURN seconds loses that turn to the
 * bot, has KMPR_HOKM_SLOW seconds for the next one and is played by it (`auto`) when that passes too, until they come back.
 *
 * REST (same shape as the generic rooms, client lib/rooms.js): POST games/hokm3|hokm4, /quick, /{CODE}/join|move|leave, GET /{CODE}.
 * Beside the game (kmpr_hokm_aside): { a: lay, w } { a: peek, c } and in fours { a: ask } { a: yes } { a: no } = who keeps the won tricks.
 * Moves: { a: trump|play, c } · lobby { a: seat, c } { a: mix } { a: opts, target } { a: start } · { a: back } · { a: again }.
 * Four, lobby: partners by invitation (`by` in the link), { a: seat, c } on a taken chair asks its person, { a: swap, c: who asked,
 * y: 1|0 } answers (games-chairs.php).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once __DIR__ . '/games-chairs.php';

const KMPR_HOKM4      = 'hokm4'; // engine names of the rooms: a table of four …
const KMPR_HOKM3      = 'hokm3'; // … and of three
const KMPR_HOKM4_AWAY = 30; // seconds without a heartbeat → the bot takes the chair
const KMPR_HOKM4_TURN = 40; // seconds to think
const KMPR_HOKM4_AUTO = 6;  // a full public table starts by itself after this many seconds

/** Chairs of a room. */
function kmpr_hokm4_chairs($r)
{
    return $r['engine'] === KMPR_HOKM3 ? 3 : 4;
}

/** People who are here now (index in players[] kept). */
function kmpr_hokm4_here($r, $seen)
{
    $now = time();
    return array_filter($r['players'], fn($p) => empty($p['left']) && (($seen[$p['i']] ?? 0) > $now - KMPR_HOKM4_AWAY || (int) $p['j'] > $now - KMPR_HOKM4_AWAY));
}

function kmpr_hokm4_me($r, $token)
{
    $hash = hash('sha256', (string) $token);
    foreach ($r['players'] as $k => $p) {
        if (hash_equals($p['th'], $hash)) {
            return $k;
        }
    }
    return null;
}

function kmpr_hokm4_lobby($opts, $prev = null)
{
    return array('ph' => 'lobby', 'opts' => $opts, 'over' => false, 'm' => (int) ($prev['m'] ?? 0), 'go' => 0);
}

function kmpr_hokm4_start($r)
{
    $s          = kmpr_hokm_match(kmpr_hokm4_chairs($r), (int) $r['state']['opts']['target'], $r['state']);
    $s['opts']  = $r['state']['opts'];
    $r['state'] = $s;
    foreach ($r['players'] as $k => $p) {
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
    }
    return $r;
}

/** fn(seat): does a robot play there now (nobody sits there, or they left, are away or silent)? */
function kmpr_hokm4_robot($r, $here)
{
    $on = array();
    foreach ($here as $k => $p) {
        if (empty($r['players'][$k]['auto'])) {
            $on[] = (int) $p['seat'];
        }
    }
    return fn($seat) => !in_array($seat, $on, true);
}

function kmpr_hokm4_key($s)
{
    return $s['ph'] . '.' . ($s['m'] ?? 0) . '.' . ($s['round'] ?? 0) . '.' . count($s['plays'] ?? array());
}

/** Everything that is due: empty chairs in the lobby, bots, lost turns. Returns the new room or false. $key = state before the request. */
function kmpr_hokm4_tick($r, $seen, $key)
{
    $now  = time();
    $here = kmpr_hokm4_here($r, $seen);
    $ch   = false;
    if ($r['state']['ph'] === 'lobby') {
        if ($here && count($here) < count($r['players'])) {
            $r['players'] = array_values($here);
            $ch           = true;
        }
        $due = kmpr_chairs_due($r);
        if ($due) {
            $r  = $due;
            $ch = true;
        }
        $full = $r['is_public'] && count($r['players']) === kmpr_hokm4_chairs($r);
        if ($full !== (bool) $r['state']['go']) {
            $r['state']['go'] = $full ? $now + KMPR_HOKM4_AUTO : 0;
            $ch               = true;
        }
        if (!$full || $now < $r['state']['go']) {
            return $ch ? $r : false;
        }
        $r    = kmpr_hokm4_start($r);
        $here = kmpr_hokm4_here($r, $seen);
        $ch   = true;
    }
    if (!empty($r['state']['over']) || !$here) {
        return $ch ? $r : false;
    }
    $s   = $r['state'];
    $end = $s['n'] === 3 && $s['ph'] === 'play' ? kmpr_hokm_result(3, $s['won'], $s['hakem']) : null;
    if ($end) { // a round from before «7 tricks win»: it is decided already
        $r['state'] = kmpr_hokm_round_end($s, $end);
        $ch         = true;
        $key        = '';
    }
    $asked = kmpr_hokm_asks($r['state'], kmpr_hokm4_robot($r, $here));
    if ($asked) {
        $r['state'] = $asked;
        $ch         = true;
    }
    $round = $r['state']['round'];
    $steps = 0;
    while (empty($r['state']['over']) && $steps < 250) {
        $s    = $r['state'];
        $who  = null;
        foreach ($here as $k => $p) {
            if ((int) $p['seat'] === $s['turn'] && empty($r['players'][$k]['auto'])) {
                $who = $k;
            }
        }
        if ($who !== null) {
            if (kmpr_hokm4_key($s) !== $key) { // a new decision: the clock starts after the others' cards were shown
                $r['state']['dt'] = empty($r['players'][$who]['miss']) ? KMPR_HOKM4_TURN : KMPR_HOKM_SLOW;
                $r['state']['dl'] = $now + $r['state']['dt'] + $steps + ($s['round'] !== $round || !$s['plays'] ? 12 : 0);
                $ch               = true;
                break;
            }
            if ($now < (int) ($s['dl'] ?? 0)) {
                break;
            }
            $r['players'][$who]['miss'] = (int) ($r['players'][$who]['miss'] ?? 0) + 1;
            $r['players'][$who]['auto'] = $r['players'][$who]['miss'] > 1;
        }
        $r['state'] = kmpr_hokm_bot_step($s);
        $steps++;
        $ch  = true;
        $key = '';
    }
    return $ch ? $r : false;
}

function kmpr_hokm4_status($r)
{
    $in = array_filter($r['players'], fn($p) => empty($p['left']));
    if (!$in) {
        return 'closed';
    }
    if ($r['state']['ph'] === 'lobby') {
        return count($in) < kmpr_hokm4_chairs($r) ? 'waiting' : 'playing';
    }
    return !empty($r['state']['over']) ? 'finished' : 'playing';
}

/** Optimistic read-modify-write; $fn($room) → room | false (nothing asked) | WP_Error. The tick always runs after it. */
function kmpr_hokm4_mutate($room, $seen, callable $fn)
{
    global $wpdb;
    $t = kmpr_games_rooms_table();
    for ($i = 0; $i < 6; $i++) {
        if ($i) {
            usleep(15000 * $i + random_int(0, 10000));
            $room = kmpr_room_get($room['code']);
            if (!$room) {
                break;
            }
        }
        $new = $fn($room);
        if (is_wp_error($new)) {
            return $new;
        }
        $tick = kmpr_hokm4_tick($new ?: $room, $seen, kmpr_hokm4_key($room['state']));
        $new  = $tick ?: $new;
        if (!$new) {
            return $room;
        }
        $new['status'] = kmpr_hokm4_status($new);
        $done          = $wpdb->query($wpdb->prepare(
            "UPDATE {$t} SET state = %s, players = %s, status = %s, version = version + 1, updated_at = %s WHERE id = %d AND version = %d", // phpcs:ignore
            wp_json_encode($new['state']),
            wp_json_encode($new['players']),
            $new['status'],
            current_time('mysql', true),
            $room['id'],
            $room['version']
        ));
        if ($done) {
            $new['version'] = $room['version'] + 1;
            if (!empty($new['state']['over']) && empty($room['state']['over'])) {
                kmpr_hokm4_finished($new);
            }
            return $new;
        }
    }
    return new WP_Error($room ? 'busy' : 'no_room', $room ? 'میز شلوغ است؛ دوباره بزن.' : 'میز پیدا نشد یا بسته شده است.');
}

/** XP and play counters, once per match. */
function kmpr_hokm4_finished($r)
{
    foreach ($r['players'] as $p) {
        $win = empty($p['left']) && kmpr_hokm_side(kmpr_hokm4_chairs($r), (int) $p['seat']) === $r['state']['winner'];
        kmpr_game_profile_add($p['pid'], !empty($p['left']) ? 0 : ($win ? 60 : 15), $win ? 'win' : 'loss');
        kmpr_game_count_play((int) $r['game_id'], $p['pid'], '');
    }
    do_action('kmpr_game_room_finished', $r);
}

/** Answer for one person ($k = index in players[]). */
function kmpr_hokm4_view($r, $k, $seen)
{
    $here = kmpr_hokm4_here($r, $seen);
    $s    = $r['state'];
    $seat = (int) $r['players'][$k]['seat'];
    $pl   = array();
    $lobby = $s['ph'] === 'lobby';
    $four  = kmpr_hokm4_chairs($r) === 4;
    foreach ($r['players'] as $x => $p) {
        $pl[] = array(
            'seat'   => (int) $p['seat'],
            'nick'   => $p['nick'],
            'avatar' => kmpr_game_avatar_clean($p['avatar']),
            'player' => substr(hash('sha256', $p['pid']), 0, 10),
            'online' => isset($here[$x]),
            'left'   => !empty($p['left']),
            'auto'   => !empty($p['auto']),
            'mate'   => $lobby && $four && kmpr_chairs_mate($r, $x) !== null,
        );
    }
    $st = $lobby ? array('ph' => 'lobby', 'm' => $s['m'], 'target' => $s['opts']['target'], 'go' => $s['go'], 'over' => false) : kmpr_hokm_view($s, $seat);
    if ($lobby && $four) {
        $st['chairs'] = kmpr_chairs_view($r, $k);
    }
    return array(
        'ok'      => true,
        'changed' => true,
        'code'    => $r['code'],
        'v'       => (int) $r['version'],
        'engine'  => $r['engine'],
        'game'    => (int) $r['game_id'],
        'public'  => (bool) $r['is_public'],
        'status'  => $r['status'],
        'seat'    => $seat,
        'host'    => $k === 0,
        'players' => $pl,
        'state'   => $st,
        // the link says who invites: a guest sits opposite
        'share'   => add_query_arg(array('room' => $r['code']) + ($four ? array('by' => $r['players'][$k]['i']) : array()), get_permalink((int) $r['game_id'])),
        'now'     => round(microtime(true), 3),
    );
}

function kmpr_hokm4_create($engine, $game_id, $public, $me, $target)
{
    global $wpdb;
    $token = wp_generate_password(32, false);
    $code  = kmpr_room_new_code();
    $now   = current_time('mysql', true);
    $wpdb->insert(kmpr_games_rooms_table(), array(
        'code'       => $code,
        'game_id'    => $game_id,
        'engine'     => $engine,
        'is_public'  => $public ? 1 : 0,
        'status'     => 'waiting',
        'state'      => wp_json_encode(kmpr_hokm4_lobby(array('target' => $target))),
        'players'    => wp_json_encode(array(kmpr_hokm4_person($me, 0, 0, $token))),
        'version'    => 1,
        'seen0'      => time(),
        'created_at' => $now,
        'updated_at' => $now,
    ));
    $seen = array();
    $room = kmpr_room_get($code);
    kmpr_nq_touch($room, 0, $seen);
    return array_merge(kmpr_hokm4_view($room, 0, $seen), array('token' => $token));
}

function kmpr_hokm4_person($me, $i, $seat, $token)
{
    return array('i' => $i, 'seat' => $seat, 'pid' => $me['pid'], 'nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time());
}

function kmpr_hokm4_join($room, $me, $req = null)
{
    $token = wp_generate_password(32, false);
    $seen  = kmpr_nq_seen_map($room['id']);
    $new   = kmpr_hokm4_mutate($room, $seen, function ($r) use ($me, $token, $req) {
        foreach ($r['players'] as $k => $p) {
            if ($p['pid'] === $me['pid']) { // back again (reload, second device): same chair
                $r['players'][$k] = array_merge($p, array('nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time(), 'left' => false, 'auto' => false, 'miss' => 0));
                return $r;
            }
        }
        // While a match runs, a chair that only ever had a bot is still free for a late friend.
        $full = new WP_Error('full', 'این میز پر است یا بازی‌اش تمام شده.');
        $free = array_values(array_diff(range(0, kmpr_hokm4_chairs($r) - 1), array_column($r['players'], 'seat')));
        if (!$free || !empty($r['state']['over']) || in_array($r['status'], array('closed', 'expired'), true)) {
            return $full;
        }
        $new = kmpr_hokm4_person($me, $r['players'] ? max(array_column($r['players'], 'i')) + 1 : 0, $free[0], $token);
        if (kmpr_hokm4_chairs($r) === 4) {
            return kmpr_chairs_join($r, $new, $req ? kmpr_chairs_by($r, $req) : null, $r['state']['ph'] === 'lobby') ?: $full;
        }
        $r['players'][] = $new;
        return $r;
    });
    if (is_wp_error($new)) {
        return $new;
    }
    $k = kmpr_hokm4_me($new, $token);
    kmpr_nq_touch($new, $new['players'][$k]['i'], $seen);
    return array_merge(kmpr_hokm4_view($new, $k, $seen), array('token' => $token));
}

/** One action of one person. */
function kmpr_hokm4_act($r, $k, $move, $seen)
{
    $a    = is_string($move['a'] ?? null) ? $move['a'] : '';
    $c    = is_numeric($move['c'] ?? null) ? (int) $move['c'] : -1;
    $s    = $r['state'];
    $seat = (int) $r['players'][$k]['seat'];
    if ($a === 'leave') {
        if ($s['ph'] === 'lobby' && count($r['players']) > 1) {
            array_splice($r['players'], $k, 1);
        } else {
            $r['players'][$k]['left'] = true;
        }
        return $r;
    }
    if ($a === 'again') {
        if (empty($s['over'])) {
            return false; // somebody else was faster
        }
        $r['players'] = array_values(array_intersect_key($r['players'], kmpr_hokm4_here($r, $seen)));
        $r['state']   = kmpr_hokm4_lobby($s['opts'], $s); // chairs and pairs stay
        return $r;
    }
    if ($s['ph'] === 'lobby') {
        $four = kmpr_hokm4_chairs($r) === 4;
        if ($a === 'seat' && $four) {
            return kmpr_chairs_seat($r, $k, $c);
        }
        if ($a === 'swap' && $four) {
            return kmpr_chairs_answer($r, $k, $c, !empty($move['y']));
        }
        if ($a === 'seat') {
            if ($c < 0 || $c >= kmpr_hokm4_chairs($r) || in_array($c, array_column($r['players'], 'seat'), true)) {
                return new WP_Error('seat', 'این جا پر است.');
            }
            $r['players'][$k]['seat'] = $c;
            return $r;
        }
        if (!in_array($a, array('mix', 'opts', 'start'), true)) {
            return new WP_Error('move', 'بازی هنوز شروع نشده است.');
        }
        if ($k !== 0) {
            return new WP_Error('host', 'فقط سازنده میز می‌تواند این کار را بکند.');
        }
        if ($a === 'mix') {
            return $four ? kmpr_chairs_mix($r, $k) : new WP_Error('move', 'سر میز سه‌نفره کسی یار ندارد.');
        }
        if ($a === 'opts') {
            $t = is_numeric($move['target'] ?? null) ? (int) $move['target'] : 0;
            if (!in_array($t, KMPR_HOKM_TARGETS, true)) {
                return new WP_Error('move', 'این انتخاب را نمی‌شناسم.');
            }
            $r['state']['opts']['target'] = $t;
            return $r;
        }
        if (count($r['players']) < 2) {
            return new WP_Error('few', 'دست‌کم دو نفر لازم است.');
        }
        return kmpr_hokm4_start($r);
    }
    if ($a === 'back') {
        if (empty($r['players'][$k]['auto'])) {
            return false;
        }
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
        return $r;
    }
    if (in_array($a, array('start', 'mix', 'opts', 'seat', 'swap'), true)) {
        return new WP_Error('move', 'بازی شروع شده است.');
    }
    $x = kmpr_hokm_aside($s, $seat, $move, kmpr_hokm4_robot($r, kmpr_hokm4_here($r, $seen)));
    if ($x !== null) {
        if (!$x || is_wp_error($x)) {
            return $x;
        }
        $r['state'] = $x;
        return $r;
    }
    $s = kmpr_hokm_move($s, $seat, $move);
    $s = is_wp_error($s) ? $s : kmpr_hokm_lay($s, $seat, $move['w'] ?? null);
    if (is_wp_error($s)) {
        return $s;
    }
    $r['state']               = $s;
    $r['players'][$k]['auto'] = false;
    $r['players'][$k]['miss'] = 0;
    return $r;
}

add_action('rest_api_init', function () {
    kmpr_hokm4_routes(KMPR_HOKM3);
    kmpr_hokm4_routes(KMPR_HOKM4);
});

function kmpr_hokm4_routes($kind)
{
    $ns    = 'kmpr/v1';
    $route = function ($path, $method, $fn) use ($ns, $kind) {
        register_rest_route($ns, '/games/' . $kind . $path, array(
            'methods'             => $method,
            'permission_callback' => '__return_true',
            'callback'            => function (WP_REST_Request $req) use ($fn) {
                $res = $fn($req);
                $res = is_wp_error($res) ? kmpr_room_err($res) : rest_ensure_response($res);
                $res->header('Cache-Control', 'no-store');
                return $res;
            },
        ));
    };
    $find = function ($req) use ($kind) {
        $room = kmpr_room_get($req['code']);
        return $room && $room['engine'] === $kind && !in_array($room['status'], array('closed', 'expired'), true) ? $room : new WP_Error('no_room', 'میز پیدا نشد یا بسته شده است.');
    };

    foreach (array('' => false, '/quick' => true) as $path => $quick) {
        $route($path, 'POST', function ($req) use ($quick, $kind) {
            $game_id = (int) $req->get_param('game');
            if (kmpr_game_engine_for($game_id) !== 'hokm') {
                return new WP_Error('engine', 'این بازی چنین میزی ندارد.');
            }
            if (kmpr_game_is_off($game_id)) {
                return new WP_Error('off', 'این بازی فعلاً برای کار فنی بسته است.');
            }
            $me = kmpr_room_player_input($req);
            if (is_wp_error($me)) {
                return $me;
            }
            if (!kmpr_room_rate($quick ? 'quick' : 'room', $quick ? 40 : 20, 10 * MINUTE_IN_SECONDS)) {
                return new WP_Error('rate', 'کمی آهسته‌تر!');
            }
            if ($quick) {
                global $wpdb;
                $t = kmpr_games_rooms_table();
                foreach ((array) $wpdb->get_col($wpdb->prepare("SELECT code FROM {$t} WHERE status = 'waiting' AND is_public = 1 AND engine = %s AND game_id = %d AND seen0 > %d ORDER BY id ASC LIMIT 5", $kind, $game_id, time() - 20)) as $code) { // phpcs:ignore
                    $room = kmpr_room_get($code);
                    $res  = $room ? kmpr_hokm4_join($room, $me) : null;
                    if ($res && !is_wp_error($res)) {
                        return $res;
                    }
                }
            }
            $o = (array) $req->get_param('options');
            $t = (int) ($o['best_of'] ?? 3);
            return kmpr_hokm4_create($kind, $game_id, $quick || $req->get_param('public'), $me, in_array($t, KMPR_HOKM_TARGETS, true) ? $t : 3);
        });
    }

    $route('/(?P<code>[A-Za-z0-9]{6})/join', 'POST', function ($req) use ($find) {
        $me = kmpr_room_player_input($req);
        if (is_wp_error($me)) {
            return $me;
        }
        if (!kmpr_room_rate('join', 60, 10 * MINUTE_IN_SECONDS)) {
            return new WP_Error('rate', 'کمی آهسته‌تر!');
        }
        $room = $find($req);
        return is_wp_error($room) ? $room : kmpr_hokm4_join($room, $me, $req);
    });

    $turn = function ($req, $move) use ($find) {
        $room = $find($req);
        if (is_wp_error($room)) {
            return $room;
        }
        $token = (string) ($req->get_header('x-room-token') ?: $req->get_param('token'));
        $k     = kmpr_hokm4_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        $seen = kmpr_nq_seen_map($room['id']);
        kmpr_nq_touch($room, $room['players'][$k]['i'], $seen);
        $new = kmpr_hokm4_mutate($room, $seen, function ($r) use ($move, $token, $seen) {
            $k = kmpr_hokm4_me($r, $token); // the list may have changed meanwhile
            if ($k === null) {
                return new WP_Error('auth', 'تو سر این میز نیستی.');
            }
            return $move ? kmpr_hokm4_act($r, $k, $move, $seen) : false;
        });
        if (is_wp_error($new)) {
            return $new;
        }
        $k = kmpr_hokm4_me($new, $token);
        if ($k === null) {
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => array());
        }
        if (!$move && (int) $req->get_param('v') === (int) $new['version']) {
            $on = array_fill(0, kmpr_hokm4_chairs($new), false);
            foreach (kmpr_hokm4_here($new, $seen) as $p) {
                $on[$p['seat']] = true;
            }
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => $on);
        }
        return kmpr_hokm4_view($new, $k, $seen);
    };
    $route('/(?P<code>[A-Za-z0-9]{6})', 'GET', fn($req) => $turn($req, null));
    $route('/(?P<code>[A-Za-z0-9]{6})/leave', 'POST', fn($req) => $turn($req, array('a' => 'leave')));
    $route('/(?P<code>[A-Za-z0-9]{6})/move', 'POST', fn($req) => $turn($req, (array) $req->get_param('move') ?: array('a' => '')));
}
