<?php
/**
 * «منچ» online: one table, 2–4 people, the four colours are the chairs, bots on empty chairs when the host wants them.
 *
 * Rules = javascript/games/engines/mench.js (change both). The server throws the die, at the moment somebody asks for it.
 * Works like the table of «حکم» (games-hokm-table.php) with its own copy of the code: rooms in the shared table (engine `mench`,
 * so the hub lobby lists public tables), the generic 2-seat routes refuse them, heartbeats per person in the small table of
 * «نقاش‌باشی» (kmpr_nq_touch / kmpr_nq_seen_map). No cron: whoever asks for the state also moves the table on («tick»).
 * players[]: i = the person's own number, seat = colour, left, miss = turns in a row without an answer, auto = the bot plays
 * until they touch the game again. The first in the list is the host.
 *
 * What happened travels as `log`, one character per event, `n` = events so far: 1–6 a throw · a–d the piece that moved ·
 * m the others play on for the next places · x nobody is left to play on. Everything else follows from the rules, so every
 * page plays the same story from it. Nothing in the state is secret: no throw exists before its event.
 *
 * REST (client lib/rooms.js): POST games/mench, /quick, /{CODE}/join|move|leave, GET /{CODE}.
 * Moves: { a: roll, n } { a: go, k, n } { a: more } { a: back } { a: again } · lobby { a: seat, c } { a: opts, size|bots|goal } { a: start }.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_MN       = 'mench';
const KMPR_MN_AWAY  = 30; // seconds without a heartbeat: the bot takes the chair
const KMPR_MN_TURN  = 30; // seconds to think; then the bot plays this turn, after the second time in a row it stays
const KMPR_MN_AUTO  = 6;  // a full public table starts by itself …
const KMPR_MN_AUTO2 = 30; // … and one with two people a little later
const KMPR_MN_START = array(0, 13, 26, 39);
const KMPR_MN_SAFE  = array(0, 8, 13, 21, 26, 34, 39, 47);
const KMPR_MN_HOME  = 56; // 0..50 track, 51..55 home column, 56 home
const KMPR_MN_OPTS  = array('size' => array(2, 3, 4), 'bots' => array(0, 1), 'goal' => array(2, 4));

/* =========================================================================
 * Rules
 * ====================================================================== */
function kmpr_mn_new($seats, $goal, $m = 1)
{
    sort($seats);
    $first = $seats[random_int(0, count($seats) - 1)];
    return array(
        'ph' => 'play', 'm' => $m, 'goal' => $goal, 'seats' => $seats, 'first' => $first, 'turn' => $first, 'dice' => 0, 'six' => 0, 'try' => 0,
        'tok' => array_fill(0, 4, array(-1, -1, -1, -1)), 'caps' => array(0, 0, 0, 0), 'lost' => array(0, 0, 0, 0),
        'place' => array(), 'more' => false, 'over' => false, 'n' => 0, 'log' => '', 'dl' => 0, 'wt' => 0,
    );
}

function kmpr_mn_log($s, $c)
{
    $s['log'] = substr($s['log'] . $c, -120);
    $s['n']++;
    return $s;
}

function kmpr_mn_legal($s, $seat, $v)
{
    return array_keys(array_filter($s['tok'][$seat], fn($p) => $p !== KMPR_MN_HOME && ($p < 0 ? $v === 6 : $p + $v <= KMPR_MN_HOME)));
}

function kmpr_mn_abs($seat, $p)
{
    return (KMPR_MN_START[$seat] + $p) % 52;
}

/** Foreign pieces on a square of the track: [[seat, k], …]. */
function kmpr_mn_on($s, $a, $me)
{
    $out = array();
    foreach ($s['seats'] as $seat) {
        foreach ($seat === $me ? array() : $s['tok'][$seat] as $k => $p) {
            if ($p >= 0 && $p <= 50 && kmpr_mn_abs($seat, $p) === $a) {
                $out[] = array($seat, $k);
            }
        }
    }
    return $out;
}

