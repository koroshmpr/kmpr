<?php
/**
 * «حکم» — rules on the server, and the online room of the two-player game (engine `hokm`, 2 seats, generic room flow).
 * The tables of three and four (people + bots on the empty chairs) use the same rules: games-hokm-table.php.
 *
 * Card = suit * 13 + rank (rank 0..12 = 2..A), play runs seat → seat + 1. Side = seat & 1 (two, four) or the seat (three).
 * All: the first ace makes the first hakem, who names trump from five cards and leads.
 * Two: 5 cards each · the hakem burns 3, the other 2 · then in turn, the hakem first (11 turns to 10): lift the top card, keep it (the next
 * one is seen and burnt) or refuse it (it is burnt and the next one must be taken) until both hold 13 · 7 tricks win.
 * Three: the 2 of clubs is left out, 17 cards each, everyone for himself · 7 tricks win · as soon as two players have 6 each, the
 * third one wins (`tie`). So nobody ever has 8, and one of the two always happens before the cards run out.
 * Four: 13 each, partners sit opposite, 7 tricks win.
 *
 * The state holds every hand and the pile: only kmpr_hokm_view() may leave the server (own hand, own open card, card counts,
 * cards played face up; of the other's draw only «kept / refused»). Same rules in javascript/games/engines/hokm/rules.js —
 * keep both in sync.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_HOKM_BURN    = array('hakem' => 3, 'other' => 2); // cards put away before the draw (two players)
const KMPR_HOKM_POINTS  = array('win' => 1, 'kot' => 2, 'kot_hakem' => 3);
const KMPR_HOKM_TARGETS = array(3, 5, 7);
const KMPR_HOKM_OUT3    = 26; // three players: the 2 of clubs stays in the box (51 cards)
const KMPR_HOKM_TIME    = array('trump' => 45, 'burn' => 45, 'draw' => 25, 'play' => 40); // two players: seconds to decide, then the bot does
const KMPR_HOKM_SLOW    = 6; // … for somebody whose last turn was already decided by the bot

add_filter('kmpr_game_room_handlers', function ($handlers) {
    // concurrent: both burn at the same time; every move is checked against the state itself.
    $handlers['hokm'] = array('init' => 'kmpr_room_hokm_init', 'move' => 'kmpr_room_hokm_move', 'view' => 'kmpr_hokm_view', 'concurrent' => true, 'away' => 60, 'tick' => 'kmpr_room_hokm_tick');
    return $handlers;
});

/* =========================================================================
 * Rules (2, 3 or 4 players)
 * ====================================================================== */
function kmpr_hokm_suit($c)
{
    return intdiv((int) $c, 13);
}

function kmpr_hokm_side($n, $seat)
{
    return $n === 3 ? $seat : $seat & 1;
}

function kmpr_hokm_deck($n = 4)
{
    $d = range(0, 51);
    if ($n === 3) {
        array_splice($d, KMPR_HOKM_OUT3, 1);
    }
    for ($i = count($d) - 1; $i > 0; $i--) {
        $j = random_int(0, $i);
        list($d[$i], $d[$j]) = array($d[$j], $d[$i]);
    }
    return $d;
}

/** Does card $b beat $a (which is winning now)? */
function kmpr_hokm_beats($b, $a, $trump)
{
    return kmpr_hokm_suit($b) === kmpr_hokm_suit($a) ? $b > $a : kmpr_hokm_suit($b) === $trump;
}

/** Index of the winning card in a list of cards (first = led). */
function kmpr_hokm_winner($cards, $trump)
{
    $w = 0;
    for ($i = 1, $n = count($cards); $i < $n; $i++) {
        if (kmpr_hokm_beats($cards[$i], $cards[$w], $trump)) {
            $w = $i;
        }
    }
    return $w;
}

/** Cards on the table of the running trick, in the order played. */
function kmpr_hokm_trick($s)
{
    $k = count($s['plays']) % $s['n'];
    return $k ? array_slice($s['plays'], -$k) : array();
}

function kmpr_hokm_legal($hand, $trick)
{
    if (!$trick) {
        return $hand;
    }
    $led  = kmpr_hokm_suit($trick[0]);
    $same = array_values(array_filter($hand, fn($c) => kmpr_hokm_suit($c) === $led));
    return $same ?: $hand;
}

/** Trump from the first five cards (length first, then honours). */
function kmpr_hokm_best_suit($five)
{
    $sc = array(0, 0, 0, 0);
    foreach ($five as $c) {
        $sc[kmpr_hokm_suit($c)] += 4 + max(0, $c % 13 - 8);
    }
    return array_search(max($sc), $sc, true);
}

