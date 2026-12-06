<?php
/**
 * Channels — sources, settings (option kmpr_ch_settings, no secrets), bots (kmpr_ch_bots) and channel helpers.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/** Networks. */
function kmpr_ch_networks()
{
    return array(
        'telegram' => 'تلگرام',
        'bale'     => 'بله',
    );
}

/** Brand colour per network (admin + panel). */
function kmpr_ch_net_color($net)
{
    return $net === 'bale' ? '#00A884' : '#229ED9';
}

/** Default Bot API base per network. */
function kmpr_ch_default_base($net)
{
    return $net === 'bale' ? 'https://tapi.bale.ai' : 'https://api.telegram.org';
}

/* -------------------------------------------------------------------------
 * Sources
 * ---------------------------------------------------------------------- */

/**
 * Content sources a channel can receive. key → {label, post_type|null, icon, hashtag, button, on (callable|null)}.
 * `release` is virtual (a new product version announced from the roadmap).
 */
function kmpr_ch_sources()
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    $shop_on = function () {
        return function_exists('kmpr_shop_on') ? kmpr_shop_on() : true;
    };
    $src = array(
        'article'   => array('label' => 'مقاله‌ها و درس‌ها', 'post_type' => 'post', 'icon' => '📖', 'hashtag' => '#آموزش', 'button' => '📖 مطالعه کامل', 'on' => null),
        'product'   => array('label' => 'محصولات فروشگاه', 'post_type' => 'shop_product', 'icon' => '🛍', 'hashtag' => '#فروشگاه', 'button' => '🛍 مشاهده و ثبت درخواست', 'on' => $shop_on),
        'release'   => array('label' => 'نسخه‌های تازه محصولات', 'post_type' => null, 'icon' => '🆕', 'hashtag' => '#نسخه_جدید', 'button' => '🆕 دیدن محصول و تغییرات', 'on' => $shop_on),
        'game'      => array('label' => 'بازی‌ها', 'post_type' => 'game', 'icon' => '🎮', 'hashtag' => '#بازی_آنلاین', 'button' => '🎮 بازی کن', 'on' => null),
        'portfolio' => array('label' => 'نمونه‌کارها', 'post_type' => 'portfolio', 'icon' => '💼', 'hashtag' => '#نمونه_کار', 'button' => '💼 دیدن نمونه‌کار', 'on' => null),
        'service'   => array('label' => 'خدمات', 'post_type' => 'services', 'icon' => '🛠', 'hashtag' => '#خدمات', 'button' => '🛠 جزئیات خدمت', 'on' => null),
        'component' => array('label' => 'کامپوننت‌های Tailwind', 'post_type' => 'ui_component', 'icon' => '🧩', 'hashtag' => '#کامپوننت_Tailwind', 'button' => '🧩 دیدن و کپی کد', 'on' => function () {
            return function_exists('kmpr_tool_on') ? kmpr_tool_on('uikit') : true;
        }),
        'prompt'    => array('label' => 'پرامپت‌های هوش مصنوعی', 'post_type' => 'ai_prompt', 'icon' => '🤖', 'hashtag' => '#پرامپت', 'button' => '🤖 دیدن و کپی پرامپت', 'on' => function () {
            return function_exists('kmpr_tool_on') ? kmpr_tool_on('prompts') : true;
        }),
    );
    /**
     * Add or change sources. A custom source may carry 'compose' => callable($post, $channel) returning caption lines.
     */
    $src = apply_filters('kmpr_ch_sources', $src);
    foreach ($src as $k => $s) {
        $src[$k] = array_merge(array('label' => $k, 'post_type' => null, 'icon' => '•', 'hashtag' => '', 'button' => 'مشاهده در سایت', 'on' => null), (array) $s);
    }
    return $cache = $src;
}

