<?php
/**
 * «پوکر تاس» (engine `dice-poker`) — online room handler.
 *
 * Turn-based, 2 seats, best of 3/5/7 hands. Every die is rolled on the server (random_int), the client only
 * sends which dice it holds, so nobody can fake a roll. Each hand: starter plays its turn (up to 3 rolls,
 * holding dice in between), then the other seat; hands are compared (rank → groups → kickers).
 * The previous hand stays in `last` so both players see the comparison before the next one starts.
 *
 * Ranks: 0 هیچ · 1 جفت · 2 دو جفت · 3 سه‌تایی · 4 ردیف · 5 فول · 6 چهارتایی · 7 پنج‌تایی
 * (same order as RANKS in javascript/games/engines/dice-poker.js — keep both in sync).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_DICE_ROLLS = 3;

add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['dice-poker'] = array(
        'init'  => 'kmpr_room_dice_init',
        'move'  => 'kmpr_room_dice_move',
        'view'  => null,
        // the comparison of a finished hand is on screen for a moment before the next one
        'clock' => array('time' => 30, 'slow' => 7, 'bot' => 'kmpr_dice_bot', 'show' => fn($was, $s) => $s['hand'] !== $was['hand'] ? 5 : 2),
    );
    return $handlers;
});

/**
 * Hand value: [rank, ...tie-break values] — compare element by element.
 */
function kmpr_dice_eval($dice)
{
    $c = array_count_values(array_map('intval', $dice));
    // groups: count desc, then face desc
    $g = array();
    foreach ($c as $face => $n) {
        $g[] = array($n, (int) $face);
    }
    usort($g, function ($a, $b) {
        return $b[0] <=> $a[0] ?: $b[1] <=> $a[1];
    });
    $counts = array_column($g, 0);
    $faces  = array_column($g, 1);
    $sorted = array_map('intval', $dice);
    sort($sorted);
    $straight = count($c) === 5 && ($sorted[4] - $sorted[0] === 4);
    if ($counts[0] === 5) {
        $rank = 7;
    } elseif ($counts[0] === 4) {
        $rank = 6;
    } elseif ($counts[0] === 3 && $counts[1] === 2) {
        $rank = 5;
    } elseif ($straight) {
        $rank = 4;
    } elseif ($counts[0] === 3) {
        $rank = 3;
    } elseif ($counts[0] === 2 && $counts[1] === 2) {
        $rank = 2;
    } elseif ($counts[0] === 2) {
        $rank = 1;
    } else {
        $rank = 0;
    }
    return array_merge(array($rank), $faces);
}

function kmpr_dice_cmp($a, $b)
{
    $n = max(count($a), count($b));
    for ($i = 0; $i < $n; $i++) {
        $d = ($a[$i] ?? 0) <=> ($b[$i] ?? 0);
        if ($d) {
            return $d;
        }
    }
    return 0;
}

function kmpr_room_dice_init($opts, $prev = null)
{
    $best = (int) ($opts['best_of'] ?? ($prev['best_of'] ?? 3));
    $best = in_array($best, array(3, 5, 7), true) ? $best : 3;
    $starter = $prev ? 1 - (int) $prev['first'] : 0;
    return array(
        'best_of' => $best,
        'need'    => (int) ceil($best / 2),
        'hand'    => 1,
        'first'   => $starter,   // who opened the match (alternates on rematch)
        'starter' => $starter,   // who opens this hand
        'turn'    => $starter,
        'dice'    => array(array(0, 0, 0, 0, 0), array(0, 0, 0, 0, 0)),
        'held'    => array(array(0, 0, 0, 0, 0), array(0, 0, 0, 0, 0)),
        'rolls'   => array(0, 0),
        'done'    => array(false, false),
        'score'   => array(0, 0),
        'last'    => null,
        'winner'  => null,
        'over'    => false,
        'series'  => $prev['series'] ?? array(0, 0, 0),
    );
}

