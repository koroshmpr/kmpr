<?php
/**
 * Channels — Bot API transport, dispatch + logs, posting window, per-channel gap, retries, pause, releases, drip,
 * connection checks, previews and the chat-id finder.
 *
 * Flow: an item published for the first time (after the module was set up) is queued as cron `kmpr_ch_send`
 * («post:ID», 'auto') «delay» minutes later, inside the Tehran posting window and at least «gap» minutes after the
 * previous post of every target channel (option kmpr_ch_slots). Each channel's result goes into the item log
 * (post meta _kmpr_ch_log, releases: _kmpr_ch_rel[version]); a channel that succeeded is never posted to again
 * automatically. Failed automatic sends are retried an hour later (max «retry_max» tries per channel); a channel
 * failing 3 times in a row notifies the owner on Telegram. While paused, due jobs are held (kmpr_ch_held) and
 * re-queued on resume. Older items go out through the drip (kmpr_ch_drip, every 15 minutes).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* -------------------------------------------------------------------------
 * Pure scheduling math (no WordPress calls — covered by the smoke test)
 * ---------------------------------------------------------------------- */

/** Is $ts inside [start, end) hours in $tz? */
function kmpr_ch_in_window_at($ts, $start, $end, DateTimeZone $tz)
{
    $h = (int) (new DateTimeImmutable('@' . (int) $ts))->setTimezone($tz)->format('G');
    return $h >= (int) $start && $h < (int) $end;
}

/** $ts itself when inside the window, else the next window start + $jitter_min minutes. */
function kmpr_ch_next_slot_at($ts, $start, $end, DateTimeZone $tz, $jitter_min = 0)
{
    if (kmpr_ch_in_window_at($ts, $start, $end, $tz)) {
        return (int) $ts;
    }
    $local = (new DateTimeImmutable('@' . (int) $ts))->setTimezone($tz);
    $open  = $local->setTime((int) $start, 0);
    if ((int) $local->format('G') >= (int) $end) {
        $open = $open->modify('+1 day');
    }
    return $open->getTimestamp() + 60 * (int) $jitter_min;
}

/**
 * When may a new item go out? now + delay, at least gap after the last (sent or reserved) post of every target
 * channel, moved into the window.
 *
 * @param int[] $last_by_channel Last sent/reserved timestamp per target channel.
 */
function kmpr_ch_plan_at($now, $delay_min, $gap_min, $last_by_channel, $start, $end, DateTimeZone $tz, $jitter_min = 0)
{
    $at   = (int) $now + 60 * (int) $delay_min;
    $last = $last_by_channel ? max(array_map('intval', $last_by_channel)) : 0;
    if ($last && $at < $last + 60 * (int) $gap_min) {
        $at = $last + 60 * (int) $gap_min;
    }
    return kmpr_ch_next_slot_at($at, $start, $end, $tz, $jitter_min);
}

/** Minutes between two drip posts of a channel: the window split by «per day», never below «gap». */
function kmpr_ch_drip_gap_min($start, $end, $per_day, $gap)
{
    return max((int) $gap, (int) floor(((int) $end - (int) $start) * 60 / max(1, (int) $per_day)));
}

/* -------------------------------------------------------------------------
 * Window wrappers (settings)
 * ---------------------------------------------------------------------- */

function kmpr_ch_in_window($ts = null)
{
    $s = kmpr_ch_settings();
    return kmpr_ch_in_window_at($ts ?? time(), $s['win_start'], $s['win_end'], kmpr_ch_tz());
}

function kmpr_ch_window_slot($ts)
{
    $s = kmpr_ch_settings();
    return kmpr_ch_next_slot_at($ts, $s['win_start'], $s['win_end'], kmpr_ch_tz(), kmpr_ch_in_window($ts) ? 0 : wp_rand(3, 15));
}

/* -------------------------------------------------------------------------
 * Transport
 * ---------------------------------------------------------------------- */

/** Remove every bot secret from a text. */
function kmpr_ch_redact($text, $cfg = null)
{
    $secrets = $cfg ? $cfg['secrets'] : array_merge(kmpr_ch_bot_cfg('telegram')['secrets'], kmpr_ch_bot_cfg('bale')['secrets']);
    foreach (array_filter($secrets) as $secret) {
        $text = str_replace($secret, '***', (string) $text);
    }
    return (string) $text;
}

/**
 * One Bot API request. Secrets are masked in every returned message.
 *
 * @return array [ok, msg, json, http_code]
 */
