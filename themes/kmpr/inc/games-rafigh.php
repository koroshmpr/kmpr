<?php
/**
 * «منو می‌شناسی؟» (engine `rafigh`) — online room for two friends.
 *
 * Ten rounds. Each round has one question about one of them (they take turns): that one answers about herself, the
 * other guesses the answer. Both lock in secretly; a seat sees the other's choice only when both are in.
 * The texts live in the client (javascript/games/engines/rafigh-questions.js); the server knows ids and option counts.
 *
 * What is kept: the ids that were asked (so a rematch brings new ones) and one digit per round, guessed or not.
 * The answers of a round are dropped when the next one starts, at the end, and when somebody leaves.
 *
 * Moves: {a:'pick', p:0-4, s:[ids seen on this device]} (4 = a bit of everything) · {a:'ans', n:round, c:option}
 *        {a:'next', n:round} · {a:'re', n:round, k:1-4} (a small reaction on the reveal)
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_RF_PER  = 10;
const KMPR_RF_WAIT = 15000; // ms after which one «next» is enough, so nobody waits for a phone that sleeps
const KMPR_RF_KEEP = 170;   // ids remembered in a room
/** Options per question, one digit each; pack = first part of the id (pack × 100 + place). Same order as the client's bank. */
const KMPR_RF_OPTS = array(
    '44444444444444444444444444444422222222222222',
    '44444444444444444444444444444422222222222222',
    '44444444444444444444444444444422222222222222',
    '44444444444444444444444444444422222222222222',
);

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['rafigh'] = array(
        'init'       => 'kmpr_room_rf_init',
        'move'       => 'kmpr_room_rf_move',
        'view'       => 'kmpr_room_rf_view',
        'left'       => 'kmpr_room_rf_left',
        'concurrent' => true,
        'friends'    => true, // by invitation only
        'wait'       => 600,  // people go to another app to send the link …
        'away'       => 900,  // … and answer the door in the middle of a game
    );
    return $handlers;
});

/** Ten ids: equal share per pack, new ones first, then those asked longest ago ($used: oldest first). Like deal() of the client. */
function kmpr_rf_deal($packs, $used)
{
    $rank = array_flip(array_values($used));
    $pool = array();
    foreach ($packs as $p) {
        $list = array();
        foreach (str_split(KMPR_RF_OPTS[$p]) as $i => $n) {
            $id     = $p * 100 + $i;
            $list[] = array($id, $n === '2', isset($rank[$id]) ? $rank[$id] + 1 : 0, random_int(0, 99999));
        }
        usort($list, fn($a, $b) => $a[2] <=> $b[2] ?: $a[3] <=> $b[3]);
        $pool[] = $list;
    }
    $turn = random_int(0, count($pool) - 1);
    $out  = array();
    for ($i = 0; $i < KMPR_RF_PER; $i++) {
        $k    = ($turn + $i) % count($pool);
        $want = $i % 4 === 2 || $i === 9; // rounds 3, 7 and 10 have two options
        $at   = 0;
        foreach ($pool[$k] as $j => $x) {
            if ($x[1] === $want) {
                $at = $x[2] && !$pool[$k][0][2] ? 0 : $j;
                break;
            }
        }
        $out[] = array_splice($pool[$k], $at, 1)[0][0];
    }
    return $out;
}

/** Real ids only, last one wins its place, at most KMPR_RF_KEEP. */
function kmpr_rf_ids($list)
{
    $out = array();
    foreach (array_slice((array) $list, -200) as $id) {
        if (is_numeric($id) && isset(KMPR_RF_OPTS[intdiv((int) $id, 100)][(int) $id % 100]) && (int) $id >= 0) {
            unset($out[(int) $id]);
            $out[(int) $id] = 1;
        }
    }
    return array_slice(array_keys($out), -KMPR_RF_KEEP);
}

function kmpr_rf_now()
{
    return (int) round(microtime(true) * 1000);
}

function kmpr_room_rf_init($opts, $prev = null)
{
    return array(
        'm'      => (int) ($prev['m'] ?? 0) + 1,
        'ph'     => 'pick', // pick → ask → show → ask … → end
        'first'  => $prev ? 1 - (int) $prev['first'] : random_int(0, 1), // whom the first question is about
        'r'      => 0,
        'p'      => array(null, null),
        'q'      => array(),
        'a'      => array(null, null),
        'h'      => '',
        're'     => array(0, 0),
        'nx'     => array(0, 0),
        'at'     => 0,
        'used'   => (array) ($prev['used'] ?? array()),
        'over'   => false,
        'winner' => null,
    );
}

