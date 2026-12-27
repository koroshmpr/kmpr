<?php
/**
 * «پوکر پنج‌دست» (engine `panj-dast`) — online room handler, 2 seats, match to 1, 3 or 5 points.
 *
 * Rules = javascript/games/engines/panj-dast/rules.js (change both; panj-dast.test.js --rules compares them).
 * The server shuffles and deals. What a seat may not know (the rival's hand, the card he just drew, the card he burnt, the pack)
 * never leaves it: see kmpr_room_pd_view.
 *
 * State: pk = pack (the last one is the top) · h = hidden hands [seat 0, seat 1] · s = open slots [seat][0–3] · b = burnt card per
 * seat or null · dr = the card drawn for this turn (it already lies in the hand of `turn`) · dealer, turn, round · n = events so
 * far, `on` = the event that opened this round · last = { n, s: seat, c: card, k: 0–3 slot | 4 fire, y: way of putting it } ·
 * lr = the round that ended: { n, s, h, w: winner of each comparison (-1 = equal), c: [won, won], win: seat | -1, sc: score }.
 * A round begins with the drawing of its first card, so `h` of the seat to play always has six cards.
 *
 * Move: { c, k, y, n }. A move with an old `n` is refused, so nothing counts twice.
 * Time of a turn (own `tick`, shown by `clock` of createMatchUI): dl = end, tt = its length, slow, auto {s, n}.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PD_TIME = 40; // seconds of a turn …
const KMPR_PD_SLOW = 12; // … and for somebody who let the last one go by
const KMPR_PD_BURN = 4;
const KMPR_PD_BASE = 371293; // 13^5
const KMPR_PD_WAYS = 5; // ways of putting a card down (engines/panj-dast/air.js)

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['panj-dast'] = array(
        'init'       => 'kmpr_room_pd_init',
        'move'       => 'kmpr_room_pd_move',
        'view'       => 'kmpr_room_pd_view',
        'tick'       => 'kmpr_room_pd_tick',
        'concurrent' => true, // `n` of the move is compared instead of the version
        'react'      => true,
        'away'       => 120,
    );
    return $handlers;
});

/* ---------- rules ---------- */
/** Five cards → one number: larger = better, equal = equal. */
function kmpr_pd_value($a)
{
    $cnt   = array_fill(0, 13, 0);
    $mask  = 0;
    $suits = array();
    foreach ($a as $c) {
        $cnt[$c % 13]++;
        $mask |= 1 << ($c % 13);
        $suits[intdiv($c, 13)] = 1;
    }
    $flush = count($suits) === 1;
    $top   = $mask === 0b1000000001111 ? 3 : -1; // A 2 3 4 5
    for ($r = 12; $r > 3; $r--) {
        if ($mask === 0b11111 << ($r - 4)) {
            $top = $r;
        }
    }
    if ($top >= 0) {
        return ($flush ? 8 : 4) * KMPR_PD_BASE + $top;
    }
    $tie   = 0;
    $big   = max($cnt);
    $pairs = 0;
    for ($n = 4; $n > 0; $n--) {
        for ($r = 12; $r >= 0; $r--) {
            if ($cnt[$r] === $n) {
                $tie = $tie * 13 + $r;
                if ($n === 2) {
                    $pairs++;
                }
            }
        }
    }
    $kind = $big === 4 ? 7 : ($big === 3 ? ($pairs ? 6 : 3) : ($flush ? 5 : $pairs));
    return $kind * KMPR_PD_BASE + $tie;
}

/** The five comparisons: [winner of each (-1 = equal), won hands per seat, winner of the round or -1]. */
function kmpr_pd_outcome($s, $h)
{
    $w = array();
    $n = array(0, 0);
    for ($i = 0; $i < 5; $i++) {
        $d   = $i < 4 ? kmpr_pd_value($s[0][$i]) <=> kmpr_pd_value($s[1][$i]) : kmpr_pd_value($h[0]) <=> kmpr_pd_value($h[1]);
        $w[] = $d > 0 ? 0 : ($d < 0 ? 1 : -1);
        if ($d) {
            $n[$d > 0 ? 0 : 1]++;
        }
    }
    return array($w, $n, $n[0] === $n[1] ? -1 : ($n[0] > $n[1] ? 0 : 1));
}

