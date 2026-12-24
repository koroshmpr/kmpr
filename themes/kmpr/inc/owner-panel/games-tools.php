<?php
/**
 * Owner panel — the rest of the game management that used to live only in wp-admin:
 * records (leaderboard rows), pass subscriptions, Karcade switches + texts, per-game guide / genre / order.
 *
 * Routes are registered in rest.php. Everything goes through the existing modules
 * (games.php, arcade-subscription.php); the wp-admin screens keep working.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

/* =========================================================================
 * Records
 * ====================================================================== */

function kmpr_panel_rest_records(WP_REST_Request $req)
{
    global $wpdb;
    $t     = kmpr_games_table();
    $per   = 30;
    $off   = (int) $req['offset'];
    $where = 'score > 0';
    $args  = array();
    if ((int) $req['game']) {
        $where .= ' AND game_id = %d';
        $args[] = (int) $req['game'];
    }
    $q = trim(sanitize_text_field((string) $req['search']));
    if ($q !== '') {
        $where .= ' AND nickname LIKE %s';
        $args[] = '%' . $wpdb->esc_like($q) . '%';
    }
    $order = $req['order'] === 'top' ? 'score DESC, id ASC' : 'created_at DESC, id DESC';
    $count = "SELECT COUNT(*) FROM {$t} WHERE {$where}";
    $total = (int) $wpdb->get_var($args ? $wpdb->prepare($count, ...$args) : $count); // phpcs:ignore
    $rows  = (array) $wpdb->get_results($wpdb->prepare("SELECT id, game_id, player_id, nickname, score, duration_ms, plays, created_at FROM {$t} WHERE {$where} ORDER BY {$order} LIMIT %d OFFSET %d", ...array_merge($args, array($per, $off)))); // phpcs:ignore

    $games = array();
    if ($off === 0) {
        foreach ((array) $wpdb->get_results("SELECT game_id, COUNT(*) n FROM {$t} WHERE score > 0 GROUP BY game_id") as $g) { // phpcs:ignore
            $title = get_the_title((int) $g->game_id);
            if ($title !== '') {
                $games[] = array('value' => (int) $g->game_id, 'label' => $title, 'n' => (int) $g->n);
            }
        }
        usort($games, function ($a, $b) {
            return $b['n'] <=> $a['n'];
        });
    }
    return array(
        'total' => $total,
        'next'  => $off + $per < $total ? $off + $per : null,
        'games' => $games,
        'items' => array_map(function ($r) {
            return array(
                'id'    => (int) $r->id,
                'game'  => get_the_title((int) $r->game_id) ?: '#' . (int) $r->game_id,
                'thumb' => get_the_post_thumbnail_url((int) $r->game_id, 'thumbnail') ?: '',
                'pid'   => (string) $r->player_id,
                'nick'  => (string) $r->nickname,
                'score' => (int) $r->score,
                'sec'   => round((int) $r->duration_ms / 1000, 1),
                'plays' => (int) $r->plays,
                'date'  => kmpr_panel_when(strtotime($r->created_at . ' UTC')),
            );
        }, $rows),
    );
}

/** Take one record off the board. The row stays (score 0), so the player's play count is not lost. */
function kmpr_panel_rest_record_delete(WP_REST_Request $req)
{
    global $wpdb;
    $t    = kmpr_games_table();
    $id   = (int) $req['id'];
    $game = (int) $wpdb->get_var($wpdb->prepare("SELECT game_id FROM {$t} WHERE id = %d AND score > 0", $id)); // phpcs:ignore
    if (!$game) {
        return kmpr_panel_err('این رکورد پیدا نشد.', 404);
    }
    if ($wpdb->update($t, array('score' => 0, 'duration_ms' => 0), array('id' => $id), array('%d', '%d'), array('%d')) === false) {
        return kmpr_panel_err('حذف نشد؛ دوباره امتحان کنید.', 500);
    }
    kmpr_panel_bust_boards(array($game));
    return array('ok' => true);
}

