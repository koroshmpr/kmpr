<?php
/**
 * Channels — wp-admin «کانال‌ها» (dashboard, channels, bots, schedule, message, manual send, log),
 * the per-item meta box and the list column.
 *
 * Every form posts to admin-post.php with a nonce and a manage_options check; the meta box actions check
 * edit_post. Tokens are never printed (masked; an empty field keeps the stored one).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('admin_menu', function () {
    $fails = function_exists('kmpr_ch_failed_24h') ? kmpr_ch_failed_24h() : 0;
    $badge = $fails ? ' <span class="awaiting-mod"><span class="pending-count">' . (int) $fails . '</span></span>' : '';
    add_menu_page('انتشار در کانال‌های تلگرام و بله', 'کانال‌ها' . $badge, 'manage_options', KMPR_CH_PAGE, 'kmpr_ch_page', 'dashicons-megaphone', 58);
});

/** Tabs of the screen. */
function kmpr_ch_tabs()
{
    $fails = kmpr_ch_failed_24h();
    return array(
        'dashboard' => array('داشبورد'),
        'channels'  => array('کانال‌ها'),
        'bots'      => array('ربات‌ها'),
        'schedule'  => array('زمان‌بندی و ارسال تدریجی'),
        'message'   => array('متن پیام'),
        'send'      => array('ارسال دستی'),
        'log'       => array('گزارش', $fails),
    );
}

function kmpr_ch_guard($nonce)
{
    if (!current_user_can('manage_options')) {
        wp_die('دسترسی ندارید.', '', array('response' => 403));
    }
    check_admin_referer($nonce);
}

function kmpr_ch_back($tab, $anchor = '')
{
    wp_safe_redirect(kmpr_ch_admin_url($tab) . ($anchor ? '#' . $anchor : ''));
    exit;
}

/* -------------------------------------------------------------------------
 * Actions
 * ---------------------------------------------------------------------- */

/** Settings forms (channels / bots / schedule / message) + their inline buttons. */
add_action('admin_post_kmpr_ch_save', function () {
    kmpr_ch_guard('kmpr_ch_save');
    $in   = wp_unslash($_POST); // phpcs:ignore WordPress.Security.NonceVerification -- verified above
    $form = sanitize_key($in['_form'] ?? '');
    $tab  = in_array($form, array('channels', 'bots', 'schedule', 'message'), true) ? $form : 'dashboard';
    $do   = sanitize_text_field((string) ($in['do'] ?? 'save'));
    $arg  = '';
    if (strpos($do, ':') !== false) {
        list($do, $arg) = explode(':', $do, 2);
    }
    if ($do === 'remove' && isset($in['channels'][$arg])) {
        $in['channels'][$arg]['remove'] = 1;
    }
    if ($form !== '') {
        kmpr_ch_save_settings(kmpr_ch_sanitize_settings($in));
    }
    if ($form === 'bots') {
        kmpr_ch_save_bots($in['bots'] ?? array());
    }
    $msg   = array(true, 'تنظیمات ذخیره شد.');
    $extra = null;
    switch ($do) {
        case 'remove':
            $msg = array(true, 'کانال حذف شد.');
            break;
        case 'check':
            $c   = kmpr_ch_channel(sanitize_key($arg));
            $r   = $c ? kmpr_ch_check_channel($c) : array(false, 'کانال پیدا نشد؛ اول ذخیره کنید.');
            $msg = array($r[0], ($c ? kmpr_ch_channel_label($c) . ': ' : '') . $r[1]);
            break;
        case 'chats':
            $net = isset(kmpr_ch_networks()[$arg]) ? $arg : 'telegram';
            $r   = kmpr_ch_find_chats($net);
            $msg = array($r[0], kmpr_ch_networks()[$net] . ': ' . $r[1]);
            $extra = array('net' => $net, 'chats' => $r[2]);
            break;
        case 'drip_on':
        case 'drip_off':
            $s               = kmpr_ch_settings(true);
            $s['drip']['on'] = $do === 'drip_on' ? 1 : 0;
            kmpr_ch_save_settings($s);
            $msg = array(true, $do === 'drip_on' ? 'ارسال تدریجی شروع شد؛ در ساعت مجاز، هر ۱۵ دقیقه بررسی می‌شود.' : 'ارسال تدریجی متوقف شد.');
            break;
    }
    kmpr_ui_flash('ch', $msg[1], $msg[0], $extra);
    kmpr_ch_back($tab, $do === 'check' ? 'ch-' . sanitize_key($arg) : '');
});

/** Store bot settings: an empty token field keeps the saved one; «حذف» clears it. */
function kmpr_ch_save_bots($rows)
{
    $bots = kmpr_ch_bots_raw();
    foreach (array_keys(kmpr_ch_networks()) as $net) {
        $row = isset($rows[$net]) && is_array($rows[$net]) ? $rows[$net] : array();
        $cur = $bots[$net];
        if ($net === 'telegram') {
            $cur['use_owner'] = empty($row['use_owner']) ? 0 : 1;
        }
        $tok = preg_replace('/[^A-Za-z0-9:_-]/', '', (string) ($row['token'] ?? ''));
        if ($tok !== '') {
            $cur['token'] = $tok;
        }
        if (!empty($row['clear'])) {
            $cur['token'] = '';
        }
        if (isset($row['base'])) {
            $b           = untrailingslashit(esc_url_raw(trim((string) $row['base']), array('https')));
            $cur['base'] = $b === kmpr_ch_default_base($net) ? '' : $b;
        }
        if (isset($row['relay_header'])) {
            $cur['relay_header'] = preg_replace('/[^A-Za-z0-9-]/', '', (string) $row['relay_header']) ?: 'X-Relay-Secret';
        }
        $sec = trim(sanitize_text_field((string) ($row['relay_secret'] ?? '')));
        if ($sec !== '') {
            $cur['relay_secret'] = $sec;
        }
        if (!empty($row['relay_clear'])) {
            $cur['relay_secret'] = '';
        }
        $bots[$net] = $cur;
    }
    update_option('kmpr_ch_bots', $bots, false);
    kmpr_ch_bot_cfg(null);
}

/** Pause / resume (header button on every tab). */
add_action('admin_post_kmpr_ch_pause', function () {
    kmpr_ch_guard('kmpr_ch_pause');
    $pause = !empty($_POST['paused']); // phpcs:ignore WordPress.Security.NonceVerification
    kmpr_ch_set_paused($pause);
    kmpr_ui_flash('ch', $pause ? 'ارسال به همه کانال‌ها متوقف شد. موارد سررسیده نگه داشته می‌شوند.' : 'ارسال ادامه پیدا کرد؛ موارد نگه‌داشته با فاصله مجاز دوباره در صف قرار گرفتند.', true);
    kmpr_ch_back(sanitize_key($_POST['tab'] ?? 'dashboard')); // phpcs:ignore WordPress.Security.NonceVerification
});

/** Manual send: an item (send now / preview) or free text. Runs synchronously so the result shows at once. */
add_action('admin_post_kmpr_ch_manual', function () {
    kmpr_ch_guard('kmpr_ch_manual');
    $in  = wp_unslash($_POST); // phpcs:ignore WordPress.Security.NonceVerification
    $do  = sanitize_text_field((string) ($in['do'] ?? ''));
    $arg = '';
    if (strpos($do, ':') !== false) {
        list($do, $arg) = explode(':', $do, 2);
    }
    $ids = array_values(array_filter(array_map('sanitize_key', (array) ($in['manual_channels'] ?? array()))));
    $msg = array(false, 'کاری انجام نشد.');
    if ($do === 'text') {
        $msg = kmpr_ch_send_free_text((string) ($in['free_text'] ?? ''), (string) ($in['free_url'] ?? ''), (string) ($in['free_btn'] ?? ''), $ids);
    } else {
        $pid = absint($in['manual_post'] ?? 0) ?: absint($in['manual_post_id'] ?? 0);
        $key = kmpr_ch_key_post($pid);
        $item = $pid ? kmpr_ch_item($key) : null;
        if (!$item) {
            $msg = array(false, 'یک مورد منتشرشده انتخاب کنید (یا شناسه آن را وارد کنید).');
        } elseif ($do === 'preview') {
            $msg = kmpr_ch_preview($key, isset(kmpr_ch_networks()[$arg]) ? $arg : 'telegram');
        } elseif (($why = kmpr_ch_blocked_reason($item, true)) !== '') {
            $msg = array(false, $why);
        } else {
            $targets = kmpr_ch_targets($item, $ids);
            if (!$targets) {
                $msg = array(false, 'هیچ کانال فعالی انتخاب نشده یا این نوع محتوا را نمی‌گیرد.');
            } else {
                $log = kmpr_ch_dispatch($key, 'm', wp_list_pluck($targets, 'id'));
                $res = array();
                $ok  = 0;
                foreach ($targets as $c) {
                    $l     = $log[$c['id']] ?? null;
                    $ok   += ($l && !empty($l['ok'])) ? 1 : 0;
                    $res[] = kmpr_ch_channel_label($c) . ': ' . ($l ? $l['msg'] : 'ارسال نشد');
                }
                $msg = array($ok > 0, '«' . $item['title'] . '» — ' . implode(' | ', $res));
            }
        }
    }
    kmpr_ui_flash('ch', $msg[1], $msg[0]);
    kmpr_ch_back('send');
});

