<?php
/**
 * «ایرهاکی دو به دو»: a table for four, two to four people and robots on the empty chairs. Match, score and wire: games-air-hockey.php.
 *
 * Built like the table of «حکم چهارنفره» (games-hokm-table.php): rooms of engine `air-hockey4` in the shared table, own routes, partners
 * before the start by games-chairs.php (team = seat & 1), heartbeats per person in the small table of «نقاش‌باشی».
 * players[]: i = the person's own number (heartbeat), seat 0..3, left, auto (the page is hidden: a robot holds the mallet until they are back).
 * state.run = seat → whose browser holds that mallet: everybody their own, a robot is held by its partner's browser (or by the first
 * person here). Whenever that changes (somebody left, came back, came late) the puck starts anew with the same score.
 *
 * REST: POST games/air-hockey4, /quick, /{CODE}/join|move|leave, GET /{CODE}.
 * Moves: lobby { a: seat, c } { a: swap, c, y } { a: mix } { a: opts, target } { a: start } · match { a: goal | stuck | nap | back } · { a: again }.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once __DIR__ . '/games-chairs.php';

const KMPR_AH4      = 'air-hockey4';
const KMPR_AH4_AWAY = 12; // seconds without a heartbeat → a robot takes the mallet
const KMPR_AH4_GONE = 30; // … in the lobby: the chair is free again
const KMPR_AH4_AUTO = 6;  // a full public table starts by itself after this many seconds

function kmpr_ah4_here($r, $seen)
{
    $from = time() - ($r['state']['ph'] === 'lobby' ? KMPR_AH4_GONE : KMPR_AH4_AWAY);
    return array_filter($r['players'], fn($p) => empty($p['left']) && (($seen[$p['i']] ?? 0) > $from || (int) $p['j'] > $from));
}

function kmpr_ah4_me($r, $token)
{
    $hash = hash('sha256', (string) $token);
    foreach ($r['players'] as $k => $p) {
        if (hash_equals($p['th'], $hash)) {
            return $k;
        }
    }
    return null;
}

/** Whose browser holds which mallet; null when nobody is here. */
function kmpr_ah4_run($r, $seen)
{
    $on = array();
    foreach (kmpr_ah4_here($r, $seen) as $p) {
        if (empty($p['auto'])) {
            $on[] = (int) $p['seat'];
        }
    }
    sort($on);
    return $on ? array_map(fn($s) => in_array($s, $on, true) ? $s : (in_array($s ^ 2, $on, true) ? $s ^ 2 : $on[0]), array(0, 1, 2, 3)) : null;
}

function kmpr_ah4_lobby($opts, $prev = null)
{
    return array('ph' => 'lobby', 'opts' => $opts, 'over' => false, 'm' => (int) ($prev['m'] ?? 0), 'e' => (int) ($prev['e'] ?? 0), 'go' => 0);
}

function kmpr_ah4_start($r, $seen)
{
    $o = $r['state'];
    foreach ($r['players'] as $k => $p) {
        $r['players'][$k]['auto'] = false;
    }
    $r['state'] = kmpr_ah_new($o['opts']['target'], kmpr_ah4_run($r, $seen) ?: array(0, 1, 2, 3), $o['m'] + 1, $o['e'] + 1) + array('ph' => 'play', 'opts' => $o['opts']);
    return $r;
}

/** What is due: chairs that are free again, a full table, a mallet whose person has gone. The new room or false. */
function kmpr_ah4_tick($r, $seen)
{
    $ch = false;
    if ($r['state']['ph'] === 'lobby') {
        $here = kmpr_ah4_here($r, $seen);
        if ($here && count($here) < count($r['players'])) {
            $r['players'] = array_values($here);
            $ch           = true;
        }
        $due = kmpr_chairs_due($r);
        if ($due) {
            $r  = $due;
            $ch = true;
        }
        $full = $r['is_public'] && count($r['players']) === 4;
        if ($full !== (bool) $r['state']['go']) {
            $r['state']['go'] = $full ? time() + KMPR_AH4_AUTO : 0;
            $ch               = true;
        }
        if ($full && time() >= $r['state']['go']) {
            return kmpr_ah4_start($r, $seen);
        }
        return $ch ? $r : false;
    }
    if (!empty($r['state']['over'])) {
        return false;
    }
    $run = kmpr_ah4_run($r, $seen);
    if ($run && $run !== array_map('intval', $r['state']['run'])) {
        $r['state']        = kmpr_ah_round($r['state']);
        $r['state']['run'] = $run;
        return $r;
    }
    return false;
}

