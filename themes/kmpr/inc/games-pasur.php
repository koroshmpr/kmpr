<?php
/**
 * «پاسور» (چهاربرگ, engine `pasur`) — online room handler, 2 seats.
 *
 * MIRROR of javascript/games/engines/pasur-rules.js: same constants, same order of the capture sets, same state. A change
 * here is a change there; tools/game-qc/new-games/pasur.test.js --rules replays hundreds of games of this file in JS.
 *
 * Card = suit * 13 + rank · suits 0 پیک, 1 دل, 2 خاج, 3 خشت · ranks 0–8 = 2–10, 9 سرباز, 10 بی‌بی, 11 شاه, 12 آس.
 * The deck is shuffled here (random_int). kmpr_room_pasur_view() is all a seat gets: its own cards, the open table, counts.
 * The other hand, the pile and its order never leave the server (a request without a seat token gets no state of the hand).
 *
 * Move: {c: card, t: [table cards it takes]} — `t` must be exactly one of the possible sets, or empty when there is none.
 * Room option `best_of`: 1 = one hand (default, also for random rivals), 62 = first to 62.
 *
 * Time: `dl` = when the turn ends. Then kmpr_ps_bot() plays for the late one, with what that player can know (`ev.a`);
 * somebody who was late last time (`slow`) gets KMPR_PS_SLOW until the next own move.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PS_TIME  = 40; // seconds for one card, then the bot plays it
const KMPR_PS_SLOW  = 12;
const KMPR_PS_MAKE  = 11; // a number card and what it takes make eleven
const KMPR_PS_CARDS = 4;
const KMPR_PS_DEALS = 6;
const KMPR_PS_FULL  = 62;
const KMPR_PS_PTS   = array('clubs' => 7, 'c2' => 2, 'd10' => 3, 'ace' => 1, 'jack' => 1, 'sur' => 5);
const KMPR_PS_CLUBS = 7;  // this many clubs win the clubs
const KMPR_PS_J     = 9;
const KMPR_PS_Q     = 10;
const KMPR_PS_K     = 11;
const KMPR_PS_A     = 12;
const KMPR_PS_CLUB  = 2;
const KMPR_PS_C2    = 26; // دو خاج
const KMPR_PS_D10   = 47; // ده خشت

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['pasur'] = array(
        'init' => fn($opts, $prev = null) => kmpr_ps_clock(kmpr_room_pasur_init($opts, $prev), 8),
        'move' => 'kmpr_room_pasur_play',
        'view' => fn($s, $seat) => kmpr_room_pasur_view($s, $seat) + array('dl' => $s['dl'] ?? 0),
        'tick' => 'kmpr_room_pasur_tick',
        'away' => 60,
        'react' => true,
    );
    return $handlers;
});

/** Number value: ace 1, 2–10; 0 for a picture. */
function kmpr_ps_value($c)
{
    $r = $c % 13;
    return $r === KMPR_PS_A ? 1 : ($r < KMPR_PS_J ? $r + 2 : 0);
}

/** Every set of table cards that $c can take (empty list → it stays on the table). */
function kmpr_ps_options($c, $table)
{
    $r = $c % 13;
    if ($r === KMPR_PS_J) {
        $all = array_values(array_filter($table, fn($x) => $x % 13 !== KMPR_PS_Q && $x % 13 !== KMPR_PS_K));
        return $all ? array($all) : array();
    }
    if ($r === KMPR_PS_Q || $r === KMPR_PS_K) {
        return array_map(fn($x) => array($x), array_values(array_filter($table, fn($x) => $x % 13 === $r)));
    }
    $nums = array_values(array_filter($table, 'kmpr_ps_value'));
    $out  = array();
    $walk = function ($i, $left, $set) use (&$walk, &$out, $nums) {
        if (!$left) {
            $out[] = $set;
            return;
        }
        for ($k = $i, $n = count($nums); $k < $n; $k++) {
            $v = kmpr_ps_value($nums[$k]);
            if ($v <= $left) {
                $walk($k + 1, $left - $v, array_merge($set, array($nums[$k])));
            }
        }
    };
    $walk(0, KMPR_PS_MAKE - kmpr_ps_value($c), array());
    return $out;
}

