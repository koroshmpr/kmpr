<?php
/**
 * Player environment: approximate location (city/province from the IP, looked up locally — the IP never leaves
 * the server and is never stored) + device (mobile/tablet/desktop, OS, browser, installed app) + a «VPN» hint
 * (Tehran time zone on the device but a foreign IP). Nothing is asked from the visitor.
 *
 * - Recorded on the Game Center presence heartbeat (`kmpr_games_rest_presence`), one row per player in
 *   `{prefix}kmpr_player_env`; written only when something changed or once an hour.
 * - IP data: DB-IP Lite (CC BY 4.0), compacted by tools/geo/build.py into inc/data/geo/{ip4.bin, ip6.bin, labels.json}.
 * - Switch: «تنظیمات سایت › حساب کاربران» → `geo_on` (default on). Off → nothing recorded, columns hidden.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_ENV_DB = '3';

function kmpr_env_on()
{
    $v = get_option('options_geo_on', null);
    return $v === null || $v === '' ? true : (bool) $v;
}

function kmpr_env_table()
{
    global $wpdb;
    return $wpdb->prefix . 'kmpr_player_env';
}

add_action('init', function () {
    if (get_option('kmpr_env_db') === KMPR_ENV_DB) {
        return;
    }
    global $wpdb;
    require_once ABSPATH . 'wp-admin/includes/upgrade.php';
    dbDelta('CREATE TABLE ' . kmpr_env_table() . " (
  player_id char(36) NOT NULL,
  country char(2) NOT NULL DEFAULT '',
  region varchar(40) NOT NULL DEFAULT '',
  city varchar(60) NOT NULL DEFAULT '',
  vpn tinyint(1) unsigned NOT NULL DEFAULT 0,
  device varchar(8) NOT NULL DEFAULT '',
  os varchar(12) NOT NULL DEFAULT '',
  browser varchar(12) NOT NULL DEFAULT '',
  app tinyint(1) unsigned NOT NULL DEFAULT 0,
  devices varchar(80) NOT NULL DEFAULT '',
  src varchar(80) NOT NULL DEFAULT '',
  src_at datetime NULL,
  src_by char(10) NOT NULL DEFAULT '',
  seen datetime NOT NULL,
  PRIMARY KEY  (player_id),
  KEY region (region),
  KEY src (src),
  KEY src_by (src_by)
) " . $wpdb->get_charset_collate() . ';');
    update_option('kmpr_env_db', KMPR_ENV_DB, true);
});

add_action('acf/init', function () {
    if (function_exists('acf_add_local_field')) {
        acf_add_local_field(array(
            'key' => 'field_kmpr_geo_on', 'name' => 'geo_on', 'parent' => 'group_kmpr_accounts', 'type' => 'true_false', 'ui' => 1, 'default_value' => 1,
            'label' => 'ثبت شهر و نوع دستگاه بازیکنان',
            'instructions' => 'شهر تقریبی از روی IP (روی همین سرور، بدون سرویس خارجی؛ خود IP ذخیره نمی‌شود) و موبایل/دسکتاپ، اندروید/iOS، مرورگر و اپ نصب‌شده. در «بازی‌ها › بازیکنان» دیده می‌شود.',
        ));
    }
}, 20);

/* =========================================================================
 * IP → place (binary search in the compact files)
 * ====================================================================== */

function kmpr_env_labels()
{
    static $labels = null;
    if ($labels === null) {
        $f      = get_template_directory() . '/inc/data/geo/labels.json';
        $labels = file_exists($f) ? (array) json_decode((string) file_get_contents($f), true) : array();
    }
    return $labels;
}

/** Largest record start <= $key in a file of fixed-size records (key bytes + 2-byte label index). */
function kmpr_env_search($file, $key)
{
    $path = get_template_directory() . '/inc/data/geo/' . $file;
    if (!is_readable($path)) {
        return 0;
    }
    $kl  = strlen($key);
    $rl  = $kl + 2;
    $n   = (int) (filesize($path) / $rl);
    $fh  = fopen($path, 'rb');
    $lo  = 0;
    $hi  = $n - 1;
    $hit = -1;
    while ($lo <= $hi) {
        $mid = ($lo + $hi) >> 1;
        fseek($fh, $mid * $rl);
        if (strcmp(fread($fh, $kl), $key) <= 0) {
            $hit = $mid;
            $lo  = $mid + 1;
        } else {
            $hi = $mid - 1;
        }
    }
    $idx = 0;
    if ($hit >= 0) {
        fseek($fh, $hit * $rl + $kl);
        $idx = unpack('n', fread($fh, 2))[1];
    }
    fclose($fh);
    return $idx;
}

