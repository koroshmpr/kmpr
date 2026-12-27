<?php
/**
 * What the site used from the Perfmatters plugin, without the plugin: the login page at its own address, and a shorter <head>.
 * Images need nothing here: the templates and WordPress write loading="lazy" / fetchpriority themselves, so no page is buffered
 * and rewritten any more.
 *
 * While Perfmatters is active this file only copies its login address (option `kmpr_login_slug`) and stays out of the way;
 * from the moment the plugin is switched off it takes over with the same address.
 * The address is a secret of the site owner: it lives in the database only (تنظیمات → عمومی → «آدرس ورود»). Never write it in this
 * public repo. An empty address, or `define('KMPR_LOGIN_OPEN', true);` in wp-config.php, gives the usual wp-login.php back.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* ---------- the address ---------- */

function kmpr_login_slug()
{
    $slug = get_option('kmpr_login_slug', null);
    if ($slug === null) { // never copied yet: the plugin's own setting, as long as it is there
        $old  = get_option('perfmatters_options');
        $slug = is_array($old) ? ($old['login_url'] ?? '') : '';
    }
    return trim((string) $slug, '/');
}

add_action('init', function () {
    $old = get_option('perfmatters_options');
    $was = is_array($old) ? trim((string) ($old['login_url'] ?? ''), '/') : '';
    if (defined('PERFMATTERS_VERSION')) {
        if (get_option('kmpr_login_slug', null) !== $was) { // the plugin decides while it runs
            update_option('kmpr_login_slug', $was);
        }
    } elseif ($was !== '' && get_option('kmpr_login_slug', null) === null) {
        update_option('kmpr_login_slug', $was);
    }
});

/** «تنظیمات → عمومی»: see and change the address. */
add_action('admin_init', function () {
    if (defined('PERFMATTERS_VERSION')) {
        return;
    }
    register_setting('general', 'kmpr_login_slug', array('type' => 'string', 'sanitize_callback' => 'kmpr_login_slug_clean', 'show_in_rest' => false));
    add_settings_field('kmpr_login_slug', 'آدرس ورود', function () {
        printf(
            '<code dir="ltr">%s</code> <input name="kmpr_login_slug" id="kmpr_login_slug" type="text" dir="ltr" class="regular-text" style="max-width:14rem" value="%s" autocomplete="off">'
            . '<p class="description">صفحهٔ ورود مدیریت فقط با این آدرس باز می‌شود؛ جایی یادداشتش کن. اگر خالی بماند، ورود همان wp-login.php معمولی است.</p>',
            esc_html(home_url('/')),
            esc_attr(kmpr_login_slug())
        );
    }, 'general', 'default', array('label_for' => 'kmpr_login_slug'));
});

function kmpr_login_slug_clean($v)
{
    $old  = kmpr_login_slug();
    $v    = trim((string) wp_unslash($v), "/ \t\n");
    $slug = sanitize_title($v);
    if ($slug === '' && $v === '') {
        return '';
    }
    $taken = $slug === '' || strpos($slug, 'wp-') === 0 || strpos($slug, '%') !== false
        || in_array($slug, array('login', 'admin', 'dashboard', 'feed', 'page', 'index', 'account'), true)
        || ($slug !== $old && (url_to_postid(home_url('/' . $slug . '/')) || get_page_by_path($slug) || file_exists(ABSPATH . $slug)));
    foreach (get_post_types(array('public' => true), 'objects') as $t) {
        $taken = $taken || $slug === ($t->rewrite['slug'] ?? '') || $slug === $t->has_archive;
    }
    if ($taken) {
        add_settings_error('kmpr_login_slug', 'kmpr_login_slug', 'این آدرس ورود قابل استفاده نیست (فقط حروف انگلیسی، عدد و خط تیره، و نه آدرس یک صفحهٔ موجود). آدرس قبلی ماند.');
        return $old;
    }
    return $slug;
}

if (defined('PERFMATTERS_VERSION')) {
    return;
}

/* ---------- the login page at its own address ---------- */

function kmpr_login_url($scheme = null)
{
    $url = home_url('/', $scheme);
    return get_option('permalink_structure') ? $url . user_trailingslashit(kmpr_login_slug()) : $url . '?' . kmpr_login_slug();
}

