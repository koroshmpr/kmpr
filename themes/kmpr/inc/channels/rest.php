<?php
/**
 * Channels — owner panel REST (kmpr/v1/panel/channels*), same permission as the other panel routes (kmpr_panel_can()).
 *
 *   GET  channels          → status payload (channels, upcoming, recent, counts, admin_url)
 *   POST channels/pause    {paused}                → same payload
 *   POST channels/send     {post_id, channels?[]}  → {ok, message}  (queued for now: window/gap/delay ignored)
 *   POST channels/retry    {post_id, channel_id}   → {ok, message}
 *   GET  channels/search   ?q=                     → [{post_id, title, source, source_label, date_label}] (max 20)
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('rest_api_init', function () {
    $perm = function () {
        if (function_exists('kmpr_panel_can') && kmpr_panel_can()) {
            return true;
        }
        return new WP_Error('rest_forbidden', 'دسترسی ندارید.', array('status' => rest_authorization_required_code()));
    };
    $r = function ($path, $methods, $cb, $args = array()) use ($perm) {
        register_rest_route('kmpr/v1', '/panel/' . $path, array(
            'methods'             => $methods,
            'callback'            => $cb,
            'permission_callback' => $perm,
            'args'                => $args,
        ));
    };
    $r('channels', 'GET', 'kmpr_ch_rest_status');
    $r('channels/pause', 'POST', 'kmpr_ch_rest_pause', array('paused' => array('type' => 'boolean', 'required' => true)));
    $r('channels/send', 'POST', 'kmpr_ch_rest_send', array(
        'post_id'  => array('type' => 'integer', 'minimum' => 1, 'required' => true),
        'channels' => array('type' => 'array', 'items' => array('type' => 'string'), 'default' => array()),
    ));
    $r('channels/retry', 'POST', 'kmpr_ch_rest_retry', array(
        'post_id'    => array('type' => 'integer', 'minimum' => 0, 'required' => true),
        'channel_id' => array('type' => 'string', 'required' => true),
        'key'        => array('type' => 'string', 'default' => ''),
    ));
    $r('channels/search', 'GET', 'kmpr_ch_rest_search', array('q' => array('type' => 'string', 'default' => '')));
});

/** Status payload shared by GET channels and POST channels/pause. */
function kmpr_ch_rest_status()
{
    $s      = kmpr_ch_settings(true);
    $nets   = kmpr_ch_networks();
    $recent = kmpr_ch_recent();
    $chans  = array();
    $sent7  = 0;
    foreach ($s['channels'] as $c) {
        $last = null;
        foreach ($recent as $r) {
            if ($r['ch'] === $c['id']) {
                $last = array('title' => (string) $r['title'], 'time' => (int) $r['t'], 'time_label' => kmpr_ch_time_label($r['t']), 'ok' => !empty($r['ok']));
                break;
            }
        }
        $s7      = kmpr_ch_sent_count($c['id'], 7);
        $sent7  += $s7;
        $chans[] = array(
            'id'            => $c['id'],
            'name'          => $c['name'],
            'network'       => $c['network'],
            'network_label' => $nets[$c['network']] ?? $c['network'],
            'url'           => kmpr_ch_channel_url($c),
            'active'        => kmpr_ch_channel_live($c),
            'configured'    => !empty($c['chat']),
            'sources'       => array_values((array) $c['sources']),
            'source_labels' => array_values(array_map('kmpr_ch_source_label', (array) $c['sources'])),
            'sent_today'    => kmpr_ch_sent_count($c['id'], 1),
            'sent_7d'       => $s7,
            'fails'         => kmpr_ch_fails($c['id']),
            'last'          => $last,
        );
    }
    $by_id    = array_column($s['channels'], null, 'id');
    $upcoming = array();
    foreach (kmpr_ch_upcoming(20) as $u) {
        $item = kmpr_ch_item($u['key']);
        if (!$item) {
            continue;
        }
        $targets    = kmpr_ch_targets($item, $u['mode'] === 'auto' ? array() : $u['only']);
        $upcoming[] = array(
            'key'           => $u['key'],
            'post_id'       => (int) $item['post_id'],
            'title'         => $item['title'],
            'source'        => $item['source'],
            'source_label'  => kmpr_ch_source_label($item['source']),
            'channel_names' => array_values(array_map('kmpr_ch_channel_label', $targets)),
            'eta'           => (int) $u['ts'],
            'eta_label'     => $u['ts'] ? kmpr_ch_time_label($u['ts']) : 'نگه‌داشته تا ادامه ارسال',
            'manual'        => $u['mode'] === 'm',
        );
    }
    $rows = array();
    foreach (array_slice($recent, 0, 30) as $r) {
        $c      = $by_id[$r['ch']] ?? null;
        $rows[] = array(
            'time'         => (int) $r['t'],
            'time_label'   => kmpr_ch_time_label($r['t']),
            'title'        => (string) $r['title'],
            'url'          => !empty($r['post']) ? (string) get_permalink((int) $r['post']) : '',
            'channel_name' => $c ? $c['name'] : (string) $r['name'],
            'network'      => (string) $r['net'],
            'ok'           => !empty($r['ok']),
            'error'        => empty($r['ok']) ? (string) $r['msg'] : '',
            'message_url'  => (string) ($r['url'] ?? ''),
            'post_id'      => (int) ($r['post'] ?? 0),
            'channel_id'   => (string) $r['ch'],
            'key'          => (string) ($r['key'] ?? ''),
            'can_retry'    => empty($r['ok']) && !empty($r['key']) && $r['key'] !== 'text' && $c !== null,
        );
    }
    return array(
        'enabled'   => (bool) $s['enabled'],
        'paused'    => (bool) $s['paused'],
        'ready'     => array('telegram' => kmpr_ch_bot_ready('telegram'), 'bale' => kmpr_ch_bot_ready('bale')),
        'channels'  => $chans,
        'upcoming'  => $upcoming,
        'recent'    => $rows,
        'counts'    => array('queued' => count($upcoming), 'failed_24h' => kmpr_ch_failed_24h(), 'sent_7d' => $sent7),
        'admin_url' => kmpr_ch_admin_url(),
    );
}