function kmpr_ah4_status($r)
{
    $in = array_filter($r['players'], fn($p) => empty($p['left']));
    if (!$in) {
        return 'closed';
    }
    if ($r['state']['ph'] === 'lobby') {
        return count($in) < 4 ? 'waiting' : 'playing';
    }
    return !empty($r['state']['over']) ? 'finished' : 'playing';
}

/** Optimistic read-modify-write; $fn($room) → room | false (nothing asked) | WP_Error. The tick always runs after it. */
function kmpr_ah4_mutate($room, $seen, callable $fn)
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
        $new = kmpr_ah4_tick($new ?: $room, $seen) ?: $new;
        if (!$new) {
            return $room;
        }
        $new['status'] = kmpr_ah4_status($new);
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
                kmpr_ah4_finished($new);
            }
            return $new;
        }
    }
    return new WP_Error($room ? 'busy' : 'no_room', $room ? 'میز شلوغ است؛ دوباره بزن.' : 'میز پیدا نشد یا بسته شده است.');
}

/** XP and play counters, once per match. */
function kmpr_ah4_finished($r)
{
    foreach ($r['players'] as $p) {
        $win = empty($p['left']) && ((int) $p['seat'] & 1) === $r['state']['winner'];
        kmpr_game_profile_add($p['pid'], !empty($p['left']) ? 0 : ($win ? 60 : 15), $win ? 'win' : 'loss');
        kmpr_game_count_play((int) $r['game_id'], $p['pid'], '');
    }
    do_action('kmpr_game_room_finished', $r);
}

/** Answer for one person ($k = index in players[]). */
function kmpr_ah4_view($r, $k, $seen)
{
    $here  = kmpr_ah4_here($r, $seen);
    $s     = $r['state'];
    $lobby = $s['ph'] === 'lobby';
    $pl    = array();
    foreach ($r['players'] as $x => $p) {
        $pl[] = array(
            'seat'   => (int) $p['seat'],
            'nick'   => $p['nick'],
            'avatar' => kmpr_game_avatar_clean($p['avatar']),
            'player' => substr(hash('sha256', $p['pid']), 0, 10),
            'online' => isset($here[$x]),
            'left'   => !empty($p['left']),
            'auto'   => !empty($p['auto']),
            'mate'   => $lobby && kmpr_chairs_mate($r, $x) !== null,
        );
    }
    if ($lobby) {
        $st = array('ph' => 'lobby', 'm' => $s['m'], 'target' => $s['opts']['target'], 'go' => $s['go'], 'over' => false, 'chairs' => kmpr_chairs_view($r, $k));
    } else {
        $st = array_intersect_key($s, array_flip(array('ph', 'm', 'e', 'to', 'score', 'goals', 'run', 'sv', 'at', 'winner', 'over'))) + array('now' => kmpr_st_now());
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
        'seat'    => (int) $r['players'][$k]['seat'],
        'host'    => $k === 0,
        'players' => $pl,
        'state'   => $st,
        'share'   => add_query_arg(array('room' => $r['code'], 'by' => $r['players'][$k]['i']), get_permalink((int) $r['game_id'])),
        'now'     => round(microtime(true), 3),
    );
}

