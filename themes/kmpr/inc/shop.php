<?php
/**
 * Shop (/shop/) — catalogue of ready-made websites and plugins. No payment gateway and no WooCommerce:
 * «buying» = a purchase request (call / messenger / request form / signed-in one-click request) that is
 * stored as a `project_request` (type `shop`) and sent to the owner via Telegram (+ e-mail fallback).
 *
 * - shop_product post type + shop_cat taxonomy (+ seeded terms, one rewrite flush).
 * - Helper API used by the templates / integration (kmpr_shop_*; see the shared contract).
 * - Starter products from inc/data/shop-products.json (missing slugs only, once per seed version / file hash).
 * - REST: POST kmpr/v1/shop-request, GET kmpr/v1/shop/my-requests.
 * - Dashboard switch «فروشگاه → فعال» (shop_on): off → pages 404, REST gone, out of the sitemap.
 *
 * Admin (ACF fields, columns, menu) lives in inc/shop-admin.php, SEO + JSON-LD in inc/shop-schema.php.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_SHOP_RW = '1'; // bump when post type / taxonomy slugs change → one rewrite flush

/* =========================================================================
 * Settings
 * ====================================================================== */

/** Default copy of the «فروشگاه» options page (also used when ACF is inactive). */
function kmpr_shop_defaults()
{
    return array(
        'shop_title'        => 'فروشگاه',
        'shop_intro'        => 'سایت‌ها و پلاگین‌های آماده‌ای که خودم ساخته‌ام؛ دمو را ببینید، امکانات را امتحان کنید و با یک درخواست ساده سفارش دهید. پرداخت آنلاین در کار نیست: اول با هم صحبت می‌کنیم، بعد پیش‌فاکتور دریافت می‌کنید.',
        'shop_hours'        => 'شنبه تا پنجشنبه، ۹ تا ۱۸',
        'shop_steps'        => "ثبت درخواست | محصول و پلن را انتخاب کنید و شماره تماس‌تان را بگذارید؛ کمتر از یک دقیقه طول می‌کشد و هیچ پرداختی در این مرحله نیست.\nتماس و مشاوره | خودم با شما تماس می‌گیرم، نیازتان را می‌پرسم و اگر تغییر یا امکان اضافه‌ای لازم باشد همان‌جا مشخص می‌کنیم.\nپیش‌فاکتور و قرارداد | پیش‌فاکتور با دامنه کار، زمان تحویل و مبلغ نهایی برایتان ارسال می‌شود؛ پرداخت فقط بعد از تأیید شما انجام می‌شود.\nتحویل و آموزش | محصول روی دامنه و هاست خودتان نصب و تنظیم می‌شود و نحوه کار با پنل مدیریت را آموزش می‌دهم.",
        'shop_guarantees'   => "بدون پرداخت آنلاین؛ اول مشاوره، بعد پیش‌فاکتور\nنصب روی دامنه و هاست خود شما\nمالکیت کامل سایت، کد و محتوا با شماست\nپشتیبانی مستقیم با خود من، بدون واسطه",
        'shop_faq'          => array(
            array('q' => 'چرا درگاه پرداخت آنلاین ندارید؟', 'a' => 'هر محصول آماده معمولاً به چند تنظیم اختصاصی نیاز دارد؛ مثل دامنه، هاست، لوگو، محتوا یا یک امکان اضافه. برای اینکه مبلغ دقیق و بدون غافلگیری باشد، اول با شما صحبت می‌کنم و بعد پیش‌فاکتور می‌فرستم. پرداخت فقط بعد از تأیید پیش‌فاکتور انجام می‌شود.'),
            array('q' => 'پرداخت چطور انجام می‌شود؟', 'a' => 'بعد از تأیید پیش‌فاکتور، مبلغ با انتقال بانکی پرداخت می‌شود و رسید آن برایتان ارسال می‌شود. برای سفارش‌هایی که تغییرات اختصاصی دارند، پرداخت می‌تواند مرحله‌ای و هم‌زمان با پیشرفت کار باشد.'),
            array('q' => 'تحویل چقدر طول می‌کشد؟', 'a' => 'زمان تحویل هر محصول در صفحه همان محصول نوشته شده و از زمانی شروع می‌شود که اطلاعات لازم (دامنه، هاست، لوگو و محتوای اولیه) به دستم برسد. اگر تغییر اختصاصی بخواهید، زمان دقیق در پیش‌فاکتور مشخص می‌شود.'),
            array('q' => 'مالکیت سایت با چه کسی است؟', 'a' => 'سایت روی دامنه و هاست خود شما نصب می‌شود و دسترسی کامل مدیریت، فایل‌ها و دیتابیس در اختیار شماست. هیچ قفل یا وابستگی پنهانی به من ندارد.'),
            array('q' => 'پشتیبانی چطور است؟', 'a' => 'در دوره پشتیبانی رایگانِ هر محصول، رفع اشکال‌های فنی و راهنمایی در استفاده از پنل از طریق تلگرام یا تماس تلفنی با خود من انجام می‌شود. بعد از آن می‌توانید پشتیبانی را تمدید کنید یا فقط برای یک کار مشخص درخواست بدهید.'),
            array('q' => 'هاست و دامنه ندارم؛ چه کار کنم؟', 'a' => 'اگر هاست و دامنه دارید روی همان نصب می‌کنم. اگر ندارید، در انتخاب و خرید یک هاست مناسب راهنمایی‌تان می‌کنم تا همه‌چیز به نام خودتان ثبت شود.'),
        ),
        'shop_request_note' => 'بعد از ثبت درخواست، خودم در ساعات کاری با شما تماس می‌گیرم. در این مرحله هیچ پرداختی انجام نمی‌شود.',
    );
}

function kmpr_shop_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('shop_on', true) : true;
}

function kmpr_shop_url()
{
    return (string) (get_post_type_archive_link('shop_product') ?: home_url('/shop/'));
}

function kmpr_shop_opt($name)
{
    $d = kmpr_shop_defaults();
    $default = $d[$name] ?? '';
    return function_exists('kmpr_field') ? kmpr_field($name, $default, 'option') : $default;
}

/** 'tel:' link for a phone number typed in any digits. */
function kmpr_shop_tel($phone)
{
    $p = preg_replace('/[^\d+]/', '', kmpr_latin_digits((string) $phone));
    return $p !== '' ? 'tel:' . $p : '';
}

/** Lines «title | desc» → [{title, desc}]. */
function kmpr_shop_pairs($text, $a = 'title', $b = 'desc')
{
    $out = array();
    foreach (kmpr_lines($text) as $line) {
        $parts = array_map('trim', explode('|', $line, 2));
        if ($parts[0] === '') {
            continue;
        }
        $out[] = array($a => $parts[0], $b => $parts[1] ?? '');
    }
    return $out;
}

function kmpr_shop_settings()
{
    static $s = null;
    if ($s !== null) {
        return $s;
    }
    $phone = trim((string) kmpr_shop_opt('shop_phone')) ?: (function_exists('kmpr_contact') ? (string) kmpr_contact('phone') : '');
    $faq   = array();
    foreach ((array) kmpr_shop_opt('shop_faq') as $row) {
        $q = trim((string) ($row['q'] ?? ''));
        $a = trim((string) ($row['a'] ?? ''));
        if ($q !== '' && $a !== '') {
            $faq[] = array('q' => $q, 'a' => $a);
        }
    }
    return $s = array(
        'on'           => kmpr_shop_on(),
        'title'        => trim((string) kmpr_shop_opt('shop_title')) ?: 'فروشگاه',
        'intro'        => trim((string) kmpr_shop_opt('shop_intro')),
        'phone'        => kmpr_fa_num($phone),
        'tel_href'     => kmpr_shop_tel($phone),
        'hours'        => trim((string) kmpr_shop_opt('shop_hours')),
        'steps'        => kmpr_shop_pairs(kmpr_shop_opt('shop_steps')),
        'guarantees'   => kmpr_lines(kmpr_shop_opt('shop_guarantees')),
        'faq'          => $faq,
        'request_note' => trim((string) kmpr_shop_opt('shop_request_note')),
    );
}

/* =========================================================================
 * Post type + taxonomy
 * ====================================================================== */