/** Is a source usable now (post type registered, its module switched on)? */
function kmpr_ch_source_on($key)
{
    $s = kmpr_ch_sources()[$key] ?? null;
    if (!$s) {
        return false;
    }
    if ($s['post_type'] && function_exists('post_type_exists') && did_action('init') && !post_type_exists($s['post_type'])) {
        return false;
    }
    return $s['on'] ? (bool) call_user_func($s['on']) : true;
}

function kmpr_ch_source_label($key)
{
    return kmpr_ch_sources()[$key]['label'] ?? $key;
}

/** Source key of a post type ('' when none). */
function kmpr_ch_source_of_type($type)
{
    foreach (kmpr_ch_sources() as $k => $s) {
        if ($s['post_type'] && $s['post_type'] === $type) {
            return $k;
        }
    }
    return '';
}

/** Post types of all (or the given) sources. */
function kmpr_ch_source_types($keys = null)
{
    $out = array();
    foreach (kmpr_ch_sources() as $k => $s) {
        if ($s['post_type'] && ($keys === null || in_array($k, (array) $keys, true))) {
            $out[$k] = $s['post_type'];
        }
    }
    return $out;
}

/* -------------------------------------------------------------------------
 * Settings
 * ---------------------------------------------------------------------- */

function kmpr_ch_default_settings()
{
    $buttons = array();
    foreach (kmpr_ch_sources() as $k => $s) {
        $buttons[$k] = $s['button'];
    }
    return array(
        'enabled'   => 1,   // master switch of the module
        'paused'    => 0,   // global pause: jobs are held, nothing is posted
        'auto'      => 1,   // queue new items automatically
        'photo'     => 1,
        'utm'       => 1,
        'delay'     => 5,   // minutes after the first publish
        'win_start' => 9,   // Asia/Tehran
        'win_end'   => 22,
        'gap'       => 20,  // minutes between two posts of one channel
        'retry_max' => 3,
        'release_wait' => 30, // minutes a release job waits for more changelog lines
        'buttons'   => $buttons,
        'footer'    => '',  // default footer line (a channel's own footer wins)
        'preview'   => array('telegram' => '', 'bale' => ''),
        'follow'    => 1,   // «دنبال کردن» strip on articles + footer row + schema sameAs
        'since'     => 0,
        'drip'      => array('on' => 0, 'sources' => array('article'), 'per_day' => 3),
        'channels'  => array(),
    );
}

/** Suggested channels: both networks × 5 groups, inactive with an empty chat until the owner fills them in. */
function kmpr_ch_seed_channels()
{
    $groups = array(
        'learn' => array('مقالات و آموزش', array('article')),
        'shop'  => array('فروشگاه', array('product', 'release')),
        'games' => array('گیم سنتر', array('game')),
        'work'  => array('نمونه‌کار و خدمات', array('portfolio', 'service')),
        'tools' => array('ابزارهای رایگان', array('component', 'prompt')),
    );
    $rows = array();
    foreach (array('telegram' => 'tg', 'bale' => 'bl') as $net => $p) {
        foreach ($groups as $g => $def) {
            $rows[] = array(
                'id' => $p . $g, 'name' => $def[0], 'network' => $net, 'chat' => '', 'public_url' => '',
                'sources' => $def[1], 'article_cats' => array(), 'hashtags' => '', 'footer' => '', 'silent' => 0, 'active' => 0,
            );
        }
    }
    return $rows;
}

/** Recursively store emoji as HTML entities (a utf8mb3 table would turn them into «????»). */
function kmpr_ch_emoji_store($v)
{
    if (is_array($v)) {
        return array_map('kmpr_ch_emoji_store', $v);
    }
    return (is_string($v) && function_exists('wp_encode_emoji')) ? wp_encode_emoji($v) : $v;
}

function kmpr_ch_emoji_load($v)
{
    if (is_array($v)) {
        return array_map('kmpr_ch_emoji_load', $v);
    }
    if (!is_string($v) || strpos($v, '&#x') === false) {
        return $v;
    }
    return preg_replace_callback('/&#x([0-9a-f]{4,6});/i', function ($m) {
        return mb_chr(hexdec($m[1]), 'UTF-8');
    }, $v);
}

