<?php
/**
 * Project Requests (Lead Manager)
 *
 * - Stores every project request as a private `project_request` post (nothing is lost if Telegram is down).
 * - Sends a rich notification to a Telegram chat via the official Bot API (+ email fallback).
 * - Public REST endpoint (no nonce: the pages are cached): honeypot, time-trap, per-IP rate limit, one id per request, strict sanitization.
 * - Admin: list columns, status workflow, detail meta box, dashboard widget, settings page with test button.
 *
 * Secrets: define KMPR_TG_BOT_TOKEN / KMPR_TG_CHAT_ID in wp-config.php (preferred),
 * or fill them in «تنظیمات > درخواست پروژه».
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* -------------------------------------------------------------------------
 * 1. Definitions (single source of truth, shared with the front-end form)
 * ---------------------------------------------------------------------- */

function kmpr_request_options()
{
    return array(
        'types' => array(
            'website'   => 'وب‌سایت شخصی / شرکتی',
            'ecommerce' => 'فروشگاه اینترنتی',
            'web_app'   => 'وب‌اپلیکیشن / پنل اختصاصی',
            'redesign'  => 'بازطراحی و افزایش سرعت',
            'seo'       => 'سئو تکنیکال و بهینه‌سازی',
            'consult'   => 'مشاوره و بررسی فنی',
            'shop'      => 'سفارش محصول (فروشگاه)', // only via kmpr/v1/shop-request (inc/shop.php), never the general form
        ),
        'features' => array(
            'design'   => 'طراحی UI/UX اختصاصی',
            'speed'    => 'سرعت بالا (Core Web Vitals)',
            'seo'      => 'سئو تکنیکال و اسکیما',
            'cms'      => 'پنل مدیریت محتوای ساده',
            'payment'  => 'درگاه پرداخت',
            'api'      => 'اتصال به API / CRM / حسابداری',
            'auth'     => 'ثبت‌نام و پنل کاربری',
            'multilang'=> 'چندزبانه',
            'ai'       => 'قابلیت‌های هوش مصنوعی',
            'support'  => 'پشتیبانی و نگهداری',
        ),
        'budgets' => array(
            'b1'      => 'کمتر از ۳۰ میلیون تومان',
            'b2'      => '۳۰ تا ۷۰ میلیون تومان',
            'b3'      => '۷۰ تا ۱۵۰ میلیون تومان',
            'b4'      => 'بیش از ۱۵۰ میلیون تومان',
            'unknown' => 'هنوز مشخص نیست',
        ),
        'timelines' => array(
            'urgent'  => 'فوری (کمتر از ۲ هفته)',
            'month'   => 'حدود یک ماه',
            'quarter' => 'یک تا سه ماه',
            'flex'    => 'انعطاف‌پذیر',
        ),
        'channels' => array(
            'telegram' => 'تلگرام',
            'whatsapp' => 'واتساپ',
            'call'     => 'تماس تلفنی',
            'email'    => 'ایمیل',
        ),
        'statuses' => array(
            'new'       => array('label' => 'جدید', 'color' => '#f59e0b'),
            'contacted' => array('label' => 'تماس گرفته شد', 'color' => '#38bdf8'),
            'proposal'  => array('label' => 'پیشنهاد ارسال شد', 'color' => '#a78bfa'),
            'invoiced'  => array('label' => 'پیش‌فاکتور ارسال شد', 'color' => '#a78bfa'), // shop purchase requests
            'won'       => array('label' => 'قرارداد بسته شد', 'color' => '#10b981'),
            'lost'      => array('label' => 'منتفی', 'color' => '#64748b'),
        ),
    );
}

/**
 * Contact URLs from ACF options with safe fallbacks (one place to change handles).
 */
function kmpr_contact_url($channel)
{
    $acf = function_exists('get_field') ? get_field($channel, 'option') : '';
    if ($acf) {
        return $acf;
    }
    $fallbacks = array(
        'telegram' => 'https://t.me/korosh_mpr',
        'whatsapp' => 'https://wa.me/989358088118',
    );
    return $fallbacks[$channel] ?? '';
}

