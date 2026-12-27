<?php
/**
 * Page cache, first half: answers a guest from a ready page before WordPress starts (≈ 5 ms instead of 300–600 ms).
 * Loaded by wp-content/advanced-cache.php (written by inc/page-cache.php), and by the theme for the same functions.
 * Plain PHP: no WordPress function exists here yet.
 *
 * A ready page counts only while the site is as it was when the page was made: kpc_stamp() changes with every deploy and with
 * every change in the dashboard, so nobody is served an old page.
 */

if (!defined('ABSPATH') || function_exists('kpc_stamp')) {
    return;
}

function kpc_dir()
{
    return WP_CONTENT_DIR . '/cache/kmpr';
}

/** Changes with the content (stamp.txt, inc/page-cache.php) and with the code (the state file every FTP deploy ends with, build files). */
function kpc_stamp()
{
    static $s = null;
    if ($s === null) {
        $theme = dirname(__DIR__, 2);
        $s     = '';
        foreach (array(kpc_dir() . '/stamp.txt', $theme . '/.ftp-deploy-sync-state.json', $theme . '/public/css/style.css', $theme . '/public/js/app.js', $theme . '/public/js/games/files.json') as $f) {
            $s .= (int) @filemtime($f) . '-';
        }
        $s = substr(md5($s . (string) @file_get_contents(kpc_dir() . '/stamp.txt')), 0, 10);
    }
    return $s;
}

function kpc_ssl()
{
    return (!empty($_SERVER['HTTPS']) && strtolower((string) $_SERVER['HTTPS']) !== 'off') || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443';
}

/** File of the ready page for this request, '' when the request must reach WordPress. */
function kpc_file()
{
    $method = $_SERVER['REQUEST_METHOD'] ?? '';
    $host   = strtolower((string) ($_SERVER['HTTP_HOST'] ?? ''));
    $parts  = explode('?', (string) ($_SERVER['REQUEST_URI'] ?? ''), 2);
    $path   = strtolower($parts[0]);
    if (!in_array($method, array('GET', 'HEAD'), true) || !preg_match('/^[a-z0-9.-]+(:\d+)?$/', $host) || strlen($path) > 400
        || substr($path, -1) !== '/' || strpos($path, '//') !== false || strpos($path, '..') !== false) {
        return '';
    }
    if (strpos($host, 'localhost') === 0 && empty($_SERVER['HTTP_X_KPC_TEST'])) {
        return ''; // while developing every page is made fresh; tests ask with this header
    }
    // Personal or live pages, and everything that is not a page.
    if (preg_match('#^/(wp-|account/|games/me/|games/ver|index\.php)|/(feed|embed|trackback)/|/wp-#', $path)) {
        return '';
    }
    // Where a visitor came from changes nothing in the page; any other parameter does.
    parse_str($parts[1] ?? '', $q);
    foreach (array_keys($q) as $k) {
        if (!preg_match('/^(utm_[a-z]+|fbclid|gclid|gbraid|wbraid|igshid|igsh|ig_[a-z]+|source|_gl|mc_[a-z]+)$/', (string) $k)) {
            return '';
        }
    }
    foreach (array_keys($_COOKIE) as $k) {
        if (preg_match('/^(wordpress_(?!test_cookie)|wp-postpass_|comment_author_|kmpr_p[hd]_)/', (string) $k)) {
            return ''; // members, the owner's devices, commenters
        }
    }
    // The hub shows other games on every visit: six ready versions, chosen by what this browser has seen (cookie of hub.js).
    $variant = $path === '/games/' ? crc32((string) ($_COOKIE['kc_seen'] ?? '')) % 6 : 0;
    return kpc_dir() . '/' . md5($host . '|' . (kpc_ssl() ? 's' : 'p') . '|' . $path . '|' . $variant) . '.page';
}

/** array(meta, gzipped html) of a page that may be shown now, or null. */
function kpc_read($file)
{
    $raw = $file !== '' ? @file_get_contents($file) : false;
    $cut = $raw ? strpos($raw, "\n") : false;
    $m   = $cut ? json_decode(substr($raw, 0, $cut), true) : null;
    return is_array($m) && ($m['stamp'] ?? '') === kpc_stamp() && ($m['until'] ?? 0) > time() ? array($m, substr($raw, $cut + 1)) : null;
}

function kpc_serve()
{
    if (parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH) === '/games/ver.json') {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo '{"s":"' . kpc_stamp() . '"}';
        exit;
    }
    $hit = kpc_read(kpc_file());
    if (!$hit) {
        return;
    }
    list($m, $gz) = $hit;
    $html = @gzdecode($gz);
    if (!is_string($html) || $html === '') {
        return;
    }
    foreach ((array) $m['headers'] as $h) {
        header($h, false);
    }
    // Always asks again, and gets «not changed» without the page when nothing is new.
    header('Cache-Control: no-cache');
    header('ETag: W/"' . $m['etag'] . '"');
    header('X-KMPR-Cache: hit');
    // Articles count one view per browser and day (inc/post-helpers.php); added up later by inc/page-cache.php.
    $id = (int) ($m['view'] ?? 0);
    if ($id && $_SERVER['REQUEST_METHOD'] === 'GET' && !isset($_COOKIE['post_viewed_' . $id])
        && strpos(strtolower(($_SERVER['HTTP_SEC_PURPOSE'] ?? '') . ($_SERVER['HTTP_PURPOSE'] ?? '')), 'prefetch') === false) {
        setcookie('post_viewed_' . $id, 'true', time() + 86400, '/');
        @file_put_contents(kpc_dir() . '/views.log', $id . "\n", FILE_APPEND | LOCK_EX);
    }
    if (strpos((string) ($_SERVER['HTTP_IF_NONE_MATCH'] ?? ''), $m['etag']) !== false) {
        http_response_code(304);
        exit;
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'HEAD') {
        echo $html;
    }
    exit;
}