/** Free-text post to chosen channels. */
function kmpr_ch_send_free_text($text, $url, $btn, $ids)
{
    $text = trim(sanitize_textarea_field($text));
    if ($text === '') {
        return array(false, 'متن پیام خالی است.');
    }
    $url     = esc_url_raw(trim($url), array('https', 'http'));
    $btn     = trim(sanitize_text_field($btn)) ?: 'مشاهده';
    $targets = array_values(array_filter(array_map('kmpr_ch_channel', $ids), function ($c) {
        return $c && kmpr_ch_channel_live($c);
    }));
    if (!$targets) {
        return array(false, 'حداقل یک کانال فعال انتخاب کنید.');
    }
    $item = array('key' => 'text', 'post_id' => 0, 'source' => 'text', 'title' => 'متن آزاد: ' . mb_substr(preg_replace('/\s+/u', ' ', $text), 0, 50));
    $res  = array();
    $ok   = 0;
    foreach ($targets as $c) {
        $link = $url ? kmpr_ch_utm_url($url, home_url(), kmpr_ch_settings()['utm'] ? array('utm_source' => $c['network'] === 'bale' ? 'bale' : 'telegram', 'utm_medium' => 'social', 'utm_campaign' => kmpr_ch_slug($c), 'utm_content' => 'text') : array()) : '';
        $r    = kmpr_ch_send_text($c['network'], $c['chat'], kmpr_ch_e($text), $link ? array(array(array('text' => $btn, 'url' => $link))) : array(), true, !empty($c['silent']));
        $r[2] = kmpr_ch_mid($r);
        kmpr_ch_recent_add($item, $c, array($r[0], $r[0] ? 'ارسال شد' : $r[1], $r[2]));
        kmpr_ch_fail_track($c, $r[0], $r[1], $item);
        if ($r[0]) {
            $ok++;
            kmpr_ch_stats_add($c['id']);
            kmpr_ch_slot_set(array($c['id']), time());
        }
        $res[] = kmpr_ch_channel_label($c) . ': ' . ($r[0] ? 'ارسال شد' : $r[1]);
    }
    return array($ok > 0, implode(' | ', $res));
}

/** Queue jobs: cancel one, send one now, retry one channel (links from the dashboard / log). */
add_action('admin_post_kmpr_ch_job', function () {
    kmpr_ch_guard('kmpr_ch_job');
    $act  = sanitize_key($_GET['act'] ?? ''); // phpcs:ignore WordPress.Security.NonceVerification
    $key  = sanitize_text_field(wp_unslash($_GET['key'] ?? '')); // phpcs:ignore WordPress.Security.NonceVerification
    $ch   = sanitize_key($_GET['ch'] ?? ''); // phpcs:ignore WordPress.Security.NonceVerification
    $tab  = sanitize_key($_GET['tab'] ?? 'dashboard'); // phpcs:ignore WordPress.Security.NonceVerification
    $msg  = array(false, 'کاری انجام نشد.');
    if ($act === 'cancel') {
        $n = 0;
        foreach (kmpr_ch_upcoming(200) as $u) {
            if ($u['key'] === $key) {
                if ($u['ts']) {
                    $args = $u['mode'] === 'auto' ? array($u['key']) : array($u['key'], $u['mode'], $u['only']);
                    $n   += wp_unschedule_event($u['ts'], 'kmpr_ch_send', $args) ? 1 : 0;
                } else {
                    $h = kmpr_ch_held();
                    unset($h[$key]);
                    update_option('kmpr_ch_held', $h, false);
                    $n++;
                }
            }
        }
        $msg = array((bool) $n, $n ? 'از صف حذف شد.' : 'در صف پیدا نشد.');
    } elseif ($act === 'now' || $act === 'retry') {
        $r   = kmpr_ch_queue_now($key, $act === 'retry' && $ch ? array($ch) : array());
        $msg = array($r[0], $r[1]);
    } elseif ($act === 'clearlog') {
        delete_option('kmpr_ch_recent');
        delete_option('kmpr_ch_fails');
        $msg = array(true, 'گزارش پاک شد.');
    }
    kmpr_ui_flash('ch', $msg[1], $msg[0]);
    kmpr_ch_back($tab);
});

/** Use a found chat as the preview chat. */
add_action('admin_post_kmpr_ch_use_chat', function () {
    kmpr_ch_guard('kmpr_ch_use_chat');
    $net  = sanitize_key($_GET['net'] ?? ''); // phpcs:ignore WordPress.Security.NonceVerification
    $chat = sanitize_text_field(wp_unslash($_GET['chat'] ?? '')); // phpcs:ignore WordPress.Security.NonceVerification
    if (isset(kmpr_ch_networks()[$net]) && preg_match('/^-?\d{3,20}$/', $chat)) {
        $s                  = kmpr_ch_settings(true);
        $s['preview'][$net] = $chat;
        kmpr_ch_save_settings($s);
        kmpr_ui_flash('ch', 'چت پیش‌نمایش ' . kmpr_ch_networks()[$net] . ' ذخیره شد.', true);
    }
    kmpr_ch_back('bots');
});

/** Meta box actions: resend to all / preview. */
add_action('admin_post_kmpr_ch_item', function () {
    $pid = absint($_GET['post'] ?? 0); // phpcs:ignore WordPress.Security.NonceVerification
    if (!$pid || !current_user_can('edit_post', $pid) || !current_user_can('publish_posts')) {
        wp_die('دسترسی ندارید.', '', array('response' => 403));
    }
    check_admin_referer('kmpr_ch_item_' . $pid);
    $act = sanitize_key($_GET['act'] ?? ''); // phpcs:ignore WordPress.Security.NonceVerification
    $key = kmpr_ch_key_post($pid);
    if ($act === 'preview') {
        $r = kmpr_ch_preview($key, sanitize_key($_GET['net'] ?? 'telegram')); // phpcs:ignore WordPress.Security.NonceVerification
    } else {
        $r = kmpr_ch_queue_now($key);
    }
    set_transient('kmpr_ch_notice_' . get_current_user_id(), $r, 120);
    wp_safe_redirect(get_edit_post_link($pid, 'raw'));
    exit;
});

add_action('admin_notices', function () {
    $k = 'kmpr_ch_notice_' . get_current_user_id();
    $r = get_transient($k);
    if (!$r) {
        return;
    }
    delete_transient($k);
    echo '<div class="notice ' . ($r[0] ? 'notice-success' : 'notice-warning') . ' is-dismissible"><p><b>کانال‌ها:</b> ' . esc_html($r[1]) . '</p></div>';
});

/* -------------------------------------------------------------------------
 * Shared bits
 * ---------------------------------------------------------------------- */

function kmpr_ch_job_url($act, $key, $tab = 'dashboard', $ch = '')
{
    return wp_nonce_url(add_query_arg(array('action' => 'kmpr_ch_job', 'act' => $act, 'key' => $key, 'ch' => $ch, 'tab' => $tab), admin_url('admin-post.php')), 'kmpr_ch_job');
}

/** Rendered message (Telegram look). */
function kmpr_ch_preview_html($key, $net = 'telegram')
{
    $item = kmpr_ch_item($key);
    if (!$item) {
        return '';
    }
    $m   = kmpr_ch_compose($item, kmpr_ch_preview_channel($net, $item['source']));
    $img = $m['photo'] ? wp_get_attachment_image_url($m['photo'], 'medium_large') : '';
    $out = '<div class="kmpr-ui-preview">';
    if ($img) {
        $out .= '<img src="' . esc_url($img) . '" alt="' . esc_attr($item['title']) . '" loading="lazy">';
    }
    $out .= wp_kses($m['html'], array('b' => array(), 'i' => array(), 's' => array(), 'a' => array('href' => array())));
    if ($m['buttons']) {
        $out .= '<div class="btns">';
        foreach ($m['buttons'] as $row) {
            foreach ($row as $b) {
                $out .= '<span>' . esc_html($b['text']) . '</span>';
            }
        }
        $out .= '</div>';
    }
    return $out . '</div><p class="muted" style="font-size:12px;margin:6px 0 0">' . esc_html(kmpr_ui_n($m['length'])) . ' نویسه' . ($m['photo'] ? ' · با عکس (حداکثر ۱۰۲۴)' : ' · بدون عکس') . '</p>';
}

/** Status of one channel row: [label, state]. */
function kmpr_ch_channel_state($c)
{
    if (empty($c['chat'])) {
        return array('شناسه وارد نشده', '');
    }
    if (!kmpr_ch_bot_ready($c['network'])) {
        return array('ربات تنظیم نشده', 'bad');
    }
    if (empty($c['active'])) {
        return array('خاموش', '');
    }
    if (kmpr_ch_fails($c['id']) >= 3) {
        return array('خطا در ارسال', 'bad');
    }
    return array('فعال', 'ok');
}

