<?php
/**
 * «استایل روز» (engine `style`) — outfit rules, the daily runway and the online duel.
 *
 * Data: inc/data/style.json, generated from javascript/games/engines/style-data.js (never edit it by hand;
 * `node tools/game-qc/new-games/style.test.js --data`). kmpr_st_parse() and kmpr_st_score() mirror
 * javascript/games/engines/style-rules.js in integers; the test compares both. Change both or none.
 *
 * Runway: one row per player and day in `kmpr_game_looks` (a voter without a look has an empty `look`). `pairs` holds the
 * pairs that player has judged. Rows live for 3 days. Looks of «ویترین کارکید» are computed, never stored or ranked.
 *
 * Duel (room handler, 2 seats): best of 3 themes, 90 s each. phase dress → show → dress … → over.
 * Moves: {a:'look', r, l, ok:0|1} (draft / final) · {a:'next', r} · {a:'tick'}. No cron: every move first applies deadlines.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_ST_DB       = '1';
const KMPR_ST_LEN      = 28;      // characters of an outfit code
const KMPR_ST_VOTES    = 60;      // votes per player and day
const KMPR_ST_SHOP     = 12;      // looks of the shop window per day
const KMPR_ST_DRESS    = 90000;
const KMPR_ST_INTRO    = 3500;
const KMPR_ST_GRACE    = 3000;    // the last look of a slow phone may still arrive
const KMPR_ST_SHOW     = 20000;

/* =========================================================================
 * Rules
 * ====================================================================== */
function kmpr_st_data()
{
    static $d = null;
    if ($d === null) {
        $d = (array) json_decode((string) file_get_contents(__DIR__ . '/data/style.json'), true);
    }
    return $d;
}

/** One base-36 character → number, -1 when it is not one. */
function kmpr_st_n($c)
{
    return preg_match('/^[0-9a-z]$/D', $c) ? (int) base_convert($c, 36, 10) : -1;
}

function kmpr_st_needs($l)
{
    return $l['D'] ? kmpr_st_data()['long'][$l['D']['i']] : array(1, 1, 1);
}

/** Code → look, or null when anything about it is not allowed. */
function kmpr_st_parse($code)
{
    if (!is_string($code) || !preg_match('/^[0-9a-z-]{' . KMPR_ST_LEN . '}$/D', $code)) {
        return null;
    }
    $d = kmpr_st_data();
    $l = array('skin' => kmpr_st_n($code[0]), 'hair' => kmpr_st_n($code[1]), 'hc' => kmpr_st_n($code[2]), 'A' => array());
    if ($l['skin'] < 0 || $l['skin'] >= count($d['skins']) || $l['hair'] < 0 || $l['hair'] >= count($d['hairs']) || $l['hc'] < 0 || $l['hc'] >= count($d['hairColors'])) {
        return null;
    }
    $colors = count($d['colors']);
    $at     = 3;
    foreach (array('T', 'O', 'B', 'D', 'H', 'S', 'G') as $s) {
        $n   = in_array($s, array('S', 'G'), true) ? 2 : 3;
        $t   = substr($code, $at, $n);
        $at += $n;
        if ($t === str_repeat('-', $n)) {
            $l[$s] = null;
            continue;
        }
        $x = array('i' => kmpr_st_n($t[0]) - 1, 'c' => kmpr_st_n($t[1]), 'p' => $n === 3 ? kmpr_st_n($t[2]) : 0);
        if ($x['i'] < 0 || $x['i'] >= count($d[$s]) || $x['c'] < 0 || $x['c'] >= $colors || $x['p'] < 0 || $x['p'] >= count($d['patterns'])) {
            return null;
        }
        $l[$s] = $x;
    }
    $last  = -1;
    $end   = false;
    $zones = array();
    for ($k = 0; $k < 3; $k++, $at += 2) {
        $t = substr($code, $at, 2);
        if ($t === '--') {
            $end = true;
            continue;
        }
        $x = array('i' => kmpr_st_n($t[0]) - 1, 'c' => kmpr_st_n($t[1]));
        if ($end || $x['i'] <= $last || $x['i'] >= count($d['A']) || $x['c'] < 0 || $x['c'] >= $colors || in_array($d['zones'][$x['i']], $zones, true)) {
            return null;
        }
        $last     = $x['i'];
        $zones[]  = $d['zones'][$x['i']];
        $l['A'][] = $x;
    }
    list($t, $b, $o) = kmpr_st_needs($l);
    if (!$l['H'] || !$l['S'] || (bool) $l['T'] !== (bool) $t || (bool) $l['B'] !== (bool) $b || ($l['O'] && !$o)) {
        return null;
    }
    return $l;
}