/* =========================================================================
 * Subscriptions («پاس آرکید»)
 * ====================================================================== */

/** Requests waiting for the owner (manual payments). */
function kmpr_panel_subs_pending()
{
    if (!defined('KMPR_SUB_CPT') || !kmpr_option_on('sub_on', true)) {
        return 0;
    }
    global $wpdb;
    return (int) $wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM {$wpdb->posts} p JOIN {$wpdb->postmeta} m ON m.post_id = p.ID AND m.meta_key = '_s_status' AND m.meta_value = 'pending' WHERE p.post_type = %s AND p.post_status = 'private'", KMPR_SUB_CPT));
}

/** Plain fields of the subscription settings that are safe to edit here (the gateway key stays in wp-admin). */
function kmpr_panel_sub_texts()
{
    return array(
        'sub_plans'       => array('پلن‌ها', 'هر خط: تعداد ماه | قیمت تومان | عنوان | روز هدیه', 4),
        'sub_perks'       => array('مزایا', 'هر خط یکی', 4),
        'sub_manual_note' => array('راهنمای پرداخت دستی', '', 3),
        'sub_tg'          => array('آیدی تلگرام', 'بدون @', 0),
        'sub_wa'          => array('شماره واتساپ', 'مثل 989121234567', 0),
        'sub_card'        => array('شماره کارت', 'خالی = نمایش داده نمی‌شود', 0),
        'sub_card_name'   => array('به نام', '', 0),
    );
}

function kmpr_panel_subs_data()
{
    if (!defined('KMPR_SUB_CPT')) {
        return kmpr_panel_err('بخش اشتراک روی این سایت نیست.', 404);
    }
    $posts = get_posts(array('post_type' => KMPR_SUB_CPT, 'post_status' => 'private', 'numberposts' => 60, 'orderby' => 'date', 'order' => 'DESC'));
    $reqs  = array();
    foreach ($posts as $p) {
        $r         = kmpr_sub_req_meta($p->ID);
        $r['date'] = kmpr_panel_when($r['date']);
        $reqs[]    = $r;
    }
    $members = array();
    $active  = 0;
    foreach (kmpr_sub_members() as $pid => $m) {
        $until  = (int) ($m['until'] ?? 0);
        $on     = $until > time();
        $active += $on ? 1 : 0;
        $members[] = array('pid' => (string) $pid, 'nick' => (string) ($m['nick'] ?? ''), 'until' => kmpr_sub_date($until), 'ts' => $until, 'active' => $on, 'days' => $on ? (int) ceil(($until - time()) / DAY_IN_SECONDS) : 0);
    }
    usort($members, function ($a, $b) {
        return $b['ts'] <=> $a['ts'];
    });
    $texts = array();
    foreach (kmpr_panel_sub_texts() as $k => $t) {
        $texts[] = array('key' => $k, 'label' => $t[0], 'hint' => $t[1], 'rows' => $t[2], 'value' => (string) kmpr_sub_opt($k));
    }
    return array(
        'on'       => kmpr_option_on('sub_on', true),
        'manual'   => kmpr_option_on('sub_pay_manual', true),
        'gateway'  => kmpr_option_on('sub_pay_gateway', false) && kmpr_sub_provider() !== '',
        'pending'  => kmpr_panel_subs_pending(),
        'active'   => $active,
        'requests' => $reqs,
        'members'  => array_slice($members, 0, 200),
        'texts'    => $texts,
        'admin'    => admin_url('edit.php?post_type=game&page=kmpr-games-settings'),
    );
}

function kmpr_panel_rest_subs()
{
    return kmpr_panel_subs_data();
}

