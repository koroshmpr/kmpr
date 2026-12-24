<?php
/**
 * «ابزارها» — free online tools hub. Post type `web_tool` (hub /tools/, single /tools/{slug}/,
 * categories /tools/category/{term}/), registered through inc/tool-pages.php like the components and prompts.
 *
 * - One post = one tool page. Title, excerpt (one-line summary), guide text (`wt_body`, HTML), FAQ (`wt_faq`),
 *   icon and the interactive widget (`wt_widget`) are edited in wp-admin; the widget code lives in the theme:
 *   template-parts/webtools/widgets/{widget}.php + public/js/webtools/{widget}.js (built from javascript/webtools/).
 * - The hub also links the two «collections» (Tailwind components, AI prompts), and their breadcrumbs gain a
 *   «ابزارها» step, so all tool pages form one linked section.
 * - Starter content: inc/data/web-tools.json (missing slugs only; bump 'seed_ver' after adding a tool).
 * - Switch: «تنظیمات سایت › کامپوننت‌ها، پرامپت‌ها و ابزارها» (`webtools_on`). Off → 404, out of sitemap and menus.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_WEBTOOLS_SLUG = 'tools';

function kmpr_webtools_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('webtools_on', true) : true;
}

function kmpr_webtools_url()
{
    return kmpr_vpage_url('webtools');
}

/** Widgets the theme ships: key => label (shown in the wp-admin select). */
function kmpr_webtools_widgets()
{
    return array(
        ''               => '— بدون ابزار تعاملی —',
        'date-converter' => 'تبدیل تاریخ (شمسی، میلادی، قمری)',
        'age-calculator' => 'محاسبه سن',
        'persian-text'   => 'درست کردن متن فارسی',
        'number-words'   => 'عدد به حروف',
        'loan-calculator' => 'قسط و سود وام',
        'percent-calculator' => 'درصد و تخفیف',
        'id-check' => 'کد ملی و شماره کارت',
        'invoice-maker' => 'فاکتورساز',
        'qr-maker' => 'کد QR',
        'image-resizer' => 'کم کردن حجم عکس',
        'length-converter' => 'تبدیل قد و اندازه',
        'size-guide' => 'راهنمای سایز کفش، لباس و انگشتر',
    );
}

/** Small line icons (24×24 stroke paths) for cards; key stored in `wt_icon`. */
function kmpr_webtools_icon($key, $size = 22)
{
    $paths = array(
        // Each icon says what the tool does: two calendars swapping, a birthday cake, a pen fixing lines, Persian ۱۲۳ above a line.
        'calendar' => '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><path d="M8 13.5h8l-2-2M16 17.5H8l2 2"/>',
        'person'   => '<path d="M4 21h16M5 21v-6.5A1.5 1.5 0 0 1 6.5 13h11a1.5 1.5 0 0 1 1.5 1.5V21"/><path d="M5 17c1.2.9 2.3.9 3.5 0s2.3-.9 3.5 0 2.3.9 3.5 0 2.3-.9 3.5 0"/><path d="M12 13V9.5"/><path d="M12 4.2c1 .9 1 2.3 0 3-1-.7-1-2.1 0-3Z"/>',
        'hash'     => '<text x="12" y="14.6" text-anchor="middle" font-size="10.5" font-weight="900" fill="currentColor" stroke="none">۱۲۳</text><path d="M4.5 19h15"/>',
        'clock'    => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'text'     => '<path d="M4 6h11M4 11h8M4 16h5"/><path d="m13 20 .9-3.4 6-6a1.7 1.7 0 0 1 2.4 2.4l-6 6Z"/>',
        'loan'     => '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 9h18M7 13h3M7 16.5h3M14 13h3M14 16.5h3"/>',
        'percent'  => '<path d="M18 6 6 18"/><circle cx="7.5" cy="7.5" r="2.8"/><circle cx="16.5" cy="16.5" r="2.8"/>',
        'card'     => '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/><path d="m14.5 15 1.4 1.4 2.6-2.8"/>',
        'invoice'  => '<path d="M6 3h12v18l-2.4-1.6L13.2 21 12 20l-1.2 1-2.4-1.6L6 21Z"/><path d="M9 8h6M9 11.5h6M9 15h3"/>',
        'qr'       => '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1"/><path d="M14 14h2.5v2.5M20.5 14v3M14 20.5h2.5M20.5 20.5h-.01"/>',
        'image'    => '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 3.5 3 3-2.5 4.5 4"/>',
        'ruler'    => '<rect x="8" y="2.5" width="8" height="19" rx="1.8"/><path d="M8 6.5h3.5M8 10h2.5M8 13.5h3.5M8 17h2.5"/>',
        'shirt'    => '<path d="M8.5 3.5 3 6.5l2 5 2.5-1V20.5h9V10.5l2.5 1 2-5-5.5-3a3.5 3.5 0 0 1-7 0Z"/>',
        'code'     => '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
        'grid'     => '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/>',
        'chat'     => '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 11h7M8.5 14h4"/>',
    );
    $d = $paths[$key] ?? $paths['grid'];
    return '<svg width="' . (int) $size . '" height="' . (int) $size . '" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
}

