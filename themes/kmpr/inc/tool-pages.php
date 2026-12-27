<?php
/**
 * Shared helpers for the two «tool» post types: ui_component (/tailwind-components/, inc/ui-kit.php)
 * and ai_prompt (/ai-prompts/, inc/prompts.php).
 *
 * - kmpr_tool_register(): CPT + category taxonomy + ACF field + dashboard switch (off → 404, out of sitemap)
 *   + SEO fallbacks (Yoast box always wins) + extra JSON-LD node on single pages.
 * - kmpr_tool_seed(): one-time import of the starter content shipped in the theme (ui-kit/*.html,
 *   inc/data/prompts.json). Only MISSING slugs are inserted — edits made in wp-admin are never overwritten.
 * - Templates keep using the small array shape {id, slug, title, desc, cat, order, …} via kmpr_tool_items().
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

$GLOBALS['kmpr_tools'] = array();
const KMPR_TOOLS_RW = '5'; // bump when post type / taxonomy slugs change → one rewrite flush

/**
 * $cfg: key, type, tax, slug (url base), label, singular, menu_icon, on (callable), field (meta key), field_label,
 *       list_seo (callable → [title, desc]), item_seo (callable(item) → [title, desc]),
 *       term_seo (callable(term) → [title, desc]), item_ld (callable(item, url) → schema node), map (callable(item, post) → item)
 */
function kmpr_tool_register($cfg)
{
    $GLOBALS['kmpr_tools'][$cfg['key']] = $cfg;
}

function kmpr_tool_cfg($key)
{
    return $GLOBALS['kmpr_tools'][$key] ?? null;
}

function kmpr_tool_on($key)
{
    $cfg = kmpr_tool_cfg($key);
    return $cfg ? (bool) call_user_func($cfg['on']) : false;
}

/** Category terms as [slug => [name, description]] in their «order» (term meta kmpr_order). */
function kmpr_tool_cats($key)
{
    static $cache = array();
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $cfg   = kmpr_tool_cfg($key);
    $terms = get_terms(array('taxonomy' => $cfg['tax'], 'hide_empty' => false));
    $out   = array();
    if (!is_wp_error($terms)) {
        usort($terms, function ($a, $b) {
            return ((int) get_term_meta($a->term_id, 'kmpr_order', true)) <=> ((int) get_term_meta($b->term_id, 'kmpr_order', true)) ?: strcmp($a->name, $b->name);
        });
        foreach ($terms as $t) {
            $out[$t->slug] = array($t->name, $t->description);
        }
    }
    return $cache[$key] = $out;
}

/** Published items as small arrays (menu_order, then title). */
function kmpr_tool_items($key)
{
    static $cache = array();
    if (isset($cache[$key])) {
        return $cache[$key];
    }
    $cfg   = kmpr_tool_cfg($key);
    $posts = get_posts(array('post_type' => $cfg['type'], 'post_status' => 'publish', 'posts_per_page' => 500, 'orderby' => array('menu_order' => 'ASC', 'title' => 'ASC'), 'no_found_rows' => true, 'suppress_filters' => false));
    $out   = array();
    foreach ($posts as $p) {
        $out[] = kmpr_tool_item_from_post($key, $p);
    }
    return $cache[$key] = $out;
}

function kmpr_tool_item_from_post($key, $p)
{
    $cfg   = kmpr_tool_cfg($key);
    $terms = get_the_terms($p, $cfg['tax']);
    $item  = array(
        'id'    => (int) $p->ID,
        'slug'  => $p->post_name,
        'title' => get_the_title($p),
        'desc'  => trim((string) $p->post_excerpt),
        'cat'   => ($terms && !is_wp_error($terms)) ? $terms[0]->slug : '',
        'order' => (int) $p->menu_order,
        'url'   => get_permalink($p),
    );
    return call_user_func($cfg['map'], $item, $p);
}

function kmpr_tool_related($key, $item, $n = 6)
{
    $same = $other = array();
    foreach (kmpr_tool_items($key) as $it) {
        if ($it['id'] === $item['id']) {
            continue;
        }
        if ($it['cat'] === $item['cat']) {
            $same[] = $it;
        } else {
            $other[] = $it;
        }
    }
    return array_slice(array_merge($same, $other), 0, $n);
}