function kmpr_pd_allowed($s, $seat, $c, $k)
{
    if ((int) $s['turn'] !== $seat || count($s['h'][$seat]) !== 6 || !in_array($c, $s['h'][$seat], true)) {
        return false;
    }
    return $k === KMPR_PD_BURN ? $s['b'][$seat] === null : $k >= 0 && $k < 4 && count($s['s'][$seat][$k]) < 5;
}

/** Worth of 0 to 5 cards on a slot (rules.js: worth). */
function kmpr_pd_worth($a)
{
    $n = count($a);
    if (!$n) {
        return 250;
    }
    $rank = array_map(fn($c) => $c % 13, $a);
    $high = max($rank);
    if ($n === 5) {
        $k = intdiv(kmpr_pd_value($a), KMPR_PD_BASE);
        return array(0, 24, 50, 62, 74, 82, 91, 97, 99)[$k] * 10 + ($k < 4 ? $high * 4 : $high);
    }
    $many = array_filter(array_count_values($rank), fn($x) => $x > 1);
    if ($many) {
        $k = max($many) === 4 ? 7 : (max($many) === 3 ? 3 : count($many));
        return array(0, 33, 56, 68, 0, 0, 0, 97)[$k] * 10 - $n * 12 + $high;
    }
    $flush = count(array_unique(array_map(fn($c) => intdiv($c, 13), $a))) === 1;
    $low   = array_map(fn($r) => $r === 12 ? -1 : $r, $rank);
    $near  = $high - min($rank) < 5 || max($low) - min($low) < 5;
    $open  = array(25, 25, 20, 13, 5)[$n];
    return max($flush ? array(0, 0, 11, 33, 55)[$n] : 0, $near ? array(0, 0, 8, 24, 44)[$n] : 0, $open) * 10 + ($flush && $near ? 40 : 0) + $high * 2;
}

/** A sensible move for a seat that let its time run out: [card, place] (rules.js: careful). */
function kmpr_pd_careful($s, $seat)
{
    $left = intdiv(count($s['pk']), 2);
    $was  = array_map('kmpr_pd_worth', $s['s'][$seat]);
    $best = null;
    foreach ($s['h'][$seat] as $c) {
        $rest = intdiv(kmpr_pd_worth(array_values(array_filter($s['h'][$seat], fn($x) => $x !== $c))) * 5, 10);
        for ($k = 0; $k <= KMPR_PD_BURN; $k++) {
            if (!kmpr_pd_allowed($s, $seat, $c, $k)) {
                continue;
            }
            $v = $k === KMPR_PD_BURN ? $rest - $left * 6 - ($left ? 60 : 0) : $rest + kmpr_pd_worth(array_merge($s['s'][$seat][$k], array($c))) - $was[$k];
            if ($best === null || $v > $best[2]) {
                $best = array($c, $k, $v);
            }
        }
    }
    return $best;
}

/* ---------- the match ---------- */
function kmpr_pd_pack()
{
    $p = range(0, 51);
    for ($i = 51; $i; $i--) {
        $j       = random_int(0, $i);
        $x       = $p[$i];
        $p[$i]   = $p[$j];
        $p[$j]   = $x;
    }
    return $p;
}

/** The next card of the pack goes to whoever has the turn. */
function kmpr_pd_draw($s)
{
    $s['dr']               = array_pop($s['pk']);
    $s['h'][$s['turn']][]  = $s['dr'];
    return $s;
}

function kmpr_pd_round($s, $dealer)
{
    $s['pk']     = kmpr_pd_pack();
    $s['h']      = array(array(), array());
    $s['s']      = array_fill(0, 2, array_fill(0, 4, array()));
    $s['b']      = array(null, null);
    $s['dealer'] = $dealer;
    $s['turn']   = 1 - $dealer;
    $s['on']     = $s['n'];
    for ($i = 0; $i < 10; $i++) {
        $s['h'][$i % 2 ? $dealer : 1 - $dealer][] = array_pop($s['pk']);
    }
    return kmpr_pd_draw($s);
}

/** Starts the time of the turn; $more = seconds the screens need to show what happened. */
function kmpr_pd_clock($s, $more)
{
    $s['tt'] = $s['slow'][$s['turn']] ? KMPR_PD_SLOW : KMPR_PD_TIME;
    $s['dl'] = time() + $more + $s['tt'];
    return $s;
}

