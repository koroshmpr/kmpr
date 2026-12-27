<?php
/**
 * «خال آخر» online: one table, 2–4 people, robots on empty chairs when the host wants them. The server is the dealer.
 *
 * Rules = javascript/games/engines/khal-akhar/rules.js (change both; the test plays the PHP turns again with the JS file).
 * Works like the table of «منچ» (games-mench.php) with its own copy of the code: rooms in the shared table (engine
 * `khal-akhar`, so the hub lobby lists public tables), the generic 2-seat routes refuse them, heartbeats per person in the
 * small table of «نقاش‌باشی». No cron: whoever asks for the state also moves the table on («tick»).
 * players[]: i = the person's own number, seat, left, miss = guesses in a row without an answer, auto = the house plays until
 * they touch the game again, re = last reaction. The first one who is here is the host.
 *
 * Secret: `deck`. It never leaves this file (kmpr_chd_view), and a card is taken from it only after the guess has arrived.
 * What happened travels as `log`, one entry per card: [seat, stage, guess, card, result, by whom] and `n` = cards so far; every
 * page turns the same cards from it. An open card is known to everybody, so nothing in it is secret.
 *
 * REST (client lib/rooms.js): POST games/khal-akhar, /quick, /{CODE}/join|move|leave|react, GET /{CODE}.
 * Moves: { a: guess, g, n } { a: end } { a: back } { a: again } · lobby { a: opts, size|bots|aim|pts|min } { a: start }.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_CHD       = 'khal-akhar';
const KMPR_CHD_AWAY  = 30; // seconds without a heartbeat: the house plays for this chair
const KMPR_CHD_TURN  = 18; // seconds for one guess; then the house guesses …
const KMPR_CHD_SHORT = 8;  // … somebody who was silent just now has less; silent twice in a row: the house stays until they are back
const KMPR_CHD_AUTO  = 6;  // a full public table starts by itself …
const KMPR_CHD_AUTO2 = 30; // … and one with two people a little later
const KMPR_CHD_LOW   = 14; // a turn takes at most 13 cards: with fewer than this the pack is shuffled anew before it
const KMPR_CHD_LOG   = 40;
const KMPR_CHD_SHOW  = array(1.5, 1.7, 1.9, 2.4); // seconds the pages need for a card, by stage; a finished turn one more
const KMPR_CHD_OPTS  = array('size' => array(2, 3, 4), 'bots' => array(0, 1), 'aim' => array(0, 1, 2), 'pts' => array(1, 2, 3, 5), 'min' => array(3, 5, 8, 10));

/* =========================================================================
 * Rules
 * ====================================================================== */
function kmpr_chd_pack()
{
    $a = range(0, 51);
    for ($i = 51; $i > 0; $i--) {
        $j = random_int(0, $i);
        list($a[$i], $a[$j]) = array($a[$j], $a[$i]);
    }
    return $a;
}

/** aim: 0 first to `val` points, 1 `val` minutes, 2 until the host ends it. */
function kmpr_chd_new($seats, $aim, $val, $m = 1)
{
    sort($seats);
    $k = random_int(0, count($seats) - 1); // who begins; `seats` is the order of play
    return array(
        'ph' => 'play', 'm' => $m, 'aim' => $aim, 'val' => $val, 'seats' => array_merge(array_slice($seats, $k), array_slice($seats, 0, $k)), 'turn' => $seats[$k],
        'st' => 0, 'hand' => array(), 'side' => array(), 'pts' => array(0, 0, 0, 0), 'hit' => array(0, 0, 0, 0), 'tn' => array(0, 0, 0, 0),
        'stop' => false, 'over' => false, 'win' => array(), 'n' => 0, 'log' => array(), 'sh' => 0, 'deck' => kmpr_chd_pack(),
        'until' => $aim === 1 ? time() + $val * 60 + 3 : 0, 'dl' => 0, 'wt' => 0, 'started_at' => round(microtime(true), 3),
    );
}

/** 1 = right, 0 = wrong, 2 = equal: another card. */
function kmpr_chd_verdict($st, $g, $hand, $c)
{
    $suit = intdiv($c, 13);
    if ($st === 0) {
        return (int) (($suit % 2 === 1) === ($g === 0));
    }
    if ($st === 3) {
        return (int) ($suit === $g);
    }
    $r = $c % 13;
    $a = $hand[0] % 13;
    if ($st === 1) {
        return $r === $a ? 2 : (int) (($r > $a) === ($g === 1));
    }
    $b = $hand[1] % 13;
    if ($r === $a || $r === $b) {
        return 2;
    }
    return (int) (($r > min($a, $b) && $r < max($a, $b)) === ($g === 0));
}

