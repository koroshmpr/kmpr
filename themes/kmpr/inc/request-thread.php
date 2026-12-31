<?php
/**
 * The conversation about one request (project or shop): the customer follows it on /track/, the owner answers.
 *
 * - Messages: one meta row `_kmpr_msg` per message, {by: 'owner'|'client', t, text}; a new row never overwrites another one.
 * - The customer opens it with code + mobile number, or with the private link they got (#CODE.key: the part after # never reaches
 *   a server log). The key is computed (HMAC), nothing secret is stored. The answers never carry phone, e-mail or the owner's note.
 * - The owner answers in four places, all through kmpr_thread_reply(): «Reply» on the message in Telegram (webhook below),
 *   wp-admin, /panel/requests/, and the desk of the assistant (tools/requests/rq.py, same key as the feedback desk).
 * - Webhook: switched on in «درخواست‌ها › تنظیمات تلگرام». It believes only the secret header Telegram sends and only the owner's chat.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_THREAD_MAX  = 80;   // messages of one request
const KMPR_THREAD_TEXT = 2000; // letters of one message
const KMPR_CODE_RE     = '(?:KM|SH)-\d{6}-[A-Z0-9]{4}';

/* =========================================================================
 * Core
 * ====================================================================== */

function kmpr_request_by_code($code)
{
    global $wpdb;
    $code = strtoupper(trim(kmpr_latin_digits($code)));
    if (!preg_match('/^' . KMPR_CODE_RE . '$/', $code)) {
        return 0;
    }
    return (int) $wpdb->get_var($wpdb->prepare(
        "SELECT p.ID FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_kmpr_code' AND m.meta_value = %s
         WHERE p.post_type = 'project_request' AND p.post_status = 'publish' ORDER BY p.ID LIMIT 1",
        $code
    ));
}

function kmpr_request_key($id)
{
    return substr(hash_hmac('sha256', 'request|' . (int) $id . '|' . get_post_meta($id, '_kmpr_code', true), wp_salt('auth')), 0, 32);
}

/** The private link of one request. */
function kmpr_request_track_url($id = 0)
{
    return home_url('/track/') . ($id ? '#' . get_post_meta($id, '_kmpr_code', true) . '.' . kmpr_request_key($id) : '');
}

/** @return array[] {by, t, text}, oldest first */
function kmpr_thread($id)
{
    $out = array_values(array_filter((array) get_post_meta($id, '_kmpr_msg'), fn($m) => is_array($m) && isset($m['by'], $m['t'], $m['text'])));
    usort($out, fn($a, $b) => $a['t'] <=> $b['t']);
    return $out;
}

/** Does the customer wait for the owner? */
function kmpr_thread_waits($id)
{
    $all = kmpr_thread($id);
    return !$all || end($all)['by'] === 'client';
}

/** '' = stored, else what is wrong. */
function kmpr_thread_add($id, $by, $text)
{
    $text = trim(mb_substr(sanitize_textarea_field((string) $text), 0, KMPR_THREAD_TEXT));
    if (mb_strlen($text) < 1) {
        return 'متن خالی است.';
    }
    $all = kmpr_thread($id);
    if (count($all) >= KMPR_THREAD_MAX) {
        return 'این گفت‌وگو خیلی بلند شده؛ ادامه‌اش را در پیام‌رسان بنویسید.';
    }
    $last = end($all);
    if ($last && $last['by'] === $by && $last['text'] === $text && time() - $last['t'] < 600) {
        return ''; // the same message sent twice
    }
    add_post_meta($id, '_kmpr_msg', wp_slash(array('by' => $by, 't' => time(), 'text' => $text)));
    return '';
}

/** An answer of the owner, wherever it was written. */
function kmpr_thread_reply($id, $text)
{
    $err = kmpr_thread_add($id, 'owner', $text);
    if ($err !== '') {
        return $err;
    }
    delete_post_meta($id, '_kmpr_seen_t'); // the customer has not seen this one
    delete_post_meta($id, '_kmpr_unread');
    if ((get_post_meta($id, '_kmpr_status', true) ?: 'new') === 'new') {
        update_post_meta($id, '_kmpr_status', 'contacted');
    }
    $mail = (string) get_post_meta($id, '_kmpr_email', true);
    if (is_email($mail)) {
        kmpr_after_response(function () use ($id, $mail) {
            wp_mail(
                $mail,
                'جواب درخواست ' . get_post_meta($id, '_kmpr_code', true),
                'سلام ' . get_post_meta($id, '_kmpr_name', true) . "،\n\nبرای درخواستتان جواب نوشتم. متن کامل و ادامه گفت‌وگو اینجاست:\n" . kmpr_request_track_url($id) . "\n\nکوروش محمدپور\n" . home_url('/')
            );
        });
    }
    return '';
}

