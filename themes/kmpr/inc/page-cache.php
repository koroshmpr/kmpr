<?php
/**
 * Page cache, second half: keeps the pages guests get, forgets them when something changes, and the switch in the dashboard
 * (ابزارها → کش صفحه‌ها). First half and the rules what may be kept: inc/page-cache/serve.php.
 *
 * Freshness: `kpc_stamp()` stands in every page (jsData.stamp, X-KMPR-Keep). javascript/fresh.js and public/js/arcade-sw.js compare
 * it, so an installed app or a tab left open takes the new version by itself.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

require_once __DIR__ . '/page-cache/serve.php';

/* ---------- https only: the plain address answered 200 with a second copy of every page ---------- */
if (!is_ssl() && !wp_doing_cron() && !is_admin() && in_array($_SERVER['REQUEST_METHOD'] ?? '', array('GET', 'HEAD'), true) && PHP_SAPI !== 'cli'
    && in_array(strtolower((string) ($_SERVER['HTTP_HOST'] ?? '')), array('kmpr.ir', 'www.kmpr.ir'), true)
    && strpos((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''), 'https') === false) {
    header('Location: https://kmpr.ir' . preg_replace('/[\r\n]/', '', (string) ($_SERVER['REQUEST_URI'] ?? '/')), true, 301);
    exit;
}

function kpc_on()
{
    return defined('KPC_DROPIN');
}

/* ---------- keep ---------- */

/** Seconds a page may be shown without being made again (changes in the dashboard forget it at once). */
function kpc_ttl()
{
    $path = (string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
    if (strpos($path, '/games/ranks/') === 0) {
        return 2 * MINUTE_IN_SECONDS;
    }
    if (function_exists('kmpr_is_games_page') && kmpr_is_games_page() && !is_singular('game')) {
        return 10 * MINUTE_IN_SECONDS; // players, supporters, other games on the stage
    }
    return is_front_page() ? HOUR_IN_SECONDS : 6 * HOUR_IN_SECONDS; // below the 12 hours a guest's nonce lives at least
}

add_filter('wp_headers', function ($headers) {
    if (!is_user_logged_in() && empty($headers['Cache-Control'])) {
        $headers['Cache-Control'] = 'no-cache'; // the browser may keep a page but asks before it shows it
    }
    return $headers;
});

add_action('template_redirect', function () {
    if (!kpc_on() || $_GET || is_user_logged_in() || is_404() || is_search() || is_feed() || is_preview() || is_robots() || is_customize_preview() // phpcs:ignore
        || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || (defined('DONOTCACHEPAGE') && DONOTCACHEPAGE) || (is_singular() && post_password_required(get_queried_object_id()))) {
        return;
    }
    $file = kpc_file();
    if ($file === '') {
        return;
    }
    $midnight = (new DateTimeImmutable('tomorrow', wp_timezone()))->getTimestamp();
    $meta     = array(
        'stamp' => kpc_stamp(),
        'until' => min(time() + kpc_ttl(), $midnight), // dates and «امروز» in the page
        'view'  => is_singular(array('post', 'portfolio')) ? get_queried_object_id() : 0,
    );
    $all = '';
    ob_start(function ($chunk, $phase) use ($file, $meta, &$all) {
        $all .= $chunk;
        if ($phase & PHP_OUTPUT_HANDLER_FINAL) {
            kpc_keep($file, $meta, $all);
        }
        return $chunk;
    });
}, 0);

function kpc_keep($file, $meta, $html)
{
    $err = error_get_last();
    if (http_response_code() !== 200 || stripos($html, '</html>') === false || ($err && ($err['type'] & (E_ERROR | E_PARSE | E_CORE_ERROR | E_COMPILE_ERROR)))
        || (defined('DONOTCACHEPAGE') && DONOTCACHEPAGE)) {
        return;
    }
    $headers = array();
    foreach (headers_list() as $h) {
        if (preg_match('/^set-cookie:(?!\s*post_viewed_)/i', $h)) {
            return; // made for one visitor
        }
        if (preg_match('/^(content-type|link|x-kmpr-keep|x-robots-tag):/i', $h)) {
            if (stripos($h, 'content-type:') === 0 && stripos($h, 'text/html') === false) {
                return;
            }
            $headers[] = $h;
        }
    }
    $meta += array('headers' => $headers, 'etag' => md5($html));
    if (!is_dir(dirname($file)) && !wp_mkdir_p(dirname($file))) {
        return;
    }
    $tmp = $file . '.' . getmypid() . '.tmp';
    if (@file_put_contents($tmp, wp_json_encode($meta) . "\n" . gzencode($html, 6)) && !@rename($tmp, $file)) {
        @unlink($tmp);
    }
}

/* ---------- forget ---------- */

/** All kept pages are old from now on. */
function kpc_purge()
{
    if (!is_dir(kpc_dir()) && !wp_mkdir_p(kpc_dir())) {
        return;
    }
    file_put_contents(kpc_dir() . '/stamp.txt', microtime(true) . wp_rand());
    kpc_sweep(true);
}

function kpc_sweep($all = false)
{
    foreach ((array) glob(kpc_dir() . '/*.{page,tmp}', GLOB_BRACE) as $f) {
        if ($all || (int) @filemtime($f) < time() - 7 * HOUR_IN_SECONDS) {
            @unlink($f);
        }
    }
}

/** Something a guest can see has changed: forget once, when this request is over. */
function kpc_dirty()
{
    static $done = false;
    if (!$done) {
        $done = true;
        add_action('shutdown', 'kpc_purge', 1);
    }
}

add_action('transition_post_status', function ($new, $old, $post) {
    if (($new === 'publish' || $old === 'publish') && ($post->post_type === 'nav_menu_item' || is_post_type_viewable($post->post_type))) {
        kpc_dirty();
    }
}, 10, 3);
add_action('transition_comment_status', 'kpc_dirty');
add_action('comment_post', function ($id, $ok) {
    $ok === 1 && kpc_dirty();
}, 10, 2);
// kmpr_purge_cache: our own code says so, also from cron (supporters) and on a plain visit to the dashboard (page texts).
foreach (array('kmpr_purge_cache', 'created_term', 'edited_term', 'delete_term', 'wp_update_nav_menu', 'customize_save_after', 'switch_theme', 'activated_plugin', 'deactivated_plugin', 'upgrader_process_complete') as $kpc_h) {
    add_action($kpc_h, 'kpc_dirty');
}
unset($kpc_h);
// Settings, switches and fields saved by the owner (dashboard, owner panel, tools): whatever they write may be on a page.
(function () {
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
        return;
    }
    $by_owner = function ($name) {
        if (did_action('init') && !preg_match('/^(_transient|_site_transient|_edit_|cron$|kmpr_pc_|session_tokens)/', (string) $name) && current_user_can('edit_others_posts')) {
            kpc_dirty();
        }
    };
    foreach (array('updated_option', 'added_option', 'deleted_option') as $h) {
        add_action($h, $by_owner);
    }
    foreach (array('updated_post_meta', 'added_post_meta', 'deleted_post_meta', 'updated_term_meta', 'added_term_meta') as $h) {
        add_action($h, function ($id, $object, $key) use ($by_owner) {
            $by_owner($key);
        }, 10, 3);
    }
})();