add_action('init', function () {
    register_taxonomy('shop_cat', 'shop_product', array(
        'labels'            => array('name' => 'دسته‌بندی محصولات', 'singular_name' => 'دسته محصول', 'menu_name' => 'دسته‌بندی‌ها', 'add_new_item' => 'افزودن دسته', 'all_items' => 'همه دسته‌ها', 'edit_item' => 'ویرایش دسته'),
        'public'            => true,
        'hierarchical'      => true,
        'show_admin_column' => true,
        'show_in_rest'      => true,
        'rewrite'           => array('slug' => 'shop-category', 'with_front' => false),
    ));
    register_post_type('shop_product', array(
        'labels'        => array(
            'name' => 'محصولات', 'singular_name' => 'محصول', 'menu_name' => 'فروشگاه',
            'add_new' => 'افزودن محصول', 'add_new_item' => 'افزودن محصول', 'edit_item' => 'ویرایش محصول', 'new_item' => 'محصول جدید',
            'view_item' => 'مشاهده محصول', 'all_items' => 'همه محصولات', 'search_items' => 'جستجوی محصولات',
            'not_found' => 'محصولی پیدا نشد', 'not_found_in_trash' => 'محصولی در زباله‌دان نیست', 'archives' => 'فروشگاه',
        ),
        'public'        => true,
        'has_archive'   => 'shop',
        'rewrite'       => array('slug' => 'shop', 'with_front' => false),
        'menu_icon'     => 'dashicons-cart',
        'menu_position' => 25,
        'supports'      => array('title', 'editor', 'excerpt', 'thumbnail', 'comments', 'revisions', 'page-attributes'),
        'show_in_rest'  => true,
        'taxonomies'    => array('shop_cat'),
    ));
    add_post_type_support('shop_product', 'wpseo');
}, 10);

// One-time: seed the starter categories + flush rewrites.
add_action('init', function () {
    if (get_option('kmpr_shop_terms') !== '1') {
        $terms = array(
            'store-website'    => array('سایت فروشگاهی', 'فروشگاه اینترنتی آماده با سبد خرید، مدیریت سفارش و امکانات فروش.'),
            'business-website' => array('سایت شرکتی', 'سایت معرفی کسب‌وکار و شرکت، سریع و آماده برای سئو.'),
            'wp-plugin'        => array('پلاگین وردپرس', 'افزونه‌های وردپرسی که خودم برای نیازهای واقعی ساخته‌ام.'),
        );
        foreach ($terms as $slug => $t) {
            if (!term_exists($slug, 'shop_cat')) {
                wp_insert_term($t[0], 'shop_cat', array('slug' => $slug, 'description' => $t[1]));
            }
        }
        update_option('kmpr_shop_terms', '1', false);
    }
    if (get_option('kmpr_shop_rw') !== KMPR_SHOP_RW) {
        flush_rewrite_rules(false);
        update_option('kmpr_shop_rw', KMPR_SHOP_RW, true);
    }
}, 98);

/* =========================================================================
 * Field reading (ACF when active, raw meta otherwise)
 * ====================================================================== */

/** Sub-field names of the product repeaters (used for the no-ACF fallback and the seeder). */
function kmpr_shop_repeaters()
{
    return array(
        'sp_plans'  => array('key', 'name', 'price', 'price_old', 'from', 'desc', 'features', 'featured', 'cta'),
        'sp_groups' => array('title', 'icon', 'intro', 'items'),
        'sp_tour'   => array('title', 'icon', 'kind', 'caption', 'lines', 'image'),
        'sp_specs'  => array('label', 'value'),
        'sp_faq'    => array('q', 'a'),
        'sp_changelog' => array('version', 'date', 'items'),
        'sp_addons'    => array('key', 'name', 'desc', 'price', 'percent', 'period', 'active'),
    );
}

function kmpr_shop_get($id, $name)
{
    if (function_exists('get_field')) {
        return get_field($name, $id);
    }
    $reps = kmpr_shop_repeaters();
    $raw  = get_post_meta($id, $name, true);
    if (isset($reps[$name])) {
        $rows = array();
        for ($i = 0; $i < (int) $raw; $i++) {
            $row = array();
            foreach ($reps[$name] as $sub) {
                $row[$sub] = get_post_meta($id, $name . '_' . $i . '_' . $sub, true);
            }
            $rows[] = $row;
        }
        return $rows;
    }
    return $raw;
}

/** Ids from a gallery / relationship value (ids, posts or arrays). */
function kmpr_shop_ids($value)
{
    $out = array();
    foreach ((array) $value as $v) {
        $id = is_object($v) ? (int) $v->ID : (is_array($v) ? (int) ($v['ID'] ?? $v['id'] ?? 0) : (int) $v);
        if ($id > 0) {
            $out[] = $id;
        }
    }
    return array_values(array_unique($out));
}

/* =========================================================================
 * Helpers
 * ====================================================================== */

/** 54900000 → «۵۴٬۹۰۰٬۰۰۰ تومان» */
function kmpr_shop_money($toman)
{
    return kmpr_fa_num(number_format(max(0, (int) $toman), 0, '', '٬')) . ' تومان';
}

function kmpr_shop_product_statuses()
{
    return array('available' => 'موجود', 'preorder' => 'پیش‌سفارش', 'soon' => 'به‌زودی');
}

/** Purchase-request status labels (keys are also valid project_request statuses). */
function kmpr_shop_status_labels()
{
    return array(
        'new'       => 'جدید',
        'contacted' => 'تماس گرفته شد',
        'invoiced'  => 'پیش‌فاکتور ارسال شد',
        'won'       => 'خرید نهایی شد',
        'lost'      => 'منتفی',
    );
}

/** Contact channels of a purchase request. */
function kmpr_shop_channels()
{
    return array('call' => 'تماس تلفنی', 'telegram' => 'تلگرام', 'bale' => 'بله', 'whatsapp' => 'واتساپ', 'email' => 'ایمیل');
}

function kmpr_shop_trim($text, $max = 155)
{
    $text = trim(preg_replace('/\s+/u', ' ', wp_strip_all_tags((string) $text)));
    if (mb_strlen($text) <= $max) {
        return $text;
    }
    $cut = mb_substr($text, 0, $max - 1);
    $sp  = mb_strrpos($cut, ' ');
    return rtrim($sp > 80 ? mb_substr($cut, 0, $sp) : $cut, ' ،,.؛:') . '…';
}

