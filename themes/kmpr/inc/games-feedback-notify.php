<?php
/**
 * Player feedback → the owner's private chat on Telegram and Bale.
 *
 * Works without settings: Telegram = the owner notification bot + chat («درخواست‌ها › تنظیمات تلگرام»), Bale = the bot of
 * «کانال‌ها › ربات‌ها» + its preview chat. A separate bot / chat per network can be set in «بازی‌ها › بازخوردها › اعلان‌ها»
 * (option kmpr_gfb_notify, not autoloaded; tokens are never printed). Never posts to a public channel.
 *
 * Sending happens after the player got the answer; a failed send is retried after 5 min, 30 min and 3 h.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

const KMPR_GFB_RETRY = array(300, 1800, 10800);

function kmpr_gfb_nets()
{
    return array('telegram' => 'تلگرام', 'bale' => 'بله');
}

function kmpr_gfb_notify_opts()
{
    $o   = get_option('kmpr_gfb_notify', array());
    $o   = is_array($o) ? $o : array();
    $out = array('kinds' => isset($o['kinds']) ? array_values(array_intersect((array) $o['kinds'], array_keys(kmpr_gfb_kinds()))) : array_keys(kmpr_gfb_kinds()));
    foreach (kmpr_gfb_nets() as $net => $label) {
        $out[$net] = array_merge(array('on' => 1, 'token' => '', 'chat' => ''), array_intersect_key((array) ($o[$net] ?? array()), array('on' => 1, 'token' => 1, 'chat' => 1)));
    }
    return $out;
}

/**
 * Bot + chat used for one network: {token, base, headers, secrets, chat, bot own|shared|none, auto_chat}.
 */
function kmpr_gfb_target($net)
{
    $o    = kmpr_gfb_notify_opts()[$net];
    $cfg  = array('token' => '', 'base' => kmpr_ch_default_base($net), 'headers' => array());
    $chat = '';
    if ($net === 'telegram' && kmpr_tg_token()) {
        $args = kmpr_tg_http_args(array());
        $cfg  = array('token' => kmpr_tg_token(), 'base' => kmpr_tg_api_base(), 'headers' => (array) ($args['headers'] ?? array()));
        $chat = kmpr_tg_chat_id();
    } elseif ($net === 'telegram' && kmpr_tg_api_base() !== 'https://api.telegram.org') { // own bot, same relay
        $args = kmpr_tg_http_args(array());
        $cfg  = array('token' => '', 'base' => kmpr_tg_api_base(), 'headers' => (array) ($args['headers'] ?? array()));
    } elseif ($net === 'bale') {
        $b    = kmpr_ch_bot_cfg('bale');
        $cfg  = array('token' => $b['token'], 'base' => $b['base'], 'headers' => $b['headers']);
        $chat = kmpr_ch_preview_chat('bale');
    }
    $cfg['bot'] = $cfg['token'] !== '' ? 'shared' : 'none';
    if ($o['token'] !== '') {
        $cfg['token'] = $o['token'];
        $cfg['bot']   = 'own';
    }
    $cfg['base']      = untrailingslashit($cfg['base']);
    $cfg['auto_chat'] = (string) $chat;
    $cfg['chat']      = $o['chat'] !== '' ? $o['chat'] : (string) $chat;
    $cfg['on']        = (bool) $o['on'];
    $cfg['secrets']   = array_values(array_filter(array_merge(array($cfg['token']), array_values($cfg['headers']))));
    return $cfg;
}

function kmpr_gfb_net_ready($net)
{
    $t = kmpr_gfb_target($net);
    return $t['on'] && $t['token'] !== '' && $t['chat'] !== '';
}

/** @return array [ok, msg] */
function kmpr_gfb_send_net($net, $html, $buttons = array())
{
    $t = kmpr_gfb_target($net);
    if ($t['token'] === '') {
        return array(false, 'ربات تنظیم نشده است.');
    }
    if ($t['chat'] === '') {
        return array(false, 'چت شما مشخص نیست؛ به ربات «سلام» بدهید و «پیدا کردن چت» را بزنید.');
    }
    $r = kmpr_ch_send_text($net, $t['chat'], $html, $buttons, true, false, $t);
    return array((bool) $r[0], (string) $r[1]);
}

function kmpr_gfb_message($it)
{
    $e    = fn($v) => htmlspecialchars((string) $v, ENT_NOQUOTES, 'UTF-8');
    $head = $it['kind'] === 'game' ? 'پیشنهاد بازی تازه: ' . $it['want'] : $it['label'] . ': ' . ($it['game']['title'] ?? '');
    $out  = array('<b>' . $e($head) . '</b>');
    if ($it['stars']) {
        $out[] = str_repeat('★', $it['stars']) . str_repeat('☆', 5 - $it['stars']);
    }
    if ($it['text'] !== '') {
        $out[] = "\n" . $e($it['text']);
    }
    $meta = array_filter(array(
        $it['mode'] ? 'حالت: ' . $it['mode'] : '',
        $it['nick'] !== '' ? 'بازیکن: ' . $it['nick'] : '',
        $it['contact'] !== '' ? 'راه ارتباط: ' . $it['contact'] : '',
        $it['env'] !== '' ? 'دستگاه: ' . $it['env'] : '',
    ));
    return implode("\n", $out) . ($meta ? "\n\n" . $e(implode("\n", $meta)) : '');
}

/** Send one message to every network that has not got it yet. Schedules the next try when one fails. */
function kmpr_gfb_notify($id, $force = false)
{
    $it = kmpr_gfb_item($id);
    $o  = kmpr_gfb_notify_opts();
    if (!$it || (!$force && !in_array($it['kind'], $o['kinds'], true))) {
        return array();
    }
    $sent    = $it['sent'];
    $buttons = array(array(array('text' => 'باز کردن در پنل', 'url' => kmpr_panel_url('feedback/' . $id . '/'))));
    if (strpos($buttons[0][0]['url'], 'https://') !== 0) {
        $buttons = array(); // the bots refuse local addresses
    }
    $failed = 0;
    $try    = 0;
    foreach (kmpr_gfb_nets() as $net => $label) {
        if (!kmpr_gfb_net_ready($net) || !empty($sent[$net]['ok'])) {
            continue;
        }
        $r          = kmpr_gfb_send_net($net, kmpr_gfb_message($it), $buttons);
        $n          = (int) ($sent[$net]['n'] ?? 0) + 1;
        $sent[$net] = array('ok' => $r[0], 'msg' => mb_substr($r[1], 0, 200), 't' => time(), 'n' => $n);
        if (!$r[0]) {
            $failed++;
            $try = max($try, $n);
        }
    }
    update_post_meta($id, '_gfb_sent', $sent);
    if ($failed && isset(KMPR_GFB_RETRY[$try - 1]) && !wp_next_scheduled('kmpr_gfb_retry', array($id))) {
        wp_schedule_single_event(time() + KMPR_GFB_RETRY[$try - 1], 'kmpr_gfb_retry', array($id));
    }
    return $sent;
}
add_action('kmpr_gfb_retry', 'kmpr_gfb_notify');

/** After the response is out, so the player never waits for a messenger. */
function kmpr_gfb_notify_later($id)
{
    add_action('shutdown', function () use ($id) {
        if (function_exists('fastcgi_finish_request')) {
            fastcgi_finish_request();
        } elseif (function_exists('litespeed_finish_request')) {
            litespeed_finish_request();
        }
        ignore_user_abort(true);
        kmpr_gfb_notify($id);
    }, 1);
}
