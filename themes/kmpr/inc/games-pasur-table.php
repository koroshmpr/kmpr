<?php
/**
 * «پاسور سه‌نفره و چهارنفره» online: one table, people + bots on the empty chairs (rules + bot: games-pasur.php).
 *
 * Works like the table of «حکم» (games-hokm-table.php; its small helpers for people and heartbeats are used here too): rooms in
 * the shared table with engine `pasur3` / `pasur4` (= chairs), listed in the hub lobby, refused by the generic 2-seat routes.
 * players[]: i = the person's own number (heartbeat), seat = chair (four: team = seat & 1), left, miss = turns in a row without
 * an answer, auto = the bot plays until they touch the game again, re = last reaction. The first in the list is the host.
 *
 * No cron and no timers: whoever asks for the state also moves the table on («tick»): bots answer in the same request, somebody
 * away for KMPR_HOKM4_AWAY seconds is played by the bot; somebody silent for KMPR_PS_TIME seconds loses that card to the bot,
 * has KMPR_PS_SLOW seconds for the next one and is played by it (`auto`) when that passes too, until they come back. When only
 * silent people are left, the bots play one card at a time (`gate`), so there is still a game to come back to.
 *
 * REST (client lib/rooms.js, roomsAt): POST games/pasur3|pasur4, /quick, /{CODE}/join|move|leave|react, GET /{CODE}.
 * Room options {len: 1|62, help: 1|0}; with strangers (/quick) always one hand with help.
 * Moves: { a: play, c, t } · lobby { a: seat, c } { a: mix } { a: opts, len | help } { a: start } · { a: back } · { a: again }.
 * Four, lobby: partners by invitation (`by` in the link), { a: seat, c } on a taken chair asks its person, { a: swap, c: who asked,
 * y: 1|0 } answers (games-chairs.php). { a: again } keeps the chairs, so the teams stay.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PS3     = 'pasur3';
const KMPR_PS4     = 'pasur4';
const KMPR_PS_AUTO = 6; // a full public table starts by itself after this many seconds

/** Chairs of a room. */
function kmpr_ps_chairs($r)
{
    return $r['engine'] === KMPR_PS3 ? 3 : 4;
}

function kmpr_ps_lobby($opts)
{
    return array('ph' => 'lobby', 'opts' => kmpr_ps_opts($opts), 'over' => false, 'm' => 0, 'go' => 0);
}

/** Who sits where: the won matches are counted on only while this stays the same. */
function kmpr_ps_seating($r)
{
    $who = array_column($r['players'], 'i', 'seat');
    ksort($who);
    return wp_json_encode($who);
}

function kmpr_ps_start($r)
{
    $l    = $r['state'];
    $np   = kmpr_ps_chairs($r);
    $prev = $l['prev'] ?? null;
    if ($prev && $prev['who'] !== kmpr_ps_seating($r)) {
        unset($prev['series']);
    }
    $s               = kmpr_ps_match($np, $l['opts'], $prev, kmpr_ps_deck());
    $s['ph']         = 'play';
    $s['opts']       = $l['opts'];
    $s['started_at'] = round(microtime(true), 3); // reactions count per match
    $s['dl']         = 0;
    $r['state']      = $s;
    foreach ($r['players'] as $k => $p) {
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
    }
    return $r;
}

/** A decision: the same key = the same person still thinks about the same card. */
function kmpr_ps_key($s)
{
    return $s['ph'] . '.' . $s['m'] . '.' . ($s['n'] ?? 0);
}

/** Everything that is due: empty chairs in the lobby, bots, lost turns. Returns the new room or false. $key = state before the
 * request, $gap = seconds the screens need for the card that was just played. */
