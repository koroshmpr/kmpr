<?php
/**
 * Karcade PWA — scoped to /games/ only.
 *  - /games/manifest.webmanifest  (separate manifest; replaces the site manifest on game pages)
 *  - /games/sw.js                 (service worker, scope /games/, source: public/js/arcade-sw.js + injected precache list)
 *  - /games/offline/              (tiny self-contained offline page)
 *  - POST kmpr/v1/games/pwa-stat  (install funnel counters: prompt / accepted / dismissed / installed)
 * Served from PHP at `init` priority 0 (same approach as /site.webmanifest) → no rewrite rules or flush needed.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_arcade_base()
{
    return rtrim((string) parse_url(home_url('/'), PHP_URL_PATH), '/') . '/games/';
}

/** Offer «open in your browser, then install» to visitors coming from Instagram and other in-app browsers. */
function kmpr_arcade_install_offer()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('gs_install_offer_on', true) : true;
}

/**
 * Script files of a games page from public/js/games/files.json (written by games-js.js): the core, plus one lazily loaded
 * module ('engines/hokm', 'ranks', 'profile', 'hub-stage').
 */
function kmpr_games_js_files($lazy = '')
{
    static $map = null;
    if ($map === null) {
        $f   = get_template_directory() . '/public/js/games/files.json';
        $map = is_readable($f) ? (array) json_decode((string) file_get_contents($f), true) : array();
    }
    return array_map(function ($f) {
        return '/public/js/games/' . $f;
    }, array_merge((array) ($map['core'] ?? array()), (array) ($map['lazy'][$lazy] ?? array())));
}

/**
 * Cache version: changes whenever any arcade asset changes.
 */
function kmpr_arcade_assets()
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $dir   = get_template_directory();
    $uri   = get_template_directory_uri();
    $ver   = array('/public/js/games/index.js', '/public/css/style.css', '/public/css/games.css');
    foreach ((array) glob($dir . '/public/css/games/*.css') as $f) {
        $ver[] = '/public/css/games/' . basename($f); // one small file per engine: a new game opens offline too
    }
    $files = array_merge($ver, array('/public/js/arcade-sw.js'));
    foreach ((array) glob($dir . '/public/js/games/chunks/*.js') as $f) {
        $files[] = '/public/js/games/chunks/' . basename($f);
    }
    // Fetched when the worker is installed: only what every page needs. The files of one game are kept once it was opened
    // (`keepFiles` in arcade-sw.js); fetching all of them used to cost ~170 requests behind the first visit.
    $first = array_merge(array('/public/js/games/index.js', '/public/css/style.css', '/public/css/games.css'), kmpr_games_js_files('hub-stage'));
    foreach (array('Yekan-Bakh-FaNum-Regular', 'Yekan_Bakh_FaNum_06_Bold', 'Yekan_Bakh_FaNum_07_Heavy') as $font) {
        $files[] = '/public/fonts/yekanBakh/' . $font . '.woff2';
    }
    foreach (array('icon-192', 'maskable-192', 'apple-touch-icon') as $i) {
        $files[] = '/public/images/arcade/' . $i . '.png';
    }
    $urls = array();
    $sig  = '';
    foreach ($files as $f) {
        if (file_exists($dir . $f)) {
            // Same URL the page enqueues (css files and index.js carry ?ver=filemtime).
            if (in_array($f, $first, true) || strpos($f, '/public/js/') !== 0 && strpos($f, '/public/css/') !== 0) {
                $urls[] = $uri . $f . (in_array($f, $ver, true) ? '?ver=' . filemtime($dir . $f) : '');
            }
            $sig   .= $f . filemtime($dir . $f);
        }
    }
    $cache = array('urls' => $urls, 'version' => substr(md5($sig . KMPR_GAMES_DB_VERSION), 0, 10));
    return $cache;
}

