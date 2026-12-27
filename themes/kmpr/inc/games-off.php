<?php
/**
 * Switching a game off («کار فنی»): post meta `game_off`, from /panel/games/ or the game's edit screen.
 * The post stays published, so its address, scores and search ranking are kept:
 *  - its page shows a notice instead of the player (template-parts/games/off.php);
 *  - it leaves every public list (hub, menus, home, search, promo, app shortcuts);
 *  - the API starts no new round or online room for it (a round already running may still save its score).
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_game_is_off($post_id)
{
    return (bool) get_post_meta((int) $post_id, 'game_off', true);
}

/** Ids of the games that are off (one small query per request). */
function kmpr_games_off_ids($refresh = false)
{
    static $ids = null;
    if ($ids === null || $refresh) {
        global $wpdb;
        $ids = array_map('intval', $wpdb->get_col("SELECT post_id FROM {$wpdb->postmeta} WHERE meta_key = 'game_off' AND meta_value = '1'"));
    }
    return $ids;
}

/** Games a visitor can play now. */
function kmpr_games_live_count()
{
    $off = array_filter(kmpr_games_off_ids(), fn($id) => get_post_type($id) === 'game' && get_post_status($id) === 'publish');
    return max(0, (int) wp_count_posts('game')->publish - count($off));
}

/**
 * Public lists only. Owner screens pass `kmpr_all_games`; wp-admin, a game's own page and queries that ask for
 * more than published posts are left alone.
 */
add_action('pre_get_posts', function ($q) {
    if (is_admin() || $q->get('kmpr_all_games') || $q->get('name') || $q->get('p') || $q->is_singular()) {
        return;
    }
    if (!in_array('game', (array) $q->get('post_type'), true) && !$q->is_tax('game_category') && !$q->is_search()) {
        return;
    }
    if (!in_array($q->get('post_status'), array('', 'publish', array('publish')), true)) {
        return;
    }
    $off = kmpr_games_off_ids();
    if (!$off) {
        return;
    }
    if ($q->get('post__in')) { // WordPress ignores post__not_in next to post__in
        $q->set('post__in', array_diff(array_map('intval', (array) $q->get('post__in')), $off) ?: array(0));
        return;
    }
    $q->set('post__not_in', array_merge((array) $q->get('post__not_in'), $off));
}, 20);

add_filter('rest_pre_dispatch', function ($res, $server, $req) {
    if ($res !== null || $req->get_method() !== 'POST' || !in_array($req->get_route(), array('/kmpr/v1/games/start', '/kmpr/v1/games/rooms', '/kmpr/v1/games/rooms/quick'), true)) {
        return $res;
    }
    return kmpr_game_is_off((int) $req->get_param('game')) ? kmpr_game_error('این بازی فعلاً برای کار فنی بسته است.', 423, 'off') : $res;
}, 10, 3);

/** On = published and playable. Off keeps the page and shows the notice. */
function kmpr_game_set_on($post_id, $on)
{
    if ($on) {
        delete_post_meta($post_id, 'game_off');
    } else {
        update_post_meta($post_id, 'game_off', '1');
        update_post_meta($post_id, '_game_off', 'field_kmpr_game_off');
    }
    kmpr_games_off_ids(true);
    // Saving the post also makes page caches drop its page and the lists.
    return wp_update_post(array('ID' => $post_id, 'post_status' => 'publish'), true);
}

/** «بازی شانسی» of the footer: /games/?lucky=1 → any game that is on (template-parts/games/footer-bar.php). */
add_action('template_redirect', function () {
    if (!isset($_GET['lucky']) || !is_post_type_archive('game')) {
        return;
    }
    $ids  = array_values(array_diff(get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'numberposts' => -1, 'fields' => 'ids', 'no_found_rows' => true)), kmpr_games_off_ids()));
    $from = url_to_postid((string) wp_get_referer()); // not the one just played
    $ids  = count($ids) > 1 ? array_values(array_diff($ids, array($from))) : $ids;
    nocache_headers();
    header('X-Robots-Tag: noindex');
    wp_safe_redirect($ids ? get_permalink($ids[wp_rand(0, count($ids) - 1)]) : get_post_type_archive_link('game'), 302);
    exit;
}, 1);
