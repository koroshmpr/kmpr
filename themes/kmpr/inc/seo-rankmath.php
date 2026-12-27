<?php
/**
 * Rank Math speaks through the same rules as Yoast: its filters are handed to the `wpseo_*` filters of the theme
 * (seo.php, seo-pages.php, tool-pages.php, shop-schema.php, schema-manager.php, …), so every rule exists once.
 * Does nothing while Rank Math is off. When both plugins are on, only Rank Math prints.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

if (!defined('RANK_MATH_VERSION')) {
    return;
}

/** True on the front end once the main query has run (Rank Math also asks for titles in admin and REST requests). */
function kmpr_rm_front()
{
    return !is_admin() && did_action('wp') && !is_feed();
}

/* ---------- text, robots, address ---------- */
foreach (array(
    'rank_math/frontend/title'                          => 'wpseo_title',
    'rank_math/frontend/description'                    => 'wpseo_metadesc',
    'rank_math/frontend/canonical'                      => 'wpseo_canonical',
    'rank_math/opengraph/facebook/og_title'             => 'wpseo_opengraph_title',
    'rank_math/opengraph/facebook/og_description'       => 'wpseo_opengraph_desc',
    'rank_math/opengraph/twitter/twitter_title'         => 'wpseo_twitter_title',
    'rank_math/opengraph/twitter/twitter_description'   => 'wpseo_twitter_description',
    'rank_math/opengraph/url'                           => 'wpseo_opengraph_url',
    'rank_math/opengraph/type'                          => 'wpseo_opengraph_type',
) as $kmpr_rm => $kmpr_f) {
    add_filter($kmpr_rm, fn($v) => kmpr_rm_front() ? apply_filters($kmpr_f, $v, null) : $v, 20);
}
unset($kmpr_rm, $kmpr_f);

add_filter('rank_math/frontend/robots', function ($robots) {
    if (!kmpr_rm_front()) {
        return $robots;
    }
    $robots = (array) apply_filters('wpseo_robots_array', (array) $robots + array('index' => 'index', 'follow' => 'follow'), null);
    return array_filter(array('index' => $robots['index'] ?? 'index', 'follow' => $robots['follow'] ?? 'follow') + $robots);
}, 20);

/* ---------- share image ---------- */

/** The image of the open page (one per request). */
function kmpr_rm_image()
{
    static $i = null;
    if ($i === null) {
        $id = is_singular() ? (int) get_post_thumbnail_id(get_queried_object_id()) : 0;
        $i  = kmpr_seo_image($id ? array('id' => $id, 'url' => (string) wp_get_attachment_url($id)) : array());
    }
    return $i;
}
foreach (array('facebook', 'twitter') as $kmpr_net) {
    add_action("rank_math/opengraph/{$kmpr_net}/add_images", function ($images) {
        $images->add_image(); // empty on purpose: the filters below fill it (a given address would lose its «?v=»)
    });
    add_filter("rank_math/opengraph/{$kmpr_net}/image", fn($v) => kmpr_rm_front() ? kmpr_rm_image()['url'] : $v, 20);
    add_filter("rank_math/opengraph/{$kmpr_net}/image_array", fn($v) => kmpr_rm_front() ? kmpr_rm_image() : $v, 20);
}
unset($kmpr_net);

/* ---------- article tags: posts only, with their dates ---------- */
foreach (array('author', 'section', 'tag') as $kmpr_f) {
    add_filter('rank_math/opengraph/facebook/article_' . $kmpr_f, fn($v) => is_singular('post') ? $v : '');
}
unset($kmpr_f);
add_action('rank_math/opengraph/facebook', function ($og) {
    if (is_singular('post')) {
        $og->tag('article:published_time', get_post_time('c', true, get_queried_object_id()));
        $og->tag('article:modified_time', get_post_modified_time('c', true, get_queried_object_id()));
    }
}, 18);
add_filter('rank_math/opengraph/slack_enhanced_data', function ($data) {
    $out = array();
    foreach ((array) $data as $label => $value) { // Rank Math has no Persian words for these two
        $value       = preg_replace_callback('/^(\d+) minutes?$/', fn($m) => (function_exists('kmpr_fa_num') ? kmpr_fa_num($m[1]) : $m[1]) . ' دقیقه', (string) $value);
        $out[strtr((string) $label, array('Written by' => 'نویسنده', 'Time to read' => 'زمان مطالعه'))] = $value;
    }
    return apply_filters('wpseo_enhanced_slack_data', $out, null);
});

/* ---------- schema: one graph, made by the theme ---------- */

/** The complete graph of the open page, [] where a page prints none. */
function kmpr_rm_graph()
{
    if (!apply_filters('wpseo_json_ld_output', true, '')) {
        return array();
    }
    $paper = \RankMath\Paper\Paper::get();
    $text  = fn($t) => trim(html_entity_decode((string) $t, ENT_QUOTES, 'UTF-8'));
    $url   = kmpr_seo_now()['url'];
    if (!is_string($url) || $url === '') {
        $url = is_front_page() ? home_url('/') : (is_singular() ? get_permalink(get_queried_object_id()) : (string) ($paper->get_canonical() ?: (is_home() ? get_permalink((int) get_option('page_for_posts')) : home_url('/'))));
    }
    return array_values((array) apply_filters('wpseo_schema_graph', kmpr_seo_graph($text($paper->get_title()), $text($paper->get_description()), $url), null));
}
add_action('wp_head', function () {
    if (class_exists('\RankMath\Helper') && \RankMath\Helper::is_module_active('rich-snippet')) {
        return; // printed by Rank Math, filter below
    }
    if ($graph = kmpr_rm_graph()) {
        echo '<script type="application/ld+json" class="kmpr-schema-graph">' . wp_json_encode(array('@context' => 'https://schema.org', '@graph' => $graph), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
    }
}, 2);
add_filter('rank_math/json_ld', fn($data) => kmpr_rm_front() ? kmpr_rm_graph() : $data, 99);

/* ---------- sitemaps ---------- */
add_filter('rank_math/sitemap/exclude_post_type', fn($e, $type) => apply_filters('wpseo_sitemap_exclude_post_type', $e, $type), 20, 2);
add_filter('rank_math/sitemap/exclude_taxonomy', fn($e, $tax) => apply_filters('wpseo_sitemap_exclude_taxonomy', $e, $tax), 20, 2);
add_filter('rank_math/sitemap/posts_to_exclude', fn($ids) => apply_filters('wpseo_exclude_from_sitemap_by_post_ids', (array) $ids));
add_filter('rank_math/sitemap/enable_caching', '__return_false'); // made in a moment; a stored copy would show old addresses
add_filter('rank_math/sitemap/remove_credit', '__return_true');
add_filter('rank_math/frontend/remove_credit_notice', '__return_true');

/* ---------- both plugins on: Yoast stays silent ---------- */
add_filter('wpseo_frontend_presenters', '__return_empty_array', 999);