/** Pause button form. */
function kmpr_ch_pause_form($tab)
{
    $paused = kmpr_ch_paused();
    return '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">' . wp_nonce_field('kmpr_ch_pause', '_wpnonce', true, false)
        . '<input type="hidden" name="action" value="kmpr_ch_pause"><input type="hidden" name="tab" value="' . esc_attr($tab) . '"><input type="hidden" name="paused" value="' . ($paused ? '0' : '1') . '">'
        . '<button class="button' . ($paused ? ' button-primary' : '') . '"' . ($paused ? '' : ' data-confirm="ارسال به همه کانال‌ها متوقف شود؟ موارد سررسیده نگه داشته می‌شوند و بعد از ادامه، با فاصله ارسال می‌شوند."') . '>' . kmpr_ui_icon($paused ? 'play' : 'pause', 16) . ($paused ? 'ادامه ارسال' : 'توقف همه ارسال‌ها') . '</button></form>';
}

/* -------------------------------------------------------------------------
 * Page
 * ---------------------------------------------------------------------- */

function kmpr_ch_page()
{
    if (!current_user_can('manage_options')) {
        return;
    }
    $tabs = kmpr_ch_tabs();
    $tab  = sanitize_key($_GET['tab'] ?? 'dashboard'); // phpcs:ignore WordPress.Security.NonceVerification
    $tab  = isset($tabs[$tab]) ? $tab : 'dashboard';
    $s    = kmpr_ch_settings(true);
    $badge = !$s['enabled'] ? kmpr_ui_pill('ماژول خاموش', 'warn') : ($s['paused'] ? kmpr_ui_pill('متوقف', 'warn') : kmpr_ui_pill('در حال کار', 'ok'));
    kmpr_ui_open(
        'انتشار در کانال‌های تلگرام و بله',
        'هر <b>مقاله و درس</b>، <b>محصول و نسخه تازه</b>، <b>بازی</b>، <b>نمونه‌کار و خدمت</b> و <b>ابزار رایگان</b> با عکس، خلاصه، هشتگ و دکمه لینک به سایت، خودکار در کانال‌هایی که مشخص می‌کنید منتشر می‌شود؛ داخل ساعت مجاز و با فاصله.',
        kmpr_ch_pause_form($tab),
        ' ' . $badge
    );
    $extra = kmpr_ui_flash_print('ch');
    if ($s['paused']) {
        echo kmpr_ui_note('ارسال <b>متوقف</b> است: چیزی در کانال‌ها منتشر نمی‌شود (ارسال دستی همچنان کار می‌کند). موارد سررسیده نگه داشته می‌شوند.', 'warn', 'pause'); // phpcs:ignore
    }
    if (!$s['enabled']) {
        echo kmpr_ui_note('ماژول کانال‌ها <b>خاموش</b> است؛ از «زمان‌بندی» روشنش کنید.', 'warn', 'warn'); // phpcs:ignore
    }
    kmpr_ui_tabs($tabs, $tab, kmpr_ch_admin_url());
    call_user_func('kmpr_ch_tab_' . $tab, $s, $extra);
    kmpr_ui_close();
}

/* ---------- Dashboard ---------- */

function kmpr_ch_tab_dashboard($s)
{
    $nets     = kmpr_ch_networks();
    $channels = kmpr_ch_channels();
    $live     = array_filter($channels, 'kmpr_ch_channel_live');
    $up       = kmpr_ch_upcoming(12);
    $recent   = kmpr_ch_recent();
    $ready    = array_filter(array_keys($nets), 'kmpr_ch_bot_ready');
    $fail24   = kmpr_ch_failed_24h();
    $sent7    = 0;
    foreach ($channels as $c) {
        $sent7 += kmpr_ch_sent_count($c['id'], 7);
    }
    $next = 0;
    foreach ($up as $u) {
        if ($u['ts']) {
            $next = $u;
            break;
        }
    }
    $next_item = $next ? kmpr_ch_item($next['key']) : null;
    kmpr_ui_tiles(array(
        array('ربات‌ها', $ready ? implode(' و ', array_intersect_key($nets, array_flip($ready))) : 'تنظیم نشده', $ready ? 'ok' : 'bad', 'تلگرام / بله', kmpr_ch_admin_url('bots')),
        array('کانال‌های فعال', kmpr_ui_n(count($live)) . ' از ' . kmpr_ui_n(count($channels)), $live ? 'ok' : 'bad', 'فعال + شناسه + ربات', kmpr_ch_admin_url('channels')),
        array('ارسال بعدی', $next ? kmpr_ch_time_label($next['ts']) : '—', $next ? 'ok' : null, $next_item ? $next_item['title'] : 'چیزی در صف نیست'),
        array('ارسال ۷ روز', kmpr_ui_n($sent7) . ' پست', null, 'ساعت مجاز ' . kmpr_ui_n($s['win_start']) . ' تا ' . kmpr_ui_n($s['win_end'])),
        array('خطا در ۲۴ ساعت', kmpr_ui_n($fail24), $fail24 ? 'bad' : 'ok', $fail24 ? 'جزئیات در گزارش' : 'بدون خطا', kmpr_ch_admin_url('log')),
    ));
    if (!$ready || !$live) {
        kmpr_ui_steps(array(
            array('ربات', 'تلگرام می‌تواند از <b>همان ربات اعلان‌ها</b> استفاده کند؛ برای بله در @botfather ربات بسازید و توکن را در «ربات‌ها» وارد کنید.'),
            array('مدیر کانال', 'ربات را در هر کانال <b>مدیر</b> با اجازه «ارسال پیام» کنید.'),
            array('کانال‌ها', 'در «کانال‌ها» شناسه هر کانال (<code>@username</code> یا لینک) را وارد، محتوایش را انتخاب و «بررسی اتصال» را بزنید.'),
            array('روشن کنید', 'کلید «فعال» را بزنید. از این به بعد هر مورد تازه خودکار، داخل ساعت مجاز و با فاصله منتشر می‌شود.'),
        ));
    }

    echo '<div class="kmpr-ui-layout"><div class="kmpr-ui-main">';
    kmpr_ui_card_open('', 'وضعیت کانال‌ها', 'ارسال امروز و ۷ روز اخیر، آخرین پست و خطاهای پشت‌سرهم هر کانال.');
    echo '<div class="kmpr-ui-grid2">';
    foreach ($channels as $c) {
        $st   = kmpr_ch_channel_state($c);
        $last = null;
        foreach ($recent as $r) {
            if ($r['ch'] === $c['id']) {
                $last = $r;
                break;
            }
        }
        $url = kmpr_ch_channel_url($c);
        echo '<div class="kmpr-ui-panel is-' . esc_attr($c['network']) . (empty($c['active']) ? ' is-off' : '') . '"><h3><span>' . kmpr_ui_net($c['network'], $nets[$c['network']]) . '<bdi>' . esc_html($c['name']) . '</bdi></span>' . kmpr_ui_pill($st[0], $st[1]) . '</h3>'; // phpcs:ignore
        echo '<div class="kmpr-ui-panel-body"><div class="kmpr-ui-stat"><span><b>' . esc_html(kmpr_ui_n(kmpr_ch_sent_count($c['id'], 1))) . '</b>امروز</span><span><b>' . esc_html(kmpr_ui_n(kmpr_ch_sent_count($c['id'], 7))) . '</b>۷ روز</span>' . (kmpr_ch_fails($c['id']) ? '<span style="color:var(--bad)"><b style="color:inherit">' . esc_html(kmpr_ui_n(kmpr_ch_fails($c['id']))) . '</b>خطای پیاپی</span>' : '') . '</div>';
        echo '<p class="muted" style="font-size:12px">' . esc_html(implode('، ', array_map('kmpr_ch_source_label', (array) $c['sources'])) ?: 'محتوایی انتخاب نشده') . '</p>';
        if ($last) {
            echo '<p style="font-size:12px;margin:0">' . ($last['ok'] ? kmpr_ui_pill('آخرین ارسال', 'ok') : kmpr_ui_pill('ناموفق', 'bad')) . ' ' . esc_html(mb_substr($last['title'], 0, 50)) . ' <span class="muted">· ' . esc_html(kmpr_ch_time_label($last['t'])) . '</span></p>'; // phpcs:ignore
        }
        echo '<p class="kmpr-ui-inline" style="margin:10px 0 0">' . ($url ? '<a class="button button-small" target="_blank" rel="noopener" href="' . esc_url($url) . '">' . kmpr_ui_icon('link', 14) . 'باز کردن کانال</a>' : '') . '<a class="button button-small" href="' . esc_url(kmpr_ch_admin_url('channels') . '#ch-' . $c['id']) . '">ویرایش</a></p></div></div>'; // phpcs:ignore
    }
    if (!$channels) {
        echo '<p class="kmpr-ui-empty">هنوز کانالی تعریف نشده است. <a href="' . esc_url(kmpr_ch_admin_url('channels')) . '">افزودن کانال</a></p>';
    }
    echo '</div>';
    kmpr_ui_card_close();

    kmpr_ui_card_open('', 'در صف', 'زمان هر ارسال به وقت تهران. «همین حالا» فاصله و ساعت مجاز را نادیده می‌گیرد.');
    kmpr_ch_render_upcoming($up, 'dashboard');
    kmpr_ui_card_close();

    kmpr_ui_card_open('', 'ارسال‌های اخیر', '', '', '<a class="button button-small" href="' . esc_url(kmpr_ch_admin_url('log')) . '">همه گزارش</a>');
    kmpr_ch_render_recent(array_slice($recent, 0, 10), 'dashboard');
    kmpr_ui_card_close();
    echo '</div><aside class="kmpr-ui-side">';
    kmpr_ch_side_sample();
    echo '</aside></div>';
}