/** New match: the first ace (dealt open, seat 1 first) makes the first hakem. */
function kmpr_hokm_match($n, $target, $prev = null)
{
    $cut = array();
    foreach (kmpr_hokm_deck($n) as $c) {
        $cut[] = $c;
        if ($c % 13 === 12) {
            break;
        }
    }
    return kmpr_hokm_deal(array(
        'n'      => $n,
        'm'      => (int) ($prev['m'] ?? 0) + 1,
        'target' => $target,
        'pts'    => array_fill(0, $n === 3 ? 3 : 2, 0),
        'round'  => 0,
        'cut'    => $cut,
        'hakem'  => count($cut) % $n,
        'lr'     => null,
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
        'slow'   => array(false, false),
    ));
}

function kmpr_hokm_deal($s)
{
    $d = kmpr_hokm_deck($s['n']);
    $s['round']++;
    if ($s['round'] > 1) {
        $s['cut'] = array();
    }
    $s['trump'] = -1;
    $s['ph']    = 'trump';
    $s['turn']  = $s['hakem'];
    $s['won']   = array_fill(0, $s['n'] === 3 ? 3 : 2, 0);
    $s['plays'] = array();
    $s['hands'] = array();
    $each       = array(2 => 5, 3 => 17, 4 => 13)[$s['n']]; // three and four: the first five are seen before trump is named
    for ($i = 0; $i < $s['n']; $i++) {
        $s['hands'][] = array_slice($d, $i * $each, $each);
    }
    if ($s['n'] === 2) {
        $s['pile']  = array_slice($d, 10);
        $s['burnt'] = array(false, false);
        $s['rv']    = 2;                   // rules of the draw: the hakem first (a room without it: kmpr_room_hokm_tick)
        $s['acts']  = array();             // 1 kept / 0 refused, one per turn: all the other player learns
        $s['saw']   = array(null, null);   // [kept the first?, card taken, card burnt] of the last turn, private
        $s['dead']  = array(array(), array()); // what each has burnt, private (the bot of a lost turn knows it)
    }
    if ($s['n'] === 4) {
        // the won tricks of a pair lie in front of one of the two: the partner of the hakem; the other side: whoever wins its first trick
        $s['kp'] = array('by' => array(-1, -1), 'mv' => array(0, 0), 'ask' => array(null, null)); // mv: 0 may ask, 1 changed, 2 refused · ask = [seat, until]
        $s['kp']['by'][$s['hakem'] & 1] = ($s['hakem'] + 2) % 4;
    }
    return $s;
}

function kmpr_hokm_set_trump($s, $suit)
{
    $s['trump'] = $suit;
    $s['ph']    = $s['n'] === 2 ? 'burn' : 'play';
    $s['turn']  = $s['n'] === 2 ? -1 : $s['hakem'];
    return $s;
}

/** Play a card that is already known to be legal. */
function kmpr_hokm_put($s, $seat, $c)
{
    $s['hands'][$seat] = array_values(array_diff($s['hands'][$seat], array($c)));
    $s['plays'][]      = $c;
    if (count($s['plays']) % $s['n']) {
        $s['turn'] = ($seat + 1) % $s['n'];
        return $s;
    }
    $lead      = ($seat + 1) % $s['n'];
    $w         = ($lead + kmpr_hokm_winner(array_slice($s['plays'], -$s['n']), $s['trump'])) % $s['n'];
    $s['turn'] = $w;
    $s['won'][kmpr_hokm_side($s['n'], $w)]++;
    if (isset($s['kp']) && $s['kp']['by'][$w & 1] < 0) {
        $s['kp']['by'][$w & 1] = $w;
    }
    $end = kmpr_hokm_result($s['n'], $s['won'], $s['hakem']);
    return $end ? kmpr_hokm_round_end($s, $end) : $s;
}

/** Is the round over? null or [w = winning side, kot, tie (three: the leaders were level), pts]. */
function kmpr_hokm_result($n, $won, $hakem)
{
    $lead = max($won);
    $w    = array_search($lead, $won, true);
    $end  = fn($w, $kot, $tie) => array('w' => $w, 'kot' => $kot, 'tie' => $tie, 'pts' => KMPR_HOKM_POINTS[$kot ? (kmpr_hokm_side($n, $hakem) === $w ? 'kot' : 'kot_hakem') : 'win']);
    if ($n !== 3) {
        return $lead < 7 ? null : $end($w, $won[1 - $w] === 0, false);
    }
    if ($lead >= 7) { // (more than 7: a round from before this rule)
        return $end($w, $lead === array_sum($won), false);
    }
    return count(array_keys($won, 6, true)) === 2 ? $end(array_search(min($won), $won, true), false, true) : null;
}

function kmpr_hokm_round_end($s, $end)
{
    $w = $end['w'];
    $s['pts'][$w] += $end['pts'];
    $old           = $s['hakem'];
    // the hakem stays while their side wins; three players: whoever wins the round is the next one; otherwise it goes to the right
    if (kmpr_hokm_side($s['n'], $old) !== $w) {
        $s['hakem'] = $s['n'] === 3 ? $w : ($old + 1) % $s['n'];
    }
    // The finished round travels with the next one, so nobody misses its last trick.
    $s['lr'] = array('round' => $s['round'], 'hakem' => $old, 'trump' => $s['trump'], 'plays' => $s['plays'], 'won' => $s['won'], 'by' => $s['kp']['by'] ?? null) + $end;
    if ($s['pts'][$w] < $s['target']) {
        return kmpr_hokm_deal($s);
    }
    $s['ph']     = 'over';
    $s['turn']   = -1;
    $s['over']   = true;
    $s['winner'] = $w;
    $s['series'][$w]++;
    return $s;
}