add_action('init', function () {
    $path = (string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    $base = kmpr_arcade_base();
    if (strpos($path, $base) !== 0) {
        return;
    }
    $rest = substr($path, strlen($base));

    if ($rest === 'manifest.webmanifest') {
        status_header(200);
        header('Content-Type: application/manifest+json; charset=utf-8');
        header('Cache-Control: ' . (isset($_GET['carry']) ? 'no-store' : 'public, max-age=3600')); // phpcs:ignore
        echo wp_json_encode(kmpr_link_manifest(kmpr_arcade_manifest()), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    if ($rest === 'sw.js') {
        $src = get_template_directory() . '/public/js/arcade-sw.js';
        status_header(200);
        header('Content-Type: application/javascript; charset=utf-8');
        header('Service-Worker-Allowed: ' . $base);
        header('Cache-Control: no-cache, no-store, must-revalidate');
        header('X-Content-Type-Options: nosniff');
        $a = kmpr_arcade_assets();
        echo 'self.__ARCADE = ' . wp_json_encode(array(
            'version'  => $a['version'],
            'scope'    => $base,
            'offline'  => $base . 'offline/',
            'precache' => array_merge($a['urls'], array($base . 'offline/', $base)),
            'theme'    => (string) parse_url(get_template_directory_uri(), PHP_URL_PATH),
            'friends'  => (string) wp_make_link_relative(rest_url('kmpr/v1/account/friends')),
            'uploads'  => (string) parse_url(wp_get_upload_dir()['baseurl'], PHP_URL_PATH),
        ), JSON_UNESCAPED_SLASHES) . ";\n";
        if (file_exists($src)) {
            readfile($src);
        }
        exit;
    }

    if ($rest === 'offline' || $rest === 'offline/') {
        status_header(200);
        header('Content-Type: text/html; charset=utf-8');
        header('Cache-Control: public, max-age=3600');
        kmpr_arcade_offline_page();
        exit;
    }
}, 0);

function kmpr_arcade_manifest()
{
    $base  = kmpr_arcade_base();
    $img   = get_template_directory_uri() . '/public/images/arcade/';
    $icons = array(
        array('src' => $img . 'icon-192.png', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'any'),
        array('src' => $img . 'icon-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'any'),
        array('src' => $img . 'maskable-192.png', 'sizes' => '192x192', 'type' => 'image/png', 'purpose' => 'maskable'),
        array('src' => $img . 'maskable-512.png', 'sizes' => '512x512', 'type' => 'image/png', 'purpose' => 'maskable'),
    );
    $shortcuts = array();
    $games     = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 4, 'orderby' => array('menu_order' => 'ASC', 'date' => 'DESC'), 'fields' => 'ids', 'no_found_rows' => true));
    foreach ($games as $id) {
        $shortcuts[] = array(
            'name'       => get_the_title($id),
            'short_name' => mb_substr(get_the_title($id), 0, 12),
            'url'        => add_query_arg('source', 'pwa', wp_make_link_relative(get_permalink($id))),
            'icons'      => array(array('src' => $img . 'icon-96.png', 'sizes' => '96x96', 'type' => 'image/png')),
        );
    }
    $shots = array();
    foreach (array(array('screen-narrow.png', '780x1688', 'narrow', 'گیم‌سنتر روی موبایل'), array('screen-wide.png', '1440x900', 'wide', 'گیم‌سنتر روی دسکتاپ')) as $s) {
        if (file_exists(get_template_directory() . '/public/images/arcade/' . $s[0])) {
            $shots[] = array('src' => $img . $s[0], 'sizes' => $s[1], 'type' => 'image/png', 'form_factor' => $s[2], 'label' => $s[3]);
        }
    }
    return array(
        'id'               => $base,
        'name'             => 'Karcade، گیم‌سنتر کوروش',
        'short_name'       => 'Karcade',
        'description'      => 'گیم‌سنتر کوروش محمدپور: بازی‌های مرورگری، آنلاین با دوستان و جدول برترین‌ها.',
        'lang'             => 'fa-IR',
        'dir'              => 'rtl',
        'start_url'        => $base . '?source=pwa',
        'scope'            => $base,
        'display'          => 'standalone',
        'display_override' => array('window-controls-overlay', 'standalone'),
        'orientation'      => 'any',
        'background_color' => '#020617',
        'theme_color'      => '#020617',
        'categories'       => array('games', 'entertainment'),
        'icons'            => $icons,
        'shortcuts'        => $shortcuts,
        'screenshots'      => $shots,
    );
}

/**
 * Game pages: swap the site manifest for the arcade one (theme-color from seo.php is kept, not duplicated).
 */
add_action('wp_head', function () {
    if (function_exists('kmpr_is_games_page') && kmpr_is_games_page()) {
        ob_start();
    }
}, 2);
add_action('wp_head', function () {
    if (!function_exists('kmpr_is_games_page') || !kmpr_is_games_page()) {
        return;
    }
    $html = (string) ob_get_clean();
    echo preg_replace('~<link rel="manifest"[^>]*site\.webmanifest[^>]*>\s*~', '', $html); // phpcs:ignore -- core/theme head output
    $img = get_template_directory_uri() . '/public/images/arcade/';
    echo '<link rel="manifest" href="' . esc_url(home_url('/games/manifest.webmanifest')) . '">' . "\n";
    echo '<link rel="apple-touch-icon" href="' . esc_url($img . 'apple-touch-icon.png') . '">' . "\n";
    echo '<meta name="apple-mobile-web-app-capable" content="yes">' . "\n";
    echo '<meta name="mobile-web-app-capable" content="yes">' . "\n";
    echo '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">' . "\n";
    echo '<meta name="apple-mobile-web-app-title" content="Karcade">' . "\n";
}, 4);

function kmpr_arcade_offline_page()
{
    $base = esc_url(home_url('/games/'));
    $font = esc_url(get_template_directory_uri() . '/public/fonts/yekanBakh/Yekan_Bakh_FaNum_06_Bold.woff2');
    ?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#020617">
<title>آفلاین — Karcade</title>
<style>
@font-face{font-family:yb;src:url(<?= $font; ?>) format('woff2');font-weight:700;font-display:swap}
*{box-sizing:border-box;margin:0}
body{min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 30% 0%,rgba(217,119,6,.25),transparent 60%),#020617;color:#e2e8f0;font-family:yb,Tahoma,sans-serif;text-align:center}
.c{max-width:26rem;display:flex;flex-direction:column;gap:14px;align-items:center}
.i{width:72px;height:72px;border-radius:22px;display:grid;place-items:center;background:linear-gradient(135deg,#fbbf24,#d97706);color:#020617;box-shadow:0 0 40px -6px #f59e0b}
h1{font-size:1.6rem;color:#fff}
p{color:#cbd5e1;line-height:1.9}
a,button{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 28px;border-radius:999px;font:inherit;font-weight:700;text-decoration:none;border:0;cursor:pointer}
.p{background:#f59e0b;color:#020617}.g{background:rgba(255,255,255,.06);color:#e2e8f0;border:1px solid rgba(255,255,255,.15)}
.r{display:flex;gap:10px;flex-wrap:wrap;justify-content:center}
</style>
</head>
<body>
<main class="c">
    <span class="i" aria-hidden="true"><svg width="40" height="40" viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h10a5 5 0 0 1 4.9 6l-.8 4a2.6 2.6 0 0 1-4.4 1.3L14.8 16H9.2l-1.9 2.3A2.6 2.6 0 0 1 2.9 17l-.8-4A5 5 0 0 1 7 7Zm0 3v1.25H5.75v1.5H7V14h1.5v-1.25h1.25v-1.5H8.5V10H7Zm9.25.25a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg></span>
    <h1>فعلاً آفلاین هستید</h1>
    <p>به اینترنت وصل نیستید. بازی‌های تک‌نفره‌ای که قبلاً باز کرده‌اید آفلاین هم کار می‌کنند؛ جدول برترین‌ها و بازی آنلاین بعد از اتصال برمی‌گردند.</p>
    <div class="r">
        <button class="p" onclick="location.reload()">تلاش دوباره</button>
        <a class="g" href="<?= $base; ?>">خانه گیم‌سنتر</a>
    </div>
</main>
</body>
</html>
    <?php
}

/* =========================================================================
 * Install funnel counters (tiny option, no per-event rows)
 * ====================================================================== */
add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/pwa-stat', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            $ev = sanitize_key((string) $req->get_param('event'));
            if (!in_array($ev, array('offer', 'prompt', 'accepted', 'dismissed', 'installed', 'ios_sheet', 'inapp', 'inapp_open', 'arrive', 'src', 'src_browser', 'send'), true)) {
                return new WP_REST_Response(array('ok' => false), 400);
            }
            // Generous: thousands of phones share one address on Iranian mobile networks.
            if (function_exists('kmpr_room_rate') && !kmpr_room_rate(strpos($ev, 'src') === 0 ? 'src' : ($ev === 'send' ? 'send' : 'pwa'), 600, HOUR_IN_SECONDS)) {
                return new WP_REST_Response(array('ok' => false, 'code' => 'rate'), 429);
            }
            if ($ev === 'src' || $ev === 'src_browser') {
                kmpr_src_count($req->get_param('src'), $ev === 'src_browser');
                $src = explode('/', kmpr_src_clean($req->get_param('src')));
                if ($ev === 'src' && $src[0] === 'friend') {
                    kmpr_send_count($req->get_param('by'), $src[2] ?? '', 'came');
                }
                return array('ok' => true);
            }
            if ($ev === 'send') {
                kmpr_send_count($req->get_param('by'), $req->get_param('game'), 'sent');
                return array('ok' => true);
            }
            $s      = (array) get_option('kmpr_arcade_pwa_stats', array());
            $s[$ev] = (int) ($s[$ev] ?? 0) + 1;
            update_option('kmpr_arcade_pwa_stats', $s, false);
            return array('ok' => true);
        },
    ));
});

function kmpr_arcade_pwa_stats_line()
{
    $s = (array) get_option('kmpr_arcade_pwa_stats', array());
    $n = fn($k) => number_format_i18n((int) ($s[$k] ?? 0));
    return 'نصب اپ (PWA): پیشنهاد دیده‌شده ' . $n('offer') . ' · مرورگرهای آماده‌ی نصب ' . $n('prompt') . ' · پذیرفته ' . $n('accepted') . ' · رد شده ' . $n('dismissed') . ' · نصب‌شده ' . $n('installed') . ' · راهنمای iOS ' . $n('ios_sheet')
        . ' · از اینستاگرام و مانند آن: دیده ' . $n('inapp') . '، زده «باز کردن در مرورگر» ' . $n('inapp_open') . '، رسیده به مرورگر ' . $n('arrive');
}

/**
 * The three tabs (hub, ranks, profile) may be kept by the service worker and shown at once next time (public/js/arcade-sw.js):
 * version of the files + who is signed in, so a copy is never shown after a deploy or to somebody else.
 */
add_action('template_redirect', function () {
    $tab = is_post_type_archive('game') || (function_exists('kmpr_is_me_page') && (kmpr_is_me_page() || kmpr_is_ranks_page()));
    if (!$tab || !empty($_GET) || headers_sent()) { // phpcs:ignore WordPress.Security.NonceVerification
        return;
    }
    $uid = get_current_user_id();
    header('X-KMPR-Keep: ' . kmpr_arcade_assets()['version'] . '.' . ($uid ? substr(wp_hash('keep' . $uid), 0, 10) : 'guest') . '.' . kpc_stamp());
}, 6);

/**
 * Instant navigation inside the Game Center:
 * - Speculation Rules: prefetch game-center links on hover, prerender on hover-intent (Chromium; ignored elsewhere).
 * - Cross-document View Transitions: a short cross-fade instead of a white flash (Chromium 126+, Safari 18.2+).
 * - modulepreload of the arcade entry so it starts with the HTML.
 * Analytics in arcade-monetize.js wait for `prerenderingchange`, so prerendered pages are not counted until shown.
 */
add_action('wp_head', function () {
    if (!function_exists('kmpr_is_games_page') || !kmpr_is_games_page() || is_user_logged_in()) {
        return;
    }
    $base  = wp_parse_url(get_post_type_archive_link('game'), PHP_URL_PATH) ?: '/games/';
    $rules = array(
        'prerender' => array(array('where' => array('and' => array(array('href_matches' => $base . '*'), array('not' => array('href_matches' => '*\\?*')), array('not' => array('href_matches' => '*.webmanifest')), array('not' => array('href_matches' => $base . 'coffee/*')))), 'eagerness' => 'moderate')), // the coffee page leaves by itself
        'prefetch'  => array(array('where' => array('href_matches' => $base . '*'), 'eagerness' => 'moderate')),
    );
    echo '<script type="speculationrules">' . wp_json_encode($rules, JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
}, 3);
add_action('wp_head', function () {
    if (!function_exists('kmpr_is_games_page') || !kmpr_is_games_page()) {
        return;
    }
    echo '<style>@view-transition{navigation:auto}@media (prefers-reduced-motion:reduce){@view-transition{navigation:none}}</style>' . "\n";
    // Direction of the page change (styles in hub.css): back in the history, up to a parent (game → game center) or to an earlier
    // tab («پروفایل» → «رتبه‌ها») = «kc-back»; everything else goes on.
    echo "<script>addEventListener('pagereveal',function(e){var v=e.viewTransition,a=window.navigation&&navigation.activation;if(!v||!v.types||!a||!a.from)return;var f=new URL(a.from.url||location.href).pathname,t=location.pathname;if(a.navigationType==='traverse'?a.entry.index<a.from.index:t!=='/'&&f!==t&&f.indexOf(t)===0||/\\/games\\/ranks\\/$/.test(t)&&/\\/games\\/me\\//.test(f))v.types.add('kc-back')})</script>\n";
    $entry = get_template_directory() . '/public/js/games/index.js';
    if (file_exists($entry)) {
        $uri  = get_template_directory_uri();
        $lazy = is_singular('game') ? 'engines/' . kmpr_game_meta(get_queried_object_id(), 'game_engine', 'jota')
            : (function_exists('kmpr_is_ranks_page') && kmpr_is_ranks_page() ? 'ranks' : (function_exists('kmpr_is_me_page') && kmpr_is_me_page() ? 'profile' : (is_post_type_archive('game') ? 'hub-stage' : '')));
        $prio = is_singular('game') ? '' : ' fetchpriority="low"'; // elsewhere the pictures come first
        foreach (array_merge(array('/public/js/games/index.js?ver=' . filemtime($entry)), kmpr_games_js_files($lazy)) as $f) {
            echo '<link rel="modulepreload" href="' . esc_url($uri . $f) . '"' . $prio . '>' . "\n";
        }
    }
}, 4);