/* -------------------------------------------------------------------------
 * 2. Post type
 * ---------------------------------------------------------------------- */

function kmpr_register_request_cpt()
{
    register_post_type('project_request', array(
        'labels' => array(
            'name'          => 'درخواست‌های پروژه',
            'singular_name' => 'درخواست پروژه',
            'menu_name'     => 'درخواست‌ها',
            'all_items'     => 'همه درخواست‌ها',
            'edit_item'     => 'جزئیات درخواست',
            'search_items'  => 'جستجوی درخواست‌ها',
            'not_found'     => 'هنوز درخواستی ثبت نشده است.',
        ),
        'public'              => false,
        'show_ui'             => true,
        'show_in_menu'        => true,
        'show_in_rest'        => false,
        'exclude_from_search' => true,
        'publicly_queryable'  => false,
        'menu_icon'           => 'dashicons-email-alt2',
        'menu_position'       => 4,
        'supports'            => array('title'),
        'capability_type'     => 'post',
        'capabilities'        => array('create_posts' => 'do_not_allow'),
        'map_meta_cap'        => true,
    ));
}
add_action('init', 'kmpr_register_request_cpt');

/* -------------------------------------------------------------------------
 * 3. Settings (token / chat id)
 * ---------------------------------------------------------------------- */

function kmpr_tg_token()
{
    return defined('KMPR_TG_BOT_TOKEN') ? KMPR_TG_BOT_TOKEN : (string) get_option('kmpr_tg_bot_token', '');
}

function kmpr_tg_chat_id()
{
    return defined('KMPR_TG_CHAT_ID') ? KMPR_TG_CHAT_ID : (string) get_option('kmpr_tg_chat_id', '');
}

// Settings page, test message, chat finder, relay + delivery log: inc/requests-settings.php

/* -------------------------------------------------------------------------
 * 4. Telegram transport
 * ---------------------------------------------------------------------- */

/** @param bool $always also when the owner gets his news in the panel instead (tests of the connection) */
function kmpr_tg_send($html, $buttons = array(), $always = false)
{
    if (!$always && kmpr_news_instead_of_telegram()) {
        return true;
    }
    $token   = kmpr_tg_token();
    $chat_id = kmpr_tg_chat_id();
    if (!$token || !$chat_id) {
        return false;
    }

    $body = array(
        'chat_id'                  => $chat_id,
        'text'                     => $html,
        'parse_mode'               => 'HTML',
        'disable_web_page_preview' => true,
    );
    if ($buttons) {
        $body['reply_markup'] = wp_json_encode(array('inline_keyboard' => $buttons));
    }

    $ctx      = mb_substr(trim(wp_strip_all_tags(strtok($html, "\n"))), 0, 60); // first line, for the delivery log
    $response = wp_remote_post(kmpr_tg_api_url('sendMessage', $token), kmpr_tg_http_args(array(
        'timeout' => 8,
        'body'    => $body,
    )));

    if (is_wp_error($response)) {
        error_log('[kmpr] Telegram error: ' . kmpr_tg_redact($response->get_error_message()));
        set_transient('kmpr_tg_last_error', kmpr_tg_redact($response->get_error_message()), HOUR_IN_SECONDS);
        kmpr_tg_log(false, $response->get_error_message(), $ctx);
        return false;
    }
    $code = wp_remote_retrieve_response_code($response);
    if ($code !== 200) {
        error_log('[kmpr] Telegram HTTP ' . $code . ': ' . wp_remote_retrieve_body($response));
        $err = json_decode(wp_remote_retrieve_body($response), true);
        $msg = 'HTTP ' . $code . ' — ' . (is_array($err) && !empty($err['description']) ? $err['description'] : '');
        set_transient('kmpr_tg_last_error', kmpr_tg_redact($msg), HOUR_IN_SECONDS);
        kmpr_tg_log(false, $msg, $ctx);
        return false;
    }
    kmpr_tg_log(true, '', $ctx);
    return true;
}

