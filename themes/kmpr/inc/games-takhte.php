<?php
/**
 * «تخته‌نرد» (engine `takhte`) — online room handler, 2 seats, match to 1, 3 or 5 points.
 *
 * Rules = javascript/games/engines/takhte-rules.js (change both; takhte.test.js --rules compares them).
 * The server throws every die at the moment it is asked for, and accepts a turn only as a whole legal play:
 * as many dice as possible, the larger one when only one of two fits. A win is one point, a mars (the loser bore
 * nothing off) two. Nothing in the state is secret.
 *
 * State: b = 52 numbers, 26 per seat, each seen from that seat: 0 = borne off, 1–24 = points (1–6 = own home), 25 = bar;
 * point i of one seat is point 25 − i of the other · ph = roll | move · dice (four equal ones for a double) · open = the two
 * dice of the opening throw [seat 0, seat 1] · n = events so far, `on` = the event that opened this hand ·
 * last = the turn that ended: { n, s, b: board before, d: dice, m: [[from, die], …] (empty = no legal move), w: points won, 0 = plays on, h: [score] }.
 * Every page tells the same story from `last`, also when it missed a poll.
 *
 * Moves: { a: roll, n } · { a: play, m: [[from, die], …], n }. A move with an old `n` is refused, so nothing counts twice.
 * Time of a turn (own `tick`, shown by `clock` of createMatchUI): dl = end, tt = its length, slow, auto {s, n}. Throwing late only
 * means that the dice fall by themselves; moving late plays a careful turn for the seat, and the next times are short.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_TK_ROLL = 20; // seconds to throw the dice …
const KMPR_TK_MOVE = 50; // … and to move
const KMPR_TK_SLOW = array(4, 10); // the same for somebody who let the last turn go by

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['takhte'] = array(
        'init'       => 'kmpr_room_tk_init',
        'move'       => 'kmpr_room_tk_move',
        'view'       => null,
        'tick'       => 'kmpr_room_tk_tick',
        'concurrent' => true, // `n` of the move is compared instead of the version
        'react'      => true,
        'away'       => 120,
    );
    return $handlers;
});

/* ---------- rules: a position is a string of 52 bytes, so it is its own key ---------- */
function kmpr_tk_start()
{
    $h = array_fill(0, 26, 0);
    $h[24] = 2;
    $h[13] = 5;
    $h[8]  = 3;
    $h[6]  = 5;
    return array_merge($h, $h);
}

function kmpr_tk_pack($b)
{
    return pack('C*', ...array_map('intval', $b));
}

/** Where one checker lands with one die, or -1 when that is not allowed. */
function kmpr_tk_dest($b, $s, $from, $d)
{
    $o = $s * 26;
    if ($from < 1 || $from > 25 || $b[$o + $from] === "\0" || ($from < 25 && $b[$o + 25] !== "\0")) {
        return -1;
    }
    $to = $from - $d;
    if ($to > 0) {
        return ord($b[(1 - $s) * 26 + 25 - $to]) > 1 ? -1 : $to;
    }
    for ($i = 25; $i > 6; $i--) {
        if ($b[$o + $i] !== "\0") {
            return -1;
        }
    }
    if ($to < 0) {
        for ($i = $from + 1; $i < 7; $i++) {
            if ($b[$o + $i] !== "\0") {
                return -1;
            }
        }
    }
    return 0;
}

function kmpr_tk_apply($b, $s, $from, $d)
{
    $to = max(0, $from - $d);
    $o  = $s * 26;
    $b[$o + $from] = chr(ord($b[$o + $from]) - 1);
    $b[$o + $to]   = chr(ord($b[$o + $to]) + 1);
    if ($to) {
        $q = (1 - $s) * 26;
        if ($b[$q + 25 - $to] === "\1") {
            $b[$q + 25 - $to] = "\0";
            $b[$q + 25]       = chr(ord($b[$q + 25]) + 1);
        }
    }
    return $b;
}