/** Shared part of a move: naming trump and playing a card. */
function kmpr_hokm_move($s, $seat, $move)
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    $a = is_string($move['a'] ?? null) ? $move['a'] : '';
    $c = is_numeric($move['c'] ?? null) ? (int) $move['c'] : -1;
    if (!in_array($a, array('trump', 'play'), true) || $s['ph'] !== $a) {
        return new WP_Error('move', 'الان وقت این کار نیست.');
    }
    if ($s['turn'] !== $seat) {
        return new WP_Error('turn', 'نوبت تو نیست.');
    }
    if ($a === 'trump') {
        return $c < 0 || $c > 3 ? new WP_Error('move', 'این خال را نمی‌شناسم.') : kmpr_hokm_set_trump($s, $c);
    }
    if (!in_array($c, $s['hands'][$seat], true)) {
        return new WP_Error('card', 'این برگ در دست تو نیست.');
    }
    if (!in_array($c, kmpr_hokm_legal($s['hands'][$seat], kmpr_hokm_trick($s)), true)) {
        return new WP_Error('suit', 'باید از خال زمین بازی کنی.');
    }
    return kmpr_hokm_put($s, $seat, $c);
}

/** What one seat may know. Whitelist: a new state key stays hidden until it is added here. */
function kmpr_hokm_view($s, $seat)
{
    $seat = (int) $seat;
    $hand = $s['hands'][$seat] ?? array();
    $v    = array_intersect_key($s, array_flip(array('n', 'm', 'target', 'pts', 'round', 'cut', 'hakem', 'trump', 'ph', 'turn', 'won', 'plays', 'lr', 'winner', 'over', 'series', 'forfeit', 'lay')));
    $all  = $s['n'] > 2 && $s['ph'] === 'trump';
    $v['hand'] = $all ? array_slice($hand, 0, 5) : $hand;
    $v['cnt']  = array_map(fn($h) => $all ? 5 : count($h), $s['hands']);
    if ($s['n'] === 2) {
        $v['burnt'] = $s['burnt'];
        $v['acts']  = $s['acts'] ?? array();
        $v['up']    = $s['ph'] === 'draw' && $s['turn'] === $seat ? $s['pile'][2 * count($v['acts'])] : null;
        $v['saw']   = $s['saw'][$seat];
    }
    if (!empty($s['kp'])) {
        $v['kp'] = array('by' => $s['kp']['by'], 'mv' => $s['kp']['mv'][$seat & 1], 'ask' => $s['kp']['ask'][$seat & 1]); // a request concerns only the two partners
    }
    if (!empty($s['pk'][$seat])) {
        $v['pk'] = $s['pk'][$seat];
    }
    $v['dl'] = (int) ($s['dl'] ?? 0); // the time of whoever decides now ends here …
    $v['dt'] = (int) ($s['dt'] ?? 0); // … of so many seconds
    return $v;
}

/* =========================================================================
 * Around the game: how won tricks are laid out, who keeps them, a finger near somebody's tricks. Never a move: no clock, no turn.
 * ====================================================================== */
/** Remember an arrangement (0..5, hokm/piles.js) of one seat: at most one change in 3 s, the page sends only the last choice. */
function kmpr_hokm_lay($s, $seat, $w)
{
    $lay = ($s['lay'] ?? array()) + array_fill(0, $s['n'], null); // null = has not chosen yet
    $at  = ($s['lt'] ?? array()) + array_fill(0, $s['n'], 0);
    if (is_numeric($w) && $w >= 0 && $w < 6 && $lay[$seat] !== (int) $w && time() - $at[$seat] >= 3) {
        $lay[$seat] = (int) $w;
        $at[$seat]  = time();
        ksort($lay);
        ksort($at);
        $s['lay'] = $lay;
        $s['lt']  = $at;
    }
    return $s;
}

/** The other partner keeps the tricks from now on (once per hand and side). */
function kmpr_hokm_swap($s, $side)
{
    $s['kp']['by'][$side]  = ($s['kp']['by'][$side] + 2) % 4;
    $s['kp']['mv'][$side]  = 1;
    $s['kp']['ask'][$side] = null;
    return $s;
}

