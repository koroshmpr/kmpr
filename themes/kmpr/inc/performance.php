<?php
/**
 * Performance: app-like navigation without extra JS weight.
 * - Core speculative loading (WP 6.8+): prefetch same-site links on hover (moderate eagerness).
 * - Speculative (prefetch/prerender) requests never count as views.
 * - Cross-document View Transitions are enabled in CSS (tailwind/custom/motion.css).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_is_speculative_request()
{
    $purpose = strtolower($_SERVER['HTTP_SEC_PURPOSE'] ?? ($_SERVER['HTTP_PURPOSE'] ?? ''));
    return $purpose !== '' && strpos($purpose, 'prefetch') !== false;
}

add_filter('wp_speculation_rules_configuration', function ($config) {
    if (!is_array($config) || is_user_logged_in()) {
        return $config; // keep core defaults (or disabled) for logged-in users
    }
    return array('mode' => 'prefetch', 'eagerness' => 'moderate');
});

// Never prefetch action/utility URLs.
add_filter('wp_speculation_rules_href_exclude_paths', function ($paths) {
    return array_merge((array) $paths, array('/wp-json/*', '/*?*s=*', '/feed/*', '/*/feed/*'));
});

/**
 * Disk budget (1 GB host): don't generate the two largest intermediate sizes.
 * The theme never requests them by name; responsive srcset still falls back to the original upload.
 */
add_filter('intermediate_image_sizes_advanced', function ($sizes) {
    unset($sizes['1536x1536'], $sizes['2048x2048']);
    return $sizes;
});

/**
 * Full-page screenshots (portfolio) are very tall: WordPress would shrink them to 2560px tall,
 * making them unreadably narrow. Keep the original only for images taller than 2× their width.
 */
add_filter('big_image_size_threshold', function ($threshold, $imagesize) {
    if (is_array($imagesize) && !empty($imagesize[0]) && !empty($imagesize[1]) && $imagesize[1] > 2 * $imagesize[0]) {
        return false;
    }
    return $threshold;
}, 10, 2);

/**
 * The dashboard settings (ACF options page: `options_*` and `_options_*`) are not autoloaded, so every one of them was a query of
 * its own: ~150 on the game center. A page view reads them all with one query; a name that is not there needs none at all.
 * Only for plain page views: whoever writes settings works with the untouched functions.
 */
(function () {
    global $wpdb;
    if (is_admin() || wp_doing_ajax() || wp_doing_cron() || (defined('WP_CLI') && WP_CLI) || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET' || wp_using_ext_object_cache()) {
        return;
    }
    $rows = $wpdb->get_results("SELECT option_name, option_value FROM {$wpdb->options} WHERE option_name LIKE 'options\\_%' OR option_name LIKE '\\_options\\_%'");
    if (!$rows) {
        return;
    }
    $have = array();
    foreach ($rows as $r) {
        $have[$r->option_name] = true;
        wp_cache_add($r->option_name, $r->option_value, 'options');
    }
    $new = array(); // written during this request
    add_action('added_option', function ($name) use (&$new) {
        $new[$name] = true;
    });
    add_filter('pre_option', function ($pre, $name, $default) use ($have, &$new) {
        $ours = strncmp($name, 'options_', 8) === 0 || strncmp($name, '_options_', 9) === 0;
        return $ours && $pre === false && !isset($have[$name]) && !isset($new[$name]) ? $default : $pre;
    }, 10, 3);
})();