/** Takes the owner's last answer back, as long as nothing came after it. */
function kmpr_thread_undo($id)
{
    $all  = kmpr_thread($id);
    $last = end($all);
    return $last && $last['by'] === 'owner' && delete_post_meta($id, '_kmpr_msg', wp_slash($last));
}

// Closed or won (in any of the places): nobody waits any more.
add_action('updated_post_meta', function ($mid, $id, $key, $value) {
    if ($key === '_kmpr_status' && in_array($value, array('won', 'lost'), true)) {
        delete_post_meta($id, '_kmpr_unread');
    }
}, 10, 4);

/** Runs $fn when the visitor already has the answer. */
function kmpr_after_response($fn)
{
    add_action('shutdown', function () use ($fn) {
        ignore_user_abort(true);
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
        $fn();
    }, 5);
}

/** What the customer reads instead of the owner's words for a status: key => [label, step 1–4]. */
function kmpr_request_public_status($status, $shop = false)
{
    $all = array(
        'new'       => array('رسید؛ هنوز بررسی نشده', 1),
        'contacted' => array('در حال گفت‌وگو', 2),
        'proposal'  => array('پیشنهاد فرستاده شد', 3),
        'invoiced'  => array('پیش‌فاکتور فرستاده شد', 3),
        'won'       => array($shop ? 'خرید نهایی شد' : 'کار شروع شد', 4),
        'lost'      => array('بسته شد', 0),
    );
    return $all[$status] ?? $all['new'];
}

/** Ready text for a messenger, so the customer hears that an answer is there. */
function kmpr_thread_hint($id)
{
    return 'سلام ' . get_post_meta($id, '_kmpr_name', true) . '، برای درخواست ' . get_post_meta($id, '_kmpr_code', true) . ' جواب نوشتم: ' . kmpr_request_track_url($id);
}

/** Links that open a messenger with that text: {wa, tg}. */
function kmpr_thread_links($id)
{
    $text  = rawurlencode(kmpr_thread_hint($id));
    $phone = (string) get_post_meta($id, '_kmpr_phone', true);
    $tg    = ltrim((string) get_post_meta($id, '_kmpr_telegram', true), '@');
    return array(
        'wa' => preg_match('/^09\d{9}$/', $phone) ? 'https://wa.me/98' . substr($phone, 1) . '?text=' . $text : '',
        'tg' => preg_match('/^[A-Za-z0-9_]{5,32}$/', $tg) ? 'https://t.me/' . $tg . '?text=' . $text : '',
    );
}

/* =========================================================================
 * The page /track/
 * ====================================================================== */

function kmpr_is_track_page()
{
    return (bool) get_query_var('kmpr_track');
}

add_action('init', function () {
    add_rewrite_rule('^track/?$', 'index.php?kmpr_track=1', 'top');
    if (get_option('kmpr_track_rewrite') !== '1') {
        flush_rewrite_rules(false);
        update_option('kmpr_track_rewrite', '1', true);
    }
}, 20);
add_filter('query_vars', function ($vars) {
    $vars[] = 'kmpr_track';
    return $vars;
});
// Without this WordPress takes the address for the blog's list (and the menu marks «مقالات»).
add_action('parse_query', function ($q) {
    if ($q->is_main_query() && $q->get('kmpr_track')) {
        $q->is_home = false;
    }
});
add_filter('template_include', function ($template) {
    return kmpr_is_track_page() ? get_template_directory() . '/template-parts/services/track.php' : $template;
});
add_filter('wp_robots', function ($robots) {
    if (kmpr_is_track_page()) {
        $robots['noindex'] = true;
        unset($robots['index']);
    }
    return $robots;
});
add_filter('body_class', fn($c) => kmpr_is_track_page() ? array_diff($c, array('home', 'blog')) : $c);

/* =========================================================================
 * For the customer
 * ====================================================================== */