/* ---------- hourly: views of kept articles, old files ---------- */
add_action('init', function () {
    if (kpc_on() && !wp_next_scheduled('kmpr_pc_tick')) {
        wp_schedule_event(time() + 600, 'hourly', 'kmpr_pc_tick');
    }
    if (!kpc_on() && wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) === '/games/ver.json') {
        nocache_headers();
        wp_send_json(array('s' => kpc_stamp()));
    }
}, 0);
add_action('kmpr_pc_tick', function () {
    kpc_sweep();
    $log = kpc_dir() . '/views.log';
    $mine = $log . '.' . getmypid();
    if (is_file($log) && @rename($log, $mine)) {
        foreach (array_count_values(array_map('intval', (array) file($mine))) as $id => $n) {
            if ($id && get_post_status($id) === 'publish') {
                update_post_meta($id, 'post_views', (int) get_post_meta($id, 'post_views', true) + $n);
            }
        }
        @unlink($mine);
    }
});

/* ---------- switch ---------- */

function kpc_dropin()
{
    return WP_CONTENT_DIR . '/advanced-cache.php';
}

/** '' = none, 'kmpr' = ours, otherwise the start of a foreign file. */
function kpc_dropin_owner()
{
    $s = is_file(kpc_dropin()) ? (string) file_get_contents(kpc_dropin(), false, null, 0, 2000) : '';
    return trim($s) === '' ? '' : (strpos($s, 'KPC_DROPIN') !== false ? 'kmpr' : (preg_match('/WP[ -]?Rocket|LiteSpeed|WP Super Cache|W3 Total Cache|WP Fastest Cache|WP-Optimize|Cache Enabler|Breeze|Hummingbird|SpeedyCache/i', $s, $m) ? $m[0] : 'افزونهٔ دیگر'));
}

