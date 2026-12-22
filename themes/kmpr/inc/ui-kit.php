<?php
/**
 * «کامپوننت‌های Tailwind» — post type `ui_component` (archive /tailwind-components/, single /tailwind-components/{slug}/,
 * categories /tailwind-components/category/{term}/). Managed in wp-admin: title, excerpt (= short description),
 * «کد HTML» field (uk_code), category, order (page attributes). Yoast box per component.
 *
 * Design: shadcn/ui token names (ui-kit/theme.css), neutral, light + dark; visitors copy HTML or React (to-react.js converts
 * in the browser). ui-kit/*.html are GENERATED: edit tools/ui-kit/src/*.js, run `node tools/ui-kit/build.js` and
 * `node tools/ui-kit/check-react.js`. «%UI%» in the code = the sample pictures folder ui-kit/img.
 *
 * Starter content: ui-kit/*.html in the theme (first line: <!-- {"title","cat","desc","order","frame"} --> then the snippet),
 * imported once by kmpr_tool_seed() — only missing slugs. Bump 'seed_ver' after adding new files to import them.
 * Previews render in iframes with public/css/ui-kit.css, built from tailwind/ui-kit.css which scans ui-kit/*.html;
 * a component added only in wp-admin can use any class that already appears in those files (or add a file).
 * Theme code updates: bump KMPR_UIKIT_CODE_REV → components never edited in wp-admin get the new file code
 * (kmpr_uikit_refresh(); edited ones are kept). Bare preview document: {item url}?uk-preview=1 (noindex).
 * Switch: «تنظیمات سایت → کامپوننت‌ها و پرامپت‌ها» (`uikit_on`).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_UIKIT_SLUG = 'tailwind-components';
const KMPR_UIKIT_CODE_REV = 6; // bump after changing ui-kit/*.html → untouched live components follow the files

function kmpr_uikit_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('uikit_on', true) : true;
}

/** Starter categories (seed only; live names/descriptions come from the taxonomy). */
function kmpr_uikit_seed_cats()
{
    return array(
        'header' => array('هدر', 'نوار ناوبری ریسپانسیو با منوی موبایل بدون جاوااسکریپت.'),
        'hero'   => array('هیرو', 'بخش اول صفحه: تیتر، توضیح و دکمه‌های اصلی.'),
        'slider' => array('اسلایدر', 'اسلایدر و کاروسل فقط با CSS؛ بدون کتابخانه و بدون jQuery.'),
        'card'   => array('کارت', 'کارت محصول، قیمت، مقاله، ویژگی‌ها و نظر مشتری.'),
        'form'   => array('فرم', 'ورود، تماس و کد تأیید با ورودی‌های ۱۶ پیکسلی (بدون زوم در آیفون).'),
        'cta'    => array('دعوت به اقدام', 'بنر تخفیف و عضویت در خبرنامه.'),
        'faq'    => array('سؤالات متداول', 'آکاردئون با details؛ بدون جاوااسکریپت و قابل خواندن برای گوگل.'),
        'stats'  => array('آمار و تیم', 'ردیف عددهای کلیدی و معرفی اعضای تیم.'),
        'ui'     => array('دکمه و اجزای کوچک', 'دکمه‌ها، پیام‌های اعلان و برچسب‌ها.'),
        'shop'   => array('فروشگاه', 'صفحه محصول، سبد خرید، پرداخت، فیلتر و وضعیت سفارش.'),
        'app'    => array('پنل و داشبورد', 'اسکلت داشبورد، جدول داده، نمودار، تنظیمات، گفتگو و فاکتور.'),
        'footer' => array('فوتر', 'پایین صفحه با لینک‌ها، خبرنامه و شبکه‌های اجتماعی.'),
    );
}

/** Starter components from ui-kit/*.html. */
function kmpr_uikit_seed_items()
{
    $items = array();
    foreach ((array) glob(get_template_directory() . '/ui-kit/*.html') as $file) {
        $raw = (string) file_get_contents($file);
        if (!preg_match('/^<!--\s*(\{.*?\})\s*-->\s*\n/s', $raw, $m)) {
            continue;
        }
        $meta = json_decode($m[1], true);
        if (!is_array($meta) || empty($meta['title'])) {
            continue;
        }
        $items[] = array(
            'slug'  => basename($file, '.html'),
            'title' => (string) $meta['title'],
            'cat'   => (string) ($meta['cat'] ?? 'card'),
            'desc'  => (string) ($meta['desc'] ?? ''),
            'order' => (int) round(10 * (float) ($meta['order'] ?? 99)),
            'meta'  => array('uk_code' => trim(substr($raw, strlen($m[0]))), 'uk_frame' => (($meta['frame'] ?? '') === 'center') ? 'center' : 'full'),
        );
    }
    return $items;
}

