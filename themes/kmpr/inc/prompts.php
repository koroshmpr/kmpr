<?php
/**
 * /ai-prompts/ — free ready-to-use AI prompts (Persian), with search, category filter, copy button and the
 * arcade «coffee» support card in the sidebar. Data: inc/data/prompts.json ({cats, items[cat,title,desc,text]}).
 * Placeholders are written as [توضیح] and highlighted on the page.
 * Switch: «تنظیمات سایت → کامپوننت‌های Tailwind» tab (`prompts_on`).
 *
 * Also: one-time menu seed that adds both tool pages (/tailwind-components/, /ai-prompts/) to the footer
 * «دسترسی سریع» menu (footerLocationOne) — owner can remove/reorder them in wp-admin afterwards.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_PROMPTS_SLUG = 'ai-prompts';

function kmpr_prompts_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('prompts_on', true) : true;
}

function kmpr_prompts_url()
{
    return home_url('/' . KMPR_PROMPTS_SLUG . '/');
}

function kmpr_prompts_data()
{
    static $data = null;
    if ($data === null) {
        $raw  = (string) @file_get_contents(get_template_directory() . '/inc/data/prompts.json');
        $data = json_decode($raw, true);
        if (!is_array($data) || empty($data['items'])) {
            $data = array('cats' => array(), 'items' => array());
        }
    }
    return $data;
}

function kmpr_prompts_seo()
{
    return array(
        'title' => 'پرامپت‌های آماده هوش مصنوعی به فارسی',
        'desc'  => 'پرامپت‌های آماده و رایگان ChatGPT و هوش مصنوعی به فارسی برای برنامه‌نویسی، طراحی سایت، سئو، بازاریابی، یادگیری و تصویرسازی؛ جای خالی را پر کن و کپی کن.',
    );
}

/* ---------- routing ---------- */
add_action('init', function () {
    add_rewrite_rule('^' . KMPR_PROMPTS_SLUG . '/?$', 'index.php?kmpr_prompts=1', 'top');
    if (get_option('kmpr_prompts_rewrite') !== '1') {
        flush_rewrite_rules(false);
        update_option('kmpr_prompts_rewrite', '1', true);
    }
});
add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_prompts';
    return $vars;
});

function kmpr_is_prompts_page()
{
    return (bool) get_query_var('kmpr_prompts');
}

add_action('parse_query', function ($q) {
    if ($q->is_main_query() && $q->get('kmpr_prompts')) {
        $q->is_home = false;
    }
});

add_action('template_redirect', function () {
    if (kmpr_is_prompts_page() && !kmpr_prompts_on()) {
        global $wp_query;
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
    }
});

add_filter('template_include', function ($template) {
    if (kmpr_is_prompts_page() && kmpr_prompts_on()) {
        return get_template_directory() . '/template-parts/prompts/page.php';
    }
    return $template;
});

/* ---------- SEO ---------- */
$kmpr_prompts_live = function () {
    return kmpr_is_prompts_page() && kmpr_prompts_on();
};
add_filter('pre_get_document_title', function ($t) use ($kmpr_prompts_live) {
    return $kmpr_prompts_live() ? kmpr_prompts_seo()['title'] . ' — ' . get_bloginfo('name') : $t;
}, 20);
foreach (array('wpseo_title', 'wpseo_opengraph_title') as $kmpr_f) {
    add_filter($kmpr_f, function ($t) use ($kmpr_prompts_live) {
        return $kmpr_prompts_live() ? kmpr_prompts_seo()['title'] . ' — ' . get_bloginfo('name') : $t;
    }, 20);
}
foreach (array('wpseo_metadesc', 'wpseo_opengraph_desc') as $kmpr_f) {
    add_filter($kmpr_f, function ($d) use ($kmpr_prompts_live) {
        return $kmpr_prompts_live() ? kmpr_prompts_seo()['desc'] : $d;
    }, 20);
}
foreach (array('wpseo_canonical', 'wpseo_opengraph_url') as $kmpr_f) {
    add_filter($kmpr_f, function ($u) use ($kmpr_prompts_live) {
        return $kmpr_prompts_live() ? kmpr_prompts_url() : $u;
    }, 20);
}
unset($kmpr_f);

add_action('wp_head', function () use ($kmpr_prompts_live) {
    if (!$kmpr_prompts_live()) {
        return;
    }
    if (!defined('WPSEO_VERSION')) {
        echo '<meta name="description" content="' . esc_attr(kmpr_prompts_seo()['desc']) . '">' . "\n";
        echo '<link rel="canonical" href="' . esc_url(kmpr_prompts_url()) . '">' . "\n";
    }
    $list = array();
    foreach (kmpr_prompts_data()['items'] as $i => $p) {
        $list[] = array('@type' => 'ListItem', 'position' => $i + 1, 'name' => $p['title'], 'url' => kmpr_prompts_url() . '#p-' . ($i + 1));
    }
    $ld = array(
        '@context'    => 'https://schema.org',
        '@type'       => 'CollectionPage',
        'name'        => kmpr_prompts_seo()['title'],
        'description' => kmpr_prompts_seo()['desc'],
        'url'         => kmpr_prompts_url(),
        'inLanguage'  => 'fa-IR',
        'isAccessibleForFree' => true,
        'mainEntity'  => array('@type' => 'ItemList', 'itemListElement' => $list),
    );
    echo '<script type="application/ld+json">' . wp_json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
}, 5);

add_filter('wpseo_sitemap_page_content', function ($content) {
    if (!kmpr_prompts_on()) {
        return $content;
    }
    $f = get_template_directory() . '/inc/data/prompts.json';
    return $content . '<url><loc>' . esc_url(kmpr_prompts_url()) . '</loc><lastmod>' . gmdate('c', file_exists($f) ? filemtime($f) : time()) . '</lastmod></url>' . "\n";
});

/* ---------- footer menu: add the two tool pages once ---------- */
function kmpr_tools_links()
{
    $out = array();
    if (function_exists('kmpr_uikit_on') && kmpr_uikit_on()) {
        $out[] = array('url' => kmpr_uikit_url(), 'title' => 'کامپوننت‌های Tailwind');
    }
    if (kmpr_prompts_on()) {
        $out[] = array('url' => kmpr_prompts_url(), 'title' => 'پرامپت‌های آماده');
    }
    return $out;
}

add_action('init', function () {
    $ver = 1;
    if ((int) get_option('kmpr_tools_menu_seed', 0) >= $ver) {
        return;
    }
    update_option('kmpr_tools_menu_seed', $ver, true);
    $locations = get_nav_menu_locations();
    $menu_id   = (int) ($locations['footerLocationOne'] ?? 0);
    if (!$menu_id) {
        return; // no menu assigned → the footer uses its code fallback list, which already includes the links
    }
    $existing = array_map(function ($it) {
        return untrailingslashit((string) $it->url);
    }, (array) wp_get_nav_menu_items($menu_id));
    foreach (kmpr_tools_links() as $link) {
        if (in_array(untrailingslashit($link['url']), $existing, true)) {
            continue;
        }
        wp_update_nav_menu_item($menu_id, 0, array(
            'menu-item-title'  => $link['title'],
            'menu-item-url'    => $link['url'],
            'menu-item-type'   => 'custom',
            'menu-item-status' => 'publish',
        ));
    }
}, 30);