function kmpr_ps_deck()
{
    $d = range(0, 51);
    for ($i = 51; $i > 0; $i--) {
        $j = random_int(0, $i);
        list($d[$i], $d[$j]) = array($d[$j], $d[$i]);
    }
    return $d;
}

/** Fresh deck on the table: the first four cards that are not jacks lie open, a jack goes under the pile. */
function kmpr_ps_deal_hand($s, $deck)
{
    $table = array();
    $back  = array();
    while (count($table) < KMPR_PS_CARDS) {
        $c = array_shift($deck);
        if ($c % 13 === KMPR_PS_J) {
            $back[] = $c;
        } else {
            $table[] = $c;
        }
    }
    $s['table'] = $table;
    $s['pile']  = array_merge($deck, $back);
    $s['won']   = array(array(), array());
    $s['sur']   = array(0, 0);
    $s['last']  = -1;
    $s['deal']  = 0;
    $s['turn']  = 1 - $s['dealer'];
    return kmpr_ps_deal_cards($s);
}

function kmpr_ps_deal_cards($s)
{
    $d = $s['dealer'];
    $s['hands'][1 - $d] = array_splice($s['pile'], 0, KMPR_PS_CARDS);
    $s['hands'][$d]     = array_splice($s['pile'], 0, KMPR_PS_CARDS);
    $s['deal']++;
    return $s;
}

function kmpr_room_pasur_init($opts, $prev = null)
{
    $first = $prev ? 1 - (int) $prev['first'] : random_int(0, 1);
    return kmpr_ps_deal_hand(array(
        'len'    => (int) ($opts['best_of'] ?? 1) === KMPR_PS_FULL ? KMPR_PS_FULL : 1,
        'm'      => $prev ? (int) $prev['m'] + 1 : 1, // match number in this room
        'hand'   => 1,
        'first'  => $first,
        'dealer' => $first,
        'turn'   => 1 - $first,
        'deal'   => 0,
        'pile'   => array(),
        'hands'  => array(array(), array()),
        'table'  => array(),
        'won'    => array(array(), array()),
        'sur'    => array(0, 0),
        'last'   => -1,
        'pts'    => array(0, 0),
        'n'      => 0,
        'ev'     => null,
        'res'    => null,
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
    ), kmpr_ps_deck());
}

/** [clubs, 2♣, 10♦, aces, jacks, surs, points] of one side. */
function kmpr_ps_count($won, $sur)
{
    $clubs = count(array_filter($won, fn($c) => intdiv($c, 13) === KMPR_PS_CLUB));
    $c2    = in_array(KMPR_PS_C2, $won, true) ? 1 : 0;
    $d10   = in_array(KMPR_PS_D10, $won, true) ? 1 : 0;
    $ace   = count(array_filter($won, fn($c) => $c % 13 === KMPR_PS_A));
    $jack  = count(array_filter($won, fn($c) => $c % 13 === KMPR_PS_J));
    $p     = KMPR_PS_PTS;
    return array($clubs, $c2, $d10, $ace, $jack, $sur, ($clubs >= KMPR_PS_CLUBS ? $p['clubs'] : 0) + $c2 * $p['c2'] + $d10 * $p['d10'] + $ace * $p['ace'] + $jack * $p['jack'] + $sur * $p['sur']);
}