function kmpr_uikit_cats()
{
    return kmpr_tool_cats('uikit');
}

function kmpr_uikit_items()
{
    return kmpr_tool_items('uikit');
}

function kmpr_uikit_url()
{
    return kmpr_vpage_url('uikit');
}

function kmpr_uikit_item_url($c)
{
    return $c['url'];
}

function kmpr_uikit_related($c, $n = 6)
{
    return kmpr_tool_related('uikit', $c, $n);
}

function kmpr_uikit_seo()
{
    return array(
        'title' => 'کامپوننت‌های آماده Tailwind CSS و React، فارسی و راست‌چین',
        'desc'  => 'کامپوننت‌های رایگان Tailwind CSS به سبک shadcn برای سایت فارسی: فرم، هدر، فروشگاه، داشبورد و بیشتر؛ کد HTML و React، حالت تیره و پیش‌نمایش زنده.',
    );
}

/** Item SEO fallback: «{title} با Tailwind CSS» + the component's own description. */
function kmpr_uikit_item_seo($c)
{
    $cat = kmpr_uikit_cats()[$c['cat']][0] ?? 'کامپوننت';
    return array(
        $c['title'] . ' با Tailwind CSS',
        kmpr_vpage_trim($c['desc'] . ' کد آماده ' . $cat . ' Tailwind CSS با نسخه HTML و React، راست‌چین و سازگار با shadcn؛ رایگان.'),
    );
}

/**
 * How a preview is framed: 'full' (sections, headers, footers: edge to edge) or 'center' (small parts such as
 * buttons, badges, a single card: centred on a soft canvas). Post meta `uk_frame` (field «قاب پیش‌نمایش»),
 * seeded from the file header ("frame":"center"); empty → full.
 */
function kmpr_uikit_frame($c)
{
    return (($c['frame'] ?? '') === 'center') ? 'center' : 'full';
}

/** Full iframe document for a component preview (its CSS = public/css/ui-kit.css only). */
function kmpr_uikit_doc($html, $frame = 'full', $thumb = false, $cat = '')
{
    $f   = get_template_directory() . '/public/css/ui-kit.css';
    $css = get_template_directory_uri() . '/public/css/ui-kit.css?ver=' . (file_exists($f) ? filemtime($f) : KMPR_VERSION);
    $canvas = $frame === 'center'
        ? 'body{margin:0}.uk-canvas{box-sizing:border-box;display:flex;min-height:18rem;align-items:center;justify-content:center;padding:2.5rem 1.25rem}.uk-canvas>*{width:100%;min-width:0}'
        : 'body{margin:0}';
    $body = $frame === 'center' ? '<div class="uk-canvas">' . $html . '</div>' : $html;
    if ($thumb) { // gallery thumbnail: everything centred on a soft canvas, never scrolls
        $canvas .= 'html,body{height:100%;overflow:hidden}body{display:flex;flex-direction:column}body>.uk-t{margin-block:auto}.uk-canvas{min-height:0}';
        $body    = '<div class="uk-t">' . $body . '</div>';
        if ($cat === 'header') { // a header alone is a thin bar: pin it to the top of a sketched page
            $canvas .= 'body>.uk-t{margin-block:0}.uk-sk{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:40px}.uk-sk i{display:block;border-radius:14px;background:var(--muted)}';
            $body   .= '<div class="uk-sk" aria-hidden="true"><i style="width:46%;height:34px"></i><i style="width:62%;height:16px"></i><i style="width:20%;height:40px"></i></div>';
        }
    }
    return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><link rel="stylesheet" href="' . esc_url($css) . '"><style>' . $canvas . '</style></head><body class="font-sans antialiased">' . $body . ($thumb ? '<script>(function(){var p=document.querySelector("[popover]"),d=document.querySelectorAll("details");try{if(p)p.showPopover();else if(d.length===1)d[0].open=true}catch(e){}})()</script>' : '') . '</body></html>';
}

/** URL of the bare preview document (iframe src, «open in a new tab»). */
function kmpr_uikit_preview_url($c, $thumb = false)
{
    return add_query_arg('uk-preview', $thumb ? 'thumb' : '1', $c['url']);
}

