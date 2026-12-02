<?php
/**
 * /tailwind-components/ — free copyable Tailwind CSS components (Persian, RTL).
 *
 * Components = ui-kit/*.html (first line: <!-- {"title","cat","desc","order"} --> then the snippet).
 * Each one is shown as a live preview (iframe srcdoc + public/css/ui-kit.css, built from tailwind/ui-kit.css
 * so these classes never bloat the site CSS) and as code with a copy button. The arcade «coffee» support card
 * sits on the page (inc/arcade-monetize.php). Switch: «تنظیمات سایت → کامپوننت‌های Tailwind» (`uikit_on`).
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

function kmpr_uikit_cats()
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

/**
 * All components grouped by category (cached per file set).
 */
function kmpr_uikit_items()
{
    static $items = null;
    if ($items !== null) {
        return $items;
    }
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
            'order' => (float) ($meta['order'] ?? 99),
            'html'  => trim(substr($raw, strlen($m[0]))),
        );
    }
    usort($items, function ($a, $b) {
        return $a['order'] <=> $b['order'];
    });
    return $items;
}

function kmpr_uikit_url()
{
    return home_url('/' . KMPR_UIKIT_SLUG . '/');
}

/* ---------- routing ---------- */
add_action('init', function () {
    add_rewrite_rule('^' . KMPR_UIKIT_SLUG . '/?$', 'index.php?kmpr_uikit=1', 'top');
    if (get_option('kmpr_uikit_rewrite') !== '1') {
        flush_rewrite_rules(false);
        update_option('kmpr_uikit_rewrite', '1', true);
    }
});
add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_uikit';
    return $vars;
});

function kmpr_is_uikit_page()
{
    return (bool) get_query_var('kmpr_uikit');
}

// A bare query var would otherwise be treated as the blog home (wrong title/canonical/templates).
add_action('parse_query', function ($q) {
    if ($q->is_main_query() && $q->get('kmpr_uikit')) {
        $q->is_home = false;
    }
});

add_action('template_redirect', function () {
    if (kmpr_is_uikit_page() && !kmpr_uikit_on()) {
        global $wp_query;
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
    }
});

add_filter('template_include', function ($template) {
    if (kmpr_is_uikit_page() && kmpr_uikit_on()) {
        return get_template_directory() . '/template-parts/ui-kit/page.php';
    }
    return $template;
});

/* ---------- SEO (works with or without Yoast) ---------- */
function kmpr_uikit_seo()
{
    return array(
        'title' => 'کامپوننت‌های آماده Tailwind CSS فارسی و راست‌چین',
        'desc'  => 'کامپوننت‌های رایگان و آماده Tailwind CSS برای سایت فارسی: هدر، هیرو، اسلایدر بدون جاوااسکریپت، کارت و فوتر راست‌چین؛ پیش‌نمایش زنده و کپی با یک کلیک.',
    );
}

add_filter('pre_get_document_title', function ($title) {
    return (kmpr_is_uikit_page() && kmpr_uikit_on()) ? kmpr_uikit_seo()['title'] . ' — ' . get_bloginfo('name') : $title;
}, 20);
foreach (array('wpseo_title', 'wpseo_opengraph_title') as $kmpr_f) {
    add_filter($kmpr_f, function ($t) {
        return (kmpr_is_uikit_page() && kmpr_uikit_on()) ? kmpr_uikit_seo()['title'] . ' — ' . get_bloginfo('name') : $t;
    }, 20);
}
foreach (array('wpseo_metadesc', 'wpseo_opengraph_desc') as $kmpr_f) {
    add_filter($kmpr_f, function ($d) {
        return (kmpr_is_uikit_page() && kmpr_uikit_on()) ? kmpr_uikit_seo()['desc'] : $d;
    }, 20);
}
foreach (array('wpseo_canonical', 'wpseo_opengraph_url') as $kmpr_f) {
    add_filter($kmpr_f, function ($u) {
        return (kmpr_is_uikit_page() && kmpr_uikit_on()) ? kmpr_uikit_url() : $u;
    }, 20);
}
unset($kmpr_f);

add_action('wp_head', function () {
    if (!kmpr_is_uikit_page() || !kmpr_uikit_on()) {
        return;
    }
    if (!defined('WPSEO_VERSION')) {
        echo '<meta name="description" content="' . esc_attr(kmpr_uikit_seo()['desc']) . '">' . "\n";
        echo '<link rel="canonical" href="' . esc_url(kmpr_uikit_url()) . '">' . "\n";
    }
    $list = array();
    foreach (kmpr_uikit_items() as $i => $c) {
        $list[] = array('@type' => 'ListItem', 'position' => $i + 1, 'name' => $c['title'], 'url' => kmpr_uikit_url() . '#c-' . $c['slug']);
    }
    $ld = array(
        '@context'    => 'https://schema.org',
        '@type'       => 'CollectionPage',
        'name'        => kmpr_uikit_seo()['title'],
        'description' => kmpr_uikit_seo()['desc'],
        'url'         => kmpr_uikit_url(),
        'inLanguage'  => 'fa-IR',
        'isAccessibleForFree' => true,
        'mainEntity'  => array('@type' => 'ItemList', 'itemListElement' => $list),
    );
    echo '<script type="application/ld+json">' . wp_json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
}, 5);

/* Yoast sitemap: list the page in page-sitemap.xml. */
add_filter('wpseo_sitemap_page_content', function ($content) {
    if (!kmpr_uikit_on()) {
        return $content;
    }
    $files = (array) glob(get_template_directory() . '/ui-kit/*.html');
    $mod   = $files ? max(array_map('filemtime', $files)) : time();
    return $content . '<url><loc>' . esc_url(kmpr_uikit_url()) . '</loc><lastmod>' . gmdate('c', $mod) . '</lastmod></url>' . "\n";
});