/** Most points, then most right guesses; still equal = they share it. */
function kmpr_chd_winners($s)
{
    $list = $s['seats'];
    foreach (array('pts', 'hit') as $key) {
        $max  = max(array_map(fn($x) => $s[$key][$x], $list));
        $list = array_values(array_filter($list, fn($x) => $s[$key][$x] === $max));
    }
    sort($list);
    return $list;
}

function kmpr_chd_finish($s)
{
    $s['over'] = true;
    $s['win']  = kmpr_chd_winners($s);
    return $s;
}

/** One guess of the chair whose turn it is. $by: 0 the player, 1 the house for them, 2 a robot. $late: the time of the match is up. */
function kmpr_chd_guess($s, $g, $by, $late)
{
    $who        = $s['turn'];
    $c          = array_pop($s['deck']);
    $r          = kmpr_chd_verdict($s['st'], $g, $s['hand'], $c);
    $s['log'][] = array($who, $s['st'], $g, $c, $r, $by);
    $s['log']   = array_slice($s['log'], -KMPR_CHD_LOG);
    $s['n']++;
    if ($r === 2) {
        $s['side'][] = $c;
        return $s;
    }
    $s['hand'][] = $c;
    if ($r) {
        $s['hit'][$who]++;
        if (++$s['st'] < 4) {
            return $s;
        }
        $s['pts'][$who]++;
    }
    $s['tn'][$who]++;
    $s['st']   = 0;
    $s['hand'] = array();
    $s['side'] = array();
    $i         = array_search($who, $s['seats'], true) + 1;
    if ($i === count($s['seats']) && ($s['aim'] === 0 ? max($s['pts']) >= $s['val'] : ($s['aim'] === 1 ? $late : $s['stop']))) {
        return kmpr_chd_finish($s); // only between two rounds: everybody had the same number of turns
    }
    $s['turn'] = $s['seats'][$i % count($s['seats'])];
    if (count($s['deck']) < KMPR_CHD_LOW) {
        $s['deck'] = kmpr_chd_pack();
        $s['sh']   = $s['n'];
    }
    return $s;
}

/** An open match is ended: at once between two rounds, otherwise after this round. */
function kmpr_chd_stop($s)
{
    $s['stop'] = true;
    return $s['turn'] === $s['seats'][0] && !$s['st'] && !$s['hand'] && !$s['side'] ? kmpr_chd_finish($s) : $s;
}

/** What a sensible player says from the open cards alone: never looks into the pack. */
function kmpr_chd_sensible($s)
{
    if ($s['st'] === 0) {
        return random_int(0, 1);
    }
    if ($s['st'] === 3) {
        return random_int(0, 3);
    }
    $a = $s['hand'][0] % 13;
    if ($s['st'] === 1) {
        return $a === 6 ? random_int(0, 1) : (int) ($a < 6);
    }
    $in = abs($a - $s['hand'][1] % 13) - 1;
    return $in * 2 === 11 ? random_int(0, 1) : (int) ($in < 11 - $in);
}

/* =========================================================================
 * The table
 * ====================================================================== */
/** People who are here now (index in players[] kept). */
function kmpr_chd_here($r, $seen)
{
    $old = time() - KMPR_CHD_AWAY;
    return array_filter($r['players'], fn($p) => empty($p['left']) && (($seen[$p['i']] ?? 0) > $old || (int) $p['j'] > $old));
}

function kmpr_chd_me($r, $token)
{
    $hash = hash('sha256', (string) $token);
    foreach ($r['players'] as $k => $p) {
        if (hash_equals($p['th'], $hash)) {
            return $k;
        }
    }
    return null;
}

function kmpr_chd_person($me, $i, $seat, $token)
{
    return array('i' => $i, 'seat' => $seat, 'pid' => $me['pid'], 'nick' => $me['nick'], 'avatar' => $me['avatar'], 'th' => hash('sha256', $token), 'j' => time());
}

function kmpr_chd_lobby($opts, $prev = null)
{
    return array('ph' => 'lobby', 'opts' => $opts, 'over' => false, 'm' => (int) ($prev['m'] ?? 0), 'go' => 0);
}