/**
 * Settings merged with defaults. First run seeds the suggested channels and «since» (only items published after
 * that go out automatically).
 */
function kmpr_ch_settings($fresh = false)
{
    static $cache = null;
    if ($cache === null || $fresh) {
        $saved = get_option('kmpr_ch_settings', null);
        $def   = kmpr_ch_default_settings();
        $cache = array_merge($def, is_array($saved) ? kmpr_ch_emoji_load($saved) : array());
        if (!is_array($saved)) {
            $cache['channels'] = kmpr_ch_seed_channels();
            $cache['since']    = time();
            update_option('kmpr_ch_settings', kmpr_ch_emoji_store($cache), false);
        }
        $cache['buttons'] = array_merge($def['buttons'], is_array($cache['buttons']) ? array_filter($cache['buttons'], 'strlen') : array());
        $cache['preview'] = array_merge($def['preview'], is_array($cache['preview']) ? $cache['preview'] : array());
        $cache['drip']    = array_merge($def['drip'], is_array($cache['drip']) ? $cache['drip'] : array());
        $cache['channels'] = is_array($cache['channels']) ? array_values(array_filter($cache['channels'], 'is_array')) : array();
    }
    return $cache;
}

function kmpr_ch_save_settings($s)
{
    update_option('kmpr_ch_settings', kmpr_ch_emoji_store($s), false);
    return kmpr_ch_settings(true);
}

function kmpr_ch_enabled()
{
    return (bool) kmpr_ch_settings()['enabled'];
}

function kmpr_ch_paused()
{
    return (bool) kmpr_ch_settings()['paused'];
}

/**
 * Normalise a chat: «@name», «t.me/name», «ble.ir/name» → «@name»; «t.me/c/123/45» → «-100123»;
 * numeric ids stay. Invite links (joinchat / +hash) cannot be used by a bot → ''.
 */
function kmpr_ch_normalize_chat($chat)
{
    $chat = trim((string) $chat);
    if ($chat === '') {
        return '';
    }
    if (preg_match('#^(?:https?://)?(?:www\.)?(?:t\.me|telegram\.me)/c/(\d{5,20})#i', $chat, $m)) {
        return '-100' . $m[1];
    }
    if (preg_match('#^(?:https?://)?(?:www\.)?(?:t\.me|telegram\.me|ble\.ir|web\.bale\.ai)/(?:s/)?(?:\+|joinchat/|join/)#i', $chat)) {
        return '';
    }
    $chat = preg_replace('#^(?:https?://)?(?:www\.)?(?:t\.me|telegram\.me|ble\.ir|web\.bale\.ai)/(?:s/)?@?#i', '@', $chat);
    $chat = preg_replace('#[/?\#].*$#', '', $chat);
    if (preg_match('/^-?\d{5,20}$/', $chat)) {
        return $chat;
    }
    $chat = '@' . ltrim($chat, '@');
    return preg_match('/^@[A-Za-z][A-Za-z0-9_]{3,63}$/', $chat) ? $chat : '';
}

/** Public link built from an @username ('' for numeric ids). */
function kmpr_ch_auto_url($net, $chat)
{
    if (strpos((string) $chat, '@') !== 0) {
        return '';
    }
    return ($net === 'bale' ? 'https://ble.ir/' : 'https://t.me/') . substr($chat, 1);
}

/** Extra hashtags typed by the owner → normalised «#a #b» (max 5). */
function kmpr_ch_clean_hashtags($text)
{
    $out = array();
    foreach (preg_split('/[\s,،]+/u', (string) $text, -1, PREG_SPLIT_NO_EMPTY) as $t) {
        $t = kmpr_ch_tag($t);
        if ($t !== '' && !in_array($t, $out, true)) {
            $out[] = $t;
        }
    }
    return implode(' ', array_slice($out, 0, 5));
}