function kmpr_ps_table_tick($r, $seen, $key, $gap = 0)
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
        $full = $r['is_public'] && count($r['players']) === kmpr_ps_chairs($r);
        if ($full !== (bool) $r['state']['go']) {
            $r['state']['go'] = $full ? $now + KMPR_PS_AUTO : 0;
            $ch               = true;
        }
        if (!$full || $now < $r['state']['go']) {
            return $ch ? $r : false;
        }
        $r    = kmpr_ps_start($r);
        $here = kmpr_hokm4_here($r, $seen);
        $ch   = true;
    }
    if (!empty($r['state']['over']) || !$here) {
        return $ch ? $r : false;
    }
    if (!$r['state']['n']) {
        $gap += 8; // the first deal of a match
    }
    $seats = array(); // seat → person who plays there now
    foreach ($here as $k => $p) {
        if (empty($r['players'][$k]['auto'])) {
            $seats[(int) $p['seat']] = $k;
        }
    }
    $theirs = array_map('intval', array_column($r['players'], 'seat'));
    while (empty($r['state']['over'])) {
        $s   = $r['state'];
        $who = $seats[$s['turn']] ?? null;
        if ($who !== null) {
            if (kmpr_ps_key($s) !== $key || empty($s['dl'])) { // a new decision: the clock starts when the others' cards were shown
                $r['state']['dt']   = empty($r['players'][$who]['miss']) ? KMPR_PS_TIME : KMPR_PS_SLOW;
                $r['state']['dl']   = $now + $gap + $r['state']['dt'];
                $r['state']['gate'] = 0;
                $ch                 = true;
                break;
            }
            if ($now < (int) $s['dl']) {
                break;
            }
            $r['players'][$who]['miss'] = (int) ($r['players'][$who]['miss'] ?? 0) + 1;
            $r['players'][$who]['auto'] = $r['players'][$who]['miss'] > 1;
            if ($r['players'][$who]['auto']) {
                unset($seats[$s['turn']]);
            }
        } elseif (!$seats && $now < (int) ($s['gate'] ?? 0)) {
            break;
        }
        $n = kmpr_room_pasur_move($s, $s['turn'], kmpr_ps_bot($s, $s['turn']));
        if (is_wp_error($n)) {
            break; // cannot happen: the bot only takes legal sets
        }
        $r['state'] = in_array($s['turn'], $theirs, true) ? kmpr_ps_mark($n) : $n;
        $show       = kmpr_ps_show($s, $n);
        $gap       += $show;
        $ch         = true;
        $key        = '';
        if (!$seats) { // nobody is awake: one card, then a moment to come back
            $r['state']['gate'] = $now + min($show, 12);
            $r['state']['dl']   = 0;
            break;
        }
    }
    return $ch ? $r : false;
}

function kmpr_ps_status($r)
{
    $in = array_filter($r['players'], fn($p) => empty($p['left']));
    if (!$in) {
        return 'closed';
    }
    if ($r['state']['ph'] === 'lobby') {
        return count($in) < kmpr_ps_chairs($r) ? 'waiting' : 'playing';
    }
    return !empty($r['state']['over']) ? 'finished' : 'playing';
}

/** Optimistic read-modify-write; $fn($room) → room | false (nothing asked) | WP_Error. The tick always runs after it. */
function kmpr_ps_mutate($room, $seen, callable $fn)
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
        $was  = $room['state'];
        $gap  = $new && $was['ph'] === 'play' && $new['state']['ph'] === 'play' && $new['state']['n'] !== $was['n'] ? kmpr_ps_show($was, $new['state']) : 0;
        $tick = kmpr_ps_table_tick($new ?: $room, $seen, kmpr_ps_key($was), $gap);
        $new  = $tick ?: $new;
        if (!$new) {
            return $room;
        }
        $new['status'] = kmpr_ps_status($new);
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
                kmpr_ps_finished($new);
            }
            return $new;
        }
    }
    return new WP_Error($room ? 'busy' : 'no_room', $room ? 'میز شلوغ است؛ دوباره بزن.' : 'میز پیدا نشد یا بسته شده است.');
}