function kmpr_room_pasur_move($s, $seat, $move)
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'بازی تمام شده است.');
    }
    if ((int) $s['turn'] !== $seat) {
        return new WP_Error('turn', 'نوبت حریف است.');
    }
    $c = isset($move['c']) && is_numeric($move['c']) ? (int) $move['c'] : -1;
    if (!in_array($c, $s['hands'][$seat], true)) {
        return new WP_Error('card', 'این کارت در دستت نیست.');
    }
    $t    = array_map(fn($x) => is_numeric($x) ? (int) $x : -1, array_slice(array_values((array) ($move['t'] ?? array())), 0, 52));
    $take = kmpr_ps_options($c, $s['table']);
    sort($t);
    if ($take) {
        $hit = null;
        foreach ($take as $o) {
            $x = $o;
            sort($x);
            if ($x === $t) {
                $hit = $o;
                break;
            }
        }
        if ($hit === null) {
            return new WP_Error('take', count($take) > 1 ? 'یکی از دسته‌های یازده را انتخاب کن.' : 'این کارت باید از زمین بردارد.');
        }
        $take = $hit;
    } elseif ($t) {
        return new WP_Error('take', 'با این کارت نمی‌شود آن‌ها را برداشت.');
    }
    $s['hands'][$seat] = array_values(array_diff($s['hands'][$seat], array($c)));
    $sur               = false;
    if ($take) {
        $s['table']      = array_values(array_diff($s['table'], $take));
        $s['won'][$seat] = array_merge($s['won'][$seat], array($c), $take);
        $s['last']       = $seat;
        $sur             = !$s['table'] && $c % 13 !== KMPR_PS_J && $s['deal'] < KMPR_PS_DEALS;
        if ($sur) {
            $s['sur'][$seat]++;
        }
    } else {
        $s['table'][] = $c;
    }
    $s['n']++;
    $s['ev']   = array('n' => $s['n'], 'h' => $s['hand'], 'd' => $s['deal'], 's' => $seat, 'c' => $c, 't' => $take, 'sur' => $sur);
    $s['turn'] = 1 - $seat;
    if ($s['hands'][0] || $s['hands'][1]) {
        return $s;
    }
    return $s['pile'] ? kmpr_ps_deal_cards($s) : kmpr_ps_end_hand($s);
}

/** Leftover cards to the last capture, points, then the next hand or the end of the match. */
function kmpr_ps_end_hand($s)
{
    $left = $s['table'];
    if ($s['last'] >= 0) {
        $s['won'][$s['last']] = array_merge($s['won'][$s['last']], $left);
    }
    $r = array();
    foreach (array(0, 1) as $x) {
        $r[$x]          = kmpr_ps_count($s['won'][$x], $s['sur'][$x]);
        $s['pts'][$x]  += $r[$x][6];
    }
    $s['res']   = array('h' => $s['hand'], 'ev' => $s['ev'], 'left' => $left, 'to' => $s['last'], 'r' => $r, 'pts' => $s['pts']);
    $s['table'] = array();
    list($a, $b) = $s['pts'];
    if ($a !== $b && ($s['len'] !== KMPR_PS_FULL || max($a, $b) >= KMPR_PS_FULL)) {
        $s['over']   = true;
        $s['winner'] = $a > $b ? 0 : 1;
        $s['series'][$s['winner']]++;
        return $s;
    }
    $s['hand']++;
    $s['dealer'] = 1 - $s['dealer'];
    return kmpr_ps_deal_hand($s, kmpr_ps_deck());
}

/** What one seat may know: never the other hand, the pile or its order. */
function kmpr_room_pasur_view($s, $seat)
{
    $clubs = fn($w) => count(array_filter($w, fn($c) => intdiv($c, 13) === KMPR_PS_CLUB));
    return array(
        'len'     => $s['len'],
        'm'       => $s['m'],
        'hand'    => $s['hand'],
        'dealer'  => $s['dealer'],
        'turn'    => $s['turn'],
        'deal'    => $s['deal'],
        'pile'    => count($s['pile']),
        'me'      => $s['hands'][$seat],
        'opp'     => count($s['hands'][1 - $seat]),
        'table'   => $s['table'],
        'got'     => array_map('count', $s['won']),
        'clubs'   => array_map($clubs, $s['won']),
        'sur'     => $s['sur'],
        'last'    => $s['last'],
        'pts'     => $s['pts'],
        'n'       => $s['n'],
        'ev'      => $s['ev'],
        'res'     => $s['res'],
        'winner'  => $s['winner'],
        'over'    => $s['over'],
        'forfeit' => $s['forfeit'] ?? null,
        'series'  => $s['series'],
    );
}