/** Who may set and end the match: the first in the list who is here. */
function kmpr_chd_host($r, $seen)
{
    return array_key_first(kmpr_chd_here($r, $seen)) ?? 0;
}

function kmpr_chd_start($r)
{
    $o     = $r['state']['opts'];
    $seats = array_map('intval', array_column($r['players'], 'seat'));
    if ($o['bots']) {
        $seats = array_merge($seats, array_slice(array_values(array_diff(array(0, 1, 2, 3), $seats)), 0, max(0, $o['size'] - count($seats))));
    }
    $r['state'] = kmpr_chd_new($seats, $o['aim'], $o['aim'] === 1 ? $o['min'] : ($o['aim'] === 0 ? $o['pts'] : 0), $r['state']['m'] + 1) + array('opts' => $o);
    foreach ($r['players'] as $k => $p) {
        $r['players'][$k]['auto'] = false;
        $r['players'][$k]['miss'] = 0;
    }
    return $r;
}

/** Match and number of cards: what the clock of a decision hangs on. */
function kmpr_chd_key($s)
{
    return $s['ph'] === 'play' ? array($s['m'], $s['n']) : array(0, 0);
}

/** Seconds the pages need to show the cards since $n0. */
function kmpr_chd_secs($s, $n0)
{
    $t = 0;
    foreach ($s['n'] > $n0 ? array_slice($s['log'], $n0 - $s['n']) : array() as $e) {
        $t += KMPR_CHD_SHOW[$e[1]] + ($e[4] === 0 || ($e[4] === 1 && $e[1] === 3) ? 1 : 0);
    }
    return $t;
}

/** Everything that is due: empty chairs in the lobby, robots, lost time. Returns the new room or false. $key = the state before the request. */
function kmpr_chd_tick($r, $seen, $key)
{
    $now  = time();
    $here = kmpr_chd_here($r, $seen);
    $ch   = false;
    if ($r['state']['ph'] === 'lobby') {
        if ($here && count($here) < count($r['players'])) {
            $r['players'] = array_values($here);
            $ch           = true;
        }
        $n  = count($r['players']);
        $go = !$r['is_public'] || $n < 2 ? 0 : (int) $r['state']['go'];
        if ($r['is_public'] && $n >= 2) {
            $max = $now + ($n >= $r['state']['opts']['size'] ? KMPR_CHD_AUTO : KMPR_CHD_AUTO2);
            $go  = $go ? min($go, $max) : $max;
        }
        if ($go !== (int) $r['state']['go']) {
            $r['state']['go'] = $go;
            $ch               = true;
        }
        if (!$go || $now < $go) {
            return $ch ? $r : false;
        }
        $r    = kmpr_chd_start($r);
        $here = kmpr_chd_here($r, $seen);
        $ch   = true;
    }
    if (!$here) {
        return $ch ? $r : false;
    }
    $n0 = $r['state']['m'] === $key[0] ? $key[1] : 0;
    while (!$r['state']['over']) {
        $s    = $r['state'];
        $secs = kmpr_chd_secs($s, $n0);
        $who  = null;
        foreach ($r['players'] as $k => $p) {
            if ((int) $p['seat'] === $s['turn']) {
                $who = $k;
            }
        }
        $by = $who === null ? 2 : 1;
        if ($who !== null && isset($here[$who]) && empty($r['players'][$who]['auto'])) {
            if (!$s['dl'] || $s['n'] !== $n0) { // a new decision: the clock starts after the cards before it were shown
                $r['state']['dl'] = $now + (empty($r['players'][$who]['miss']) ? KMPR_CHD_TURN : KMPR_CHD_SHORT) + (int) ceil($secs + max(0, $s['wt'] - $now));
                $r['state']['wt'] = 0;
                $ch               = true;
                break;
            }
            if ($now < $s['dl']) {
                break;
            }
            $r['players'][$who]['miss'] = ($r['players'][$who]['miss'] ?? 0) + 1;
            $r['players'][$who]['auto'] = $r['players'][$who]['miss'] > 1;
        } elseif ($secs > 9 || (!$secs && $now < $s['wt'])) { // robots among themselves: not faster than people can watch
            if ($secs) {
                $r['state']['wt'] = $now + (int) $secs - 1;
                $r['state']['dl'] = 0;
            }
            break;
        }
        $r['state'] = kmpr_chd_guess($s, kmpr_chd_sensible($s), $by, $now + $secs >= $s['until']);
        $ch         = true;
    }
    return $ch ? $r : false;
}