/** { a: lay, w } { a: peek, c: seat } { a: ask | yes | no }: null = something else, false = nothing to do. $robot(seat) = is a bot playing there? */
function kmpr_hokm_aside($s, $seat, $move, $robot = null)
{
    $a = is_string($move['a'] ?? null) ? $move['a'] : '';
    if (!in_array($a, array('lay', 'peek', 'ask', 'yes', 'no'), true)) {
        return null;
    }
    $n    = $s['n'] ?? 0;
    $side = $seat & 1;
    $not  = new WP_Error('move', 'الان وقت این کار نیست.');
    if (!$n || !empty($s['over'])) {
        return $not;
    }
    if ($a === 'lay') {
        if ($n === 4 && ($s['kp']['by'][$side] ?? $seat) !== $seat) {
            return new WP_Error('keeper', 'دست‌ها پیش یار توست.');
        }
        $new = kmpr_hokm_lay($s, $seat, $move['w'] ?? null);
        return $new === $s ? false : $new;
    }
    if ($a === 'peek') { // somebody reaches for another one's tricks: the owner sees them wobble
        $c  = is_numeric($move['c'] ?? null) ? (int) $move['c'] : -1;
        $at = ($s['pt'] ?? array()) + array_fill(0, $n, 0);
        if ($c < 0 || $c >= $n || kmpr_hokm_side($n, $c) === kmpr_hokm_side($n, $seat)) {
            return $not;
        }
        if (time() - $at[$seat] < 20) {
            return false;
        }
        $at[$seat] = time();
        ksort($at);
        $pk = ($s['pk'] ?? array()) + array_fill(0, $n, 0);
        ksort($pk);
        $pk[$c]++;
        $s['pk'] = $pk;
        $s['pt'] = $at;
        return $s;
    }
    if ($n !== 4 || empty($s['kp']) || $s['ph'] !== 'play') {
        return $not;
    }
    $kp = $s['kp'];
    if ($a === 'ask') {
        // not while one of the two has to think; against two robots nobody else ever thinks, so then in the own turn of who asks
        $free = ($s['turn'] & 1) !== $side || ($s['turn'] === $seat && $robot && $robot(($seat + 1) % 4) && $robot(($seat + 3) % 4));
        if (!$free || $kp['mv'][$side] || $kp['ask'][$side] || !$s['won'][$side] || $kp['by'][$side] < 0) {
            return $not;
        }
        if ($robot && $robot(($seat + 2) % 4)) {
            return kmpr_hokm_swap($s, $side);
        }
        $s['kp']['ask'][$side] = array($seat, time() + 9);
        return $s;
    }
    if (!$kp['ask'][$side] || $kp['ask'][$side][0] !== ($seat + 2) % 4 || time() > $kp['ask'][$side][1]) {
        return $not;
    }
    if ($a === 'yes') {
        return kmpr_hokm_swap($s, $side);
    }
    $s['kp']['mv'][$side]  = 2;
    $s['kp']['ask'][$side] = null;
    return $s;
}

/** Open requests: no answer in time = no; a partner whose seat a robot has taken says yes. Returns the new state or null. */
function kmpr_hokm_asks($s, $robot)
{
    $was = $s['kp']['ask'] ?? array(null, null);
    foreach ($was as $side => $ask) {
        if ($ask && time() > $ask[1]) {
            $s['kp']['mv'][$side]  = 2;
            $s['kp']['ask'][$side] = null;
        } elseif ($ask && $robot(($ask[0] + 2) % 4)) {
            $s = kmpr_hokm_swap($s, $side);
        }
    }
    return array_filter($was) && $s['kp']['ask'] !== $was ? $s : null;
}

/* =========================================================================
 * Two players: generic room handler
 * ====================================================================== */
function kmpr_room_hokm_init($opts, $prev = null)
{
    $t = (int) ($opts['best_of'] ?? 3);
    return kmpr_hokm_clock(kmpr_hokm_match(2, in_array($t, KMPR_HOKM_TARGETS, true) ? $t : 3, $prev), 15);
}

/** Set the time for the next decision; $more = seconds of card acts the players still have to watch. */
function kmpr_hokm_clock($s, $more)
{
    if (!empty($s['over'])) {
        return $s;
    }
    $slow    = $s['turn'] < 0 ? $s['slow'][0] || $s['slow'][1] : $s['slow'][$s['turn']];
    $s['dt'] = $slow ? KMPR_HOKM_SLOW : KMPR_HOKM_TIME[$s['ph']];
    $s['dl'] = time() + $more + $s['dt'];
    return $s;
}

/** Time is up: whoever still has to decide gets the bot's decision. Called by the generic rooms on every look (`tick`). */
function kmpr_room_hokm_tick($s)
{
    if (empty($s['over']) && ($s['rv'] ?? 0) !== 2) {
        // opened while the other one drew first: points and hakem stay, this round is dealt again
        $s['round']--;
        $s['slow'] = array(false, false);
        return kmpr_hokm_clock(kmpr_hokm_deal($s), 14);
    }
    if (!empty($s['over']) || !isset($s['dl']) || time() <= (int) $s['dl']) {
        return null;
    }
    foreach ($s['turn'] < 0 ? array(0, 1) : array($s['turn']) as $seat) {
        if ($s['ph'] === 'burn' && $s['burnt'][$seat]) {
            continue;
        }
        $n = kmpr_hokm2_apply($s, $seat, kmpr_hokm_duel_bot($s, $seat));
        if (!is_wp_error($n)) {
            $s                = $n;
            $s['slow'][$seat] = true;
        }
    }
    return kmpr_hokm_clock($s, 3);
}