function kmpr_st_encode($l)
{
    $c = fn($n) => base_convert((string) $n, 10, 36);
    $o = $c($l['skin']) . $c($l['hair']) . $c($l['hc']);
    foreach (array('T', 'O', 'B', 'D', 'H') as $s) {
        $o .= $l[$s] ? $c($l[$s]['i'] + 1) . $c($l[$s]['c']) . $c($l[$s]['p']) : '---';
    }
    foreach (array('S', 'G') as $s) {
        $o .= $l[$s] ? $c($l[$s]['i'] + 1) . $c($l[$s]['c']) : '--';
    }
    for ($k = 0; $k < 3; $k++) {
        $o .= isset($l['A'][$k]) ? $c($l['A'][$k]['i'] + 1) . $c($l['A'][$k]['c']) : '--';
    }
    return $o;
}

/** array(total, theme 0-45, colours 0-35, balance 0-20) — see score() in style-rules.js. */
function kmpr_st_score($l, $theme)
{
    $d = kmpr_st_data();
    list(, $form, $wx, $tags, $pal) = $d['themes'][$theme];
    $body = array();
    foreach (array('T', 'O', 'B', 'D', 'H', 'S', 'G') as $s) {
        if ($l[$s]) {
            $body[] = array($d[$s][$l[$s]['i']], $l[$s]['c']);
        }
    }
    $all = $body;
    foreach ($l['A'] as $a) {
        $all[] = array($d['A'][$a['i']], $a['c']);
    }

    // theme
    $f10  = intdiv(array_sum(array_map(fn($x) => $x[0][2], $body)) * 10, count($body));
    $off  = max(0, abs($f10 - $form * 10) - 4);
    $pf   = max(0, 16 - intdiv($off * 3, 2));
    $warm = array_sum(array_map(fn($x) => $x[0][3], $all));
    list($lo, $hi) = array(array(0, 2), array(1, 4), array(4, 6), array(6, 99))[$wx];
    $miss = $warm < $lo ? $lo - $warm : ($warm > $hi ? $warm - $hi : 0);
    $pw   = max(0, 13 - 4 * $miss);
    $hit  = count(array_filter($all, fn($x) => strpbrk($x[0][4], $tags) !== false));
    $pt   = min(10, $hit * 2);
    $pp   = min(6, 3 * count(array_filter($all, fn($x) => in_array($x[1], $pal, true))));

    // colours
    $count = array_count_values(array_column($body, 1));
    $hues  = array_unique(array_filter(array_map(fn($c) => $d['colors'][$c][2], array_keys($count)), fn($h) => $h >= 0));
    sort($hues);
    $gap    = fn($a, $b) => min(($a - $b + 12) % 12, ($b - $a + 12) % 12);
    $groups = array();
    foreach ($hues as $h) {
        if (!array_filter($groups, fn($g) => $gap($g, $h) <= 1)) {
            $groups[] = $h;
        }
    }
    $n     = count($groups);
    $color = $n === 0 ? 22 : ($n === 1 ? 30 : ($n === 2 ? ($gap($groups[0], $groups[1]) >= 4 ? 29 : 20) : ($n === 3 ? 12 : 5)));
    $color += (max($count) > 1 ? 5 : 0) - (count($count) > 4 ? 5 : 0);
    if (count($count) === 1) {
        $color = 18; // one colour from head to toe is not a choice
    }

    // balance
    $pats   = array();
    $lights = array();
    foreach (array('T', 'O', 'B', 'D', 'H') as $s) {
        if ($l[$s]) {
            $lights[] = $d['colors'][$l[$s]['c']][3];
            if ($l[$s]['p']) {
                $pats[] = $l[$s]['p'];
            }
        }
    }
    $k     = count($pats);
    $ppat  = $k === 0 ? 6 : ($k === 1 ? 10 : ($k === 2 ? ($pats[0] === $pats[1] ? 7 : 4) : ($k === 3 ? 1 : 0)));
    $extra = count($l['A']) + ($l['G'] ? 1 : 0);
    $pe    = $extra === 0 ? 1 : ($extra <= 3 ? 5 : 3);
    $range = max($lights) - min($lights);
    $pl    = $range >= 2 ? 5 : ($range === 1 ? 3 : 1);
    $a     = $pf + $pw + $pt + $pp;
    $b     = $ppat + $pe + $pl;
    if ($a < 22) { // nice, but for another occasion
        $color = intdiv($color * $a, 22);
        $b     = intdiv($b * $a, 22);
    }
    return array($a + $color + $b, $a, $color, $b);
}