add_action('rest_api_init', function () {
    foreach (array('' => 'kmpr_track_open', '/message' => 'kmpr_track_message') as $path => $cb) {
        register_rest_route('kmpr/v1', '/request-track' . $path, array(
            'methods'             => 'POST',
            'permission_callback' => '__return_true',
            'callback'            => function (WP_REST_Request $req) use ($cb) {
                $res = $cb((array) $req->get_json_params());
                $res->header('Cache-Control', 'no-store');
                return $res;
            },
        ));
    }
});

/** Id of the request this visitor may open, or the answer that says no. */
function kmpr_track_auth($p)
{
    $code = strtoupper(trim(kmpr_latin_digits(is_scalar($p['code'] ?? '') ? $p['code'] ?? '' : '')));
    $ip   = 'kmpr_trk_' . md5(($_SERVER['REMOTE_ADDR'] ?? '') . wp_salt('nonce'));
    $bad  = (int) get_transient($ip);
    if ($bad >= 12) {
        return kmpr_request_error('چند بار اشتباه شد. یک ساعت دیگر دوباره امتحان کنید یا مستقیم پیام بدهید.', 429);
    }
    $id = kmpr_request_by_code($code);
    if (is_string($p['key'] ?? null) && $p['key'] !== '') {
        if ($id && hash_equals(kmpr_request_key($id), $p['key'])) {
            return $id;
        }
    } else {
        // Guessing one code from many addresses is stopped too; the private link keeps working.
        $lock  = 'kmpr_trc_' . md5($code);
        $tries = (int) get_transient($lock);
        if ($tries >= 20) {
            return kmpr_request_error('این کد فعلاً با شماره باز نمی‌شود. از لینک خصوصی خودتان وارد شوید یا پیام بدهید.', 429);
        }
        $phone = kmpr_request_phone(is_scalar($p['phone'] ?? '') ? $p['phone'] ?? '' : '');
        if ($id && preg_match('/^09\d{9}$/', $phone) && hash_equals((string) get_post_meta($id, '_kmpr_phone', true), $phone)) {
            return $id;
        }
        set_transient($lock, $tries + 1, HOUR_IN_SECONDS);
    }
    set_transient($ip, $bad + 1, HOUR_IN_SECONDS);
    return kmpr_request_error('کد پیگیری یا شماره موبایل درست نیست. هر دو همان‌هایی هستند که در فرم نوشته بودید.', 404, 'code');
}

function kmpr_track_view($id)
{
    $o      = kmpr_request_options();
    $get    = fn($k) => get_post_meta($id, '_kmpr_' . $k, true);
    $status = $get('status') ?: 'new';
    $public = kmpr_request_public_status($status, $get('type') === 'shop');
    $msgs   = kmpr_thread($id);
    return array(
        'ok'     => true,
        'code'   => (string) $get('code'),
        'key'    => kmpr_request_key($id),
        'name'   => (string) $get('name'),
        'title'  => $get('type') === 'shop' ? (string) $get('service') : ($o['types'][$get('type')] ?? 'درخواست پروژه'),
        'text'   => (string) $get('message'),
        'at'     => (int) get_post_time('U', true, $id),
        'status' => array('key' => $status, 'label' => $public[0], 'step' => $public[1]),
        'items'  => array_map(fn($m) => array('me' => $m['by'] === 'client', 't' => (int) $m['t'], 'text' => $m['text']), $msgs),
        'open'   => count($msgs) < KMPR_THREAD_MAX,
    );
}

function kmpr_track_open($p)
{
    $id = kmpr_track_auth($p);
    if (!is_int($id)) {
        return $id;
    }
    $all = kmpr_thread($id);
    if ($all && end($all)['by'] === 'owner' && !get_post_meta($id, '_kmpr_seen_t', true)) {
        update_post_meta($id, '_kmpr_seen_t', time());
    }
    return new WP_REST_Response(kmpr_track_view($id), 200);
}

function kmpr_track_message($p)
{
    $id = kmpr_track_auth($p);
    if (!is_int($id)) {
        return $id;
    }
    $key  = 'kmpr_trm_' . $id;
    $sent = (int) get_transient($key);
    if ($sent >= 6) {
        return kmpr_request_error('چند پیام پشت سر هم فرستادید؛ همه رسید. چند دقیقه دیگر ادامه بدهید.', 429);
    }
    $before = count(kmpr_thread($id));
    $err    = kmpr_thread_add($id, 'client', is_scalar($p['text'] ?? '') ? $p['text'] ?? '' : '');
    if ($err !== '') {
        return kmpr_request_error($err, 422, 'text');
    }
    if (count(kmpr_thread($id)) > $before) {
        set_transient($key, $sent + 1, 10 * MINUTE_IN_SECONDS);
        delete_post_meta($id, '_kmpr_panel_seen'); // new again in the panel
        update_post_meta($id, '_kmpr_unread', 1); // until the owner answers or closes it
        kmpr_after_response(fn() => kmpr_thread_notify($id));
    }
    return new WP_REST_Response(kmpr_track_view($id), 201);
}