/** Archive URL, or an item URL by slug (kept for the templates). */
function kmpr_vpage_url($key, $item_slug = '')
{
    $cfg = kmpr_tool_cfg($key);
    if (!$cfg) {
        return home_url('/');
    }
    if ($item_slug !== '') {
        foreach (kmpr_tool_items($key) as $it) {
            if ($it['slug'] === $item_slug) {
                return $it['url'];
            }
        }
    }
    return (string) (get_post_type_archive_link($cfg['type']) ?: home_url('/' . $cfg['slug'] . '/'));
}

/** Current single tool page → array(key, cfg, item), else null. */
function kmpr_vpage_live()
{
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        if (is_singular($cfg['type']) && kmpr_tool_on($key)) {
            return array('key' => $key, 'cfg' => $cfg, 'item' => kmpr_tool_item_from_post($key, get_queried_object()));
        }
    }
    return null;
}

/** Current archive / category page → array(key, cfg, term|null), else null. */
function kmpr_tool_archive()
{
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        if (is_post_type_archive($cfg['type'])) {
            return array('key' => $key, 'cfg' => $cfg, 'term' => null);
        }
        if (is_tax($cfg['tax'])) {
            return array('key' => $key, 'cfg' => $cfg, 'term' => get_queried_object());
        }
    }
    return null;
}

/** Trim a meta description to ≤ $max characters on a word boundary. */
function kmpr_vpage_trim($text, $max = 155)
{
    $text = trim(preg_replace('/\s+/u', ' ', (string) $text));
    if (mb_strlen($text) <= $max) {
        return $text;
    }
    $cut = mb_substr($text, 0, $max - 1);
    $sp  = mb_strrpos($cut, ' ');
    return preg_replace('/[\s،,.؛:]+$/u', '', $sp > 80 ? mb_substr($cut, 0, $sp) : $cut) . '…'; // rtrim() works on bytes and breaks Persian letters
}

/** Visible breadcrumb (semantic <nav><ol>). $item / $term optional. */
function kmpr_vpage_breadcrumb($key, $item = null, $term = null)
{
    $cfg = kmpr_tool_cfg($key);
    $sep = '<li aria-hidden="true" class="text-slate-600">/</li>';
    echo '<nav aria-label="مسیر صفحه" class="text-xs font-bold text-slate-400"><ol class="flex flex-wrap items-center gap-2">';
    echo '<li><a href="' . esc_url(home_url('/')) . '" class="hover:text-amber-300">خانه</a></li>' . $sep;
    if ($key !== 'webtools' && function_exists('kmpr_webtools_on') && kmpr_webtools_on()) {
        echo '<li><a href="' . esc_url(kmpr_webtools_url()) . '" class="hover:text-amber-300">ابزارها</a></li>' . $sep;
    }
    if ($item || $term) {
        echo '<li><a href="' . esc_url(kmpr_vpage_url($key)) . '" class="hover:text-amber-300">' . esc_html($cfg['label']) . '</a></li>' . $sep;
        echo '<li aria-current="page" class="text-slate-300">' . esc_html($item ? ($item['short'] ?? $item['title']) : $term->name) . '</li>';
    } else {
        echo '<li aria-current="page" class="text-slate-300">' . esc_html($cfg['label']) . '</li>';
    }
    echo '</ol></nav>';
}

/* =========================================================================
 * Registration
 * ====================================================================== */