/** Days since 1970 in Tehran (fixed +03:30 since 2022), same as dayOf() in style-rules.js. */
function kmpr_st_day()
{
    return intdiv((int) apply_filters('kmpr_st_time', time()) + 12600, DAY_IN_SECONDS);
}

function kmpr_st_theme($day)
{
    return ($day * 37 + 11) % count(kmpr_st_data()['themes']);
}

/** A look that keeps the rules. $rnd($n) → 0 … n-1. */
function kmpr_st_random($rnd, $theme)
{
    $d    = kmpr_st_data();
    $pal  = $d['themes'][$theme][4];
    $pool = array_merge($pal, $pal, array($rnd(8), $rnd(8), $rnd(count($d['colors']))));
    $col  = fn() => $pool[$rnd(count($pool))];
    $pats = 0;
    $mk   = function ($s) use ($rnd, $col, $d, &$pats) {
        $p     = $rnd(10) < 3 && $pats < 2 ? 1 + $rnd(count($d['patterns']) - 1) : 0;
        $pats += $p ? 1 : 0;
        return array('i' => $rnd(count($d[$s])), 'c' => $col(), 'p' => $p);
    };
    $l = array('skin' => $rnd(count($d['skins'])), 'hair' => $rnd(count($d['hairs'])), 'hc' => $rnd(count($d['hairColors'])), 'A' => array(), 'T' => null, 'O' => null, 'B' => null, 'D' => $rnd(2) ? $mk('D') : null);
    list($t, $b, $o) = kmpr_st_needs($l);
    $l['T'] = $t ? $mk('T') : null;
    $l['B'] = $b ? $mk('B') : null;
    $l['O'] = $o && $rnd(2) ? $mk('O') : null;
    $l['H'] = $mk('H');
    $l['S'] = array('i' => $rnd(count($d['S'])), 'c' => $col());
    $l['G'] = $rnd(7) ? array('i' => $rnd(count($d['G'])), 'c' => $col()) : null;
    for ($k = $rnd(3); $k > 0; $k--) {
        $i = $rnd(count($d['A']));
        if (!in_array($d['zones'][$i], array_map(fn($a) => $d['zones'][$a['i']], $l['A']), true)) {
            $l['A'][] = array('i' => $i, 'c' => $rnd(2) ? 12 : $col());
        }
    }
    usort($l['A'], fn($x, $y) => $x['i'] <=> $y['i']);
    return $l;
}

/** Codes of «ویترین کارکید» for a day: the same for everybody, computed from the day number. */
function kmpr_st_shop($day)
{
    static $memo = array();
    if (isset($memo[$day])) {
        return $memo[$day];
    }
    $x     = $day * 7919 + 17;
    $rnd   = function ($n) use (&$x) {
        $x = ($x * 48271) % 2147483647;
        return intdiv($x, 7) % $n;
    };
    $theme = kmpr_st_theme($day);
    $out   = array();
    for ($k = 0; $k < KMPR_ST_SHOP; $k++) {
        $best = null;
        $top  = -1;
        for ($i = 0; $i < 10; $i++) {
            $l = kmpr_st_random($rnd, $theme);
            $p = kmpr_st_score($l, $theme)[0];
            if ($p > $top) {
                list($best, $top) = array($l, $p);
            }
        }
        $out[] = kmpr_st_encode($best);
    }
    return $memo[$day] = $out;
}

/* =========================================================================
 * Runway: storage
 * ====================================================================== */
function kmpr_st_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_game_looks';
}