/** Every link, form and redirect to wp-login.php (also in e-mails) goes to the own address, with its query. */
function kmpr_login_swap($url, $scheme = null)
{
    if (!is_string($url) || strpos($url, 'wp-login.php') === false) {
        return $url;
    }
    $new = kmpr_login_url(is_ssl() ? 'https' : $scheme);
    $q   = explode('?', $url, 2)[1] ?? '';
    return $q === '' ? $new : $new . (strpos($new, '?') === false ? '?' : '&') . $q;
}

(function () {
    if (kmpr_login_slug() === '' || (defined('KMPR_LOGIN_OPEN') && KMPR_LOGIN_OPEN) || (defined('WP_CLI') && WP_CLI) || is_multisite()) {
        return;
    }
    add_filter('site_url', function ($url, $path, $scheme) {
        return kmpr_login_swap($url, $scheme);
    }, 10, 3);
    add_filter('network_site_url', function ($url, $path, $scheme) {
        return kmpr_login_swap($url, $scheme);
    }, 10, 3);
    add_filter('wp_redirect', function ($to) {
        return kmpr_login_swap($to);
    });
    remove_action('template_redirect', 'wp_redirect_admin_locations', 1000); // /login and /admin would tell the address

    $path   = untrailingslashit((string) wp_parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH));
    $plain  = !get_option('permalink_structure') && isset($_GET[kmpr_login_slug()]) && $_GET[kmpr_login_slug()] === ''; // phpcs:ignore
    $ours   = $path === untrailingslashit((string) home_url(kmpr_login_slug(), 'relative')) || $plain;
    $script = strtolower(basename((string) ($_SERVER['SCRIPT_NAME'] ?? '')));
    $asked  = strtolower(rawurldecode($path));
    $doors  = array('wp-login.php', 'wp-register.php', 'wp-signup.php', 'wp-activate.php');
    $closed = !is_admin() && !$ours && (in_array($script, $doors, true) || preg_match('#/wp-(login|register|signup|activate)(\.php)?(/|$)#', $asked));
    if ($ours && !is_admin()) {
        $GLOBALS['pagenow'] = 'wp-login.php'; // is_login() and the like, for everything that runs from here on
        add_filter('wp_robots', 'wp_robots_no_robots');
    }

    add_action('wp_loaded', function () use ($ours, $closed, $path) {
        global $pagenow;
        $guest_admin = is_admin() && !is_user_logged_in() && !wp_doing_ajax() && $pagenow !== 'admin-post.php'
            && empty($_GET['adminhash']) && empty($_GET['newuseremail']); // phpcs:ignore -- links from WordPress e-mails
        if ($closed || $guest_admin) {
            nocache_headers();
            wp_safe_redirect(home_url('/'));
            exit;
        }
        if (!$ours || is_admin()) {
            return;
        }
        $asked = (string) wp_parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
        if (get_option('permalink_structure') && $asked !== user_trailingslashit($path) && ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
            $q = (string) ($_SERVER['QUERY_STRING'] ?? '');
            wp_safe_redirect(kmpr_login_url() . ($q !== '' ? '?' . $q : ''));
            exit;
        }
        if (is_user_logged_in() && !isset($_REQUEST['action'])) { // phpcs:ignore
            wp_safe_redirect(admin_url());
            exit;
        }
        global $error, $interim_login, $action, $user_login; // wp-login.php expects to run in the global scope
        require_once ABSPATH . 'wp-login.php';
        exit;
    });
})();

/* ---------- a shorter page ---------- */

add_filter('the_generator', '__return_empty_string');

// theme.json variables and block presets (~9 KB on every page): the theme has its own styles.
remove_action('wp_enqueue_scripts', 'wp_enqueue_global_styles');
remove_action('wp_footer', 'wp_enqueue_global_styles', 1);
add_action('wp_enqueue_scripts', function () {
    wp_dequeue_style('global-styles');
}, 100);

// The site does not ping itself when an article links to another one.
add_action('pre_ping', function (&$links) {
    foreach ($links as $k => $l) {
        if (strpos($l, home_url()) === 0) {
            unset($links[$k]);
        }
    }
});

// Comments without a website field and without links on names (they only attract spam).
add_filter('comment_form_default_fields', function ($fields) {
    unset($fields['url']);
    return $fields;
});
add_filter('get_comment_author_url', '__return_empty_string');
add_filter('get_comment_author_link', function ($link, $author) {
    return $author;
}, 10, 2);
