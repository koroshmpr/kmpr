<?php
/**
 * Owner notifications — Telegram transport helpers + the «تنظیمات تلگرام» admin page.
 *
 * - Bot token is never printed back into the page (masked; empty field = keep the saved token).
 * - Chat finder: reads the bot's recent chats (getUpdates) so the owner can pick a chat instead of hunting for an ID.
 * - Optional relay (same Cloudflare Worker as Gilda's channels: /bot<token>/<method> + X-Relay-Secret) for hosts that
 *   can't reach api.telegram.org.
 * - Delivery log (last 15 sends) + e-mail copy mode (always / only when Telegram fails / off).
 *
 * Secrets in wp-config.php win: KMPR_TG_BOT_TOKEN, KMPR_TG_CHAT_ID.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* -------------------------------------------------------------------------
 * Transport helpers (used by kmpr_tg_send() in inc/project-requests.php)
 * ---------------------------------------------------------------------- */

function kmpr_tg_api_base()
{
    $base = trim((string) get_option('kmpr_tg_api_base', ''));
    return $base ? untrailingslashit($base) : 'https://api.telegram.org';
}

function kmpr_tg_api_url($method, $token = null)
{
    return kmpr_tg_api_base() . '/bot' . ($token ?? kmpr_tg_token()) . '/' . $method;
}

/** wp_remote_* args with the relay secret header when a relay is configured. */
function kmpr_tg_http_args($args = array())
{
    $secret = (string) get_option('kmpr_tg_relay_secret', '');
    if ($secret !== '' && kmpr_tg_api_base() !== 'https://api.telegram.org') {
        $args['headers'] = array_merge($args['headers'] ?? array(), array('X-Relay-Secret' => $secret));
    }
    return $args;
}

/** Remove secrets from any text before it is logged or shown. */
function kmpr_tg_redact($text)
{
    foreach (array_filter(array(kmpr_tg_token(), (string) get_option('kmpr_tg_relay_secret', ''))) as $secret) {
        $text = str_replace($secret, '***', (string) $text);
    }
    return $text;
}

/** Keeps the last 15 deliveries: [{t, ok, ctx, msg}]. */
function kmpr_tg_log($ok, $msg = '', $ctx = '')
{
    $log   = (array) get_option('kmpr_tg_log', array());
    array_unshift($log, array('t' => time(), 'ok' => (bool) $ok, 'ctx' => mb_substr((string) $ctx, 0, 60), 'msg' => mb_substr(kmpr_tg_redact($msg), 0, 240)));
    update_option('kmpr_tg_log', array_slice($log, 0, 15), false);
}

/** 'always' | 'fail' | 'off' — when request notifications are also e-mailed. */
function kmpr_request_email_mode()
{
    $mode = (string) get_option('kmpr_request_email_mode', 'always');
    return in_array($mode, array('always', 'fail', 'off'), true) ? $mode : 'always';
}

/** Should a notification also go out by e-mail, given whether Telegram succeeded? */
function kmpr_request_email_needed($tg_sent)
{
    $mode = kmpr_request_email_mode();
    return $mode === 'always' || ($mode === 'fail' && !$tg_sent);
}

function kmpr_tg_mask($value)
{
    $value = (string) $value;
    return $value === '' ? '' : str_repeat('•', 8) . substr($value, -4);
}

/* -------------------------------------------------------------------------
 * Settings
 * ---------------------------------------------------------------------- */