function kmpr_room_hokm_move($s, $seat, $move)
{
    if (($s['rv'] ?? 0) !== 2) {
        return new WP_Error('move', 'این دور از نو پخش می‌شود.');
    }
    $n = kmpr_hokm_aside($s, $seat, $move);
    if ($n !== null) {
        return $n ?: $s;
    }
    $n = kmpr_hokm2_apply($s, $seat, $move);
    if (is_wp_error($n)) {
        return $n;
    }
    $n = kmpr_hokm_lay($n, $seat, $move['w'] ?? null);
    if (!empty($n['over'])) {
        return $n;
    }
    $n['slow'][$seat] = false;
    if ($n['ph'] === 'burn' && $s['ph'] === 'burn') {
        return $n; // the other one is still choosing: his clock runs on
    }
    // what is on the way to the screen: a new round is dealt, somebody's draw or trick is shown
    return kmpr_hokm_clock($n, $n['round'] !== $s['round'] ? 14 : ($n['ph'] !== $s['ph'] ? 6 : ($n['ph'] === 'draw' ? 5 : 2)));
}

/** One checked move of the two-player game, without the clock. */
function kmpr_hokm2_apply($s, $seat, $move)
{
    $a = is_string($move['a'] ?? null) ? $move['a'] : '';
    if (!empty($s['over']) || ($a !== 'burn' && $a !== 'keep' && $a !== 'pass')) {
        return kmpr_hokm_move($s, $seat, $move);
    }
    if ($a === 'burn') {
        $cards = is_array($move['c'] ?? null) ? array_values(array_unique(array_map(fn($c) => is_numeric($c) ? (int) $c : -1, $move['c']))) : array();
        if ($s['ph'] !== 'burn' || $s['burnt'][$seat]) {
            return new WP_Error('move', 'الان وقت این کار نیست.');
        }
        if (count($cards) !== KMPR_HOKM_BURN[$seat === $s['hakem'] ? 'hakem' : 'other'] || array_diff($cards, $s['hands'][$seat])) {
            return new WP_Error('card', 'این برگ‌ها را نمی‌شود سوزاند.');
        }
        $s['hands'][$seat] = array_values(array_diff($s['hands'][$seat], $cards));
        $s['dead'][$seat]  = $cards;
        $s['burnt'][$seat] = true;
        if ($s['burnt'][1 - $seat]) {
            $s['ph']   = 'draw';
            $s['turn'] = $s['hakem'];
        }
        return $s;
    }
    if ($s['ph'] !== 'draw') {
        return new WP_Error('move', 'الان وقت این کار نیست.');
    }
    if ($s['turn'] !== $seat) {
        return new WP_Error('turn', 'نوبت تو نیست.');
    }
    // `k` = which turn the player was looking at: a repeated request must not decide about an unseen card.
    $k = count($s['acts']);
    if (!is_numeric($move['k'] ?? null) || (int) $move['k'] !== $k) {
        return new WP_Error('move', 'الان وقت این کار نیست.');
    }
    $keep = $a === 'keep' ? 1 : 0;
    $got  = $s['pile'][2 * $k + 1 - $keep];
    $out  = $s['pile'][2 * $k + $keep];
    $s['hands'][$seat][] = $got;
    $s['dead'][$seat][]  = $out;
    $s['saw'][$seat]     = array($keep, $got, $out);
    $s['acts'][]         = $keep;
    $s['turn']           = 1 - $seat;
    if ($k === 20) {
        $s['ph']   = 'play';
        $s['turn'] = $s['hakem'];
        $s['pile'] = array();
    }
    return $s;
}

/* =========================================================================
 * Bot for two players (port of duelKnow / duelHeur in rules.js, medium level)
 * ====================================================================== */
function kmpr_hokm_worth($c, $trump)
{
    $r = $c % 13;
    return kmpr_hokm_suit($c) === $trump ? 9 + $r * 0.6 : ($r < 9 ? $r * 0.2 : array(3, 4.5, 6.5, 9)[$r - 9]);
}