/** The customer wrote: to the owner's chat, or by mail when Telegram fails. */
function kmpr_thread_notify($id)
{
    $e    = fn($v) => htmlspecialchars((string) $v, ENT_NOQUOTES, 'UTF-8');
    $all  = kmpr_thread($id);
    $last = end($all);
    kmpr_owner_news('request', 'پیام از ' . get_post_meta($id, '_kmpr_name', true), $last['text'], 'requests/' . (int) $id . '/', (string) $id);
    $html = '💬 <b>پیام مشتری</b>  <code>' . $e(get_post_meta($id, '_kmpr_code', true)) . "</code>\n\n👤 <b>" . $e(get_post_meta($id, '_kmpr_name', true)) . "</b>\n\n" . $e($last['text']);
    $sent = kmpr_tg_send($html, kmpr_thread_buttons($id));
    $to   = get_option('kmpr_request_email', get_option('admin_email'));
    if (!$sent && $to) {
        wp_mail($to, 'پیام مشتری برای درخواست ' . get_post_meta($id, '_kmpr_code', true), wp_strip_all_tags($html) . "\n\n" . admin_url('post.php?post=' . (int) $id . '&action=edit'));
    }
}

/* =========================================================================
 * Telegram: the owner answers in the chat
 * ====================================================================== */

function kmpr_tg_hook_on()
{
    $o = (array) get_option('kmpr_tg_hook', array());
    return !empty($o['on']) && !empty($o['secret']) && ($o['bot'] ?? '') === md5(kmpr_tg_token()); // another token = switched off
}

/** Buttons under a message about one request. Without the webhook only links work. */
function kmpr_thread_buttons($id)
{
    if (!kmpr_tg_hook_on()) {
        return array();
    }
    $s = fn($k, $label) => array('text' => $label, 'callback_data' => "rq:$id:$k");
    return array(
        array($s('a', '✍️ جواب')),
        get_post_meta($id, '_kmpr_type', true) === 'shop'
            ? array($s('invoiced', 'پیش‌فاکتور رفت'), $s('won', 'خرید نهایی'), $s('lost', 'منتفی'))
            : array($s('proposal', 'پیشنهاد رفت'), $s('won', 'شروع شد'), $s('lost', 'منتفی')),
    );
}