function kmpr_shop_product($post = null)
{
    $post = get_post($post);
    if (!$post || $post->post_type !== 'shop_product') {
        return null;
    }
    static $cache = array();
    $id = (int) $post->ID;
    if (isset($cache[$id])) {
        return $cache[$id];
    }
    $g = function ($name) use ($id) {
        return kmpr_shop_get($id, $name);
    };
    $str = function ($name) use ($g) {
        $v = $g($name);
        return is_scalar($v) ? trim((string) $v) : '';
    };

    // Status + price
    $statuses = kmpr_shop_product_statuses();
    $status   = $str('sp_status');
    $status   = isset($statuses[$status]) ? $status : 'available';
    $mode     = $str('sp_price_mode');
    $mode     = in_array($mode, array('from', 'fixed', 'quote'), true) ? $mode : 'from';
    $price    = max(0, (int) $g('sp_price'));
    $old      = max(0, (int) $g('sp_price_old'));

    // Plans
    $plans = array();
    foreach ((array) $g('sp_plans') as $i => $row) {
        $name = trim((string) ($row['name'] ?? ''));
        if ($name === '') {
            continue;
        }
        $pp   = max(0, (int) ($row['price'] ?? 0));
        $po   = max(0, (int) ($row['price_old'] ?? 0));
        $feat = array();
        foreach (kmpr_lines($row['features'] ?? '') as $line) {
            $off    = $line[0] === '-';
            $text   = trim(ltrim($line, "-+ \t"));
            if ($text !== '') {
                $feat[] = array('text' => $text, 'included' => !$off);
            }
        }
        $key     = sanitize_key((string) ($row['key'] ?? '')) ?: 'p' . (count($plans) + 1);
        $plans[] = array(
            'key'         => $key,
            'name'        => $name,
            'price'       => $pp,
            'price_old'   => $po > $pp ? $po : 0,
            'price_label' => ($pp > 0 && $mode !== 'quote') ? (!empty($row['from']) ? 'از ' : '') . kmpr_shop_money($pp) : 'استعلام قیمت',
            'from'        => !empty($row['from']),
            'desc'        => trim((string) ($row['desc'] ?? '')),
            'features'    => $feat,
            'featured'    => !empty($row['featured']),
            'cta'         => trim((string) ($row['cta'] ?? '')),
        );
    }

    // No product price: the cheapest plan («از …»).
    $priced = array_filter(array_column($plans, 'price'));
    if (!$price && $priced && $mode !== 'quote') {
        $price = (int) min($priced);
        if (count($priced) > 1) {
            $mode = 'from';
        }
    }
    if (!$price && $mode !== 'quote') {
        $mode = 'quote';
    }
    $old = ($old > $price && $price > 0) ? $old : 0;
    if ($mode === 'quote') {
        $label = 'استعلام قیمت';
    } else {
        $label = ($mode === 'from' ? 'از ' : '') . kmpr_shop_money($price);
    }

    // Feature groups
    $icons  = array_keys(kmpr_shop_icon_paths());
    $groups = array();
    foreach ((array) $g('sp_groups') as $row) {
        $items = kmpr_shop_pairs($row['items'] ?? '');
        $title = trim((string) ($row['title'] ?? ''));
        if ($title === '' && !$items) {
            continue;
        }
        $icon     = (string) ($row['icon'] ?? '');
        $groups[] = array('title' => $title, 'icon' => in_array($icon, $icons, true) ? $icon : 'check', 'intro' => trim((string) ($row['intro'] ?? '')), 'items' => $items);
    }

    // Gallery
    $gallery = array();
    foreach (kmpr_shop_ids($g('sp_gallery')) as $aid) {
        $src = wp_get_attachment_image_src($aid, 'large');
        if (!$src) {
            continue;
        }
        $gallery[] = array(
            'id'      => $aid,
            'url'     => (string) $src[0],
            'full'    => (string) (wp_get_attachment_image_url($aid, 'full') ?: $src[0]),
            'alt'     => trim((string) get_post_meta($aid, '_wp_attachment_image_alt', true)) ?: get_the_title($post),
            'caption' => trim((string) wp_get_attachment_caption($aid)),
            'w'       => (int) $src[1],
            'h'       => (int) $src[2],
        );
    }
    $thumb = (int) get_post_thumbnail_id($post) ?: ($gallery ? $gallery[0]['id'] : 0);

    // Interactive tour
    $tour = array();
    foreach ((array) $g('sp_tour') as $row) {
        $kind  = in_array($row['kind'] ?? '', array('chat', 'image', 'list'), true) ? $row['kind'] : 'chat';
        $lines = $items = array();
        foreach (kmpr_lines($row['lines'] ?? '') as $line) {
            if ($kind === 'list') {
                $items[] = $line;
                continue;
            }
            $side = $line[0] === '>' ? 'user' : 'bot';
            $text = trim(ltrim($line, '<> '));
            if ($text !== '') {
                $lines[] = array('side' => $side, 'text' => $text);
            }
        }
        $title = trim((string) ($row['title'] ?? ''));
        $image = kmpr_shop_ids(array($row['image'] ?? 0));
        if ($title === '' && !$lines && !$items && !$image) {
            continue;
        }
        $icon   = (string) ($row['icon'] ?? '');
        $tour[] = array(
            'title'    => $title,
            'icon'     => in_array($icon, $icons, true) ? $icon : 'ai',
            'kind'     => $kind,
            'caption'  => trim((string) ($row['caption'] ?? '')),
            'lines'    => $lines,
            'items'    => $items,
            'image_id' => $image ? $image[0] : 0,
        );
    }

    $specs = array();
    foreach ((array) $g('sp_specs') as $row) {
        $l = trim((string) ($row['label'] ?? ''));
        $v = trim((string) ($row['value'] ?? ''));
        if ($l !== '' && $v !== '') {
            $specs[] = array('label' => $l, 'value' => $v);
        }
    }
    $faq = array();
    foreach ((array) $g('sp_faq') as $row) {
        $q = trim((string) ($row['q'] ?? ''));
        $a = trim((string) ($row['a'] ?? ''));
        if ($q !== '' && $a !== '') {
            $faq[] = array('q' => $q, 'a' => $a);
        }
    }

    // Changelog (newest first) + paid add-ons (active only) — see inc/shop-roadmap.php
    $changelog = array();
    foreach ((array) $g('sp_changelog') as $row) {
        if (!is_array($row)) {
            continue;
        }
        $ver   = trim((string) ($row['version'] ?? ''));
        $items = kmpr_lines($row['items'] ?? '');
        if ($ver === '' && !$items) {
            continue;
        }
        $raw         = preg_match('/^\d{8}$/', (string) ($row['date'] ?? '')) ? (string) $row['date'] : '';
        $changelog[] = array(
            'version'  => ltrim($ver, 'vV'),
            'date'     => ($raw && function_exists('shamsi_date')) ? shamsi_date('j F Y', strtotime($raw . ' 12:00:00 UTC')) : '',
            'date_raw' => $raw,
            'items'    => $items,
        );
    }
    usort($changelog, function ($a, $b) { // date desc, then version desc (rows without a date last)
        return strcmp($b['date_raw'], $a['date_raw']) ?: version_compare($b['version'], $a['version']);
    });
    $addons = array();
    foreach ((array) $g('sp_addons') as $i => $row) {
        $aname  = is_array($row) ? trim((string) ($row['name'] ?? '')) : '';
        $active = is_array($row) ? ($row['active'] ?? '') : '';
        if ($aname === '' || !($active === '' || $active === null || (bool) $active)) {
            continue;
        }
        $ap     = max(0, (int) ($row['price'] ?? 0));
        $apct   = max(0, min(100, (int) ($row['percent'] ?? 0)));
        $period = ($row['period'] ?? '') === 'yearly' ? 'yearly' : 'once';
        $akey   = sanitize_title((string) ($row['key'] ?? '')) ?: 'addon-' . ($i + 1);
        if ($ap > 0) {
            $plabel = kmpr_shop_money($ap);
        } elseif ($apct > 0) {
            $plabel = kmpr_fa_num($apct) . '٪ قیمت پلن';
        } else {
            $plabel = 'استعلام قیمت';
        }
        $addons[] = array(
            'key'          => $akey,
            'name'         => $aname,
            'desc'         => trim((string) ($row['desc'] ?? '')),
            'price'        => $ap,
            'percent'      => $ap > 0 ? 0 : $apct,
            'period'       => $period,
            'period_label' => $period === 'yearly' ? 'سالانه' : 'یک‌بار',
            'price_label'  => $plabel . (($period === 'yearly' && ($ap > 0 || $apct > 0)) ? ' در سال' : ''),
        );
    }

    // Categories + related
    $cats  = array();
    $terms = get_the_terms($post, 'shop_cat');
    foreach (($terms && !is_wp_error($terms)) ? $terms : array() as $t) {
        $link   = get_term_link($t);
        $cats[] = array('name' => $t->name, 'slug' => $t->slug, 'url' => is_wp_error($link) ? '' : $link);
    }
    $related = array_values(array_filter(kmpr_shop_ids($g('sp_related')), function ($rid) use ($id) {
        return $rid !== $id && get_post_status($rid) === 'publish';
    }));
    if (!$related && $cats) {
        $related = get_posts(array(
            'post_type' => 'shop_product', 'post_status' => 'publish', 'posts_per_page' => 4, 'fields' => 'ids', 'no_found_rows' => true,
            'post__not_in' => array($id), 'orderby' => array('menu_order' => 'ASC', 'date' => 'DESC'),
            'tax_query' => array(array('taxonomy' => 'shop_cat', 'field' => 'slug', 'terms' => array_column($cats, 'slug'))),
        ));
        $related = array_map('intval', $related);
    }

    $updated = $str('sp_updated');
    $ts      = preg_match('/^\d{8}$/', $updated) ? strtotime($updated) : false;
    $embed   = $g('sp_demo_embed');
    $excerpt = trim((string) $post->post_excerpt) ?: wp_trim_words(wp_strip_all_tags(strip_shortcodes((string) $post->post_content)), 32, '…');
    $poster  = kmpr_shop_ids(array($g('sp_video_poster')));

    return $cache[$id] = array(
        'id'            => $id,
        'title'         => get_the_title($post),
        'url'           => (string) get_permalink($post),
        'excerpt'       => $excerpt,
        'content_has'   => trim(wp_strip_all_tags((string) $post->post_content)) !== '',
        'tagline'       => $str('sp_tagline'),
        'status'        => $status,
        'status_label'  => $statuses[$status],
        'sku'           => $str('sp_sku'),
        'version'       => $str('sp_version'),
        'updated'       => ($ts && function_exists('shamsi_date')) ? shamsi_date('j F Y', $ts) : '',
        'price_mode'    => $mode,
        'price'         => $price,
        'price_old'     => $old,
        'discount'      => $old ? (int) round(($old - $price) / $old * 100) : 0,
        'price_label'   => $label,
        'delivery'      => $str('sp_delivery'),
        'support'       => $str('sp_support'),
        'badges'        => kmpr_lines($g('sp_badges')),
        'highlights'    => kmpr_lines($g('sp_highlights')),
        'plans'         => $plans,
        'groups'        => $groups,
        'thumb_id'      => $thumb,
        'gallery'       => $gallery,
        'video'         => array('url' => $str('sp_video_url'), 'poster' => $poster ? $poster[0] : 0, 'poster_url' => $poster ? (string) wp_get_attachment_image_url($poster[0], 'large') : ''),
        'demo'          => array(
            'url'       => $str('sp_demo_url'),
            'admin_url' => $str('sp_demo_admin_url'),
            'user'      => $str('sp_demo_user'),
            'pass'      => $str('sp_demo_pass'),
            'embed'     => ($embed === null || $embed === '') ? true : (bool) $embed,
        ),
        'tour'          => $tour,
        'specs'         => $specs,
        'includes'      => kmpr_lines($g('sp_includes')),
        'excludes'      => kmpr_lines($g('sp_excludes')),
        'faq'           => $faq,
        'portfolio_ids' => array_values(array_filter(kmpr_shop_ids($g('sp_portfolio')), function ($pid) {
            return get_post_status($pid) === 'publish';
        })),
        'service_ids'   => array_values(array_filter(kmpr_shop_ids($g('sp_services')), function ($sid) {
            return get_post_status($sid) === 'publish';
        })),
        'related_ids'   => $related,
        'cats'          => $cats,
        'changelog'     => $changelog,
        'addons'        => $addons,
    );
}