/** Every different end of a turn: [length of a play, [position => play]]. Length 0 = no legal move. */
function kmpr_tk_plays($b, $s, $dice)
{
    $run = function ($order) use ($b, $s) {
        $level = array($b => array());
        $n     = 0;
        foreach ($order as $d) {
            $next = array();
            foreach ($level as $p => $m) {
                $p = (string) $p;
                for ($i = 25; $i; $i--) {
                    if (kmpr_tk_dest($p, $s, $i, $d) < 0) {
                        continue;
                    }
                    $x = kmpr_tk_apply($p, $s, $i, $d);
                    if (!isset($next[$x])) {
                        $next[$x] = array_merge($m, array(array($i, $d)));
                    }
                }
            }
            if (!$next) {
                break;
            }
            $level = $next;
            $n++;
        }
        return array($n, $level);
    };
    if (count($dice) !== 2 || $dice[0] === $dice[1]) {
        return $run($dice);
    }
    $x = $run(array(max($dice), min($dice)));
    $y = $run(array(min($dice), max($dice)));
    if ($x[0] !== $y[0] || $x[0] < 2) {
        return $x[0] >= $y[0] ? $x : $y; // one playable die: the larger one
    }
    return array($x[0], $x[1] + $y[1]);
}

/** Points of a win for seat $s: 0 = not finished, 1 = win, 2 = mars. */
function kmpr_tk_outcome($b, $s)
{
    return ord($b[$s * 26]) < 15 ? 0 : ($b[(1 - $s) * 26] === "\0" ? 2 : 1);
}

/* ---------- the match ---------- */
function kmpr_tk_throw()
{
    $a = random_int(1, 6);
    $b = random_int(1, 6);
    return $a === $b ? array($a, $a, $a, $a) : array(max($a, $b), min($a, $b));
}

/** A new hand: one die each, the larger one begins and plays both. */
function kmpr_tk_hand($s)
{
    do {
        $open = array(random_int(1, 6), random_int(1, 6));
    } while ($open[0] === $open[1]);
    $s['b']    = kmpr_tk_start();
    $s['open'] = $open;
    $s['on']   = $s['n'];
    $s['turn'] = $open[0] > $open[1] ? 0 : 1;
    $s['ph']   = 'move'; // the opening throw always has a legal move
    $s['dice'] = array(max($open), min($open));
    return $s;
}

function kmpr_room_tk_init($opts, $prev = null)
{
    $target = (int) ($opts['target'] ?? 1);
    $s      = kmpr_tk_hand(array(
        'n'      => 1,
        'target' => in_array($target, array(1, 3, 5), true) ? $target : 1,
        'score'  => array(0, 0),
        'last'   => null,
        'winner' => null,
        'over'   => false,
        'slow'   => array(false, false),
        'auto'   => array('s' => 0, 'n' => 0),
        'series' => $prev['series'] ?? array(0, 0, 0),
    ));
    return kmpr_tk_clock($s, 6);
}

/** Starts the time of the next step; $more = seconds the screens need to show what happened. */
function kmpr_tk_clock($s, $more)
{
    $k       = $s['ph'] === 'roll' ? 0 : 1;
    $s['tt'] = $s['slow'][$s['turn']] ? KMPR_TK_SLOW[$k] : ($k ? KMPR_TK_MOVE : KMPR_TK_ROLL);
    $s['dl'] = time() + $more + $s['tt'];
    return $s;
}

function kmpr_tk_roll($s)
{
    $seat      = (int) $s['turn'];
    $s['dice'] = kmpr_tk_throw();
    $s['n']++;
    if (!kmpr_tk_plays(kmpr_tk_pack($s['b']), $seat, $s['dice'])[0]) {
        return kmpr_tk_end($s, $seat, kmpr_tk_pack($s['b']), array());
    }
    $s['ph'] = 'move';
    return kmpr_tk_clock($s, 1);
}

/** The turn of $seat is over: $b = the position after $play. */
function kmpr_tk_end($s, $seat, $b, $play)
{
    $w = kmpr_tk_outcome($b, $seat);
    $s['score'][$seat] += $w;
    $s['last'] = array('n' => $s['n'], 's' => $seat, 'b' => $s['b'], 'd' => $s['dice'], 'm' => $play, 'w' => $w, 'h' => $s['score']);
    $s['b']    = array_values(unpack('C*', $b));
    $s['dice'] = array();
    if ($w && $s['score'][$seat] >= $s['target']) {
        $s['over']   = true;
        $s['winner'] = $seat;
        $s['series'][$seat]++;
        unset($s['dl']);
        return $s;
    }
    if ($w) {
        return kmpr_tk_clock(kmpr_tk_hand($s), 12);
    }
    $s['turn'] = 1 - $seat;
    $s['ph']   = 'roll';
    return kmpr_tk_clock($s, $play ? 1 + intdiv(count($play) + 1, 2) : 3);
}