function kmpr_mn_next($s)
{
    $i = array_search($s['turn'], $s['seats'], true);
    do {
        $i = ($i + 1) % count($s['seats']);
    } while (in_array($s['seats'][$i], $s['place'], true));
    return array('turn' => $s['seats'][$i], 'dice' => 0, 'six' => 0, 'try' => 0) + $s;
}

/** The die shows $v for the one whose turn it is. One possible piece (or none) needs no answer. */
function kmpr_mn_throw($s, $v)
{
    $seat = $s['turn'];
    $s    = kmpr_mn_log($s, (string) $v);
    if ($v === 6 && ++$s['six'] === 3) {
        return kmpr_mn_next($s);
    }
    $can = kmpr_mn_legal($s, $seat, $v);
    if (!$can) {
        $stuck = !array_filter($s['tok'][$seat], fn($p) => $p >= 0 && $p < KMPR_MN_HOME); // nothing on the way: three tries
        return $v === 6 || ($stuck && ++$s['try'] < 3) ? $s : kmpr_mn_next($s);
    }
    $s['dice'] = $v;
    return count(array_unique(array_map(fn($k) => $s['tok'][$seat][$k], $can))) === 1 ? kmpr_mn_go($s, $can[0]) : $s;
}

function kmpr_mn_go($s, $k)
{
    $seat = $s['turn'];
    $v    = $s['dice'];
    $s    = kmpr_mn_log($s, 'abcd'[$k]);
    $p    = $s['tok'][$seat][$k] < 0 ? 0 : $s['tok'][$seat][$k] + $v;
    $s['tok'][$seat][$k] = $p;
    $s['dice'] = 0;
    $hit = $p <= 50 && !in_array(kmpr_mn_abs($seat, $p), KMPR_MN_SAFE, true) ? kmpr_mn_on($s, kmpr_mn_abs($seat, $p), $seat) : array();
    foreach ($hit as list($s2, $k2)) {
        $s['tok'][$s2][$k2] = -1;
        $s['lost'][$s2]++;
        $s['caps'][$seat]++;
    }
    if (count(array_keys($s['tok'][$seat], KMPR_MN_HOME, true)) >= $s['goal']) {
        return kmpr_mn_placed($s, $seat);
    }
    if ($v === 6 || $hit || $p === KMPR_MN_HOME) {
        $s['six'] = $v === 6 ? $s['six'] : 0;
        $s['try'] = 0;
        return $s;
    }
    return kmpr_mn_next($s);
}

/** Somebody has brought all their pieces home. The first one ends the match; «more» lets the others play on. */
function kmpr_mn_placed($s, $seat)
{
    $s['place'][] = $seat;
    $left         = array_values(array_diff($s['seats'], $s['place']));
    if (count($left) === 1) {
        $s['place'][] = $left[0];
    }
    if (count($left) === 1 || !$s['more']) {
        $s['over'] = true;
        return $s;
    }
    return kmpr_mn_next(kmpr_mn_tidy($s, $seat));
}

/** Pieces of a finished player leave the track (a short match ends with two of them still out). */
function kmpr_mn_tidy($s, $seat)
{
    $s['tok'][$seat] = array_map(fn($p) => $p === KMPR_MN_HOME ? $p : -1, $s['tok'][$seat]);
    return $s;
}

function kmpr_mn_more($s)
{
    $s         = kmpr_mn_log($s, 'm');
    $s['over'] = false;
    $s['more'] = true;
    return kmpr_mn_next(kmpr_mn_tidy($s, $s['place'][0]));
}