/* -------------------------------------------------------------------------
 * 5. REST endpoint
 * ---------------------------------------------------------------------- */

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/project-request', array(
        'methods'             => 'POST',
        'callback'            => 'kmpr_handle_project_request',
        'permission_callback' => '__return_true',
    ));
});

/**
 * Convert Persian/Arabic digits to Latin.
 */
function kmpr_latin_digits($value)
{
    return strtr((string) $value, array(
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
    ));
}

/**
 * Iranian mobile number as 09xxxxxxxxx: accepts +98 / 0098 / 98 / a missing 0, any digits and separators.
 */
function kmpr_request_phone($value)
{
    $digits = preg_replace('/\D+/', '', kmpr_latin_digits($value));
    return preg_replace('/^(?:0098|98|0)?0?(9\d{9})$/', '0$1', $digits);
}

function kmpr_request_error($message, $status = 400, $field = '')
{
    return new WP_REST_Response(array('ok' => false, 'message' => $message, 'field' => $field), $status);
}

function kmpr_handle_project_request(WP_REST_Request $request)
{
    $p    = $request->get_json_params() ?: $request->get_body_params();
    $opts = kmpr_request_options();

    // --- Anti-spam -------------------------------------------------------
    if (!empty($p['website_url_confirm'])) { // honeypot: silently accept, do nothing
        return new WP_REST_Response(array('ok' => true, 'code' => 'KM-' . strtoupper(wp_generate_password(6, false))), 200);
    }
    // The browser measures the time itself: a phone whose clock runs ahead must never be refused.
    if (isset($p['elapsed']) && (int) $p['elapsed'] < 2000) {
        return kmpr_request_error('ارسال بیش از حد سریع بود. لطفاً دوباره تلاش کنید.', 429);
    }
    // The same request sent again (slow line, second tap): answer with the code it already has.
    $rid     = preg_match('/^[A-Za-z0-9-]{16,40}$/', (string) ($p['rid'] ?? '')) ? (string) $p['rid'] : '';
    $rid_key = $rid ? 'kmpr_rq_id_' . md5($rid) : '';
    if ($rid_key && ($known = get_transient($rid_key))) {
        $id = kmpr_request_by_code($known);
        return new WP_REST_Response(array('ok' => true, 'code' => $known, 'track' => $id ? kmpr_request_track_url($id) : '', 'message' => 'درخواست شما ثبت شد.'), 200);
    }
    $ip_key = 'kmpr_rq_' . md5(($_SERVER['REMOTE_ADDR'] ?? '') . wp_salt('nonce'));
    $hits   = (int) get_transient($ip_key);
    if ($hits >= 4) {
        return kmpr_request_error('تعداد درخواست‌های شما زیاد است. لطفاً چند دقیقه دیگر تلاش کنید یا مستقیم پیام دهید.', 429);
    }

    // --- Sanitize & validate --------------------------------------------
    $type      = sanitize_key($p['type'] ?? '');
    $features  = array_values(array_intersect(array_map('sanitize_key', (array) ($p['features'] ?? array())), array_keys($opts['features'])));
    $budget    = sanitize_key($p['budget'] ?? '');
    $timeline  = sanitize_key($p['timeline'] ?? '');
    $channel   = sanitize_key($p['channel'] ?? '');
    $name      = sanitize_text_field(mb_substr($p['name'] ?? '', 0, 80));
    $phone     = kmpr_request_phone($p['phone'] ?? '');
    $email     = sanitize_email($p['email'] ?? '');
    $telegram  = ltrim(preg_replace('~^(https?://)?(t|telegram)\.me/~i', '', sanitize_text_field(mb_substr($p['telegram'] ?? '', 0, 60))), '@');
    $business  = sanitize_text_field(mb_substr($p['business'] ?? '', 0, 120));
    $reference = esc_url_raw(mb_substr($p['reference'] ?? '', 0, 300));
    $message   = sanitize_textarea_field(mb_substr($p['message'] ?? '', 0, 2000));
    $source    = esc_url_raw(mb_substr($p['source'] ?? '', 0, 300));
    $service   = sanitize_text_field(mb_substr($p['service'] ?? '', 0, 120));

    if (!isset($opts['types'][$type]) || $type === 'shop') { // shop orders have their own endpoint
        return kmpr_request_error('نوع پروژه را انتخاب کنید.', 422, 'type');
    }
    if (mb_strlen($name) < 2) {
        return kmpr_request_error('نام خود را وارد کنید.', 422, 'name');
    }
    if (!preg_match('/^09\d{9}$/', $phone)) {
        return kmpr_request_error('شماره موبایل معتبر نیست (مثال: ۰۹۱۲۱۲۳۴۵۶۷).', 422, 'phone');
    }
    if (!empty($p['email']) && !is_email($email)) {
        return kmpr_request_error('ایمیل معتبر نیست.', 422, 'email');
    }
    if (!isset($opts['budgets'][$budget])) {
        $budget = 'unknown';
    }
    if (!isset($opts['timelines'][$timeline])) {
        $timeline = 'flex';
    }
    if (!isset($opts['channels'][$channel])) {
        $channel = 'call';
    }
    if ($channel === 'email' && !$email) {
        return kmpr_request_error('برای ارتباط از طریق ایمیل، آدرس ایمیل را وارد کنید.', 422, 'email');
    }

    set_transient($ip_key, $hits + 1, 10 * MINUTE_IN_SECONDS);

    // --- Store -----------------------------------------------------------
    $code    = 'KM-' . wp_date('ymd') . '-' . strtoupper(wp_generate_password(4, false));
    if ($rid_key) {
        set_transient($rid_key, $code, HOUR_IN_SECONDS);
    }
    $post_id = wp_insert_post(array(
        'post_type'   => 'project_request',
        'post_status' => 'publish',
        'post_title'  => $name . ' — ' . $opts['types'][$type],
    ), true);

    if (is_wp_error($post_id)) {
        if ($rid_key) {
            delete_transient($rid_key);
        }
        return kmpr_request_error('خطای داخلی در ثبت درخواست. لطفاً مستقیم در تلگرام پیام دهید.', 500);
    }

    $meta = compact('code', 'type', 'features', 'budget', 'timeline', 'channel', 'name', 'phone', 'email', 'telegram', 'business', 'reference', 'message', 'source', 'service');
    $meta['status'] = 'new';
    foreach ($meta as $key => $value) {
        update_post_meta($post_id, '_kmpr_' . $key, $value);
    }

    // --- Notify ----------------------------------------------------------
    // After the answer is out: the request is stored, the visitor never waits for Telegram.
    add_action('shutdown', function () use ($post_id, $meta) {
        ignore_user_abort(true);
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
        $sent = kmpr_notify_request($post_id, $meta);
        update_post_meta($post_id, '_kmpr_tg_sent', $sent ? 1 : 0);
    }, 1);

    return new WP_REST_Response(array(
        'ok'      => true,
        'code'    => $code,
        'track'   => kmpr_request_track_url($post_id),
        'message' => 'درخواست شما ثبت شد.',
    ), 201);
}

