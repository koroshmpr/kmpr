<?php
/**
 * «گل‌چین» (engine `golchin`) — online race for two: the same three shelves for both, first to tie every bouquet wins.
 *
 * The server deals the shelves (each one checked by a small solver) and never trusts a count: the client sends ALL its
 * moves of the running shelf as text, kmpr_gl_replay() plays them again and says how many bouquets are tied. A seat gets
 * the next shelf only after the one before is really empty. Same rules as javascript/games/engines/golchin-rules.js:
 * change both together (tools/game-qc/new-games/golchin.test.js compares them).
 *
 * Move: {a:'mv', k: shelf 0-2, s: 'ft…'} — one character per vase number (0-9a-b), from + to.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_GL_CAP   = 4;
const KMPR_GL_KINDS = 'abcdefghijkl';
const KMPR_GL_PLAN  = array(5, 6, 8); // kinds on the three shelves; the second one has a customer order
const KMPR_GL_START = 4500;           // ms before the race opens (names, 3-2-1)
const KMPR_GL_PACE  = 110;            // ms per move nobody can beat by hand

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['golchin'] = array('init' => 'kmpr_room_gl_init', 'move' => 'kmpr_room_gl_move', 'view' => 'kmpr_room_gl_view', 'concurrent' => true);
    return $handlers;
});

/** Length of the one-kind end of a vase. */
function kmpr_gl_run($a)
{
    $n = strlen($a);
    return $n ? $n - strlen(rtrim($a, $a[$n - 1])) : 0;
}

/** One move on array(vases, tied, order). Returns the new state or null when the rules forbid it. */
function kmpr_gl_step($s, $from, $to)
{
    list($v, $tied, $ord) = $s;
    if ($from === $to || !isset($v[$from], $v[$to]) || $v[$from] === '-' || $v[$to] === '-' || $v[$from] === '' || strlen($v[$to]) >= KMPR_GL_CAP) {
        return null;
    }
    $f = substr($v[$from], -1);
    if ($v[$to] !== '' && substr($v[$to], -1) !== $f) {
        return null;
    }
    $n    = min(kmpr_gl_run($v[$from]), KMPR_GL_CAP - strlen($v[$to]));
    $next = $v[$to] . str_repeat($f, $n);
    $full = $next === str_repeat($f, KMPR_GL_CAP);
    $k    = strlen($tied);
    if ($full && $k < strlen($ord) && $ord[$k] !== $f) {
        return null; // the customer waits for another bouquet first
    }
    $v[$from] = substr($v[$from], 0, strlen($v[$from]) - $n);
    $v[$to]   = $full ? '-' : $next;
    return array($v, $full ? $tied . $f : $tied, $ord);
}

/** Plays a move text on a shelf array('l' => layout, 'o' => order). Returns array(tied bouquets, shelf empty?) or null. */
function kmpr_gl_replay($shelf, $moves)
{
    $s = array(explode('/', $shelf['l']), '', $shelf['o']);
    for ($i = 0, $n = strlen($moves); $i < $n; $i += 2) {
        $s = kmpr_gl_step($s, (int) base_convert($moves[$i], 36, 10), (int) base_convert($moves[$i + 1], 36, 10));
        if (!$s) {
            return null;
        }
    }
    return array(strlen($s[1]), trim(implode('', $s[0]), '-') === '');
}

/** Is there a way to empty the shelf? Depth first, at most $cap positions. */
function kmpr_gl_solvable($s, $cap, &$seen)
{
    if (trim(implode('', $s[0]), '-') === '') {
        return true;
    }
    $key = $s[0];
    sort($key);
    $key = strlen($s[1]) . implode('/', $key);
    if (isset($seen[$key]) || count($seen) > $cap) {
        return false;
    }
    $seen[$key] = 1;
    $list       = array();
    foreach ($s[0] as $i => $a) {
        if ($a === '' || $a === '-') {
            continue;
        }
        $run   = kmpr_gl_run($a);
        $empty = false;
        foreach ($s[0] as $j => $b) {
            if ($b === '' && ($empty || $run === strlen($a))) {
                continue;
            }
            $next = kmpr_gl_step($s, $i, $j);
            if (!$next) {
                continue;
            }
            $empty  = $empty || $b === '';
            $list[] = array(($b !== '' ? 4 + strlen($b) : 0) + ($run === strlen($a) ? 3 : 0) + (strlen($b) + $run > KMPR_GL_CAP ? -6 : 0) + $run, $next);
        }
    }
    usort($list, fn($x, $y) => $y[0] <=> $x[0]);
    foreach ($list as $m) {
        if (kmpr_gl_solvable($m[1], $cap, $seen)) {
            return true;
        }
    }
    return false;
}