/* =========================================================================
 * Time of a turn
 * ====================================================================== */
/** Starts the time of whoever is next; $more = seconds the screen still needs to show what just happened. */
function kmpr_ps_clock($s, $more)
{
    $s['slow'] = $s['slow'] ?? array(false, false);
    $s['dl']   = time() + $more + ($s['slow'][$s['turn']] ? KMPR_PS_SLOW : KMPR_PS_TIME);
    return $s;
}

/** Seconds of show between two states: a card, a new deal, the points of a hand (they are read first). */
function kmpr_ps_show($was, $s)
{
    return $s['hand'] !== $was['hand'] ? 25 : ($s['deal'] !== $was['deal'] ? 5 : 3);
}

function kmpr_room_pasur_play($s, $seat, $move)
{
    $n = kmpr_room_pasur_move($s, $seat, $move);
    if (is_wp_error($n)) {
        return $n;
    }
    $n['slow'][$seat] = false;
    $n['slow']       += array(false, false);
    return kmpr_ps_clock($n, kmpr_ps_show($s, $n));
}

/** Called by the generic rooms on every look: the new state when the time is up, else null. */
function kmpr_room_pasur_tick($s)
{
    if (!empty($s['over'])) {
        return null;
    }
    if (!isset($s['dl'])) {
        return kmpr_ps_clock($s, 5); // a room from before the clock
    }
    if (time() <= (int) $s['dl']) {
        return null;
    }
    $seat = (int) $s['turn'];
    $n    = kmpr_room_pasur_move($s, $seat, kmpr_ps_bot($s, $seat));
    if (is_wp_error($n)) {
        return null;
    }
    $n['slow'][$seat] = true;
    $n['ev']['a']     = true; // the time played this card
    if ($n['res'] && $n['res']['ev']['n'] === $n['ev']['n']) {
        $n['res']['ev'] = $n['ev'];
    }
    return kmpr_ps_clock($n, kmpr_ps_show($s, $n));
}

/* The bot: `careful` and `solve` of pasur-rules.js. It never looks at the other hand or the pile. */
function kmpr_ps_worth($c, $open)
{
    $r = $c % 13;
    return ($c === KMPR_PS_C2 ? 2 : ($c === KMPR_PS_D10 ? 3 : ($r === KMPR_PS_A || $r === KMPR_PS_J ? 1 : 0))) + ($open && intdiv($c, 13) === KMPR_PS_CLUB ? 0.95 : 0) + 0.04;
}

/** What card $c brings when it takes $t from $table. */
function kmpr_ps_gain($table, $c, $t, $open, $last)
{
    if (!$t) {
        return 0;
    }
    $sum = kmpr_ps_worth($c, $open);
    foreach ($t as $x) {
        $sum += kmpr_ps_worth($x, $open);
    }
    return $sum + (count($t) === count($table) && $c % 13 !== KMPR_PS_J && !$last ? KMPR_PS_PTS['sur'] : 0);
}

/** What the other one can expect from $table when each of $pool is in a hand of $n cards with the same chance. */
function kmpr_ps_threat($table, $pool, $n, $open, $last)
{
    if (!$pool || !$n || !$table) {
        return 0;
    }
    $g = array();
    foreach ($pool as $c) {
        $best = 0;
        foreach (kmpr_ps_options($c, $table) as $t) {
            $best = max($best, kmpr_ps_gain($table, $c, $t, $open, $last));
        }
        $g[] = $best;
    }
    rsort($g);
    $none = 1;
    $e    = 0;
    foreach ($g as $i => $v) {
        if ($v <= 0 || $none <= 0.01) {
            break;
        }
        $p     = min(1, $n / (count($g) - $i));
        $e    += $none * $p * $v;
        $none *= 1 - $p;
    }
    return $e;
}