/** ['country' => 'IR', 'region' => 'تهران', 'city' => 'Tehran'] or empty strings. */
function kmpr_env_geo($ip)
{
    $out = array('country' => '', 'region' => '', 'city' => '');
    $bin = @inet_pton((string) $ip);
    if ($bin === false) {
        return $out;
    }
    if (strlen($bin) === 16 && substr($bin, 0, 12) === "\0\0\0\0\0\0\0\0\0\0\xff\xff") {
        $bin = substr($bin, 12); // IPv4-mapped IPv6
    }
    $idx = strlen($bin) === 4 ? kmpr_env_search('ip4.bin', $bin) : kmpr_env_search('ip6.bin', substr($bin, 0, 8));
    $l   = kmpr_env_labels()[$idx] ?? '';
    if ($l === '') {
        return $out;
    }
    $p = explode('|', $l);
    return array('country' => $p[0] ?? '', 'region' => $p[1] ?? '', 'city' => $p[2] ?? '');
}

/* =========================================================================
 * User agent → device
 * ====================================================================== */

function kmpr_env_device($ua, $touch_mac = false)
{
    $ua = (string) $ua;
    $os = 'other';
    if (preg_match('/Android/i', $ua)) {
        $os = 'android';
    } elseif (preg_match('/iPhone|iPad|iPod/i', $ua) || ($touch_mac && preg_match('/Macintosh/i', $ua))) {
        $os = 'ios'; // iPadOS reports «Macintosh»; the page tells us it has a touch screen
    } elseif (preg_match('/Windows/i', $ua)) {
        $os = 'windows';
    } elseif (preg_match('/CrOS/i', $ua)) {
        $os = 'chromeos';
    } elseif (preg_match('/Macintosh|Mac OS X/i', $ua)) {
        $os = 'mac';
    } elseif (preg_match('/Linux/i', $ua)) {
        $os = 'linux';
    }
    if ($os === 'android') {
        $device = preg_match('/Mobile/i', $ua) ? 'mobile' : 'tablet';
    } elseif ($os === 'ios') {
        $device = preg_match('/iPhone|iPod/i', $ua) ? 'mobile' : 'tablet';
    } else {
        $device = preg_match('/Mobi/i', $ua) ? 'mobile' : 'desktop';
    }
    $browser = 'other';
    foreach (array('edge' => 'Edg/|Edge/', 'opera' => 'OPR/|Opera', 'samsung' => 'SamsungBrowser', 'firefox' => 'Firefox/|FxiOS', 'chrome' => 'Chrome/|CriOS', 'safari' => 'Safari/') as $k => $re) {
        if (preg_match('#' . $re . '#', $ua)) {
            $browser = $k;
            break;
        }
    }
    if (preg_match('/bot|crawl|spider|headless/i', $ua)) {
        $device = 'bot';
    }
    return array('device' => $device, 'os' => $os, 'browser' => $browser);
}

/* =========================================================================
 * Record (called from the presence heartbeat)
 * ====================================================================== */

