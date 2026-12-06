<?php
/**
 * Navigation & Menu Helpers
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/**
 * Robust Active Menu Item Filter
 * Correctly marks current-menu-item / active based on current page and post type archives
 */
function kmpr_menu_active_classes($classes, $item)
{
    if (!is_array($classes)) {
        $classes = array();
    }

    $request_uri   = $_SERVER['REQUEST_URI'] ?? '';
    $current_url   = home_url($request_uri);
    $item_url      = untrailingslashit($item->url);
    $current_clean = untrailingslashit($current_url);

    // Exact or prefix URL match
    if ($item_url === $current_clean) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // Services
    if ((is_post_type_archive('services') || is_singular('services') || strpos($request_uri, '/services') !== false) && (strpos($item->url, 'services') !== false)) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // Portfolio
    if ((is_post_type_archive('portfolio') || is_singular('portfolio') || strpos($request_uri, '/portfolio') !== false) && (strpos($item->url, 'portfolio') !== false)) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // Shop (archive, product, product category) — item URL path starts with /shop
    if ((is_post_type_archive('shop_product') || is_singular('shop_product') || is_tax('shop_cat')) && kmpr_is_shop_url($item->url)) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // Blog / Articles
    if ((is_home() || is_singular('post') || is_category() || is_tag() || strpos($request_uri, '/blog') !== false || strpos($request_uri, '/mag') !== false) && (strpos($item->url, 'blog') !== false || strpos($item->url, 'mag') !== false || $item->object_id == get_option('page_for_posts'))) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // Front page
    if (is_front_page() && ($item_url === untrailingslashit(home_url('/')) || $item_url === home_url('/'))) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // About Us
    if (strpos($request_uri, 'about') !== false && strpos($item->url, 'about') !== false) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    // Contact Us
    if (strpos($request_uri, 'contact') !== false && strpos($item->url, 'contact') !== false) {
        $classes[] = 'current-menu-item';
        $classes[] = 'active';
    }

    return array_unique($classes);
}
add_filter('nav_menu_css_class', 'kmpr_menu_active_classes', 10, 2);

/* =========================================================================
 * Shop links (owner switch: «فروشگاه › shop_on», see inc/shop.php)
 * ====================================================================== */

/** True when a URL points at the shop archive or a page under it (/shop/…, /shop-category/…). */
function kmpr_is_shop_url($url)
{
    $path = trim((string) wp_parse_url((string) $url, PHP_URL_PATH), '/');
    $home = trim((string) wp_parse_url(home_url('/'), PHP_URL_PATH), '/');
    if ($home !== '' && strpos($path, $home . '/') === 0) {
        $path = substr($path, strlen($home) + 1);
    }
    return $path === 'shop' || strpos($path, 'shop/') === 0 || strpos($path, 'shop-category/') === 0;
}

/** The shop as a nav link, or null when the shop is off / missing. */
function kmpr_shop_nav_link()
{
    if (!function_exists('kmpr_shop_on') || !kmpr_shop_on() || !function_exists('kmpr_shop_url')) {
        return null;
    }
    return array('url' => kmpr_shop_url(), 'title' => 'فروشگاه');
}

/**
 * Shop switched off → drop shop items from every front-end menu (header, mobile sheet, footer),
 * so a seeded menu item never links to a 404. wp-admin keeps them visible for editing.
 */
add_filter('wp_get_nav_menu_items', function ($items) {
    if (is_admin() || kmpr_shop_nav_link() || !is_array($items)) {
        return $items;
    }
    return array_values(array_filter($items, function ($it) {
        return !kmpr_is_shop_url($it->url ?? '');
    }));
}, 20);

/**
 * One-time menu seed: add «فروشگاه» to the real header / mobile / footer menus (after «خدمات» or
 * «نمونه‌کارها» when found, otherwise at the end). Runs once the shop is on; bump $ver to re-run.
 * Option: kmpr_shop_menu_seed. Removing the item later in Appearance → Menus is respected.
 */
add_action('init', function () {
    $ver = 1;
    if ((int) get_option('kmpr_shop_menu_seed', 0) >= $ver || !($link = kmpr_shop_nav_link())) {
        return; // shop off → try again on a later request, once it is switched on
    }
    update_option('kmpr_shop_menu_seed', $ver, true);
    $locations = get_nav_menu_locations();
    $menus     = array_unique(array_filter(array_map('intval', array(
        $locations['headerMenuLocation'] ?? 0,
        $locations['topHeaderMenuLocation'] ?? 0,
        $locations['footerLocationOne'] ?? 0,
    ))));
    foreach ($menus as $menu_id) {
        $items = (array) wp_get_nav_menu_items($menu_id, array('post_status' => 'publish,draft'));
        $after = null;
        foreach ($items as $it) {
            if (kmpr_is_shop_url($it->url)) {
                continue 2; // already there
            }
            if (empty($it->menu_item_parent) && preg_match('#/(services|portfolios?)(/|$)#', (string) wp_parse_url($it->url, PHP_URL_PATH))) {
                $after = $it; // last top-level «services» / «portfolio» item
            }
        }
        $pos = 0; // 0 = append
        if ($after) {
            $pos = (int) $after->menu_order + 1;
            foreach ($items as $it) {
                if ((int) $it->menu_order >= $pos) {
                    wp_update_post(array('ID' => $it->ID, 'menu_order' => (int) $it->menu_order + 1));
                }
            }
        }
        wp_update_nav_menu_item($menu_id, 0, array(
            'menu-item-title'    => $link['title'],
            'menu-item-url'      => $link['url'],
            'menu-item-type'     => 'custom',
            'menu-item-status'   => 'publish',
            'menu-item-position' => $pos,
        ));
    }
}, 30);
