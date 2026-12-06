<?php
/**
 * Shop — SEO: title/description fallbacks (a value typed in Yoast always wins), sitemap on/off,
 * breadcrumb labels, and JSON-LD (Product/Offer|AggregateOffer, CollectionPage + ItemList, FAQPage).
 * With Yoast the nodes join Yoast's @graph (its WebPage + BreadcrumbList stay the single source);
 * without Yoast one standalone graph (with its own BreadcrumbList) is printed in wp_head.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Current shop context: ['kind' => 'single'|'archive'|'tax', 'product' => …, 'term' => …] or null. */
function kmpr_shop_context()
{
    if (!kmpr_shop_on()) {
        return null;
    }
    if (is_singular('shop_product')) {
        $p = kmpr_shop_product(get_queried_object());
        return $p ? array('kind' => 'single', 'product' => $p, 'term' => null) : null;
    }
    if (is_tax('shop_cat')) {
        return array('kind' => 'tax', 'product' => null, 'term' => get_queried_object());
    }
    if (is_post_type_archive('shop_product')) {
        return array('kind' => 'archive', 'product' => null, 'term' => null);
    }
    return null;
}

/** Fallback [title|null, desc|null] for the current shop page; null entries = keep Yoast's value. */
function kmpr_shop_seo_now()
{
    static $done = false, $out = null;
    if ($done) {
        return $out;
    }
    $done = true;
    $ctx  = kmpr_shop_context();
    if (!$ctx) {
        return null;
    }
    $s     = kmpr_shop_settings();
    $yoast = (array) get_option('wpseo_titles', array());
    if ($ctx['kind'] === 'single') {
        $p    = $ctx['product'];
        $desc = trim($p['tagline'] . ($p['tagline'] && $p['excerpt'] ? '؛ ' : '') . $p['excerpt']);
        $out  = array(
            'title' => get_post_meta($p['id'], '_yoast_wpseo_title', true) ? null : $p['title'],
            'desc'  => get_post_meta($p['id'], '_yoast_wpseo_metadesc', true) ? null : kmpr_shop_trim($desc ?: $p['title'] . ' — ' . $s['title']),
        );
    } elseif ($ctx['kind'] === 'tax') {
        $t    = $ctx['term'];
        $meta = (array) (get_option('wpseo_taxonomy_meta', array())['shop_cat'][$t->term_id] ?? array());
        $desc = trim(wp_strip_all_tags((string) $t->description)) ?: 'محصولات آماده «' . $t->name . '» در ' . $s['title'] . '؛ دمو، امکانات، پلن‌ها و قیمت را ببینید و درخواست خرید بدهید.';
        $out  = array(
            'title' => !empty($meta['wpseo_title']) ? null : $t->name . ' — ' . $s['title'],
            'desc'  => !empty($meta['wpseo_desc']) ? null : kmpr_shop_trim($desc),
        );
    } else {
        // Yoast ships a non-empty default template for archives («… Archives …»): only a customised one wins.
        $yt  = (string) ($yoast['title-ptarchive-shop_product'] ?? '');
        $yd  = (string) ($yoast['metadesc-ptarchive-shop_product'] ?? '');
        $out = array(
            'title' => ($yt !== '' && stripos($yt, 'archive') === false && strpos($yt, '%%pt_plural%%') === false) ? null : $s['title'],
            'desc'  => $yd !== '' ? null : kmpr_shop_trim($s['intro']),
        );
    }
    return $out;
}

foreach (array('wpseo_title', 'wpseo_opengraph_title', 'wpseo_twitter_title') as $kmpr_f) {
    add_filter($kmpr_f, function ($t) {
        $s = kmpr_shop_seo_now();
        return ($s && $s['title']) ? $s['title'] . ' — ' . get_bloginfo('name') : $t;
    }, 20);
}
foreach (array('wpseo_metadesc', 'wpseo_opengraph_desc', 'wpseo_twitter_description') as $kmpr_f) {
    add_filter($kmpr_f, function ($d) {
        $s = kmpr_shop_seo_now();
        return ($s && $s['desc']) ? $s['desc'] : $d;
    }, 20);
}
unset($kmpr_f);
add_filter('pre_get_document_title', function ($t) {
    if (defined('WPSEO_VERSION')) {
        return $t;
    }
    $s = kmpr_shop_seo_now();
    return ($s && $s['title']) ? $s['title'] . ' — ' . get_bloginfo('name') : $t;
}, 20);