/** XP and play counters, once per match. */
function kmpr_ps_finished($r)
{
    foreach ($r['players'] as $p) {
        $win = empty($p['left']) && kmpr_ps_side(kmpr_ps_chairs($r), (int) $p['seat']) === $r['state']['winner'];
        kmpr_game_profile_add($p['pid'], !empty($p['left']) ? 0 : ($win ? 60 : 15), $win ? 'win' : 'loss');
        kmpr_game_count_play((int) $r['game_id'], $p['pid'], '');
    }
    do_action('kmpr_game_room_finished', $r);
}

/** Per chair: null or [key, time, how many in this match], as in the generic rooms. */
function kmpr_ps_reactions($r)
{
    $out = array_fill(0, kmpr_ps_chairs($r), null);
    foreach ($r['players'] as $p) {
        $x = $p['re'] ?? null;
        if ($x && $r['state']['ph'] === 'play' && (float) $x[3] === (float) $r['state']['started_at']) {
            $out[(int) $p['seat']] = array($x[0], (int) $x[1], (int) $x[2]);
        }
    }
    return $out;
}

/** A face for the others: the limits of kmpr_room_react(), and like there no new version of the room. → room | WP_Error */
function kmpr_ps_react($room, $token, $key)
{
    global $wpdb;
    if (!in_array($key, KMPR_RE_KEYS, true)) {
        return new WP_Error('react', 'این ری‌اکشن را نداریم.');
    }
    for ($i = 0; $i < 4 && $room; $i++) {
        $k = kmpr_hokm4_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        if ($room['state']['ph'] !== 'play' || $room['status'] !== 'playing') {
            return new WP_Error('react', 'الان نمی‌شود ری‌اکشن فرستاد.');
        }
        $old = kmpr_ps_reactions($room)[(int) $room['players'][$k]['seat']];
        $n   = $old[2] ?? 0;
        if ($n >= KMPR_RE_MAX) {
            return new WP_Error('rate', 'ری‌اکشن‌های این بازی‌ات تمام شد.');
        }
        if (time() - ($old[1] ?? 0) < KMPR_RE_GAP) {
            return new WP_Error('rate', 'چند لحظه صبر کن.');
        }
        $room['players'][$k]['re'] = array($key, time(), $n + 1, $room['state']['started_at']);
        if ($wpdb->query($wpdb->prepare('UPDATE ' . kmpr_games_rooms_table() . ' SET players = %s WHERE id = %d AND version = %d', wp_json_encode($room['players']), $room['id'], $room['version']))) { // phpcs:ignore
            return $room;
        }
        usleep(20000);
        $room = kmpr_room_get($room['code']);
    }
    return new WP_Error('busy', 'میز شلوغ است؛ دوباره بزن.');
}

/** Answer for one person ($k = index in players[]). */
function kmpr_ps_table_view($r, $k, $seen)
{
    $here  = kmpr_hokm4_here($r, $seen);
    $s     = $r['state'];
    $seat  = (int) $r['players'][$k]['seat'];
    $pl    = array();
    $lobby = $s['ph'] === 'lobby';
    $four  = kmpr_ps_chairs($r) === 4;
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
    if ($lobby) {
        $st = array('ph' => 'lobby', 'np' => kmpr_ps_chairs($r)) + $s['opts'] + array('m' => $s['m'], 'go' => $s['go'], 'over' => false);
        if ($four) {
            $st['chairs'] = kmpr_chairs_view($r, $k);
        }
    } else {
        $st = kmpr_room_pasur_view($s, $seat) + array('ph' => 'play', 'dl' => (int) $s['dl'], 'dt' => $s['dt'] ?? KMPR_PS_TIME);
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
        're'      => kmpr_ps_reactions($r),
    );
}