/** Sanitize one channel row (null = drop). */
function kmpr_ch_sanitize_channel($row)
{
    if (!is_array($row) || !empty($row['remove'])) {
        return null;
    }
    $net = isset($row['network']) ? sanitize_key($row['network']) : '';
    if (!isset(kmpr_ch_networks()[$net])) {
        return null;
    }
    $chat = kmpr_ch_normalize_chat($row['chat'] ?? '');
    $name = trim(sanitize_text_field((string) ($row['name'] ?? '')));
    if ($name === '' && $chat === '') {
        return null; // an untouched empty row
    }
    $id  = preg_replace('/[^a-z0-9]/', '', strtolower((string) ($row['id'] ?? '')));
    $url = esc_url_raw(trim((string) ($row['public_url'] ?? '')), array('https'));
    if ($url && !preg_match('#^https://(?:www\.)?(?:t\.me|telegram\.me|ble\.ir|web\.bale\.ai)/#i', $url)) {
        $url = '';
    }
    if ($url && $url === kmpr_ch_auto_url($net, $chat)) {
        $url = ''; // same as the automatic link
    }
    $cats = array_values(array_filter(array_map('absint', (array) ($row['article_cats'] ?? array()))));
    return array(
        'id'           => $id !== '' ? substr($id, 0, 16) : strtolower(wp_generate_password(8, false, false)),
        'name'         => mb_substr($name !== '' ? $name : kmpr_ch_networks()[$net] . ' ' . $chat, 0, 60),
        'network'      => $net,
        'chat'         => $chat,
        'public_url'   => $url,
        'sources'      => array_values(array_intersect(array_map('sanitize_key', (array) ($row['sources'] ?? array())), array_keys(kmpr_ch_sources()))),
        'article_cats' => $cats,
        'hashtags'     => kmpr_ch_clean_hashtags(sanitize_text_field((string) ($row['hashtags'] ?? ''))),
        'footer'       => mb_substr(trim(sanitize_text_field((string) ($row['footer'] ?? ''))), 0, 200),
        'silent'       => empty($row['silent']) ? 0 : 1,
        'active'       => (!empty($row['active']) && $chat !== '') ? 1 : 0,
    );
}

/**
 * Sanitize a (partial) settings form: keys the form does not send keep their value.
 * $in['_form'] names the form so its unchecked checkboxes mean «off».
 */
function kmpr_ch_sanitize_settings($in)
{
    $out  = kmpr_ch_settings(true);
    $def  = kmpr_ch_default_settings();
    $form = (string) ($in['_form'] ?? '');
    $bools = array(
        'schedule' => array('auto', 'enabled'),
        'message'  => array('photo', 'utm', 'follow'),
    );
    foreach ($bools[$form] ?? array() as $k) {
        $out[$k] = empty($in[$k]) ? 0 : 1;
    }
    if (isset($in['win_start'], $in['win_end'])) {
        $a = max(0, min(23, absint($in['win_start'])));
        $b = max(1, min(24, absint($in['win_end'])));
        if ($b > $a) {
            $out['win_start'] = $a;
            $out['win_end']   = $b;
        }
    }
    $nums = array('gap' => array(5, 600), 'delay' => array(0, 240), 'retry_max' => array(1, 5), 'release_wait' => array(0, 240));
    foreach ($nums as $k => $r) {
        if (isset($in[$k])) {
            $out[$k] = max($r[0], min($r[1], absint($in[$k])));
        }
    }
    if (isset($in['buttons']) && is_array($in['buttons'])) {
        foreach (array_keys(kmpr_ch_sources()) as $k) {
            if (isset($in['buttons'][$k])) {
                $v                  = trim(sanitize_text_field($in['buttons'][$k]));
                $out['buttons'][$k] = $v !== '' ? mb_substr($v, 0, 40) : $def['buttons'][$k];
            }
        }
    }
    if (isset($in['footer'])) {
        $out['footer'] = mb_substr(trim(sanitize_text_field($in['footer'])), 0, 200);
    }
    if (isset($in['preview']) && is_array($in['preview'])) {
        foreach (array_keys(kmpr_ch_networks()) as $net) {
            $v                     = trim(sanitize_text_field((string) ($in['preview'][$net] ?? '')));
            $out['preview'][$net] = ($v === '' || preg_match('/^-?\d{3,20}$/', $v)) ? $v : kmpr_ch_normalize_chat($v);
        }
    }
    if ($form === 'schedule') {
        $out['drip']['sources'] = array_values(array_intersect(array_map('sanitize_key', (array) ($in['drip_sources'] ?? array())), array_keys(kmpr_ch_source_types())));
        if (isset($in['drip_per_day'])) {
            $out['drip']['per_day'] = max(1, min(12, absint($in['drip_per_day'])));
        }
    }
    if (isset($in['channels']) && is_array($in['channels'])) {
        $rows = array();
        $seen = array();
        foreach ($in['channels'] as $row) {
            $c = kmpr_ch_sanitize_channel($row);
            if (!$c) {
                continue;
            }
            if ($c['chat'] !== '') {
                $dup = $c['network'] . $c['chat'];
                if (isset($seen[$dup])) {
                    continue;
                }
                $seen[$dup] = 1;
            }
            while (isset($rows[$c['id']])) {
                $c['id'] = strtolower(wp_generate_password(8, false, false));
            }
            $rows[$c['id']] = $c;
            if (count($rows) >= 30) {
                break;
            }
        }
        $out['channels'] = array_values($rows);
    }
    if (empty($out['since'])) {
        $out['since'] = time();
    }
    return $out;
}