/** A solvable shelf with $k kinds of flowers and two empty vases. */
function kmpr_gl_deal($k, $order)
{
    for ($t = 0; ; $t++) {
        $kinds = str_split(KMPR_GL_KINDS);
        shuffle($kinds);
        $kinds = array_slice($kinds, 0, $k);
        $deck  = str_split(str_repeat(implode('', $kinds), KMPR_GL_CAP));
        shuffle($deck);
        $vases = str_split(implode('', $deck), KMPR_GL_CAP);
        if (preg_match('/([a-l])\1\1/', implode('/', $vases))) {
            continue;
        }
        shuffle($kinds);
        $shelf = array('l' => implode('/', $vases) . '//', 'o' => $order && $t < 80 ? implode('', array_slice($kinds, 0, 2)) : '');
        $seen  = array();
        if (kmpr_gl_solvable(array(explode('/', $shelf['l']), '', $shelf['o']), 1500, $seen)) {
            return $shelf;
        }
    }
}

function kmpr_gl_now()
{
    return (int) round(microtime(true) * 1000);
}

function kmpr_room_gl_init($opts, $prev = null)
{
    $at     = kmpr_gl_now() + KMPR_GL_START;
    $sh     = array();
    foreach (KMPR_GL_PLAN as $i => $k) {
        $sh[] = kmpr_gl_deal($k, $i === 1);
    }
    return array(
        'm'      => (int) ($prev['m'] ?? 0) + 1,
        'at'     => $at,
        'sh'     => $sh,
        'k'      => array(0, 0),           // shelf each seat works on (3 = finished)
        'n'      => array(0, 0),           // bouquets tied on that shelf
        'mv'     => array('', ''),         // moves on that shelf, for a player who comes back
        't'      => array($at, $at),       // when that shelf was handed out
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
    );
}

function kmpr_room_gl_move($s, $seat, $move, $r = array())
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    $k   = (int) $s['k'][$seat];
    $txt = is_string($move['s'] ?? null) ? $move['s'] : '';
    if (($move['a'] ?? '') !== 'mv' || (int) ($move['k'] ?? -1) !== $k) {
        return new WP_Error('stale', '');
    }
    if (!preg_match('/^(?:[0-9ab]{2}){1,400}$/', $txt)) {
        return new WP_Error('bad', 'این چیدن با قانون بازی جور نیست.');
    }
    $now = kmpr_gl_now();
    if ($now < $s['at'] || $now - $s['t'][$seat] < KMPR_GL_PACE * strlen($txt) / 2) {
        return new WP_Error('fast', 'هنوز زود است.');
    }
    $res = kmpr_gl_replay($s['sh'][$k], $txt);
    if (!$res) {
        return new WP_Error('bad', 'این چیدن با قانون بازی جور نیست.');
    }
    $s['n'][$seat]  = $res[0];
    $s['mv'][$seat] = $txt;
    if ($res[1]) {
        $s['k'][$seat]++;
        $s['n'][$seat]  = 0;
        $s['mv'][$seat] = '';
        $s['t'][$seat]  = $now;
        if ($s['k'][$seat] >= count(KMPR_GL_PLAN)) {
            $s['over']   = true;
            $s['winner'] = $seat;
            $s['series'][$seat] = (int) ($s['series'][$seat] ?? 0) + 1;
        }
    }
    return $s;
}

/** A seat sees its own shelf only; of the other player just how far they are. */
function kmpr_room_gl_view($s, $seat)
{
    $k = (int) $s['k'][$seat];
    return array(
        'm'       => $s['m'],
        'now'     => kmpr_gl_now(),
        'at'      => $s['at'],
        'plan'    => KMPR_GL_PLAN,
        'k'       => $s['k'],
        'n'       => $s['n'],
        'shelf'   => isset($s['sh'][$k]) ? array('lay' => $s['sh'][$k]['l'], 'ord' => $s['sh'][$k]['o']) : null,
        'mv'      => $s['mv'][$seat],
        'winner'  => $s['winner'],
        'over'    => $s['over'],
        'forfeit' => $s['forfeit'] ?? null,
        'series'  => $s['series'],
    );
}