/** The one icon tile used for tools everywhere (hub, home strip, sidebar): amber tile, ink glyph. */
function kmpr_webtools_tile($key, $size = 'md')
{
    $box = array('sm' => array('size-10 rounded-xl', 20), 'md' => array('size-14 rounded-2xl', 28), 'lg' => array('size-16 rounded-2xl', 32))[$size] ?? array('size-14 rounded-2xl', 28);
    return '<span class="wt-tile inline-grid shrink-0 place-items-center ' . $box[0] . ' bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950 shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_10px_24px_-12px_rgb(245_158_11/0.7)]" aria-hidden="true">'
        . kmpr_webtools_icon($key, $box[1]) . '</span>';
}

/** A one-line "what you get" example per widget, shown on tool cards ([input, output]). */
function kmpr_webtools_sample($widget)
{
    $map = array(
        'date-converter' => array('۱۲ مرداد ۱۴۰۳', '۲ اوت ۲۰۲۴'),
        'age-calculator' => array('۱۴ فروردین ۱۳۷۰', '۳۵ سال و ۸ ماه'),
        'persian-text'   => array('يك كتاب', 'یک کتاب'),
        'number-words'   => array('۲۵٬۰۰۰', 'بیست و پنج هزار'),
        'loan-calculator' => array('۱۰۰ میلیون، ۲۳٪، ۲۴ ماه', 'ماهی ۵٬۲۳۷٬۳۳۱ تومان'),
        'percent-calculator' => array('۴۵۰٬۰۰۰ با ۲۰٪ تخفیف', '۳۶۰٬۰۰۰'),
        'id-check' => array('کارت با شروع ۶۰۳۷۹۹', 'بانک ملی ایران'),
        'invoice-maker' => array('۲ لیوان، هر کدام ۲۵۰٬۰۰۰', 'فاکتور ۵۰۰٬۰۰۰ تومانی'),
        'qr-maker' => array('kmpr.ir', 'کد QR لینک سایت'),
        'image-resizer' => array('عکس ۴ مگابایتی', 'زیر ۲۰۰ کیلوبایت'),
        'length-converter' => array('قد ۱۷۵ سانت', '۵ فوت و ۹ اینچ'),
        'size-guide' => array('پای ۲۶٫۵ سانتی', 'کفش سایز ۴۲'),
    );
    return $map[$widget] ?? null;
}

function kmpr_webtools_seo()
{
    return array(
        'title' => 'ابزارهای آنلاین رایگان',
        'desc'  => 'ابزارهای آنلاین رایگان و فارسی، بدون تبلیغ و ثبت‌نام: تبدیل تاریخ شمسی و میلادی، محاسبه سن، قسط وام، درصد و تخفیف، فاکتورساز، کد QR، تبدیل قد و راهنمای سایز.',
    );
}

function kmpr_webtools_item_seo($t)
{
    $title = trim((string) get_post_meta($t['id'], 'wt_seo_title', true));
    return array($title !== '' ? $title : $t['title'], kmpr_vpage_trim($t['desc']));
}

/**
 * The one offer under a tool: the owner's own service that solves the next problem of the same visitor.
 * Defaults below; lines of the option `wt_cta` (widget | title | text | button | url) override them, «widget | -» hides one.
 * Switch: `wt_cta_on`. Returns [title, text, button, url] or null.
 */