function kmpr_ah4_person($me, $i, $seat, $token)
{
    return array('i' => $i, 'seat' => $seat, 'pid' => $me['pid'], 'nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time());
}

function kmpr_ah4_create($game_id, $public, $me, $target)
{
    global $wpdb;
    $token = wp_generate_password(32, false);
    $code  = kmpr_room_new_code();
    $now   = current_time('mysql', true);
    $wpdb->insert(kmpr_games_rooms_table(), array(
        'code'       => $code,
        'game_id'    => $game_id,
        'engine'     => KMPR_AH4,
        'is_public'  => $public ? 1 : 0,
        'status'     => 'waiting',
        'state'      => wp_json_encode(kmpr_ah4_lobby(array('target' => $target))),
        'players'    => wp_json_encode(array(kmpr_ah4_person($me, 0, 0, $token))),
        'version'    => 1,
        'seen0'      => time(),
        'created_at' => $now,
        'updated_at' => $now,
    ));
    $seen = array();
    $room = kmpr_room_get($code);
    kmpr_nq_touch($room, 0, $seen);
    return array_merge(kmpr_ah4_view($room, 0, $seen), array('token' => $token));
}

function kmpr_ah4_join($room, $me, $req = null)
{
    $token = wp_generate_password(32, false);
    $seen  = kmpr_nq_seen_map($room['id']);
    $new   = kmpr_ah4_mutate($room, $seen, function ($r) use ($me, $token, $req) {
        foreach ($r['players'] as $k => $p) {
            if ($p['pid'] === $me['pid']) { // back again (reload, second device): same chair
                $r['players'][$k] = array_merge($p, array('nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time(), 'left' => false, 'auto' => false));
                return $r;
            }
        }
        $full = new WP_Error('full', 'این میز پر است یا بازی‌اش تمام شده.');
        if (count($r['players']) >= 4 || !empty($r['state']['over']) || in_array($r['status'], array('closed', 'expired'), true)) {
            return $full;
        }
        // while a match runs, a mallet that only ever had a robot is still free for a late friend
        $new = kmpr_ah4_person($me, $r['players'] ? max(array_column($r['players'], 'i')) + 1 : 0, 0, $token);
        return kmpr_chairs_join($r, $new, $req ? kmpr_chairs_by($r, $req) : null, $r['state']['ph'] === 'lobby') ?: $full;
    });
    if (is_wp_error($new)) {
        return $new;
    }
    $k = kmpr_ah4_me($new, $token);
    kmpr_nq_touch($new, $new['players'][$k]['i'], $seen);
    return array_merge(kmpr_ah4_view($new, $k, $seen), array('token' => $token));
}

/** One action of one person. */
function kmpr_ah4_act($r, $k, $move, $seen)
{
    $a = is_string($move['a'] ?? null) ? $move['a'] : '';
    $c = is_numeric($move['c'] ?? null) ? (int) $move['c'] : -1;
    $s = $r['state'];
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
        $r['players'] = array_values(array_intersect_key($r['players'], kmpr_ah4_here($r, $seen)));
        $r['state']   = kmpr_ah4_lobby($s['opts'], $s); // chairs and pairs stay
        return $r;
    }
    if ($s['ph'] === 'lobby') {
        if ($a === 'seat') {
            return kmpr_chairs_seat($r, $k, $c);
        }
        if ($a === 'swap') {
            return kmpr_chairs_answer($r, $k, $c, !empty($move['y']));
        }
        if (in_array($a, array('goal', 'stuck', 'nap', 'back'), true)) {
            return false; // late news of the match before
        }
        if (!in_array($a, array('mix', 'opts', 'start'), true)) {
            return new WP_Error('move', 'بازی هنوز شروع نشده است.');
        }
        if ($k !== 0) {
            return new WP_Error('host', 'فقط سازنده میز می‌تواند این کار را بکند.');
        }
        if ($a === 'mix') {
            return kmpr_chairs_mix($r, $k);
        }
        if ($a === 'opts') {
            $t = kmpr_ah_goals($move['target'] ?? 0, 0);
            if (!$t) {
                return new WP_Error('move', 'این انتخاب را نمی‌شناسم.');
            }
            $r['state']['opts']['target'] = $t;
            return $r;
        }
        if (count($r['players']) < 2) {
            return new WP_Error('few', 'دست‌کم دو نفر لازم است.');
        }
        return kmpr_ah4_start($r, $seen);
    }
    if ($a === 'nap' || $a === 'back') {
        if (!empty($s['over']) || !empty($r['players'][$k]['auto']) === ($a === 'nap')) {
            return false;
        }
        $r['players'][$k]['auto'] = $a === 'nap';
        return $r;
    }
    if (in_array($a, array('start', 'mix', 'opts', 'seat', 'swap'), true)) {
        return new WP_Error('move', 'بازی شروع شده است.');
    }
    $n = kmpr_ah_act($s, (int) $r['players'][$k]['seat'], $move, count(kmpr_ah4_here($r, $seen)));
    if (is_wp_error($n) || $n === $s) {
        return is_wp_error($n) ? $n : false;
    }
    $r['state'] = $n;
    return $r;
}

/** For the wire: heartbeat, what is due, and the chair of the one who asks. [room, seat] or an error. */
function kmpr_ah4_look($room, $token)
{
    $k = kmpr_ah4_me($room, $token);
    if ($k === null) {
        return new WP_Error('auth', 'تو سر این میز نیستی.');
    }
    $seen = kmpr_nq_seen_map($room['id']);
    kmpr_nq_touch($room, $room['players'][$k]['i'], $seen);
    if (kmpr_ah4_tick($room, $seen)) {
        $new  = kmpr_ah4_mutate($room, $seen, fn() => false);
        $room = is_wp_error($new) ? $room : $new;
        $k    = kmpr_ah4_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
    }
    return array($room, (int) $room['players'][$k]['seat']);
}

add_action('rest_api_init', function () {
    $route = function ($path, $method, $fn) {
        register_rest_route('kmpr/v1', '/games/' . KMPR_AH4 . $path, array(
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
    $find = function ($req) {
        $room = kmpr_room_get($req['code']);
        return $room && $room['engine'] === KMPR_AH4 && !in_array($room['status'], array('closed', 'expired'), true) ? $room : new WP_Error('no_room', 'میز پیدا نشد یا بسته شده است.');
    };

    foreach (array('' => false, '/quick' => true) as $path => $quick) {
        $route($path, 'POST', function ($req) use ($quick) {
            $game_id = (int) $req->get_param('game');
            if (kmpr_game_engine_for($game_id) !== KMPR_AH) {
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
                foreach ((array) $wpdb->get_col($wpdb->prepare("SELECT code FROM {$t} WHERE status = 'waiting' AND is_public = 1 AND engine = %s AND game_id = %d AND seen0 > %d ORDER BY id ASC LIMIT 5", KMPR_AH4, $game_id, time() - 20)) as $code) { // phpcs:ignore
                    $room = kmpr_room_get($code);
                    $res  = $room ? kmpr_ah4_join($room, $me) : null;
                    if ($res && !is_wp_error($res)) {
                        return $res;
                    }
                }
            }
            $o = (array) $req->get_param('options');
            return kmpr_ah4_create($game_id, $quick || $req->get_param('public'), $me, kmpr_ah_goals($o['target'] ?? 0, 5));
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
        return is_wp_error($room) ? $room : kmpr_ah4_join($room, $me, $req);
    });

    $turn = function ($req, $move) use ($find) {
        $room = $find($req);
        if (is_wp_error($room)) {
            return $room;
        }
        $token = (string) ($req->get_header('x-room-token') ?: $req->get_param('token'));
        $k     = kmpr_ah4_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        $seen = kmpr_nq_seen_map($room['id']);
        kmpr_nq_touch($room, $room['players'][$k]['i'], $seen);
        $new = kmpr_ah4_mutate($room, $seen, function ($r) use ($move, $token, $seen) {
            $k = kmpr_ah4_me($r, $token); // the list may have changed meanwhile
            if ($k === null) {
                return new WP_Error('auth', 'تو سر این میز نیستی.');
            }
            return $move ? kmpr_ah4_act($r, $k, $move, $seen) : false;
        });
        if (is_wp_error($new)) {
            return $new;
        }
        $k = kmpr_ah4_me($new, $token);
        if ($k === null) {
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => array());
        }
        if (!$move && (int) $req->get_param('v') === (int) $new['version']) {
            $on = array_fill(0, 4, false);
            foreach (kmpr_ah4_here($new, $seen) as $p) {
                $on[$p['seat']] = true;
            }
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => $on);
        }
        return kmpr_ah4_view($new, $k, $seen);
    };
    $route('/(?P<code>[A-Za-z0-9]{6})', 'GET', fn($req) => $turn($req, null));
    $route('/(?P<code>[A-Za-z0-9]{6})/leave', 'POST', fn($req) => $turn($req, array('a' => 'leave')));
    $route('/(?P<code>[A-Za-z0-9]{6})/move', 'POST', fn($req) => $turn($req, (array) $req->get_param('move') ?: array('a' => '')));
});