add_action('init', function () {
    if (get_option('kmpr_st_db') === KMPR_ST_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    $t = kmpr_st_table();
    dbDelta("CREATE TABLE {$t} (
  id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  day int(10) unsigned NOT NULL,
  player_id char(36) NOT NULL,
  nick varchar(24) NOT NULL DEFAULT '',
  look varchar(28) NOT NULL DEFAULT '',
  seen smallint(5) unsigned NOT NULL DEFAULT 0,
  wins smallint(5) unsigned NOT NULL DEFAULT 0,
  votes smallint(5) unsigned NOT NULL DEFAULT 0,
  pairs varchar(1500) NOT NULL DEFAULT ',',
  PRIMARY KEY  (id),
  UNIQUE KEY one (day,player_id),
  KEY fair (day,seen)
) {$wpdb->get_charset_collate()};");
    update_option('kmpr_st_db', KMPR_ST_DB, true);
}, 7);

/* Today, yesterday (results) and the day before it. The row of day 0 is no look: its `wins` = all votes this player ever won. */
add_action('kmpr_games_cleanup', function () {
    global $wpdb;
    $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_st_table() . ' WHERE day > 0 AND day < %d', kmpr_st_day() - 2)); // phpcs:ignore
}, 21);

function kmpr_st_row($day, $pid)
{
    global $wpdb;
    return $wpdb->get_row($wpdb->prepare('SELECT * FROM ' . kmpr_st_table() . ' WHERE day = %d AND player_id = %s', $day, $pid), ARRAY_A); // phpcs:ignore
}

function kmpr_st_sign($day, $pid, $a, $b, $la, $lb)
{
    return substr(hash_hmac('sha256', "st|{$day}|{$pid}|{$a}|{$b}|{$la}|{$lb}", wp_salt('nonce')), 0, 24);
}

function kmpr_st_pair_key($a, $b)
{
    $k = array((string) $a, (string) $b);
    sort($k, SORT_STRING);
    return implode('-', $k);
}

/**
 * The next pair for a voter: least-seen real looks first, then a real look beside the shop window (at most twice per
 * look), then a few pairs of the shop window alone. Returns array(a, b) of array(id, look, shop) or null.
 */
function kmpr_st_next_pair($day, $pid, $me)
{
    global $wpdb;
    $done = (string) ($me['pairs'] ?? ',');
    if ((int) ($me['votes'] ?? 0) >= KMPR_ST_VOTES) {
        return null;
    }
    $rows = (array) $wpdb->get_results($wpdb->prepare('SELECT id, look, seen FROM ' . kmpr_st_table() . " WHERE day = %d AND look <> '' AND player_id <> %s ORDER BY seen ASC, id ASC LIMIT 60", $day, $pid), ARRAY_A); // phpcs:ignore
    // Equal «seen» → a different order for every voter, so the votes spread.
    $mix = fn($id) => crc32($pid . '|' . $id);
    usort($rows, fn($x, $y) => (int) $x['seen'] <=> (int) $y['seen'] ?: $mix($x['id']) <=> $mix($y['id']));
    $real = array_map(fn($r) => array('id' => (string) (int) $r['id'], 'look' => $r['look'], 'shop' => 0), $rows);
    $shop = array();
    foreach (kmpr_st_shop($day) as $k => $code) {
        $shop[] = array('id' => 's' . $k, 'look' => $code, 'shop' => 1);
    }
    usort($shop, fn($x, $y) => $mix($x['id']) <=> $mix($y['id']));
    $new  = fn($a, $b) => $a['look'] !== $b['look'] && strpos($done, ',' . kmpr_st_pair_key($a['id'], $b['id']) . ',') === false;
    $side = fn($a, $b) => crc32($pid . $a['id'] . $b['id']) % 2 ? array($a, $b) : array($b, $a);
    foreach ($real as $i => $a) {
        foreach (array_slice($real, $i + 1) as $b) {
            if ($new($a, $b)) {
                return $side($a, $b);
            }
        }
    }
    foreach ($real as $a) {
        if (preg_match_all('/,' . $a['id'] . '-s\d+(?=,)/', $done) >= 2) {
            continue;
        }
        foreach ($shop as $b) {
            if ($new($a, $b)) {
                return $side($a, $b);
            }
        }
    }
    if (preg_match_all('/,s\d+-s\d+(?=,)/', $done) < 8) {
        foreach ($shop as $i => $a) {
            foreach (array_slice($shop, $i + 1) as $b) {
                if ($new($a, $b)) {
                    return $side($a, $b);
                }
            }
        }
    }
    return null;
}