function kmpr_webtools_cta($widget)
{
    if (function_exists('kmpr_option_on') && !kmpr_option_on('wt_cta_on', true)) {
        return null;
    }
    $cta = array(
        'invoice-maker'      => array('فاکتور خودکار بعد از هر فروش؟', 'فروشگاه اینترنتی‌ات را طوری می‌سازم که فاکتور، پرداخت و پیامک خودش انجام شود.', 'ساخت فروشگاه', '/services/online-store/'),
        'percent-calculator' => array('تخفیف‌ها را دستی حساب نکن', 'در فروشگاه اینترنتی، تخفیف و مالیات خودکار روی قیمت می‌نشیند.', 'ساخت فروشگاه', '/services/online-store/'),
        'qr-maker'           => array('QR به کدام صفحه می‌رسد؟', 'یک صفحه فرود سریع و ساده برای منو، کارت ویزیت یا کمپینت می‌سازم.', 'ساخت صفحه فرود', '/services/landing-page/'),
        'image-resizer'      => array('عکس‌های سنگین سایتت را کند کرده؟', 'همه تصویرها و صفحه‌ها را یک‌جا سبک می‌کنم تا سایت زیر چند ثانیه باز شود.', 'افزایش سرعت سایت', '/services/speed-optimization/'),
        'loan-calculator'    => array('همین ماشین‌حساب را روی سایت خودت می‌خواهی؟', 'ابزار محاسبه اختصاصی برای فروش قسطی یا مشاوره، با رنگ و قانون‌های خودت.', 'سفارش ابزار اختصاصی', '/services/web-app-development/'),
        'size-guide'         => array('مشتری‌هایت سایز را اشتباه می‌گیرند؟', 'راهنمای سایز را کنار هر محصول فروشگاهت می‌گذارم تا مرجوعی کمتر شود.', 'ساخت فروشگاه', '/services/online-store/'),
        'id-check'           => array('بررسی خودکار اطلاعات مشتری می‌خواهی؟', 'فرم‌های سایتت را به بررسی کد ملی، پیامک و درگاه وصل می‌کنم.', 'اتصال سرویس‌ها', '/services/api-integration/'),
    );
    foreach (explode("\n", (string) (function_exists('get_field') ? get_field('wt_cta', 'option') : '')) as $line) {
        $p = array_map('trim', explode('|', $line));
        if (count($p) >= 5) {
            $cta[$p[0]] = array_slice($p, 1, 4);
        } elseif (count($p) === 2 && $p[1] === '-') {
            unset($cta[$p[0]]);
        }
    }
    if (empty($cta[$widget])) {
        return null;
    }
    $c = $cta[$widget];
    if (strpos($c[3], '/') === 0) {
        $c[3] = home_url($c[3]);
    }
    return $c;
}

/** FAQ text → [[q, a], …]. Format: question line, answer line(s), blank line between pairs. */
function kmpr_webtools_faq($raw)
{
    $out = array();
    foreach (preg_split('/\R\s*\R/u', trim((string) $raw)) as $block) {
        $lines = preg_split('/\R/u', trim($block), 2);
        if (count($lines) === 2 && trim($lines[0]) !== '' && trim($lines[1]) !== '') {
            $out[] = array(trim($lines[0]), trim($lines[1]));
        }
    }
    return $out;
}