function kmpr_room_dice_move($s, $seat, $move)
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    if ((int) $s['turn'] !== $seat || !empty($s['done'][$seat])) {
        return new WP_Error('turn', 'نوبت حریف است.');
    }
    $a = (string) ($move['a'] ?? '');
    if ($a === 'roll') {
        if ($s['rolls'][$seat] >= KMPR_DICE_ROLLS) {
            return new WP_Error('rolls', 'سه بار تاس ریختی؛ باید بایستی.');
        }
        $hold = array_slice(array_map(function ($v) {
            return $v ? 1 : 0;
        }, (array) ($move['hold'] ?? array())), 0, 5);
        $hold = array_pad($hold, 5, 0);
        if ($s['rolls'][$seat] === 0) {
            $hold = array(0, 0, 0, 0, 0); // nothing to hold before the first roll
        }
        for ($i = 0; $i < 5; $i++) {
            if (!$hold[$i]) {
                $s['dice'][$seat][$i] = random_int(1, 6);
            }
        }
        $s['held'][$seat] = $hold;
        $s['rolls'][$seat]++;
        $s['seq'] = (int) ($s['seq'] ?? 0) + 1; // lets clients animate exactly once per roll
        if ($s['rolls'][$seat] >= KMPR_DICE_ROLLS) {
            return kmpr_dice_stand($s, $seat);
        }
        return $s;
    }
    if ($a === 'stand') {
        if ($s['rolls'][$seat] < 1) {
            return new WP_Error('roll_first', 'اول تاس بریز.');
        }
        return kmpr_dice_stand($s, $seat);
    }
    return new WP_Error('move', 'حرکت نامعتبر.');
}

/** What a careful player does: stands when ahead, else keeps what makes the hand and rolls the rest. */
function kmpr_dice_bot($s, $seat)
{
    if ($s['rolls'][$seat] < 1) {
        return array('a' => 'roll');
    }
    $dice  = array_map('intval', $s['dice'][$seat]);
    $mine  = kmpr_dice_eval($dice);
    $his   = $s['done'][1 - $seat] ? kmpr_dice_eval($s['dice'][1 - $seat]) : null;
    if ($his ? kmpr_dice_cmp($mine, $his) > 0 : $mine[0] >= 4) {
        return array('a' => 'stand');
    }
    $count = array_count_values($dice);
    $keep  = array_keys(array_filter($count, fn($n) => $n > 1));
    if ($mine[0] === 5 || $mine[0] === 7) {
        $keep = $mine[0] === 5 ? array($mine[1]) : array(); // behind with a full house: from the three on; with five equal: all again
    } elseif (!$keep && $mine[0] !== 4) {
        foreach (array(array(2, 3, 4, 5), array(1, 2, 3, 4), array(3, 4, 5, 6)) as $run) {
            if (!array_diff($run, $dice)) {
                $keep = $run; // four in a row, one missing
                break;
            }
        }
    }
    $keep = $keep ?: ($mine[0] === 7 ? array() : array(max($dice)));
    return array('a' => 'roll', 'hold' => array_map(fn($d) => in_array($d, $keep, true) ? 1 : 0, $dice));
}

function kmpr_dice_stand($s, $seat)
{
    $s['done'][$seat] = true;
    if (empty($s['done'][1 - $seat])) {
        $s['turn'] = 1 - $seat;
        return $s;
    }
    // both played → compare
    $h = array(kmpr_dice_eval($s['dice'][0]), kmpr_dice_eval($s['dice'][1]));
    $c = kmpr_dice_cmp($h[0], $h[1]);
    $w = $c === 0 ? 'draw' : ($c > 0 ? 0 : 1);
    if ($w !== 'draw') {
        $s['score'][$w]++;
    }
    $s['last'] = array('hand' => $s['hand'], 'dice' => $s['dice'], 'rank' => array($h[0][0], $h[1][0]), 'winner' => $w);
    foreach (array(0, 1) as $p) {
        if ($s['score'][$p] >= $s['need']) {
            $s['over']   = true;
            $s['winner'] = $p;
            $s['series'][$p]++;
            return $s;
        }
    }
    // next hand: the other seat opens
    $s['hand']++;
    $s['starter'] = 1 - (int) $s['starter'];
    $s['turn']    = $s['starter'];
    $s['dice']    = array(array(0, 0, 0, 0, 0), array(0, 0, 0, 0, 0));
    $s['held']    = array(array(0, 0, 0, 0, 0), array(0, 0, 0, 0, 0));
    $s['rolls']   = array(0, 0);
    $s['done']    = array(false, false);
    return $s;
}