function kmpr_panel_rest_sub_request(WP_REST_Request $req)
{
    $id = (int) $req['id'];
    if (!defined('KMPR_SUB_CPT') || get_post_type($id) !== KMPR_SUB_CPT) {
        return kmpr_panel_err('درخواست پیدا نشد.', 404);
    }
    $status = kmpr_sub_req_meta($id)['status'];
    if (in_array($status, array('approved', 'paid', 'refunded'), true)) {
        return kmpr_panel_err('این درخواست قبلاً بررسی شده است.', 409);
    }
    if ($req['action'] === 'approve') {
        if (!kmpr_sub_set_status($id, 'approved')) {
            return kmpr_panel_err('فعال نشد؛ شناسه بازیکن در این درخواست نیست.');
        }
    } else {
        update_post_meta($id, '_s_status', 'rejected');
    }
    return kmpr_panel_subs_data();
}

function kmpr_panel_rest_sub_grant(WP_REST_Request $req)
{
    if (!function_exists('kmpr_sub_grant') || !kmpr_sub_valid_pid($req['pid'])) {
        return kmpr_panel_err('شناسه بازیکن درست نیست.');
    }
    $nick = mb_substr(sanitize_text_field((string) $req['nick']), 0, 32);
    kmpr_sub_grant($req['pid'], (int) $req['months'], 0, $nick);
    return kmpr_panel_subs_data();
}

function kmpr_panel_rest_sub_revoke(WP_REST_Request $req)
{
    if (!function_exists('kmpr_sub_revoke') || !kmpr_sub_valid_pid($req['pid'])) {
        return kmpr_panel_err('شناسه بازیکن درست نیست.');
    }
    kmpr_sub_revoke($req['pid']);
    delete_transient('kmpr_am_supporters');
    return kmpr_panel_subs_data();
}

function kmpr_panel_rest_subs_settings(WP_REST_Request $req)
{
    $p = $req->get_json_params() ?: array();
    foreach (array('on' => 'sub_on', 'manual' => 'sub_pay_manual') as $k => $name) {
        if (isset($p[$k])) {
            kmpr_panel_set_field('field_kmpr_sub_' . $name, $name, $p[$k] ? 1 : 0, 'option');
        }
    }
    kmpr_panel_save_texts((array) ($p['texts'] ?? array()), array_map(function ($t) {
        return $t[2] > 0;
    }, kmpr_panel_sub_texts()), 'field_kmpr_sub_');
    return kmpr_panel_subs_data();
}

/** Save whitelisted option texts: [name => multiline?]. */
function kmpr_panel_save_texts($values, $allowed, $key_prefix)
{
    foreach ($allowed as $name => $multiline) {
        if (!array_key_exists($name, $values) || !is_scalar($values[$name])) {
            continue;
        }
        $v = (string) $values[$name];
        $v = $multiline ? sanitize_textarea_field($v) : sanitize_text_field($v);
        kmpr_panel_set_field($key_prefix . $name, $name, mb_substr($v, 0, 1500), 'option');
    }
}

/* =========================================================================
 * Karcade: switches + hub texts
 * ====================================================================== */

function kmpr_panel_arcade_switches()
{
    return array(
        'gs_rating_on'        => array('امتیاز ستاره‌ای', 'ستاره دادن به هر بازی', 'field_kmpr_game_opt_gs_rating_on'),
        'gs_feedback_on'      => array('انتقاد و پیشنهاد', 'فرم پایین صفحه هر بازی', 'field_kmpr_game_opt_gs_feedback_on'),
        'gs_suggest_on'       => array('پیشنهاد بازی تازه', 'فرم «چه بازی‌ای بسازم؟»', 'field_kmpr_game_opt_gs_suggest_on'),
        'gs_install_offer_on' => array('پیشنهاد نصب از اینستاگرام', 'باز کردن در مرورگر گوشی و نصب', 'field_kmpr_game_opt_gs_install_offer_on'),
        'geo_on'              => array('استان بازیکنان', 'تشخیص استان از روی اینترنت بازیکن', 'field_kmpr_geo_on'),
    );
}

