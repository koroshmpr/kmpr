<?php
/**
 * «پاسور» (چهاربرگ, engine `pasur`) for 2, 3 or 4 — rules, bot, and the online room for two. Tables of three and four:
 * games-pasur-table.php.
 *
 * MIRROR of javascript/games/engines/pasur-rules.js: same constants, same order of the capture sets, same state. A change
 * here is a change there; tools/game-qc/new-games/pasur.test.js --rules replays hundreds of games of this file in JS.
 *
 * Card = suit * 13 + rank · suits 0 پیک, 1 دل, 2 خاج, 3 خشت · ranks 0–8 = 2–10, 9 سرباز, 10 بی‌بی, 11 شاه, 12 آس.
 * Seats 0..np-1; side = who has one pile and one score: the seat, or in fours the team (seat & 1). State: head of the JS file.
 * The deck is shuffled here (random_int). kmpr_room_pasur_view() is all a seat gets: its own cards, the open table, counts.
 * Other hands, the pile and its order never leave the server (a request without a seat token gets no state of the hand); the
 * cards of the won piles only when the hand is over (`res`).
 *
 * Move: {c: card, t: [table cards it takes]}. `help` 1: `t` must be one of the possible sets, or empty when there is none
 * (else `take`). `help` 0: `t` may always be empty; a set that is none is refused (`sum`) and nothing changes, not even the time.
 * Room options: `len` (or `best_of`) 1 = one hand (default, also for random rivals), 62 = first to 62 · `help` 1 (default) | 0.
 *
 * Time: `dl` = when the turn ends (`dt` = its length). Then kmpr_ps_bot() plays for the late one, with what that player can know
 * (`ev.a`); somebody who was late last time (`slow`) gets KMPR_PS_SLOW until the next own move.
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
const KMPR_PS_DEALS = array(2 => 6, 3 => 4, 4 => 3); // by number of players
const KMPR_PS_FULL  = 62;
const KMPR_PS_LIMIT = 50; // from here on no more surs, in the long match
const KMPR_PS_LOG   = 12; // moves a view tells again: the others may have played several since the last look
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
        // `opp`: for pages that were open since before there were three and four chairs
        'view' => fn($s, $seat) => kmpr_room_pasur_view($s, $seat) + array('opp' => count($s['hands'][1 - $seat]), 'dl' => $s['dl'] ?? 0, 'dt' => $s['dt'] ?? KMPR_PS_TIME),
        'tick' => 'kmpr_room_pasur_tick',
        'away' => 60,
        'react' => true,
    );
    return $handlers;
});

/** The side of a seat, and how many sides there are. */
function kmpr_ps_side($np, $seat)
{
    return $np === 4 ? $seat & 1 : $seat;
}

function kmpr_ps_sides($np)
{
    return $np === 3 ? 3 : 2;
}

/** A room from before 3 and 4 players, `help`, the 50 limit and the log: the same state in today's shape. */
function kmpr_ps_norm($s)
{
    if (isset($s['np'])) {
        return $s;
    }
    $s += array(
        'np'   => 2,
        'help' => 1,
        'full' => array_map(fn($p) => $s['len'] === KMPR_PS_FULL && $p >= KMPR_PS_LIMIT, $s['pts']),
    );
    if ($s['ev']) {
        $s['ev'] += array('x' => null);
    }
    $s['log'] = $s['ev'] ? array($s['ev']) : array();
    if ($s['res']) { // the cards of that hand are gone: empty piles
        $s['res']['ev'] += array('x' => null);
        $s['res']       += array('cl' => kmpr_ps_clubs_to(array_column($s['res']['r'], 0)), 'won' => array(array(), array()));
    }
    return $s;
}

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
        $r = $c % 13;
        // a jack goes under the pile, a second king or queen too (see dealHand in pasur-rules.js)
        if ($r === KMPR_PS_J || (in_array($r, array(KMPR_PS_Q, KMPR_PS_K), true) && array_filter($table, fn($x) => $x % 13 === $r))) {
            $back[] = $c;
        } else {
            $table[] = $c;
        }
    }
    $s['table'] = $table;
    $s['pile']  = array_merge($deck, $back);
    $n          = kmpr_ps_sides($s['np']);
    $s['won']   = array_fill(0, $n, array());
    $s['sur']   = array_fill(0, $n, 0);
    $s['full']  = array_map(fn($p) => $s['len'] === KMPR_PS_FULL && $p >= KMPR_PS_LIMIT, $s['pts']);
    $s['last']  = -1;
    $s['deal']  = 0;
    $s['turn']  = ($s['dealer'] + 1) % $s['np'];
    return kmpr_ps_deal_cards($s);
}