function kmpr_env_touch($pid, WP_REST_Request $req)
{
    global $wpdb;
    if (!kmpr_env_on() || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/', $pid) || get_option('kmpr_env_db') !== KMPR_ENV_DB) {
        return;
    }
    $env = is_array($req->get_param('env')) ? $req->get_param('env') : array();
    $dev = kmpr_env_device($req->get_header('user_agent'), !empty($env['touch']));
    if ($dev['device'] === 'bot') {
        return;
    }
    $geo = kmpr_env_geo($_SERVER['REMOTE_ADDR'] ?? ''); // never stored, only the place it maps to
    $tz  = substr(sanitize_text_field((string) ($env['tz'] ?? '')), 0, 40);
    $vpn = ($geo['country'] !== '' && $geo['country'] !== 'IR' && $tz === 'Asia/Tehran') ? 1 : 0;
    $app = !empty($env['app']) ? 1 : 0;

    $t   = kmpr_env_table();
    $old = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE player_id = %s", $pid), ARRAY_A); // phpcs:ignore
    $row = array_merge($dev, array('player_id' => $pid, 'app' => $app, 'vpn' => $vpn, 'seen' => current_time('mysql', true)));
    // Behind a VPN the IP says nothing about the player: keep the last real place.
    if (!$vpn || !$old || $old['country'] === '') {
        $row += array('country' => $geo['country'], 'region' => $geo['region'], 'city' => $geo['city']);
    }
    $tok  = $dev['device'] . ':' . $dev['os'];
    $list = $old && $old['devices'] !== '' ? explode(',', $old['devices']) : array();
    if (!in_array($tok, $list, true)) {
        $list[] = $tok;
    }
    $src            = kmpr_src_clean($env['src'] ?? '');
    if ($src !== '' && (!$old || $old['src'] === '')) { // the first link that brought this player (games-source.php)
        $row += array('src' => $src, 'src_at' => current_time('mysql', true));
        $by   = strpos($src, 'friend/') === 0 ? kmpr_send_sender((string) ($env['by'] ?? '')) : ''; // a friend sent the game (games-sends.php)
        if ($by !== '' && $by !== kmpr_acct_public_id($pid)) {
            $row['src_by'] = $by;
        }
    }
    $row['devices'] = substr(implode(',', array_slice($list, -6)), 0, 80);

    if ($old) {
        $same = true;
        foreach ($row as $k => $v) {
            if ($k !== 'seen' && (string) $old[$k] !== (string) $v) {
                $same = false;
                break;
            }
        }
        if ($same && strtotime($old['seen'] . ' UTC') > time() - HOUR_IN_SECONDS) {
            return;
        }
        $wpdb->update($t, $row, array('player_id' => $pid));
    } else {
        $wpdb->insert($t, $row);
    }
}

/** Merging players: the target keeps its own row, device lists are joined. */
add_action('kmpr_player_moved', function ($old, $new) {
    global $wpdb;
    if (get_option('kmpr_env_db') !== KMPR_ENV_DB) {
        return;
    }
    $t = kmpr_env_table();
    $a = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE player_id = %s", $old), ARRAY_A); // phpcs:ignore
    if (!$a) {
        return;
    }
    $b = $wpdb->get_row($wpdb->prepare("SELECT * FROM {$t} WHERE player_id = %s", $new), ARRAY_A); // phpcs:ignore
    if (!$b) {
        $wpdb->update($t, array('player_id' => $new), array('player_id' => $old));
        return;
    }
    $devices = array_unique(array_filter(array_merge(explode(',', $b['devices']), explode(',', $a['devices']))));
    $upd     = array('devices' => substr(implode(',', array_slice($devices, -6)), 0, 80));
    if ($b['country'] === '' && $a['country'] !== '') {
        $upd += array('country' => $a['country'], 'region' => $a['region'], 'city' => $a['city']);
    }
    if ($b['src'] === '' && $a['src'] !== '') {
        $upd += array('src' => $a['src'], 'src_at' => $a['src_at'], 'src_by' => $a['src_by']);
    }
    $wpdb->update($t, $upd, array('player_id' => $new));
    $wpdb->delete($t, array('player_id' => $old));
}, 10, 2);

add_action('kmpr_players_deleted', function ($ids) {
    global $wpdb;
    if (!$ids || get_option('kmpr_env_db') !== KMPR_ENV_DB) {
        return;
    }
    $in = implode(',', array_fill(0, count($ids), '%s'));
    $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_env_table() . " WHERE player_id IN ({$in})", $ids)); // phpcs:ignore
});

/* =========================================================================
 * Labels for the admin screens
 * ====================================================================== */

function kmpr_env_place_label($r)
{
    if (!$r || ($r['country'] ?? '') === '') {
        return !empty($r['vpn']) ? 'نامشخص (فیلترشکن)' : '—';
    }
    if ($r['country'] === 'IR') {
        $city   = kmpr_env_city_fa($r['city']);
        $region = $r['region'];
        $txt    = $city !== '' && $city !== $region ? $city . '، ' . $region : ($region !== '' ? $region : 'ایران');
    } else {
        $txt = 'خارج از ایران (' . $r['country'] . ($r['city'] !== '' ? ' · ' . $r['city'] : '') . ')';
    }
    return $txt . (!empty($r['vpn']) ? ' · الان با فیلترشکن' : '');
}

function kmpr_env_city_fa($city)
{
    static $map = null;
    if ($map === null) {
        $f   = get_template_directory() . '/inc/data/geo/cities-fa.json';
        $map = file_exists($f) ? (array) json_decode((string) file_get_contents($f), true) : array();
    }
    return $map[$city] ?? $city;
}