/** The medium robot of the engine. */
function kmpr_mn_bot($s)
{
    if (!$s['dice']) {
        return kmpr_mn_throw($s, random_int(1, 6));
    }
    $seat = $s['turn'];
    $v    = $s['dice'];
    $best = array(-INF, 0);
    foreach (kmpr_mn_legal($s, $seat, $v) as $k) {
        $p  = $s['tok'][$seat][$k];
        $np = $p < 0 ? 0 : $p + $v;
        $sc = $np * 0.25 + ($np === KMPR_MN_HOME ? 100 : 0) + ($p < 0 ? 55 : 0) + ($np > 50 && $p <= 50 ? 40 : 0) + random_int(0, 140) / 10;
        if ($np <= 50) {
            $a    = kmpr_mn_abs($seat, $np);
            $safe = in_array($a, KMPR_MN_SAFE, true);
            $hit  = $safe ? array() : kmpr_mn_on($s, $a, $seat);
            $sc  += ($safe ? 18 : 0) + ($hit ? 85 + array_sum(array_map(fn($h) => $s['tok'][$h[0]][$h[1]] * 0.6, $hit)) : 0);
        }
        $best = $sc > $best[0] ? array($sc, $k) : $best;
    }
    return kmpr_mn_go($s, $best[1]);
}

/* =========================================================================
 * The table
 * ====================================================================== */
/** People who are here now (index in players[] kept). */
function kmpr_mn_here($r, $seen)
{
    $old = time() - KMPR_MN_AWAY;
    return array_filter($r['players'], fn($p) => empty($p['left']) && (($seen[$p['i']] ?? 0) > $old || (int) $p['j'] > $old));
}

function kmpr_mn_me($r, $token)
{
    $hash = hash('sha256', (string) $token);
    foreach ($r['players'] as $k => $p) {
        if (hash_equals($p['th'], $hash)) {
            return $k;
        }
    }
    return null;
}