add_action('admin_init', function () {
    $keep = function ($option, $clean) {
        return function ($value) use ($option, $clean) {
            $value = trim((string) $value);
            if ($value === '') {
                return get_option($option, ''); // empty field = keep the saved secret
            }
            return $value === '-' ? '' : $clean($value); // «-» clears it
        };
    };
    register_setting('kmpr_requests', 'kmpr_tg_bot_token', array('sanitize_callback' => $keep('kmpr_tg_bot_token', function ($v) {
        return preg_replace('/[^A-Za-z0-9:_-]/', '', $v);
    })));
    register_setting('kmpr_requests', 'kmpr_tg_relay_secret', array('sanitize_callback' => $keep('kmpr_tg_relay_secret', 'sanitize_text_field')));
    register_setting('kmpr_requests', 'kmpr_tg_chat_id', array('sanitize_callback' => function ($v) {
        $v = trim(sanitize_text_field((string) $v));
        return preg_match('/^(-?\d{5,20}|@[A-Za-z0-9_]{5,32})$/', $v) ? $v : ($v === '' ? '' : get_option('kmpr_tg_chat_id', ''));
    }));
    register_setting('kmpr_requests', 'kmpr_tg_api_base', array('sanitize_callback' => function ($v) {
        $v = esc_url_raw(trim((string) $v), array('https'));
        return untrailingslashit($v) === 'https://api.telegram.org' ? '' : $v;
    }));
    register_setting('kmpr_requests', 'kmpr_request_email', array('sanitize_callback' => 'sanitize_email'));
    register_setting('kmpr_requests', 'kmpr_request_email_mode', array('sanitize_callback' => function ($v) {
        return in_array($v, array('always', 'fail', 'off'), true) ? $v : 'always';
    }));
});

add_action('admin_menu', function () {
    add_submenu_page('edit.php?post_type=project_request', 'تنظیمات اعلان تلگرام', 'تنظیمات تلگرام', 'manage_options', 'kmpr-requests-settings', 'kmpr_tg_settings_page');
});

function kmpr_tg_settings_url($args = array())
{
    return add_query_arg(array_merge(array('post_type' => 'project_request', 'page' => 'kmpr-requests-settings'), $args), admin_url('edit.php'));
}

/* -------------------------------------------------------------------------
 * Actions: test message, find chats, use a chat
 * ---------------------------------------------------------------------- */

add_action('admin_post_kmpr_tg_test', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_tg_test')) {
        wp_die('دسترسی غیرمجاز');
    }
    $ok = kmpr_tg_send("✅ <b>اتصال برقرار است</b>\nاعلان‌های " . esc_html(wp_parse_url(home_url(), PHP_URL_HOST)) . ' (درخواست پروژه، خرید فروشگاه و نقشه راه محصولات) به این چت می‌رسد.', array(), true);
    wp_safe_redirect(kmpr_tg_settings_url(array('kmpr_test' => $ok ? 'ok' : 'fail')));
    exit;
});

add_action('admin_post_kmpr_tg_find_chats', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_tg_find_chats')) {
        wp_die('دسترسی غیرمجاز');
    }
    $chats = array();
    $error = '';
    if (!kmpr_tg_token()) {
        $error = 'اول توکن ربات را ذخیره کنید.';
    } else {
        $res = wp_remote_get(kmpr_tg_api_url('getUpdates') . '?limit=100&allowed_updates=' . rawurlencode('["message","channel_post","my_chat_member"]'), kmpr_tg_http_args(array('timeout' => 10)));
        $data = is_wp_error($res) ? null : json_decode(wp_remote_retrieve_body($res), true);
        if (is_wp_error($res)) {
            $error = kmpr_tg_redact($res->get_error_message());
        } elseif (empty($data['ok'])) {
            $error = kmpr_tg_redact($data['description'] ?? ('HTTP ' . wp_remote_retrieve_response_code($res)));
            if (stripos($error, 'webhook') !== false) {
                $error .= ' — این ربات وب‌هوک فعال دارد؛ Chat ID را دستی وارد کنید.';
            }
        } else {
            foreach ((array) $data['result'] as $u) {
                foreach (array('message', 'channel_post', 'my_chat_member') as $k) {
                    $c = $u[$k]['chat'] ?? null;
                    if ($c && isset($c['id'])) {
                        $chats[(string) $c['id']] = array(
                            'id'    => (string) $c['id'],
                            'type'  => (string) ($c['type'] ?? ''),
                            'title' => (string) ($c['title'] ?? trim(($c['first_name'] ?? '') . ' ' . ($c['last_name'] ?? '')) ?: ($c['username'] ?? '')),
                        );
                    }
                }
            }
            if (!$chats) {
                $error = 'چتی پیدا نشد. به ربات «سلام» بدهید (یا در گروه/کانال پیامی بفرستید) و دوباره امتحان کنید.';
            }
        }
    }
    set_transient('kmpr_tg_found_chats_' . get_current_user_id(), array('chats' => array_values($chats), 'error' => $error), 10 * MINUTE_IN_SECONDS);
    wp_safe_redirect(kmpr_tg_settings_url(array('kmpr_found' => 1)) . '#kmpr-tg-chat');
    exit;
});