/**
 * Published products, normalized (menu_order ASC, date DESC).
 * $args: limit (int, default all ≤ 100), cat (slug|slugs), ids (int[] — keeps this order), exclude (int[]);
 *        any other key is passed to get_posts().
 */
function kmpr_shop_products($args = array())
{
    $q = array(
        'post_type'        => 'shop_product',
        'post_status'      => 'publish',
        'posts_per_page'   => isset($args['limit']) ? (int) $args['limit'] : 100,
        'orderby'          => array('menu_order' => 'ASC', 'date' => 'DESC'),
        'no_found_rows'    => true,
        'suppress_filters' => false,
    );
    if (!empty($args['cat'])) {
        $q['tax_query'] = array(array('taxonomy' => 'shop_cat', 'field' => 'slug', 'terms' => (array) $args['cat']));
    }
    if (isset($args['ids'])) {
        $ids = kmpr_shop_ids($args['ids']);
        if (!$ids) {
            return array();
        }
        $q['post__in'] = $ids;
        $q['orderby']  = 'post__in';
    }
    if (!empty($args['exclude'])) {
        $q['post__not_in'] = kmpr_shop_ids($args['exclude']);
    }
    unset($args['limit'], $args['cat'], $args['ids'], $args['exclude']);
    $out = array();
    foreach (get_posts(array_merge($q, $args)) as $p) {
        if ($item = kmpr_shop_product($p)) {
            $out[] = $item;
        }
    }
    return $out;
}

/** Products whose relationship field $field contains $id (reverse lookup). Empty when the shop is off. */
function kmpr_shop_products_by_rel($field, $id)
{
    $id = (int) $id;
    if (!$id || !kmpr_shop_on()) {
        return array();
    }
    $ids = get_posts(array(
        'post_type' => 'shop_product', 'post_status' => 'publish', 'posts_per_page' => 12, 'fields' => 'ids', 'no_found_rows' => true,
        'orderby' => array('menu_order' => 'ASC', 'date' => 'DESC'),
        'meta_query' => array(array('key' => $field, 'value' => '"' . $id . '"', 'compare' => 'LIKE')),
    ));
    return $ids ? kmpr_shop_products(array('ids' => $ids)) : array();
}

function kmpr_shop_products_for_portfolio($portfolio_id)
{
    return kmpr_shop_products_by_rel('sp_portfolio', $portfolio_id);
}

function kmpr_shop_products_for_service($service_id)
{
    return kmpr_shop_products_by_rel('sp_services', $service_id);
}

/* ---------- Icons (24px grid, stroke) ---------- */

function kmpr_shop_icon_paths()
{
    return array(
        'store'     => '<path d="M3 9l2-5h14l2 5"/><path d="M3 9h18"/><path d="M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/>',
        'cart'      => '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1.5 1.5 0 0 0 1.5 1.1h8.8a1.5 1.5 0 0 0 1.5-1.1L21 7H6"/>',
        'user'      => '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
        'megaphone' => '<path d="M3 11l18-5v12L3 14z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
        'bot'       => '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V5"/><circle cx="12" cy="4" r="1"/><path d="M9 13v2M15 13v2"/><path d="M2 14h2M20 14h2"/>',
        'ai'        => '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
        'chart'     => '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 6-6"/>',
        'shield'    => '<path d="M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2l4-4"/>',
        'bolt'      => '<path d="M13 2L4 14h7l-1 8l9-12h-7z"/>',
        'search'    => '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
        'mobile'    => '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
        'plug'      => '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
        'message'   => '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
        'gift'      => '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v9H5v-9"/><path d="M12 8H8a2.5 2.5 0 1 1 0-5c2 0 4 5 4 5z"/><path d="M12 8h4a2.5 2.5 0 1 0 0-5c-2 0-4 5-4 5z"/>',
        'code'      => '<path d="M16 18l6-6l-6-6"/><path d="M8 6l-6 6l6 6"/>',
        'truck'     => '<path d="M2 6h11v10H2z"/><path d="M13 9h4l4 4v3h-8z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/>',
        // extras for the templates
        'check'     => '<path d="M20 6L9 17l-5-5"/>',
        'x'         => '<path d="M18 6L6 18M6 6l12 12"/>',
        'phone'     => '<path d="M22 16.9v3a2 2 0 0 1-2.2 2a19.8 19.8 0 0 1-8.6-3.1a19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
        'send'      => '<path d="M22 2L11 13"/><path d="M22 2l-7 20l-4-9l-9-4z"/>',
        'mail'      => '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/>',
        'play'      => '<path d="M7 4v16l13-8z"/>',
        'eye'       => '<path d="M2 12s3.5-7 10-7s10 7 10 7s-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        'clock'     => '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'headset'   => '<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-5h3z"/><path d="M3 15a2 2 0 0 0 2 2h1v-5H3z"/><path d="M18 17v1a3 3 0 0 1-3 3h-3"/>',
        'monitor'   => '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
        'tablet'    => '<rect x="4" y="2" width="16" height="20" rx="2.5"/><path d="M11 18h2"/>',
        'external'  => '<path d="M15 3h6v6"/><path d="M10 14L21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
        'lock'      => '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
        'copy'      => '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
        'download'  => '<path d="M12 3v12"/><path d="M7 10l5 5l5-5"/><path d="M5 21h14"/>',
        'star'      => '<path d="M12 3l2.8 5.7l6.2.9l-4.5 4.4l1.1 6.2L12 17.3l-5.6 2.9l1.1-6.2L3 9.6l6.2-.9z"/>',
        'info'      => '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
        'arrow'     => '<path d="M19 12H5"/><path d="M11 6l-6 6l6 6"/>',
    );
}

/** Inline stroke icon; unknown keys fall back to «check». */
function kmpr_shop_icon($key, $size = 20)
{
    $paths = kmpr_shop_icon_paths();
    $size  = max(8, (int) $size);
    return '<svg width="' . $size . '" height="' . $size . '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="shrink-0" aria-hidden="true" focusable="false">'
        . ($paths[$key] ?? $paths['check']) . '</svg>';
}

/* ---------- Request dialog boot data ---------- */