function kmpr_ps_moves($hand, $table)
{
    $out = array();
    foreach ($hand as $c) {
        foreach (kmpr_ps_options($c, $table) ?: array(array()) as $t) {
            $out[] = array('c' => $c, 't' => $t);
        }
    }
    return $out;
}

/** The last deal is open to whoever counted: read to the end. $x = h (hands), w (piles), t (table), sur, last. */
function kmpr_ps_solve($x, $who, $a, $b)
{
    if (!$x['h'][0] && !$x['h'][1]) {
        if ($x['last'] >= 0) {
            $x['w'][$x['last']] = array_merge($x['w'][$x['last']], $x['t']);
        }
        return array(kmpr_ps_count($x['w'][0], $x['sur'][0])[6] - kmpr_ps_count($x['w'][1], $x['sur'][1])[6], null);
    }
    $best = null;
    foreach (kmpr_ps_moves($x['h'][$who], $x['t']) as $m) {
        $y            = $x;
        $y['h'][$who] = array_values(array_diff($x['h'][$who], array($m['c'])));
        if ($m['t']) {
            $y['t']       = array_values(array_diff($x['t'], $m['t']));
            $y['w'][$who] = array_merge($x['w'][$who], array($m['c']), $m['t']);
            $y['last']    = $who;
        } else {
            $y['t'][] = $m['c'];
        }
        $v = kmpr_ps_solve($y, 1 - $who, $a, $b)[0];
        if ($best === null || ($who ? $v < $best[0] : $v > $best[0])) {
            $best = array($v, $m);
        }
        if ($who) {
            $b = min($b, $v);
        } else {
            $a = max($a, $v);
        }
        if ($a >= $b) {
            break;
        }
    }
    return $best;
}

/** A sensible card for $seat: array('c' => card, 't' => what it takes). */
function kmpr_ps_bot($s, $seat)
{
    $hand  = $s['hands'][$seat];
    $table = $s['table'];
    $moves = kmpr_ps_moves($hand, $table);
    if (count($moves) === 1) {
        return $moves[0];
    }
    $mine = $s['won'][$seat];
    $his  = $s['won'][1 - $seat];
    $n    = count($s['hands'][1 - $seat]); // how many, not which
    $last = $s['deal'] >= KMPR_PS_DEALS;
    $pool = array_values(array_diff(range(0, 51), $hand, $table, $mine, $his));
    if ($last && count($pool) === $n) {
        return kmpr_ps_solve(array('h' => array($hand, $pool), 'w' => array($mine, $his), 't' => $table, 'sur' => array($s['sur'][$seat], $s['sur'][1 - $seat]), 'last' => $s['last'] < 0 ? -1 : ($s['last'] === $seat ? 0 : 1)), 0, -999, 999)[1];
    }
    $clubs = fn($w) => count(array_filter($w, fn($c) => intdiv($c, 13) === KMPR_PS_CLUB));
    $open  = $clubs($mine) < KMPR_PS_CLUBS && $clubs($his) < KMPR_PS_CLUBS;
    $best  = null;
    $top   = -INF;
    foreach ($moves as $m) {
        $left  = $m['t'] ? array_values(array_diff($table, $m['t'])) : array_merge($table, array($m['c']));
        $score = kmpr_ps_gain($table, $m['c'], $m['t'], $open, $last) - 0.8 * kmpr_ps_threat($left, $pool, $n, $open, $last);
        if ($m['c'] % 13 === KMPR_PS_J) {
            $score -= $m['t'] ? ($last ? 0 : 0.9) : 1.5; // a jack is worth keeping for a full table
        }
        if ($score > $top) {
            $top  = $score;
            $best = $m;
        }
    }
    return $best;
}