kmpr_tool_register(array(
    'key'         => 'webtools',
    'type'        => 'web_tool',
    'tax'         => 'web_tool_cat',
    'slug'        => KMPR_WEBTOOLS_SLUG,
    'label'       => 'ابزارها',
    'singular'    => 'ابزار',
    'menu_icon'   => 'dashicons-admin-tools',
    'on'          => 'kmpr_webtools_on',
    'field'       => 'wt_body',
    'field_label' => 'متن راهنما و توضیحات (زیر ابزار)',
    'field_help'  => 'HTML ساده: <h2>، <h3>، <p>، <ul>، <table>. این متن زیر ابزار نمایش داده می‌شود و برای سئو مهم است. «چکیده» = توضیح یک‌خطی زیر تیتر و در کارت‌ها.',
    'map'         => function ($item, $p) {
        $item['body']   = (string) get_post_meta($p->ID, 'wt_body', true);
        $item['widget'] = (string) get_post_meta($p->ID, 'wt_widget', true);
        $item['icon']   = (string) get_post_meta($p->ID, 'wt_icon', true) ?: 'grid';
        $item['faq']    = kmpr_webtools_faq(get_post_meta($p->ID, 'wt_faq', true));
        $item['short']  = (string) get_post_meta($p->ID, 'wt_short', true) ?: $item['title'];
        return $item;
    },
    'list_seo'    => function () {
        $s = kmpr_webtools_seo();
        return array($s['title'], $s['desc']);
    },
    'item_seo'    => 'kmpr_webtools_item_seo',
    'term_seo'    => function ($t) {
        return array('ابزارهای آنلاین ' . $t->name, kmpr_vpage_trim(($t->description ? $t->description . ' ' : '') . 'ابزارهای آنلاین رایگان ' . $t->name . '، فارسی و بدون تبلیغ.'));
    },
    'item_ld'     => function ($t, $url) {
        $seo = kmpr_webtools_item_seo($t);
        return array(
            '@type'               => 'WebApplication',
            'name'                => $t['title'],
            'headline'            => $seo[0],
            'description'         => $seo[1],
            'url'                 => $url,
            'applicationCategory' => 'UtilitiesApplication',
            'operatingSystem'     => 'Any',
            'browserRequirements' => 'Requires JavaScript',
            'offers'              => array('@type' => 'Offer', 'price' => '0', 'priceCurrency' => 'IRR'),
            'author'              => array('@type' => 'Person', 'name' => get_bloginfo('name'), 'url' => home_url('/')),
        );
    },
    'seed'        => function () {
        $d = json_decode((string) @file_get_contents(get_template_directory() . '/inc/data/web-tools.json'), true);
        if (!is_array($d) || empty($d['items'])) {
            return array('cats' => array(), 'items' => array());
        }
        $items = array();
        foreach ($d['items'] as $i => $t) {
            $items[] = array(
                'slug' => $t['slug'], 'title' => $t['title'], 'desc' => $t['desc'], 'cat' => $t['cat'], 'order' => ($i + 1) * 10,
                'meta' => array('wt_body' => $t['body'], 'wt_faq' => $t['faq'], 'wt_widget' => $t['widget'], 'wt_icon' => $t['icon'], 'wt_short' => $t['short'], 'wt_seo_title' => $t['seo_title']),
            );
        }
        return array('cats' => $d['cats'], 'items' => $items);
    },
    'seed_ver'    => 5,
));

/* ---------- content refresh: when web-tools.json "rev" goes up, existing tool pages get the new text ----------
   Only fields the owner has not edited since the last refresh are replaced (a hash of what was last written is kept
   in wt_seed_hash), so hand edits in the dashboard always win. */
add_action('init', function () {
    $file = get_template_directory() . '/inc/data/web-tools.json';
    $d    = json_decode((string) @file_get_contents($file), true);
    $rev  = (int) ($d['rev'] ?? 0);
    if ($rev < 1 || (int) get_option('kmpr_webtools_content_rev', 0) >= $rev || get_transient('kmpr_webtools_rev_lock')) {
        return;
    }
    set_transient('kmpr_webtools_rev_lock', 1, 120);
    foreach ((array) ($d['items'] ?? array()) as $t) {
        $p = get_page_by_path($t['slug'], OBJECT, 'web_tool');
        if (!$p) {
            continue; // the seed creates it with the new text
        }
        $want = array('wt_body' => $t['body'], 'wt_faq' => $t['faq'], 'wt_seo_title' => $t['seo_title'], 'excerpt' => $t['desc']);
        $old  = (array) get_post_meta($p->ID, 'wt_seed_hash', true);
        $hash = array();
        foreach ($want as $k => $v) {
            $cur      = $k === 'excerpt' ? (string) $p->post_excerpt : (string) get_post_meta($p->ID, $k, true);
            $untouched = !isset($old[$k]) || $old[$k] === md5($cur);
            if ($untouched && $cur !== $v) {
                if ($k === 'excerpt') {
                    wp_update_post(array('ID' => $p->ID, 'post_excerpt' => $v));
                } else {
                    update_post_meta($p->ID, $k, wp_slash($v));
                }
                $cur = $v;
            }
            $hash[$k] = md5($cur);
        }
        update_post_meta($p->ID, 'wt_seed_hash', $hash);
    }
    update_option('kmpr_webtools_content_rev', $rev, true);
    delete_transient('kmpr_webtools_rev_lock');
}, 100);