function kmpr_chd_status($r)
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
function kmpr_chd_mutate($room, $seen, callable $fn)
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
        $tick = kmpr_chd_tick($new ?: $room, $seen, kmpr_chd_key($room['state']));
        $new  = $tick ?: $new;
        if (!$new) {
            return $room;
        }
        $new['status'] = kmpr_chd_status($new);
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
                kmpr_chd_finished($new);
            }
            return $new;
        }
    }
    return new WP_Error($room ? 'busy' : 'no_room', $room ? 'میز شلوغ است؛ دوباره بزن.' : 'میز پیدا نشد یا بسته شده است.');
}

/** XP and play counters, once per match. A match of one or two rounds is hardly worth anything. */
function kmpr_chd_finished($r)
{
    $short = max($r['state']['tn']) < 3;
    foreach ($r['players'] as $p) {
        $win = empty($p['left']) && in_array((int) $p['seat'], $r['state']['win'], true);
        kmpr_game_profile_add($p['pid'], !empty($p['left']) ? 0 : ($short ? 5 : ($win ? 60 : 15)), $win ? 'win' : 'loss');
        kmpr_game_count_play((int) $r['game_id'], $p['pid'], '');
    }
    do_action('kmpr_game_room_finished', $r);
}

/** Per chair: null or [key, time, how many in this match], as in the generic rooms. */
function kmpr_chd_reactions($r)
{
    $out = array_fill(0, 4, null);
    foreach ($r['players'] as $p) {
        $x = $p['re'] ?? null;
        if ($x && $r['state']['ph'] === 'play' && (float) $x[3] === (float) $r['state']['started_at']) {
            $out[(int) $p['seat']] = array($x[0], (int) $x[1], (int) $x[2]);
        }
    }
    return $out;
}