function kmpr_hokm_duel_bot($s, $seat)
{
    $hand  = $s['hands'][$seat];
    $trump = $s['trump'];
    if ($s['ph'] === 'trump') {
        return array('a' => 'trump', 'c' => kmpr_hokm_best_suit($hand));
    }
    if ($s['ph'] === 'burn') {
        usort($hand, fn($a, $b) => kmpr_hokm_worth($a, $trump) <=> kmpr_hokm_worth($b, $trump));
        return array('a' => 'burn', 'c' => array_slice($hand, 0, KMPR_HOKM_BURN[$seat === $s['hakem'] ? 'hakem' : 'other']));
    }
    if ($s['ph'] === 'draw') {
        $k = count($s['acts']);
        return array('a' => kmpr_hokm_worth($s['pile'][2 * $k], $trump) > 4.9 ? 'keep' : 'pass', 'k' => $k);
    }
    // what this seat knows: cards played, its own burnt ones, suits the other could not follow
    $gone = array_fill_keys(array_merge($s['plays'], $s['dead'][$seat]), true);
    $void = array(false, false, false, false);
    $lead = $s['hakem'];
    foreach (array_chunk($s['plays'], 2) as $t) {
        if (count($t) < 2) {
            break;
        }
        if ($lead === $seat && kmpr_hokm_suit($t[0]) !== kmpr_hokm_suit($t[1])) {
            $void[kmpr_hokm_suit($t[0])] = true;
        }
        $lead = kmpr_hokm_beats($t[1], $t[0], $trump) ? 1 - $lead : $lead;
    }
    return array('a' => 'play', 'c' => kmpr_hokm_bot2($hand, kmpr_hokm_trick($s), $trump, $gone, $void));
}

function kmpr_hokm_bot2($hand, $trick, $trump, $gone, $void)
{
    $legal = kmpr_hokm_legal($hand, $trick);
    if (count($legal) === 1) {
        return $legal[0];
    }
    $len = array(0, 0, 0, 0);
    foreach ($hand as $c) {
        $len[kmpr_hokm_suit($c)]++;
    }
    if ($trick) {
        $win  = array_filter($legal, fn($c) => kmpr_hokm_beats($c, $trick[0], $trump));
        $best = null;
        $bs   = INF;
        foreach ($win ?: $legal as $c) {
            $s  = kmpr_hokm_suit($c);
            $sc = $c % 13;
            if (!$win) {
                $sc += ($s === $trump ? 30 : 0) + ($sc === 11 && $len[$s] === 2 && !in_array($c + 1, $hand, true) ? 5 : 0) + $len[$s] * 0.5;
            }
            if ($sc < $bs) {
                $bs   = $sc;
                $best = $c;
            }
        }
        return $best;
    }
    $mine = array_fill_keys($hand, true);
    $out  = 0;
    for ($c = $trump * 13; $c < $trump * 13 + 13; $c++) {
        $out += empty($gone[$c]) && empty($mine[$c]) ? 1 : 0;
    }
    $best = $legal[0];
    $bs   = -INF;
    foreach ($legal as $c) {
        $s    = kmpr_hokm_suit($c);
        $r    = $c % 13;
        $sure = true;
        for ($x = $c + 1; $x % 13 !== 0; $x++) {
            if (empty($gone[$x]) && empty($mine[$x])) {
                $sure = false;
                break;
            }
        }
        $cuts = $out > 0 && $void[$s] && !$void[$trump];
        if ($s === $trump) {
            $sc = $sure ? ($out > 0 && !$void[$trump] ? 30 + $len[$s] : 4) : ($len[$s] > 5 ? 10 - $r * 0.2 : -4 - $r);
        } elseif ($sure) {
            $sc = $cuts ? 3 : 36 - $len[$s];
        } else {
            $sc = 9 - $r * 0.7 + ($cuts ? 6 : 0) + ($len[$s] === 1 && $len[$trump] ? 3 : 0) - ($r >= 9 ? 4 : 0);
        }
        if ($sc > $bs) {
            $bs   = $sc;
            $best = $c;
        }
    }
    return $best;
}

/* =========================================================================
 * Bot for three players (port of tri() in rules.js, medium level)
 * ====================================================================== */
/** Worth of a score to me, if every further trick were anybody's: my points minus half of theirs (knows sweep and tie). */
function kmpr_hokm_worth3($a, $b, $c, $hk)
{
    static $memo = array();
    $key = (($a * 18 + $b) * 18 + $c) * 3 + $hk;
    if (!isset($memo[$key])) {
        $r          = kmpr_hokm_result(3, array($a, $b, $c), $hk);
        $memo[$key] = $r ? ($r['w'] ? -$r['pts'] / 2 : $r['pts']) : (kmpr_hokm_worth3($a + 1, $b, $c, $hk) + kmpr_hokm_worth3($a, $b + 1, $c, $hk) + kmpr_hokm_worth3($a, $b, $c + 1, $hk)) / 3;
    }
    return $memo[$key];
}