add_action('admin_post_kmpr_tg_use_chat', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_tg_use_chat')) {
        wp_die('دسترسی غیرمجاز');
    }
    $id = isset($_POST['chat_id']) ? sanitize_text_field(wp_unslash($_POST['chat_id'])) : '';
    if (preg_match('/^-?\d{5,20}$/', $id) && !defined('KMPR_TG_CHAT_ID')) {
        update_option('kmpr_tg_chat_id', $id);
    }
    delete_transient('kmpr_tg_found_chats_' . get_current_user_id());
    wp_safe_redirect(kmpr_tg_settings_url(array('settings-updated' => 'true')));
    exit;
});

/* -------------------------------------------------------------------------
 * Page
 * ---------------------------------------------------------------------- */

/** Requests created since $ts, optionally of one `_kmpr_type`. */
function kmpr_tg_count_requests($since, $type = '')
{
    $args = array('post_type' => 'project_request', 'post_status' => 'publish', 'fields' => 'ids', 'posts_per_page' => -1, 'no_found_rows' => true, 'date_query' => array(array('after' => gmdate('Y-m-d H:i:s', $since), 'column' => 'post_date_gmt')));
    if ($type) {
        $args['meta_query'] = array(array('key' => '_kmpr_type', 'value' => $type));
    }
    return count(get_posts($args));
}