/* -------------------------------------------------------------------------
 * Bots (option kmpr_ch_bots, autoload off; tokens are never printed in full)
 * ---------------------------------------------------------------------- */

function kmpr_ch_bots_raw()
{
    $b   = get_option('kmpr_ch_bots', array());
    $b   = is_array($b) ? $b : array();
    $out = array();
    foreach (array_keys(kmpr_ch_networks()) as $net) {
        $out[$net] = array_merge(
            array('use_owner' => $net === 'telegram' ? 1 : 0, 'token' => '', 'base' => '', 'relay_header' => 'X-Relay-Secret', 'relay_secret' => ''),
            isset($b[$net]) && is_array($b[$net]) ? $b[$net] : array()
        );
    }
    return $out;
}

/** Is the owner-notification bot (inc/requests-settings.php) available? */
function kmpr_ch_owner_bot()
{
    return function_exists('kmpr_tg_token') ? (string) kmpr_tg_token() : '';
}

/**
 * Resolved bot config of a network: {token, base, headers, mode const|owner|own|none, secrets[]}.
 * Order: wp-config constant → «همان ربات اعلان‌ها» (Telegram) → own token.
 */
function kmpr_ch_bot_cfg($net)
{
    static $cache = array();
    if ($net === null) { // reset after the bots were saved
        $cache = array();
        return null;
    }
    if (isset($cache[$net])) {
        return $cache[$net];
    }
    $raw   = kmpr_ch_bots_raw()[$net] ?? array('token' => '', 'base' => '', 'relay_header' => 'X-Relay-Secret', 'relay_secret' => '', 'use_owner' => 0);
    $const = $net === 'bale' ? 'KMPR_CH_BALE_TOKEN' : 'KMPR_CH_TELEGRAM_TOKEN';
    $own_headers = array();
    if (!empty($raw['relay_secret'])) {
        $h               = preg_replace('/[^A-Za-z0-9-]/', '', $raw['relay_header'] ?: 'X-Relay-Secret') ?: 'X-Relay-Secret';
        $own_headers[$h] = $raw['relay_secret'];
    }
    $cfg = array('token' => '', 'base' => $raw['base'] ?: kmpr_ch_default_base($net), 'headers' => $own_headers, 'mode' => 'none');
    if (defined($const) && constant($const)) {
        $cfg['token'] = (string) constant($const);
        $cfg['mode']  = 'const';
    } elseif ($net === 'telegram' && !empty($raw['use_owner']) && kmpr_ch_owner_bot() !== '') {
        $cfg['token']   = kmpr_ch_owner_bot();
        $cfg['base']    = function_exists('kmpr_tg_api_base') ? kmpr_tg_api_base() : kmpr_ch_default_base($net);
        $args           = function_exists('kmpr_tg_http_args') ? kmpr_tg_http_args(array()) : array();
        $cfg['headers'] = (array) ($args['headers'] ?? array());
        $cfg['mode']    = 'owner';
    } elseif (!empty($raw['token'])) {
        $cfg['token'] = (string) $raw['token'];
        $cfg['mode']  = 'own';
    }
    $cfg['base']    = untrailingslashit($cfg['base']);
    $cfg['secrets'] = array_values(array_filter(array_merge(array($cfg['token']), array_values($cfg['headers']))));
    return $cache[$net] = $cfg;
}

