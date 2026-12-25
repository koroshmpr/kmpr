<?php
/**
 * Chairs of a table for four before the start: who sits opposite whom (= partners). Used by «حکم چهارنفره» (engine hokm4,
 * games-hokm-table.php); any other table can use it whose room has players[] with `i` (the person's own number) and `seat`
 * 0..3 (opposite = seat ^ 2) and `state` of the lobby. Client part: javascript/games/lib/chairs.js.
 *
 * Every function gets the room and returns the changed room (WP_Error when refused); the caller has checked who is asking
 * and that the match has not begun.
 * - players[]: own = chose this chair, mate = `i` of the partner they came with or agreed on. A pair counts only while both
 *   point at each other and sit opposite, so whoever moves away ends it.
 * - state: swap = open requests [from, to, ends], wait = [i => not before], tell = [i => [what, nick, until]].
 *
 * - An invitation carries the number of the inviter (`by` in the link): the guest sits opposite. Somebody who sits there only
 *   by chance moves to a free chair; somebody who chose the chair, or a pair, stays, and both are told.
 * - A request to change places needs the yes of the other one; silence is a no.
 * - «عوض کردن یارها» of the host never splits a pair of two others.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_CHAIRS_ASK  = 10; // seconds until a request is a no
const KMPR_CHAIRS_GAP  = 5;  // seconds between two requests of one person …
const KMPR_CHAIRS_NO   = 15; // … and after a no
const KMPR_CHAIRS_TELL = 8;  // seconds a line stays

/** Index in players[] of the person with number $i / on chair $seat, or null. */
function kmpr_chairs_person($r, $i)
{
    foreach ($r['players'] as $k => $p) {
        if ((int) $p['i'] === $i && empty($p['left'])) {
            return $k;
        }
    }
    return null;
}

function kmpr_chairs_at($r, $seat)
{
    foreach ($r['players'] as $k => $p) {
        if ((int) $p['seat'] === $seat) {
            return $k;
        }
    }
    return null;
}

/** The partner (index) this person came with or agreed on, or null. */
function kmpr_chairs_mate($r, $k)
{
    $p = $r['players'][$k];
    $q = isset($p['mate']) ? kmpr_chairs_person($r, (int) $p['mate']) : null;
    return $q !== null && ($r['players'][$q]['mate'] ?? null) === $p['i'] && ((int) $p['seat'] ^ 2) === (int) $r['players'][$q]['seat'] ? $q : null;
}

function kmpr_chairs_tell($r, $k, $what, $nick)
{
    $r['state']['tell'][$r['players'][$k]['i']] = array($what, $nick, time() + KMPR_CHAIRS_TELL);
    return $r;
}

/** A new person ($me without a chair) sits down; $by = number of the inviter or null. Null = no chair is free. */
function kmpr_chairs_join($r, $me, $by, $lobby)
{
    $free = array_values(array_diff(array(0, 2, 1, 3), array_map('intval', array_column($r['players'], 'seat'))));
    if (!$free) {
        return null;
    }
    $me['seat'] = $free[0];
    $h          = $by === null ? null : kmpr_chairs_person($r, $by);
    $tell       = '';
    if ($h !== null) {
        $seat = (int) $r['players'][$h]['seat'] ^ 2;
        $q    = kmpr_chairs_at($r, $seat);
        if ($q !== null && $lobby && empty($r['players'][$q]['own']) && kmpr_chairs_mate($r, $q) === null) {
            $r['players'][$q]['seat'] = $free[0]; // sat there by chance
            $r = kmpr_chairs_tell($r, $q, 'moved', $me['nick']);
            $q = null;
        }
        if ($q === null) {
            $me['seat']               = $seat;
            $me['mate']               = (int) $r['players'][$h]['i'];
            $r['players'][$h]['mate'] = $me['i'];
        } else {
            $tell = 'taken';
        }
    }
    $r['players'][] = $me;
    if ($tell && $lobby) {
        $r = kmpr_chairs_tell($r, count($r['players']) - 1, 'taken', $r['players'][$h]['nick']);
        $r = kmpr_chairs_tell($r, $h, 'came', $me['nick']);
    }
    return $r;
}

/** Number of the inviter: from the link, else from an invitation in the friends list. Only a person of this table counts. */
function kmpr_chairs_by($r, WP_REST_Request $req)
{
    $by = $req->get_param('by');
    if (is_scalar($by) && preg_match('/^\d{1,3}$/', (string) $by)) {
        return kmpr_chairs_person($r, (int) $by) === null ? null : (int) $by;
    }
    if (is_user_logged_in() && function_exists('kmpr_fr_invites') && function_exists('kmpr_acct_pid')) {
        foreach (kmpr_fr_invites(get_current_user_id()) as $x) {
            $k = $x['code'] === $r['code'] ? array_search(kmpr_acct_pid((int) $x['from']), array_column($r['players'], 'pid'), true) : false;
            if ($k !== false) {
                return (int) $r['players'][$k]['i'];
            }
        }
    }
    return null;
}