add_action('init', function () {
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        // taxonomy first so /{slug}/category/{term}/ wins over the post rules
        register_taxonomy($cfg['tax'], $cfg['type'], array(
            'labels'            => array('name' => 'دسته‌های ' . $cfg['label'], 'singular_name' => 'دسته', 'menu_name' => 'دسته‌ها', 'add_new_item' => 'افزودن دسته'),
            'public'            => true,
            'hierarchical'      => true,
            'show_admin_column' => true,
            'show_in_rest'      => true,
            'rewrite'           => array('slug' => $cfg['slug'] . '/category', 'with_front' => false),
        ));
        register_post_type($cfg['type'], array(
            'labels'       => array(
                'name' => $cfg['label'], 'singular_name' => $cfg['singular'], 'menu_name' => $cfg['label'],
                'add_new' => 'افزودن', 'add_new_item' => 'افزودن ' . $cfg['singular'], 'edit_item' => 'ویرایش ' . $cfg['singular'],
                'all_items' => 'همه', 'search_items' => 'جستجو', 'not_found' => 'چیزی پیدا نشد',
            ),
            'public'       => true,
            'has_archive'  => $cfg['slug'],
            'rewrite'      => array('slug' => $cfg['slug'], 'with_front' => false),
            'menu_icon'    => $cfg['menu_icon'],
            'menu_position' => 26,
            'supports'     => array('title', 'excerpt', 'page-attributes'),
            'show_in_rest' => true,
            'taxonomies'   => array($cfg['tax']),
        ));
        add_post_type_support($cfg['type'], 'wpseo'); // SEO box (Yoast); harmless without it
    }
    if (get_option('kmpr_tools_rewrite') !== KMPR_TOOLS_RW) {
        flush_rewrite_rules(false);
        update_option('kmpr_tools_rewrite', KMPR_TOOLS_RW, true);
    }
}, 5);

// Starter content: once per seed version (front or admin request), inserting only missing slugs.
add_action('init', function () {
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        if (empty($cfg['seed'])) {
            continue;
        }
        $opt = 'kmpr_tool_seed_' . $key;
        if ((int) get_option($opt, 0) >= (int) $cfg['seed_ver'] || get_transient($opt . '_lock')) {
            continue;
        }
        set_transient($opt . '_lock', 1, 120);
        kmpr_tool_seed($key, call_user_func($cfg['seed']));
        update_option($opt, (int) $cfg['seed_ver'], true);
        delete_transient($opt . '_lock');
    }
}, 99);

/**
 * $data: ['cats' => [slug => [name, desc]], 'items' => [[slug, title, desc, cat, order, meta => [k => v]]]]
 */
function kmpr_tool_seed($key, $data)
{
    $cfg = kmpr_tool_cfg($key);
    $i   = 0;
    foreach ($data['cats'] as $slug => $c) {
        $i++;
        $t = get_term_by('slug', $slug, $cfg['tax']);
        if (!$t) {
            $r = wp_insert_term($c[0], $cfg['tax'], array('slug' => $slug, 'description' => $c[1]));
            if (!is_wp_error($r)) {
                update_term_meta($r['term_id'], 'kmpr_order', $i * 10);
            }
        }
    }
    foreach ($data['items'] as $it) {
        if (get_page_by_path($it['slug'], OBJECT, $cfg['type'])) {
            continue;
        }
        $id = wp_insert_post(array(
            'post_type'    => $cfg['type'],
            'post_status'  => 'publish',
            'post_title'   => $it['title'],
            'post_name'    => $it['slug'],
            'post_excerpt' => $it['desc'],
            'menu_order'   => (int) $it['order'],
            'post_author'  => 1,
        ), true);
        if (is_wp_error($id)) {
            continue;
        }
        foreach ($it['meta'] as $k => $v) {
            update_post_meta($id, $k, wp_slash($v));
        }
        if ($it['cat'] !== '') {
            wp_set_object_terms($id, $it['cat'], $cfg['tax']);
        }
    }
}

/* ---------- ACF: the content field (code / prompt text) ---------- */
add_action('acf/init', function () {
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        acf_add_local_field_group(array(
            'key'      => 'group_kmpr_tool_' . $key,
            'title'    => $cfg['field_label'],
            'fields'   => array(array(
                'key' => 'field_kmpr_tool_' . $key, 'name' => $cfg['field'], 'label' => $cfg['field_label'], 'type' => 'textarea',
                'rows' => 18, 'new_lines' => '', 'instructions' => $cfg['field_help'],
            )),
            'location' => array(array(array('param' => 'post_type', 'operator' => '==', 'value' => $cfg['type']))),
            'position' => 'acf_after_title',
            'menu_order' => 0,
        ));
    }
});