function kmpr_ps_deal_cards($s)
{
    $s['hands'] = array_fill(0, $s['np'], array());
    for ($i = 1; $i <= $s['np']; $i++) {
        $s['hands'][($s['dealer'] + $i) % $s['np']] = array_splice($s['pile'], 0, KMPR_PS_CARDS);
    }
    $s['deal']++;
    return $s;
}

function kmpr_room_pasur_init($opts, $prev = null)
{
    return kmpr_ps_match(2, $opts, $prev ? kmpr_ps_norm($prev) : null, kmpr_ps_deck());
}

/** The options of a room as they count: array(len, help). */
function kmpr_ps_opts($o)
{
    return array(
        'len'  => (int) ($o['len'] ?? $o['best_of'] ?? 1) === KMPR_PS_FULL ? KMPR_PS_FULL : 1,
        'help' => !isset($o['help']) || (int) $o['help'] ? 1 : 0,
    );
}

/** A new match. $prev = the state of the match before (first, m, series). */
function kmpr_ps_match($np, $opts, $prev, $deck)
{
    $first = $prev ? ((int) $prev['first'] + 1) % $np : random_int(0, $np - 1);
    $n     = kmpr_ps_sides($np);
    $o     = kmpr_ps_opts($opts);
    return kmpr_ps_deal_hand(array(
        'np'     => $np,
        'help'   => $o['help'],
        'len'    => $o['len'],
        'm'      => $prev ? (int) $prev['m'] + 1 : 1, // match number in this room
        'hand'   => 1,
        'first'  => $first,
        'dealer' => $first,
        'turn'   => 0,
        'deal'   => 0,
        'pile'   => array(),
        'hands'  => array(),
        'table'  => array(),
        'won'    => array(),
        'sur'    => array(),
        'full'   => array(),
        'last'   => -1,
        'pts'    => array_fill(0, $n, 0),
        'n'      => 0,
        'ev'     => null,
        'log'    => array(),
        'res'    => null,
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array_fill(0, $np === 4 ? 2 : 3, 0),
    ), $deck);
}

/** Who gets the points of the clubs ($n = clubs by side), or -1. Three players without seven: two equal → the third one. */
function kmpr_ps_clubs_to($n)
{
    foreach ($n as $x => $k) {
        if ($k >= KMPR_PS_CLUBS) {
            return $x;
        }
    }
    if (count($n) < 3) {
        return -1;
    }
    list($a, $b, $c) = $n;
    if ($a === $b && $b === $c) {
        return -1;
    }
    return $a === $b ? 2 : ($a === $c ? 1 : ($b === $c ? 0 : array_search(max($n), $n, true)));
}

function kmpr_ps_clubs($won)
{
    return count(array_filter($won, fn($c) => intdiv($c, 13) === KMPR_PS_CLUB));
}

/** Which rival side loses a sur when $seat makes one: the most surs, equal → the next in turn. -1 = nobody has one. */
function kmpr_ps_cancels($np, $seat, $sur)
{
    $me = kmpr_ps_side($np, $seat);
    $x  = -1;
    for ($i = 1; $i < $np; $i++) {
        $k = kmpr_ps_side($np, ($seat + $i) % $np);
        if ($k !== $me && $sur[$k] > ($x < 0 ? 0 : $sur[$x])) {
            $x = $k;
        }
    }
    return $x;
}