/** @return array{0: bool, 1: string} */
function kmpr_tg_hook_switch($on)
{
    if (!kmpr_tg_token() || !kmpr_tg_chat_id()) {
        return array(false, 'اول توکن و چت مقصد را ذخیره کنید.');
    }
    $call = function ($method, $body = array()) {
        $r = wp_remote_post(kmpr_tg_api_url($method), kmpr_tg_http_args(array('timeout' => 12, 'body' => $body)));
        $d = is_wp_error($r) ? array() : (array) json_decode(wp_remote_retrieve_body($r), true);
        return array(!empty($d['ok']), kmpr_tg_redact(is_wp_error($r) ? $r->get_error_message() : (string) ($d['description'] ?? '')), $d['result'] ?? null);
    };
    $url = rest_url('kmpr/v1/tg-hook');
    if (!$on) {
        $r = $call('deleteWebhook');
        update_option('kmpr_tg_hook', array('on' => 0), false);
        return array($r[0], $r[0] ? 'جواب دادن از ربات خاموش شد.' : $r[1]);
    }
    if (strpos($url, 'https://') !== 0) {
        return array(false, 'تلگرام فقط به آدرس https پیام می‌فرستد.');
    }
    $chat = $call('getChat', array('chat_id' => kmpr_tg_chat_id()));
    if (!$chat[0] || ($chat[2]['type'] ?? '') !== 'private') {
        return array(false, $chat[0] ? 'چت مقصد باید چت شخصی خودتان با ربات باشد؛ در گروه هر عضوی می‌توانست به اسم شما جواب بدهد.' : $chat[1]);
    }
    $now = $call('getWebhookInfo');
    if ($now[0] && !empty($now[2]['url']) && $now[2]['url'] !== $url) {
        return array(false, 'پیام‌های این ربات همین حالا به برنامه دیگری می‌رود. یک ربات جدا برای سایت بسازید.');
    }
    if (!$now[0] || empty($now[2]['url'])) {
        $free = $call('getUpdates', array('limit' => 1, 'timeout' => 0));
        if (!$free[0] && stripos($free[1], 'conflict') !== false) {
            return array(false, 'برنامه دیگری پیام‌های این ربات را می‌خواند. یک ربات جدا برای سایت بسازید.');
        }
    }
    $secret = wp_generate_password(48, false);
    update_option('kmpr_tg_hook', array('on' => 1, 'secret' => $secret, 'bot' => md5(kmpr_tg_token())), false); // before the call: the first message may come at once
    $r = $call('setWebhook', array('url' => $url, 'secret_token' => $secret, 'allowed_updates' => '["message","callback_query"]', 'max_connections' => 2, 'drop_pending_updates' => 'true'));
    if (!$r[0]) {
        update_option('kmpr_tg_hook', array('on' => 0), false);
    }
    return array($r[0], $r[0] ? 'روشن شد. روی پیام هر درخواست «Reply» بزنید و جواب را بنویسید.' : $r[1]);
}

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/tg-hook', array(
        'methods'             => 'POST',
        'permission_callback' => function (WP_REST_Request $req) {
            $o = (array) get_option('kmpr_tg_hook', array());
            return kmpr_tg_hook_on() && hash_equals((string) $o['secret'], (string) $req->get_header('X-Telegram-Bot-Api-Secret-Token'));
        },
        'callback'            => function (WP_REST_Request $req) {
            $u    = (array) $req->get_json_params();
            $once = 'kmpr_tgu_' . (int) ($u['update_id'] ?? 0);
            if (get_transient($once)) {
                return new WP_REST_Response(null, 200); // Telegram repeats what it is not sure about
            }
            set_transient($once, 1, DAY_IN_SECONDS);
            // The answer to Telegram is the bot's next step itself: no second connection is needed.
            return new WP_REST_Response(kmpr_tg_hook_step($u) ?: null, 200);
        },
    ));
});