/* ---------- Sitemaps: in when on, out when off ---------- */
add_filter('wpseo_sitemap_exclude_post_type', function ($exclude, $type) {
    return $type === 'shop_product' ? !kmpr_shop_on() : $exclude;
}, 30, 2);
add_filter('wpseo_sitemap_exclude_taxonomy', function ($exclude, $tax) {
    return $tax === 'shop_cat' ? !kmpr_shop_on() : $exclude;
}, 30, 2);
add_filter('wp_sitemaps_post_types', function ($types) {
    if (!kmpr_shop_on()) {
        unset($types['shop_product']);
    }
    return $types;
});
add_filter('wp_sitemaps_taxonomies', function ($taxes) {
    if (!kmpr_shop_on()) {
        unset($taxes['shop_cat']);
    }
    return $taxes;
});

/* ---------- Breadcrumbs (Yoast): «فروشگاه» label + the product category ---------- */
add_filter('wpseo_breadcrumb_links', function ($links) {
    if (!kmpr_shop_context()) {
        return $links;
    }
    $s       = kmpr_shop_settings();
    $has_arc = false;
    foreach ($links as $i => $link) {
        if (($link['ptarchive'] ?? '') === 'shop_product') {
            $links[$i]['text'] = $s['title'];
            $has_arc           = true;
        }
    }
    // Category pages: Yoast has no archive crumb for taxonomies → insert «فروشگاه» before the term.
    if (!$has_arc && count($links) >= 2) {
        array_splice($links, count($links) - 1, 0, array(array('url' => kmpr_shop_url(), 'text' => $s['title'])));
    }
    if (is_singular('shop_product')) {
        foreach ($links as $link) {
            if (!empty($link['term_id']) || (!empty($link['term']) && is_object($link['term']))) {
                return $links;
            }
        }
        $p = kmpr_shop_product(get_queried_object());
        if ($p && $p['cats']) {
            $t = get_term_by('slug', $p['cats'][0]['slug'], 'shop_cat');
            if ($t) {
                array_splice($links, count($links) - 1, 0, array(array('url' => $p['cats'][0]['url'], 'text' => $t->name, 'term_id' => $t->term_id)));
            }
        }
    }
    return $links;
}, 25);

/* =========================================================================
 * JSON-LD
 * ====================================================================== */

function kmpr_shop_ld_person()
{
    return class_exists('KMPR_Schema_Manager') ? KMPR_Schema_Manager::person_id() : untrailingslashit(home_url('/')) . '/#person';
}