function kmpr_env_device_label($r)
{
    if (!$r || ($r['device'] ?? '') === '') {
        return '—';
    }
    $dev = array('mobile' => 'موبایل', 'tablet' => 'تبلت', 'desktop' => 'دسکتاپ');
    $os  = array('android' => 'اندروید', 'ios' => 'iOS', 'windows' => 'ویندوز', 'mac' => 'مک', 'linux' => 'لینوکس', 'chromeos' => 'ChromeOS', 'other' => 'دیگر');
    $br  = array('chrome' => 'کروم', 'safari' => 'سافاری', 'firefox' => 'فایرفاکس', 'edge' => 'اج', 'opera' => 'اپرا', 'samsung' => 'سامسونگ', 'other' => 'دیگر');
    $txt = ($dev[$r['device']] ?? $r['device']) . ' · ' . ($os[$r['os']] ?? $r['os']) . ' · ' . ($br[$r['browser']] ?? $r['browser']);
    return $txt . (!empty($r['app']) ? ' · اپ نصب‌شده' : '');
}

/** «آیفون»، «اندروید · اپ»، «ویندوز» */
function kmpr_env_device_short($r)
{
    if (!$r || ($r['os'] ?? '') === '') {
        return '';
    }
    $os = array('android' => 'اندروید', 'ios' => ($r['device'] ?? '') === 'tablet' ? 'آیپد' : 'آیفون', 'windows' => 'ویندوز', 'mac' => 'مک', 'linux' => 'لینوکس', 'chromeos' => 'ChromeOS');
    return ($os[$r['os']] ?? 'دستگاه دیگر') . (!empty($r['app']) ? ' · اپ نصب‌شده' : '');
}

/** Other devices this player used (besides the last one), as a short line. */
function kmpr_env_devices_label($r)
{
    if (!$r || ($r['devices'] ?? '') === '') {
        return '';
    }
    $os  = array('android' => 'اندروید', 'ios' => 'iOS', 'windows' => 'ویندوز', 'mac' => 'مک', 'linux' => 'لینوکس', 'chromeos' => 'ChromeOS', 'other' => 'دیگر');
    $dev = array('mobile' => 'موبایل', 'tablet' => 'تبلت', 'desktop' => 'دسکتاپ');
    $out = array();
    foreach (explode(',', $r['devices']) as $tok) {
        list($d, $o) = array_pad(explode(':', $tok), 2, '');
        $out[]       = ($dev[$d] ?? $d) . ' ' . ($os[$o] ?? $o);
    }
    return count($out) > 1 ? implode('، ', $out) : '';
}

/** Rows for a set of player ids (one query). */
function kmpr_env_rows($ids)
{
    global $wpdb;
    if (!$ids || get_option('kmpr_env_db') !== KMPR_ENV_DB) {
        return array();
    }
    $in = implode(',', array_fill(0, count($ids), '%s'));
    return (array) $wpdb->get_results($wpdb->prepare('SELECT * FROM ' . kmpr_env_table() . " WHERE player_id IN ({$in})", $ids), OBJECT_K); // phpcs:ignore
}

/** Summary for the dashboard widget: players seen in the last $days days. */
function kmpr_env_summary($days = 30)
{
    global $wpdb;
    if (get_option('kmpr_env_db') !== KMPR_ENV_DB) {
        return null;
    }
    $t     = kmpr_env_table();
    $since = gmdate('Y-m-d H:i:s', time() - $days * DAY_IN_SECONDS);
    $total = (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE seen >= %s", $since)); // phpcs:ignore
    if (!$total) {
        return array('total' => 0);
    }
    $g = function ($col, $extra = '') use ($wpdb, $t, $since) {
        return $wpdb->get_results($wpdb->prepare("SELECT {$col} k, COUNT(*) n FROM {$t} WHERE seen >= %s {$extra} GROUP BY {$col} ORDER BY n DESC LIMIT 8", $since), ARRAY_A); // phpcs:ignore
    };
    return array(
        'total'   => $total,
        'regions' => $g('region', "AND country = 'IR' AND region <> ''"),
        'abroad'  => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE seen >= %s AND country <> '' AND country <> 'IR' AND vpn = 0", $since)), // phpcs:ignore
        'vpn'     => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE seen >= %s AND vpn = 1", $since)), // phpcs:ignore
        'device'  => $g('device'),
        'os'      => $g('os'),
        'app'     => (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$t} WHERE seen >= %s AND app = 1", $since)), // phpcs:ignore
    );
}