function kmpr_room_pd_init($opts, $prev = null)
{
    $target = (int) ($opts['target'] ?? 1);
    $s      = kmpr_pd_round(array(
        'n'      => 1,
        'round'  => 1,
        'target' => in_array($target, array(1, 3, 5), true) ? $target : 1,
        'score'  => array(0, 0),
        'last'   => null,
        'lr'     => null,
        'winner' => null,
        'over'   => false,
        'slow'   => array(false, false),
        'auto'   => array('s' => 0, 'n' => 0),
        'series' => $prev['series'] ?? array(0, 0, 0),
    ), isset($prev['dealer']) ? 1 - (int) $prev['dealer'] : random_int(0, 1));
    return kmpr_pd_clock($s, 7);
}

function kmpr_pd_put($s, $seat, $c, $k, $way)
{
    $s['n']++;
    $s['h'][$seat] = array_values(array_filter($s['h'][$seat], fn($x) => $x !== $c));
    if ($k === KMPR_PD_BURN) {
        $s['b'][$seat] = $c;
    } else {
        $s['s'][$seat][$k][] = $c;
    }
    $s['last'] = array('n' => $s['n'], 's' => $seat, 'c' => $c, 'k' => $k, 'y' => $way);
    if ($s['pk']) {
        $s['turn'] = 1 - $seat;
        return kmpr_pd_clock(kmpr_pd_draw($s), $k === KMPR_PD_BURN ? 5 : 2);
    }
    // the pack is empty: 26 cards each are placed
    list($w, $n, $win) = kmpr_pd_outcome($s['s'], $s['h']);
    if ($win >= 0) {
        $s['score'][$win]++;
    }
    $s['lr'] = array('n' => $s['n'], 's' => $s['s'], 'h' => $s['h'], 'w' => $w, 'c' => $n, 'win' => $win, 'sc' => $s['score']);
    $s['dr'] = null;
    if ($win >= 0 && $s['score'][$win] >= $s['target']) {
        $s['over']   = true;
        $s['winner'] = $win;
        $s['series'][$win]++;
        unset($s['dl']);
        return $s;
    }
    $s['round']++;
    return kmpr_pd_clock(kmpr_pd_round($s, 1 - (int) $s['dealer']), 24);
}

function kmpr_room_pd_move($s, $seat, $move)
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
    $c = is_numeric($move['c'] ?? null) ? (int) $move['c'] : -1;
    $k = is_numeric($move['k'] ?? null) ? (int) $move['k'] : -1;
    if (!kmpr_pd_allowed($s, $seat, $c, $k)) {
        return new WP_Error('move', $k === KMPR_PD_BURN && $s['b'][$seat] !== null ? 'در این دست یک کارت سوزانده‌ای.' : 'این کارت اینجا جا ندارد.');
    }
    $way              = is_numeric($move['y'] ?? null) ? (int) $move['y'] : 0;
    $s['slow'][$seat] = false;
    return kmpr_pd_put($s, $seat, $c, $k, $way >= 0 && $way < KMPR_PD_WAYS ? $way : 0);
}

/** Time is up: a careful card is put for the seat. null = nothing to do. */
function kmpr_room_pd_tick($s)
{
    if (!empty($s['over']) || time() <= (int) ($s['dl'] ?? 0)) {
        return null;
    }
    $seat             = (int) $s['turn'];
    $m                = kmpr_pd_careful($s, $seat);
    $s['slow'][$seat] = true;
    $s['auto']        = array('s' => $seat, 'n' => (int) $s['auto']['n'] + 1);
    return kmpr_pd_put($s, $seat, $m[0], $m[1], 0);
}

/** What a seat sees: numbers instead of the rival's hand and the pack; of a burnt card only that there is one. */
function kmpr_room_pd_view($s, $seat)
{
    $he           = 1 - $seat;
    $s['pk']      = count($s['pk']);
    $s['h'][$he]  = count($s['h'][$he]);
    $s['b'][$he]  = $s['b'][$he] !== null;
    if ((int) $s['turn'] !== $seat) {
        $s['dr'] = null;
    }
    if ($s['last'] && $s['last']['k'] === KMPR_PD_BURN && (int) $s['last']['s'] === $he) {
        $s['last']['c'] = null;
    }
    return $s;
}