function kmpr_shop_request_boot($product)
{
    $s     = kmpr_shop_settings();
    $user  = wp_get_current_user();
    $logged = $user && $user->exists();
    $plans = array();
    foreach ((array) ($product['plans'] ?? array()) as $pl) {
        $plans[] = array('key' => $pl['key'], 'name' => $pl['name'], 'price_label' => $pl['price_label']);
    }
    $addons = array();
    foreach ((array) ($product['addons'] ?? array()) as $ad) {
        $addons[] = array('key' => $ad['key'], 'name' => $ad['name'], 'price_label' => $ad['price_label'], 'period' => $ad['period']);
    }
    $wa = (string) kmpr_contact_url('whatsapp');
    if ($wa && preg_match('~wa\.me|whatsapp\.com~i', $wa) && !empty($product['title'])) {
        $wa = add_query_arg('text', rawurlencode('سلام، درباره «' . $product['title'] . '» سؤال داشتم.'), $wa);
    }
    $bale = trim((string) kmpr_shop_opt('shop_bale')) ?: (string) kmpr_contact_url('bale');
    return array(
        'rest'        => esc_url_raw(rest_url('kmpr/v1/shop-request')),
        'nonce'       => wp_create_nonce('wp_rest'),
        'product'     => array('id' => (int) ($product['id'] ?? 0), 'title' => (string) ($product['title'] ?? ''), 'plans' => $plans, 'addons' => $addons),
        'user'        => array(
            'logged' => $logged,
            'name'   => $logged ? (string) $user->display_name : '',
            'email'  => $logged ? (string) $user->user_email : '',
            'phone'  => $logged ? kmpr_shop_user_phone($user->ID) : '',
        ),
        'account_url' => home_url('/account/'),
        'channels'    => array(
            'call'     => $s['tel_href'],
            'telegram' => (string) kmpr_contact_url('telegram'),
            'bale'     => $bale,
            'whatsapp' => $wa,
        ),
        'phone'       => $s['phone'],
        'tel_href'    => $s['tel_href'],
    );
}

function kmpr_shop_user_phone($uid)
{
    $p = (string) get_user_meta($uid, 'kmpr_phone', true) ?: (string) get_user_meta($uid, 'kmpr_mobile', true);
    return preg_match('/^09\d{9}$/', $p) ? $p : '';
}

/* =========================================================================
 * Starter products (inc/data/shop-products.json)
 * ====================================================================== */

/**
 * Inserts products from inc/data/shop-products.json whose slug does not exist yet — wp-admin edits are never
 * overwritten. Runs once per «shop_seed_ver» option value + file hash (change either to import new items).
 *
 * JSON: a list of items
 * {
 *   "slug": "store-pro", "title": "…", "excerpt": "…", "content": "<p>…</p>", "menu_order": 10,
 *   "cats": ["store-website"],                          // shop_cat slugs (created if missing)
 *   "thumb": "public/images/shop/store-pro.webp",       // path relative to the theme, or an attachment id
 *   "fields": {                                         // ACF storage shape, field names sp_*
 *     "sp_status": "available", "sp_price_mode": "from", "sp_price": 34900000, "sp_updated": "20261201",
 *     "sp_badges": "line\nline",
 *     "sp_plans": [{"key": "basic", "name": "…", "price": 34900000, "features": "…\n-not included", "featured": 1}],
 *     "sp_gallery": ["public/images/shop/a.webp", 123], // images: theme-relative paths or attachment ids
 *     "sp_related": ["other-product-slug"]              // relationships: ids or slugs
 *   }
 * }
 */
/** One-time (2026-12): support periods of the ready store product — pro 6 → 3 months, custom 12 → 6 months. */
add_action('init', function () {
    if (get_option('kmpr_shop_mig_support_v2') || !function_exists('get_field')) {
        return;
    }
    update_option('kmpr_shop_mig_support_v2', 1, false);
    $p = get_page_by_path('ready-store-website', OBJECT, 'shop_product');
    if (!$p) {
        return;
    }
    $map   = array('pro' => array('۶ ماه پشتیبانی', '۳ ماه پشتیبانی'), 'custom' => array('۱۲ ماه پشتیبانی', '۶ ماه پشتیبانی'));
    $plans = get_field('sp_plans', $p->ID);
    if (is_array($plans)) {
        foreach ($plans as $i => $row) {
            $k = $row['key'] ?? '';
            if (isset($map[$k]) && isset($row['features'])) {
                $plans[$i]['features'] = str_replace($map[$k][0], $map[$k][1], (string) $row['features']);
            }
        }
        kmpr_shop_seed_field($p->ID, 'sp_plans', $plans);
    }
    $sup = (string) get_field('sp_support', $p->ID);
    if ($sup !== '') {
        kmpr_shop_seed_field($p->ID, 'sp_support', str_replace('۱ تا ۱۲ ماه', '۱ تا ۶ ماه', $sup));
    }
}, 98);

/**
 * One-time (2026-12): the first product dropped the client brand from its name — «سایت فروشگاهی آماده گیلدا»
 * (/shop/gilda-store-website/) → «سایت فروشگاهی آماده» (/shop/ready-store-website/). Updates the existing post in
 * place (same id, requests keep their link; WP stores _wp_old_slug so the old URL 301s), moves the seeded images to
 * their new file names and re-applies the JSON copy. Roadmap-managed fields (version, changelog, add-ons) are kept.
 * Runs before the seeder, which would otherwise insert a second product under the new slug.
 */