/** null when the play is not allowed, else the position after it. */
function kmpr_tk_check($s, $seat, $play)
{
    $b    = kmpr_tk_pack($s['b']);
    $all  = kmpr_tk_plays($b, $seat, $s['dice']);
    $left = $s['dice'];
    if (count($play) !== $all[0]) {
        return null;
    }
    foreach ($play as $m) {
        $k = array_search($m[1], $left, true);
        if ($k === false || kmpr_tk_dest($b, $seat, $m[0], $m[1]) < 0) {
            return null;
        }
        unset($left[$k]);
        $b = kmpr_tk_apply($b, $seat, $m[0], $m[1]);
    }
    return isset($all[1][$b]) ? $b : null;
}

function kmpr_room_tk_move($s, $seat, $move)
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    if ((int) ($move['n'] ?? -1) !== (int) $s['n']) {
        return new WP_Error('stale', 'وضعیت بازی تغییر کرده؛ دوباره تلاش کنید.');
    }
    if ((int) $s['turn'] !== $seat) {
        return new WP_Error('turn', 'نوبت حریف است.');
    }
    $a = (string) ($move['a'] ?? '');
    if ($a === 'roll' && $s['ph'] === 'roll') {
        $s['slow'][$seat] = false;
        return kmpr_tk_roll($s);
    }
    if ($a !== 'play' || $s['ph'] !== 'move') {
        return new WP_Error('move', $s['ph'] === 'roll' ? 'اول تاس بریز.' : 'حرکت نامعتبر.');
    }
    $play = array();
    foreach (array_slice(array_values((array) ($move['m'] ?? array())), 0, 4) as $m) {
        $m      = array_values((array) $m);
        $play[] = array((int) ($m[0] ?? 0), (int) ($m[1] ?? 0));
    }
    $b = kmpr_tk_check($s, $seat, $play);
    if ($b === null) {
        return new WP_Error('move', 'این حرکت با این تاس‌ها درست نیست.');
    }
    $s['slow'][$seat] = false;
    $s['n']++;
    return kmpr_tk_end($s, $seat, $b, $play);
}

/** Time is up: the dice fall by themselves, or a careful turn is played. null = nothing to do. */
function kmpr_room_tk_tick($s)
{
    if (!empty($s['over']) || time() <= (int) ($s['dl'] ?? 0)) {
        return null;
    }
    if ($s['ph'] === 'roll') {
        return kmpr_tk_roll($s);
    }
    $seat = (int) $s['turn'];
    $play = kmpr_tk_bot($s, $seat);
    $b    = kmpr_tk_check($s, $seat, $play);
    if ($b === null) {
        return null;
    }
    $s['slow'][$seat] = true;
    $s['auto']        = array('s' => $seat, 'n' => (int) $s['auto']['n'] + 1);
    $s['n']++;
    return kmpr_tk_end($s, $seat, $b, $play);
}

/** A careful turn: ahead in the race, points instead of single checkers, hits when they come. */
function kmpr_tk_bot($s, $seat)
{
    $best = array(-INF, array());
    foreach (kmpr_tk_plays(kmpr_tk_pack($s['b']), $seat, $s['dice'])[1] as $b => $play) {
        $v = kmpr_tk_value(array_values(unpack('C*', (string) $b)), $seat);
        if ($v > $best[0]) {
            $best = array($v, $play);
        }
    }
    return $best[1];
}

function kmpr_tk_value($b, $seat)
{
    $me  = array_slice($b, $seat * 26, 26);
    $he  = array_slice($b, (1 - $seat) * 26, 26);
    $v   = $me[0] * 14 + $he[25] * 7;
    $far = 0; // his last checker, seen from him
    for ($i = 1; $i < 26; $i++) {
        $v += $i * ($he[$i] - $me[$i]);
        if ($he[$i]) {
            $far = $i;
        }
    }
    $run = 0;
    for ($i = 1; $i < 25; $i++) {
        $n = $me[$i];
        if ($n > 1) {
            $run++;
            $v += ($i > 2 && $i < 9 ? 5 : 1) + ($i > 17 && $i < 23 ? 3 : 0) + ($run > 2 ? 3 : 0) - max(0, $n - 4) * 1.5;
            continue;
        }
        $run = 0;
        if ($n !== 1 || $far <= 25 - $i) {
            continue; // nobody can hit it any more
        }
        $shots = 0;
        for ($d = 1; $d <= 12 && 25 - $i + $d < 26; $d++) {
            $shots += $he[25 - $i + $d] ? ($d < 7 ? 10 + $d : 4) : 0;
        }
        $v -= min(30, $shots) / 36 * (25 - $i + 9);
    }
    return $v;
}