/** Product node (+ offers built from plans / the product price). */
function kmpr_shop_ld_product($p)
{
    $availability = array('available' => 'InStock', 'preorder' => 'PreOrder', 'soon' => 'OutOfStock');
    $seller       = array('@id' => kmpr_shop_ld_person());
    $until        = wp_date('Y') . '-12-31';
    $offer        = function ($toman, $name = '') use ($p, $availability, $seller, $until) {
        $o = array(
            '@type'           => 'Offer',
            'price'           => (string) ((int) $toman * 10),
            'priceCurrency'   => 'IRR',
            'availability'    => 'https://schema.org/' . $availability[$p['status']],
            'url'             => $p['url'],
            'priceValidUntil' => $until,
            'seller'          => $seller,
        );
        return $name !== '' ? array('name' => $name) + $o : $o;
    };

    $images = array();
    if ($p['thumb_id'] && ($u = wp_get_attachment_image_url($p['thumb_id'], 'full'))) {
        $images[] = $u;
    }
    foreach ($p['gallery'] as $g) {
        $images[] = $g['full'];
    }
    $images = array_slice(array_values(array_unique($images)), 0, 8);

    $node = array(
        '@type'       => 'Product',
        '@id'         => $p['url'] . '#product',
        'name'        => $p['title'],
        'description' => kmpr_shop_trim($p['tagline'] . ($p['tagline'] && $p['excerpt'] ? '؛ ' : '') . $p['excerpt'] ?: $p['title'], 500),
        'url'         => $p['url'],
        'sku'         => $p['sku'] ?: 'KMPR-' . $p['id'],
        'brand'       => array('@type' => 'Brand', 'name' => get_bloginfo('name') ?: 'KMPR'),
        'inLanguage'  => 'fa-IR',
    );
    if ($images) {
        $node['image'] = $images;
    }
    if ($p['cats']) {
        $node['category'] = $p['cats'][0]['name'];
    }
    if ($p['version'] !== '') {
        $node['model'] = $p['version'];
    }
    if ($p['specs']) {
        $node['additionalProperty'] = array_map(function ($s) {
            return array('@type' => 'PropertyValue', 'name' => $s['label'], 'value' => $s['value']);
        }, $p['specs']);
    }

    // Offers: priced plans → AggregateOffer (2+) / Offer (1); no plans → the product price. Quote only → no offer.
    if ($p['price_mode'] !== 'quote') {
        $plans = array_values(array_filter($p['plans'], function ($pl) {
            return $pl['price'] > 0;
        }));
        if (count($plans) > 1) {
            $prices         = array_column($plans, 'price');
            $node['offers'] = array(
                '@type'         => 'AggregateOffer',
                'lowPrice'      => (string) (min($prices) * 10),
                'highPrice'     => (string) (max($prices) * 10),
                'priceCurrency' => 'IRR',
                'offerCount'    => count($plans),
                'availability'  => 'https://schema.org/' . $availability[$p['status']],
                'offers'        => array_map(function ($pl) use ($offer) {
                    return $offer($pl['price'], $pl['name']);
                }, $plans),
            );
        } elseif ($plans) {
            $node['offers'] = $offer($plans[0]['price'], $plans[0]['name']);
        } elseif ($p['price'] > 0) {
            $node['offers'] = $offer($p['price']);
        }
    }
    return $node;
}

function kmpr_shop_ld_faq($faq, $url)
{
    if (!$faq) {
        return null;
    }
    return array(
        '@type'      => 'FAQPage',
        '@id'        => $url . '#faq',
        'inLanguage' => 'fa-IR',
        'mainEntity' => array_map(function ($f) {
            return array('@type' => 'Question', 'name' => $f['q'], 'acceptedAnswer' => array('@type' => 'Answer', 'text' => $f['a']));
        }, $faq),
    );
}

/** ItemList of the products listed on the current archive / category page. */
function kmpr_shop_ld_itemlist($url, $name)
{
    global $wp_query;
    $items = array();
    $base  = max(0, ((int) get_query_var('paged') ?: 1) - 1) * (int) $wp_query->get('posts_per_page');
    foreach ((array) $wp_query->posts as $i => $post) {
        $p = kmpr_shop_product($post);
        if ($p) {
            $items[] = array('@type' => 'ListItem', 'position' => $base + $i + 1, 'url' => $p['url'], 'name' => $p['title']);
        }
    }
    if (!$items) {
        return null;
    }
    return array('@type' => 'ItemList', '@id' => $url . '#itemlist', 'name' => $name, 'numberOfItems' => count($items), 'itemListElement' => $items);
}

/** URL + name of the current shop page. */
function kmpr_shop_ld_page($ctx)
{
    $s = kmpr_shop_settings();
    if ($ctx['kind'] === 'single') {
        return array($ctx['product']['url'], $ctx['product']['title']);
    }
    if ($ctx['kind'] === 'tax') {
        $l = get_term_link($ctx['term']);
        return array(is_wp_error($l) ? kmpr_shop_url() : $l, $ctx['term']->name);
    }
    return array(kmpr_shop_url(), $s['title']);
}

