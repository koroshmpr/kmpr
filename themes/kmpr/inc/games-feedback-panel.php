<?php
/**
 * Player feedback in the owner panel: kmpr/v1/panel/feedback* (screen javascript/owner-panel/screens/feedback.js).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

add_action('rest_api_init', function () {
    $r = function ($path, $methods, $cb) {
        register_rest_route('kmpr/v1', '/panel/feedback' . $path, array(
            'methods'             => $methods,
            'callback'            => $cb,
            'permission_callback' => fn() => kmpr_panel_can() ? true : kmpr_panel_err('دسترسی ندارید.', rest_authorization_required_code(), 'rest_forbidden'),
        ));
    };
    $r('', 'GET', 'kmpr_gfb_panel_list');
    $r('/ratings', 'GET', 'kmpr_gfb_panel_ratings');
    $r('/test', 'POST', 'kmpr_gfb_panel_test');
    $r('/(?P<id>\d+)', 'GET', 'kmpr_gfb_panel_update');
    $r('/(?P<id>\d+)', 'POST', 'kmpr_gfb_panel_update');
    $r('/(?P<id>\d+)', 'DELETE', function (WP_REST_Request $req) {
        if (get_post_type((int) $req['id']) !== 'game_feedback') {
            return kmpr_panel_err('پیام پیدا نشد.', 404);
        }
        wp_trash_post((int) $req['id']);
        return array('ok' => true, 'badges' => kmpr_panel_badges());
    });
});

function kmpr_gfb_panel_item($id)
{
    $it         = kmpr_gfb_item($id);
    $it['date'] = kmpr_panel_when($it['ts']);
    return $it;
}

function kmpr_gfb_panel_list(WP_REST_Request $req)
{
    $per    = 20;
    $offset = max(0, (int) $req->get_param('offset'));
    $ids    = get_posts(array(
        'post_type' => 'game_feedback', 'post_status' => 'private', 'posts_per_page' => $per + 1, 'offset' => $offset, 'fields' => 'ids', 'no_found_rows' => true,
        'meta_query' => kmpr_gfb_query(sanitize_key((string) $req->get_param('status')), sanitize_key((string) $req->get_param('kind')), (int) $req->get_param('game')),
    ));
    _prime_post_caches($ids, false, true);
    _prime_post_caches(array_filter(array_map(fn($id) => (int) get_post_meta($id, '_gfb_game', true), $ids)), false, false);
    $c        = kmpr_gfb_counts();
    $statuses = array();
    foreach (kmpr_gfb_statuses() as $k => $s) {
        $statuses[] = array('key' => $k, 'count' => $c['status'][$k]) + $s;
    }
    $kinds = array();
    foreach (kmpr_gfb_kinds() as $k => $l) {
        $kinds[] = array('key' => $k, 'label' => $l, 'count' => $c['kind'][$k]);
    }
    $nets = array();
    foreach (kmpr_gfb_nets() as $net => $label) {
        $nets[] = array('key' => $net, 'label' => $label, 'ready' => kmpr_gfb_net_ready($net));
    }
    return array(
        'items'    => array_map('kmpr_gfb_panel_item', array_slice($ids, 0, $per)),
        'next'     => count($ids) > $per ? $offset + $per : null,
        'total'    => $c['all'],
        'statuses' => $statuses,
        'kinds'    => $kinds,
        'nets'     => $nets,
        'settings' => admin_url('edit.php?post_type=game&page=kmpr-feedback&tab=notify'),
    );
}

function kmpr_gfb_panel_ratings()
{
    $split = kmpr_gr_split();
    $n     = array_sum($split);
    $sum   = 0;
    foreach ($split as $s => $c) {
        $sum += $s * $c;
    }
    $bars = array();
    foreach ($split as $s => $c) {
        $bars[] = array('stars' => $s, 'n' => $c);
    }
    return array('on' => kmpr_gr_on(), 'n' => $n, 'avg' => $n ? round($sum / $n, 1) : 0, 'split' => $bars, 'games' => kmpr_gr_table_rows());
}

function kmpr_gfb_panel_test()
{
    $out = array();
    foreach (kmpr_gfb_nets() as $net => $label) {
        if (!kmpr_gfb_target($net)['on']) {
            continue;
        }
        $r     = kmpr_gfb_send_net($net, kmpr_gfb_test_message(), array(), array('new', 'new'));
        $out[] = array('label' => $label, 'ok' => $r[0], 'msg' => $r[0] ? 'رسید' : $r[1]);
    }
    return array('results' => $out);
}

function kmpr_gfb_test_message()
{
    return "<b>اعلان بازخورد Karcade وصل است</b>\nانتقاد، پیشنهاد و درخواست بازی تازه از این به بعد همین‌جا می‌رسد.";
}

function kmpr_gfb_panel_update(WP_REST_Request $req)
{
    $id = (int) $req['id'];
    if (get_post_type($id) !== 'game_feedback' || get_post_status($id) !== 'private') {
        return kmpr_panel_err('پیام پیدا نشد.', 404);
    }
    $p = $req->get_method() === 'POST' ? (array) $req->get_json_params() : array();
    if (isset($p['status'])) {
        if (!isset(kmpr_gfb_statuses()[$p['status']])) {
            return kmpr_panel_err('وضعیت نامعتبر است.');
        }
        update_post_meta($id, '_gfb_status', $p['status']);
    } elseif (!empty($p['seen']) && kmpr_gfb_item($id)['status'] === 'new') {
        update_post_meta($id, '_gfb_status', 'seen');
    }
    if (isset($p['note'])) {
        update_post_meta($id, '_gfb_note', wp_slash(mb_substr(sanitize_textarea_field((string) $p['note']), 0, 2000)));
    }
    if (isset($p['reply'])) {
        $bad = kmpr_gfb_reply($id, $p['reply']);
        if ($bad !== '') {
            return kmpr_panel_err($bad);
        }
    }
    if (!empty($p['resend'])) {
        kmpr_gfb_notify($id, true);
    }
    return kmpr_gfb_panel_item($id) + array('badges' => kmpr_panel_badges());
}