/* ---------- switch off → 404 + out of the sitemap ---------- */
add_action('template_redirect', function () {
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        if (!kmpr_tool_on($key) && (is_singular($cfg['type']) || is_post_type_archive($cfg['type']) || is_tax($cfg['tax']))) {
            global $wp_query;
            $wp_query->set_404();
            status_header(404);
            nocache_headers();
            return;
        }
    }
});
add_filter('wpseo_sitemap_exclude_post_type', function ($exclude, $type) {
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        if ($cfg['type'] === $type && !kmpr_tool_on($key)) {
            return true;
        }
    }
    return $exclude;
}, 10, 2);
add_filter('wpseo_sitemap_exclude_taxonomy', function ($exclude, $tax) {
    foreach ($GLOBALS['kmpr_tools'] as $key => $cfg) {
        if ($cfg['tax'] === $tax && !kmpr_tool_on($key)) {
            return true;
        }
    }
    return $exclude;
}, 10, 2);

// The archive lists everything on one page (no pagination: ≤ 500 items).
add_action('pre_get_posts', function ($q) {
    if (is_admin() || !$q->is_main_query()) {
        return;
    }
    foreach ($GLOBALS['kmpr_tools'] as $cfg) {
        if ($q->is_post_type_archive($cfg['type']) || $q->is_tax($cfg['tax'])) {
            $q->set('posts_per_page', 500);
            $q->set('no_found_rows', true);
        }
    }
});

/* =========================================================================
 * SEO fallbacks — a title/description typed in the SEO box always wins.
 * ====================================================================== */
function kmpr_tool_seo_now()
{
    if ($live = kmpr_vpage_live()) {
        $id = $live['item']['id'];
        $s  = call_user_func($live['cfg']['item_seo'], $live['item']);
        return array('title' => kmpr_seo_meta($id, 'title') !== '' ? null : $s[0], 'desc' => kmpr_seo_meta($id, 'desc') !== '' ? null : $s[1]);
    }
    if ($arc = kmpr_tool_archive()) {
        $s = $arc['term'] ? call_user_func($arc['cfg']['term_seo'], $arc['term']) : call_user_func($arc['cfg']['list_seo']);
        $typed = fn($k) => ($arc['term'] ? kmpr_seo_term_meta($arc['term'], $k) : kmpr_seo_archive_typed($arc['cfg']['type'], $k)) !== '';
        return array('title' => $typed('title') ? null : $s[0], 'desc' => $typed('desc') ? null : $s[1]);
    }
    return null;
}

foreach (array('wpseo_title', 'wpseo_opengraph_title', 'wpseo_twitter_title') as $kmpr_f) {
    add_filter($kmpr_f, function ($t) {
        $s = kmpr_tool_seo_now();
        return ($s && $s['title']) ? kmpr_seo_with_brand($s['title']) : $t;
    }, 20);
}
add_filter('pre_get_document_title', function ($t) {
    if (kmpr_seo_active()) {
        return $t;
    }
    $s = kmpr_tool_seo_now();
    return ($s && $s['title']) ? kmpr_seo_with_brand($s['title']) : $t;
}, 20);
foreach (array('wpseo_metadesc', 'wpseo_opengraph_desc', 'wpseo_twitter_description') as $kmpr_f) {
    add_filter($kmpr_f, function ($d) {
        $s = kmpr_tool_seo_now();
        return ($s && $s['desc']) ? $s['desc'] : $d;
    }, 20);
}
unset($kmpr_f);

add_action('wp_head', function () {
    $s = kmpr_tool_seo_now();
    if ($s && !kmpr_seo_active() && $s['desc']) {
        echo '<meta name="description" content="' . esc_attr($s['desc']) . '">' . "\n";
    }
    $live = kmpr_vpage_live();
    if (!$live) {
        return; // the page graph already describes archives (CollectionPage + breadcrumbs)
    }
    $node = call_user_func($live['cfg']['item_ld'], $live['item'], $live['item']['url']) + array('inLanguage' => 'fa-IR', 'isAccessibleForFree' => true);
    echo '<script type="application/ld+json">' . wp_json_encode(array('@context' => 'https://schema.org') + $node, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
}, 5);

/** Category page URL by slug ('' or unknown → the archive). */
function kmpr_tool_term_link($key, $slug)
{
    $cfg  = kmpr_tool_cfg($key);
    $link = $slug !== '' ? get_term_link($slug, $cfg['tax']) : '';
    return ($link && !is_wp_error($link)) ? $link : kmpr_vpage_url($key);
}