function kmpr_mn_person($me, $i, $seat, $token)
{
    return array('i' => $i, 'seat' => $seat, 'pid' => $me['pid'], 'nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time());
}

function kmpr_mn_lobby($opts, $prev = null)
{
    return array('ph' => 'lobby', 'opts' => $opts, 'over' => false, 'm' => (int) ($prev['m'] ?? 0), 'go' => 0);
}

function kmpr_mn_start($r)
{
    $o     = $r['state']['opts'];
    $seats = array_map('intval', array_column($r['players'], 'seat'));
    if ($o['bots']) {
        $free  = array_diff(array(($seats[0] + 2) % 4, 0, 1, 2, 3), $seats);
        $seats = array_merge($seats, array_slice(array_values(array_unique($free)), 0, max(0, $o['size'] - count($seats))));
    }
    $r['state'] = kmpr_mn_new($seats, $o['goal'], $r['state']['m'] + 1) + array('opts' => $o);
    foreach ($r['players'] as $k => $p) {
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
    }
    return $r;
}

function kmpr_mn_key($s)
{
    return $s['ph'] . '.' . $s['m'] . '.' . ($s['n'] ?? 0);
}

/** Seconds the pages need to show some events (a throw, or a piece on its way). */
function kmpr_mn_secs($n)
{
    return $n * 1.05;
}

/** Everything that is due: empty chairs in the lobby, bots, lost turns. Returns the new room or false. $key = state before the request. */
function kmpr_mn_tick($r, $seen, $key)
{
    $now  = time();
    $here = kmpr_mn_here($r, $seen);
    $ch   = false;
    if ($r['state']['ph'] === 'lobby') {
        if ($here && count($here) < count($r['players'])) {
            $r['players'] = array_values($here);
            $ch           = true;
        }
        $n  = count($r['players']);
        $go = !$r['is_public'] || $n < 2 ? 0 : (int) $r['state']['go'];
        if ($r['is_public'] && $n >= 2) {
            $max = $now + ($n >= $r['state']['opts']['size'] ? KMPR_MN_AUTO : KMPR_MN_AUTO2);
            $go  = $go ? min($go, $max) : $max;
        }
        if ($go !== (int) $r['state']['go']) {
            $r['state']['go'] = $go;
            $ch               = true;
        }
        if (!$go || $now < $go) {
            return $ch ? $r : false;
        }
        $r    = kmpr_mn_start($r);
        $here = kmpr_mn_here($r, $seen);
        $ch   = true;
    }
    if (!$here) {
        return $ch ? $r : false;
    }
    $n0    = $r['state']['n'];
    $force = -1; // the chair whose time ran out: the bot plays this one turn
    while (!$r['state']['over']) {
        $s    = $r['state'];
        $secs = kmpr_mn_secs($s['n'] - $n0);
        $who  = null;
        $open = false; // somebody still plays for a place
        foreach ($here as $k => $p) {
            $open = $open || !in_array((int) $p['seat'], $s['place'], true);
            if ((int) $p['seat'] === $s['turn'] && empty($r['players'][$k]['auto'])) {
                $who = $k;
            }
        }
        if (!$open) {
            $r['state']         = kmpr_mn_log($s, 'x');
            $r['state']['over'] = true;
            $ch                 = true;
            break;
        }
        if ($who !== null && $force !== $s['turn']) {
            if (!$s['dl'] || kmpr_mn_key($s) !== $key) { // a new decision: the clock starts after the others' moves were shown
                $r['state']['dl'] = $now + KMPR_MN_TURN + (int) ceil($secs + max(0, $s['wt'] - $now));
                $r['state']['wt'] = 0;
                $ch               = true;
                break;
            }
            if ($now < $s['dl']) {
                break;
            }
            $r['players'][$who]['miss'] = ($r['players'][$who]['miss'] ?? 0) + 1;
            $r['players'][$who]['auto'] = $r['players'][$who]['miss'] > 1;
            $force                      = $s['turn'];
        } elseif ($secs > 14 || (!$secs && $now < $s['wt'])) { // bots among themselves: not faster than people can watch
            if ($secs) {
                $r['state']['wt'] = $now + (int) $secs - 2;
                $r['state']['dl'] = 0;
            }
            break;
        }
        $r['state'] = kmpr_mn_bot($s);
        $force      = $r['state']['turn'] === $s['turn'] ? $force : -1;
        $ch         = true;
        $key        = '';
    }
    return $ch ? $r : false;
}

function kmpr_mn_status($r)
{
    $in = array_filter($r['players'], fn($p) => empty($p['left']));
    if (!$in) {
        return 'closed';
    }
    if ($r['state']['ph'] === 'lobby') {
        return count($in) < $r['state']['opts']['size'] ? 'waiting' : 'playing';
    }
    return $r['state']['over'] ? 'finished' : 'playing';
}

/** Optimistic read-modify-write; $fn($room) → room | false (nothing asked) | WP_Error. The tick always runs after it. */
function kmpr_mn_mutate($room, $seen, callable $fn)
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
        $tick = kmpr_mn_tick($new ?: $room, $seen, kmpr_mn_key($room['state']));
        $new  = $tick ?: $new;
        if (!$new) {
            return $room;
        }
        $new['status'] = kmpr_mn_status($new);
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
            if ($new['state']['over'] && !$room['state']['over']) {
                kmpr_mn_finished($new);
            }
            return $new;
        }
    }
    return new WP_Error($room ? 'busy' : 'no_room', $room ? 'میز شلوغ است؛ دوباره بزن.' : 'میز پیدا نشد یا بسته شده است.');
}

/** XP and play counters, once per match (not again after the lower places are played out). */
function kmpr_mn_finished($r)
{
    if ($r['state']['more']) {
        return;
    }
    foreach ($r['players'] as $p) {
        $win = empty($p['left']) && (int) $p['seat'] === $r['state']['place'][0];
        kmpr_game_profile_add($p['pid'], !empty($p['left']) ? 0 : ($win ? 60 : 15), $win ? 'win' : 'loss');
        kmpr_game_count_play((int) $r['game_id'], $p['pid'], '');
    }
    do_action('kmpr_game_room_finished', $r);
}