function kmpr_panel_arcade_texts()
{
    return array(
        'ga_kicker'     => array('برچسب بالای تیتر', 0),
        'ga_title'      => array('تیتر اصلی', 0),
        'ga_text'       => array('توضیح', 3),
        'ga_featured'   => array('برچسب بازی ویژه', 0),
        'ga_grid_title' => array('تیتر فهرست بازی‌ها', 0),
        'ga_grid_text'  => array('توضیح فهرست', 0),
        'ga_cta_title'  => array('تیتر دعوت به همکاری', 0),
        'ga_cta_text'   => array('متن دعوت به همکاری', 3),
        'ga_cta_btn'    => array('متن دکمه همکاری', 0),
    );
}

function kmpr_panel_rest_arcade()
{
    $sw = array();
    foreach (kmpr_panel_arcade_switches() as $k => $s) {
        $sw[] = array('key' => $k, 'label' => $s[0], 'hint' => $s[1], 'on' => kmpr_option_on($k, true));
    }
    $texts = array();
    foreach (kmpr_panel_arcade_texts() as $k => $t) {
        $texts[] = array('key' => $k, 'label' => $t[0], 'rows' => $t[1], 'value' => (string) kmpr_game_opt($k));
    }
    return array('switches' => $sw, 'texts' => $texts) + kmpr_panel_settings_data();
}

function kmpr_panel_rest_arcade_update(WP_REST_Request $req)
{
    $p = $req->get_json_params() ?: array();
    foreach (kmpr_panel_arcade_switches() as $k => $s) {
        if (isset($p['on'][$k])) {
            kmpr_panel_set_field($s[2], $k, $p['on'][$k] ? 1 : 0, 'option');
        }
    }
    kmpr_panel_save_texts((array) ($p['texts'] ?? array()), array_map(function ($t) {
        return $t[1] > 0;
    }, kmpr_panel_arcade_texts()), 'field_kmpr_game_opt_');
    return kmpr_panel_rest_arcade();
}

/* =========================================================================
 * Per-game guide, genre and order (the edit sheet)
 * ====================================================================== */

function kmpr_panel_game_guide_fields()
{
    return array(
        'how'     => array('field_kmpr_game_how', 'game_how_to_play'),
        'desktop' => array('field_kmpr_game_controls_desktop', 'game_controls_desktop'),
        'mobile'  => array('field_kmpr_game_controls_mobile', 'game_controls_mobile'),
    );
}

function kmpr_panel_rest_game_guide(WP_REST_Request $req)
{
    $post = kmpr_panel_game_or_error($req['id']);
    if (is_wp_error($post)) {
        return $post;
    }
    $out = array('order' => (int) $post->menu_order, 'genres' => array(), 'genre' => array());
    foreach (kmpr_panel_game_guide_fields() as $k => $f) {
        $out[$k] = (string) kmpr_game_meta($post->ID, $f[1]);
    }
    foreach ((array) get_terms(array('taxonomy' => 'game_category', 'hide_empty' => false)) as $t) {
        if ($t instanceof WP_Term) {
            $out['genres'][] = array('value' => $t->term_id, 'label' => $t->name);
        }
    }
    $mine = wp_get_object_terms($post->ID, 'game_category', array('fields' => 'ids'));
    $out['genre'] = is_wp_error($mine) ? array() : array_map('intval', $mine);
    return $out;
}

/** Called by the game update route with the raw body. */
function kmpr_panel_game_guide_save($id, $p)
{
    foreach (kmpr_panel_game_guide_fields() as $k => $f) {
        if (isset($p[$k]) && is_string($p[$k])) {
            kmpr_panel_set_field($f[0], $f[1], mb_substr(sanitize_textarea_field($p[$k]), 0, 3000), $id);
        }
    }
    if (isset($p['genre']) && is_array($p['genre'])) {
        $ids = array_filter(array_map('intval', $p['genre']), function ($t) {
            return (bool) term_exists($t, 'game_category');
        });
        wp_set_object_terms($id, array_values($ids), 'game_category');
    }
    if (isset($p['order']) && (int) $p['order'] !== (int) get_post_field('menu_order', $id)) {
        wp_update_post(array('ID' => $id, 'menu_order' => max(0, min(9999, (int) $p['order']))));
    }
}