/** Takes a free chair (a robot changes at once) or asks the person who sits there. */
function kmpr_chairs_seat($r, $k, $seat)
{
    if ($seat < 0 || $seat > 3) {
        return new WP_Error('seat', 'این صندلی وجود ندارد.');
    }
    $me = $r['players'][$k];
    $t  = kmpr_chairs_at($r, $seat);
    if ($t === null) {
        $r['players'][$k]['seat'] = $seat;
        $r['players'][$k]['own']  = true;
        return $r;
    }
    if ($t === $k || ($seat ^ 2) === (int) $me['seat']) {
        return new WP_Error('seat', 'همین حالا با هم یارید.');
    }
    $now = time();
    foreach ($r['state']['swap'] ?? array() as $x) {
        if ($x[2] > $now && array_intersect(array($me['i'], $r['players'][$t]['i']), array($x[0], $x[1]))) {
            return new WP_Error('swap', 'یک درخواست هنوز جواب نگرفته؛ کمی صبر کن.');
        }
    }
    if (($r['state']['wait'][$me['i']] ?? 0) > $now) {
        return new WP_Error('wait', 'کمی صبر کن و دوباره بپرس.');
    }
    $r['state']['swap'][]          = array($me['i'], $r['players'][$t]['i'], $now + KMPR_CHAIRS_ASK);
    $r['state']['wait'][$me['i']] = $now + KMPR_CHAIRS_GAP;
    return $r;
}

/** Answer to the request of person number $from. */
function kmpr_chairs_answer($r, $k, $from, $yes)
{
    foreach ($r['state']['swap'] ?? array() as $n => $x) {
        $f = kmpr_chairs_person($r, (int) $x[0]);
        if ($x[0] !== $from || $x[1] !== $r['players'][$k]['i'] || $x[2] <= time() || $f === null) {
            continue;
        }
        array_splice($r['state']['swap'], $n, 1);
        if ($yes) {
            $seat                     = (int) $r['players'][$k]['seat'];
            $r['players'][$k]['seat'] = (int) $r['players'][$f]['seat'];
            $r['players'][$f]['seat'] = $seat;
            $r['players'][$k]['own']  = $r['players'][$f]['own'] = true;
            $z                        = kmpr_chairs_at($r, $seat ^ 2);
            if ($z !== null) { // the new partners belong together now
                $r['players'][$f]['mate'] = $r['players'][$z]['i'];
                $r['players'][$z]['mate'] = $r['players'][$f]['i'];
            }
        } else {
            $r['state']['wait'][$from] = time() + KMPR_CHAIRS_NO;
        }
        return kmpr_chairs_tell($r, $f, $yes ? 'yes' : 'no', $r['players'][$k]['nick']);
    }
    return new WP_Error('late', 'این درخواست تمام شده است.');
}

/** Requests that are over (no answer, somebody left): the new room, or null when there is nothing to do. */
function kmpr_chairs_due($r)
{
    $open = array();
    foreach ($r['state']['swap'] ?? array() as $x) {
        $f = kmpr_chairs_person($r, (int) $x[0]);
        $t = kmpr_chairs_person($r, (int) $x[1]);
        if ($f !== null && $t !== null && $x[2] > time()) {
            $open[] = $x;
        } elseif ($f !== null && $t !== null) {
            $r = kmpr_chairs_tell($r, $f, 'no', $r['players'][$t]['nick']);
        }
    }
    if (count($open) === count($r['state']['swap'] ?? array())) {
        return null;
    }
    $r['state']['swap'] = $open;
    return $r;
}

/** May person $k (the host) mix? Not while two others are a pair. */
function kmpr_chairs_can_mix($r, $k)
{
    foreach ($r['players'] as $x => $p) {
        $q = kmpr_chairs_mate($r, $x);
        if ($q !== null && $x !== $k && $q !== $k) {
            return false;
        }
    }
    return true;
}

/** The host stays, the other three chairs move round: each press gives another partner. */
function kmpr_chairs_mix($r, $k)
{
    if (!kmpr_chairs_can_mix($r, $k)) {
        return new WP_Error('pair', 'دو نفر با هم یار شده‌اند و جدا نمی‌شوند.');
    }
    $seat = (int) $r['players'][$k]['seat'];
    foreach ($r['players'] as $x => $p) {
        $d = ($p['seat'] - $seat) & 3;
        if ($d) {
            $r['players'][$x]['seat'] = ($seat + $d % 3 + 1) & 3;
            unset($r['players'][$x]['own']);
        }
    }
    return $r;
}

/** What person $k sees beside the players: the request to them, their own request, one line, may the host mix. */
function kmpr_chairs_view($r, $k)
{
    $i   = $r['players'][$k]['i'];
    $now = time();
    $out = array('ask' => null, 'sent' => null, 'tell' => null, 'mix' => kmpr_chairs_can_mix($r, 0));
    foreach ($r['state']['swap'] ?? array() as $x) {
        $o = $x[2] > $now && in_array($i, array($x[0], $x[1]), true) ? kmpr_chairs_person($r, (int) ($x[0] === $i ? $x[1] : $x[0])) : null;
        if ($o !== null) {
            $out[$x[0] === $i ? 'sent' : 'ask'] = array('i' => $r['players'][$o]['i'], 'seat' => (int) $r['players'][$o]['seat'], 'nick' => $r['players'][$o]['nick'], 'end' => $x[2]);
        }
    }
    $t = $r['state']['tell'][$i] ?? null;
    if ($t && $t[2] > $now) {
        $out['tell'] = array('k' => $t[0], 'nick' => $t[1], 'end' => $t[2]);
    }
    return $out;
}