function kmpr_hokm_bot3($hand, $trick, $trump, $played, $voids, $me, $won, $hakem)
{
    $legal = kmpr_hokm_legal($hand, $trick);
    if (count($legal) === 1) {
        return $legal[0];
    }
    $mine = array_fill_keys($hand, true);
    $left = array(0, 0, 0, 0);
    for ($c = 0; $c < 52; $c++) {
        $left[kmpr_hokm_suit($c)] += !$played[$c] && empty($mine[$c]) ? 1 : 0;
    }
    $u     = array_sum($left);
    $h     = count($hand);
    $has   = fn($k) => $k <= 0 || $h <= 0 ? 0 : ($h >= $u ? 1 : 1 - pow(1 - $h / $u, $k));
    $above = function ($c) use ($played, $mine) {
        $k = 0;
        for ($x = $c + 1; $x % 13 !== 0; $x++) {
            $k += !$played[$x] && empty($mine[$x]) ? 1 : 0;
        }
        return $k;
    };
    $A    = ($me + 1) % 3;
    $B    = ($me + 2) % 3;
    $hk   = ($hakem - $me + 3) % 3;
    $V    = array($me => kmpr_hokm_worth3($won[$me] + 1, $won[$A], $won[$B], $hk), $A => kmpr_hokm_worth3($won[$me], $won[$A] + 1, $won[$B], $hk), $B => kmpr_hokm_worth3($won[$me], $won[$A], $won[$B] + 1, $hk));
    $gain = max(0.05, $V[$me] - ($V[$A] + $V[$B]) / 2); // a strong card is never thrown away for nothing
    $beat = function ($t, $y, $L) use ($voids, $trump, $has, $above, $left) {
        $cut = $voids[$y][$trump] ? 0 : (kmpr_hokm_suit($t) === $trump ? $has($above($t)) : $has($left[$trump]));
        if ($L === $trump) {
            return $cut;
        }
        $none   = $voids[$y][$L] ? 1 : 1 - $has($left[$L]);
        $follow = kmpr_hokm_suit($t) === $trump || $voids[$y][$L] ? 0 : $has($above($t));
        return min(0.95, $follow + $none * $cut);
    };
    $n  = count($trick);
    $wi = $n ? kmpr_hokm_winner($trick, $trump) : 0;
    $best = $legal[0];
    $bs   = -1e9;
    foreach ($legal as $c) {
        $L      = kmpr_hokm_suit($n ? $trick[0] : $c);
        $now    = !$n || kmpr_hokm_beats($c, $trick[$wi], $trump);
        $t      = $now ? $c : $trick[$wi];
        $holder = $now ? $me : ($me - $n + $wi + 3) % 3;
        if ($n === 2) {
            $e = $V[$holder];
        } elseif ($n === 1) {
            $p = $beat($t, $A, $L);
            $e = $p * $V[$A] + (1 - $p) * $V[$holder];
        } else {
            $p  = $beat($t, $A, $L);
            $q  = $beat($t, $B, $L);
            $pa = $p * (1 - 0.5 * $q);
            $pb = $q * (1 - 0.5 * $p);
            $e  = $pa * $V[$A] + $pb * $V[$B] + (1 - $pa - $pb) * $V[$holder];
        }
        $k     = $c % 13 / 12;
        $force = kmpr_hokm_suit($c) === $trump ? ($now ? 0.45 : 0.95) + 0.55 * $k : ($above($c) ? $k * $k * 0.6 : 0.85);
        $sc    = $e - 0.9 * $force * $gain - $k * 0.0005;
        if ($sc > $bs + 1e-9) {
            $bs   = $sc;
            $best = $c;
        }
    }
    return $best;
}

/* =========================================================================
 * Bot for four hands (port of heuristic() in rules.js, medium level)
 * ====================================================================== */
/** Public knowledge of the round: played cards and the suits each seat failed to follow. */
function kmpr_hokm_seen($s)
{
    $n      = $s['n'];
    $played = array_fill(0, 52, false);
    $voids  = array_fill(0, 4, array(false, false, false, false));
    $lead   = $s['hakem'];
    if ($n === 3) {
        $played[KMPR_HOKM_OUT3] = true;
    }
    foreach (array_chunk($s['plays'], $n) as $t) {
        foreach ($t as $j => $c) {
            $played[$c] = true;
            if (kmpr_hokm_suit($c) !== kmpr_hokm_suit($t[0])) {
                $voids[($lead + $j) % $n][kmpr_hokm_suit($t[0])] = true;
            }
        }
        if (count($t) === $n) {
            $lead = ($lead + kmpr_hokm_winner($t, $s['trump'])) % $n;
        }
    }
    return array($played, $voids);
}