function kmpr_ch_http($net, $method, $args, $cfg = null)
{
    $cfg = $cfg ?: kmpr_ch_bot_cfg($net); // $cfg = another bot on the same network (inc/games-feedback-notify.php)
    if ($cfg['token'] === '') {
        return array(false, 'توکن ربات ' . (kmpr_ch_networks()[$net] ?? $net) . ' تنظیم نشده است.', null, 0);
    }
    $url  = $cfg['base'] . '/bot' . $cfg['token'] . '/' . $method;
    $args = array_merge(array(
        'method'      => 'POST',
        'timeout'     => 20,
        'redirection' => 0,
        'user-agent'  => 'KMPR-Channels/' . KMPR_CH_VERSION . '; ' . wp_parse_url(home_url(), PHP_URL_HOST),
    ), $args);
    $args['headers'] = array_merge($args['headers'] ?? array(), $cfg['headers']);
    $res             = wp_remote_request($url, $args);
    if (is_wp_error($res)) {
        return array(false, kmpr_ch_redact('خطای اتصال: ' . $res->get_error_message(), $cfg), null, 0);
    }
    $code = (int) wp_remote_retrieve_response_code($res);
    $body = (string) wp_remote_retrieve_body($res);
    $json = json_decode($body, true);
    $ok   = $code >= 200 && $code < 300 && (!is_array($json) || !array_key_exists('ok', $json) || $json['ok']);
    if ($ok) {
        return array(true, 'HTTP ' . $code, $json, $code);
    }
    $desc = is_array($json) && isset($json['description']) ? (string) $json['description'] : mb_substr(trim(wp_strip_all_tags($body)), 0, 300);
    return array(false, kmpr_ch_redact('HTTP ' . $code . ($desc ? ': ' . $desc : ''), $cfg), $json, $code);
}

