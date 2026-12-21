<?php
/**
 * «پرامپت‌های آماده» — post type `ai_prompt` (archive /ai-prompts/, single /ai-prompts/{slug}/,
 * categories /ai-prompts/category/{term}/). Managed in wp-admin: title, excerpt (= short description),
 * «متن پرامپت» field (pr_text — placeholders written as [توضیح] are highlighted), category, order.
 * Starter content: inc/data/prompts.json, imported once (only missing slugs; bump 'seed_ver' after adding more).
 * List page: search, category filter, copy; sidebar = arcade «coffee» support card. Switch: `prompts_on`.
 *
 * Also: one-time menu seed that adds both tool pages to the footer «دسترسی سریع» menu (footerLocationOne).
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
    return kmpr_vpage_url('prompts');
}

/** Live data in the old shape: ['cats' => [slug => [name, desc]], 'items' => [...]]. */
function kmpr_prompts_data()
{
    return array('cats' => kmpr_tool_cats('prompts'), 'items' => kmpr_tool_items('prompts'));
}

function kmpr_prompts_items()
{
    return kmpr_tool_items('prompts');
}

function kmpr_prompts_item_url($p)
{
    return $p['url'];
}

function kmpr_prompts_related($p, $n = 6)
{
    return kmpr_tool_related('prompts', $p, $n);
}

function kmpr_prompts_seo()
{
    return array(
        'title' => 'پرامپت‌های آماده هوش مصنوعی به فارسی',
        'desc'  => 'پرامپت‌های آماده و رایگان ChatGPT و هوش مصنوعی به فارسی برای برنامه‌نویسی، طراحی سایت، سئو، بازاریابی، یادگیری و تصویرسازی؛ جای خالی را پر کن و کپی کن.',
    );
}

/** Item SEO fallback: «پرامپت {title} | {category}» + the prompt's own summary. */
function kmpr_prompts_item_seo($p)
{
    $cat = kmpr_tool_cats('prompts')[$p['cat']][0] ?? '';
    return array(
        'پرامپت ' . $p['title'] . ($cat ? ' | ' . $cat : ''),
        kmpr_vpage_trim($p['desc'] . ' پرامپت آماده و رایگان' . ($cat ? ' ' . $cat : '') . ' به فارسی برای ChatGPT، Claude و Gemini؛ جاهای خالی را پر کن و با یک کلیک کپی کن.'),
    );
}

/** [placeholder] → highlighted <mark>, everything else escaped. */
function kmpr_prompts_fmt($text)
{
    return preg_replace('/\[([^\]\n]{1,60})\]/u', '<mark class="rounded bg-amber-400/20 px-1 text-amber-200">[$1]</mark>', esc_html($text));
}

kmpr_tool_register(array(
    'key'         => 'prompts',
    'type'        => 'ai_prompt',
    'tax'         => 'ai_prompt_cat',
    'slug'        => KMPR_PROMPTS_SLUG,
    'label'       => 'پرامپت‌های آماده',
    'singular'    => 'پرامپت',
    'menu_icon'   => 'dashicons-format-chat',
    'on'          => 'kmpr_prompts_on',
    'field'       => 'pr_text',
    'field_label' => 'متن پرامپت',
    'field_help'  => 'جاهایی که کاربر باید پر کند را داخل کروشه بنویس، مثل [کلمه کلیدی]؛ در صفحه رنگی می‌شوند. «چکیده» = توضیح یک‌خطی زیر تیتر.',
    'map'         => function ($item, $p) {
        $item['text'] = trim((string) get_post_meta($p->ID, 'pr_text', true));
        return $item;
    },
    'list_seo'    => function () {
        $s = kmpr_prompts_seo();
        return array($s['title'], $s['desc']);
    },
    'item_seo'    => 'kmpr_prompts_item_seo',
    'term_seo'    => function ($t) {
        return array('پرامپت‌های آماده ' . $t->name, kmpr_vpage_trim(($t->description ? $t->description . ' ' : '') . 'پرامپت‌های آماده و رایگان ' . $t->name . ' به فارسی برای ChatGPT، Claude و Gemini؛ جاهای خالی را پر کن و با یک کلیک کپی کن.'));
    },
    'item_ld'     => function ($p, $url) {
        $seo = kmpr_prompts_item_seo($p);
        return array(
            '@type'       => 'CreativeWork',
            'name'        => $seo[0],
            'description' => $seo[1],
            'url'         => $url,
            'text'        => $p['text'],
            'genre'       => 'AI prompt',
            'author'      => array('@type' => 'Person', 'name' => get_bloginfo('name'), 'url' => home_url('/')),
        );
    },
    'seed'        => function () {
        $d = json_decode((string) @file_get_contents(get_template_directory() . '/inc/data/prompts.json'), true);
        if (!is_array($d) || empty($d['items'])) {
            return array('cats' => array(), 'items' => array());
        }
        $items = array();
        foreach ($d['items'] as $i => $p) {
            $items[] = array('slug' => $p['slug'], 'title' => $p['title'], 'desc' => $p['desc'], 'cat' => $p['cat'], 'order' => ($i + 1) * 10, 'meta' => array('pr_text' => $p['text']));
        }
        return array('cats' => $d['cats'], 'items' => $items);
    },
    'seed_ver'    => 1,
));

/* ---------- footer menu: add the two tool pages once ---------- */
function kmpr_tools_links()
{
    $out = array();
    if (function_exists('kmpr_webtools_on') && kmpr_webtools_on()) {
        $out[] = array('url' => kmpr_webtools_url(), 'title' => 'ابزارهای آنلاین');
    }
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