/** One update of the owner's chat → the method the bot runs, or null. */
function kmpr_tg_hook_step($u)
{
    $q    = $u['callback_query'] ?? null;
    $m    = $q ? ($q['message'] ?? array()) : ($u['message'] ?? array());
    $chat = (string) ($m['chat']['id'] ?? '');
    if ($chat === '' || $chat !== kmpr_tg_chat_id()) {
        return null;
    }
    $e   = fn($v) => htmlspecialchars((string) $v, ENT_NOQUOTES, 'UTF-8');
    $say = fn($html, $more = array()) => array_filter(array(
        'method' => 'sendMessage', 'chat_id' => $chat, 'text' => $html, 'parse_mode' => 'HTML', 'disable_web_page_preview' => true,
        'message_thread_id' => !empty($m['is_topic_message']) ? (int) $m['message_thread_id'] : null,
    )) + $more;
    $prompt = fn($id) => $say('✍️ جواب به <b>' . $e(get_post_meta($id, '_kmpr_name', true)) . '</b>  <code>' . $e(get_post_meta($id, '_kmpr_code', true)) . "</code>\nمتن را همین‌جا بنویس:", array('reply_markup' => array('force_reply' => true, 'input_field_placeholder' => 'جواب به مشتری')));

    if ($q) {
        $toast = fn($t) => array('method' => 'answerCallbackQuery', 'callback_query_id' => (string) $q['id'], 'text' => $t);
        if (!preg_match('/^rq:(\d+):([a-z]+)$/', (string) ($q['data'] ?? ''), $x) || get_post_type((int) $x[1]) !== 'project_request') {
            return $toast('این درخواست دیگر نیست.');
        }
        $id = (int) $x[1];
        if ($x[2] === 'a') {
            kmpr_after_response(fn() => wp_remote_post(kmpr_tg_api_url('answerCallbackQuery'), kmpr_tg_http_args(array('timeout' => 6, 'body' => array('callback_query_id' => (string) $q['id'])))));
            return $prompt($id);
        }
        if ($x[2] === 'undo') {
            return $toast(kmpr_thread_undo($id) ? 'جواب پاک شد؛ مشتری دیگر آن را نمی‌بیند.' : 'چیزی برای پاک کردن نیست.');
        }
        $all = kmpr_request_statuses_for($id);
        if (!isset($all[$x[2]])) {
            return $toast('این وضعیت را نمی‌شناسم.');
        }
        update_post_meta($id, '_kmpr_status', $x[2]);
        return $toast('ثبت شد. مشتری می‌بیند: ' . kmpr_request_public_status($x[2], get_post_meta($id, '_kmpr_type', true) === 'shop')[0]);
    }

    $text = trim((string) ($m['text'] ?? ''));
    $on   = (string) ($m['reply_to_message']['text'] ?? '');
    $code = preg_match('/\b' . KMPR_CODE_RE . '\b/', strtok($on, "\n") . ' ', $x) ? $x[0] : ''; // only the first line is ours, below it a customer wrote
    if ($code === '' && preg_match('/^(' . KMPR_CODE_RE . ')\s+(\S.*)$/su', $text, $x)) { // «KM-… متن جواب»
        list(, $code, $text) = $x;
    }
    if ($code !== '') {
        $id = kmpr_request_by_code($code);
        if (!$id) {
            return $say('درخواست <code>' . $e($code) . '</code> پیدا نشد.');
        }
        if ($text === '') {
            return $say('فقط متن به مشتری می‌رسد. عکس و صدا ثبت نشد.');
        }
        $err = kmpr_thread_reply($id, $text);
        if ($err !== '') {
            return $say($e($err));
        }
        $links = kmpr_thread_links($id);
        $row   = array();
        foreach (array('wa' => 'خبر در واتساپ', 'tg' => 'خبر در تلگرام') as $k => $label) {
            if ($links[$k]) {
                $row[] = array('text' => $label, 'url' => $links[$k]);
            }
        }
        $mail = is_email((string) get_post_meta($id, '_kmpr_email', true));
        return $say(
            '✅ ثبت شد؛ ' . $e(get_post_meta($id, '_kmpr_name', true)) . ' آن را در صفحه پیگیری می‌بیند  <code>' . $e($code) . "</code>\n" . ($mail ? 'خبرش با ایمیل هم رفت.' : 'ایمیل نداده؛ اگر می‌خواهی زودتر ببیند، با دکمه زیر خبرش کن.'),
            array('reply_markup' => array('inline_keyboard' => array_values(array_filter(array($row, array(array('text' => '🗑 پس گرفتن جواب', 'callback_data' => "rq:$id:undo")))))))
        );
    }
    if (preg_match('~^/(requests|start)\b~', $text)) {
        $ids = array_values(array_filter(get_posts(array('post_type' => 'project_request', 'post_status' => 'publish', 'posts_per_page' => 40, 'fields' => 'ids', 'no_found_rows' => true)), fn($id) => kmpr_thread_waits($id) && !in_array(get_post_meta($id, '_kmpr_status', true), array('won', 'lost'), true)));
        if (!$ids) {
            return $say('همه درخواست‌ها جواب دارند.');
        }
        $rows = array();
        foreach (array_slice($ids, 0, 8) as $id) {
            $rows[] = array(array('text' => mb_substr(get_the_title($id), 0, 48), 'callback_data' => "rq:$id:a"));
        }
        return $say(kmpr_fa_num(count($ids)) . ' درخواست منتظر جواب است. روی هر کدام بزن تا جواب بنویسی:', array('reply_markup' => array('inline_keyboard' => $rows)));
    }
    if ($on !== '') {
        return $say('این پیام به درخواستی وصل نیست. روی پیامی «Reply» بزن که خط اولش کد پیگیری دارد.');
    }
    return $text === '' ? null : $say("برای جواب، روی پیام همان درخواست «Reply» بزن.\n/requests فهرست درخواست‌های بی‌جواب را می‌آورد.");
}

/* =========================================================================
 * Desk of the assistant on the owner's computer: tools/requests/rq.py
 * ====================================================================== */