function kmpr_ch_bot_ready($net)
{
    return kmpr_ch_bot_cfg($net)['token'] !== '';
}

/** Masked token for display. */
function kmpr_ch_mask($token)
{
    return (string) $token === '' ? '' : '••••' . substr((string) $token, -4);
}

/* -------------------------------------------------------------------------
 * Channels
 * ---------------------------------------------------------------------- */

function kmpr_ch_channels()
{
    return kmpr_ch_settings()['channels'];
}

function kmpr_ch_channel($id)
{
    foreach (kmpr_ch_channels() as $c) {
        if ($c['id'] === $id) {
            return $c;
        }
    }
    return null;
}

/** Can a channel post right now (switched on, chat set, bot has a token)? */
function kmpr_ch_channel_live($c)
{
    return !empty($c['active']) && !empty($c['chat']) && kmpr_ch_bot_ready($c['network']);
}

/** Does a channel take this post (source + optional article categories)? */
function kmpr_ch_channel_takes($c, $source, $post_id = 0)
{
    if (!in_array($source, (array) $c['sources'], true)) {
        return false;
    }
    if ($source === 'article' && $post_id && !empty($c['article_cats'])) {
        return has_term(array_map('intval', $c['article_cats']), 'category', $post_id);
    }
    return true;
}

/** Live channels for a source (and post, for the category filter). */
function kmpr_ch_active_channels($source = '', $post_id = 0)
{
    return array_values(array_filter(kmpr_ch_channels(), function ($c) use ($source, $post_id) {
        return kmpr_ch_channel_live($c) && ($source === '' || kmpr_ch_channel_takes($c, $source, $post_id));
    }));
}

/** Public link of a channel: the owner's link or one built from the @username. */
function kmpr_ch_channel_url($c)
{
    return !empty($c['public_url']) ? $c['public_url'] : kmpr_ch_auto_url($c['network'], $c['chat']);
}

/** Link to a sent Telegram message (public: t.me/name/id; private -100…: t.me/c/…/id). */
function kmpr_ch_message_url($c, $mid)
{
    $mid = (int) $mid;
    if (!$mid || $c['network'] !== 'telegram') {
        return '';
    }
    if (strpos($c['chat'], '@') === 0) {
        return 'https://t.me/' . substr($c['chat'], 1) . '/' . $mid;
    }
    if (preg_match('/^-100(\d+)$/', $c['chat'], $m)) {
        return 'https://t.me/c/' . $m[1] . '/' . $mid;
    }
    return '';
}

/** utm_campaign of a channel: its @username, else network-id. */
function kmpr_ch_slug($c)
{
    if (strpos((string) $c['chat'], '@') === 0) {
        return strtolower(substr($c['chat'], 1));
    }
    return ($c['network'] === 'bale' ? 'bale' : 'tg') . '-' . $c['id'];
}

/** Channel name + network («فروشگاه · بله»). */
function kmpr_ch_channel_label($c)
{
    return $c['name'] . ' · ' . (kmpr_ch_networks()[$c['network']] ?? $c['network']);
}