function kmpr_ch_render_upcoming($up, $tab)
{
    if (!$up) {
        echo '<p class="kmpr-ui-empty">چیزی در صف نیست.</p>';
        return;
    }
    echo '<div class="kmpr-ui-tblw"><table class="kmpr-ui-tbl is-stack"><thead><tr><th>زمان</th><th>مورد</th><th>کانال‌ها</th><th></th></tr></thead><tbody>';
    foreach ($up as $u) {
        $item = kmpr_ch_item($u['key']);
        if (!$item) {
            continue;
        }
        $targets = kmpr_ch_targets($item, $u['mode'] === 'auto' ? array() : $u['only']);
        $edit    = get_edit_post_link($item['post_id']);
        echo '<tr><td class="muted" style="white-space:nowrap">' . ($u['ts'] ? esc_html(kmpr_ch_time_label($u['ts'])) : kmpr_ui_pill('نگه‌داشته', 'warn')) . ($u['mode'] === 'm' ? ' ' . kmpr_ui_pill('دستی') : '') . '</td>' // phpcs:ignore
            . '<td><a href="' . esc_url((string) $edit) . '">' . esc_html($item['title']) . '</a><br><small class="muted">' . esc_html(kmpr_ch_source_label($item['source'])) . '</small></td>'
            . '<td>' . esc_html($targets ? implode('، ', array_map('kmpr_ch_channel_label', $targets)) : 'هیچ کانال فعالی') . '</td>'
            . '<td class="kmpr-ui-inline">' . ($u['ts'] > time() + 60 ? '<a class="button button-small" data-confirm="همین حالا ارسال شود؟" href="' . esc_url(kmpr_ch_job_url('now', $u['key'], $tab)) . '">همین حالا</a>' : '') . '<a class="button button-small button-danger" data-confirm="این مورد از صف حذف شود؟" href="' . esc_url(kmpr_ch_job_url('cancel', $u['key'], $tab)) . '">حذف از صف</a></td></tr>';
    }
    echo '</tbody></table></div>';
}

function kmpr_ch_render_recent($recent, $tab)
{
    if (!$recent) {
        echo '<p class="kmpr-ui-empty">هنوز ارسالی انجام نشده است.</p>';
        return;
    }
    echo '<div class="kmpr-ui-tblw"><table class="kmpr-ui-tbl is-stack"><thead><tr><th>زمان</th><th>مورد</th><th>کانال</th><th>نتیجه</th></tr></thead><tbody>';
    foreach ($recent as $r) {
        $edit = !empty($r['post']) ? get_edit_post_link($r['post']) : '';
        echo '<tr><td class="muted" style="white-space:nowrap">' . esc_html(kmpr_ch_time_label($r['t'])) . '</td><td>' . ($edit ? '<a href="' . esc_url($edit) . '">' . esc_html($r['title']) . '</a>' : esc_html($r['title'])) . '</td>'
            . '<td><span class="kmpr-ui-inline">' . kmpr_ui_net($r['net'], kmpr_ch_networks()[$r['net']] ?? '') . esc_html($r['name']) . '</span></td><td>'; // phpcs:ignore
        if (!empty($r['ok'])) {
            echo kmpr_ui_pill('ارسال شد', 'ok') . (!empty($r['url']) ? ' <a target="_blank" rel="noopener" href="' . esc_url($r['url']) . '">دیدن پیام</a>' : ''); // phpcs:ignore
        } else {
            echo kmpr_ui_pill('ناموفق', 'bad') . (!empty($r['key']) && $r['key'] !== 'text' ? ' <a class="button button-small" href="' . esc_url(kmpr_ch_job_url('retry', $r['key'], $tab, $r['ch'])) . '">ارسال دوباره</a>' : '') . '<span class="err">' . esc_html($r['msg']) . '</span>'; // phpcs:ignore
        }
        echo '</td></tr>';
    }
    echo '</tbody></table></div>';
}

/** Side box: sample message of the latest published item. */
function kmpr_ch_side_sample($source = '')
{
    $types = kmpr_ch_source_types($source ? array($source) : null);
    $ids   = $types ? get_posts(array('post_type' => array_values($types), 'post_status' => 'publish', 'has_password' => false, 'posts_per_page' => 1, 'fields' => 'ids', 'no_found_rows' => true)) : array();
    if (!$ids) {
        echo '<div class="kmpr-ui-box"><h2>نمونه پیام</h2><p>هنوز موردی منتشر نشده است.</p></div>';
        return;
    }
    echo '<div class="kmpr-ui-box"><h2>نمونه پیام</h2><p>بر پایه «' . esc_html(get_the_title($ids[0])) . '» — همان چیزی که در کانال دیده می‌شود.</p>' . kmpr_ch_preview_html(kmpr_ch_key_post($ids[0])) . '</div>'; // phpcs:ignore
}

/* ---------- Channels ---------- */

function kmpr_ch_form_open($form)
{
    echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
    wp_nonce_field('kmpr_ch_save');
    // Enter key = save (first submit button wins).
    echo '<button type="submit" name="do" value="save" tabindex="-1" aria-hidden="true" class="kmpr-ui-sr"></button>';
    echo '<input type="hidden" name="action" value="kmpr_ch_save"><input type="hidden" name="_form" value="' . esc_attr($form) . '">';
}