function kmpr_desk_request($id, $contact = false)
{
    $o   = kmpr_request_options();
    $get = fn($k) => get_post_meta($id, '_kmpr_' . $k, true);
    $out = array(
        'id'       => (int) $id,
        'code'     => (string) $get('code'),
        'name'     => (string) $get('name'),
        'business' => (string) $get('business'),
        'type'     => $get('type') === 'shop' ? 'خرید: ' . $get('service') : ($o['types'][$get('type')] ?? ''),
        'features' => array_values(array_map(fn($f) => $o['features'][$f] ?? $f, array_filter((array) $get('features')))),
        'budget'   => $o['budgets'][$get('budget')] ?? (string) $get('price_label'),
        'timeline' => $o['timelines'][$get('timeline')] ?? '',
        'site'     => (string) $get('reference'),
        'message'  => (string) $get('message'),
        'channel'  => $o['channels'][$get('channel')] ?? (string) $get('channel'),
        'status'   => $get('status') ?: 'new',
        'note'     => (string) $get('note'),
        'date'     => wp_date('Y-m-d H:i', (int) get_post_time('U', true, $id)),
        'waits'    => kmpr_thread_waits($id),
        'seen'     => $get('seen_t') ? wp_date('Y-m-d H:i', (int) $get('seen_t')) : '',
        'thread'   => array_map(fn($m) => array('by' => $m['by'], 'date' => wp_date('Y-m-d H:i', $m['t']), 'text' => $m['text']), kmpr_thread($id)),
    );
    // Phone and address only when they are asked for.
    return $contact ? $out + array('phone' => (string) $get('phone'), 'email' => (string) $get('email'), 'telegram' => (string) $get('telegram'), 'track' => kmpr_request_track_url($id), 'hint' => kmpr_thread_hint($id)) : $out;
}

add_action('rest_api_init', function () {
    $r = function ($path, $method, $cb) {
        register_rest_route('kmpr/v1', '/desk/requests' . $path, array(
            'methods'             => $method,
            'permission_callback' => 'kmpr_gfb_desk_can',
            'callback'            => function (WP_REST_Request $req) use ($cb) {
                $res = rest_ensure_response($cb($req));
                if (!is_wp_error($res)) {
                    $res->header('Cache-Control', 'no-store');
                }
                return $res;
            },
        ));
    };
    $find = fn($req) => kmpr_request_by_code($req['code']) ?: new WP_Error('none', 'No such request.', array('status' => 404));
    $r('', 'GET', function (WP_REST_Request $req) {
        $ids  = get_posts(array('post_type' => 'project_request', 'post_status' => 'publish', 'posts_per_page' => 200, 'fields' => 'ids', 'no_found_rows' => true));
        $want = sanitize_key((string) $req['status']) ?: 'waiting';
        $ids  = array_values(array_filter($ids, function ($id) use ($want) {
            $s = get_post_meta($id, '_kmpr_status', true) ?: 'new';
            return $want === 'all' || ($want === 'waiting' ? kmpr_thread_waits($id) && !in_array($s, array('won', 'lost'), true) : $s === $want);
        }));
        return array('total' => count($ids), 'items' => array_map('kmpr_desk_request', array_slice($ids, 0, 40)));
    });
    $r('/(?P<code>' . KMPR_CODE_RE . ')', 'GET', fn($req) => is_wp_error($id = $find($req)) ? $id : kmpr_desk_request($id, !empty($req['contact'])));
    $r('/(?P<code>' . KMPR_CODE_RE . ')', 'POST', function (WP_REST_Request $req) use ($find) {
        $id = $find($req);
        if (is_wp_error($id)) {
            return $id;
        }
        $p = (array) $req->get_json_params();
        if (isset($p['status'])) {
            if (!isset(kmpr_request_statuses_for($id)[$p['status']])) {
                return new WP_Error('status', 'Unknown status. Known: ' . implode(' ', array_keys(kmpr_request_statuses_for($id))), array('status' => 422));
            }
            update_post_meta($id, '_kmpr_status', $p['status']);
        }
        if (isset($p['note'])) {
            update_post_meta($id, '_kmpr_note', sanitize_textarea_field(mb_substr((string) $p['note'], 0, 4000)));
        }
        if (isset($p['reply']) && ($err = kmpr_thread_reply($id, (string) $p['reply'])) !== '') {
            return new WP_Error('reply', $err, array('status' => 422));
        }
        if (!empty($p['undo']) && !kmpr_thread_undo($id)) {
            return new WP_Error('undo', 'Nothing to take back.', array('status' => 409));
        }
        return kmpr_desk_request($id);
    });
});

/* =========================================================================
 * wp-admin
 * ====================================================================== */