function kmpr_notify_request($post_id, $m)
{
    $o   = kmpr_request_options();
    kmpr_owner_news('request', 'درخواست تازه از ' . $m['name'], ($o['types'][$m['type']] ?? '') . ' · ' . ($o['budgets'][$m['budget']] ?? ''), 'requests/' . (int) $post_id . '/', (string) $post_id);
    $e   = function ($v) {
        return htmlspecialchars((string) $v, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    };
    $feat = array_map(function ($f) use ($o) {
        return $o['features'][$f] ?? $f;
    }, (array) $m['features']);

    $lines   = array();
    $lines[] = '🚀 <b>درخواست پروژه جدید</b>  <code>' . $e($m['code']) . '</code>';
    $lines[] = '';
    $lines[] = '👤 <b>' . $e($m['name']) . '</b>' . ($m['business'] ? ' — ' . $e($m['business']) : '');
    $lines[] = '📱 <code>' . $e($m['phone']) . '</code>';
    if ($m['email']) {
        $lines[] = '✉️ ' . $e($m['email']);
    }
    if ($m['telegram']) {
        $lines[] = '💬 @' . $e($m['telegram']);
    }
    $lines[] = '📞 ترجیح ارتباط: <b>' . $e($o['channels'][$m['channel']]) . '</b>';
    $lines[] = '';
    $lines[] = '🧩 نوع پروژه: <b>' . $e($o['types'][$m['type']]) . '</b>';
    if ($m['service']) {
        $lines[] = '🛠 از صفحه خدمت: ' . $e($m['service']);
    }
    if ($feat) {
        $lines[] = '⚙️ امکانات: ' . $e(implode('، ', $feat));
    }
    $lines[] = '💰 بودجه: ' . $e($o['budgets'][$m['budget']]);
    $lines[] = '⏱ زمان‌بندی: ' . $e($o['timelines'][$m['timeline']]);
    if ($m['reference']) {
        $lines[] = '🔗 نمونه/سایت فعلی: ' . $e($m['reference']);
    }
    if ($m['message']) {
        $lines[] = '';
        $lines[] = '📝 <b>توضیحات:</b>';
        $lines[] = $e(mb_substr($m['message'], 0, 1500));
    }
    if ($m['source']) {
        $lines[] = '';
        $lines[] = '📍 ثبت از: ' . $e($m['source']);
    }

    $intl    = '98' . substr($m['phone'], 1);
    $buttons = array(array(
        array('text' => '💬 واتساپ', 'url' => 'https://wa.me/' . $intl),
        array('text' => '🗂 مشاهده در پنل', 'url' => admin_url('post.php?post=' . (int) $post_id . '&action=edit')),
    ));
    if ($m['telegram'] && preg_match('/^[A-Za-z0-9_]{5,32}$/', $m['telegram'])) {
        array_unshift($buttons[0], array('text' => '✈️ تلگرام', 'url' => 'https://t.me/' . $m['telegram']));
    }

    $sent = kmpr_tg_send(implode("\n", $lines), array_merge(kmpr_thread_buttons($post_id), $buttons));

    // Email fallback / archive copy.
    $to = get_option('kmpr_request_email', get_option('admin_email'));
    if ($to && kmpr_request_email_needed($sent)) {
        wp_mail(
            $to,
            ($sent ? '' : '[تلگرام ناموفق] ') . 'درخواست پروژه جدید ' . $m['code'] . ' — ' . $m['name'],
            wp_strip_all_tags(implode("\n", $lines)) . "\n\n" . admin_url('post.php?post=' . (int) $post_id . '&action=edit')
        );
    }

    return $sent;
}

/* -------------------------------------------------------------------------
 * 6. Admin UI
 * ---------------------------------------------------------------------- */

add_filter('manage_project_request_posts_columns', function () {
    return array(
        'cb'          => '<input type="checkbox" />',
        'title'       => 'مشتری / پروژه',
        'kmpr_code'   => 'کد پیگیری',
        'kmpr_phone'  => 'موبایل',
        'kmpr_budget' => 'بودجه / محصول',
        'kmpr_status' => 'وضعیت',
        'date'        => 'تاریخ',
    );
});

add_action('manage_project_request_posts_custom_column', function ($column, $post_id) {
    $o = kmpr_request_options();
    switch ($column) {
        case 'kmpr_code':
            echo '<code>' . esc_html(get_post_meta($post_id, '_kmpr_code', true)) . '</code>';
            if (!get_post_meta($post_id, '_kmpr_tg_sent', true)) {
                echo '<br><small style="color:#b91c1c">تلگرام ارسال نشد</small>';
            }
            break;
        case 'kmpr_phone':
            $phone = get_post_meta($post_id, '_kmpr_phone', true);
            echo '<a class="ltr" href="tel:' . esc_attr($phone) . '">' . esc_html($phone) . '</a>';
            break;
        case 'kmpr_budget':
            if (get_post_meta($post_id, '_kmpr_type', true) === 'shop') { // shop order: product + plan instead of a budget
                $pid  = (int) get_post_meta($post_id, '_kmpr_product_id', true);
                $plan = (string) get_post_meta($post_id, '_kmpr_plan_name', true);
                echo '🛒 ' . ($pid && get_post($pid) ? '<a href="' . esc_url(get_edit_post_link($pid)) . '">' . esc_html(get_the_title($pid)) . '</a>' : esc_html(get_post_meta($post_id, '_kmpr_service', true)));
                echo $plan ? '<br><small>' . esc_html($plan) . '</small>' : '';
                $addons = array_filter((array) get_post_meta($post_id, '_kmpr_addons', true));
                echo $addons ? '<br><small>🧩 ' . esc_html(implode('، ', $addons)) . '</small>' : '';
                break;
            }
            $b = get_post_meta($post_id, '_kmpr_budget', true);
            echo esc_html($o['budgets'][$b] ?? '—');
            break;
        case 'kmpr_status':
            $s  = get_post_meta($post_id, '_kmpr_status', true) ?: 'new';
            $st = $o['statuses'][$s] ?? $o['statuses']['new'];
            if (get_post_meta($post_id, '_kmpr_type', true) === 'shop' && function_exists('kmpr_shop_status_labels')) {
                $st['label'] = kmpr_shop_status_labels()[$s] ?? $st['label'];
            }
            printf('<span style="display:inline-block;padding:2px 10px;border-radius:999px;background:%1$s22;color:%1$s;font-weight:700">%2$s</span>', esc_attr($st['color']), esc_html($st['label']));
            break;
    }
}, 10, 2);

add_action('add_meta_boxes_project_request', function () {
    add_meta_box('kmpr_request_details', 'جزئیات درخواست', 'kmpr_request_details_box', 'project_request', 'normal', 'high');
    add_meta_box('kmpr_request_status', 'وضعیت پیگیری', 'kmpr_request_status_box', 'project_request', 'side', 'high');
});

function kmpr_request_details_box($post)
{
    $o   = kmpr_request_options();
    $get = function ($k) use ($post) {
        return get_post_meta($post->ID, '_kmpr_' . $k, true);
    };
    $features = array_map(function ($f) use ($o) {
        return $o['features'][$f] ?? $f;
    }, (array) $get('features'));
    $rows = array(
        'کد پیگیری'        => '<code>' . esc_html($get('code')) . '</code>',
        'نام'              => esc_html($get('name')),
        'کسب‌وکار'          => esc_html($get('business')),
        'موبایل'           => '<a href="tel:' . esc_attr($get('phone')) . '">' . esc_html($get('phone')) . '</a> · <a target="_blank" rel="noopener" href="https://wa.me/98' . esc_attr(substr($get('phone'), 1)) . '">واتساپ</a>',
        'ایمیل'            => $get('email') ? '<a href="mailto:' . esc_attr($get('email')) . '">' . esc_html($get('email')) . '</a>' : '—',
        'تلگرام'           => $get('telegram') ? '<a target="_blank" rel="noopener" href="https://t.me/' . esc_attr($get('telegram')) . '">@' . esc_html($get('telegram')) . '</a>' : '—',
        'ترجیح ارتباط'     => esc_html($o['channels'][$get('channel')] ?? '—'),
        'نوع پروژه'        => esc_html($o['types'][$get('type')] ?? '—'),
        'صفحه خدمت'        => esc_html($get('service') ?: '—'),
        'امکانات'          => esc_html($features ? implode('، ', $features) : '—'),
        'بودجه'            => esc_html($o['budgets'][$get('budget')] ?? '—'),
        'زمان‌بندی'         => esc_html($o['timelines'][$get('timeline')] ?? '—'),
        'سایت مرجع / فعلی' => $get('reference') ? '<a target="_blank" rel="noopener" href="' . esc_url($get('reference')) . '">' . esc_html($get('reference')) . '</a>' : '—',
        'توضیحات'          => nl2br(esc_html($get('message') ?: '—')),
        'ثبت از صفحه'      => $get('source') ? '<a target="_blank" href="' . esc_url($get('source')) . '">' . esc_html(urldecode($get('source'))) . '</a>' : '—',
    );
    if ($get('type') === 'shop') { // shop order: product / plan / price instead of the project brief
        $pid      = (int) $get('product_id');
        $uid      = (int) $get('user_id');
        $user     = $uid ? get_userdata($uid) : null;
        $channels = function_exists('kmpr_shop_channels') ? kmpr_shop_channels() : $o['channels'];
        $product  = $pid && get_post($pid)
            ? '<a href="' . esc_url(get_edit_post_link($pid)) . '"><b>' . esc_html(get_the_title($pid)) . '</b></a> · <a target="_blank" href="' . esc_url(get_permalink($pid)) . '">مشاهده</a>'
            : esc_html($get('service') ?: '—');
        unset($rows['کسب‌وکار'], $rows['صفحه خدمت'], $rows['امکانات'], $rows['بودجه'], $rows['زمان‌بندی'], $rows['سایت مرجع / فعلی']);
        $rows['ترجیح ارتباط'] = esc_html($channels[$get('channel')] ?? '—');
        $rows = array_slice($rows, 0, 2, true) + array(
            'محصول'      => $product,
            'پلن'        => esc_html($get('plan_name') ?: '—'),
            'افزودنی‌ها'  => esc_html(array_filter((array) $get('addons')) ? implode('، ', array_filter((array) $get('addons'))) : '—'),
            'قیمت'       => esc_html($get('price_label') ?: '—'),
            'حساب کاربری' => $user ? '<a href="' . esc_url(get_edit_user_link($uid)) . '">' . esc_html($user->display_name) . '</a>' : 'مهمان',
        ) + array_slice($rows, 2, null, true);
    }
    echo '<table class="widefat striped"><tbody>';
    foreach ($rows as $label => $value) {
        echo '<tr><th style="width:160px">' . esc_html($label) . '</th><td>' . $value . '</td></tr>'; // values escaped above
    }
    echo '</tbody></table>';
}

function kmpr_request_status_box($post)
{
    $o       = kmpr_request_options();
    $current = get_post_meta($post->ID, '_kmpr_status', true) ?: 'new';
    wp_nonce_field('kmpr_request_status', 'kmpr_request_status_nonce');
    echo '<select name="kmpr_status" style="width:100%">';
    foreach (kmpr_request_statuses_for($post->ID) as $key => $label) {
        printf('<option value="%s"%s>%s</option>', esc_attr($key), selected($current, $key, false), esc_html($label));
    }
    echo '</select>';
    echo '<p><label for="kmpr_note">یادداشت داخلی</label><textarea id="kmpr_note" name="kmpr_note" rows="5" style="width:100%">' . esc_textarea(get_post_meta($post->ID, '_kmpr_note', true)) . '</textarea></p>';
}

add_action('save_post_project_request', function ($post_id) {
    if (!isset($_POST['kmpr_request_status_nonce']) || !wp_verify_nonce($_POST['kmpr_request_status_nonce'], 'kmpr_request_status')) {
        return;
    }
    if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE || !current_user_can('edit_post', $post_id)) {
        return;
    }
    $status = sanitize_key($_POST['kmpr_status'] ?? 'new');
    if (isset(kmpr_request_statuses_for($post_id)[$status])) {
        update_post_meta($post_id, '_kmpr_status', $status);
    }
    update_post_meta($post_id, '_kmpr_note', sanitize_textarea_field($_POST['kmpr_note'] ?? ''));
});