/** Answer for one person ($k = index in players[]). */
function kmpr_mn_view($r, $k, $seen)
{
    $here = kmpr_mn_here($r, $seen);
    $s    = $r['state'];
    $pl   = array();
    foreach ($r['players'] as $x => $p) {
        $pl[] = array(
            'seat'   => (int) $p['seat'],
            'nick'   => $p['nick'],
            'avatar' => kmpr_game_avatar_clean($p['avatar']),
            'player' => substr(hash('sha256', $p['pid']), 0, 10),
            'online' => isset($here[$x]),
            'left'   => !empty($p['left']),
            'auto'   => !empty($p['auto']),
        );
    }
    unset($s['wt']);
    if ($s['ph'] !== 'lobby') {
        unset($s['opts']);
    }
    return array(
        'ok'      => true,
        'changed' => true,
        'code'    => $r['code'],
        'v'       => (int) $r['version'],
        'engine'  => KMPR_MN,
        'game'    => (int) $r['game_id'],
        'public'  => (bool) $r['is_public'],
        'status'  => $r['status'],
        'seat'    => (int) $r['players'][$k]['seat'],
        'host'    => $k === 0,
        'players' => $pl,
        'state'   => $s,
        'share'   => add_query_arg('room', $r['code'], get_permalink((int) $r['game_id'])),
        'now'     => round(microtime(true), 3),
    );
}

function kmpr_mn_create($game_id, $public, $me)
{
    global $wpdb;
    $token = wp_generate_password(32, false);
    $code  = kmpr_room_new_code();
    $now   = current_time('mysql', true);
    $wpdb->insert(kmpr_games_rooms_table(), array(
        'code'       => $code,
        'game_id'    => $game_id,
        'engine'     => KMPR_MN,
        'is_public'  => $public ? 1 : 0,
        'status'     => 'waiting',
        'state'      => wp_json_encode(kmpr_mn_lobby(array('size' => 4, 'bots' => 0, 'goal' => 4))),
        'players'    => wp_json_encode(array(kmpr_mn_person($me, 0, 0, $token))),
        'version'    => 1,
        'seen0'      => time(),
        'created_at' => $now,
        'updated_at' => $now,
    ));
    $seen = array();
    $room = kmpr_room_get($code);
    kmpr_nq_touch($room, 0, $seen);
    return array_merge(kmpr_mn_view($room, 0, $seen), array('token' => $token));
}