/* ---------- extra fields: widget, icon, short name, SEO title fallback, FAQ ---------- */
add_action('acf/init', function () {
    if (!function_exists('acf_add_local_field_group')) {
        return;
    }
    acf_add_local_field_group(array(
        'key'      => 'group_kmpr_webtool_extra',
        'title'    => 'تنظیمات ابزار',
        'fields'   => array(
            array('key' => 'field_kmpr_wt_widget', 'name' => 'wt_widget', 'label' => 'ابزار تعاملی', 'type' => 'select', 'choices' => kmpr_webtools_widgets(), 'allow_null' => 0, 'instructions' => 'کد هر ابزار داخل قالب است؛ اینجا فقط انتخاب می‌کنی کدام در این صفحه نمایش داده شود.'),
            array('key' => 'field_kmpr_wt_icon', 'name' => 'wt_icon', 'label' => 'آیکن کارت', 'type' => 'select', 'choices' => array('calendar' => 'تقویم', 'person' => 'آدم', 'hash' => 'عدد', 'clock' => 'ساعت', 'text' => 'متن', 'code' => 'کد', 'loan' => 'وام', 'percent' => 'درصد', 'card' => 'کارت', 'invoice' => 'فاکتور', 'qr' => 'QR', 'image' => 'عکس', 'ruler' => 'خط‌کش', 'shirt' => 'لباس', 'grid' => 'عمومی'), 'default_value' => 'grid'),
            array('key' => 'field_kmpr_wt_short', 'name' => 'wt_short', 'label' => 'نام کوتاه', 'type' => 'text', 'instructions' => 'برای منو، کارت‌های کوچک و مسیر صفحه؛ مثل «تبدیل تاریخ».'),
            array('key' => 'field_kmpr_wt_seo_title', 'name' => 'wt_seo_title', 'label' => 'عنوان سئو (اگر باکس Yoast خالی بود)', 'type' => 'text', 'instructions' => 'حداکثر ۶۰ کاراکتر. باکس Yoast همیشه اولویت دارد.'),
            array('key' => 'field_kmpr_wt_faq', 'name' => 'wt_faq', 'label' => 'سؤال‌های متداول', 'type' => 'textarea', 'rows' => 12, 'new_lines' => '', 'instructions' => 'خط اول سؤال، خط بعد جواب؛ بین هر جفت یک خط خالی. در صفحه به‌صورت آکاردئون و اسکیمای FAQ نمایش داده می‌شود.'),
        ),
        'location' => array(array(array('param' => 'post_type', 'operator' => '==', 'value' => 'web_tool'))),
        'position' => 'normal',
        'menu_order' => 1,
    ));
});