add_action('init', function () {
    if (get_option('kmpr_shop_mig_ready_store') || get_transient('kmpr_shop_seed_lock')) {
        return;
    }
    update_option('kmpr_shop_mig_ready_store', 1, false);
    $old = get_page_by_path('gilda-store-website', OBJECT, 'shop_product');
    if (!$old || get_page_by_path('ready-store-website', OBJECT, 'shop_product')) {
        return;
    }
    $items = json_decode((string) @file_get_contents(KMPR_INC . 'data/shop-products.json'), true);
    $it    = null;
    foreach ((array) $items as $row) {
        if (($row['slug'] ?? '') === 'ready-store-website') {
            $it = $row;
        }
    }
    if (!$it) {
        return;
    }
    foreach (array('cover', 'products', 'magazine', 'footer', 'mobile-home', 'mobile-story') as $n) {
        $found = get_posts(array('post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => -1, 'fields' => 'ids', 'meta_key' => '_kmpr_seed_src', 'meta_value' => 'public/images/shop/gilda-store-' . $n . '.webp'));
        foreach ($found as $aid) {
            update_post_meta($aid, '_kmpr_seed_src', 'public/images/shop/ready-store-' . $n . '.webp');
            wp_update_post(array('ID' => $aid, 'post_title' => wp_strip_all_tags($it['title'])));
        }
    }
    $imgs = array($it['thumb'] ?? null);
    foreach ((array) ($it['fields']['sp_gallery'] ?? array()) as $g) {
        $imgs[] = $g;
    }
    foreach ((array) ($it['fields']['sp_tour'] ?? array()) as $t) {
        $imgs[] = $t['image'] ?? null;
    }
    foreach ($imgs as $img) {
        if (is_array($img) && !empty($img['alt']) && ($aid = kmpr_shop_seed_image($img['src'] ?? '', $old->ID))) {
            update_post_meta($aid, '_wp_attachment_image_alt', sanitize_text_field($img['alt']));
        }
    }
    wp_update_post(array(
        'ID'           => $old->ID,
        'post_title'   => wp_strip_all_tags($it['title']),
        'post_name'    => 'ready-store-website',
        'post_excerpt' => (string) ($it['excerpt'] ?? ''),
        'post_content' => (string) ($it['content'] ?? ''),
    ));
    $it['fields'] = array_diff_key((array) ($it['fields'] ?? array()), array_flip(array('sp_version', 'sp_changelog', 'sp_addons', 'sp_rm_key', 'sp_rm_repo')));
    $later        = array();
    kmpr_shop_seed_apply($old->ID, $it, $later);
    kmpr_shop_seed_resolve($later);
    clean_post_cache($old->ID);
}, 98);

/**
 * One-time (2026-12-21): ready store v2.0 — what Gilllda gained since v1.9 (stories, campaigns, timed discounts,
 * 3D landing, channel checks + Bale mirror, mobile login). Re-applies the JSON copy fields below to the live post;
 * prices, gallery, tour and roadmap settings stay as they are. Changelog: the 2.0 row is added only if missing.
 */
add_action('init', function () {
    if (get_option('kmpr_shop_mig_ready_v20') || get_transient('kmpr_shop_seed_lock') || !function_exists('get_field')) {
        return;
    }
    update_option('kmpr_shop_mig_ready_v20', 1, false);
    $p = get_page_by_path('ready-store-website', OBJECT, 'shop_product');
    if (!$p) {
        return;
    }
    $it = null;
    foreach ((array) json_decode((string) @file_get_contents(KMPR_INC . 'data/shop-products.json'), true) as $row) {
        if (($row['slug'] ?? '') === 'ready-store-website') {
            $it = $row;
        }
    }
    if (!$it) {
        return;
    }
    wp_update_post(array('ID' => $p->ID, 'post_excerpt' => (string) $it['excerpt'], 'post_content' => (string) $it['content']));
    $f = $it['fields'];
    foreach (array('sp_tagline', 'sp_updated', 'sp_badges', 'sp_highlights', 'sp_groups', 'sp_faq') as $k) {
        if (isset($f[$k])) {
            kmpr_shop_seed_field($p->ID, $k, $f[$k]);
        }
    }
    // Plans: only the feature lists change (live prices / CTAs are the owner's).
    $plans = get_field('sp_plans', $p->ID);
    if (is_array($plans)) {
        $feat = array_column((array) $f['sp_plans'], 'features', 'key');
        foreach ($plans as $i => $row) {
            if (isset($row['key'], $feat[$row['key']])) {
                $plans[$i]['features'] = $feat[$row['key']];
            }
        }
        kmpr_shop_seed_field($p->ID, 'sp_plans', $plans);
    }
    if (function_exists('kmpr_rm_rows') && function_exists('kmpr_rm_newer')) {
        $rows = kmpr_rm_rows($p->ID, 'sp_changelog');
        if (!in_array('2.0', array_map('strval', array_column($rows, 'version')), true)) {
            array_unshift($rows, $f['sp_changelog'][0]);
            kmpr_shop_seed_field($p->ID, 'sp_changelog', $rows);
        }
        if (kmpr_rm_newer('2.0', get_post_meta($p->ID, 'sp_version', true))) {
            kmpr_shop_seed_field($p->ID, 'sp_version', '2.0');
        }
    }
    clean_post_cache($p->ID);
}, 99);

/**
 * One-time (2026-12): the ready store screenshots were retaken on a neutral brand (no client logo, name or hero
 * photo; v3: product and article photos illustrated too). The seeded media items keep their ids; their files are replaced with the new theme images and alts reset.
 */
add_action('init', function () {
    if (get_option('kmpr_shop_mig_images_v3') || get_transient('kmpr_shop_seed_lock')) {
        return;
    }
    update_option('kmpr_shop_mig_images_v3', 1, false);
    $file  = KMPR_INC . 'data/shop-products.json';
    $items = json_decode((string) @file_get_contents($file), true);
    $alts  = array();
    foreach ((array) $items as $it) {
        $imgs = array_merge(array($it['thumb'] ?? null), (array) ($it['fields']['sp_gallery'] ?? array()), array_column((array) ($it['fields']['sp_tour'] ?? array()), 'image'));
        foreach ($imgs as $img) {
            if (is_array($img) && !empty($img['src'])) {
                $alts[$img['src']] = (string) ($img['alt'] ?? '');
            }
        }
    }
    require_once ABSPATH . 'wp-admin/includes/image.php';
    foreach (array('cover', 'products', 'magazine', 'footer', 'mobile-home', 'mobile-story') as $n) {
        $rel  = 'public/images/shop/ready-store-' . $n . '.webp';
        $path = get_template_directory() . '/' . $rel;
        $ids  = get_posts(array('post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => -1, 'fields' => 'ids', 'meta_key' => '_kmpr_seed_src', 'meta_value' => $rel));
        if (!$ids || !is_readable($path)) {
            continue;
        }
        $up = wp_upload_bits(basename($path), null, (string) file_get_contents($path));
        if (!empty($up['error'])) {
            continue;
        }
        foreach ($ids as $i => $aid) {
            $old_file = get_attached_file($aid);
            $old_meta = wp_get_attachment_metadata($aid);
            $new_file = $up['file'];
            if ($i > 0) { // a duplicate import of the same image gets its own copy
                $dup = wp_upload_bits(basename($path), null, (string) file_get_contents($path));
                if (!empty($dup['error'])) {
                    continue;
                }
                $new_file = $dup['file'];
            }
            update_attached_file($aid, $new_file);
            wp_update_attachment_metadata($aid, wp_generate_attachment_metadata($aid, $new_file));
            if ($old_file && $old_file !== $new_file && function_exists('wp_delete_attachment_files')) {
                wp_delete_attachment_files($aid, is_array($old_meta) ? $old_meta : array(), array(), $old_file);
            }
            if (!empty($alts[$rel])) {
                update_post_meta($aid, '_wp_attachment_image_alt', sanitize_text_field($alts[$rel]));
            }
            clean_post_cache($aid);
        }
    }
}, 98);

add_action('init', function () {
    $file = KMPR_INC . 'data/shop-products.json';
    if (!is_readable($file)) {
        return;
    }
    $ver = (string) (function_exists('get_field') ? get_field('shop_seed_ver', 'option') : '') . ':' . md5_file($file);
    if (get_option('kmpr_shop_seeded') === $ver || get_transient('kmpr_shop_seed_lock')) {
        return;
    }
    set_transient('kmpr_shop_seed_lock', 1, 120);
    $items = json_decode((string) file_get_contents($file), true);
    if (is_array($items)) {
        kmpr_shop_seed($items);
    }
    update_option('kmpr_shop_seeded', $ver, false);
    delete_transient('kmpr_shop_seed_lock');
}, 99);

function kmpr_shop_seed($items)
{
    $later = array();
    foreach ($items as $it) {
        $slug = sanitize_title($it['slug'] ?? '');
        if ($slug === '' || empty($it['title']) || get_page_by_path($slug, OBJECT, 'shop_product')) {
            continue;
        }
        $id = wp_insert_post(array(
            'post_type'    => 'shop_product',
            'post_status'  => 'publish',
            'post_title'   => wp_strip_all_tags($it['title']),
            'post_name'    => $slug,
            'post_excerpt' => (string) ($it['excerpt'] ?? ''),
            'post_content' => (string) ($it['content'] ?? ''),
            'menu_order'   => (int) ($it['menu_order'] ?? 0),
            'post_author'  => 1,
        ), true);
        if (is_wp_error($id)) {
            continue;
        }
        kmpr_shop_seed_apply($id, $it, $later);
    }
    kmpr_shop_seed_resolve($later);
}

/** Saves the collected relationship fields (slugs → ids). */
function kmpr_shop_seed_resolve($later)
{
    $rel_fields = kmpr_shop_seed_rel_fields();
    foreach ($later as $l) {
        $ids = array();
        foreach ((array) $l[2] as $v) {
            if (is_numeric($v)) {
                $ids[] = (int) $v;
            } elseif ($p = get_page_by_path(sanitize_title($v), OBJECT, $rel_fields[$l[1]])) {
                $ids[] = (int) $p->ID;
            }
        }
        kmpr_shop_seed_field($l[0], $l[1], array_map('strval', $ids));
    }
}

/** Relationship fields of the seed JSON (slugs → post ids of these post types). */
function kmpr_shop_seed_rel_fields()
{
    return array('sp_portfolio' => 'portfolio', 'sp_services' => 'services', 'sp_related' => 'shop_product');
}

/** Categories, thumbnail and fields of one seed item; relationship fields are collected in $later (slugs → ids after all products exist). */
function kmpr_shop_seed_apply($id, $it, &$later)
{
    $rel_fields = kmpr_shop_seed_rel_fields();
    $img_fields = array('sp_gallery', 'sp_video_poster');
    foreach ((array) ($it['cats'] ?? array()) as $cs) {
        $cs = sanitize_title($cs);
        if ($cs !== '' && !term_exists($cs, 'shop_cat')) {
            wp_insert_term($cs, 'shop_cat', array('slug' => $cs));
        }
    }
    if (!empty($it['cats'])) {
        wp_set_object_terms($id, array_map('sanitize_title', (array) $it['cats']), 'shop_cat');
    }
    if (!empty($it['thumb']) && ($aid = kmpr_shop_seed_image($it['thumb'], $id))) {
        set_post_thumbnail($id, $aid);
    }
    foreach ((array) ($it['fields'] ?? array()) as $name => $value) {
        if (isset($rel_fields[$name])) {
            $later[] = array($id, $name, $value); // after every product exists (slugs → ids)
            continue;
        }
        if (in_array($name, $img_fields, true)) {
            $ids   = array_filter(array_map(function ($v) use ($id) {
                return kmpr_shop_seed_image($v, $id);
            }, (array) $value));
            $value = $name === 'sp_gallery' ? array_values($ids) : (int) reset($ids);
        }
        if ($name === 'sp_tour' && is_array($value)) {
            foreach ($value as $i => $row) {
                if (!empty($row['image'])) {
                    $value[$i]['image'] = kmpr_shop_seed_image($row['image'], $id);
                }
            }
        }
        kmpr_shop_seed_field($id, $name, $value);
    }
}

/** ACF update_field() by field key (works for new posts); raw meta when ACF is inactive. */
function kmpr_shop_seed_field($id, $name, $value)
{
    if (function_exists('update_field')) {
        update_field('field_kmpr_' . $name, $value, $id);
        return;
    }
    $reps = kmpr_shop_repeaters();
    if (isset($reps[$name]) && is_array($value)) {
        foreach (array_values($value) as $i => $row) {
            foreach ($reps[$name] as $sub) {
                update_post_meta($id, $name . '_' . $i . '_' . $sub, wp_slash($row[$sub] ?? ''));
            }
        }
        update_post_meta($id, $name, count($value));
        return;
    }
    update_post_meta($id, $name, is_string($value) ? wp_slash($value) : $value);
}

/** Attachment id from an id or a theme-relative image path (imported once, reused by source path). */
function kmpr_shop_seed_image($src, $parent = 0)
{
    $alt = '';
    if (is_array($src)) { // {"src": "public/images/shop/a.webp", "alt": "descriptive alt"}
        $alt = sanitize_text_field((string) ($src['alt'] ?? ''));
        $src = $src['src'] ?? '';
    }
    if (is_numeric($src)) {
        return (int) $src;
    }
    $rel  = ltrim((string) $src, '/');
    $path = get_template_directory() . '/' . $rel;
    if ($rel === '' || strpos($rel, '..') !== false || !is_readable($path)) {
        return 0;
    }
    $found = get_posts(array('post_type' => 'attachment', 'post_status' => 'inherit', 'posts_per_page' => 1, 'fields' => 'ids', 'meta_key' => '_kmpr_seed_src', 'meta_value' => $rel));
    if ($found) {
        return (int) $found[0];
    }
    $up = wp_upload_bits(basename($path), null, (string) file_get_contents($path));
    if (!empty($up['error'])) {
        return 0;
    }
    $type = wp_check_filetype($up['file']);
    $aid  = wp_insert_attachment(array(
        'post_mime_type' => $type['type'] ?: 'image/webp',
        'post_title'     => $parent ? get_the_title($parent) : sanitize_file_name(pathinfo($path, PATHINFO_FILENAME)),
        'post_status'    => 'inherit',
    ), $up['file'], $parent);
    if (!$aid || is_wp_error($aid)) {
        return 0;
    }
    require_once ABSPATH . 'wp-admin/includes/image.php';
    wp_update_attachment_metadata($aid, wp_generate_attachment_metadata($aid, $up['file']));
    update_post_meta($aid, '_kmpr_seed_src', $rel);
    if ($alt !== '' || $parent) {
        update_post_meta($aid, '_wp_attachment_image_alt', $alt !== '' ? $alt : get_the_title($parent));
    }
    return (int) $aid;
}

/* =========================================================================
 * REST
 * ====================================================================== */

add_action('rest_api_init', function () {
    if (!kmpr_shop_on()) {
        return;
    }
    register_rest_route('kmpr/v1', '/shop-request', array(
        'methods'             => 'POST',
        'callback'            => 'kmpr_shop_handle_request',
        'permission_callback' => '__return_true',
    ));
    register_rest_route('kmpr/v1', '/shop/my-requests', array(
        'methods'             => 'GET',
        'callback'            => 'kmpr_shop_rest_my_requests',
        'permission_callback' => function () {
            return is_user_logged_in();
        },
    ));
});

function kmpr_shop_err($message, $status = 422, $field = '')
{
    return new WP_REST_Response(array('ok' => false, 'message' => $message, 'field' => $field), $status);
}

function kmpr_shop_handle_request(WP_REST_Request $request)
{
    $p = $request->get_json_params() ?: $request->get_body_params();

    // --- Anti-spam ---------------------------------------------------------
    // Signed-in users: core already rejects a bad X-WP-Nonce. Signed-out visitors may carry an expired nonce from a
    // cached page — not rejected (no lost leads) but held to a stricter rate limit.
    $nonce_ok = (bool) wp_verify_nonce((string) $request->get_header('X-WP-Nonce'), 'wp_rest');
    if (!empty($p['website_url_confirm'])) { // honeypot: pretend success, store nothing
        return new WP_REST_Response(array('ok' => true, 'code' => 'SH-' . wp_date('ymd') . '-' . strtoupper(wp_generate_password(4, false)), 'message' => 'درخواست شما ثبت شد.'), 201);
    }
    $started = isset($p['started_at']) ? (int) $p['started_at'] : 0;
    if ($started && (time() * 1000 - $started) < 3000) {
        return kmpr_shop_err('ارسال بیش از حد سریع بود. لطفاً چند ثانیه بعد دوباره تلاش کنید.', 429);
    }
    $ip_key = 'kmpr_sq_' . md5(($_SERVER['REMOTE_ADDR'] ?? '') . wp_salt('nonce'));
    $hits   = (int) get_transient($ip_key);
    if ($hits >= ($nonce_ok ? 4 : 2)) {
        return kmpr_shop_err('تعداد درخواست‌های شما زیاد است. لطفاً چند دقیقه دیگر تلاش کنید یا مستقیم تماس بگیرید.', 429);
    }

    // --- Product + plan ----------------------------------------------------
    $pid     = (int) ($p['product_id'] ?? 0);
    $post    = $pid ? get_post($pid) : null;
    $product = ($post && $post->post_status === 'publish') ? kmpr_shop_product($post) : null;
    if (!$product) {
        return kmpr_shop_err('محصول پیدا نشد. صفحه را تازه کنید و دوباره تلاش کنید.', 422, 'product_id');
    }
    $plan_key = sanitize_key((string) ($p['plan'] ?? ''));
    $plan     = null;
    foreach ($product['plans'] as $pl) {
        if ($pl['key'] === $plan_key) {
            $plan = $pl;
        }
    }
    if ($plan_key !== '' && !$plan) {
        return kmpr_shop_err('پلن انتخاب‌شده معتبر نیست.', 422, 'plan');
    }
    // Paid add-ons: known keys only (unknown keys are dropped) → stored as names.
    $want   = array_map(function ($k) {
        return sanitize_title((string) $k);
    }, array_filter((array) ($p['addons'] ?? array()), 'is_scalar'));
    $addons = array();
    foreach ($product['addons'] ?? array() as $ad) {
        if (in_array($ad['key'], $want, true)) {
            $addons[] = $ad['name'];
        }
    }

    // --- Contact -----------------------------------------------------------
    $user     = wp_get_current_user();
    $uid      = ($user && $user->exists()) ? (int) $user->ID : 0;
    $name     = sanitize_text_field(mb_substr((string) ($p['name'] ?? ''), 0, 80));
    $email    = sanitize_email((string) ($p['email'] ?? ''));
    $phone    = preg_replace('/\D+/', '', kmpr_latin_digits((string) ($p['phone'] ?? '')));
    if ($uid) {
        $name  = $name ?: (string) $user->display_name;
        $email = ($p['email'] ?? '') !== '' ? $email : (string) $user->user_email;
        $phone = $phone ?: kmpr_shop_user_phone($uid);
    }
    $telegram = ltrim(sanitize_text_field(mb_substr((string) ($p['telegram'] ?? ''), 0, 40)), '@');
    $channel  = sanitize_key((string) ($p['channel'] ?? ''));
    $message  = sanitize_textarea_field(mb_substr((string) ($p['message'] ?? ''), 0, 2000));
    $source   = esc_url_raw(mb_substr((string) ($p['source'] ?? ''), 0, 300));

    if (mb_strlen($name) < 2) {
        return kmpr_shop_err('نام خود را وارد کنید.', 422, 'name');
    }
    if (strpos($phone, '0098') === 0) {
        $phone = substr($phone, 2);
    }
    if (strpos($phone, '98') === 0 && strlen($phone) === 12) {
        $phone = '0' . substr($phone, 2);
    } elseif (strlen($phone) === 10 && $phone[0] === '9') {
        $phone = '0' . $phone;
    }
    if (!preg_match('/^09\d{9}$/', $phone)) {
        return kmpr_shop_err('شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).', 422, 'phone');
    }
    if (!empty($p['email']) && !is_email($email)) { // sanitize_email() empties an invalid address
        return kmpr_shop_err('ایمیل معتبر نیست.', 422, 'email');
    }
    if (!isset(kmpr_shop_channels()[$channel])) {
        $channel = 'call';
    }
    if ($channel === 'email' && !$email) {
        return kmpr_shop_err('برای پاسخ از طریق ایمیل، ایمیل خود را وارد کنید.', 422, 'email');
    }

    set_transient($ip_key, $hits + 1, 10 * MINUTE_IN_SECONDS);

    // --- Store -------------------------------------------------------------
    $service = $product['title'] . ($plan ? ' — ' . $plan['name'] : '');
    $code    = 'SH-' . wp_date('ymd') . '-' . strtoupper(wp_generate_password(4, false));
    $post_id = wp_insert_post(array(
        'post_type'   => 'project_request',
        'post_status' => 'publish',
        'post_title'  => $name . ' — ' . $service,
    ), true);
    if (is_wp_error($post_id)) {
        return kmpr_shop_err('خطای داخلی در ثبت درخواست. لطفاً مستقیم تماس بگیرید.', 500);
    }
    $meta = array(
        'code'        => $code,
        'type'        => 'shop',
        'product_id'  => (int) $product['id'],
        'plan'        => $plan ? $plan['key'] : '',
        'plan_name'   => $plan ? $plan['name'] : '',
        'price_label' => $plan ? $plan['price_label'] : $product['price_label'],
        'user_id'     => $uid,
        'status'      => 'new',
        'name'        => $name,
        'phone'       => $phone,
        'email'       => $email,
        'telegram'    => $telegram,
        'channel'     => $channel,
        'message'     => $message,
        'source'      => $source,
        'service'     => $service,
        'features'    => array(),
        'addons'      => $addons,
    );
    foreach ($meta as $key => $value) {
        update_post_meta($post_id, '_kmpr_' . $key, $value);
    }
    if ($uid) {
        update_user_meta($uid, 'kmpr_phone', $phone);
    }

    $sent = kmpr_shop_notify($post_id, $meta, $product);
    update_post_meta($post_id, '_kmpr_tg_sent', $sent ? 1 : 0);
    do_action('kmpr_shop_request_created', $post_id, $meta, $product);

    return new WP_REST_Response(array(
        'ok'      => true,
        'code'    => $code,
        'track'   => kmpr_request_track_url($post_id),
        'message' => 'درخواست شما ثبت شد. به‌زودی با شما تماس می‌گیرم.',
    ), 201);
}

function kmpr_shop_notify($post_id, $m, $product)
{
    $e = function ($v) {
        return htmlspecialchars((string) $v, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    };
    kmpr_owner_news('request', 'سفارش تازه از ' . $m['name'], $product['title'] . ($m['plan_name'] ? ' · ' . $m['plan_name'] : ''), 'requests/' . (int) $post_id . '/', (string) $post_id);
    $channels = kmpr_shop_channels();
    $lines    = array();
    $lines[]  = '🛒 <b>سفارش جدید فروشگاه</b>  <code>' . $e($m['code']) . '</code>';
    $lines[]  = '';
    $lines[]  = '📦 محصول: <b>' . $e($product['title']) . '</b>';
    if ($m['plan_name']) {
        $lines[] = '🧾 پلن: <b>' . $e($m['plan_name']) . '</b>';
    }
    if (!empty($m['addons'])) {
        $lines[] = '🧩 افزودنی‌ها: ' . $e(implode('، ', (array) $m['addons']));
    }
    $lines[] = '💰 قیمت: ' . $e($m['price_label']);
    $lines[] = '';
    $lines[] = '👤 <b>' . $e($m['name']) . '</b>' . ($m['user_id'] ? ' (کاربر سایت)' : '');
    $lines[] = '📱 <code>' . $e($m['phone']) . '</code>';
    if ($m['email']) {
        $lines[] = '✉️ ' . $e($m['email']);
    }
    if ($m['telegram']) {
        $lines[] = '💬 @' . $e($m['telegram']);
    }
    $lines[] = '📞 ترجیح ارتباط: <b>' . $e($channels[$m['channel']] ?? $m['channel']) . '</b>';
    if ($m['message']) {
        $lines[] = '';
        $lines[] = '📝 <b>پیام:</b>';
        $lines[] = $e(mb_substr($m['message'], 0, 1500));
    }
    if ($m['source']) {
        $lines[] = '';
        $lines[] = '📍 ثبت از: ' . $e(urldecode($m['source']));
    }

    $edit    = admin_url('post.php?post=' . (int) $post_id . '&action=edit');
    $buttons = array(
        array(
            array('text' => '💬 واتساپ', 'url' => 'https://wa.me/98' . substr($m['phone'], 1)),
            array('text' => '🗂 مشاهده در پنل', 'url' => $edit),
        ),
        array(array('text' => '📦 صفحه محصول', 'url' => $product['url'])),
    );
    if ($m['telegram'] && preg_match('/^[A-Za-z0-9_]{5,32}$/', $m['telegram'])) {
        array_unshift($buttons[0], array('text' => '✈️ تلگرام', 'url' => 'https://t.me/' . $m['telegram']));
    }

    $sent = function_exists('kmpr_tg_token') && kmpr_tg_token() ? kmpr_tg_send(implode("\n", $lines), array_merge(kmpr_thread_buttons($post_id), $buttons)) : false;

    $to = get_option('kmpr_request_email', get_option('admin_email'));
    if ($to && (!function_exists('kmpr_request_email_needed') || kmpr_request_email_needed($sent))) {
        wp_mail(
            $to,
            ($sent ? '' : '[تلگرام ناموفق] ') . 'سفارش جدید فروشگاه ' . $m['code'] . ' — ' . $m['name'],
            wp_strip_all_tags(implode("\n", $lines)) . "\n\n" . $edit
        );
    }
    return $sent;
}

function kmpr_shop_rest_my_requests()
{
    $uid    = get_current_user_id();
    $labels = kmpr_shop_status_labels();
    $ids    = get_posts(array(
        'post_type' => 'project_request', 'post_status' => 'publish', 'posts_per_page' => 50, 'fields' => 'ids', 'no_found_rows' => true,
        'orderby' => 'date', 'order' => 'DESC',
        'meta_query' => array(
            array('key' => '_kmpr_type', 'value' => 'shop'),
            array('key' => '_kmpr_user_id', 'value' => $uid, 'type' => 'NUMERIC'),
        ),
    ));
    $out = array();
    foreach ($ids as $id) {
        $pid    = (int) get_post_meta($id, '_kmpr_product_id', true);
        $live   = $pid && get_post_status($pid) === 'publish';
        $status = (string) get_post_meta($id, '_kmpr_status', true) ?: 'new';
        $out[]  = array(
            'code'        => (string) get_post_meta($id, '_kmpr_code', true),
            'product'     => $live ? get_the_title($pid) : (string) get_post_meta($id, '_kmpr_service', true),
            'product_url' => $live ? (string) get_permalink($pid) : '',
            'plan'        => (string) get_post_meta($id, '_kmpr_plan_name', true),
            'status'      => $status,
            'status_label'=> $labels[$status] ?? (kmpr_request_options()['statuses'][$status]['label'] ?? $status),
            'date'        => function_exists('shamsi_date') ? shamsi_date('j F Y', (int) get_post_time('U', true, $id)) : get_the_date('', $id),
        );
    }
    return rest_ensure_response($out);
}

/* =========================================================================
 * Front: switch off → 404; archive query
 * ====================================================================== */

add_action('template_redirect', function () {
    if (!kmpr_shop_on() && (is_singular('shop_product') || is_post_type_archive('shop_product') || is_tax('shop_cat'))) {
        global $wp_query;
        $wp_query->set_404();
        status_header(404);
        nocache_headers();
    }
});

// Archive + category pages: catalogue order, 24 per page (templates use paginate_links()).
add_action('pre_get_posts', function ($q) {
    if (is_admin() || !$q->is_main_query()) {
        return;
    }
    if ($q->is_post_type_archive('shop_product') || $q->is_tax('shop_cat')) {
        $q->set('posts_per_page', 24);
        $q->set('orderby', array('menu_order' => 'ASC', 'date' => 'DESC'));
    }
});

require_once KMPR_INC . 'shop-admin.php';
require_once KMPR_INC . 'shop-schema.php';
require_once KMPR_INC . 'shop-roadmap.php';