/** Card for a bot. It is given its own hand and the open cards only. */
function kmpr_hokm_bot($hand, $trick, $trump, $played, $voids, $me)
{
    $legal = kmpr_hokm_legal($hand, $trick);
    if (count($legal) === 1) {
        return $legal[0];
    }
    $rank = fn($c) => $c % 13;
    $len  = array(0, 0, 0, 0);
    $mine = array_fill_keys($hand, true);
    foreach ($hand as $c) {
        $len[kmpr_hokm_suit($c)]++;
    }
    $master = function ($c) use ($played, $mine) {
        for ($x = $c + 1; $x % 13 !== 0; $x++) {
            if (!$played[$x] && empty($mine[$x])) {
                return false;
            }
        }
        return true;
    };
    $out = 13 - $len[$trump]; // trumps outside this hand
    for ($c = $trump * 13; $c < $trump * 13 + 13; $c++) {
        $out -= $played[$c] ? 1 : 0;
    }
    $low = fn($l) => array_reduce($l, fn($a, $c) => $a === null || $rank($c) < $rank($a) ? $c : $a);
    $hi  = fn($l) => array_reduce($l, fn($a, $c) => $a === null || $rank($c) > $rank($a) ? $c : $a);
    $R   = ($me + 1) & 3;
    $P   = ($me + 2) & 3;
    $L   = ($me + 3) & 3;

    if (!$trick) {
        $best = $legal[0];
        $bs   = -INF;
        foreach ($legal as $c) {
            $s = kmpr_hokm_suit($c);
            $r = $rank($c);
            if ($s === $trump) {
                $sc = $out <= 0 ? 2 - $r * 0.1 : ($master($c) ? ($len[$trump] >= 4 ? 34 + $r * 0.1 : 9) : ($len[$trump] >= 5 ? 12 - $r * 0.2 : -6 - $r));
            } else {
                $cut = $out > 0 ? ($voids[$R][$s] && !$voids[$R][$trump] ? 1 : 0) + ($voids[$L][$s] && !$voids[$L][$trump] ? 1 : 0) : 0;
                if ($master($c)) {
                    $sc = 40 - $cut * 34 - $len[$s] + $r * 0.1;
                } else {
                    $sc  = 10 - $r * 0.9 + ($len[$s] === 1 && $len[$trump] ? 5 : 0);
                    $sc -= $r >= 9 && $len[$s] < 4 ? 5 : 0;
                    $sc += $out > 0 && $voids[$P][$s] && !$voids[$P][$trump] ? 16 - $cut * 9 : 0;
                }
            }
            if ($sc > $bs) {
                $bs   = $sc;
                $best = $c;
            }
        }
        return $best;
    }

    $n       = count($trick);
    $wi      = kmpr_hokm_winner($trick, $trump);
    $top     = $trick[$wi];
    $partner = $n - $wi === 2; // the card two places before mine
    $last    = $n === 3;
    $led     = kmpr_hokm_suit($trick[0]);
    $win     = array_values(array_filter($legal, fn($c) => kmpr_hokm_beats($c, $top, $trump)));
    $discard = function () use ($legal, $rank, $trump, $master, $len) {
        $best = $legal[0];
        $bs   = INF;
        foreach ($legal as $c) {
            $s  = kmpr_hokm_suit($c);
            $sc = $rank($c) + ($s === $trump ? 30 : 0) + ($master($c) ? 12 : 0) + ($s !== $trump && $len[$trump] ? $len[$s] * 0.6 : 0);
            if ($s !== $trump && $rank($c) < 12 && $len[$s] === 2 && in_array($s * 13 + 11, $legal, true) && !in_array($s * 13 + 12, $legal, true)) {
                $sc += $rank($c) === 11 ? 8 : 4; // the king and its guard
            }
            if ($sc < $bs) {
                $bs   = $sc;
                $best = $c;
            }
        }
        return $best;
    };
    if (kmpr_hokm_suit($legal[0]) === $led) { // following suit (legalOf returns one suit then)
        if (!$win || ($partner && ($last || $master($top) || kmpr_hokm_suit($top) !== $led))) {
            return $low($legal);
        }
        if ($last) {
            return $low($win);
        }
        $h = $hi($win);
        if ($partner) {
            return $master($h) && $rank($h) - $rank($top) > 2 && !$voids[$R][$led] ? $h : $low($legal);
        }
        return $master($h) || $n === 2 ? $h : $low($legal);
    }
    $trumps = array_values(array_filter($win, fn($c) => kmpr_hokm_suit($c) === $trump));
    if (!$trumps) {
        return $discard();
    }
    if ($partner) {
        if ($last || kmpr_hokm_suit($top) === $trump || $master($top) || $rank($top) >= 10) {
            return $discard();
        }
        return !$voids[$R][$led] && $rank($top) >= 7 ? $discard() : $low($trumps);
    }
    if (!$last && $voids[$R][$led] && !$voids[$R][$trump] && $out > 0) {
        $m = array_values(array_filter($trumps, $master));
        if ($m) {
            return $low($m);
        }
    }
    return $low($trumps);
}

/** One step of the seat in turn, played by the bot (three and four players). */
function kmpr_hokm_bot_step($s)
{
    $seat = $s['turn'];
    if ($s['ph'] === 'trump') {
        return kmpr_hokm_set_trump($s, kmpr_hokm_best_suit(array_slice($s['hands'][$seat], 0, 5)));
    }
    list($played, $voids) = kmpr_hokm_seen($s);
    $hand = $s['hands'][$seat];
    $t    = kmpr_hokm_trick($s);
    return kmpr_hokm_put($s, $seat, $s['n'] === 3 ? kmpr_hokm_bot3($hand, $t, $s['trump'], $played, $voids, $seat, $s['won'], $s['hakem']) : kmpr_hokm_bot($hand, $t, $s['trump'], $played, $voids, $seat));
}

require_once __DIR__ . '/games-hokm-table.php';