function kmpr_ch_channel_row($c, $i)
{
    $nets  = kmpr_ch_networks();
    $base  = 'channels[' . $i . ']';
    $new   = $c['id'] === '';
    $st    = $new ? array('تازه', '') : kmpr_ch_channel_state($c);
    $url   = $new ? '' : kmpr_ch_channel_url($c);
    $cats  = get_categories(array('hide_empty' => false, 'number' => 60));
    $h     = '<div class="kmpr-ui-panel is-' . esc_attr($c['network']) . (empty($c['active']) ? ' is-off' : '') . '" id="ch-' . esc_attr($c['id'] ?: 'new') . '">';
    $h    .= '<h3><span>' . kmpr_ui_net($c['network'], $nets[$c['network']]) . '<bdi>' . esc_html($new ? 'کانال تازه' : $c['name']) . '</bdi>' . kmpr_ui_pill($st[0], $st[1]) . '</span>' . kmpr_ui_switch($base . '[active]', $c['active'], 'فعال', true) . '</h3>';
    $h    .= '<div class="kmpr-ui-panel-body"><input type="hidden" name="' . esc_attr($base) . '[id]" value="' . esc_attr($c['id']) . '">';
    $h    .= '<p><label class="kmpr-ui-l">نام نمایشی</label><input type="text" class="w-full" name="' . esc_attr($base) . '[name]" value="' . esc_attr($c['name']) . '" placeholder="مثلاً «مقالات و آموزش»"></p>';
    $h    .= '<p class="kmpr-ui-inline"><select name="' . esc_attr($base) . '[network]" aria-label="پیام‌رسان">';
    foreach ($nets as $k => $l) {
        $h .= '<option value="' . esc_attr($k) . '"' . selected($c['network'], $k, false) . '>' . esc_html($l) . '</option>';
    }
    $h .= '</select><input type="text" class="ltr" style="flex:1;min-width:150px" name="' . esc_attr($base) . '[chat]" value="' . esc_attr($c['chat']) . '" placeholder="@channel یا t.me/… یا ble.ir/… یا ‎-100…" aria-label="شناسه کانال"></p>';
    $h .= '<p><label class="kmpr-ui-l">چه محتوایی بگیرد؟</label><span class="kmpr-ui-checks">';
    foreach (kmpr_ch_sources() as $k => $src) {
        $h .= '<label><input type="checkbox" name="' . esc_attr($base) . '[sources][]" value="' . esc_attr($k) . '"' . checked(in_array($k, (array) $c['sources'], true), true, false) . '> ' . esc_html($src['icon'] . ' ' . $src['label']) . (kmpr_ch_source_on($k) ? '' : ' <small class="muted">(خاموش)</small>') . '</label>';
    }
    $h .= '</span></p>';
    $h .= '<details class="kmpr-ui-how"><summary>تنظیمات بیشتر</summary>';
    $h .= '<p><label class="kmpr-ui-l">لینک عمومی کانال (اختیاری)</label><input type="url" class="w-full ltr" name="' . esc_attr($base) . '[public_url]" value="' . esc_attr($c['public_url']) . '" placeholder="' . esc_attr(kmpr_ch_auto_url($c['network'], $c['chat']) ?: 'https://t.me/…') . '"><span class="kmpr-ui-help">برای کانال با @username خودکار ساخته می‌شود؛ در فوتر، اسکیما و پایان مقاله‌ها نمایش داده می‌شود.</span></p>';
    $h .= '<p><label class="kmpr-ui-l">هشتگ‌های همیشگی</label><input type="text" class="w-full" name="' . esc_attr($base) . '[hashtags]" value="' . esc_attr($c['hashtags']) . '" placeholder="#طراحی_سایت #کوروش_محمدپور"></p>';
    $h .= '<p><label class="kmpr-ui-l">خط پایانی پیام</label><input type="text" class="w-full" name="' . esc_attr($base) . '[footer]" value="' . esc_attr($c['footer']) . '" placeholder="خالی = امضای پیش‌فرض «متن پیام»"></p>';
    if ($cats) {
        $h .= '<p><label class="kmpr-ui-l">فقط مقاله‌های این دسته‌ها (خالی = همه)</label><span class="kmpr-ui-checks">';
        foreach ($cats as $cat) {
            $h .= '<label><input type="checkbox" name="' . esc_attr($base) . '[article_cats][]" value="' . (int) $cat->term_id . '"' . checked(in_array((int) $cat->term_id, (array) $c['article_cats'], true), true, false) . '> ' . esc_html($cat->name) . '</label>';
        }
        $h .= '</span></p>';
    }
    $h .= '<p>' . kmpr_ui_switch($base . '[silent]', $c['silent'], 'ارسال بی‌صدا (بدون اعلان برای اعضا)') . '</p></details>';
    if (!$new) {
        $h .= '<p class="kmpr-ui-inline" style="margin:12px 0 0"><button class="button button-small" name="do" value="check:' . esc_attr($c['id']) . '">' . kmpr_ui_icon('check', 14) . 'ذخیره و بررسی اتصال</button>'
            . ($url ? '<a class="button button-small" target="_blank" rel="noopener" href="' . esc_url($url) . '">' . kmpr_ui_icon('link', 14) . 'باز کردن</a>' : '')
            . '<button class="button button-small button-danger" name="do" value="remove:' . esc_attr($i) . '" data-confirm="کانال «' . esc_attr($c['name']) . '» حذف شود؟ گزارش ارسال‌های قبلی می‌ماند.">' . kmpr_ui_icon('trash', 14) . 'حذف</button></p>';
    }
    return $h . '</div></div>';
}

function kmpr_ch_tab_channels($s)
{
    kmpr_ch_form_open('channels');
    echo '<div class="kmpr-ui-layout"><div class="kmpr-ui-main">';
    kmpr_ui_card_open(1, 'کانال‌ها', 'هر ردیف یک کانال تلگرام یا بله است و مشخص می‌کند چه محتوایی بگیرد. «بررسی اتصال» چیزی منتشر نمی‌کند. کانال بدون شناسه همیشه خاموش می‌ماند.', 'ch-list', '<button type="button" class="button button-small" id="kmpr-ch-add">' . kmpr_ui_icon('plus', 14) . 'افزودن کانال</button>');
    echo '<div class="kmpr-ui-grid2" id="kmpr-ch-rows">';
    foreach ($s['channels'] as $i => $c) {
        echo kmpr_ch_channel_row($c, $i); // phpcs:ignore
    }
    echo '</div>';
    $tpl = kmpr_ch_channel_row(array('id' => '', 'name' => '', 'network' => 'telegram', 'chat' => '', 'public_url' => '', 'sources' => array('article'), 'article_cats' => array(), 'hashtags' => '', 'footer' => '', 'silent' => 0, 'active' => 1), '__i__');
    echo '<template id="kmpr-ch-tpl">' . $tpl . '</template>'; // phpcs:ignore
    echo '<script>(function(){var n=0,b=document.getElementById("kmpr-ch-add");b&&b.addEventListener("click",function(){var t=document.getElementById("kmpr-ch-tpl").innerHTML.replace(/__i__/g,"new"+(n++)+"x"+Date.now());var w=document.createElement("div");w.innerHTML=t;var el=w.firstElementChild;document.getElementById("kmpr-ch-rows").appendChild(el);el.scrollIntoView({behavior:"smooth",block:"center"});var i=el.querySelector("input[type=text]");i&&i.focus();});})();</script>';
    kmpr_ui_card_close();
    echo '</div><aside class="kmpr-ui-side"><div class="kmpr-ui-box kmpr-ui-save"><button class="button button-primary" name="do" value="save">ذخیره کانال‌ها</button></div>';
    echo '<div class="kmpr-ui-box"><h2>شناسه کانال</h2><p><code>@username</code>، <code>t.me/username</code>، <code>ble.ir/username</code> یا شناسه عددی <code>-100…</code> (کانال خصوصی). لینک دعوت (<code>t.me/+…</code>) قابل استفاده نیست.</p><p>ربات باید در کانال <b>مدیر</b> با اجازه «ارسال پیام» باشد.</p></div>';
    echo '<div class="kmpr-ui-box"><h2>بی‌صدا</h2><p>پست بی‌صدا برای اعضا اعلان نمی‌فرستد؛ برای کانال‌های پرحجم (مثلاً ابزارها) مناسب است.</p></div></aside></div></form>';
}

/* ---------- Bots ---------- */