function kmpr_room_rf_move($s, $seat, $move, $room = null)
{
    $a   = (string) ($move['a'] ?? '');
    $int = fn($k) => isset($move[$k]) && is_numeric($move[$k]) ? (int) $move[$k] : -1;
    if (!empty($s['over'])) {
        return new WP_Error('over', 'این بازی تمام شده است.');
    }
    if ($a === 'pick') {
        $p = $int('p');
        if ($s['ph'] !== 'pick' || $s['p'][$seat] !== null) {
            return new WP_Error('stale', 'دسته قبلاً انتخاب شده است.');
        }
        if ($p < 0 || $p > 4) {
            return new WP_Error('bad', 'این دسته وجود ندارد.');
        }
        $s['p'][$seat] = $p;
        $s['used']     = kmpr_rf_ids(array_merge(kmpr_rf_ids($move['s'] ?? array()), $s['used'])); // the room's own list counts as newer
        if ($s['p'][1 - $seat] !== null) {
            $all   = array_keys(KMPR_RF_OPTS);
            $packs = in_array(4, $s['p'], true) ? array() : array_values(array_unique($s['p']));
            if (!$packs) {
                // one of them wants a bit of everything: the other's pack still comes first
                $own = array_values(array_filter($s['p'], fn($x) => $x !== 4));
                shuffle($all);
                $packs = array_values(array_unique(array_merge($own, $all)));
            }
            $s['q']    = kmpr_rf_deal($packs, $s['used']);
            $s['used'] = kmpr_rf_ids(array_merge($s['used'], $s['q']));
            $s['ph']   = 'ask';
        }
        return $s;
    }
    if ($int('n') !== (int) $s['r']) {
        return new WP_Error('stale', 'این سؤال گذشته است.');
    }
    if ($a === 'ans') {
        if ($s['ph'] !== 'ask' || $s['a'][$seat] !== null) {
            return new WP_Error('stale', 'جوابت ثبت شده است.');
        }
        $c = $int('c');
        $q = $s['q'][$s['r']];
        if ($c < 0 || $c >= (int) KMPR_RF_OPTS[intdiv($q, 100)][$q % 100]) {
            return new WP_Error('bad', 'این گزینه وجود ندارد.');
        }
        $s['a'][$seat] = $c;
        if ($s['a'][1 - $seat] !== null) {
            $s['h'] .= $s['a'][0] === $s['a'][1] ? '1' : '0';
            $s['ph'] = 'show';
            $s['at'] = kmpr_rf_now();
        }
        return $s;
    }
    if ($s['ph'] !== 'show') {
        return new WP_Error('stale', 'هنوز هر دو جواب نداده‌اید.');
    }
    if ($a === 're') {
        $k = $int('k');
        if ($k < 1 || $k > 4) {
            return new WP_Error('bad', 'این واکنش وجود ندارد.');
        }
        $s['re'][$seat] = $k;
        return $s;
    }
    if ($a === 'next') {
        $s['nx'][$seat] = 1;
        if (!$s['nx'][1 - $seat] && kmpr_rf_now() - $s['at'] < KMPR_RF_WAIT) {
            return $s;
        }
        $s['a']  = array(null, null);
        $s['re'] = array(0, 0);
        $s['nx'] = array(0, 0);
        if ($s['r'] + 1 >= KMPR_RF_PER) {
            $s['ph']     = 'end';
            $s['over']   = true;
            $s['winner'] = 'draw'; // nobody loses here
        } else {
            $s['r']++;
            $s['ph'] = 'ask';
        }
        return $s;
    }
    return new WP_Error('bad', 'این حرکت وجود ندارد.');
}

/** Somebody left or stayed away: no winner, and the answers go. */
function kmpr_room_rf_left($s, $seat)
{
    $s['over']    = true;
    $s['winner']  = null;
    $s['forfeit'] = $seat;
    $s['ph']      = 'end';
    $s['a']       = array(null, null);
    $s['re']      = array(0, 0);
    return $s;
}

function kmpr_room_rf_view($s, $seat)
{
    $o    = 1 - $seat;
    $show = $s['ph'] === 'show';
    $a    = $s['a'];
    if (!$show) {
        $a[$o] = $a[$o] !== null; // only «is in», never what
    }
    $p     = $s['p'];
    $p[$o] = $p[$o] !== null;
    $v     = array(
        'm'      => $s['m'],
        'ph'     => $s['ph'],
        'first'  => $s['first'],
        'r'      => $s['r'],
        'p'      => $s['ph'] === 'pick' ? $p : $s['p'],
        'q'      => array_slice($s['q'], 0, $s['r'] + 1), // coming questions stay here
        'a'      => $a,
        'h'      => $s['h'],
        're'     => $s['re'],
        'nx'     => $s['nx'],
        'at'     => $s['at'],
        'now'    => kmpr_rf_now(),
        'over'   => $s['over'],
        'winner' => $s['winner'],
    );
    if (isset($s['forfeit'])) {
        $v['forfeit'] = $s['forfeit'];
    }
    return $v;
}
