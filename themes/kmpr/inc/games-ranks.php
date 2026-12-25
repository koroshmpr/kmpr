<?php
/**
 * «رتبه‌ها» — /games/ranks/ (best players of the game center and the champion of every game) and /games/ranks/{game}/ (the
 * whole board of one game, ?period=week for the records of the last seven days). Public page: printed on the server, the
 * same for everybody; javascript/games/ranks.js adds the visitor's own place (POST games/me, POST games/ranks/me).
 * Route and shared queries: inc/games-me.php. Page: template-parts/games/ranks.php.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_is_ranks_page()
{
    return (bool) get_query_var('kmpr_ranks');
}

function kmpr_ranks_url($slug = '', $period = 'all')
{
    $url = home_url('/games/ranks/' . ($slug !== '' ? $slug . '/' : ''));
    return $period === 'week' ? add_query_arg('period', 'week', $url) : $url;
}

/** The game whose board is open: post ID, 0 = overview. Only games a visitor can see. */
function kmpr_ranks_game()
{
    static $id = null;
    if ($id === null) {
        $slug = (string) get_query_var('kmpr_ranks_game');
        $id   = 0;
        foreach ($slug !== '' ? array_keys(kmpr_me_games()) : array() as $g) {
            if (get_post_field('post_name', $g) === sanitize_title($slug)) {
                $id = $g;
                break;
            }
        }
    }
    return $id;
}

function kmpr_ranks_period()
{
    return kmpr_ranks_game() && isset($_GET['period']) && $_GET['period'] === 'week' ? 'week' : 'all'; // phpcs:ignore WordPress.Security.NonceVerification
}

/** Same seven days as kmpr_game_leaderboard(). */
function kmpr_ranks_since($period)
{
    return $period === 'week' ? gmdate('Y-m-d H:i:s', time() - WEEK_IN_SECONDS) : '';
}

/** First twenty of one game with their pictures, and how many players stand on the board. 60 s, dropped by a new score. */
function kmpr_ranks_board($id, $period)
{
    $key = 'kmpr_rb_' . (int) $id . '_' . $period;
    $was = get_transient($key);
    if (is_array($was)) {
        return $was;
    }
    global $wpdb;
    $t     = kmpr_games_table();
    $where = $wpdb->prepare('game_id = %d AND score > 0', $id);
    $since = kmpr_ranks_since($period);
    if ($since !== '') {
        $where .= $wpdb->prepare(' AND created_at >= %s', $since);
    }
    $rows = kmpr_me_union(array("SELECT id, game_id, player_id, nickname, score, created_at FROM {$t} WHERE {$where} ORDER BY score DESC, created_at ASC, id ASC LIMIT 20"));
    usort($rows, 'kmpr_me_order');
    $out = array('n' => (int) $wpdb->get_var("SELECT COUNT(*) FROM {$t} WHERE {$where}"), 'rows' => array()); // phpcs:ignore -- prepared above
    foreach ($rows as $r) {
        $out['rows'][] = kmpr_me_person($r) + array('score' => (int) $r['score'], 'badges' => array_values(array_filter(array_map('strval', (array) apply_filters('kmpr_game_player_badges', array(), $r)))));
    }
    set_transient($key, $out, 60);
    return $out;
}

/* ---------- page ---------- */
add_action('template_redirect', function () {
    if (kmpr_is_ranks_page() && (string) get_query_var('kmpr_ranks_game') !== '' && !kmpr_ranks_game()) {
        wp_safe_redirect(kmpr_ranks_url(), 302); // no such game, or switched off for now
        exit;
    }
}, 5);
add_filter('template_include', function ($template) {
    return kmpr_is_ranks_page() ? get_template_directory() . '/template-parts/games/ranks.php' : $template;
});

/** array(title, description) of the open page. */
function kmpr_ranks_seo()
{
    $id = kmpr_ranks_game();
    if (!$id) {
        return array('رتبه‌ها و رکوردهای گیم‌سنتر', 'برترین بازیکن‌های Karcade و رکورددار هر بازی: ببین چه کسی اول است، جدول کامل هر بازی را باز کن و جای خودت را پیدا کن.');
    }
    $g = get_the_title($id);
    return array('جدول رکوردهای ' . $g, 'بالاترین امتیازهای بازی «' . $g . '» در Karcade: بیست نفر اول، رکوردهای این هفته و فاصلهٔ تو با نفر بالایی.');
}
add_filter('pre_get_document_title', fn($v) => kmpr_is_ranks_page() ? kmpr_ranks_seo()[0] . ' — ' . get_bloginfo('name') : $v, 20);
add_filter('wp_robots', function ($robots) {
    // a board with one or two names says nothing to a searcher yet
    if (kmpr_is_ranks_page() && kmpr_ranks_game() && kmpr_ranks_board(kmpr_ranks_game(), 'all')['n'] < 3) {
        $robots['noindex'] = true;
        $robots['follow']  = true;
        unset($robots['index']);
    }
    return $robots;
});
add_filter('body_class', fn($c) => kmpr_is_ranks_page() ? array_merge(array_diff($c, array('home', 'blog')), array('is-ranks')) : $c);
foreach (array('wpseo_canonical', 'wpseo_opengraph_url') as $kmpr_rk_f) {
    add_filter($kmpr_rk_f, fn($v) => kmpr_is_ranks_page() ? kmpr_ranks_url(kmpr_ranks_game() ? get_post_field('post_name', kmpr_ranks_game()) : '') : $v, 20);
}
add_filter('wpseo_opengraph_title', fn($v) => kmpr_is_ranks_page() ? kmpr_ranks_seo()[0] : $v, 20);
foreach (array('wpseo_metadesc', 'wpseo_opengraph_desc') as $kmpr_rk_f) {
    add_filter($kmpr_rk_f, fn($v) => kmpr_is_ranks_page() ? kmpr_ranks_seo()[1] : $v, 20);
}
unset($kmpr_rk_f);
add_filter('wpseo_json_ld_output', fn($v) => kmpr_is_ranks_page() ? false : $v, 20);

/* ---------- my place on one board ---------- */
add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/ranks/me', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            $pid    = $req->get_param('player_id'); // a signed-in member's own id, whatever was sent (inc/accounts.php)
            $pid    = is_string($pid) ? strtolower($pid) : '';
            $id     = absint($req->get_param('game'));
            $period = $req->get_param('period') === 'week' ? 'week' : 'all';
            $games  = kmpr_me_games();
            if (!kmpr_game_valid_player($pid)) {
                $res = kmpr_game_error('شناسه بازیکن معتبر نیست.', 400, 'bad_player');
            } elseif (!isset($games[$id])) {
                $res = kmpr_game_error('بازی پیدا نشد.', 404, 'no_game');
            } elseif (!kmpr_room_rate('me', 200, 10 * MINUTE_IN_SECONDS)) {
                $res = kmpr_game_error('کمی آهسته‌تر!', 429, 'rate');
            } else {
                $row = null;
                if (kmpr_games_server_scores()) {
                    $n   = kmpr_ranks_board($id, $period)['n'];
                    $row = kmpr_me_rows($pid, array($id => $games[$id]), array($id => array('n' => $n)), true, kmpr_ranks_since($period))[0] ?? null;
                }
                $res = rest_ensure_response(array('ok' => true, 'player' => substr(hash('sha256', $pid), 0, 10), 'row' => $row));
            }
            $res->header('Cache-Control', 'no-store');
            return $res;
        },
    ));
});