function kpc_install()
{
    $code = "<?php\n// KMPR page cache (theme: inc/page-cache.php). Off: delete this file, or ابزارها → کش صفحه‌ها.\n"
        . "\$kpc = WP_CONTENT_DIR . '/themes/" . get_template() . "/inc/page-cache/serve.php';\n"
        . "if (is_readable(\$kpc) && !defined('WP_CLI') && PHP_SAPI !== 'cli') {\n\tdefine('KPC_DROPIN', 1);\n\trequire_once \$kpc;\n\tkpc_serve();\n}\n";
    if (!wp_mkdir_p(kpc_dir()) || !@file_put_contents(kpc_dropin(), $code, LOCK_EX)) {
        return 'پوشهٔ wp-content قابل نوشتن نیست.';
    }
    if (function_exists('opcache_invalidate')) {
        @opcache_invalidate(kpc_dropin(), true);
    }
    delete_option('kmpr_pc_off');
    kpc_purge();
    if (defined('WP_CACHE') && WP_CACHE) {
        return '';
    }
    // WordPress loads the file only with WP_CACHE in wp-config.php.
    $conf = is_file(ABSPATH . 'wp-config.php') ? ABSPATH . 'wp-config.php' : dirname(ABSPATH) . '/wp-config.php';
    $old  = (string) @file_get_contents($conf);
    $line = "define( 'WP_CACHE', true ); // KMPR page cache";
    $new  = preg_match('/^[ \t]*define\(\s*[\'"]WP_CACHE[\'"].*$/mi', $old)
        ? preg_replace('/^[ \t]*define\(\s*[\'"]WP_CACHE[\'"].*$/mi', $line, $old, 1)
        : preg_replace('/^<\?php\b[^\n]*\n/', "$0" . $line . "\n", $old, 1, $n);
    $safe = $old !== '' && $new !== $old && strpos($new, 'DB_NAME') !== false && strlen($new) >= strlen($old) - 80;
    if (!$safe || !is_writable($conf) || @file_put_contents($conf, $new, LOCK_EX) !== strlen($new)) {
        if ($safe && is_writable($conf)) {
            @file_put_contents($conf, $old, LOCK_EX);
        }
        return 'فایل wp-config.php از اینجا قابل تغییر نیست. این خط را بعد از <?php در آن بگذار: ' . $line;
    }
    return '';
}

// By itself on the first visit to the dashboard, when nothing stands in the way.
add_action('admin_init', function () {
    if (!kpc_on() && defined('WP_CACHE') && WP_CACHE && kpc_dropin_owner() === '' && strpos(home_url(), '//localhost') === false && !get_option('kmpr_pc_off') && current_user_can('manage_options') && !wp_doing_ajax()) {
        kpc_install();
    }
});

add_action('admin_menu', function () {
    add_management_page('کش صفحه‌ها', 'کش صفحه‌ها', 'manage_options', 'kmpr-cache', 'kpc_screen');
});
add_action('admin_bar_menu', function ($bar) {
    if (kpc_on() && current_user_can('manage_options')) {
        $bar->add_node(array('id' => 'kmpr-cache', 'title' => 'خالی کردن کش', 'href' => wp_nonce_url(admin_url('tools.php?page=kmpr-cache&do=purge'), 'kmpr_cache')));
    }
}, 90);
add_action('load-tools_page_kmpr-cache', function () {
    $do = sanitize_key($_GET['do'] ?? '');
    if ($do === '' || !current_user_can('manage_options')) {
        return;
    }
    check_admin_referer('kmpr_cache');
    $say = '';
    if ($do === 'purge') {
        kpc_purge();
    } elseif ($do === 'on') {
        $say = kpc_install();
    } elseif ($do === 'off' && kpc_dropin_owner() === 'kmpr') {
        unlink(kpc_dropin());
        update_option('kmpr_pc_off', 1, false);
        kpc_purge();
    }
    set_transient('kmpr_pc_say', $say ?: 'ok', 60);
    wp_safe_redirect(admin_url('tools.php?page=kmpr-cache'));
    exit;
});

function kpc_screen()
{
    $owner = kpc_dropin_owner();
    $files = (array) glob(kpc_dir() . '/*.page');
    $url   = fn($do) => esc_url(wp_nonce_url(admin_url('tools.php?page=kmpr-cache&do=' . $do), 'kmpr_cache'));
    $say   = get_transient('kmpr_pc_say');
    delete_transient('kmpr_pc_say');
    echo '<div class="wrap"><h1>کش صفحه‌ها</h1>';
    if ($say) {
        printf('<div class="notice notice-%s"><p>%s</p></div>', $say === 'ok' ? 'success' : 'error', $say === 'ok' ? 'انجام شد.' : esc_html($say));
    }
    if (kpc_on()) {
        printf('<p><strong>روشن است.</strong> الان %s صفحه آماده است (%s). با هر تغییر در مدیریت و هر نسخهٔ تازهٔ سایت خودش خالی می‌شود.</p>', esc_html(number_format_i18n(count($files))), esc_html(size_format(array_sum(array_map('filesize', $files))) ?: '۰'));
        echo '<p><a class="button button-primary" href="' . $url('purge') . '">خالی کردن کش</a> <a class="button" href="' . $url('off') . '">خاموش کردن</a></p>'; // phpcs:ignore
    } else {
        echo '<p><strong>خاموش است.</strong> با روشن کردنش، مهمان‌ها صفحه را آماده و خیلی سریع‌تر می‌گیرند. اعضای واردشده همیشه صفحهٔ خودشان را می‌بینند.</p>';
        if ($owner !== '' && $owner !== 'kmpr') {
            echo '<div class="notice notice-warning inline"><p>فایل کش «' . esc_html($owner) . '» الان سر جایش است. اگر آن پلاگین را دیگر نمی‌خواهی، اول غیرفعالش کن و بعد این دکمه را بزن.</p></div>';
        }
        echo '<p><a class="button button-primary" href="' . $url('on') . '">روشن کردن</a></p>'; // phpcs:ignore
    }
    echo '</div>';
}