/** [clubs, 2♣, 10♦, aces, jacks, surs, points] of one side; $seven = it gets the points of the clubs. */
function kmpr_ps_count($won, $sur, $seven = null)
{
    $clubs = kmpr_ps_clubs($won);
    $c2    = in_array(KMPR_PS_C2, $won, true) ? 1 : 0;
    $d10   = in_array(KMPR_PS_D10, $won, true) ? 1 : 0;
    $ace   = count(array_filter($won, fn($c) => $c % 13 === KMPR_PS_A));
    $jack  = count(array_filter($won, fn($c) => $c % 13 === KMPR_PS_J));
    $p     = KMPR_PS_PTS;
    return array($clubs, $c2, $d10, $ace, $jack, $sur, ($seven ?? $clubs >= KMPR_PS_CLUBS ? $p['clubs'] : 0) + $c2 * $p['c2'] + $d10 * $p['d10'] + $ace * $p['ace'] + $jack * $p['jack'] + $sur * $p['sur']);
}

function kmpr_room_pasur_move($s, $seat, $move)
{
    $s = kmpr_ps_norm($s);
    if (!empty($s['over'])) {
        return new WP_Error('over', 'بازی تمام شده است.');
    }
    if ((int) $s['turn'] !== $seat) {
        return new WP_Error('turn', $s['np'] === 2 ? 'نوبت حریف است.' : 'هنوز نوبت تو نیست.');
    }
    $c = isset($move['c']) && is_numeric($move['c']) ? (int) $move['c'] : -1;
    if (!in_array($c, $s['hands'][$seat], true)) {
        return new WP_Error('card', 'این کارت در دستت نیست.');
    }
    $t    = array_map(fn($x) => is_numeric($x) ? (int) $x : -1, array_slice(array_values((array) ($move['t'] ?? array())), 0, 52));
    $take = kmpr_ps_options($c, $s['table']);
    sort($t);
    if ($t) {
        $hit = null;
        foreach ($take as $o) {
            $x = $o;
            sort($x);
            if ($x === $t) {
                $hit = $o;
                break;
            }
        }
        if ($hit === null && !$s['help']) {
            return new WP_Error('sum', kmpr_ps_value($c) ? 'جمعش یازده نشد؛ دوباره ببین.' : 'این‌ها با این کارت جور نیستند؛ دوباره ببین.');
        }
        if ($hit === null) {
            return new WP_Error('take', $take ? 'یکی از دسته‌های یازده را انتخاب کن.' : 'با این کارت نمی‌شود آن‌ها را برداشت.');
        }
        $take = $hit;
    } elseif ($take && $s['help']) {
        return new WP_Error('take', count($take) > 1 ? 'یکی از دسته‌های یازده را انتخاب کن.' : 'این کارت باید از زمین بردارد.');
    } else {
        $take = array();
    }
    $side = kmpr_ps_side($s['np'], $seat);
    $s['hands'][$seat] = array_values(array_diff($s['hands'][$seat], array($c)));
    $sur               = false;
    $gone              = null;
    if ($take) {
        $s['table']      = array_values(array_diff($s['table'], $take));
        $s['won'][$side] = array_merge($s['won'][$side], array($c), $take);
        $s['last']       = $seat;
        $sur             = !$s['table'] && $c % 13 !== KMPR_PS_J && $s['deal'] < KMPR_PS_DEALS[$s['np']] && !$s['full'][$side];
        if ($sur) {
            $r = kmpr_ps_cancels($s['np'], $seat, $s['sur']);
            if ($r < 0) {
                $s['sur'][$side]++;
            } else {
                $gone = $r;
                $s['sur'][$r]--;
            }
        }
    } else {
        $s['table'][] = $c;
    }
    $s['n']++;
    $s['ev']   = array('n' => $s['n'], 'h' => $s['hand'], 'd' => $s['deal'], 's' => $seat, 'c' => $c, 't' => $take, 'sur' => $sur, 'x' => $gone);
    $s['log']  = array_slice(array_merge($s['log'], array($s['ev'])), -KMPR_PS_LOG);
    $s['turn'] = ($seat + 1) % $s['np'];
    if (array_filter($s['hands'])) {
        return $s;
    }
    return $s['pile'] ? kmpr_ps_deal_cards($s) : kmpr_ps_end_hand($s);
}

