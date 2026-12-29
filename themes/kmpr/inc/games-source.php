<?php
/**
 * Where Game Center visitors come from (links with utm_*, Instagram, Telegram …). No outside service, no cookie.
 *  - Browser: pwa.js noteSource() → POST games/pwa-stat {event: 'src' | 'src_browser', src}. One visit per browser, link and day;
 *    `src_browser` = the same visitor arriving from Instagram's own browser in the phone's browser (?install=1).
 *  - Counters live in the arcade daily buckets: `src.<source/medium/campaign>.v | .b`.
 *  - The first link of a player is kept in {prefix}kmpr_player_env.src (games-player-env.php), so /panel/players/ can list them.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SRC_MAX_DAY = 40; // different links counted per day; the rest goes to «other»

/** 'Instagram/Story/Karcade 1' → 'instagram/story/karcade-1'; '' when unusable. */
function kmpr_src_clean($src)
{
    if (!is_string($src)) {
        return '';
    }
    $parts = array_map(fn($p) => trim(preg_replace('/[^a-z0-9_-]+/', '-', strtolower($p)), '-'), array_slice(explode('/', substr($src, 0, 120)), 0, 3));
    if ($parts[0] === '') {
        return '';
    }
    return rtrim(implode('/', array_map(fn($p) => substr($p, 0, 24), $parts)), '/');
}

function kmpr_src_count($src, $browser)
{
    $src = kmpr_src_clean($src);
    if ($src === '' || !function_exists('kmpr_am_bump') || preg_match('/bot|crawl|spider|headless/i', (string) ($_SERVER['HTTP_USER_AGENT'] ?? ''))) {
        return;
    }
    $src   = strpos($src, 'friend/') === 0 ? 'friend' : $src; // one row for all; who and which game: games-sends.php
    $key   = 'src.' . $src . ($browser ? '.b' : '.v');
    $today = kmpr_am_stats_raw()[wp_date('Ymd')] ?? array();
    if (!isset($today[$key]) && count(array_filter(array_keys($today), fn($k) => strpos((string) $k, 'src.') === 0)) >= KMPR_SRC_MAX_DAY) {
        $key = 'src.other' . ($browser ? '.b' : '.v');
    }
    kmpr_am_bump(array($key => 1));
}

function kmpr_src_label($src)
{
    if ((string) $src === '') {
        return '';
    }
    $names = array(
        'instagram' => 'اینستاگرام', 'telegram' => 'تلگرام', 'bale' => 'بله', 'whatsapp' => 'واتساپ', 'google' => 'گوگل', 'arcade' => 'گیم‌سنتر', 'other' => 'دیگر', 'friend' => 'دوستان',
        'story' => 'استوری', 'bio' => 'بایو', 'post' => 'پست', 'reel' => 'ریلز', 'direct' => 'دایرکت', 'social' => 'شبکه اجتماعی',
    );
    $p   = explode('/', $src);
    if ($p[0] === 'friend') {
        return 'دوستان' . (!empty($p[2]) ? ' (' . kmpr_send_game_title($p[2]) . ')' : '');
    }
    $out = $names[$p[0]] ?? $p[0];
    if (!empty($p[1])) {
        $out .= '، ' . ($names[$p[1]] ?? $p[1]);
    }
    return $out . (!empty($p[2]) ? ' (' . $p[2] . ')' : '');
}

/** Last $days days: [{src, label, visits, browser, players, apps}], busiest first. */
function kmpr_src_rows($days = 30)
{
    global $wpdb;
    $rows = array();
    $row  = fn($src) => array('src' => $src, 'label' => kmpr_src_label($src), 'visits' => 0, 'browser' => 0, 'players' => 0, 'apps' => 0);
    foreach (function_exists('kmpr_am_sum') ? kmpr_am_sum($days) : array() as $k => $n) {
        if (preg_match('#^src\.([a-z0-9_/-]+)\.([vb])$#', (string) $k, $m)) {
            $rows[$m[1]] = $rows[$m[1]] ?? $row($m[1]);
            $rows[$m[1]][$m[2] === 'v' ? 'visits' : 'browser'] += (int) $n;
        }
    }
    if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
        $since = gmdate('Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS);
        foreach ((array) $wpdb->get_results($wpdb->prepare('SELECT src, COUNT(*) n, SUM(app) a FROM ' . kmpr_env_table() . " WHERE src <> '' AND src_at >= %s GROUP BY src", $since), ARRAY_A) as $r) { // phpcs:ignore
            $k                     = strpos($r['src'], 'friend/') === 0 ? 'friend' : $r['src'];
            $rows[$k]              = $rows[$k] ?? $row($k);
            $rows[$k]['players'] += (int) $r['n'];
            $rows[$k]['apps']    += (int) $r['a'];
        }
    }
    usort($rows, fn($a, $b) => array($b['visits'], $b['players']) <=> array($a['visits'], $a['players']));
    return array_slice($rows, 0, 12);
}