/** Status choices [key => label] for one request: shop orders use the shop workflow, others skip «invoiced». */
function kmpr_request_statuses_for($post_id)
{
    $out = array();
    if (get_post_meta($post_id, '_kmpr_type', true) === 'shop' && function_exists('kmpr_shop_status_labels')) {
        return kmpr_shop_status_labels();
    }
    foreach (kmpr_request_options()['statuses'] as $key => $st) {
        if ($key !== 'invoiced') {
            $out[$key] = $st['label'];
        }
    }
    return $out;
}

// List filters: ?kmpr_type=shop (e.g. «فروشگاه › درخواست‌های خرید») and ?kmpr_product=<id>.
add_action('restrict_manage_posts', function ($post_type) {
    if ($post_type !== 'project_request') {
        return;
    }
    $cur = sanitize_key($_GET['kmpr_type'] ?? '');
    echo '<label class="screen-reader-text" for="kmpr_type_filter">نوع درخواست</label><select name="kmpr_type" id="kmpr_type_filter"><option value="">همه انواع</option>';
    foreach (kmpr_request_options()['types'] as $key => $label) {
        printf('<option value="%s"%s>%s</option>', esc_attr($key), selected($cur, $key, false), esc_html($label));
    }
    echo '</select>';
    if (!empty($_GET['kmpr_product'])) {
        echo '<input type="hidden" name="kmpr_product" value="' . (int) $_GET['kmpr_product'] . '">';
    }
});