/** Says in the last move that the time or the bot played it for somebody. */
function kmpr_ps_mark($s)
{
    $s['ev']['a']                      = true;
    $s['log'][count($s['log']) - 1]    = $s['ev'];
    if ($s['res'] && $s['res']['ev']['n'] === $s['ev']['n']) {
        $s['res']['ev'] = $s['ev'];
    }
    return $s;
}

/** Leftover cards to the last capture, points, then the next hand or the end of the match. */
function kmpr_ps_end_hand($s)
{
    $left = $s['table'];
    if ($s['last'] >= 0) {
        $x            = kmpr_ps_side($s['np'], $s['last']);
        $s['won'][$x] = array_merge($s['won'][$x], $left);
    }
    $cl = kmpr_ps_clubs_to(array_map('kmpr_ps_clubs', $s['won']));
    $r  = array();
    foreach ($s['won'] as $x => $w) {
        $r[$x]         = kmpr_ps_count($w, $s['sur'][$x], $x === $cl);
        $s['pts'][$x] += $r[$x][6];
    }
    $s['res']   = array('h' => $s['hand'], 'ev' => $s['ev'], 'left' => $left, 'to' => $s['last'], 'r' => $r, 'cl' => $cl, 'won' => $s['won'], 'pts' => $s['pts']);
    $s['table'] = array();
    $best       = array_keys($s['pts'], max($s['pts']), true);
    if (count($best) === 1 && ($s['len'] !== KMPR_PS_FULL || max($s['pts']) >= KMPR_PS_FULL)) {
        $s['over']   = true;
        $s['winner'] = $best[0];
        $s['series'][$s['winner']]++;
        return $s;
    }
    $s['hand']++;
    $s['dealer'] = ($s['dealer'] + 1) % $s['np'];
    return kmpr_ps_deal_hand($s, kmpr_ps_deck());
}

/** What one seat may know: never another hand, the pile or its order, or the cards of a pile while the hand runs. */
function kmpr_room_pasur_view($s, $seat)
{
    $s = kmpr_ps_norm($s);
    return array(
        'np'      => $s['np'],
        'seat'    => $seat,
        'side'    => kmpr_ps_side($s['np'], $seat),
        'help'    => $s['help'],
        'len'     => $s['len'],
        'm'       => $s['m'],
        'hand'    => $s['hand'],
        'dealer'  => $s['dealer'],
        'turn'    => $s['turn'],
        'deal'    => $s['deal'],
        'deals'   => KMPR_PS_DEALS[$s['np']],
        'pile'    => count($s['pile']),
        'me'      => $s['hands'][$seat],
        'cnt'     => array_map('count', $s['hands']),
        'table'   => $s['table'],
        'got'     => array_map('count', $s['won']),
        'clubs'   => array_map('kmpr_ps_clubs', $s['won']),
        'sur'     => $s['sur'],
        'pts'     => $s['pts'],
        'full'    => $s['full'],
        'last'    => $s['last'],
        'n'       => $s['n'],
        'ev'      => $s['ev'],
        'log'     => $s['log'],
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
    $s['dt']   = $s['slow'][$s['turn']] ? KMPR_PS_SLOW : KMPR_PS_TIME;
    $s['dl']   = time() + $more + $s['dt'];
    return $s;
}

/** Seconds of show between two states: a card, a new deal, the points of a hand (they are counted first). */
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
        return kmpr_ps_clock(kmpr_ps_norm($s), 5); // a room from before the clock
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
    return kmpr_ps_clock(kmpr_ps_mark($n), kmpr_ps_show($s, $n));
}