/**
 * Public channels for SEO / audience: active channels with a public link.
 *
 * @return array [{name, network, url, sources[]}]
 */
function kmpr_ch_public_channels($source = '')
{
    $s = kmpr_ch_settings();
    if (empty($s['enabled']) || empty($s['follow'])) {
        return array();
    }
    $out  = array();
    $seen = array();
    foreach ($s['channels'] as $c) {
        $url = kmpr_ch_channel_url($c);
        if (empty($c['active']) || !$url || isset($seen[$url]) || ($source !== '' && !in_array($source, (array) $c['sources'], true))) {
            continue;
        }
        $seen[$url] = 1;
        $out[]      = array('name' => $c['name'], 'network' => $c['network'], 'url' => $url, 'sources' => array_values((array) $c['sources']));
    }
    return $out;
}

/** Admin URL of the module (optionally a tab). */
function kmpr_ch_admin_url($tab = '')
{
    return admin_url('admin.php?page=' . KMPR_CH_PAGE . ($tab ? '&tab=' . $tab : ''));
}

/* -------------------------------------------------------------------------
 * Time helpers (posting window is always Asia/Tehran)
 * ---------------------------------------------------------------------- */

function kmpr_ch_tz()
{
    static $tz = null;
    return $tz ?: ($tz = new DateTimeZone('Asia/Tehran'));
}

function kmpr_ch_local($ts)
{
    return (new DateTimeImmutable('@' . (int) $ts))->setTimezone(kmpr_ch_tz());
}

/** Persian digits. */
function kmpr_ch_fa($n)
{
    return strtr((string) $n, array('0' => '۰', '1' => '۱', '2' => '۲', '3' => '۳', '4' => '۴', '5' => '۵', '6' => '۶', '7' => '۷', '8' => '۸', '9' => '۹'));
}

/** Persian date «۱۴ آذر» of a timestamp (shamsi_date when available). */
function kmpr_ch_date($ts, $format = 'j F')
{
    return function_exists('shamsi_date') ? shamsi_date($format, (int) $ts) : kmpr_ch_fa(wp_date('Y/m/d', (int) $ts));
}

/** «۵ دقیقه پیش» / «امروز ۱۴:۲۰» / «دیروز …» / «تا ۱۰ دقیقه دیگر» / «فردا ساعت ۹:۱۵» / «۱۴ آذر، ۱۰:۰۰». */
function kmpr_ch_time_label($ts, $now = null)
{
    $ts   = (int) $ts;
    $now  = $now ?? time();
    if (!$ts) {
        return '—';
    }
    $diff = $ts - $now;
    $hm   = kmpr_ch_fa(kmpr_ch_local($ts)->format('H:i'));
    $day  = (int) round((kmpr_ch_local($ts)->setTime(0, 0)->getTimestamp() - kmpr_ch_local($now)->setTime(0, 0)->getTimestamp()) / DAY_IN_SECONDS);
    if (abs($diff) < 60) {
        return 'همین حالا';
    }
    if ($diff < 0 && $diff > -HOUR_IN_SECONDS) {
        return kmpr_ch_fa((int) floor(-$diff / 60)) . ' دقیقه پیش';
    }
    if ($diff > 0 && $diff < HOUR_IN_SECONDS) {
        return 'تا ' . kmpr_ch_fa((int) ceil($diff / 60)) . ' دقیقه دیگر';
    }
    if ($day === 0) {
        return 'امروز ساعت ' . $hm;
    }
    if ($day === -1) {
        return 'دیروز ساعت ' . $hm;
    }
    if ($day === 1) {
        return 'فردا ساعت ' . $hm;
    }
    return kmpr_ch_date($ts) . '، ساعت ' . $hm;
}

/* -------------------------------------------------------------------------
 * Front end: footer chips + «دنبال کردن» strip (only active channels with a public link)
 * ---------------------------------------------------------------------- */

