<?php
/**
 * /shop-category/<slug>/ — product category → template-parts/shop/archive.php (shared with archive-shop_product.php).
 * Off switch (kmpr_shop_on) or missing helpers → 404.
 *
 * @package KMPR
 */
if (!function_exists('kmpr_shop_on') || !kmpr_shop_on()) {
    global $wp_query;
    $wp_query->set_404();
    status_header(404);
    nocache_headers();
    include get_query_template('404');
    return;
}
get_header();
get_template_part('template-parts/shop/archive', null, array('term' => get_queried_object()));
get_footer();