/** A face for the others: the limits of kmpr_room_react(), and like there no new version of the room. → room | WP_Error */
function kmpr_chd_react($room, $token, $key)
{
    global $wpdb;
    if (!in_array($key, KMPR_RE_KEYS, true)) {
        return new WP_Error('react', 'این ری‌اکشن را نداریم.');
    }
    for ($i = 0; $i < 4 && $room; $i++) {
        $k = kmpr_chd_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        if ($room['state']['ph'] !== 'play' || $room['status'] !== 'playing') {
            return new WP_Error('react', 'الان نمی‌شود ری‌اکشن فرستاد.');
        }
        $old = kmpr_chd_reactions($room)[(int) $room['players'][$k]['seat']];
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

/** Answer for one person ($k = index in players[]). The pack stays here. */
function kmpr_chd_view($r, $k, $seen)
{
    $here = kmpr_chd_here($r, $seen);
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
    if ($s['ph'] !== 'lobby') {
        $s['left'] = count($s['deck']); // how thick the pack looks
        unset($s['deck'], $s['opts'], $s['wt'], $s['started_at']);
    }
    return array(
        'ok'      => true,
        'changed' => true,
        'code'    => $r['code'],
        'v'       => (int) $r['version'],
        'engine'  => KMPR_CHD,
        'game'    => (int) $r['game_id'],
        'public'  => (bool) $r['is_public'],
        'status'  => $r['status'],
        'seat'    => (int) $r['players'][$k]['seat'],
        'host'    => $k === kmpr_chd_host($r, $seen),
        'players' => $pl,
        'state'   => $s,
        're'      => kmpr_chd_reactions($r),
        'share'   => add_query_arg('room', $r['code'], get_permalink((int) $r['game_id'])),
        'now'     => round(microtime(true), 3),
    );
}

function kmpr_chd_create($game_id, $public, $me)
{
    global $wpdb;
    $token = wp_generate_password(32, false);
    $code  = kmpr_room_new_code();
    $now   = current_time('mysql', true);
    $wpdb->insert(kmpr_games_rooms_table(), array(
        'code'       => $code,
        'game_id'    => $game_id,
        'engine'     => KMPR_CHD,
        'is_public'  => $public ? 1 : 0,
        'status'     => 'waiting',
        'state'      => wp_json_encode(kmpr_chd_lobby(array('size' => 4, 'bots' => 0, 'aim' => 0, 'pts' => 2, 'min' => 5))),
        'players'    => wp_json_encode(array(kmpr_chd_person($me, 0, 0, $token))),
        'version'    => 1,
        'seen0'      => time(),
        'created_at' => $now,
        'updated_at' => $now,
    ));
    $seen = array();
    $room = kmpr_room_get($code);
    kmpr_nq_touch($room, 0, $seen);
    return array_merge(kmpr_chd_view($room, 0, $seen), array('token' => $token));
}

function kmpr_chd_join($room, $me)
{
    $token = wp_generate_password(32, false);
    $seen  = kmpr_nq_seen_map($room['id']);
    $new   = kmpr_chd_mutate($room, $seen, function ($r) use ($me, $token) {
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
        $free  = array_values(array_diff($lobby ? array(0, 1, 2, 3) : $s['seats'], array_column($r['players'], 'seat')));
        if (!$free || $s['over'] || ($lobby && count($r['players']) >= $s['opts']['size']) || in_array($r['status'], array('closed', 'expired'), true)) {
            return new WP_Error('full', 'این میز پر است یا بازی‌اش تمام شده.');
        }
        $r['players'][] = kmpr_chd_person($me, $r['players'] ? max(array_column($r['players'], 'i')) + 1 : 0, $free[0], $token);
        return $r;
    });
    if (is_wp_error($new)) {
        return $new;
    }
    $k = kmpr_chd_me($new, $token);
    kmpr_nq_touch($new, $new['players'][$k]['i'], $seen);
    return array_merge(kmpr_chd_view($new, $k, $seen), array('token' => $token));
}

/** One action of one person. */
function kmpr_chd_act($r, $k, $move, $seen)
{
    $num  = fn($key) => is_numeric($move[$key] ?? null) ? (int) $move[$key] : -1;
    $a    = is_string($move['a'] ?? null) ? $move['a'] : '';
    $s    = $r['state'];
    $seat = (int) $r['players'][$k]['seat'];
    $host = $k === kmpr_chd_host($r, $seen);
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
        if ($a !== 'opts' && $a !== 'start') {
            return new WP_Error('move', 'بازی هنوز شروع نشده است.');
        }
        if (!$host) {
            return new WP_Error('host', 'فقط سازنده میز می‌تواند این کار را بکند.');
        }
        if ($a === 'opts') {
            $known = false;
            foreach (KMPR_CHD_OPTS as $key => $may) {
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
        return count($r['players']) < 2 ? new WP_Error('few', 'دست‌کم دو نفر لازم است.') : kmpr_chd_start($r);
    }
    if ($a === 'again') {
        if (!$s['over']) {
            return new WP_Error('move', 'بازی هنوز تمام نشده است.');
        }
        $r['players'] = array_values(array_intersect_key($r['players'], kmpr_chd_here($r, $seen)));
        $r['state']   = kmpr_chd_lobby($s['opts'], $s);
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
    if ($a !== 'guess' && $a !== 'end') {
        return new WP_Error('move', 'این حرکت را نمی‌شناسم.');
    }
    if ($s['over']) {
        return new WP_Error('over', 'بازی تمام شده است.');
    }
    if ($a === 'end') {
        if (!$host) {
            return new WP_Error('host', 'فقط سازنده میز می‌تواند بازی را تمام کند.');
        }
        if ($s['aim'] !== 2 || !$s['tn'][$s['seats'][0]]) {
            return new WP_Error('move', $s['aim'] !== 2 ? 'این بازی خودش تمام می‌شود.' : 'هنوز کسی بازی نکرده است.');
        }
        $r['state'] = $s['stop'] ? $s : kmpr_chd_stop($s);
        return $s['stop'] ? false : $r;
    }
    if ($s['turn'] !== $seat) {
        return new WP_Error('turn', 'نوبت تو نیست.');
    }
    if ($num('n') !== $s['n']) {
        return new WP_Error('stale', 'بازی جلوتر رفته؛ دوباره نگاه کن.'); // also a double tap: one card per request
    }
    $g = $num('g');
    if ($g < 0 || $g > ($s['st'] === 3 ? 3 : 1)) {
        return new WP_Error('move', 'این حدس را نمی‌شناسم.');
    }
    $r['state']               = kmpr_chd_guess($s, $g, 0, time() >= $s['until']);
    $r['players'][$k]['auto'] = false;
    $r['players'][$k]['miss'] = 0;
    return $r;
}

/** Friends can be invited to a table too (inc/accounts-friends.php). */
add_filter('kmpr_friends_invite_engines', fn($engines) => array_merge((array) $engines, array(KMPR_CHD)));

add_action('rest_api_init', function () {
    $route = function ($path, $method, $fn) {
        register_rest_route('kmpr/v1', '/games/' . KMPR_CHD . $path, array(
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
        return $room && $room['engine'] === KMPR_CHD && !in_array($room['status'], array('closed', 'expired'), true) ? $room : new WP_Error('no_room', 'میز پیدا نشد یا بسته شده است.');
    };

    foreach (array('' => false, '/quick' => true) as $path => $quick) {
        $route($path, 'POST', function ($req) use ($quick) {
            $game_id = (int) $req->get_param('game');
            if (kmpr_game_engine_for($game_id) !== KMPR_CHD) {
                return new WP_Error('engine', 'این بازی میز خال آخر ندارد.');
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
                foreach ((array) $wpdb->get_col($wpdb->prepare("SELECT code FROM {$t} WHERE status = 'waiting' AND is_public = 1 AND engine = %s AND game_id = %d AND seen0 > %d ORDER BY id ASC LIMIT 5", KMPR_CHD, $game_id, time() - 20)) as $code) { // phpcs:ignore
                    $room = kmpr_room_get($code);
                    $res  = $room ? kmpr_chd_join($room, $me) : null;
                    if ($res && !is_wp_error($res)) {
                        return $res;
                    }
                }
            }
            return kmpr_chd_create($game_id, $quick || $req->get_param('public'), $me);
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
        return is_wp_error($room) ? $room : kmpr_chd_join($room, $me);
    });

    $route('/(?P<code>[A-Za-z0-9]{6})/react', 'POST', function ($req) use ($find) {
        $room = $find($req);
        $r    = $req->get_param('r');
        $room = is_wp_error($room) ? $room : kmpr_chd_react($room, (string) ($req->get_header('x-room-token') ?: $req->get_param('token')), is_string($r) ? $r : '');
        return is_wp_error($room) ? $room : array('ok' => true, 're' => kmpr_chd_reactions($room), 'now' => time());
    });

    $turn = function ($req, $move) use ($find) {
        $room = $find($req);
        if (is_wp_error($room)) {
            return $room;
        }
        $token = (string) ($req->get_header('x-room-token') ?: $req->get_param('token'));
        $k     = kmpr_chd_me($room, $token);
        if ($k === null) {
            return new WP_Error('auth', 'تو سر این میز نیستی.');
        }
        $seen = kmpr_nq_seen_map($room['id']);
        $i    = $room['players'][$k]['i'];
        $away = max($seen[$i] ?? 0, (int) $room['players'][$k]['j']) <= time() - KMPR_CHD_AWAY;
        kmpr_nq_touch($room, $i, $seen);
        $new = kmpr_chd_mutate($room, $seen, function ($r) use ($move, $token, $seen, $away) {
            $k = kmpr_chd_me($r, $token); // the list may have changed meanwhile
            if ($k === null) {
                return new WP_Error('auth', 'تو سر این میز نیستی.');
            }
            $back = $away && !empty($r['state']['dl']) && $r['state']['turn'] === (int) $r['players'][$k]['seat'];
            if ($back) {
                $r['state']['dl'] = 0; // was away on their own turn: the time starts again
            }
            return $move ? kmpr_chd_act($r, $k, $move, $seen) : ($back ? $r : false);
        });
        if (is_wp_error($new)) {
            return $new;
        }
        $k = kmpr_chd_me($new, $token);
        if ($k === null) {
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => array());
        }
        if (!$move && (int) $req->get_param('v') === (int) $new['version']) {
            $on = array(false, false, false, false);
            foreach (kmpr_chd_here($new, $seen) as $p) {
                $on[$p['seat']] = true;
            }
            return array('ok' => true, 'changed' => false, 'v' => (int) $new['version'], 'online' => $on, 're' => kmpr_chd_reactions($new), 'now' => round(microtime(true), 3), 'seat' => (int) $new['players'][$k]['seat']);
        }
        return kmpr_chd_view($new, $k, $seen);
    };
    $route('/(?P<code>[A-Za-z0-9]{6})', 'GET', fn($req) => $turn($req, null));
    $route('/(?P<code>[A-Za-z0-9]{6})/leave', 'POST', fn($req) => $turn($req, array('a' => 'leave')));
    $route('/(?P<code>[A-Za-z0-9]{6})/move', 'POST', fn($req) => $turn($req, (array) $req->get_param('move') ?: array('a' => '')));
});