function kmpr_ch_tab_bots($s, $extra)
{
    $raw  = kmpr_ch_bots_raw();
    $nets = kmpr_ch_networks();
    kmpr_ch_form_open('bots');
    echo '<div class="kmpr-ui-layout"><div class="kmpr-ui-main">';
    if (is_array($extra) && !empty($extra['chats'])) {
        kmpr_ui_card_open('', 'چت‌های پیدا شده — ' . $nets[$extra['net']], 'یکی را به‌عنوان «چت پیش‌نمایش» انتخاب کنید (کانال‌ها را در «کانال‌ها» اضافه کنید).');
        echo '<div class="kmpr-ui-tblw"><table class="kmpr-ui-tbl"><tbody>';
        foreach ($extra['chats'] as $id => $label) {
            echo '<tr><td class="ltr"><code>' . esc_html($id) . '</code></td><td>' . esc_html($label) . '</td><td><a class="button button-small" href="' . esc_url(wp_nonce_url(add_query_arg(array('action' => 'kmpr_ch_use_chat', 'net' => $extra['net'], 'chat' => $id), admin_url('admin-post.php')), 'kmpr_ch_use_chat')) . '">چت پیش‌نمایش شود</a></td></tr>';
        }
        echo '</tbody></table></div>';
        kmpr_ui_card_close();
    }
    kmpr_ui_card_open(1, 'ربات‌ها', 'یک ربات برای هر پیام‌رسان کافی است. توکن هیچ‌جا کامل نمایش داده نمی‌شود؛ خالی گذاشتن فیلد یعنی همان توکن قبلی بماند.');
    echo '<div class="kmpr-ui-grid2">';
    foreach ($nets as $net => $label) {
        $b   = $raw[$net];
        $cfg = kmpr_ch_bot_cfg($net);
        $mode = array('const' => array('از wp-config', 'ok'), 'owner' => array('ربات اعلان‌ها', 'ok'), 'own' => array('ربات اختصاصی ' . kmpr_ch_mask($cfg['token']), 'ok'), 'none' => array('تنظیم نشده', 'bad'))[$cfg['mode']];
        echo '<div class="kmpr-ui-panel is-' . esc_attr($net) . '"><h3><span>' . kmpr_ui_net($net, $label) . '</span>' . kmpr_ui_pill($mode[0], $mode[1]) . '</h3>'; // phpcs:ignore
        if ($cfg['mode'] === 'const') {
            echo kmpr_ui_note('توکن با ثابت <code>' . ($net === 'bale' ? 'KMPR_CH_BALE_TOKEN' : 'KMPR_CH_TELEGRAM_TOKEN') . '</code> در wp-config تعیین شده و بر تنظیمات این صفحه مقدم است.', 'ok', 'check'); // phpcs:ignore
        }
        if ($net === 'telegram') {
            $owner = kmpr_ch_owner_bot();
            echo '<p>' . kmpr_ui_switch('bots[telegram][use_owner]', $b['use_owner'], 'همان ربات اعلان‌ها') . '</p>'; // phpcs:ignore
            echo '<span class="kmpr-ui-help">' . ($owner ? 'ربات اعلان‌ها (' . esc_html(kmpr_ch_mask($owner)) . ') با همان آدرس API و رله. ' : 'ربات اعلان‌ها هنوز تنظیم نشده است. ') . (function_exists('kmpr_tg_settings_url') ? '<a href="' . esc_url(kmpr_tg_settings_url()) . '">تنظیمات ربات اعلان‌ها</a>' : '') . '</span>';
        }
        echo '<p style="margin-top:10px"><label class="kmpr-ui-l" for="kmpr-ch-tok-' . esc_attr($net) . '">' . ($net === 'telegram' ? 'یا توکن ربات اختصاصی' : 'توکن ربات بله') . '</label><input id="kmpr-ch-tok-' . esc_attr($net) . '" type="password" class="w-full ltr" autocomplete="new-password" name="bots[' . esc_attr($net) . '][token]" placeholder="' . esc_attr($b['token'] ? 'ذخیره شده (' . kmpr_ch_mask($b['token']) . ') — برای تغییر، توکن تازه' : '123456789:AA…') . '">';
        if ($b['token']) {
            echo '<label style="display:inline-flex;gap:6px;margin-top:6px;font-size:12px"><input type="checkbox" name="bots[' . esc_attr($net) . '][clear]" value="1"> حذف توکن ذخیره‌شده</label>';
        }
        echo '</p><p><label class="kmpr-ui-l" for="kmpr-ch-pv-' . esc_attr($net) . '">چت پیش‌نمایش (شما یا گروه مدیران)</label><span class="kmpr-ui-inline"><input id="kmpr-ch-pv-' . esc_attr($net) . '" type="text" class="ltr" style="flex:1;min-width:140px" name="preview[' . esc_attr($net) . ']" value="' . esc_attr($s['preview'][$net]) . '" placeholder="' . esc_attr(kmpr_ch_preview_chat($net) ?: '123456789') . '"><button class="button button-small" name="do" value="chats:' . esc_attr($net) . '">' . kmpr_ui_icon('chat', 14) . 'پیدا کردن Chat ID</button></span>'; // phpcs:ignore
        echo '<span class="kmpr-ui-help">پیش‌نمایش پیام‌ها به این چت می‌رود، نه به کانال.' . ($net === 'telegram' ? ' خالی + ربات اعلان‌ها = چت اعلان‌های شما.' : '') . ' برای پیدا کردن، اول به ربات «سلام» بدهید.</span></p>';
        echo '<details class="kmpr-ui-how"><summary>آدرس API / رله' . ($net === 'telegram' ? ' (برای سرور ایران)' : '') . '</summary>';
        echo '<p style="margin-top:8px"><label class="kmpr-ui-l">آدرس API</label><input type="url" class="w-full ltr" name="bots[' . esc_attr($net) . '][base]" value="' . esc_attr($b['base'] ?: kmpr_ch_default_base($net)) . '"></p>';
        if ($net === 'telegram') {
            echo '<p><label class="kmpr-ui-l">نام هدر رمز رله</label><input type="text" class="regular-text ltr" name="bots[telegram][relay_header]" value="' . esc_attr($b['relay_header']) . '"></p>';
            echo '<p><label class="kmpr-ui-l">رمز مشترک رله ' . ($b['relay_secret'] ? kmpr_ui_pill('ذخیره شده', 'ok') : '') . '</label><input type="password" class="regular-text ltr" autocomplete="new-password" name="bots[telegram][relay_secret]">' . ($b['relay_secret'] ? ' <label style="font-size:12px"><input type="checkbox" name="bots[telegram][relay_clear]" value="1"> حذف</label>' : '') . '</p>'; // phpcs:ignore
            echo '<span class="kmpr-ui-help">فقط برای ربات اختصاصی؛ «همان ربات اعلان‌ها» آدرس و رله خودش را دارد. رله = Cloudflare Worker که <code>/bot&lt;token&gt;/&lt;method&gt;</code> را به تلگرام می‌رساند.</span>';
        } else {
            echo '<span class="kmpr-ui-help">بله از سرورهای ایران در دسترس است و معمولاً تغییر این آدرس لازم نیست.</span>';
        }
        echo '</details></div>';
    }
    echo '</div>';
    kmpr_ui_card_close();
    echo '</div><aside class="kmpr-ui-side"><div class="kmpr-ui-box kmpr-ui-save"><button class="button button-primary" name="do" value="save">ذخیره ربات‌ها</button></div>';
    echo '<div class="kmpr-ui-box"><h2>ساخت ربات</h2><p>تلگرام: @BotFather ← <code>/newbot</code>. بله: @botfather در بله. توکن را اینجا وارد کنید و ربات را مدیر کانال‌ها کنید.</p><p>توکن را در گیت یا پیام‌رسان نفرستید؛ برای امنیت بیشتر از ثابت‌های wp-config استفاده کنید.</p></div></aside></div></form>';
}

/* ---------- Schedule + drip ---------- */

function kmpr_ch_tab_schedule($s)
{
    kmpr_ch_form_open('schedule');
    echo '<div class="kmpr-ui-layout"><div class="kmpr-ui-main">';
    kmpr_ui_card_open(1, 'ارسال خودکار', 'هیچ پستی بیرون از ساعت مجاز (وقت تهران) ارسال نمی‌شود؛ مورد تازه‌ای که شب منتشر شود صبح روز بعد می‌رود. دو پست یک کانال هیچ‌وقت پشت سر هم نمی‌آیند.', 'ch-auto');
    kmpr_ui_field('ماژول کانال‌ها', kmpr_ui_switch('enabled', $s['enabled'], 'روشن'), 'خاموش = هیچ چیزی صف یا ارسال نمی‌شود و لینک کانال‌ها در سایت نمایش داده نمی‌شود.');
    kmpr_ui_field('ارسال خودکار موارد تازه', kmpr_ui_switch('auto', $s['auto'], 'روشن'), 'فقط مواردی که <b>پس از راه‌اندازی</b> (' . esc_html(kmpr_ch_date($s['since'], 'j F Y')) . ') منتشر شوند؛ موارد قدیمی‌تر با ارسال تدریجی یا دستی.');
    kmpr_ui_field('ساعت مجاز', '<span class="kmpr-ui-inline">از <input type="number" min="0" max="23" name="win_start" value="' . esc_attr($s['win_start']) . '"> تا <input type="number" min="1" max="24" name="win_end" value="' . esc_attr($s['win_end']) . '"></span>', 'پیش‌فرض ۹ تا ۲۲.');
    kmpr_ui_field('فاصله دو پست هر کانال', '<input type="number" min="5" max="600" name="gap" value="' . esc_attr($s['gap']) . '"> دقیقه');
    kmpr_ui_field('تأخیر پس از انتشار', '<input type="number" min="0" max="240" name="delay" value="' . esc_attr($s['delay']) . '"> دقیقه', 'فرصت برای ذخیره کامل تصویر و فیلدها، و اصلاح اشتباه.');
    kmpr_ui_field('انتظار برای نسخه تازه', '<input type="number" min="0" max="240" name="release_wait" value="' . esc_attr($s['release_wait']) . '"> دقیقه', 'اعلام «نسخه X» پس از اولین تغییر، این‌قدر صبر می‌کند تا تغییرات بعدی همان نسخه هم در یک پست بیایند.');
    kmpr_ui_field('تلاش دوباره', '<input type="number" min="1" max="5" name="retry_max" value="' . esc_attr($s['retry_max']) . '"> بار برای هر کانال', 'ارسال ناموفق یک ساعت بعد دوباره امتحان می‌شود. سه خطای پیاپی یک کانال به تلگرام شما خبر داده می‌شود.');
    kmpr_ui_card_close();

    $sources = kmpr_ch_source_types();
    $chips   = '<span class="kmpr-ui-checks">';
    foreach ($sources as $k => $type) {
        $chips .= '<label><input type="checkbox" name="drip_sources[]" value="' . esc_attr($k) . '"' . checked(in_array($k, $s['drip']['sources'], true), true, false) . '> ' . esc_html(kmpr_ch_source_label($k)) . '</label>';
    }
    $chips .= '</span>';
    kmpr_ui_card_open(2, 'ارسال تدریجی موارد قبلی', 'محتوایی که هنوز به کانالی نرسیده را آرام‌آرام بفرستید: قدیمی‌ترین اول، هر کانال حداکثر چند پست در روز، با فاصله مساوی داخل ساعت مجاز. وقتی چیزی نماند، خودش خاموش می‌شود.', 'ch-drip', $s['drip']['on'] ? kmpr_ui_pill('در حال اجرا', 'ok') : kmpr_ui_pill('خاموش'));
    kmpr_ui_field('محتوا', $chips);
    kmpr_ui_field('سقف روزانه هر کانال', '<input type="number" min="1" max="12" name="drip_per_day" value="' . esc_attr($s['drip']['per_day']) . '"> پست', 'فاصله دو ارسال تدریجی یک کانال: ' . esc_html(kmpr_ui_n(kmpr_ch_drip_gap_min($s['win_start'], $s['win_end'], $s['drip']['per_day'], $s['gap']))) . ' دقیقه.');
    $rows = '';
    foreach (kmpr_ch_active_channels() as $c) {
        if (array_intersect($s['drip']['sources'], (array) $c['sources'])) {
            $rows .= '<tr><td>' . kmpr_ui_net($c['network'], kmpr_ch_networks()[$c['network']]) . ' ' . esc_html($c['name']) . '</td><td>' . esc_html(kmpr_ui_n(kmpr_ch_drip_backlog($c))) . ' مورد مانده</td><td class="muted">امروز ' . esc_html(kmpr_ui_n(kmpr_ch_drip_today($c['id']))) . ' از ' . esc_html(kmpr_ui_n($s['drip']['per_day'])) . '</td></tr>';
        }
    }
    kmpr_ui_field('صف هر کانال', $rows ? '<div class="kmpr-ui-tblw"><table class="kmpr-ui-tbl"><tbody>' . $rows . '</tbody></table></div>' : '<span class="muted">هیچ کانال فعالی این محتواها را نمی‌گیرد.</span>');
    kmpr_ui_field('', '<span class="kmpr-ui-inline">' . ($s['drip']['on'] ? '<button class="button" name="do" value="drip_off">' . kmpr_ui_icon('pause', 14) . 'توقف ارسال تدریجی</button>' : '<button class="button button-primary" name="do" value="drip_on" data-confirm="ارسال تدریجی موارد قبلی شروع شود؟">' . kmpr_ui_icon('play', 14) . 'شروع ارسال تدریجی</button>') . '</span>');
    kmpr_ui_card_close();
    echo '</div><aside class="kmpr-ui-side"><div class="kmpr-ui-box kmpr-ui-save"><button class="button button-primary" name="do" value="save">ذخیره زمان‌بندی</button></div>';
    echo '<div class="kmpr-ui-box"><h2>چطور زمان‌بندی می‌شود؟</h2><p>زمان = انتشار + تأخیر؛ اگر آخرین پست کانال‌های مقصد کمتر از «فاصله» پیش بوده، بعد از آن؛ اگر بیرون از ساعت مجاز افتاد، اول پنجره بعدی (با چند دقیقه پراکندگی).</p><p>کرون وردپرس با بازدید اجرا می‌شود؛ در سایت کم‌بازدید، کرون واقعی سرور (هر ۵ دقیقه <code>wp-cron.php</code>) دقیق‌تر است.</p></div></aside></div></form>';
}

