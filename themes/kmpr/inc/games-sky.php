<?php
/**
 * «گشنه‌سواران» (engine `sky-shooter`) — the online game for two: blue (seat 0) and red (seat 1) under one sky.
 *
 * The sky is made here and is the same for both: a list of [ms after the start, kind, side]. Every thing comes once for each side,
 * the golden goose (side 2) belongs to whoever is first. Browsers report what they hit in small batches; the points are counted here.
 * Hitting the colour of the other one costs points and leaves the thing in the sky.
 *
 * Two ways (room option `duo`): 0 = against each other, 75 seconds, more points win · 1 = together, one score, six hearts that a
 * missed thing takes, the sky goes on in parts of 20 seconds. `sky` = the 18 things as bits, chosen by whoever opened the room.
 *
 * Mirrors javascript/games/engines/sky/rules.js (KINDS = SKY + gold, life = LIFE / pace); tools/game-qc/new-games/sky.php.mjs compares.
 * Moves: {a:'hit', h:[id…], w:[id…], k: number of the batch, g: what it was shot with (0–3)}. Deadlines are applied by `tick` on every poll.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SKY_INTRO  = 4500;
const KMPR_SKY_MS     = 75000;
const KMPR_SKY_BLOCK  = 20000;
const KMPR_SKY_HEARTS = 6;
const KMPR_SKY_LATE   = 2500;  // a hit may arrive this much later (slow connection)
const KMPR_SKY_GOLD   = 300;
const KMPR_SKY_WRONG  = 60;
/** points, life in seconds at pace 1, how much of the pace shortens it */
const KMPR_SKY_KINDS = array(
    array(100, 5.6, 1), array(130, 4.2, 0.9), array(170, 3.9, 0.8),   // duck quail goose
    array(100, 5.6, 1), array(140, 6.2, 1), array(230, 7.4, 1),       // balloon star hotair
    array(130, 3.4, 0.9), array(180, 5.6, 1), array(250, 5.8, 1),     // plane drone cargo
    array(110, 6.2, 1), array(150, 5.4, 1), array(210, 5.8, 1),       // kite koi dragon
    array(130, 5.6, 1), array(170, 3.9, 0.8), array(210, 5.6, 1),     // crow parrot magpie
    array(160, 5.8, 1), array(190, 3.6, 0.9), array(240, 5.6, 1),     // ufo rock sat
    array(KMPR_SKY_GOLD, 3.9, 0.8),                                   // gold
);

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['sky-shooter'] = array('init' => 'kmpr_room_sky_init', 'move' => 'kmpr_room_sky_move', 'view' => 'kmpr_room_sky_view', 'tick' => 'kmpr_room_sky_tick', 'left' => 'kmpr_room_sky_left', 'concurrent' => true);
    return $handlers;
});

/** How long a thing stays, in ms. $t = when it comes. */
function kmpr_sky_life($kind, $t)
{
    list(, $len, $pow) = KMPR_SKY_KINDS[$kind];
    return (int) round(1000 * $len / pow(1 + min(1, $t / 130000), $pow));
}

/** The things between $from and $from + $ms, sorted by time. */
function kmpr_sky_part($from, $ms, $kinds, $duo)
{
    usort($kinds, fn($a, $b) => KMPR_SKY_KINDS[$a][0] <=> KMPR_SKY_KINDS[$b][0]);
    $r    = fn() => wp_rand(0, 99999) / 100000;
    $list = array();
    $t    = (float) $from;
    $gold = $from + 6000 + $r() * 6000;
    while ($t < $from + $ms - 1000) {
        $hard = min(1, $t / 75000);
        $size = 1 + (int) floor($r() * (1.6 + $hard * 1.6));
        for ($i = 0; $i < $size; $i++) {
            $kind  = $kinds[(int) floor(pow($r(), 1.3) * min(count($kinds), 2 + (int) floor($t / 12000)))];
            $first = $r() < 0.5 ? 0 : 1;
            $list[] = array((int) ($t + $r() * 900), $kind, $first);
            $list[] = array((int) ($t + $r() * 900), $kind, 1 - $first);
        }
        if ($t > $gold) {
            $list[] = array((int) ($t + 600), 18, 2);
            $gold   = $t + 13000;
        }
        $t += $size * ($duo ? 1150 : 1250) * (1.25 - $hard * 0.45);
    }
    usort($list, fn($a, $b) => $a[0] <=> $b[0]);
    return $list;
}

function kmpr_room_sky_init($opts, $prev = null)
{
    $mask  = (int) ($opts['sky'] ?? 0);
    $kinds = array_values(array_filter(range(0, 17), fn($i) => $mask & (1 << $i)));
    if (count($kinds) < 2) {
        $kinds = range(0, 17); // rivals who found each other by chance: the whole sky
    }
    $duo = !empty($opts['duo']) ? 1 : 0;
    $evs = kmpr_sky_part(0, $duo ? 2 * KMPR_SKY_BLOCK : KMPR_SKY_MS, $kinds, $duo);
    $at  = kmpr_st_now() + KMPR_SKY_INTRO;
    return array(
        'm'      => (int) ($prev['m'] ?? 0) + 1,
        'duo'    => $duo,
        'kinds'  => $kinds,
        'at'     => $at,
        'until'  => $duo ? 0 : $at + KMPR_SKY_MS,
        'made'   => $duo ? 2 * KMPR_SKY_BLOCK : KMPR_SKY_MS,
        'base'   => 0,
        'evs'    => $evs,
        'got'    => array_fill(0, count($evs), null),
        'pts'    => array(0, 0),
        'n'      => array(0, 0),
        'bad'    => array(0, 0),
        'arm'    => $prev['arm'] ?? array(0, 0), // what each one shoots with, only for the picture
        'hearts' => KMPR_SKY_HEARTS,
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
    );
}