/** JSON Bot API call. */
function kmpr_ch_call($net, $method, $params, $cfg = null)
{
    return kmpr_ch_http($net, $method, array(
        'headers' => array('Content-Type' => 'application/json'),
        'body'    => wp_json_encode($params, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ), $cfg);
}

/**
 * Multipart call: the photo is uploaded, so it works even when the bot servers cannot reach the site.
 *
 * @param array $fields Plain fields (arrays are JSON-encoded).
 * @param array $files  field name => JPEG path.
 */
function kmpr_ch_multipart($net, $method, $fields, $files)
{
    $boundary = 'kmprch' . wp_generate_password(24, false, false);
    $eol      = "\r\n";
    $body     = '';
    foreach ($fields as $k => $v) {
        if ($v === null || $v === '' || $v === false) {
            continue;
        }
        $v     = is_array($v) ? wp_json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : (is_bool($v) ? ($v ? 'true' : 'false') : (string) $v);
        $body .= '--' . $boundary . $eol . 'Content-Disposition: form-data; name="' . $k . '"' . $eol . $eol . $v . $eol;
    }
    foreach ($files as $name => $path) {
        $body .= '--' . $boundary . $eol . 'Content-Disposition: form-data; name="' . $name . '"; filename="' . $name . '.jpg"' . $eol . 'Content-Type: image/jpeg' . $eol . $eol;
        $body .= (string) file_get_contents($path) . $eol; // phpcs:ignore WordPress.WP.AlternativeFunctions
    }
    $body .= '--' . $boundary . '--' . $eol;
    return kmpr_ch_http($net, $method, array(
        'timeout' => 45,
        'headers' => array('Content-Type' => 'multipart/form-data; boundary=' . $boundary),
        'body'    => $body,
    ));
}

function kmpr_ch_mid($r)
{
    return isset($r[2]['result']['message_id']) ? (int) $r[2]['result']['message_id'] : 0;
}

/**
 * Send an item to one chat: photo + caption + button, or text + button. A refused keyboard or HTML is retried
 * without it; a failed photo falls back to text.
 *
 * @return array [ok, msg, mid]
 */
function kmpr_ch_send_to($item, $c, $chat = null)
{
    $net = $c['network'];
    if (!kmpr_ch_bot_ready($net)) {
        return array(false, 'توکن ربات ' . (kmpr_ch_networks()[$net] ?? $net) . ' تنظیم نشده است.', 0);
    }
    $chat   = $chat ?? $c['chat'];
    $m      = kmpr_ch_compose($item, $c);
    if ($m['html'] === '') {
        return array(false, 'متن پیام ساخته نشد.', 0);
    }
    $bale   = $net === 'bale';
    if ($bale) {
        $m['html'] = kmpr_ch_bale_markup($m['html']); // sent without parse_mode
    }
    $silent = !empty($c['silent']);
    $notes  = array();
    $r      = null;
    $file   = $m['photo'] ? kmpr_ch_photo_file($m['photo']) : null;

    if ($file) {
        $fields = array(
            'chat_id'              => $chat,
            'caption'              => $m['html'],
            'parse_mode'           => 'HTML',
            'disable_notification' => $silent,
            'reply_markup'         => $m['buttons'] ? array('inline_keyboard' => $m['buttons']) : '',
        );
        if ($bale) {
            unset($fields['parse_mode']);
        }
        $r = kmpr_ch_multipart($net, 'sendPhoto', $fields, array('photo' => $file['path']));
        if (!$r[0] && preg_match('/button|url|markup|keyboard/i', $r[1])) {
            unset($fields['reply_markup']);
            $r = kmpr_ch_multipart($net, 'sendPhoto', $fields, array('photo' => $file['path']));
            if ($r[0]) {
                $notes[] = 'دکمه پذیرفته نشد؛ پیوند در متن هست';
            }
        }
        if (!$r[0] && preg_match('/parse|entit/i', $r[1])) {
            unset($fields['parse_mode']);
            $fields['caption'] = mb_substr($m['plain'], 0, KMPR_CH_CAPTION_MAX);
            $r                 = kmpr_ch_multipart($net, 'sendPhoto', $fields, array('photo' => $file['path']));
        }
        if ($file['temp']) {
            wp_delete_file($file['path']);
        }
        if (!$r[0]) {
            $notes[] = 'ارسال تصویر ناموفق بود (' . $r[1] . ')؛ متن بدون تصویر رفت';
            $r       = null;
        }
    }

    if ($r === null) {
        $params = array(
            'chat_id'                  => $chat,
            'text'                     => mb_substr($m['html'], 0, 4000),
            'parse_mode'               => 'HTML',
            'disable_web_page_preview' => true,
            'disable_notification'     => $silent,
        );
        if ($bale) {
            unset($params['parse_mode']);
        }
        if ($m['buttons']) {
            $params['reply_markup'] = array('inline_keyboard' => $m['buttons']);
        }
        $r = kmpr_ch_call($net, 'sendMessage', $params);
        if (!$r[0] && preg_match('/button|url|markup|keyboard/i', $r[1])) {
            unset($params['reply_markup']);
            $r = kmpr_ch_call($net, 'sendMessage', $params);
            if ($r[0]) {
                $notes[] = 'دکمه پذیرفته نشد؛ پیوند در متن هست';
            }
        }
        if (!$r[0] && preg_match('/parse|entit/i', $r[1])) {
            unset($params['parse_mode']);
            $params['text'] = mb_substr($m['plain'], 0, 4000);
            $r              = kmpr_ch_call($net, 'sendMessage', $params);
        }
    }
    $msg = $r[0] ? 'ارسال شد' : $r[1];
    if ($notes) {
        $msg .= ' — ' . implode('؛ ', $notes);
    }
    return array((bool) $r[0], $msg, kmpr_ch_mid($r));
}

/** Plain text / HTML message to a chat (free-text manual send, owner notices). */
function kmpr_ch_send_text($net, $chat, $text, $buttons = array(), $html = false, $silent = false, $cfg = null, $extra = array())
{
    if ($html && $net === 'bale') {
        $text = kmpr_ch_bale_markup($text);
        $html = false;
    }
    $params = array(
        'chat_id'                  => $chat,
        'text'                     => mb_substr((string) $text, 0, 4000),
        'disable_web_page_preview' => true,
        'disable_notification'     => (bool) $silent,
    ) + (array) $extra;
    if ($html) {
        $params['parse_mode'] = 'HTML';
    }
    if ($buttons) {
        $params['reply_markup'] = array('inline_keyboard' => $buttons);
    }
    $r = kmpr_ch_call($net, 'sendMessage', $params, $cfg);
    if (!$r[0] && $html && preg_match('/parse|entit/i', $r[1])) {
        unset($params['parse_mode']);
        $params['text'] = kmpr_ch_plain($params['text']);
        $r              = kmpr_ch_call($net, 'sendMessage', $params, $cfg);
    }
    return $r;
}

/* -------------------------------------------------------------------------
 * Logs, stats, failures
 * ---------------------------------------------------------------------- */

/** Per-channel log of an item: [channel_id => {ok, msg, t, mid, n, name, net, url}]. */
function kmpr_ch_log_get($item)
{
    if ($item['source'] === 'release') {
        $all = get_post_meta($item['post_id'], '_kmpr_ch_rel', true);
        $log = is_array($all) && isset($all[$item['version']]) ? $all[$item['version']] : array();
    } else {
        $log = get_post_meta($item['post_id'], '_kmpr_ch_log', true);
    }
    return is_array($log) ? $log : array();
}

function kmpr_ch_log_set($item, $log)
{
    if ($item['source'] === 'release') {
        $all                    = get_post_meta($item['post_id'], '_kmpr_ch_rel', true);
        $all                    = is_array($all) ? $all : array();
        $all[$item['version']]  = $log;
        update_post_meta($item['post_id'], '_kmpr_ch_rel', array_slice($all, -12, null, true));
    } else {
        update_post_meta($item['post_id'], '_kmpr_ch_log', $log);
    }
}

function kmpr_ch_recent()
{
    $r = get_option('kmpr_ch_recent', array());
    return is_array($r) ? $r : array();
}

function kmpr_ch_recent_add($item, $c, $r)
{
    $list = kmpr_ch_recent();
    array_unshift($list, array(
        't'      => time(),
        'key'    => $item['key'],
        'post'   => (int) $item['post_id'],
        'source' => $item['source'],
        'title'  => $item['title'],
        'ch'     => $c['id'],
        'name'   => $c['name'],
        'net'    => $c['network'],
        'ok'     => (bool) $r[0],
        'msg'    => mb_substr(kmpr_ch_redact((string) $r[1]), 0, 300),
        'url'    => kmpr_ch_message_url($c, $r[2]),
    ));
    update_option('kmpr_ch_recent', array_slice($list, 0, 100), false);
}

/** Daily send counters per channel (8 days kept): {channel_id: {Ymd: n}}. */
function kmpr_ch_stats_add($chid)
{
    $st  = get_option('kmpr_ch_stats', array());
    $st  = is_array($st) ? $st : array();
    $day = kmpr_ch_local(time())->format('Ymd');
    $st[$chid][$day] = (int) ($st[$chid][$day] ?? 0) + 1;
    $keep = kmpr_ch_local(time() - 8 * DAY_IN_SECONDS)->format('Ymd');
    foreach ($st as $id => $days) {
        $st[$id] = array_filter((array) $days, function ($k) use ($keep) {
            return (string) $k > $keep;
        }, ARRAY_FILTER_USE_KEY);
    }
    update_option('kmpr_ch_stats', $st, false);
}

/** Posts sent by a channel today / in the last 7 days (Tehran days). */
function kmpr_ch_sent_count($chid, $days = 1)
{
    $st  = get_option('kmpr_ch_stats', array());
    $n   = 0;
    for ($i = 0; $i < $days; $i++) {
        $n += (int) ($st[$chid][kmpr_ch_local(time() - $i * DAY_IN_SECONDS)->format('Ymd')] ?? 0);
    }
    return $n;
}

/** Failures in the last 24 hours (panel badge). */
function kmpr_ch_failed_24h()
{
    $n = 0;
    foreach (kmpr_ch_recent() as $r) {
        if ((int) $r['t'] < time() - DAY_IN_SECONDS) {
            break;
        }
        $n += empty($r['ok']) ? 1 : 0;
    }
    return $n;
}

/** Consecutive failures of a channel. */
function kmpr_ch_fails($chid = null)
{
    $f = get_option('kmpr_ch_fails', array());
    $f = is_array($f) ? $f : array();
    return $chid === null ? $f : (int) ($f[$chid] ?? 0);
}

/** Track consecutive failures; on the 3rd one in a row the owner gets a Telegram notice. */
function kmpr_ch_fail_track($c, $ok, $msg, $item)
{
    $f = kmpr_ch_fails();
    if ($ok) {
        if (!empty($f[$c['id']])) {
            unset($f[$c['id']]);
            update_option('kmpr_ch_fails', $f, false);
        }
        return;
    }
    $f[$c['id']] = (int) ($f[$c['id']] ?? 0) + 1;
    update_option('kmpr_ch_fails', $f, false);
    if ($f[$c['id']] === 3) {
        kmpr_owner_news('trouble', 'کانال «' . $c['name'] . '» سه بار ارسال نشد', $item['title'] . ' · ' . kmpr_ch_redact($msg), 'channels/', 'ch' . $c['id']);
    }
    if ($f[$c['id']] === 3 && function_exists('kmpr_tg_send') && function_exists('kmpr_tg_token') && kmpr_tg_token()) {
        kmpr_tg_send(
            "⚠️ <b>کانال «" . esc_html($c['name']) . '» (' . esc_html(kmpr_ch_networks()[$c['network']] ?? '') . ") سه بار پشت سر هم ارسال نشد</b>\n"
            . 'آخرین مورد: ' . esc_html($item['title']) . "\n"
            . 'خطا: ' . esc_html(mb_substr(kmpr_ch_redact($msg), 0, 300)),
            array(array(array('text' => 'باز کردن «کانال‌ها»', 'url' => kmpr_ch_admin_url('log'))))
        );
    }
}

/** Reserve / record channel times for the per-channel gap. */
function kmpr_ch_slots()
{
    $s = get_option('kmpr_ch_slots', array());
    return is_array($s) ? $s : array();
}

function kmpr_ch_slot_set($chids, $ts)
{
    $s = kmpr_ch_slots();
    foreach ((array) $chids as $id) {
        $s[$id] = max((int) ($s[$id] ?? 0), (int) $ts);
    }
    update_option('kmpr_ch_slots', $s, false);
}

/* -------------------------------------------------------------------------
 * Dispatch
 * ---------------------------------------------------------------------- */

/** Target channels of an item (live ones; $only narrows to given ids, any source). */
function kmpr_ch_targets($item, $only = array())
{
    if ($only) {
        return array_values(array_filter(array_map('kmpr_ch_channel', (array) $only), function ($c) {
            return $c && kmpr_ch_channel_live($c);
        }));
    }
    return kmpr_ch_active_channels($item['source'], $item['source'] === 'release' ? 0 : $item['post_id']);
}

/**
 * Send an item to its channels and log per channel.
 *
 * @param string $key  Item key.
 * @param string $mode 'auto' (skip channels that already got it, hold while paused, retry on failure) | 'm' manual (force).
 * @param array  $only Channel ids (manual send / retry of one channel).
 * @return array Item log.
 */
function kmpr_ch_dispatch($key, $mode = 'auto', $only = array())
{
    $item = kmpr_ch_item($key);
    if (!$item || !kmpr_ch_enabled()) {
        return array();
    }
    $manual = $mode === 'm';
    $log    = kmpr_ch_log_get($item);
    if (kmpr_ch_blocked_reason($item, $manual)) {
        return $log;
    }
    if (!$manual && kmpr_ch_paused()) {
        kmpr_ch_hold($key, $mode, $only);
        return $log;
    }
    $lock = 'kmpr_ch_lock_' . md5($key);
    if (get_transient($lock)) {
        return $log;
    }
    set_transient($lock, 1, 180);
    ignore_user_abort(true);
    if (function_exists('set_time_limit')) {
        @set_time_limit(240); // phpcs:ignore
    }
    $channels = kmpr_ch_targets($item, $only);
    $max      = (int) kmpr_ch_settings()['retry_max'];
    foreach ($channels as $c) {
        $prev = $log[$c['id']] ?? null;
        if (!$manual && $prev && (!empty($prev['ok']) || (int) $prev['n'] >= $max)) {
            continue;
        }
        try {
            $r = kmpr_ch_send_to($item, $c);
        } catch (Throwable $e) {
            $r = array(false, 'خطای داخلی: ' . $e->getMessage(), 0);
        }
        $log[$c['id']] = array(
            'ok'   => (bool) $r[0],
            'msg'  => mb_substr(kmpr_ch_redact((string) $r[1]), 0, 300),
            't'    => time(),
            'mid'  => (int) $r[2],
            'n'    => ($prev && empty($prev['ok']) ? (int) $prev['n'] : 0) + 1,
            'name' => $c['name'],
            'net'  => $c['network'],
            'url'  => kmpr_ch_message_url($c, $r[2]),
        );
        kmpr_ch_log_set($item, $log);
        kmpr_ch_recent_add($item, $c, $r);
        kmpr_ch_fail_track($c, $r[0], $r[1], $item);
        if ($r[0]) {
            kmpr_ch_stats_add($c['id']);
            kmpr_ch_slot_set(array($c['id']), time());
        }
    }
    delete_transient($lock);
    if (!$manual) {
        foreach ($channels as $c) {
            $l = $log[$c['id']] ?? null;
            if ($l && empty($l['ok']) && (int) $l['n'] < $max) {
                kmpr_ch_schedule($key, kmpr_ch_window_slot(time() + HOUR_IN_SECONDS), 'auto');
                break;
            }
        }
    }
    do_action('kmpr_ch_dispatched', $key, $log);
    return $log;
}
add_action('kmpr_ch_send', 'kmpr_ch_dispatch', 10, 3);

/** Schedule a job (no duplicate of the same job). Returns the time or false. */
function kmpr_ch_schedule($key, $at, $mode = 'auto', $only = array())
{
    $args = $mode === 'auto' ? array($key) : array($key, $mode, array_values((array) $only));
    $next = wp_next_scheduled('kmpr_ch_send', $args);
    if ($next) {
        return $next;
    }
    $ok = wp_schedule_single_event((int) $at, 'kmpr_ch_send', $args);
    return ($ok && !is_wp_error($ok)) ? (int) $at : false;
}

/**
 * Queue an item automatically: after the delay, inside the window, «gap» after the last post of each target channel.
 *
 * @return int|false Scheduled time.
 */
function kmpr_ch_queue($key, $delay = null)
{
    $item = kmpr_ch_item($key);
    if (!$item) {
        return false;
    }
    $args = array($key);
    if ($t = wp_next_scheduled('kmpr_ch_send', $args)) {
        return $t;
    }
    $targets = kmpr_ch_targets($item);
    if (!$targets) {
        return false;
    }
    $s     = kmpr_ch_settings();
    $slots = kmpr_ch_slots();
    $last  = array();
    foreach ($targets as $c) {
        $last[] = (int) ($slots[$c['id']] ?? 0);
    }
    // Jitter only applies when the job moves to the next window opening (morning posts don't all land at 9:00).
    $at = kmpr_ch_plan_at(time(), $delay === null ? $s['delay'] : (int) $delay, $s['gap'], $last, $s['win_start'], $s['win_end'], kmpr_ch_tz(), wp_rand(3, 15));
    kmpr_ch_slot_set(wp_list_pluck($targets, 'id'), $at);
    return kmpr_ch_schedule($key, $at);
}

/** Manual «send now»: queued for right now (window/gap/delay ignored), cron spawned. */
function kmpr_ch_queue_now($key, $only = array())
{
    $item = kmpr_ch_item($key);
    if (!$item) {
        return array(false, 'مورد پیدا نشد.');
    }
    if (!kmpr_ch_enabled()) {
        return array(false, 'ماژول کانال‌ها خاموش است.');
    }
    $why = kmpr_ch_blocked_reason($item, true);
    if ($why) {
        return array(false, $why);
    }
    $targets = kmpr_ch_targets($item, $only);
    if (!$targets) {
        return array(false, $only ? 'کانال انتخاب‌شده فعال نیست یا ربات آن تنظیم نشده است.' : 'هیچ کانال فعالی این نوع محتوا را نمی‌گیرد.');
    }
    $ids = wp_list_pluck($targets, 'id');
    sort($ids);
    if (!kmpr_ch_schedule($key, time(), 'm', $ids)) {
        return array(false, 'این مورد همین حالا در صف ارسال است.');
    }
    if (function_exists('spawn_cron')) {
        spawn_cron();
    }
    return array(true, '«' . $item['title'] . '» تا یکی دو دقیقه دیگر در ' . implode('، ', array_map('kmpr_ch_channel_label', $targets)) . ' منتشر می‌شود.');
}

/* Pause: due auto jobs are held and re-queued (with the gap) on resume. */
function kmpr_ch_hold($key, $mode, $only)
{
    $h       = get_option('kmpr_ch_held', array());
    $h       = is_array($h) ? $h : array();
    $h[$key] = array($mode, array_values((array) $only));
    update_option('kmpr_ch_held', $h, false);
}

function kmpr_ch_held()
{
    $h = get_option('kmpr_ch_held', array());
    return is_array($h) ? $h : array();
}

function kmpr_ch_set_paused($paused)
{
    $s           = kmpr_ch_settings(true);
    $s['paused'] = $paused ? 1 : 0;
    kmpr_ch_save_settings($s);
    if (!$paused) {
        $held = kmpr_ch_held();
        delete_option('kmpr_ch_held');
        foreach (array_keys($held) as $key) {
            kmpr_ch_queue($key, 1);
        }
    }
}

/* -------------------------------------------------------------------------
 * Triggers
 * ---------------------------------------------------------------------- */

/** First publish of a source post → queued (bulk imports/seeds: only the first 3 per request). */
add_action('transition_post_status', function ($new, $old, $post) {
    static $queued = 0;
    if ($new !== 'publish' || $old === 'publish' || wp_is_post_revision($post) || wp_is_post_autosave($post)) {
        return;
    }
    $source = kmpr_ch_source_of_type($post->post_type);
    if ($source === '' || (defined('WP_IMPORTING') && WP_IMPORTING)) {
        return;
    }
    $s = kmpr_ch_settings();
    if (empty($s['enabled']) || empty($s['auto']) || !kmpr_ch_source_on($source)) {
        return;
    }
    if (empty($s['since']) || strtotime($post->post_date_gmt . ' UTC') < (int) $s['since'] - HOUR_IN_SECONDS) {
        return; // re-published old items are not sent automatically (drip / manual)
    }
    if ($post->post_password !== '' || get_post_meta($post->ID, '_kmpr_ch_skip', true) || get_post_meta($post->ID, '_kmpr_ch_log', true)) {
        return;
    }
    if (++$queued > 3) {
        return; // a seed or content pack publishing many items at once; the drip sends the rest
    }
    // Meta (featured image, ACF) is saved after the status change; kmpr_ch_queue only needs the type + terms.
    kmpr_ch_queue(kmpr_ch_key_post($post->ID));
}, 20, 3);

/** A changelog line opened a new product version → release job «release_wait» minutes later (deduped per version). */
add_action('kmpr_roadmap_published', function ($pid, $ver, $title, $new_version) {
    if (!$new_version || !$ver) {
        return;
    }
    $s = kmpr_ch_settings();
    if (empty($s['enabled']) || empty($s['auto']) || !kmpr_ch_source_on('release') || get_post_status($pid) !== 'publish') {
        return;
    }
    $key  = kmpr_ch_key_release($pid, $ver);
    $item = kmpr_ch_item($key);
    if (!$item || array_filter(wp_list_pluck(kmpr_ch_log_get($item), 'ok'))) {
        return; // already announced
    }
    kmpr_ch_queue($key, (int) $s['release_wait']);
}, 10, 4);

/** Trashed / unpublished items leave the queue. */
add_action('transition_post_status', function ($new, $old, $post) {
    if ($old === 'publish' && $new !== 'publish' && kmpr_ch_source_of_type($post->post_type) !== '') {
        wp_clear_scheduled_hook('kmpr_ch_send', array(kmpr_ch_key_post($post->ID)));
    }
}, 21, 3);

/* -------------------------------------------------------------------------
 * Item status (meta box, list column)
 * ---------------------------------------------------------------------- */

function kmpr_ch_post_status($post_id)
{
    $key = kmpr_ch_key_post($post_id);
    $log = get_post_meta($post_id, '_kmpr_ch_log', true);
    if (wp_next_scheduled('kmpr_ch_send', array($key))) {
        return 'queued';
    }
    if (isset(kmpr_ch_held()[$key])) {
        return 'held';
    }
    if (!is_array($log) || !$log) {
        return get_post_meta($post_id, '_kmpr_ch_skip', true) ? 'skip' : 'none';
    }
    $ok = count(array_filter(wp_list_pluck($log, 'ok')));
    return $ok === count($log) ? 'sent' : ($ok ? 'partial' : 'failed');
}

function kmpr_ch_status_labels()
{
    return array(
        'sent'    => 'ارسال شد',
        'partial' => 'ارسال ناقص',
        'failed'  => 'ناموفق',
        'queued'  => 'در صف ارسال',
        'held'    => 'متوقف (توقف کلی)',
        'skip'    => 'ارسال نمی‌شود',
        'none'    => 'ارسال نشده',
    );
}

/** Scheduled jobs, soonest first: [{ts, key, mode, only}] (+ held jobs with ts 0 when $with_held). */
function kmpr_ch_upcoming($n = 20, $with_held = true)
{
    $out = array();
    foreach ((array) _get_cron_array() as $ts => $hooks) {
        foreach ((array) ($hooks['kmpr_ch_send'] ?? array()) as $ev) {
            $a     = (array) ($ev['args'] ?? array());
            $out[] = array('ts' => (int) $ts, 'key' => (string) ($a[0] ?? ''), 'mode' => (string) ($a[1] ?? 'auto'), 'only' => (array) ($a[2] ?? array()));
        }
    }
    usort($out, function ($a, $b) {
        return $a['ts'] - $b['ts'];
    });
    if ($with_held) {
        foreach (kmpr_ch_held() as $key => $h) {
            $out[] = array('ts' => 0, 'key' => (string) $key, 'mode' => $h[0], 'only' => (array) $h[1]);
        }
    }
    return array_slice($out, 0, $n);
}

/* -------------------------------------------------------------------------
 * Drip: older items, oldest first, a few per channel per day (off until the owner starts it)
 * ---------------------------------------------------------------------- */

function kmpr_ch_drip_today($chid)
{
    $d   = get_option('kmpr_ch_drip_count', array());
    $day = kmpr_ch_local(time())->format('Ymd');
    return (is_array($d) && ($d[$chid]['day'] ?? '') === $day) ? (int) $d[$chid]['n'] : 0;
}

function kmpr_ch_drip_inc($chid)
{
    $d        = get_option('kmpr_ch_drip_count', array());
    $d        = is_array($d) ? $d : array();
    $day      = kmpr_ch_local(time())->format('Ymd');
    $d[$chid] = array('day' => $day, 'n' => kmpr_ch_drip_today($chid) + 1);
    update_option('kmpr_ch_drip_count', $d, false);
}

/** Oldest published item of the given sources that channel $c has not received yet (0 = none). */
function kmpr_ch_drip_candidate($c, $sources, &$cache)
{
    $types = array_values(kmpr_ch_source_types(array_intersect($sources, (array) $c['sources'])));
    if (!$types) {
        return 0;
    }
    $ck = implode(',', $types);
    if (!isset($cache[$ck])) {
        $cache[$ck] = get_posts(array(
            'post_type' => $types, 'post_status' => 'publish', 'has_password' => false, 'posts_per_page' => 500,
            'orderby' => 'date', 'order' => 'ASC', 'fields' => 'ids', 'no_found_rows' => true, 'suppress_filters' => true,
        ));
        update_meta_cache('post', $cache[$ck]);
    }
    foreach ($cache[$ck] as $id) {
        $source = kmpr_ch_source_of_type(get_post_type($id));
        if (!kmpr_ch_channel_takes($c, $source, $id) || get_post_meta($id, '_kmpr_ch_skip', true)) {
            continue;
        }
        $log = get_post_meta($id, '_kmpr_ch_log', true);
        $l   = is_array($log) ? ($log[$c['id']] ?? null) : null;
        if ($l && (!empty($l['ok']) || (int) $l['n'] >= (int) kmpr_ch_settings()['retry_max'])) {
            continue;
        }
        if (wp_next_scheduled('kmpr_ch_send', array(kmpr_ch_key_post($id)))) {
            continue;
        }
        return (int) $id;
    }
    return 0;
}

/** Items still waiting for the drip per channel (for the admin). */
function kmpr_ch_drip_backlog($c)
{
    $s     = kmpr_ch_settings();
    $cache = array();
    $types = array_values(kmpr_ch_source_types(array_intersect($s['drip']['sources'], (array) $c['sources'])));
    if (!$types) {
        return 0;
    }
    $n = 0;
    kmpr_ch_drip_candidate($c, $s['drip']['sources'], $cache);
    foreach (reset($cache) ?: array() as $id) {
        $log = get_post_meta($id, '_kmpr_ch_log', true);
        if (!get_post_meta($id, '_kmpr_ch_skip', true) && kmpr_ch_channel_takes($c, kmpr_ch_source_of_type(get_post_type($id)), $id) && !(is_array($log) && !empty($log[$c['id']]['ok']))) {
            $n++;
        }
    }
    return $n;
}

/** Every 15 minutes: at most one older item per channel, two channels per tick. */
function kmpr_ch_drip_tick()
{
    $s = kmpr_ch_settings(true);
    if (empty($s['enabled']) || !empty($s['paused']) || empty($s['drip']['on']) || !$s['drip']['sources'] || !kmpr_ch_in_window()) {
        return;
    }
    $gap   = 60 * kmpr_ch_drip_gap_min($s['win_start'], $s['win_end'], $s['drip']['per_day'], $s['gap']);
    $slots = kmpr_ch_slots();
    $cache = array();
    $sent  = 0;
    $left  = false;
    foreach (kmpr_ch_active_channels() as $c) {
        if ($sent >= 2) {
            $left = true;
            break;
        }
        if (!array_intersect($s['drip']['sources'], (array) $c['sources'])) {
            continue;
        }
        $last = (int) ($slots[$c['id']] ?? 0);
        // Not before the drip gap after the last sent or reserved (future) post of this channel.
        if (kmpr_ch_drip_today($c['id']) >= (int) $s['drip']['per_day'] || time() < $last + $gap) {
            $left = true;
            continue;
        }
        $id = kmpr_ch_drip_candidate($c, $s['drip']['sources'], $cache);
        if (!$id) {
            continue;
        }
        $left = true;
        kmpr_ch_dispatch(kmpr_ch_key_post($id), 'auto', array($c['id']));
        kmpr_ch_drip_inc($c['id']);
        $sent++;
    }
    if (!$left && !$sent) {
        $s['drip']['on'] = 0; // nothing left anywhere
        kmpr_ch_save_settings($s);
    }
}
add_action('kmpr_ch_drip', 'kmpr_ch_drip_tick');

add_filter('cron_schedules', function ($s) {
    if (!isset($s['kmpr_15min'])) {
        $s['kmpr_15min'] = array('interval' => 900, 'display' => 'Every 15 minutes (KMPR)');
    }
    return $s;
});

add_action('init', function () {
    if (!wp_next_scheduled('kmpr_ch_drip')) {
        wp_schedule_event(time() + 300, 'kmpr_15min', 'kmpr_ch_drip');
    }
}, 30);

/* -------------------------------------------------------------------------
 * Checks, previews, chat-id finder
 * ---------------------------------------------------------------------- */

/**
 * Check a channel without posting: token, chat reachable, bot is an admin that may post.
 *
 * @return array [ok, msg]
 */
function kmpr_ch_check_channel($c)
{
    if (empty($c['chat'])) {
        return array(false, 'شناسه کانال وارد نشده است.');
    }
    if (!kmpr_ch_bot_ready($c['network'])) {
        return array(false, 'توکن ربات ' . kmpr_ch_networks()[$c['network']] . ' تنظیم نشده است.');
    }
    $me = kmpr_ch_call($c['network'], 'getMe', new stdClass());
    if (!$me[0]) {
        return array(false, 'ربات پاسخ نداد: ' . $me[1]);
    }
    $bot  = isset($me[2]['result']['username']) ? '@' . $me[2]['result']['username'] : 'ربات';
    $chat = kmpr_ch_call($c['network'], 'getChat', array('chat_id' => $c['chat']));
    if (!$chat[0]) {
        return array(false, 'کانال ' . $c['chat'] . ' برای ' . $bot . ' در دسترس نیست (' . $chat[1] . '). ربات را مدیر کانال با اجازه «ارسال پیام» کنید.');
    }
    $title = $chat[2]['result']['title'] ?? $c['chat'];
    if (isset($me[2]['result']['id'])) {
        $mem = kmpr_ch_call($c['network'], 'getChatMember', array('chat_id' => $c['chat'], 'user_id' => $me[2]['result']['id']));
        if ($mem[0] && isset($mem[2]['result']['status'])) {
            $st = $mem[2]['result']['status'];
            if (!in_array($st, array('administrator', 'creator'), true)) {
                return array(false, '«' . $title . '» پیدا شد اما ' . $bot . ' مدیر آن نیست (وضعیت: ' . $st . ').');
            }
            if (isset($mem[2]['result']['can_post_messages']) && !$mem[2]['result']['can_post_messages']) {
                return array(false, $bot . ' در «' . $title . '» مدیر است اما اجازه ارسال پیام ندارد.');
            }
        }
    }
    return array(true, 'اتصال برقرار است: ' . $bot . ' به «' . $title . '» دسترسی دارد.');
}

/** Preview chat of a network: the setting, else (Telegram on the owner bot) the owner notification chat. */
function kmpr_ch_preview_chat($net)
{
    $chat = (string) (kmpr_ch_settings()['preview'][$net] ?? '');
    if ($chat === '' && $net === 'telegram' && kmpr_ch_bot_cfg('telegram')['mode'] === 'owner' && function_exists('kmpr_tg_chat_id')) {
        $chat = (string) kmpr_tg_chat_id();
    }
    return $chat;
}

/** Send an item to the owner's preview chat (never to a public channel). */
function kmpr_ch_preview($key, $net)
{
    $item = kmpr_ch_item($key);
    if (!$item) {
        return array(false, 'مورد پیدا نشد.');
    }
    $chat = kmpr_ch_preview_chat($net);
    if ($chat === '') {
        return array(false, 'برای پیش‌نمایش، «چت پیش‌نمایش» ' . kmpr_ch_networks()[$net] . ' را در بخش ربات‌ها وارد کنید.');
    }
    $r = kmpr_ch_send_to($item, kmpr_ch_preview_channel($net, $item['source']), $chat);
    return array($r[0], ($r[0] ? 'پیش‌نمایش به چت ' . $chat . ' رفت' : 'پیش‌نمایش ارسال نشد') . ' — ' . $r[1]);
}

/**
 * Chats that recently wrote to the bot (getUpdates).
 *
 * @return array [ok, msg, chats{id: label}]
 */
function kmpr_ch_find_chats($net, $cfg = null)
{
    if ($cfg ? $cfg['token'] === '' : !kmpr_ch_bot_ready($net)) {
        return array(false, 'ابتدا ربات را تنظیم کنید.', array());
    }
    $r = kmpr_ch_call($net, 'getUpdates', array('limit' => 50), $cfg);
    if (!$r[0]) {
        $hint = preg_match('/409|webhook/i', $r[1]) ? ' (این ربات webhook دارد؛ getUpdates کار نمی‌کند — Chat ID را از گزارش ربات اعلان‌ها یا ربات @userinfobot بگیرید.)' : '';
        return array(false, $r[1] . $hint, array());
    }
    $chats = array();
    foreach ((array) ($r[2]['result'] ?? array()) as $u) {
        foreach (array('message', 'channel_post', 'my_chat_member', 'edited_message') as $k) {
            if (isset($u[$k]['chat']['id'])) {
                $ch = $u[$k]['chat'];
                $chats[(string) $ch['id']] = trim(($ch['title'] ?? '') . ' ' . ($ch['first_name'] ?? '') . (isset($ch['username']) ? ' @' . $ch['username'] : '')) . ' (' . ($ch['type'] ?? '') . ')';
            }
        }
    }
    return array(true, $chats ? 'چت‌های اخیر ربات پیدا شد.' : 'پیامی پیدا نشد: به ربات «سلام» بدهید (یا ربات را در کانال مدیر کنید و یک پست بگذارید) و دوباره امتحان کنید.', $chats);
}