/* ---------- Message ---------- */

function kmpr_ch_tab_message($s)
{
    $sample = sanitize_key($_GET['sample'] ?? 'article'); // phpcs:ignore WordPress.Security.NonceVerification
    $sample = isset(kmpr_ch_source_types()[$sample]) ? $sample : 'article';
    kmpr_ch_form_open('message');
    echo '<div class="kmpr-ui-layout"><div class="kmpr-ui-main">';
    kmpr_ui_card_open(1, 'دکمه هر نوع محتوا', 'زیر هر پست یک دکمه به صفحه همان مورد در سایت (با UTM). همین پیوند در متن پیام هم می‌آید تا اگر دکمه پذیرفته نشد، لینک بماند.');
    foreach (kmpr_ch_sources() as $k => $src) {
        kmpr_ui_field($src['icon'] . ' ' . $src['label'], '<input type="text" class="regular-text" name="buttons[' . esc_attr($k) . ']" value="' . esc_attr($s['buttons'][$k]) . '" maxlength="40">');
    }
    kmpr_ui_card_close();
    kmpr_ui_card_open(2, 'متن و گزینه‌ها', 'متن پیام از خود محتوا ساخته می‌شود: خلاصه (TL;DR / چکیده)، نکات کلیدی، دوره و شماره درس، شعار و قیمت محصول، تغییرات نسخه، ژانر بازی و هشتگ از دسته‌ها. برای هر مورد هم در صفحه ویرایشش «متن کانال» اختصاصی قابل نوشتن است.');
    kmpr_ui_field('امضای پیش‌فرض', '<input type="text" class="w-full" name="footer" value="' . esc_attr($s['footer']) . '" placeholder="مثلاً 🌐 kmpr.ir — طراحی و توسعه وب">', 'هر کانال می‌تواند خط پایانی خودش را داشته باشد.');
    kmpr_ui_field('گزینه‌ها', '<div style="display:flex;flex-direction:column;gap:6px">' . kmpr_ui_switch('photo', $s['photo'], 'با عکس شاخص (JPEG تا ۱۲۸۰ پیکسل، آپلود مستقیم)') . kmpr_ui_switch('utm', $s['utm'], 'UTM روی لینک‌ها (source = تلگرام/بله، campaign = کانال)') . kmpr_ui_switch('follow', $s['follow'], 'لینک کانال‌ها در فوتر، پایان مقاله‌ها و اسکیما') . '</div>');
    kmpr_ui_card_close();
    echo '</div><aside class="kmpr-ui-side"><div class="kmpr-ui-box kmpr-ui-save"><button class="button button-primary" name="do" value="save">ذخیره متن پیام</button></div>';
    echo '<div class="kmpr-ui-box"><h2>نمونه</h2><p class="kmpr-ui-inline">';
    foreach (kmpr_ch_source_types() as $k => $type) {
        echo '<a class="button button-small' . ($k === $sample ? ' button-primary' : '') . '" href="' . esc_url(add_query_arg('sample', $k, kmpr_ch_admin_url('message'))) . '">' . esc_html(kmpr_ch_sources()[$k]['icon']) . '</a>';
    }
    echo '</p></div>';
    kmpr_ch_side_sample($sample);
    echo '</aside></div></form>';
}

/* ---------- Manual send ---------- */

/** Recent publishable items per source for the picker. */
function kmpr_ch_manual_choices()
{
    $out = array();
    foreach (kmpr_ch_source_types() as $k => $type) {
        if (!kmpr_ch_source_on($k)) {
            continue;
        }
        $ids = get_posts(array('post_type' => $type, 'post_status' => 'publish', 'has_password' => false, 'posts_per_page' => 25, 'fields' => 'ids', 'no_found_rows' => true));
        foreach ($ids as $id) {
            $out[kmpr_ch_source_label($k)][$id] = html_entity_decode(get_the_title($id), ENT_QUOTES, 'UTF-8') . ' — ' . kmpr_ch_status_labels()[kmpr_ch_post_status($id)];
        }
    }
    return $out;
}

function kmpr_ch_tab_send($s)
{
    $live = array_values(array_filter(kmpr_ch_channels(), 'kmpr_ch_channel_live'));
    $chs  = '<span class="kmpr-ui-checks">';
    foreach ($live as $c) {
        $chs .= '<label><input type="checkbox" name="manual_channels[]" value="' . esc_attr($c['id']) . '"> ' . kmpr_ui_net_icon($c['network'], 14) . esc_html(kmpr_ch_channel_label($c)) . '</label>';
    }
    $chs .= '</span>';
    $form = function () {
        echo '<form method="post" action="' . esc_url(admin_url('admin-post.php')) . '">';
        wp_nonce_field('kmpr_ch_manual');
        echo '<input type="hidden" name="action" value="kmpr_ch_manual">';
    };
    echo '<div class="kmpr-ui-layout"><div class="kmpr-ui-main">';
    if (!$live) {
        echo kmpr_ui_note('هیچ کانال فعالی نیست. اول در «کانال‌ها» یک کانال را با شناسه و ربات فعال کنید.', 'warn', 'warn'); // phpcs:ignore
    }
    $form();
    kmpr_ui_card_open(1, 'ارسال یک مورد', 'پیش‌نمایش را برای خودتان بفرستید، یا همین حالا منتشر کنید (حتی اگر قبلاً ارسال شده باشد). ساعت مجاز و فاصله در ارسال دستی رعایت نمی‌شود.');
    $sel = '<select name="manual_post" style="width:100%;max-width:640px"><option value="">— انتخاب کنید —</option>';
    foreach (kmpr_ch_manual_choices() as $group => $items) {
        $sel .= '<optgroup label="' . esc_attr($group) . '">';
        foreach ($items as $id => $label) {
            $sel .= '<option value="' . esc_attr($id) . '">' . esc_html($label) . '</option>';
        }
        $sel .= '</optgroup>';
    }
    $sel .= '</select>';
    kmpr_ui_field('مورد', $sel . '<span class="kmpr-ui-inline" style="margin-top:8px"><span class="muted" style="font-size:12px">یا شناسه نوشته:</span><input type="number" min="1" name="manual_post_id" style="width:110px" aria-label="شناسه نوشته"></span>');
    kmpr_ui_field('کانال‌ها', $chs, 'هیچ‌کدام = همه کانال‌های فعالِ این نوع محتوا.');
    $btns = '';
    foreach (kmpr_ch_networks() as $net => $l) {
        $btns .= '<button class="button" name="do" value="preview:' . esc_attr($net) . '">' . kmpr_ui_icon('eye', 14) . 'پیش‌نمایش در ' . esc_html($l) . '</button>';
    }
    kmpr_ui_field('', '<span class="kmpr-ui-inline">' . $btns . '<button class="button button-primary" name="do" value="send" data-confirm="همین حالا در کانال(ها) منتشر شود؟">' . kmpr_ui_icon('send', 14) . 'انتشار در کانال</button></span>');
    kmpr_ui_card_close();
    echo '</form>';
    $form();
    kmpr_ui_card_open(2, 'پیام آزاد', 'یک اطلاعیه کوتاه (مثلاً تخفیف یا خبر) بدون اتصال به مطلب سایت. متن ساده است؛ لینک اختیاری به‌صورت دکمه می‌آید.');
    kmpr_ui_field('متن', '<textarea name="free_text" rows="5" maxlength="3500" placeholder="متن پیام…"></textarea>', '', '');
    kmpr_ui_field('دکمه (اختیاری)', '<span class="kmpr-ui-inline"><input type="text" name="free_btn" class="regular-text" style="max-width:200px" placeholder="متن دکمه"><input type="url" name="free_url" class="ltr" style="flex:1;min-width:200px" placeholder="https://…"></span>');
    kmpr_ui_field('کانال‌ها', $chs);
    kmpr_ui_field('', '<button class="button button-primary" name="do" value="text" data-confirm="این پیام در کانال‌های انتخاب‌شده منتشر شود؟">' . kmpr_ui_icon('send', 14) . 'ارسال پیام</button>');
    kmpr_ui_card_close();
    echo '</form></div><aside class="kmpr-ui-side"><div class="kmpr-ui-box"><h2>پیش‌نمایش کجا می‌رود؟</h2><p>به «چت پیش‌نمایش» هر پیام‌رسان (بخش ربات‌ها) — نه به کانال عمومی.</p></div></aside></div>';
}