/** Small line icon per category (sidebar, chips). Unknown slug → a generic block. */
function kmpr_uikit_cat_icon($slug, $size = 18)
{
    $paths = array(
        'header' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>',
        'hero'   => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 10h7M7 14h4"/>',
        'slider' => '<rect x="6" y="5" width="12" height="14" rx="2"/><path d="M3 8v8M21 8v8"/>',
        'card'   => '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 11h16M8 15h5"/>',
        'form'   => '<rect x="3" y="5" width="18" height="5" rx="1.5"/><rect x="3" y="14" width="18" height="5" rx="1.5"/>',
        'cta'    => '<path d="M4 12h12M12 6l6 6-6 6"/>',
        'faq'    => '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.2M12 17h.01"/>',
        'stats'  => '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
        'ui'     => '<rect x="3" y="8" width="18" height="8" rx="4"/><circle cx="16" cy="12" r="2"/>',
        'shop'   => '<path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 11V7a3 3 0 0 1 6 0v4"/>',
        'app'    => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M13 9h4M13 13h4"/>',
        'footer' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18"/>',
    );
    $d = $paths[$slug] ?? '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>';
    return '<svg width="' . (int) $size . '" height="' . (int) $size . '" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
}

/** Components grouped by category (in category order) → [slug => [items]]. */
function kmpr_uikit_by_cat()
{
    $by = array();
    foreach (kmpr_uikit_items() as $c) {
        $by[$c['cat']][] = $c;
    }
    $out = array();
    foreach (kmpr_uikit_cats() as $key => $cat) {
        if (!empty($by[$key])) {
            $out[$key] = $by[$key];
        }
    }
    return $out;
}

kmpr_tool_register(array(
    'key'         => 'uikit',
    'type'        => 'ui_component',
    'tax'         => 'ui_component_cat',
    'slug'        => KMPR_UIKIT_SLUG,
    'label'       => 'کامپوننت‌های Tailwind',
    'singular'    => 'کامپوننت',
    'menu_icon'   => 'dashicons-layout',
    'on'          => 'kmpr_uikit_on',
    'field'       => 'uk_code',
    'field_label' => 'کد HTML کامپوننت',
    'field_help'  => 'فقط HTML با کلاس‌های Tailwind (بدون <html> و <body>). پیش‌نمایش و دکمه کپی از همین کد ساخته می‌شوند. کلاس‌های جدید باید در یکی از فایل‌های پوشه ui-kit قالب هم باشند تا در پیش‌نمایش رنگ بگیرند.',
    'map'         => function ($item, $p) {
        $item['html']  = str_replace('%UI%', get_template_directory_uri() . '/ui-kit/img', trim((string) get_post_meta($p->ID, 'uk_code', true))); // sample pictures
        $item['frame'] = (string) get_post_meta($p->ID, 'uk_frame', true);
        return $item;
    },
    'list_seo'    => function () {
        $s = kmpr_uikit_seo();
        return array($s['title'], $s['desc']);
    },
    'item_seo'    => 'kmpr_uikit_item_seo',
    'term_seo'    => function ($t) {
        return array('کامپوننت ' . $t->name . ' با Tailwind CSS', kmpr_vpage_trim(($t->description ? $t->description . ' ' : '') . 'کامپوننت‌های آماده ' . $t->name . ' Tailwind CSS فارسی و راست‌چین با پیش‌نمایش زنده و کپی رایگان کد؛ مناسب سایت و لندینگ فارسی.'));
    },
    'item_ld'     => function ($c, $url) {
        $seo = kmpr_uikit_item_seo($c);
        return array(
            '@type'               => 'SoftwareSourceCode',
            'name'                => $seo[0],
            'description'         => $seo[1],
            'url'                 => $url,
            'programmingLanguage' => array('HTML', 'TSX', 'Tailwind CSS'),
            'codeSampleType'      => 'full',
            'text'                => $c['html'],
            'author'              => array('@type' => 'Person', 'name' => get_bloginfo('name'), 'url' => home_url('/')),
        );
    },
    'seed'        => function () {
        return array('cats' => kmpr_uikit_seed_cats(), 'items' => kmpr_uikit_seed_items());
    },
    'seed_ver'    => 2,
));

/**
 * Pushes changed theme files (ui-kit/*.html) into components that were never edited in wp-admin:
 * untouched = the stored code still matches the hash written at the last import/refresh, or (old imports without a
 * hash) the post was never saved after its import. Runs once per KMPR_UIKIT_CODE_REV, after the seed (init 99).
 */