/* ---------- FAQPage + ItemList JSON-LD (the WebApplication node comes from tool-pages.php) ---------- */
add_action('wp_head', function () {
    if (!kmpr_webtools_on()) {
        return;
    }
    $live = kmpr_vpage_live();
    if ($live && $live['key'] === 'webtools' && $live['item']['faq']) {
        $qa = array();
        foreach ($live['item']['faq'] as $f) {
            $qa[] = array('@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => array('@type' => 'Answer', 'text' => $f[1]));
        }
        echo '<script type="application/ld+json">' . wp_json_encode(array('@context' => 'https://schema.org', '@type' => 'FAQPage', 'mainEntity' => $qa), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
    }
    $arc = kmpr_tool_archive();
    if ($arc && $arc['key'] === 'webtools' && !$arc['term']) {
        $list = array();
        foreach (kmpr_webtools_all_links() as $i => $l) {
            $list[] = array('@type' => 'ListItem', 'position' => $i + 1, 'url' => $l['url'], 'name' => $l['title']);
        }
        echo '<script type="application/ld+json">' . wp_json_encode(array('@context' => 'https://schema.org', '@type' => 'ItemList', 'name' => 'ابزارهای آنلاین', 'itemListElement' => $list), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) . '</script>' . "\n";
    }
}, 6);

/** Every tool page of the site as links: online tools first, then the two collections. */
function kmpr_webtools_all_links()
{
    $out = array();
    if (kmpr_webtools_on()) {
        foreach (kmpr_tool_items('webtools') as $t) {
            $out[] = array('url' => $t['url'], 'title' => $t['title'], 'short' => $t['short'], 'desc' => $t['desc'], 'icon' => $t['icon'], 'kind' => 'tool');
        }
    }
    foreach (kmpr_webtools_collections() as $c) {
        $out[] = $c + array('kind' => 'collection');
    }
    return $out;
}

/** The two copy-and-use collections, when switched on. */
function kmpr_webtools_collections()
{
    $out = array();
    if (function_exists('kmpr_uikit_on') && kmpr_uikit_on() && kmpr_tool_cfg('uikit')) {
        $out[] = array(
            'key' => 'uikit', 'url' => kmpr_vpage_url('uikit'), 'title' => 'کامپوننت‌های آماده Tailwind', 'short' => 'کامپوننت‌های Tailwind', 'icon' => 'grid',
            'desc' => 'بخش‌های فارسی و راست‌چین سایت با پیش‌نمایش زنده و کپی کد.', 'count' => count(kmpr_tool_items('uikit')), 'unit' => 'کامپوننت',
        );
    }
    if (function_exists('kmpr_prompts_on') && kmpr_prompts_on() && kmpr_tool_cfg('prompts')) {
        $out[] = array(
            'key' => 'prompts', 'url' => kmpr_vpage_url('prompts'), 'title' => 'پرامپت‌های آماده هوش مصنوعی', 'short' => 'پرامپت‌های آماده', 'icon' => 'chat',
            'desc' => 'پرامپت‌های فارسی امتحان‌شده برای ChatGPT، Claude و Gemini.', 'count' => count(kmpr_tool_items('prompts')), 'unit' => 'پرامپت',
        );
    }
    return $out;
}

/* ---------- widget assets: only on a tool page that uses one ---------- */
add_action('wp_enqueue_scripts', function () {
    $live = kmpr_vpage_live();
    if (!$live || $live['key'] !== 'webtools' || $live['item']['widget'] === '') {
        return;
    }
    $w    = sanitize_key($live['item']['widget']);
    $file = get_template_directory() . '/public/js/webtools/' . $w . '.js';
    if (is_file($file)) {
        wp_enqueue_script('kmpr-wt-' . $w, get_template_directory_uri() . '/public/js/webtools/' . $w . '.js', array(), (string) filemtime($file), array('in_footer' => true, 'strategy' => 'defer'));
    }
});

/* ---------- menus: «ابزارها» in the header / mobile / footer menus once (removal is respected) ---------- */
function kmpr_is_tools_url($url)
{
    $path = trim((string) wp_parse_url((string) $url, PHP_URL_PATH), '/');
    return $path === KMPR_WEBTOOLS_SLUG || strpos($path, KMPR_WEBTOOLS_SLUG . '/') === 0;
}

add_filter('wp_get_nav_menu_items', function ($items) {
    if (is_admin() || kmpr_webtools_on() || !is_array($items)) {
        return $items;
    }
    return array_values(array_filter($items, function ($it) {
        return !kmpr_is_tools_url($it->url ?? '');
    }));
}, 21);

add_action('init', function () {
    $ver = 1;
    if ((int) get_option('kmpr_webtools_menu_seed', 0) >= $ver || !kmpr_webtools_on()) {
        return;
    }
    update_option('kmpr_webtools_menu_seed', $ver, true);
    $locations = get_nav_menu_locations();
    $menus     = array_unique(array_filter(array_map('intval', array(
        $locations['headerMenuLocation'] ?? 0,
        $locations['topHeaderMenuLocation'] ?? 0,
        $locations['footerLocationOne'] ?? 0,
    ))));
    foreach ($menus as $menu_id) {
        foreach ((array) wp_get_nav_menu_items($menu_id, array('post_status' => 'publish,draft')) as $it) {
            if (kmpr_is_tools_url($it->url)) {
                continue 2;
            }
        }
        wp_update_nav_menu_item($menu_id, 0, array(
            'menu-item-title'  => 'ابزارها',
            'menu-item-url'    => home_url('/' . KMPR_WEBTOOLS_SLUG . '/'),
            'menu-item-type'   => 'custom',
            'menu-item-status' => 'publish',
        ));
    }
}, 31);

/* ---------- server-side date helpers (no-JS fallback + the month table under the converter) ---------- */

/** Jalali month names. */
function kmpr_wt_jmonths()
{
    return array(1 => 'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند');
}

function kmpr_wt_gmonths()
{
    return array(1 => 'ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر');
}

/**
 * Month map of one Jalali year: [[month, gregorian start Y-m-d, gregorian end Y-m-d, days], …].
 * Walks the Gregorian days with gregorian_to_jalali() (inc/shamsi-date.php), so it needs no second algorithm.
 */
function kmpr_wt_jalali_year_map($jy)
{
    $key = 'kmpr_wt_map_' . (int) $jy;
    $map = get_transient($key);
    if (is_array($map)) {
        return $map;
    }
    $map = array();
    $day = new DateTimeImmutable(($jy + 621) . '-03-15', new DateTimeZone('UTC'));
    $one = new DateInterval('P1D');
    for ($i = 0; $i < 390; $i++, $day = $day->add($one)) {
        list($y, $m, $d) = gregorian_to_jalali((int) $day->format('Y'), (int) $day->format('n'), (int) $day->format('j'));
        if ($y !== (int) $jy) {
            continue;
        }
        if (!isset($map[$m])) {
            $map[$m] = array($m, $day->format('Y-m-d'), $day->format('Y-m-d'), 0);
        }
        $map[$m][2] = $day->format('Y-m-d');
        $map[$m][3]++;
    }
    set_transient($key, $map, MONTH_IN_SECONDS);
    return $map;
}

/** Today in the site timezone as [jy, jm, jd, DateTimeImmutable]. */
function kmpr_wt_today()
{
    $now = new DateTimeImmutable('now', wp_timezone());
    list($jy, $jm, $jd) = gregorian_to_jalali((int) $now->format('Y'), (int) $now->format('n'), (int) $now->format('j'));
    return array($jy, $jm, $jd, $now);
}

/** Hijri (Umm al-Qura) date of a DateTimeImmutable, or '' without the intl extension. */
function kmpr_wt_hijri_label($dt)
{
    if (!class_exists('IntlDateFormatter')) {
        return '';
    }
    $f = new IntlDateFormatter('fa_IR@calendar=islamic-umalqura', IntlDateFormatter::NONE, IntlDateFormatter::NONE, 'UTC', IntlDateFormatter::TRADITIONAL, 'd MMMM y');
    $s = $f->format(new DateTime($dt->format('Y-m-d') . ' 12:00:00', new DateTimeZone('UTC')));
    return $s ? $s . ' هجری قمری' : '';
}

/* ---------- date converter: month table of the current Jalali year (updates itself every Nowruz) ---------- */
add_action('kmpr_webtool_after_body', function ($widget) {
    if ($widget !== 'date-converter') {
        return;
    }
    list($jy) = kmpr_wt_today();
    $map = kmpr_wt_jalali_year_map($jy);
    if (count($map) !== 12) {
        return;
    }
    $gm  = kmpr_wt_gmonths();
    $fmt = function ($ymd) use ($gm) {
        list($y, $m, $d) = array_map('intval', explode('-', $ymd));
        return kmpr_fa_num($d) . ' ' . $gm[$m] . ' ' . kmpr_fa_num($y);
    };
    ?>
    <section class="mt-14 max-w-3xl" aria-labelledby="wt-map-h">
        <h2 id="wt-map-h" class="text-2xl font-black text-slate-100">ماه‌های سال <?= esc_html(kmpr_fa_num($jy)); ?> به میلادی</h2>
        <p class="mt-3 text-sm leading-7 text-slate-400">اولین و آخرین روز هر ماه شمسی در تقویم میلادی. سال <?= esc_html(kmpr_fa_num($jy)); ?> <?= (int) $map[12][3] === 30 ? 'کبیسه است و اسفندش ۳۰ روز دارد' : 'کبیسه نیست و اسفندش ۲۹ روز دارد'; ?>.</p>
        <div class="mt-5 overflow-x-auto rounded-2xl border border-white/10">
            <table class="w-full min-w-[32rem] text-sm">
                <thead class="bg-white/[0.03] text-slate-400"><tr><th class="p-3 text-start font-bold">ماه</th><th class="p-3 text-start font-bold">روز اول</th><th class="p-3 text-start font-bold">روز آخر</th><th class="p-3 text-start font-bold">روزها</th></tr></thead>
                <tbody class="divide-y divide-white/10 text-slate-200">
                    <?php foreach ($map as $row) : ?>
                        <tr><td class="p-3 font-bold"><?= esc_html(kmpr_fa_num($row[0]) . '. ' . kmpr_wt_jmonths()[$row[0]]); ?></td><td class="p-3"><?= esc_html($fmt($row[1])); ?></td><td class="p-3"><?= esc_html($fmt($row[2])); ?></td><td class="p-3"><?= esc_html(kmpr_fa_num($row[3])); ?></td></tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        </div>
    </section>
    <?php
});
