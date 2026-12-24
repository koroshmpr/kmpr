<?php
/**
 * «دنیای بیبو» — /games/bibo/, the house of the arcade's character. A page of its own from top to bottom (its own document,
 * no site header or footer). The house stands empty until the visitor has freed him (story of lib/secrets.js, `origin`);
 * that is known only to the browser, so the server prints the whole house and bibo-world.js opens it.
 * Rooms: template-parts/games/bibo-page.php · styles: tailwind/custom/games/bibo-world.css.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_is_bibo_page()
{
    return (bool) get_query_var('kmpr_bibo');
}

function kmpr_bibo_url()
{
    return home_url('/games/bibo/');
}

add_action('init', function () {
    add_rewrite_rule('^games/bibo/?$', 'index.php?kmpr_bibo=1', 'top');
    if (get_option('kmpr_bibo_rewrite') !== '1') {
        flush_rewrite_rules(false);
        update_option('kmpr_bibo_rewrite', '1', true);
    }
}, 20);
add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_bibo';
    return $vars;
});
add_filter('template_include', function ($template) {
    return kmpr_is_bibo_page() ? get_template_directory() . '/template-parts/games/bibo-page.php' : $template;
});
add_filter('pre_get_document_title', function ($title) {
    return kmpr_is_bibo_page() ? 'دنیای بیبو — ' . get_bloginfo('name') : $title;
}, 20);
add_filter('wp_robots', function ($robots) {
    if (kmpr_is_bibo_page()) {
        $robots['noindex'] = true; // a secret of the players
        $robots['follow']  = true;
        unset($robots['index']);
    }
    return $robots;
});
add_filter('body_class', function ($classes) {
    return kmpr_is_bibo_page() ? array_merge(array_diff($classes, array('home', 'blog')), array('is-bibo')) : $classes;
});

/** Pixel art from rectangles: array(colour, x, y, w, h, x, y, w, h, …), … One art pixel = $k CSS pixels. */
function kmpr_bw_art($w, $h, $parts, $class = '', $k = 4)
{
    $out = '';
    foreach ($parts as $p) {
        $d = '';
        for ($i = 1, $n = count($p); $i + 3 < $n + 0.5; $i += 4) {
            $d .= 'M' . $p[$i] . ' ' . $p[$i + 1] . 'h' . $p[$i + 2] . 'v' . $p[$i + 3] . 'h-' . $p[$i + 2] . 'z';
        }
        $out .= '<path fill="' . esc_attr($p[0]) . '" d="' . esc_attr($d) . '"/>';
    }
    return '<svg class="' . esc_attr($class) . '" viewBox="0 0 ' . (int) $w . ' ' . (int) $h . '" width="' . (int) ($w * $k) . '" height="' . (int) ($h * $k) . '" shape-rendering="crispEdges" aria-hidden="true">' . $out . '</svg>';
}