add_action('pre_get_posts', function ($q) {
    if (!is_admin() || !$q->is_main_query() || $q->get('post_type') !== 'project_request') {
        return;
    }
    $mq   = (array) $q->get('meta_query');
    $type = sanitize_key($_GET['kmpr_type'] ?? '');
    if ($type !== '' && isset(kmpr_request_options()['types'][$type])) {
        $mq[] = array('key' => '_kmpr_type', 'value' => $type);
    }
    if (!empty($_GET['kmpr_product'])) {
        $mq[] = array('key' => '_kmpr_product_id', 'value' => (int) $_GET['kmpr_product'], 'type' => 'NUMERIC');
    }
    if (count($mq) > count((array) $q->get('meta_query'))) {
        $q->set('meta_query', $mq);
    }
});

// Badge with the number of new requests in the admin menu.
add_action('admin_menu', function () {
    global $menu;
    $count = (int) (new WP_Query(array(
        'post_type'      => 'project_request',
        'post_status'    => 'publish',
        'meta_key'       => '_kmpr_status',
        'meta_value'     => 'new',
        'fields'         => 'ids',
        'posts_per_page' => 99,
        'no_found_rows'  => true,
    )))->post_count;
    if (!$count || !is_array($menu)) {
        return;
    }
    foreach ($menu as $i => $item) {
        if (($item[2] ?? '') === 'edit.php?post_type=project_request') {
            $menu[$i][0] .= ' <span class="awaiting-mod"><span class="pending-count">' . $count . '</span></span>';
            break;
        }
    }
}, 99);

