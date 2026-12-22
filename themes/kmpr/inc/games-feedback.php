<?php
/**
 * Game Center — player ↔ maker feedback.
 *
 * - One-tap mood after a run («چطور بود؟») → counters on the game post (`_gfb_up`, `_gfb_mid`, `_gfb_down`), no rows.
 * - Written message (bug / idea / thanks) → private post type `game_feedback` + Telegram to the owner.
 * - REST: POST kmpr/v1/games/feedback {game, mood} or {game, kind, text, contact?, env?}.
 * - Switch: «بازی‌ها › تنظیمات آرشیو › صفحه هر بازی › ارتباط با سازنده» (`gs_feedback_on`, default on). Off → no UI, REST 404.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_gfb_on()
{
    return function_exists('kmpr_option_on') ? kmpr_option_on('gs_feedback_on', true) : true;
}

function kmpr_gfb_kinds()
{
    return array('bug' => 'گزارش مشکل', 'idea' => 'پیشنهاد', 'love' => 'نظر');
}

add_action('init', function () {
    register_post_type('game_feedback', array(
        'labels'       => array('name' => 'پیام بازیکن‌ها', 'singular_name' => 'پیام بازیکن', 'menu_name' => 'پیام بازیکن‌ها', 'edit_item' => 'پیام بازیکن', 'not_found' => 'هنوز پیامی نیست.'),
        'public'       => false,
        'show_ui'      => true,
        'show_in_menu' => 'edit.php?post_type=game',
        'supports'     => array('title', 'editor'),
        'capabilities' => array('create_posts' => 'do_not_allow'),
        'map_meta_cap' => true,
    ));
});

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/feedback', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => 'kmpr_gfb_rest',
    ));
});

function kmpr_gfb_rest(WP_REST_Request $req)
{
    if (!kmpr_gfb_on()) {
        return kmpr_game_error('این بخش فعلاً بسته است.', 404, 'off');
    }
    if (trim((string) $req->get_param('website')) !== '') {
        return array('ok' => true); // honeypot
    }
    $game = (int) $req->get_param('game');
    if (!kmpr_game_engine_for($game)) {
        return kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
    }
    $ip   = substr(kmpr_game_ip_hash(), 0, 20);
    $mood = (string) $req->get_param('mood');
    if (in_array($mood, array('up', 'mid', 'down'), true)) {
        // One counted vote per game, per address, per day.
        $k = 'kmpr_gfbm_' . $game . '_' . $ip;
        if (!get_transient($k)) {
            set_transient($k, 1, DAY_IN_SECONDS);
            update_post_meta($game, '_gfb_' . $mood, (int) get_post_meta($game, '_gfb_' . $mood, true) + 1);
        }
        return array('ok' => true);
    }

    $kinds = kmpr_gfb_kinds();
    $kind  = (string) $req->get_param('kind');
    $kind  = isset($kinds[$kind]) ? $kind : 'love';
    $text  = trim(sanitize_textarea_field((string) $req->get_param('text')));
    if (mb_strlen($text) < 3) {
        return kmpr_game_error('پیامت را بنویس.', 400, 'empty');
    }
    $text = mb_substr($text, 0, 1200);
    $k    = 'kmpr_gfbt_' . $ip;
    $n    = (int) get_transient($k);
    if ($n >= 5) {
        return kmpr_game_error('امروز چند پیام فرستاده‌ای؛ کمی بعد دوباره امتحان کن.', 429, 'rate');
    }
    set_transient($k, $n + 1, HOUR_IN_SECONDS);

    $contact = mb_substr(sanitize_text_field((string) $req->get_param('contact')), 0, 80);
    $nick    = mb_substr(sanitize_text_field((string) $req->get_param('nickname')), 0, 24);
    $env     = mb_substr(sanitize_text_field((string) $req->get_param('env')), 0, 160);
    $title   = get_the_title($game);
    $id      = wp_insert_post(array(
        'post_type'    => 'game_feedback',
        'post_status'  => 'private',
        'post_title'   => wp_slash($kinds[$kind] . ' · ' . $title . ($nick !== '' ? ' · ' . $nick : '')),
        'post_content' => wp_slash($text),
        'meta_input'   => wp_slash(array('_gfb_game' => $game, '_gfb_kind' => $kind, '_gfb_contact' => $contact, '_gfb_env' => $env)),
    ), true);
    if (is_wp_error($id)) {
        return kmpr_game_error('پیام ثبت نشد؛ دوباره امتحان کن.', 500, 'save');
    }
    if (function_exists('kmpr_tg_token') && kmpr_tg_token()) {
        kmpr_tg_send('<b>' . esc_html($kinds[$kind] . ': ' . $title) . "</b>\n" . esc_html($text)
            . ($nick !== '' ? "\n\nبازیکن: " . esc_html($nick) : '') . ($contact !== '' ? "\nراه ارتباط: " . esc_html($contact) : '') . ($env !== '' ? "\n<code>" . esc_html($env) . '</code>' : ''));
    }
    return array('ok' => true);
}

/* ---------- wp-admin: columns + details ---------- */
add_filter('manage_game_feedback_posts_columns', function ($c) {
    return array('cb' => $c['cb'] ?? '', 'title' => 'پیام', 'gfb_text' => 'متن', 'gfb_contact' => 'راه ارتباط', 'date' => 'تاریخ');
});
add_action('manage_game_feedback_posts_custom_column', function ($col, $id) {
    if ($col === 'gfb_text') {
        echo esc_html(wp_trim_words(get_post_field('post_content', $id), 30));
    } elseif ($col === 'gfb_contact') {
        echo esc_html(get_post_meta($id, '_gfb_contact', true) ?: '—');
    }
}, 10, 2);
add_action('add_meta_boxes_game_feedback', function () {
    add_meta_box('kmpr_gfb', 'جزئیات', function ($p) {
        $game = (int) get_post_meta($p->ID, '_gfb_game', true);
        echo '<p>بازی: <a href="' . esc_url(get_permalink($game)) . '" target="_blank">' . esc_html(get_the_title($game)) . '</a></p>';
        echo '<p>راه ارتباط: ' . esc_html(get_post_meta($p->ID, '_gfb_contact', true) ?: '—') . '</p>';
        echo '<p dir="ltr">' . esc_html(get_post_meta($p->ID, '_gfb_env', true)) . '</p>';
    }, 'game_feedback', 'side');
});
// Mood counters on the games list.
add_filter('manage_game_posts_columns', function ($c) {
    $c['gfb'] = 'نظر بازیکن‌ها';
    return $c;
}, 20);
add_action('manage_game_posts_custom_column', function ($col, $id) {
    if ($col !== 'gfb') {
        return;
    }
    $v = array_map(fn($m) => (int) get_post_meta($id, '_gfb_' . $m, true), array('up', 'mid', 'down'));
    echo array_sum($v) ? esc_html(sprintf('عالی %s · خوب %s · بد %s', ...array_map('kmpr_fa_num', $v))) : '—';
}, 20, 2);