function kmpr_uikit_refresh()
{
    $opt = 'kmpr_uikit_code_rev';
    if ((int) get_option($opt, 0) >= KMPR_UIKIT_CODE_REV || get_transient($opt . '_lock') || !kmpr_tool_cfg('uikit')) {
        return;
    }
    set_transient($opt . '_lock', 1, 120);
    foreach (kmpr_uikit_seed_items() as $it) {
        $p = get_page_by_path($it['slug'], OBJECT, 'ui_component');
        if (!$p) {
            continue;
        }
        $cur  = (string) get_post_meta($p->ID, 'uk_code', true);
        $hash = (string) get_post_meta($p->ID, 'uk_seed_hash', true);
        $new  = $it['meta']['uk_code'];
        $same = $hash !== '' ? hash_equals($hash, md5($cur)) : ($p->post_modified_gmt === $p->post_date_gmt);
        if ($same) {
            if ($cur !== $new) {
                update_post_meta($p->ID, 'uk_code', wp_slash($new));
            }
            update_post_meta($p->ID, 'uk_frame', $it['meta']['uk_frame']);
            update_post_meta($p->ID, 'uk_seed_hash', md5($new));
            // title + short description follow the file too, unless they were edited in wp-admin
            $tm   = (string) get_post_meta($p->ID, 'uk_seed_meta', true);
            $same = $tm !== '' ? hash_equals($tm, md5($p->post_title . '|' . $p->post_excerpt)) : ($p->post_modified_gmt === $p->post_date_gmt);
            if ($same && ($p->post_excerpt !== $it['desc'] || $p->post_title !== $it['title'])) {
                wp_update_post(array('ID' => $p->ID, 'post_excerpt' => $it['desc'], 'post_title' => $it['title']));
            }
            if ($same) {
                update_post_meta($p->ID, 'uk_seed_meta', md5($it['title'] . '|' . $it['desc']));
                wp_set_object_terms($p->ID, $it['cat'], 'ui_component_cat');
                if ((int) $p->menu_order !== $it['order']) {
                    wp_update_post(array('ID' => $p->ID, 'menu_order' => $it['order']));
                }
            }
        } elseif (get_post_meta($p->ID, 'uk_frame', true) === '') {
            update_post_meta($p->ID, 'uk_frame', $it['meta']['uk_frame']);
        }
    }
    update_option($opt, KMPR_UIKIT_CODE_REV, true);
    delete_transient($opt . '_lock');
}
add_action('init', 'kmpr_uikit_refresh', 100);

/* ---------- «قاب پیش‌نمایش» field (small parts centred on a canvas) ---------- */
add_action('acf/init', function () {
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }
    acf_add_local_field_group(array(
        'key'        => 'group_kmpr_uikit_frame',
        'title'      => 'قاب پیش‌نمایش',
        'fields'     => array(array(
            'key' => 'field_kmpr_uikit_frame', 'name' => 'uk_frame', 'label' => 'قاب پیش‌نمایش', 'type' => 'select',
            'choices' => array('full' => 'تمام‌عرض (هدر، هیرو، بخش، فوتر)', 'center' => 'وسط صفحه روی زمینه روشن (دکمه، برچسب، یک کارت)'),
            'default_value' => 'full', 'ui' => 0,
        )),
        'location'   => array(array(array('param' => 'post_type', 'operator' => '==', 'value' => 'ui_component'))),
        'position'   => 'side',
        'menu_order' => 5,
    ));
});

/* ---------- bare preview document: /tailwind-components/{slug}/?uk-preview=1 ---------- */
add_action('template_redirect', function () {
    if (!isset($_GET['uk-preview']) || !is_singular('ui_component') || !kmpr_uikit_on()) { // phpcs:ignore WordPress.Security.NonceVerification
        return;
    }
    $c = kmpr_tool_item_from_post('uikit', get_queried_object());
    // The document must stay exactly the component: drop optimiser buffers (Perfmatters swapped images for lazy placeholders
    // whose script is not in this page).
    while (ob_get_level() > 0 && @ob_end_clean()) { // phpcs:ignore
        continue;
    }
    header('Content-Type: text/html; charset=utf-8');
    header('X-Robots-Tag: noindex, follow');
    echo kmpr_uikit_doc($c['html'], kmpr_uikit_frame($c), $_GET['uk-preview'] === 'thumb', $c['cat'] ?? ''); // phpcs:ignore -- trusted component HTML (editors only)
    exit;
}, 1);

/* ---------- archive / category: ItemList of the components shown ---------- */
add_action('wp_head', function () {
    $arc = function_exists('kmpr_tool_archive') ? kmpr_tool_archive() : null;
    if (!$arc || $arc['key'] !== 'uikit' || !kmpr_uikit_on()) {
        return;
    }
    $term = $arc['term'];
    $list = array();
    foreach (kmpr_uikit_items() as $c) {
        if (!$term || $c['cat'] === $term->slug) {
            $list[] = array('@type' => 'ListItem', 'position' => count($list) + 1, 'url' => $c['url'], 'name' => $c['title']);
        }
    }
    if (!$list) {
        return;
    }
    $ld = array('@context' => 'https://schema.org', '@type' => 'ItemList', 'name' => $term ? 'کامپوننت ' . $term->name . ' با Tailwind CSS' : kmpr_uikit_seo()['title'], 'numberOfItems' => count($list), 'itemListElement' => $list);
    echo '<script type="application/ld+json">' . wp_json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
}, 6);