/** Telegram / Bale glyph for the site (explicit size, shrink-0). */
function kmpr_ch_net_svg($net, $size = 18)
{
    $s = (int) $size;
    if ($net === 'bale') {
        return '<svg width="' . $s . '" height="' . $s . '" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-8.3 14.1L2.5 21.5l5-1.2A9.5 9.5 0 1 0 12 2.5Zm-1.3 13.2-3.6-3.6 1.4-1.4 2.2 2.2 5-5 1.4 1.4-6.4 6.4Z"/></svg>';
    }
    return '<svg width="' . $s . '" height="' . $s . '" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.6 18.7 19.7c-.2 1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.3-5 9.2-8.3c.4-.4-.1-.6-.6-.2L6.2 13.4l-4.9-1.5c-1-.3-1.1-1 .2-1.6L20.6 3c.9-.3 1.6.2 1.3 1.6Z"/></svg>';
}

/** <li> chips «کانال‌های ما» for the footer contact strip (nothing when there is no public channel). */
function kmpr_ch_footer_items($max = 6)
{
    $list = array_slice(kmpr_ch_public_channels(), 0, $max);
    $nets = kmpr_ch_networks();
    foreach ($list as $ch) {
        $tg = $ch['network'] !== 'bale';
        echo '<li class="min-w-0"><a href="' . esc_url($ch['url']) . '" target="_blank" rel="noopener" class="kf-chip group ' . ($tg ? 'hover:!border-sky-400/40' : 'hover:!border-emerald-400/40') . '">'
            . '<span class="kf-chip__ico ' . ($tg ? 'bg-sky-400/10 text-sky-400' : 'bg-emerald-400/10 text-emerald-400') . '">' . kmpr_ch_net_svg($ch['network'], 16) . '</span>' // phpcs:ignore
            . '<span class="min-w-0 truncate"><span class="sr-only">کانال ' . esc_html($nets[$ch['network']] ?? '') . ': </span><span class="font-bold text-slate-100">' . esc_html($ch['name']) . '</span></span></a></li>';
    }
}

/** «دنبال کردن در تلگرام / بله» strip for the end of a post (only channels that carry $source). */
function kmpr_ch_follow_strip($source = 'article')
{
    $list = array_slice(kmpr_ch_public_channels($source), 0, 4);
    if (!$list) {
        return;
    }
    $nets  = kmpr_ch_networks();
    $names = array_unique(array_map(function ($c) use ($nets) {
        return $nets[$c['network']] ?? '';
    }, $list));
    echo '<aside class="mt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-white/[0.025] border border-white/10 p-4 sm:p-5" aria-label="کانال‌های ما">'
        . '<div class="min-w-0"><p class="text-sm font-black text-white">مطالب تازه را در ' . esc_html(implode(' و ', $names)) . ' دنبال کن</p>'
        . '<p class="mt-1 text-[13px] text-slate-400 leading-relaxed">هر مقاله و درس تازه، با خلاصه و لینک، همان روز در کانال.</p></div>'
        . '<div class="flex flex-wrap gap-2.5">';
    foreach ($list as $ch) {
        $tg = $ch['network'] !== 'bale';
        echo '<a href="' . esc_url($ch['url']) . '" target="_blank" rel="noopener" class="shrink-0 inline-flex items-center gap-2 min-h-11 px-5 py-2.5 rounded-full border text-sm font-black whitespace-nowrap transition-colors '
            . ($tg ? 'bg-sky-400/10 border-sky-400/30 text-sky-300 hover:border-sky-400/50' : 'bg-emerald-400/10 border-emerald-400/30 text-emerald-300 hover:border-emerald-400/50') . '">'
            . kmpr_ch_net_svg($ch['network'], 18) // phpcs:ignore
            . esc_html(count($list) > 1 ? $ch['name'] : 'دنبال کردن در ' . ($nets[$ch['network']] ?? '')) . '<span class="sr-only"> (' . esc_html($nets[$ch['network']] ?? '') . ')</span></a>';
    }
    echo '</div></aside>';
}