function kmpr_ch_rest_pause(WP_REST_Request $req)
{
    kmpr_ch_set_paused((bool) $req['paused']);
    return kmpr_ch_rest_status();
}

function kmpr_ch_rest_send(WP_REST_Request $req)
{
    $ids = array_values(array_filter(array_map('sanitize_key', (array) $req['channels'])));
    $r   = kmpr_ch_queue_now(kmpr_ch_key_post((int) $req['post_id']), $ids);
    return array('ok' => (bool) $r[0], 'message' => $r[1]);
}

function kmpr_ch_rest_retry(WP_REST_Request $req)
{
    $ch  = sanitize_key((string) $req['channel_id']);
    $pid = (int) $req['post_id'];
    $key = sanitize_text_field((string) $req['key']);
    if ($key === '' || !kmpr_ch_item($key)) {
        // The newest failed send of this post on this channel tells whether it was a post or a release.
        $key = $pid ? kmpr_ch_key_post($pid) : '';
        foreach (kmpr_ch_recent() as $r) {
            if ((int) $r['post'] === $pid && $r['ch'] === $ch && !empty($r['key']) && $r['key'] !== 'text') {
                $key = $r['key'];
                break;
            }
        }
    }
    if ($key === '' || !kmpr_ch_channel($ch)) {
        return array('ok' => false, 'message' => 'مورد یا کانال پیدا نشد.');
    }
    $r = kmpr_ch_queue_now($key, array($ch));
    return array('ok' => (bool) $r[0], 'message' => $r[1]);
}

function kmpr_ch_rest_search(WP_REST_Request $req)
{
    $types = array();
    foreach (kmpr_ch_source_types() as $k => $type) {
        if (kmpr_ch_source_on($k)) {
            $types[] = $type;
        }
    }
    if (!$types) {
        return array();
    }
    $q    = trim(sanitize_text_field((string) $req['q']));
    $args = array('post_type' => $types, 'post_status' => 'publish', 'has_password' => false, 'posts_per_page' => 20, 'no_found_rows' => true, 'orderby' => 'date', 'order' => 'DESC', 'suppress_filters' => true);
    $num  = function_exists('kmpr_latin_digits') ? kmpr_latin_digits($q) : strtr($q, array('۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9'));
    if ($q !== '' && ctype_digit($num)) {
        $args['post__in'] = array((int) $num);
    } elseif ($q !== '') {
        $args['s'] = $q;
    }
    $out = array();
    foreach (get_posts($args) as $p) {
        $source = kmpr_ch_source_of_type($p->post_type);
        $out[]  = array(
            'post_id'      => (int) $p->ID,
            'title'        => html_entity_decode(get_the_title($p), ENT_QUOTES, 'UTF-8'),
            'source'       => $source,
            'source_label' => kmpr_ch_source_label($source),
            'date_label'   => kmpr_ch_date(strtotime($p->post_date_gmt . ' UTC'), 'j F Y'),
            'status'       => kmpr_ch_post_status($p->ID),
            'status_label' => kmpr_ch_status_labels()[kmpr_ch_post_status($p->ID)],
        );
    }
    return $out;
}