/* The bot: `careful` and, for two in the last deal, `solve` of pasur-rules.js. It never looks at another hand or the pile. */
const KMPR_PS_NEXT = array(2 => array(0.8), 3 => array(0.55, 0.25), 4 => array(0.8, -0.15)); // how much the chances of the next ones count: rival, (three) the other rival, (four) the partner
function kmpr_ps_worth($c, $cw)
{
    $r = $c % 13;
    return ($c === KMPR_PS_C2 ? 2 : ($c === KMPR_PS_D10 ? 3 : ($r === KMPR_PS_A || $r === KMPR_PS_J ? 1 : 0))) + (intdiv($c, 13) === KMPR_PS_CLUB ? $cw : 0) + 0.04;
}

/** What card $c brings when it takes $t from $table. $cw = worth of a club, $sw = worth of a sur. */
function kmpr_ps_gain($table, $c, $t, $cw, $sw)
{
    if (!$t) {
        return 0;
    }
    $sum = kmpr_ps_worth($c, $cw);
    foreach ($t as $x) {
        $sum += kmpr_ps_worth($x, $cw);
    }
    return $sum + (count($t) === count($table) && $c % 13 !== KMPR_PS_J ? $sw : 0);
}

/** What somebody with $n cards can expect to take from $table, each of $pool in that hand with the same chance. */
function kmpr_ps_threat($table, $pool, $n, $cw, $sw)
{
    if (!$pool || !$n || !$table) {
        return 0;
    }
    $g = array();
    foreach ($pool as $c) {
        $best = 0;
        foreach (kmpr_ps_options($c, $table) as $t) {
            $best = max($best, kmpr_ps_gain($table, $c, $t, $cw, $sw));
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

/** A sur of $side now: nothing at 50 points or in the last deal; among three a cancelled sur hurts only one rival. */
function kmpr_ps_sur_worth($s, $side)
{
    if ($s['deal'] >= KMPR_PS_DEALS[$s['np']] || $s['full'][$side]) {
        return 0;
    }
    $other = $s['sur'];
    unset($other[$side]);
    return $s['np'] === 3 && max($other) > 0 ? 3 : KMPR_PS_PTS['sur'];
}

/** A sensible card for $seat: array('c' => card, 't' => what it takes). */
function kmpr_ps_bot($s, $seat)
{
    $s     = kmpr_ps_norm($s);
    $np    = $s['np'];
    $hand  = $s['hands'][$seat];
    $table = $s['table'];
    $moves = kmpr_ps_moves($hand, $table);
    if (count($moves) === 1) {
        return $moves[0];
    }
    $cnt  = array_map('count', $s['hands']); // how many, not which
    $last = $s['deal'] >= KMPR_PS_DEALS[$np];
    $pool = array_values(array_diff(range(0, 51), $hand, $table, ...$s['won']));
    if ($np === 2 && $last && count($pool) === $cnt[1 - $seat]) {
        $o = 1 - $seat;
        return kmpr_ps_solve(array('h' => array($hand, $pool), 'w' => array($s['won'][$seat], $s['won'][$o]), 't' => $table, 'sur' => array($s['sur'][$seat], $s['sur'][$o]), 'last' => $s['last'] < 0 ? -1 : ($s['last'] === $seat ? 0 : 1)), 0, -999, 999)[1];
    }
    $cw   = max(array_map('kmpr_ps_clubs', $s['won'])) >= KMPR_PS_CLUBS ? 0 : ($np === 3 ? 0.75 : 0.95);
    $sw   = array_map(fn($x) => kmpr_ps_sur_worth($s, kmpr_ps_side($np, $x)), range(0, $np - 1));
    $best = null;
    $top  = -INF;
    foreach ($moves as $m) {
        $left  = $m['t'] ? array_values(array_diff($table, $m['t'])) : array_merge($table, array($m['c']));
        $score = kmpr_ps_gain($table, $m['c'], $m['t'], $cw, $sw[$seat]);
        foreach (KMPR_PS_NEXT[$np] as $i => $w) {
            $x      = ($seat + 1 + $i) % $np;
            $score -= $w * kmpr_ps_threat($left, $pool, $cnt[$x], $cw, $sw[$x]);
        }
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

require_once __DIR__ . '/games-pasur-table.php';