function kmpr_tg_settings_page()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $token        = kmpr_tg_token();
    $chat         = kmpr_tg_chat_id();
    $token_locked = defined('KMPR_TG_BOT_TOKEN');
    $chat_locked  = defined('KMPR_TG_CHAT_ID');
    $test         = isset($_GET['kmpr_test']) ? sanitize_key($_GET['kmpr_test']) : '';
    $found        = isset($_GET['kmpr_found']) ? get_transient('kmpr_tg_found_chats_' . get_current_user_id()) : false;
    $log          = (array) get_option('kmpr_tg_log', array());
    $last         = $log[0] ?? null;
    $last_err     = get_transient('kmpr_tg_last_error');
    $relay        = kmpr_tg_api_base() !== 'https://api.telegram.org';
    $mode         = kmpr_request_email_mode();
    $email        = get_option('kmpr_request_email', get_option('admin_email'));
    $ready        = $token && $chat;
    $week         = time() - WEEK_IN_SECONDS;
    $fa           = function ($n) {
        $n = (string) (int) $n;
        return function_exists('kmpr_fa_num') ? (kmpr_fa_num($n) ?: '۰') : $n;
    };
    $when         = function ($t) {
        return function_exists('kmpr_panel_when') ? kmpr_panel_when($t) : wp_date('Y/m/d H:i', $t);
    };
    $state = !$ready ? array('warn', 'تنظیم نشده', 'توکن ربات و چت مقصد را وارد کنید.')
        : ($last && !$last['ok'] ? array('bad', 'خطا در آخرین ارسال', $last['msg'])
        : ($last ? array('ok', 'متصل', 'آخرین ارسال موفق: ' . $when($last['t'])) : array('idle', 'آماده', 'هنوز پیامی ارسال نشده؛ پیام آزمایشی بفرستید.')));
    $events = array(
        array('🚀', 'درخواست پروژه', 'فرم «درخواست پروژه» و صفحه خدمات', $fa(kmpr_tg_count_requests($week)) . ' در ۷ روز اخیر'),
        array('🛒', 'درخواست خرید فروشگاه', 'دکمه «ثبت درخواست خرید» صفحه محصولات', function_exists('kmpr_shop_on') && kmpr_shop_on() ? $fa(kmpr_tg_count_requests($week, 'shop')) . ' در ۷ روز اخیر' : 'فروشگاه خاموش است'),
        array('🧭', 'نقشه راه محصولات', 'تغییرات مهم و خلاصه هفتگی شنبه‌ها', function_exists('kmpr_shop_on') && kmpr_shop_on() ? 'فعال' : 'فروشگاه خاموش است'),
    );
    ?>
    <div class="wrap kmpr-tg">
        <style>
            .kmpr-tg{--c-bg:#fff;--c-b:#e2e8f0;--c-t:#0f172a;--c-m:#475569;--c-a:#2563eb;--r:14px;max-width:1240px}
            .kmpr-tg *{box-sizing:border-box}
            .kmpr-tg h1.kt-title{display:flex;align-items:center;gap:12px;font-size:24px;font-weight:800;margin:8px 0 4px;padding:0}
            .kmpr-tg .kt-sub{color:var(--c-m);margin:0 0 20px;font-size:14px}
            .kt-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px}
            .kt-stat{background:var(--c-bg);border:1px solid var(--c-b);border-radius:var(--r);padding:16px 18px;display:flex;gap:14px;align-items:flex-start;min-width:0}
            .kt-stat .ic{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;font-size:20px;flex-shrink:0;background:#f1f5f9}
            .kt-stat b{display:block;font-size:13px;color:var(--c-m);font-weight:600;margin-bottom:4px}
            .kt-stat span{display:block;font-size:15px;font-weight:700;color:var(--c-t);overflow-wrap:anywhere}
            .kt-stat small{display:block;color:var(--c-m);margin-top:4px;font-size:12px;overflow-wrap:anywhere}
            .kt-pill{font-style:normal;display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700;white-space:nowrap}
            .kt-pill:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor}
            .kt-pill.ok{background:#dcfce7;color:#15803d}.kt-pill.bad{background:#fee2e2;color:#b91c1c}.kt-pill.warn{background:#fef3c7;color:#b45309}.kt-pill.idle{background:#e0e7ff;color:#4338ca}
            .kt-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:18px;align-items:start}
            .kt-card{background:var(--c-bg);border:1px solid var(--c-b);border-radius:var(--r);padding:22px;margin-bottom:18px}
            .kt-card h2{font-size:16px;font-weight:800;margin:0 0 4px;display:flex;align-items:center;gap:8px}
            .kt-card .kt-h-sub{color:var(--c-m);margin:0 0 18px;font-size:13px}
            .kt-field{margin-bottom:18px}
            .kt-field>label{display:flex;align-items:center;justify-content:space-between;gap:8px;font-weight:700;margin-bottom:6px;color:var(--c-t)}
            .kt-field input[type=text],.kt-field input[type=password],.kt-field input[type=email],.kt-field input[type=url]{width:100%;max-width:none;height:42px;border-radius:10px;border:1px solid #cbd5e1;padding:0 12px;font-size:14px}
            .kt-field input:focus{border-color:var(--c-a);box-shadow:0 0 0 3px rgba(37,99,235,.15);outline:0}
            .kt-field .desc{color:var(--c-m);font-size:12px;margin-top:6px;line-height:1.8}
            .kt-row{display:flex;gap:8px;align-items:center}.kt-row>input{flex:1}
            .kt-lock{display:flex;align-items:center;gap:8px;height:42px;padding:0 12px;border-radius:10px;background:#f8fafc;border:1px dashed #cbd5e1;color:var(--c-m);font-size:13px}
            .kt-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:42px;padding:0 18px;border-radius:10px;font-weight:700;font-size:13px;white-space:nowrap;cursor:pointer;border:1px solid transparent;text-decoration:none;line-height:1}
            .kt-btn.primary{background:var(--c-a);color:#fff}.kt-btn.primary:hover{background:#1d4ed8;color:#fff}
            .kt-btn.ghost{background:#fff;color:var(--c-t);border-color:#cbd5e1}.kt-btn.ghost:hover{border-color:var(--c-a);color:var(--c-a)}
            .kt-btn.soft{background:#eff6ff;color:#1d4ed8}.kt-btn.soft:hover{background:#dbeafe}
            .kt-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;border-top:1px solid var(--c-b);padding-top:18px;margin-top:6px}
            .kt-modes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
            .kt-modes label{display:flex;gap:8px;align-items:flex-start;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;cursor:pointer;font-size:13px;min-height:44px}
            .kt-modes label:has(input:checked){border-color:var(--c-a);background:#eff6ff}
            .kt-modes small{display:block;color:var(--c-m);font-size:11px;margin-top:2px}
            .kt-card details{border:1px solid var(--c-b);border-radius:10px;padding:0 14px;margin-bottom:18px}
            .kt-card details summary{cursor:pointer;font-weight:700;padding:12px 0;list-style:none}
            .kt-card details summary::-webkit-details-marker{display:none}
            .kt-card details summary:after{content:"▾";float:left;color:var(--c-m)}
            .kt-card details[open] summary:after{content:"▴"}
            .kt-chats{display:grid;gap:8px;margin-top:10px}
            .kt-chat{display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid var(--c-b);border-radius:10px;padding:8px 12px}
            .kt-chat b{display:block}.kt-chat code{font-size:12px}
            .kt-steps{counter-reset:s;list-style:none;margin:0;padding:0}
            .kt-steps li{counter-increment:s;position:relative;padding:0 40px 16px 0;line-height:1.9;font-size:13px;color:var(--c-m)}
            .kt-steps li:before{content:counter(s);position:absolute;right:0;top:0;width:28px;height:28px;border-radius:50%;background:#eff6ff;color:#1d4ed8;font-weight:800;display:grid;place-items:center}
            .kt-steps li:not(:last-child):after{content:"";position:absolute;right:13px;top:32px;bottom:4px;width:2px;background:#e2e8f0}
            .kt-steps b{color:var(--c-t)}
            .kt-events{display:grid;gap:10px}
            .kt-event{display:flex;gap:12px;align-items:center;border:1px solid var(--c-b);border-radius:12px;padding:10px 12px}
            .kt-event .ic{font-size:20px;width:36px;text-align:center;flex-shrink:0}
            .kt-event b{display:block;font-size:13px}.kt-event small{color:var(--c-m);font-size:12px}
            .kt-event .n{margin-inline-start:auto;font-size:12px;color:var(--c-m);white-space:nowrap}
            .kt-log{width:100%;border-collapse:collapse;font-size:12px}
            .kt-log td{padding:8px 6px;border-top:1px solid var(--c-b);vertical-align:top}
            .kt-log td:first-child{white-space:nowrap;color:var(--c-m)}
            .kt-empty{color:var(--c-m);font-size:13px;text-align:center;padding:14px;border:1px dashed var(--c-b);border-radius:10px}
            .kmpr-tg code{direction:ltr;unicode-bidi:isolate;background:#f1f5f9;border-radius:6px;padding:2px 6px}
            @media (max-width:1100px){.kt-grid{grid-template-columns:1fr}}
            @media (max-width:782px){.kt-strip,.kt-modes{grid-template-columns:1fr}.kt-card{padding:16px}.kt-row{flex-wrap:wrap}.kt-row>.kt-btn{width:100%}}
        </style>

        <h1 class="kt-title"><svg width="30" height="30" viewBox="0 0 24 24" fill="#229ED9" class="shrink-0" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12s5.37 12 12 12 12-5.37 12-12S18.63 0 12 0Zm5.89 8.22-1.97 9.28c-.15.66-.54.82-1.09.51l-3-2.21-1.45 1.39c-.16.16-.3.3-.61.3l.21-3.05 5.56-5.02c.24-.21-.05-.33-.37-.12l-6.87 4.33-2.96-.92c-.64-.2-.66-.64.14-.95l11.57-4.46c.54-.19 1.01.13.84.95Z"/></svg>اعلان‌های تلگرام</h1>
        <p class="kt-sub">درخواست‌های پروژه، خرید از فروشگاه و تغییرات محصولات همان لحظه در تلگرام شما. اگر تلگرام در دسترس نبود، ایمیل جایگزین می‌شود.</p>

        <?php settings_errors(); ?>
        <?php if ($test === 'ok') : ?>
            <div class="notice notice-success is-dismissible"><p>پیام آزمایشی ارسال شد. تلگرام را نگاه کنید.</p></div>
        <?php elseif ($test) : ?>
            <div class="notice notice-error is-dismissible"><p><strong>ارسال ناموفق بود.</strong> توکن، چت مقصد و اینکه ربات را Start کرده‌اید (یا در گروه/کانال ادمین است) را بررسی کنید.<?php if ($last_err) : ?><br>پاسخ تلگرام: <code><?= esc_html(kmpr_tg_redact($last_err)); ?></code><?php endif; ?></p></div>
        <?php endif; ?>

        <div class="kt-strip">
            <div class="kt-stat"><span class="ic">📡</span><div><b>وضعیت اتصال</b><span><i class="kt-pill <?= esc_attr($state[0]); ?>"><?= esc_html($state[1]); ?></i></span><small><?= esc_html($state[2]); ?></small></div></div>
            <div class="kt-stat"><span class="ic">💬</span><div><b>چت مقصد</b><span><?= $chat ? '<code>' . esc_html($chat) . '</code>' : '—'; ?></span><small><?= $relay ? 'ارسال از طریق رله' : 'ارسال مستقیم به api.telegram.org'; ?></small></div></div>
            <div class="kt-stat"><span class="ic">✉️</span><div><b>ایمیل جایگزین</b><span><?= esc_html($email ?: '—'); ?></span><small><?= esc_html(array('always' => 'نسخه ایمیلی همه اعلان‌ها', 'fail' => 'فقط وقتی تلگرام ناموفق باشد', 'off' => 'خاموش')[$mode]); ?></small></div></div>
        </div>

        <div class="kt-grid">
            <div>
                <form method="post" action="options.php" class="kt-card" autocomplete="off">
                    <?php settings_fields('kmpr_requests'); ?>
                    <h2>⚙️ اتصال ربات</h2>
                    <p class="kt-h-sub">یک ربات تلگرام بسازید و چتی را که اعلان‌ها باید به آن برسند انتخاب کنید.</p>

                    <div class="kt-field">
                        <label for="kmpr_tg_bot_token">توکن ربات <?php if ($token) : ?><i class="kt-pill ok">ذخیره شده</i><?php endif; ?></label>
                        <?php if ($token_locked) : ?>
                            <div class="kt-lock">🔒 در <code>wp-config.php</code> تعریف شده (<code><?= esc_html(kmpr_tg_mask($token)); ?></code>)</div>
                        <?php else : ?>
                            <input type="password" class="ltr" dir="ltr" id="kmpr_tg_bot_token" name="kmpr_tg_bot_token" value="" placeholder="<?= esc_attr($token ? kmpr_tg_mask($token) . ' — برای تغییر، توکن تازه را وارد کنید' : '123456789:AA…'); ?>" spellcheck="false">
                            <p class="desc">توکن هیچ‌وقت در صفحه نمایش داده نمی‌شود. خالی بگذارید تا همان توکن قبلی بماند؛ برای حذف «-» وارد کنید. امن‌تر: <code>KMPR_TG_BOT_TOKEN</code> در wp-config.php.</p>
                        <?php endif; ?>
                    </div>

                    <div class="kt-field" id="kmpr-tg-chat">
                        <label for="kmpr_tg_chat_id">چت مقصد (Chat ID)</label>
                        <?php if ($chat_locked) : ?>
                            <div class="kt-lock">🔒 در <code>wp-config.php</code> تعریف شده (<code><?= esc_html($chat); ?></code>)</div>
                        <?php else : ?>
                            <div class="kt-row">
                                <input type="text" class="ltr" dir="ltr" id="kmpr_tg_chat_id" name="kmpr_tg_chat_id" value="<?= esc_attr(get_option('kmpr_tg_chat_id')); ?>" placeholder="-100… یا 12345678" spellcheck="false">
                                <?php if ($token) : ?>
                                    <button type="submit" form="kmpr-tg-find" class="kt-btn soft">🔎 پیدا کردن خودکار</button>
                                <?php endif; ?>
                            </div>
                            <p class="desc">چت شخصی شما، یک گروه یا کانال (آیدی گروه و کانال با <code>-100</code> شروع می‌شود). برای پیدا کردن خودکار، اول به ربات «سلام» بدهید یا آن را به گروه/کانال اضافه کنید.</p>
                            <?php if (is_array($found)) : ?>
                                <?php if ($found['error']) : ?>
                                    <div class="notice notice-warning inline"><p><?= esc_html($found['error']); ?></p></div>
                                <?php else : ?>
                                    <div class="kt-chats">
                                        <?php foreach ($found['chats'] as $c) : ?>
                                            <div class="kt-chat">
                                                <div><b><?= esc_html($c['title'] ?: 'بدون نام'); ?></b><small><?= esc_html(array('private' => 'چت شخصی', 'group' => 'گروه', 'supergroup' => 'گروه', 'channel' => 'کانال')[$c['type']] ?? $c['type']); ?> · <code><?= esc_html($c['id']); ?></code></small></div>
                                                <button type="submit" form="kmpr-tg-use-<?= esc_attr(md5($c['id'])); ?>" class="kt-btn ghost">انتخاب</button>
                                            </div>
                                        <?php endforeach; ?>
                                    </div>
                                <?php endif; ?>
                            <?php endif; ?>
                        <?php endif; ?>
                    </div>

                    <details <?= $relay ? 'open' : ''; ?>>
                        <summary>🌐 رله (وقتی هاست به تلگرام دسترسی ندارد)</summary>
                        <div class="kt-field">
                            <label for="kmpr_tg_api_base">آدرس API یا رله</label>
                            <input type="url" class="ltr" dir="ltr" id="kmpr_tg_api_base" name="kmpr_tg_api_base" value="<?= esc_attr(get_option('kmpr_tg_api_base', '')); ?>" placeholder="https://api.telegram.org">
                            <p class="desc">خالی = مستقیم به تلگرام. همان Cloudflare Worker فروشگاه گیلدا (مسیر <code>/bot&lt;token&gt;/&lt;method&gt;</code>) اینجا هم کار می‌کند.</p>
                        </div>
                        <div class="kt-field">
                            <label for="kmpr_tg_relay_secret">رمز رله <?php if (get_option('kmpr_tg_relay_secret')) : ?><i class="kt-pill ok">ذخیره شده</i><?php endif; ?></label>
                            <input type="password" class="ltr" dir="ltr" id="kmpr_tg_relay_secret" name="kmpr_tg_relay_secret" value="" placeholder="<?= esc_attr(get_option('kmpr_tg_relay_secret') ? kmpr_tg_mask(get_option('kmpr_tg_relay_secret')) : 'اختیاری'); ?>">
                            <p class="desc">در هدر <code>X-Relay-Secret</code> فرستاده می‌شود. خالی = بدون تغییر، «-» = حذف.</p>
                        </div>
                    </details>

                    <div class="kt-field">
                        <label for="kmpr_request_email">ایمیل جایگزین</label>
                        <input type="email" class="ltr" dir="ltr" id="kmpr_request_email" name="kmpr_request_email" value="<?= esc_attr($email); ?>">
                    </div>
                    <div class="kt-field">
                        <label>کی ایمیل هم ارسال شود؟</label>
                        <div class="kt-modes">
                            <?php foreach (array('always' => array('همیشه', 'یک نسخه آرشیوی از هر اعلان'), 'fail' => array('فقط هنگام خطا', 'وقتی تلگرام نرسد'), 'off' => array('هرگز', 'فقط تلگرام')) as $k => $m) : ?>
                                <label><input type="radio" name="kmpr_request_email_mode" value="<?= esc_attr($k); ?>" <?php checked($mode, $k); ?>><span><?= esc_html($m[0]); ?><small><?= esc_html($m[1]); ?></small></span></label>
                            <?php endforeach; ?>
                        </div>
                    </div>

                    <div class="kt-actions">
                        <button type="submit" class="kt-btn primary">ذخیره تنظیمات</button>
                        <?php if ($ready) : ?><button type="submit" form="kmpr-tg-test" class="kt-btn ghost">📨 ارسال پیام آزمایشی</button><?php endif; ?>
                    </div>
                </form>

                <div class="kt-card">
                    <h2>🧾 گزارش آخرین ارسال‌ها</h2>
                    <p class="kt-h-sub">۱۵ ارسال آخر به تلگرام؛ خطاها بدون نمایش توکن.</p>
                    <?php if ($log) : ?>
                        <table class="kt-log">
                            <?php foreach ($log as $row) : ?>
                                <tr>
                                    <td><?= esc_html($when($row['t'])); ?></td>
                                    <td><i class="kt-pill <?= $row['ok'] ? 'ok' : 'bad'; ?>"><?= $row['ok'] ? 'ارسال شد' : 'ناموفق'; ?></i></td>
                                    <td><?= esc_html(trim($row['ctx'] . ($row['msg'] ? ' — ' . $row['msg'] : ''), ' —')); ?></td>
                                </tr>
                            <?php endforeach; ?>
                        </table>
                    <?php else : ?>
                        <div class="kt-empty">هنوز ارسالی ثبت نشده است.</div>
                    <?php endif; ?>
                </div>
            </div>

            <aside>
                <?php kmpr_tg_hook_card(); ?>
                <div class="kt-card">
                    <h2>🔔 چه چیزهایی اعلان می‌شود؟</h2>
                    <p class="kt-h-sub">همه به همین ربات و همین چت.</p>
                    <div class="kt-events">
                        <?php foreach ($events as $ev) : ?>
                            <div class="kt-event"><span class="ic"><?= esc_html($ev[0]); ?></span><div><b><?= esc_html($ev[1]); ?></b><small><?= esc_html($ev[2]); ?></small></div><span class="n"><?= esc_html($ev[3]); ?></span></div>
                        <?php endforeach; ?>
                    </div>
                </div>

                <div class="kt-card">
                    <h2>🧭 راه‌اندازی در ۴ قدم</h2>
                    <ol class="kt-steps">
                        <li>در تلگرام به <code>@BotFather</code> پیام دهید، <code>/newbot</code> را بزنید و <b>توکن</b> را کپی کنید.</li>
                        <li>توکن را این‌جا وارد و <b>ذخیره</b> کنید.</li>
                        <li>به ربات <b>«سلام»</b> بدهید یا آن را ادمین گروه/کانال کنید، بعد <b>«پیدا کردن خودکار»</b> را بزنید و چت را انتخاب کنید.</li>
                        <li><b>پیام آزمایشی</b> بفرستید. اگر نرسید و هاست در ایران است، بخش رله را تنظیم کنید.</li>
                    </ol>
                </div>
            </aside>
        </div>

        <?php /* Secondary forms live outside the main form (no nesting); buttons above target them with form="…". */ ?>
        <form id="kmpr-tg-test" method="post" action="<?= esc_url(admin_url('admin-post.php')); ?>"><input type="hidden" name="action" value="kmpr_tg_test"><?php wp_nonce_field('kmpr_tg_test'); ?></form>
        <form id="kmpr-tg-find" method="post" action="<?= esc_url(admin_url('admin-post.php')); ?>"><input type="hidden" name="action" value="kmpr_tg_find_chats"><?php wp_nonce_field('kmpr_tg_find_chats'); ?></form>
        <?php if (is_array($found) && !empty($found['chats'])) : foreach ($found['chats'] as $c) : ?>
            <form id="kmpr-tg-use-<?= esc_attr(md5($c['id'])); ?>" method="post" action="<?= esc_url(admin_url('admin-post.php')); ?>"><input type="hidden" name="action" value="kmpr_tg_use_chat"><input type="hidden" name="chat_id" value="<?= esc_attr($c['id']); ?>"><?php wp_nonce_field('kmpr_tg_use_chat'); ?></form>
        <?php endforeach; endif; ?>
    </div>
    <?php
}