// Dashboard widget.
add_action('wp_dashboard_setup', function () {
    wp_add_dashboard_widget('kmpr_requests_widget', 'آخرین درخواست‌های پروژه', function () {
        $o = kmpr_request_options();
        $q = new WP_Query(array('post_type' => 'project_request', 'posts_per_page' => 6, 'no_found_rows' => true));
        if (!$q->have_posts()) {
            echo '<p>هنوز درخواستی ثبت نشده است.</p>';
        }
        if (!kmpr_tg_token() || !kmpr_tg_chat_id()) {
            echo '<p style="color:#b45309">اعلان تلگرام هنوز تنظیم نشده است. <a href="' . esc_url(admin_url('edit.php?post_type=project_request&page=kmpr-requests-settings')) . '">تنظیم کنید</a></p>';
        }
        echo '<ul>';
        while ($q->have_posts()) {
            $q->the_post();
            $s = get_post_meta(get_the_ID(), '_kmpr_status', true) ?: 'new';
            printf(
                '<li><a href="%s">%s</a> <small style="color:%s">● %s</small> <small>%s</small></li>',
                esc_url(get_edit_post_link()),
                esc_html(get_the_title()),
                esc_attr($o['statuses'][$s]['color']),
                esc_html($o['statuses'][$s]['label']),
                esc_html(human_time_diff(get_the_time('U')) . ' پیش')
            );
        }
        wp_reset_postdata();
        echo '</ul>';
    });
});