function kmpr_ps_create($engine, $game_id, $public, $me, $opts)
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
        'state'      => wp_json_encode(kmpr_ps_lobby($opts)),
        'players'    => wp_json_encode(array(kmpr_hokm4_person($me, 0, 0, $token))),
        'version'    => 1,
        'seen0'      => time(),
        'created_at' => $now,
        'updated_at' => $now,
    ));
    $seen = array();
    $room = kmpr_room_get($code);
    kmpr_nq_touch($room, 0, $seen);
    return array_merge(kmpr_ps_table_view($room, 0, $seen), array('token' => $token));
}

function kmpr_ps_join($room, $me, $req = null)
{
    $token = wp_generate_password(32, false);
    $seen  = kmpr_nq_seen_map($room['id']);
    $new   = kmpr_ps_mutate($room, $seen, function ($r) use ($me, $token, $req) {
        foreach ($r['players'] as $k => $p) {
            if ($p['pid'] === $me['pid']) { // back again (reload, second device): same chair
                $r['players'][$k] = array_merge($p, array('nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time(), 'left' => false, 'auto' => false, 'miss' => 0));
                return $r;
            }
        }
        // While a match runs, a chair that only ever had a bot is still free for a late friend.
        $full = new WP_Error('full', 'این میز پر است یا بازی‌اش تمام شده.');
        $free = array_values(array_diff(range(0, kmpr_ps_chairs($r) - 1), array_map('intval', array_column($r['players'], 'seat'))));
        if (!$free || !empty($r['state']['over']) || in_array($r['status'], array('closed', 'expired'), true)) {
            return $full;
        }
        $new = kmpr_hokm4_person($me, $r['players'] ? max(array_column($r['players'], 'i')) + 1 : 0, $free[0], $token);
        if (kmpr_ps_chairs($r) === 4) {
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
    return array_merge(kmpr_ps_table_view($new, $k, $seen), array('token' => $token));
}

/** One action of one person. */
function kmpr_ps_act($r, $k, $move, $seen)
{
    $a    = is_string($move['a'] ?? null) ? $move['a'] : '';
    $c    = is_numeric($move['c'] ?? null) ? (int) $move['c'] : -1;
    $s    = $r['state'];
    $seat = (int) $r['players'][$k]['seat'];
    $four = kmpr_ps_chairs($r) === 4;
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
        $who                = kmpr_ps_seating($r);
        $r['players']       = array_values(array_intersect_key($r['players'], kmpr_hokm4_here($r, $seen)));
        $r['state']         = kmpr_ps_lobby($s['opts']); // chairs and pairs stay
        $r['state']['m']    = $s['m'];
        $r['state']['prev'] = array('first' => $s['first'], 'm' => $s['m'], 'series' => $s['series'], 'who' => $who);
        return $r;
    }
    if ($s['ph'] === 'lobby') {
        if ($a === 'seat' && $four) {
            return kmpr_chairs_seat($r, $k, $c);
        }
        if ($a === 'swap' && $four) {
            return kmpr_chairs_answer($r, $k, $c, !empty($move['y']));
        }
        if ($a === 'seat') {
            if ($c < 0 || $c >= kmpr_ps_chairs($r) || in_array($c, array_map('intval', array_column($r['players'], 'seat')), true)) {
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
            $ok = array('len' => array(1, KMPR_PS_FULL), 'help' => array(0, 1));
            $n  = 0;
            foreach ($ok as $key => $all) {
                if (!isset($move[$key])) {
                    continue;
                }
                if (!is_numeric($move[$key]) || !in_array((int) $move[$key], $all, true)) {
                    return new WP_Error('move', 'این انتخاب را نمی‌شناسم.');
                }
                $r['state']['opts'][$key] = (int) $move[$key];
                $n++;
            }
            return $n ? $r : new WP_Error('move', 'این انتخاب را نمی‌شناسم.');
        }
        if (count($r['players']) < 2) {
            return new WP_Error('few', 'دست‌کم دو نفر لازم است.');
        }
        return kmpr_ps_start($r);
    }
    if ($a === 'back') {
        if (empty($r['players'][$k]['auto'])) {
            return false;
        }
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
        return $r;
    }
    if ($a !== 'play') {
        return new WP_Error('move', in_array($a, array('start', 'mix', 'opts', 'seat', 'swap'), true) ? 'بازی شروع شده است.' : 'این حرکت را نمی‌شناسم.');
    }
    $s = kmpr_room_pasur_move($s, $seat, $move);
    if (is_wp_error($s)) {
        return $s;
    }
    $r['state']               = $s;
    $r['players'][$k]['auto'] = false;
    $r['players'][$k]['miss'] = 0;
    return $r;
}

add_action('rest_api_init', function () {
    kmpr_ps_routes(KMPR_PS3);
    kmpr_ps_routes(KMPR_PS4);
});

function kmpr_ps_routes($kind)
{
    $route = function ($path, $method, $fn) use ($kind) {
        register_rest_route('kmpr/v1', '/games/' . $kind . $path, array(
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
    $token = fn($req) => (string) ($req->get_header('x-room-token') ?: $req->get_param('token'));

    foreach (array('' => false, '/quick' => true) as $path => $quick) {
        $route($path, 'POST', function ($req) use ($quick, $kind) {
            $game_id = (int) $req->get_param('game');
            if (kmpr_game_engine_for($game_id) !== 'pasur') {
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
                    $res  = $room ? kmpr_ps_join($room, $me) : null;
                    if ($res && !is_wp_error($res)) {
                        return $res;
                    }
                }
            }
            return kmpr_ps_create($kind, $game_id, $quick || $req->get_param('public'), $me, $quick ? array() : (array) $req->get_param('options'));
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
        return is_wp_error($room) ? $room : kmpr_ps_join($room, $me, $req);
    });

    $route('/(?P<code>[A-Za-z0-9]{6})/react', 'POST', function ($req) use ($find, $token) {
        $room = $find($req);
        $r    = $req->get_param('r');
        $room = is_wp_error($room) ? $room : kmpr_ps_react($room, $token($req), is_string($r) ? $r : '');
        return is_wp_error($room) ? $room : array('ok' => true, 're' => kmpr_ps_reactions($room), 'now' => time());
    });

    $turn = function ($req, $move) use ($find, $token) {
        $room = $find($req);
        if (is_wp_error($room)) {
            return $room;
        }
        $tk = $token($req);
        $k  = kmpr_hokm4_me($room, $tk);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        $seen = kmpr_nq_seen_map($room['id']);
        kmpr_nq_touch($room, $room['players'][$k]['i'], $seen);
        $new = kmpr_ps_mutate($room, $seen, function ($r) use ($move, $tk, $seen) {
            $k = kmpr_hokm4_me($r, $tk); // the list may have changed meanwhile
            if ($k === null) {
                return new WP_Error('auth', 'تو سر این میز نیستی.');
            }
            return $move ? kmpr_ps_act($r, $k, $move, $seen) : false;
        });
        if (is_wp_error($new)) {
            return $new;
        }
        $k = kmpr_hokm4_me($new, $tk);
        if ($k === null) {
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => array());
        }
        if (!$move && (int) $req->get_param('v') === (int) $new['version']) {
            $on = array_fill(0, kmpr_ps_chairs($new), false);
            foreach (kmpr_hokm4_here($new, $seen) as $p) {
                $on[$p['seat']] = true;
            }
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => $on, 're' => kmpr_ps_reactions($new));
        }
        return kmpr_ps_table_view($new, $k, $seen);
    };
    $route('/(?P<code>[A-Za-z0-9]{6})', 'GET', fn($req) => $turn($req, null));
    $route('/(?P<code>[A-Za-z0-9]{6})/leave', 'POST', fn($req) => $turn($req, array('a' => 'leave')));
    $route('/(?P<code>[A-Za-z0-9]{6})/move', 'POST', fn($req) => $turn($req, (array) $req->get_param('move') ?: array('a' => '')));
}
