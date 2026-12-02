<?php
/**
 * «کامپوننت‌های Tailwind» — post type `ui_component` (archive /tailwind-components/, single /tailwind-components/{slug}/,
 * categories /tailwind-components/category/{term}/). Managed in wp-admin: title, excerpt (= short description),
 * «کد HTML» field (uk_code), category, order (page attributes). Yoast box per component.
 *
 * Starter content: ui-kit/*.html in the theme (first line: <!-- {"title","cat","desc","order"} --> then the snippet),
 * imported once by kmpr_tool_seed() — only missing slugs. Bump 'seed_ver' after adding new files to import them.
 * Previews render in iframes with public/css/ui-kit.css, built from tailwind/ui-kit.css which scans ui-kit/*.html;
 * a component added only in wp-admin can use any class that already appears in those files (or add a file).
 * Switch: «تنظیمات سایت → کامپوننت‌ها و پرامپت‌ها» (`uikit_on`).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_UIKIT_SLUG = 'tailwind-components';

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
            'meta'  => array('uk_code' => trim(substr($raw, strlen($m[0])))),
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
        'title' => 'کامپوننت‌های آماده Tailwind CSS فارسی و راست‌چین',
        'desc'  => 'کامپوننت‌های رایگان و آماده Tailwind CSS برای سایت فارسی: هدر، هیرو، اسلایدر بدون جاوااسکریپت، کارت و فوتر راست‌چین؛ پیش‌نمایش زنده و کپی با یک کلیک.',
    );
}

/** Item SEO fallback: «{title} با Tailwind CSS» + the component's own description. */
function kmpr_uikit_item_seo($c)
{
    $cat = kmpr_uikit_cats()[$c['cat']][0] ?? 'کامپوننت';
    return array(
        $c['title'] . ' با Tailwind CSS',
        kmpr_vpage_trim($c['desc'] . ' کد آماده ' . $cat . ' Tailwind CSS فارسی و راست‌چین با پیش‌نمایش موبایل و دسکتاپ؛ رایگان، کپی با یک کلیک.'),
    );
}

/** Full iframe document for a component preview (its CSS = public/css/ui-kit.css only). */
function kmpr_uikit_doc($html)
{
    $f   = get_template_directory() . '/public/css/ui-kit.css';
    $css = get_template_directory_uri() . '/public/css/ui-kit.css?ver=' . (file_exists($f) ? filemtime($f) : KMPR_VERSION);
    return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="' . esc_url($css) . '"><style>body{margin:0}</style></head><body class="font-sans antialiased">' . $html . '</body></html>';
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
        $item['html'] = trim((string) get_post_meta($p->ID, 'uk_code', true));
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
            'programmingLanguage' => array('HTML', 'Tailwind CSS'),
            'codeSampleType'      => 'full',
            'text'                => $c['html'],
            'author'              => array('@type' => 'Person', 'name' => get_bloginfo('name'), 'url' => home_url('/')),
        );
    },
    'seed'        => function () {
        return array('cats' => kmpr_uikit_seed_cats(), 'items' => kmpr_uikit_seed_items());
    },
    'seed_ver'    => 1,
));
