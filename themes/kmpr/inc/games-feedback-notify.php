<?php
/**
 * Player feedback → the owner's private chat on Telegram and Bale.
 *
 * Works without settings: Telegram = the owner notification bot + chat («درخواست‌ها › تنظیمات تلگرام»), Bale = the bot of
 * «کانال‌ها › ربات‌ها» + its preview chat. A separate bot / chat per network can be set in «بازی‌ها › بازخوردها › اعلان‌ها»
 * (option kmpr_gfb_notify, not autoloaded; tokens are never printed). Never posts to a public channel.
 *
 * Telegram topics: when the bot can open topics in the chat (Threaded Mode in BotFather, or a forum group where it is an
 * admin), every game gets its own topic and new-game requests go to the topic «new». Thread ids are kept per bot + chat in
 * the option kmpr_gfb_topics; a deleted topic is made again. Without topics the messages arrive in the plain chat.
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
        if (strpos((string) $chat, '-') === 0 || strpos((string) $chat, '@') === 0) {
            $chat = ''; // the site bot's group: the separate bot is not a member there
        }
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

/**
 * Topic of one feedback on Telegram: 0 = plain chat. $stale = a thread id Telegram no longer knows.
 *
 * @param string $key  'new' or the game's post id.
 */
function kmpr_gfb_topic($t, $key, $name, $stale = 0)
{
    global $wpdb;
    $box  = md5($t['token'] . '|' . $t['chat']);
    $read = function () use ($box) {
        wp_cache_delete('kmpr_gfb_topics', 'options');
        $all = get_option('kmpr_gfb_topics', array());
        return isset($all[$box]) ? (array) $all[$box] : array();
    };
    $map = $read();
    if (!empty($map[$key]) && (int) $map[$key] !== (int) $stale) {
        return (int) $map[$key];
    }
    if (get_transient('kmpr_gfb_notopic_' . $box)) {
        return 0;
    }
    // two messages for the same game at once must not open two topics
    $lock = 'kmpr_gfb_' . substr($box, 0, 20);
    if (!$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, 8)', $lock))) {
        return 0;
    }
    $map    = $read();
    $thread = !empty($map[$key]) && (int) $map[$key] !== (int) $stale ? (int) $map[$key] : 0;
    if (!$thread) {
        $r      = kmpr_ch_call('telegram', 'createForumTopic', array('chat_id' => $t['chat'], 'name' => mb_substr($name, 0, 120)), $t);
        $thread = $r[0] ? (int) ($r[2]['result']['message_thread_id'] ?? 0) : 0;
        if ($thread) {
            $all             = (array) get_option('kmpr_gfb_topics', array());
            $all[$box]       = $map;
            $all[$box][$key] = $thread;
            update_option('kmpr_gfb_topics', $all, false);
        } else {
            set_transient('kmpr_gfb_notopic_' . $box, 1, 10 * MINUTE_IN_SECONDS); // topics are off: ask again later
        }
    }
    $wpdb->query($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $lock));
    return $thread;
}

/** Can the Telegram bot open topics? {on: bool, msg} — asked live, for the settings screen and the test button. */
function kmpr_gfb_topics_state()
{
    $t = kmpr_gfb_target('telegram');
    if ($t['token'] === '' || $t['chat'] === '') {
        return array('on' => false, 'msg' => '');
    }
    delete_transient('kmpr_gfb_notopic_' . md5($t['token'] . '|' . $t['chat']));
    $r = strpos($t['chat'], '-') === 0 || strpos($t['chat'], '@') === 0
        ? kmpr_ch_call('telegram', 'getChat', array('chat_id' => $t['chat']), $t)
        : kmpr_ch_call('telegram', 'getMe', array(), $t);
    $on = $r[0] && (!empty($r[2]['result']['is_forum']) || !empty($r[2]['result']['has_topics_enabled']));
    return array('on' => $on, 'msg' => $on ? 'هر بازی تاپیک خودش را دارد و درخواست‌ها در «new» می‌رسد.' : 'تاپیک در این ربات خاموش است؛ همه پیام‌ها پشت سر هم می‌رسد.');
}

/**
 * @param array $topic [key, name] of the Telegram topic; empty = plain chat.
 * @return array [ok, msg]
 */
function kmpr_gfb_send_net($net, $html, $buttons = array(), $topic = array())
{
    $t = kmpr_gfb_target($net);
    if ($t['token'] === '') {
        return array(false, 'ربات تنظیم نشده است.');
    }
    if ($t['chat'] === '') {
        return array(false, 'چت شما مشخص نیست؛ به ربات «سلام» بدهید و «پیدا کردن چت» را بزنید.');
    }
    $thread = $net === 'telegram' && $topic ? kmpr_gfb_topic($t, $topic[0], $topic[1]) : 0;
    $send   = fn($th) => kmpr_ch_send_text($net, $t['chat'], $html, $buttons, true, false, $t, $th ? array('message_thread_id' => $th) : array());
    $r      = $send($thread);
    if (!$r[0] && $thread && preg_match('/thread|topic/i', $r[1])) { // the owner deleted or closed the topic
        $r = $send(kmpr_gfb_topic($t, $topic[0], $topic[1], $thread));
    }
    return array((bool) $r[0], (string) $r[1]);
}

/** One topic per game, one for the game center itself; requests for new games share the topic «new». */
function kmpr_gfb_topic_of($it)
{
    if (!empty($it['hub'])) {
        return array('hub', 'گیم‌سنتر');
    }
    return $it['kind'] === 'game' || empty($it['game']['id']) ? array('new', 'new') : array((string) $it['game']['id'], $it['game']['title']);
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
    if (!$it || (!$force && (!in_array($it['kind'], $o['kinds'], true) || kmpr_news_instead_of_telegram()))) {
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
        $r          = kmpr_gfb_send_net($net, kmpr_gfb_message($it), $buttons, kmpr_gfb_topic_of($it));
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