add_action('add_meta_boxes_project_request', function () {
    add_meta_box('kmpr_request_thread', 'گفت‌وگو با مشتری', function ($post) {
        $links = kmpr_thread_links($post->ID);
        echo '<div style="display:grid;gap:8px;margin:8px 0 14px">';
        foreach (kmpr_thread($post->ID) as $m) {
            $own = $m['by'] === 'owner';
            printf('<div style="max-width:80%%;justify-self:%s;background:%s;border-radius:10px;padding:8px 12px"><b>%s</b> <small>%s</small><br>%s</div>', $own ? 'start' : 'end', $own ? '#e0f2fe' : '#f1f5f9', $own ? 'شما' : 'مشتری', esc_html(wp_date('Y/m/d H:i', $m['t'])), nl2br(esc_html($m['text'])));
        }
        echo '</div><label for="kmpr_reply"><b>جواب تازه</b></label><textarea id="kmpr_reply" name="kmpr_reply" rows="4" maxlength="' . (int) KMPR_THREAD_TEXT . '" style="width:100%" placeholder="با «به‌روزرسانی» ثبت می‌شود و مشتری آن را در صفحه پیگیری می‌بیند"></textarea>';
        echo '<p>' . ($links['wa'] ? '<a class="button" target="_blank" rel="noopener" href="' . esc_url($links['wa']) . '">خبر در واتساپ</a> ' : '') . ($links['tg'] ? '<a class="button" target="_blank" rel="noopener" href="' . esc_url($links['tg']) . '">خبر در تلگرام</a> ' : '')
            . '<a class="button" target="_blank" rel="noopener" href="' . esc_url(kmpr_request_track_url($post->ID)) . '">صفحه پیگیری مشتری</a></p>';
    }, 'project_request', 'normal', 'default');
});

add_action('save_post_project_request', function ($post_id) {
    if (!isset($_POST['kmpr_request_status_nonce'], $_POST['kmpr_reply']) || !wp_verify_nonce($_POST['kmpr_request_status_nonce'], 'kmpr_request_status') || (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) || !current_user_can('edit_post', $post_id)) {
        return;
    }
    if (trim((string) $_POST['kmpr_reply']) !== '') {
        kmpr_thread_reply($post_id, wp_unslash($_POST['kmpr_reply']));
    }
}, 20);

add_action('admin_post_kmpr_tg_hook', function () {
    if (!current_user_can('manage_options') || !check_admin_referer('kmpr_tg_hook')) {
        wp_die('دسترسی غیرمجاز');
    }
    set_transient('kmpr_tg_hook_msg_' . get_current_user_id(), kmpr_tg_hook_switch(!empty($_POST['on'])), MINUTE_IN_SECONDS);
    wp_safe_redirect(kmpr_tg_settings_url() . '#kmpr-tg-hook');
    exit;
});

/** Card on «تنظیمات تلگرام» (inc/requests-settings.php). */
function kmpr_tg_hook_card()
{
    $on  = kmpr_tg_hook_on();
    $msg = get_transient('kmpr_tg_hook_msg_' . get_current_user_id());
    delete_transient('kmpr_tg_hook_msg_' . get_current_user_id());
    ?>
    <div class="kt-card" id="kmpr-tg-hook">
        <h2>✍️ جواب دادن از ربات <i class="kt-pill <?= $on ? 'ok' : 'warn'; ?>"><?= $on ? 'روشن' : 'خاموش'; ?></i></h2>
        <p class="kt-h-sub">روی پیام هر درخواست «Reply» بزنید؛ متن شما همان لحظه در صفحه پیگیری مشتری دیده می‌شود. <code>/requests</code> فهرست بی‌جواب‌ها را می‌آورد.</p>
        <?php if (is_array($msg)) : ?><div class="notice notice-<?= $msg[0] ? 'success' : 'error'; ?> inline"><p><?= esc_html($msg[1]); ?></p></div><?php endif; ?>
        <form method="post" action="<?= esc_url(admin_url('admin-post.php')); ?>">
            <input type="hidden" name="action" value="kmpr_tg_hook"><?php wp_nonce_field('kmpr_tg_hook'); ?>
            <?php if (!$on) : ?><input type="hidden" name="on" value="1"><p class="kt-h-sub">این ربات باید فقط مال سایت باشد؛ رباتی که برنامه دیگری پیام‌هایش را می‌خواند از کار آن برنامه می‌افتد.</p><?php endif; ?>
            <button type="submit" class="kt-btn <?= $on ? 'ghost' : 'primary'; ?>"><?= $on ? 'خاموش کردن' : 'روشن کردن'; ?></button>
        </form>
    </div>
    <?php
}