/** Shop nodes for the current page: [main entity id|null, nodes[]]. */
function kmpr_shop_ld_nodes($ctx)
{
    list($url, $name) = kmpr_shop_ld_page($ctx);
    $nodes = array();
    $main  = null;
    if ($ctx['kind'] === 'single') {
        $nodes[] = kmpr_shop_ld_product($ctx['product']);
        $main    = $ctx['product']['url'] . '#product';
        if ($faq = kmpr_shop_ld_faq($ctx['product']['faq'], $url)) {
            $nodes[] = $faq;
        }
    } else {
        if ($list = kmpr_shop_ld_itemlist($url, $name)) {
            $nodes[] = $list;
            $main    = $list['@id'];
        }
        if ($ctx['kind'] === 'archive' && !is_paged() && ($faq = kmpr_shop_ld_faq(kmpr_shop_settings()['faq'], $url))) {
            $nodes[] = $faq;
        }
    }
    return array($main, $nodes);
}

// Yoast active: join its graph (WebPage / CollectionPage + BreadcrumbList already there).
add_filter('wpseo_schema_graph', function ($graph) {
    $ctx = kmpr_shop_context();
    if (!$ctx || !is_array($graph)) {
        return $graph;
    }
    list($main, $nodes) = kmpr_shop_ld_nodes($ctx);
    foreach ($graph as $i => $piece) {
        $types = (array) ($piece['@type'] ?? array());
        if (is_array($piece) && array_intersect($types, array('WebPage', 'CollectionPage', 'ItemPage'))) {
            if ($ctx['kind'] !== 'single' && !in_array('CollectionPage', $types, true)) {
                $graph[$i]['@type'] = 'CollectionPage';
            }
            if ($main) {
                $graph[$i]['mainEntity'] = array('@id' => $main);
            }
            $graph[$i]['about'] = array('@id' => $main ?: kmpr_shop_ld_person());
            break;
        }
    }
    return array_merge($graph, $nodes);
}, 30);

// No Yoast: one standalone graph with its own WebPage + BreadcrumbList.
add_action('wp_head', function () {
    $s   = kmpr_shop_seo_now();
    $ctx = kmpr_shop_context();
    if (!$ctx || defined('WPSEO_VERSION')) {
        return;
    }
    if ($s && $s['desc']) {
        echo '<meta name="description" content="' . esc_attr($s['desc']) . '">' . "\n";
    }
    list($url, $name)   = kmpr_shop_ld_page($ctx);
    list($main, $nodes) = kmpr_shop_ld_nodes($ctx);
    $shop  = kmpr_shop_settings()['title'];
    $crumb = array(array('name' => 'خانه', 'item' => home_url('/')));
    if ($ctx['kind'] === 'archive') {
        $crumb[] = array('name' => $shop);
    } else {
        $crumb[] = array('name' => $shop, 'item' => kmpr_shop_url());
        if ($ctx['kind'] === 'single' && $ctx['product']['cats']) {
            $crumb[] = array('name' => $ctx['product']['cats'][0]['name'], 'item' => $ctx['product']['cats'][0]['url']);
        }
        $crumb[] = array('name' => $name);
    }
    $page = array(
        '@type'      => $ctx['kind'] === 'single' ? 'WebPage' : 'CollectionPage',
        '@id'        => $url,
        'url'        => $url,
        'name'       => $name,
        'inLanguage' => 'fa-IR',
        'breadcrumb' => array('@id' => $url . '#breadcrumb'),
    );
    if ($s && $s['desc']) {
        $page['description'] = $s['desc'];
    }
    if ($main) {
        $page['mainEntity'] = array('@id' => $main);
    }
    $nodes[] = $page;
    $nodes[] = array(
        '@type'           => 'BreadcrumbList',
        '@id'             => $url . '#breadcrumb',
        'itemListElement' => array_map(function ($c, $i) {
            return array('@type' => 'ListItem', 'position' => $i + 1) + $c;
        }, $crumb, array_keys($crumb)),
    );
    echo '<script type="application/ld+json">' . wp_json_encode(array('@context' => 'https://schema.org', '@graph' => $nodes), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
}, 5);