/* ---------- Log ---------- */

function kmpr_ch_tab_log($s)
{
    kmpr_ui_card_open('', 'در صف', '');
    kmpr_ch_render_upcoming(kmpr_ch_upcoming(50), 'log');
    kmpr_ui_card_close();
    kmpr_ui_card_open('', 'گزارش ارسال‌ها', '۱۰۰ ارسال اخیر. پیام خطا بدون توکن نمایش داده می‌شود.', '', '<a class="button button-small button-danger" data-confirm="گزارش ارسال‌ها پاک شود؟ (لاگ هر مطلب می‌ماند)" href="' . esc_url(kmpr_ch_job_url('clearlog', '', 'log')) . '">پاک کردن گزارش</a>');
    kmpr_ch_render_recent(kmpr_ch_recent(), 'log');
    kmpr_ui_card_close();
}

/* -------------------------------------------------------------------------
 * Meta box: per-channel status, «ارسال نشود», custom text, send now, preview
 * ---------------------------------------------------------------------- */

add_action('add_meta_boxes', function ($type) {
    if (kmpr_ch_source_of_type($type) !== '') {
        add_meta_box('kmpr-ch-box', 'انتشار در کانال‌ها', 'kmpr_ch_meta_box', $type, 'side', 'default');
    }
});

function kmpr_ch_meta_box($post)
{
    wp_nonce_field('kmpr_ch_box', 'kmpr_ch_box_nonce');
    $source = kmpr_ch_source_of_type($post->post_type);
    $log    = get_post_meta($post->ID, '_kmpr_ch_log', true);
    $log    = is_array($log) ? $log : array();
    $status = kmpr_ch_post_status($post->ID);
    $chs    = kmpr_ch_active_channels($source, $post->ID);
    $at     = wp_next_scheduled('kmpr_ch_send', array(kmpr_ch_key_post($post->ID)));
    echo '<p style="margin-top:0"><b>' . esc_html(kmpr_ch_status_labels()[$status]) . '</b>' . ($at ? '<br><small>' . esc_html(kmpr_ch_time_label($at)) . '</small>' : '') . '</p>';
    if ($log) {
        echo '<ul style="margin:0 0 8px">';
        foreach ($log as $l) {
            echo '<li style="margin-bottom:6px">' . ($l['ok'] ? '✅ ' : '⚠️ ') . esc_html($l['name']) . ' <small>(' . esc_html(kmpr_ch_networks()[$l['net']] ?? '') . ')</small>' . (!empty($l['url']) ? ' — <a target="_blank" rel="noopener" href="' . esc_url($l['url']) . '">دیدن</a>' : '') . '<br><small style="color:#64748b">' . esc_html(kmpr_ch_time_label($l['t'])) . ($l['ok'] ? '' : ' — ' . esc_html($l['msg'])) . '</small></li>';
        }
        echo '</ul>';
    }
    if (!kmpr_ch_enabled()) {
        echo '<p><small>ماژول کانال‌ها خاموش است.</small></p>';
    } elseif (!$chs) {
        echo '<p><small>هیچ کانال فعالی این نوع محتوا را نمی‌گیرد. <a href="' . esc_url(kmpr_ch_admin_url('channels')) . '">تنظیم کانال‌ها</a></small></p>';
    } else {
        echo '<p><small>مقصد: ' . esc_html(implode('، ', array_map('kmpr_ch_channel_label', $chs))) . '</small></p>';
    }
    echo '<p><label><input type="checkbox" name="kmpr_ch_skip" value="1"' . checked((bool) get_post_meta($post->ID, '_kmpr_ch_skip', true), true, false) . '> ارسال خودکار نشود</label></p>';
    echo '<p><label for="kmpr_ch_text"><b>متن کانال</b> (اختیاری)</label><textarea id="kmpr_ch_text" name="kmpr_ch_text" rows="4" style="width:100%" maxlength="800" placeholder="خالی = متن خودکار از خلاصه و نکات">' . esc_textarea((string) get_post_meta($post->ID, '_kmpr_ch_text', true)) . '</textarea></p>';
    if ($post->post_status === 'publish') {
        $u = function ($act, $net = '') use ($post) {
            return wp_nonce_url(add_query_arg(array('action' => 'kmpr_ch_item', 'act' => $act, 'net' => $net, 'post' => $post->ID), admin_url('admin-post.php')), 'kmpr_ch_item_' . $post->ID);
        };
        echo '<p style="display:flex;flex-wrap:wrap;gap:6px">';
        if ($chs) {
            echo '<a class="button button-primary" href="' . esc_url($u('send')) . '" onclick="return confirm(\'همین حالا در همه کانال‌های مربوط منتشر شود؟\')">' . ($log ? 'ارسال دوباره' : 'ارسال همین حالا') . '</a>';
        }
        foreach (kmpr_ch_networks() as $net => $l) {
            if (kmpr_ch_bot_ready($net)) {
                echo '<a class="button" href="' . esc_url($u('preview', $net)) . '">پیش‌نمایش ' . esc_html($l) . '</a>';
            }
        }
        echo '</p><p><small>متن را اول با «به‌روزرسانی» ذخیره کنید، بعد ارسال یا پیش‌نمایش بزنید.</small></p>';
    }
}

add_action('save_post', function ($post_id) {
    if (!isset($_POST['kmpr_ch_box_nonce']) || !wp_verify_nonce(sanitize_text_field(wp_unslash($_POST['kmpr_ch_box_nonce'])), 'kmpr_ch_box') || !current_user_can('edit_post', $post_id) || wp_is_post_revision($post_id)) {
        return;
    }
    $text = isset($_POST['kmpr_ch_text']) ? trim(sanitize_textarea_field(wp_unslash($_POST['kmpr_ch_text']))) : '';
    if ($text !== '') {
        update_post_meta($post_id, '_kmpr_ch_text', mb_substr($text, 0, 800));
    } else {
        delete_post_meta($post_id, '_kmpr_ch_text');
    }
    if (!empty($_POST['kmpr_ch_skip'])) {
        update_post_meta($post_id, '_kmpr_ch_skip', 1);
        wp_clear_scheduled_hook('kmpr_ch_send', array(kmpr_ch_key_post($post_id)));
    } else {
        delete_post_meta($post_id, '_kmpr_ch_skip');
    }
}, 5);

/* List column «کانال‌ها». */
add_action('admin_init', function () {
    foreach (kmpr_ch_source_types() as $type) {
        add_filter('manage_' . $type . '_posts_columns', function ($cols) {
            $cols['kmpr_ch'] = 'کانال‌ها';
            return $cols;
        }, 20);
        add_action('manage_' . $type . '_posts_custom_column', function ($col, $post_id) {
            if ($col !== 'kmpr_ch') {
                return;
            }
            $st  = kmpr_ch_post_status($post_id);
            $ico = array('sent' => '✅', 'partial' => '◐', 'failed' => '⚠️', 'queued' => '⏳', 'held' => '⏸', 'skip' => '—', 'none' => '');
            echo '<span title="' . esc_attr(kmpr_ch_status_labels()[$st]) . '">' . esc_html(trim($ico[$st] . ' ' . kmpr_ch_status_labels()[$st])) . '</span>';
        }, 10, 2);
    }
});