/** Order of a day: a look seen twice cannot beat one that won 30 of 35. */
const KMPR_ST_RATE = '((wins + 1) * 1000 DIV (seen + 2))';

/** Place of one look among the looks of its day that somebody has seen: array(rank, of); rank 0 = nobody saw it yet. */
function kmpr_st_place($day, $me)
{
    global $wpdb;
    $t  = kmpr_st_table();
    $sc = KMPR_ST_RATE;
    $of = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE day = %d AND look <> '' AND seen > 0", $day)); // phpcs:ignore
    if ((int) $me['seen'] < 1) {
        return array(0, $of);
    }
    $mine = intdiv(((int) $me['wins'] + 1) * 1000, (int) $me['seen'] + 2);
    return array(1 + (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE day = %d AND look <> '' AND seen > 0 AND ({$sc} > %d OR ({$sc} = %d AND (seen > %d OR (seen = %d AND id < %d))))", $day, $mine, $mine, $me['seen'], $me['seen'], $me['id'])), $of); // phpcs:ignore
}

/** All votes a player ever won (row of day 0). */
function kmpr_st_career($pid)
{
    global $wpdb;
    return (int) $wpdb->get_var($wpdb->prepare('SELECT wins FROM ' . kmpr_st_table() . ' WHERE day = 0 AND player_id = %s', $pid)); // phpcs:ignore
}

/** What the runway screen needs: the next pair (signed), the player's own look and the votes given today. */
function kmpr_st_reply($day, $pid, $extra = array())
{
    $me  = kmpr_st_row($day, $pid);
    $p   = kmpr_st_next_pair($day, $pid, $me);
    $out = array('ok' => true, 'day' => $day, 'theme' => kmpr_st_theme($day), 'votes' => (int) ($me['votes'] ?? 0), 'mine' => null, 'career' => kmpr_st_career($pid), 'pair' => null);
    if ($me && $me['look'] !== '') {
        list($rank, $of) = kmpr_st_place($day, $me);
        $out['mine'] = array('look' => $me['look'], 'seen' => (int) $me['seen'], 'wins' => (int) $me['wins'], 'rank' => $rank, 'of' => $of);
    }
    if ($p) {
        $out['pair'] = array('a' => $p[0], 'b' => $p[1], 'sig' => kmpr_st_sign($day, $pid, $p[0]['id'], $p[1]['id'], $p[0]['look'], $p[1]['look']));
    }
    return $extra + $out;
}

/** Look and nickname behind an id of a pair, or null. */
function kmpr_st_by_id($day, $id)
{
    global $wpdb;
    if (preg_match('/^s(\d{1,2})$/D', $id, $m)) {
        $code = kmpr_st_shop($day)[(int) $m[1]] ?? null;
        return $code ? array('look' => $code, 'nick' => '', 'shop' => 1) : null;
    }
    if (!preg_match('/^\d{1,18}$/D', $id)) {
        return null;
    }
    $r = $wpdb->get_row($wpdb->prepare('SELECT look, nick, player_id FROM ' . kmpr_st_table() . " WHERE id = %d AND day = %d AND look <> ''", $id, $day), ARRAY_A); // phpcs:ignore
    return $r ? array('look' => $r['look'], 'nick' => $r['nick'], 'shop' => 0, 'pid' => $r['player_id']) : null;
}

/** Best looks of a finished day + the player's own place. */
function kmpr_st_top($day, $pid)
{
    global $wpdb;
    $t    = kmpr_st_table();
    $sc   = KMPR_ST_RATE;
    $rows = (array) $wpdb->get_results($wpdb->prepare("SELECT player_id, nick, look, seen, wins, {$sc} sc FROM {$t} WHERE day = %d AND look <> '' AND seen > 0 ORDER BY sc DESC, seen DESC, id ASC LIMIT 10", $day), ARRAY_A); // phpcs:ignore
    $out  = array('ok' => true, 'day' => $day, 'theme' => kmpr_st_theme($day), 'rows' => array(), 'me' => null, 'career' => kmpr_st_career($pid));
    foreach ($rows as $r) {
        $out['rows'][] = array('nick' => $r['nick'], 'look' => $r['look'], 'seen' => (int) $r['seen'], 'wins' => (int) $r['wins'], 'me' => $r['player_id'] === $pid, 'career' => kmpr_st_career($r['player_id']));
    }
    $me = kmpr_st_row($day, $pid);
    if ($me && $me['look'] !== '') {
        list($rank, $of) = kmpr_st_place($day, $me);
        $out['me'] = array('look' => $me['look'], 'seen' => (int) $me['seen'], 'wins' => (int) $me['wins'], 'rank' => $rank, 'of' => $of);
    }
    return $out;
}

/* =========================================================================
 * Runway: REST (POST only, the player id never appears in an address)
 * ====================================================================== */
add_action('rest_api_init', function () {
    $route = function ($path, $rate, callable $fn) {
        register_rest_route('kmpr/v1', '/games/style/' . $path, array(
            'methods'             => 'POST',
            'permission_callback' => '__return_true',
            'callback'            => function (WP_REST_Request $req) use ($path, $rate, $fn) {
                // Many phones share one address here, so the limits per address are wide; the real limits are per player.
                if (!kmpr_room_rate('st' . $path, $rate, 10 * MINUTE_IN_SECONDS)) {
                    return kmpr_game_error('کمی آهسته‌تر! چند دقیقه دیگر دوباره امتحان کن.', 429, 'rate');
                }
                $pid = strtolower((string) $req->get_param('player_id'));
                if (!kmpr_game_valid_player($pid)) {
                    return kmpr_game_error('شناسه بازیکن معتبر نیست.', 400, 'bad_player');
                }
                $res = rest_ensure_response($fn($req, $pid, kmpr_st_day()));
                $res->header('Cache-Control', 'no-store');
                return $res;
            },
        ));
    };

    $route('pair', 600, fn($req, $pid, $day) => kmpr_st_reply($day, $pid));
    $route('top', 300, fn($req, $pid, $day) => kmpr_st_top($day - 1, $pid));

    $route('look', 90, function ($req, $pid, $day) {
        global $wpdb;
        $code = (string) $req->get_param('look');
        if (!kmpr_st_parse($code)) {
            return kmpr_game_error('این استایل کامل نیست. یک بار دیگر بفرست.', 400, 'look');
        }
        if ((int) $req->get_param('day') !== $day) {
            return kmpr_game_error('روز عوض شد و موضوع تازه آمد. برای موضوع امروز استایل بساز.', 409, 'day');
        }
        $key = 'kmpr_stl_' . substr(hash('sha256', $pid), 0, 20);
        $n   = (int) get_transient($key);
        if ($n >= 10) {
            return kmpr_game_error('امروز زیاد عوضش کردی. کمی بعد دوباره بفرست.', 429, 'rate');
        }
        set_transient($key, $n + 1, HOUR_IN_SECONDS);
        $me = kmpr_room_player_input($req);
        if (is_wp_error($me)) {
            return kmpr_game_error($me->get_error_message(), 400, 'bad_player');
        }
        $nick = kmpr_game_clean_nick($me['nick']);
        $nick = $nick === '' || kmpr_st_rude($nick) ? 'مهمان' : mb_substr($nick, 0, 24);
        // A new look starts from zero; sending the same one again changes nothing.
        $ok = $wpdb->query($wpdb->prepare('INSERT INTO ' . kmpr_st_table() . " (day, player_id, nick, look) VALUES (%d, %s, %s, %s)
            ON DUPLICATE KEY UPDATE nick = VALUES(nick), seen = IF(look = VALUES(look), seen, 0), wins = IF(look = VALUES(look), wins, 0), look = VALUES(look)", $day, $pid, $nick, $code)); // phpcs:ignore
        return $ok === false ? kmpr_game_error('ثبت نشد. یک بار دیگر بزن.', 500, 'db') : kmpr_st_reply($day, $pid, array('sent' => true));
    });

    $route('vote', 600, function ($req, $pid, $day) {
        global $wpdb;
        $t    = kmpr_st_table();
        $a    = (string) $req->get_param('a');
        $b    = (string) $req->get_param('b');
        $pick = (int) $req->get_param('w');
        $x    = kmpr_st_by_id($day, $a);
        $y    = kmpr_st_by_id($day, $b);
        if (!in_array($pick, array(0, 1), true) || !$x || !$y || $a === $b || !hash_equals(kmpr_st_sign($day, $pid, $a, $b, $x['look'], $y['look']), (string) $req->get_param('sig'))) {
            // a look was replaced or the day changed since this pair was handed out
            return kmpr_st_reply($day, $pid, array('counted' => false));
        }
        $wpdb->query($wpdb->prepare("INSERT IGNORE INTO {$t} (day, player_id) VALUES (%d, %s)", $day, $pid)); // phpcs:ignore
        $key  = kmpr_st_pair_key($a, $b);
        // One statement decides whether this vote counts: the same pair twice, or one too many, changes no row.
        $done = $wpdb->query($wpdb->prepare("UPDATE {$t} SET pairs = CONCAT(pairs, %s), votes = votes + 1 WHERE day = %d AND player_id = %s AND votes < %d AND pairs NOT LIKE %s", $key . ',', $day, $pid, KMPR_ST_VOTES, '%,' . $wpdb->esc_like($key) . ',%')); // phpcs:ignore
        if ($done) {
            foreach (array(array($a, $x, 0), array($b, $y, 1)) as list($id, $z, $k)) {
                if (!$z['shop']) {
                    $wpdb->query($wpdb->prepare("UPDATE {$t} SET seen = seen + 1, wins = wins + %d WHERE id = %d AND day = %d AND look = %s AND player_id <> %s", $pick === $k ? 1 : 0, $id, $day, $z['look'], $pid)); // phpcs:ignore
                    if ($pick === $k && $z['pid'] !== $pid) {
                        $wpdb->query($wpdb->prepare("INSERT INTO {$t} (day, player_id, wins) VALUES (0, %s, 1) ON DUPLICATE KEY UPDATE wins = LEAST(wins + 1, 65000)", $z['pid'])); // phpcs:ignore
                    }
                }
            }
        }
        return kmpr_st_reply($day, $pid, array('counted' => (bool) $done, 'names' => array($x['nick'], $y['nick'])));
    });
});

/** Nicknames on the runway are public: rude ones become «مهمان». */
function kmpr_st_rude($nick)
{
    $n = str_replace(array(' ', "\u{200C}", 'ي', 'ك', '_', '.', '-'), array('', '', 'ی', 'ک', '', '', ''), mb_strtolower($nick));
    foreach (array('کیر', 'کسکش', 'جنده', 'حرومزاده', 'حرامزاده', 'گاییدم', 'کونی', 'جاکش', 'دیوث', 'fuck', 'shit', 'bitch') as $w) {
        if (mb_strpos($n, $w) !== false) {
            return true;
        }
    }
    return false;
}

/* =========================================================================
 * Duel
 * ====================================================================== */
add_filter('kmpr_game_room_handlers', function ($handlers) {
    $handlers['style'] = array('init' => 'kmpr_room_st_init', 'move' => 'kmpr_room_st_move', 'view' => 'kmpr_room_st_view', 'concurrent' => true);
    return $handlers;
});

function kmpr_st_now()
{
    return (int) round(microtime(true) * 1000);
}

function kmpr_room_st_init($opts, $prev = null)
{
    $all  = range(0, count(kmpr_st_data()['themes']) - 1);
    $left = array_values(array_diff($all, (array) ($prev['th'] ?? array())));
    shuffle($left);
    return kmpr_st_open(array(
        'm'      => (int) ($prev['m'] ?? 0) + 1,
        'th'     => array_slice($left, 0, 3),
        'round'  => -1,
        'hist'   => array(),
        'wins'   => array(0, 0),
        'winner' => null,
        'over'   => false,
        'series' => $prev['series'] ?? array(0, 0, 0),
    ), kmpr_st_now());
}

function kmpr_st_open($s, $now)
{
    $s['round']++;
    $s['phase'] = 'dress';
    $s['at']    = $now + KMPR_ST_INTRO;
    $s['until'] = $s['at'] + KMPR_ST_DRESS;
    $s['look']  = array('', '');
    $s['ready'] = array(0, 0);
    return $s;
}

/** Both looks are in (or time is up): score, reveal, maybe finish. */
function kmpr_st_close($s, $now)
{
    $t = $s['th'][$s['round']];
    $p = array();
    foreach (array(0, 1) as $x) {
        $l     = kmpr_st_parse($s['look'][$x]);
        $p[$x] = $l ? kmpr_st_score($l, $t) : array(0, 0, 0, 0);
    }
    $cmp = $p[0][0] <=> $p[1][0] ?: $p[0][1] <=> $p[1][1]; // equal totals: the better theme fit
    if ($cmp !== 0) {
        $s['wins'][$cmp > 0 ? 0 : 1]++;
    }
    $s['hist'][] = array('t' => $t, 'l' => $s['look'], 's' => array($p[0][0], $p[1][0]), 'w' => $cmp === 0 ? null : ($cmp > 0 ? 0 : 1));
    $s['phase']  = 'show';
    $s['until']  = $now + KMPR_ST_SHOW;
    $s['ready']  = array(0, 0);
    $s['look']   = array('', '');
    if (max($s['wins']) >= 2 || $s['round'] >= 2) {
        $sum = fn($x) => array_sum(array_map(fn($h) => $h['s'][$x], $s['hist']));
        $end = $s['wins'][0] <=> $s['wins'][1] ?: $sum(0) <=> $sum(1);
        $s['winner'] = $end === 0 ? 'draw' : ($end > 0 ? 0 : 1);
        $s['over']   = true;
        $k           = $end === 0 ? 2 : $s['winner'];
        $s['series'][$k] = (int) ($s['series'][$k] ?? 0) + 1;
    }
    return $s;
}

/** Apply a deadline that has passed. Returns array(state, changed). */
function kmpr_st_tick($s, $now)
{
    if (!$s['over'] && $s['phase'] === 'dress' && (array_sum($s['ready']) === 2 || $now > $s['until'] + KMPR_ST_GRACE)) {
        return array(kmpr_st_close($s, $now), true);
    }
    if (!$s['over'] && $s['phase'] === 'show' && (array_sum($s['ready']) === 2 || $now >= $s['until'])) {
        return array(kmpr_st_open($s, $now), true);
    }
    return array($s, false);
}

function kmpr_room_st_move($s, $seat, $move, $r = array())
{
    if (!empty($s['over'])) {
        return new WP_Error('over', 'مسابقه تمام شده است.');
    }
    $now = kmpr_st_now();
    list($s, $changed) = kmpr_st_tick($s, $now);
    $a  = (string) ($move['a'] ?? '');
    $ok = false;
    if (empty($s['over']) && (int) ($move['r'] ?? -1) === $s['round'] && !$s['ready'][$seat]) {
        if ($a === 'look' && $s['phase'] === 'dress') {
            $code = $move['l'] ?? '';
            if (!kmpr_st_parse($code)) {
                return new WP_Error('look', 'این استایل کامل نیست.');
            }
            $s['look'][$seat]  = $code;
            $s['ready'][$seat] = empty($move['ok']) ? 0 : 1;
            $ok                = true;
        } elseif ($a === 'next' && $s['phase'] === 'show') {
            $s['ready'][$seat] = 1;
            $ok                = true;
        }
        if ($ok) {
            list($s) = kmpr_st_tick($s, $now);
        }
    }
    return $ok || $changed ? $s : new WP_Error('stale', '');
}

/** What one seat may know: never the other look (or that a draft exists) before the reveal, nor the next themes. */
function kmpr_room_st_view($s, $seat)
{
    return array(
        'm'       => $s['m'],
        'now'     => kmpr_st_now(),
        'phase'   => $s['phase'],
        'round'   => $s['round'],
        'theme'   => $s['th'][$s['round']],
        'at'      => $s['at'],
        'until'   => $s['until'],
        'ready'   => $s['ready'],
        'mine'    => $s['look'][$seat],
        'hist'    => $s['hist'],
        'wins'    => $s['wins'],
        'winner'  => $s['winner'],
        'over'    => $s['over'],
        'forfeit' => $s['forfeit'] ?? null,
        'series'  => $s['series'],
    );
}