/** What time alone does. The new state, or null when nothing has changed. */
function kmpr_room_sky_tick($s)
{
    if (!empty($s['over']) || !isset($s['evs'])) {
        return null;
    }
    $t = kmpr_st_now() - $s['at'];
    if (!$s['duo']) {
        return $t > KMPR_SKY_MS + KMPR_SKY_LATE - 500 ? kmpr_sky_close($s, $s['pts'][0] <=> $s['pts'][1]) : null;
    }
    $new = false;
    foreach ($s['evs'] as $i => $e) {
        if ($s['got'][$i] === null && $t > $e[0] + kmpr_sky_life($e[1], $e[0]) + KMPR_SKY_LATE) {
            $s['got'][$i] = -1;
            $new          = true;
            if ($e[2] !== 2 && --$s['hearts'] <= 0) {
                return kmpr_sky_close($s, 0);
            }
        }
    }
    if ($t > $s['made'] - KMPR_SKY_BLOCK) {
        // forget what is long gone, then the next part of the evening
        $gone = 0;
        while ($gone < count($s['evs']) && $s['got'][$gone] !== null && $t > $s['evs'][$gone][0] + 12000) {
            $gone++;
        }
        $more       = kmpr_sky_part($s['made'], KMPR_SKY_BLOCK, $s['kinds'], 1);
        $s['evs']   = array_merge(array_slice($s['evs'], $gone), $more);
        $s['got']   = array_merge(array_slice($s['got'], $gone), array_fill(0, count($more), null));
        $s['base'] += $gone;
        $s['made'] += KMPR_SKY_BLOCK;
        $new        = true;
    }
    return $new ? $s : null;
}

/** $cmp > 0: blue has won, < 0: red, 0: nobody (always so when they play together). */
function kmpr_sky_close($s, $cmp)
{
    $s['over']   = true;
    $s['winner'] = $cmp === 0 ? 'draw' : ($cmp > 0 ? 0 : 1);
    if (!$s['duo']) {
        $k               = $cmp === 0 ? 2 : $s['winner'];
        $s['series'][$k] = (int) ($s['series'][$k] ?? 0) + 1;
    }
    return $s;
}

/** Somebody walks out: against each other the other one has won, together it simply ends. */
function kmpr_room_sky_left($s, $seat)
{
    $s            = kmpr_sky_close($s, $s['duo'] ? 0 : ($seat === 0 ? -1 : 1));
    $s['forfeit'] = $seat;
    return $s;
}

function kmpr_room_sky_move($s, $seat, $move, $r = array())
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    $t  = kmpr_st_now() - $s['at'];
    $ok = false;
    if (($move['a'] ?? '') === 'hit') {
        $s['arm'][$seat] = max(0, min(5, (int) ($move['g'] ?? 0)));
        $hit = array_slice(array_unique(array_map('intval', (array) ($move['h'] ?? array()))), 0, 24);
        $bad = array_slice(array_map('intval', (array) ($move['w'] ?? array())), 0, 12); // the same thing can be hit twice
        $key = (int) ($move['k'] ?? 0);
        if ($bad && $key && ($s['last'][$seat] ?? 0) === $key) {
            $bad = array(); // the same batch, sent again
        } elseif ($bad) {
            $s['last'][$seat] = $key;
        }
        foreach (array($hit, $bad) as $wrong => $ids) {
            foreach ($ids as $id) {
                $i = $id - $s['base'];
                $e = $s['evs'][$i] ?? null;
                if (!$e || $t < $e[0] - 400 || $t > $e[0] + kmpr_sky_life($e[1], $e[0]) + KMPR_SKY_LATE) {
                    continue;
                }
                if ($wrong) {
                    if ($e[2] === 1 - $seat) {
                        $s['pts'][$seat]  = max(0, $s['pts'][$seat] - KMPR_SKY_WRONG);
                        $s['bad'][$seat]++;
                        $ok = true;
                    }
                } elseif ($s['got'][$i] === null && ($e[2] === $seat || $e[2] === 2)) {
                    $s['got'][$i]     = $seat;
                    $s['pts'][$seat] += KMPR_SKY_KINDS[$e[1]][0];
                    $s['n'][$seat]++;
                    $ok = true;
                }
            }
        }
    }
    $s2 = kmpr_room_sky_tick($s);
    return $s2 ?: ($ok ? $s : new WP_Error('stale', ''));
}

function kmpr_room_sky_view($s, $seat)
{
    return array(
        'm'       => $s['m'],
        'now'     => kmpr_st_now(),
        'duo'     => $s['duo'],
        'kinds'   => $s['kinds'],
        'at'      => $s['at'],
        'until'   => $s['until'],
        'base'    => $s['base'],
        'evs'     => $s['evs'],
        'got'     => $s['got'],
        'pts'     => $s['pts'],
        'n'       => $s['n'],
        'bad'     => $s['bad'],
        'arm'     => $s['arm'] ?? array(0, 0),
        'hearts'  => $s['hearts'],
        'winner'  => $s['winner'],
        'over'    => $s['over'],
        'forfeit' => $s['forfeit'] ?? null,
        'series'  => $s['series'],
    );
}