function kmpr_mn_join($room, $me)
{
    $token = wp_generate_password(32, false);
    $seen  = kmpr_nq_seen_map($room['id']);
    $new   = kmpr_mn_mutate($room, $seen, function ($r) use ($me, $token) {
        $s = $r['state'];
        foreach ($r['players'] as $k => $p) {
            if ($p['pid'] === $me['pid']) { // back again (reload, second device): same chair
                $r['players'][$k] = array_merge($p, array('nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time(), 'left' => false, 'auto' => false, 'miss' => 0));
                if ($s['ph'] !== 'lobby' && $s['turn'] === (int) $p['seat']) {
                    $r['state']['dl'] = 0; // their time starts now
                }
                return $r;
            }
        }
        // While a match runs, a chair that only ever had a bot is still free for a late friend.
        $lobby = $s['ph'] === 'lobby';
        $free  = array_values(array_diff($lobby ? array(0, 2, 1, 3) : array_diff($s['seats'], $s['place']), array_column($r['players'], 'seat')));
        if (!$free || $s['over'] || ($lobby && count($r['players']) >= $s['opts']['size']) || in_array($r['status'], array('closed', 'expired'), true)) {
            return new WP_Error('full', 'این میز پر است یا بازی‌اش تمام شده.');
        }
        $r['players'][] = kmpr_mn_person($me, $r['players'] ? max(array_column($r['players'], 'i')) + 1 : 0, $free[0], $token);
        return $r;
    });
    if (is_wp_error($new)) {
        return $new;
    }
    $k = kmpr_mn_me($new, $token);
    kmpr_nq_touch($new, $new['players'][$k]['i'], $seen);
    return array_merge(kmpr_mn_view($new, $k, $seen), array('token' => $token));
}

/** One action of one person. */
function kmpr_mn_act($r, $k, $move, $seen)
{
    $num  = fn($key) => is_numeric($move[$key] ?? null) ? (int) $move[$key] : -1;
    $a    = is_string($move['a'] ?? null) ? $move['a'] : '';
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
    if ($s['ph'] === 'lobby') {
        if ($a === 'again') {
            return false; // somebody else was faster
        }
        if ($a === 'seat') {
            $c = $num('c');
            if ($c < 0 || $c > 3 || in_array($c, array_column($r['players'], 'seat'), true)) {
                return new WP_Error('seat', 'این رنگ را یکی دیگر برداشته.');
            }
            $r['players'][$k]['seat'] = $c;
            return $r;
        }
        if ($a !== 'opts' && $a !== 'start') {
            return new WP_Error('move', 'بازی هنوز شروع نشده است.');
        }
        if ($k !== 0) {
            return new WP_Error('host', 'فقط سازنده میز می‌تواند این کار را بکند.');
        }
        if ($a === 'opts') {
            $known = false;
            foreach (KMPR_MN_OPTS as $key => $may) {
                if (isset($move[$key]) && in_array($num($key), $may, true)) {
                    $r['state']['opts'][$key] = $num($key);
                    $known                    = true;
                }
            }
            if (!$known) {
                return new WP_Error('move', 'این انتخاب را نمی‌شناسم.');
            }
            return $r['state']['opts']['size'] < count($r['players']) ? new WP_Error('size', 'الان نفرات بیشتری سر میز نشسته‌اند.') : $r;
        }
        return count($r['players']) < 2 ? new WP_Error('few', 'دست‌کم دو نفر لازم است.') : kmpr_mn_start($r);
    }
    if ($a === 'again') {
        if (!$s['over']) {
            return new WP_Error('move', 'بازی هنوز تمام نشده است.');
        }
        $r['players'] = array_values(array_intersect_key($r['players'], kmpr_mn_here($r, $seen)));
        $r['state']   = kmpr_mn_lobby($s['opts'], $s);
        return $r;
    }
    if ($a === 'more') {
        if (!$s['over']) {
            return false; // another one already wanted it
        }
        if (in_array($seat, $s['place'], true) || $s['more'] || count($s['seats']) - count($s['place']) < 2) {
            return new WP_Error('move', 'این بازی دیگر ادامه ندارد.');
        }
        $r['state']               = kmpr_mn_more($s);
        $r['players'][$k]['auto'] = false;
        return $r;
    }
    if ($a === 'back') {
        if (empty($r['players'][$k]['auto'])) {
            return false;
        }
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
        $r['state']['dl']         = $s['turn'] === $seat ? 0 : $s['dl'];
        return $r;
    }
    if ($a !== 'roll' && $a !== 'go') {
        return new WP_Error('move', 'این حرکت را نمی‌شناسم.');
    }
    if ($s['over']) {
        return new WP_Error('over', 'بازی تمام شده است.');
    }
    if ($s['turn'] !== $seat) {
        return new WP_Error('turn', 'نوبت تو نیست.');
    }
    if ($num('n') !== $s['n']) {
        return new WP_Error('stale', 'بازی جلوتر رفته؛ دوباره نگاه کن.'); // also a double tap: one throw per request
    }
    if ($a === 'roll') {
        if ($s['dice']) {
            return new WP_Error('move', 'اول مهره‌ات را انتخاب کن.');
        }
        $s = kmpr_mn_throw($s, random_int(1, 6));
    } else {
        if (!$s['dice'] || !in_array($num('k'), kmpr_mn_legal($s, $seat, $s['dice']), true)) {
            return new WP_Error('move', 'این مهره با این تاس حرکت نمی‌کند.');
        }
        $s = kmpr_mn_go($s, $num('k'));
    }
    $r['state']               = $s;
    $r['players'][$k]['auto'] = false;
    $r['players'][$k]['miss'] = 0;
    return $r;
}

/** Friends can be invited to a table too (inc/accounts-friends.php). */
add_filter('kmpr_friends_invite_engines', fn($engines) => array_merge((array) $engines, array(KMPR_MN)));

add_action('rest_api_init', function () {
    $route = function ($path, $method, $fn) {
        register_rest_route('kmpr/v1', '/games/' . KMPR_MN . $path, array(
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
        return $room && $room['engine'] === KMPR_MN && !in_array($room['status'], array('closed', 'expired'), true) ? $room : new WP_Error('no_room', 'میز پیدا نشد یا بسته شده است.');
    };

    foreach (array('' => false, '/quick' => true) as $path => $quick) {
        $route($path, 'POST', function ($req) use ($quick) {
            $game_id = (int) $req->get_param('game');
            if (kmpr_game_engine_for($game_id) !== KMPR_MN) {
                return new WP_Error('engine', 'این بازی میز منچ ندارد.');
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
                foreach ((array) $wpdb->get_col($wpdb->prepare("SELECT code FROM {$t} WHERE status = 'waiting' AND is_public = 1 AND engine = %s AND game_id = %d AND seen0 > %d ORDER BY id ASC LIMIT 5", KMPR_MN, $game_id, time() - 20)) as $code) { // phpcs:ignore
                    $room = kmpr_room_get($code);
                    $res  = $room ? kmpr_mn_join($room, $me) : null;
                    if ($res && !is_wp_error($res)) {
                        return $res;
                    }
                }
            }
            return kmpr_mn_create($game_id, $quick || $req->get_param('public'), $me);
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
        return is_wp_error($room) ? $room : kmpr_mn_join($room, $me);
    });

    $turn = function ($req, $move) use ($find) {
        $room = $find($req);
        if (is_wp_error($room)) {
            return $room;
        }
        $token = (string) ($req->get_header('x-room-token') ?: $req->get_param('token'));
        $k     = kmpr_mn_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        $seen = kmpr_nq_seen_map($room['id']);
        $i    = $room['players'][$k]['i'];
        $away = max($seen[$i] ?? 0, (int) $room['players'][$k]['j']) <= time() - KMPR_MN_AWAY;
        kmpr_nq_touch($room, $i, $seen);
        $new = kmpr_mn_mutate($room, $seen, function ($r) use ($move, $token, $seen, $away) {
            $k = kmpr_mn_me($r, $token); // the list may have changed meanwhile
            if ($k === null) {
                return new WP_Error('auth', 'تو سر این میز نیستی.');
            }
            $back = $away && !empty($r['state']['dl']) && $r['state']['turn'] === (int) $r['players'][$k]['seat'];
            if ($back) {
                $r['state']['dl'] = 0; // was away on their own turn: the time starts again
            }
            return $move ? kmpr_mn_act($r, $k, $move, $seen) : ($back ? $r : false);
        });
        if (is_wp_error($new)) {
            return $new;
        }
        $k = kmpr_mn_me($new, $token);
        if ($k === null) {
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => array());
        }
        if (!$move && (int) $req->get_param('v') === (int) $new['version']) {
            $on = array(false, false, false, false);
            foreach (kmpr_mn_here($new, $seen) as $p) {
                $on[$p['seat']] = true;
            }
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => $on);
        }
        return kmpr_mn_view($new, $k, $seen);
    };
    $route('/(?P<code>[A-Za-z0-9]{6})', 'GET', fn($req) => $turn($req, null));
    $route('/(?P<code>[A-Za-z0-9]{6})/leave', 'POST', fn($req) => $turn($req, array('a' => 'leave')));
    $route('/(?P<code>[A-Za-z0-9]{6})/move', 'POST', fn($req) => $turn($req, (array) $req->get_param('move') ?: array('a' => '')));
});
