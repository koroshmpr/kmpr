<?php
/**
 * «پروفایل من» — /games/me/ and its tabs /games/me/{ranks|medals|friends|settings}/: the player's own area in the game
 * center. The leaderboards are another page: inc/games-ranks.php.
 *  - Page: template-parts/games/me.php · javascript/games/profile.js · tailwind/custom/games/profile.css.
 *  - Data: POST kmpr/v1/games/me {player_id}. The id is the only key to a guest's profile, so it never stands in an address
 *    and nobody's id is ever answered; others are nickname + picture + the public hash the leaderboards use.
 *  - The page is personal: no-store here, and public/js/arcade-sw.js never keeps it.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

function kmpr_is_me_page()
{
    return (bool) get_query_var('kmpr_me');
}

/** @param string $tab '' or a key of kmpr_me_tabs() */
function kmpr_me_url($tab = '')
{
    return home_url('/games/me/' . ($tab !== '' ? $tab . '/' : ''));
}

/** Tabs this visitor has: key (= address) => array(name, icon, page title). */
function kmpr_me_tabs()
{
    $tabs = array(
        ''         => array('خلاصه', 'home', 'پروفایل من'),
        'ranks'    => array('رتبه‌ها', 'cup', 'رتبه‌های من'),
        'medals'   => array('نشان‌ها', 'medal', 'نشان‌های من'),
        'friends'  => array('دوستان', 'users', 'دوستان من'),
        'settings' => array('تنظیمات', 'gear', 'تنظیمات من'),
    );
    if (!is_user_logged_in() || !function_exists('kmpr_friends_on') || !kmpr_friends_on()) {
        unset($tabs['friends']);
    }
    return $tabs;
}

/** The open tab; '' for the overview. */
function kmpr_me_tab()
{
    $t = (string) get_query_var('kmpr_me_tab');
    return isset(kmpr_me_tabs()[$t]) ? $t : '';
}

/* ---------- route (both pages; before the rules of the games, so no game can take these two words) ---------- */
const KMPR_ME_REWRITE = '3';
add_action('init', function () {
    add_rewrite_rule('^games/me(?:/([^/]+))?/?$', 'index.php?kmpr_me=1&kmpr_me_tab=$matches[1]', 'top');
    add_rewrite_rule('^games/ranks(?:/([^/]+))?/?$', 'index.php?kmpr_ranks=1&kmpr_ranks_game=$matches[1]', 'top');
    if (get_option('kmpr_me_rewrite') !== KMPR_ME_REWRITE) { // once after a deploy
        flush_rewrite_rules(false);
        update_option('kmpr_me_rewrite', KMPR_ME_REWRITE, true);
    }
}, 20);
add_filter('query_vars', function ($vars) {
    return array_merge($vars, array('kmpr_me', 'kmpr_me_tab', 'kmpr_ranks', 'kmpr_ranks_game'));
});
add_filter('wp_unique_post_slug_is_bad_flat_slug', fn($bad, $slug, $type) => $bad || ($type === 'game' && in_array($slug, array('me', 'ranks'), true)), 10, 3);
add_action('pre_get_posts', function ($q) {
    if ($q->is_main_query() && ($q->get('kmpr_me') || $q->get('kmpr_ranks'))) { // the pages have no posts of their own
        $q->set('posts_per_page', 1);
        $q->set('no_found_rows', true);
    }
});
add_action('template_redirect', function () {
    if (!kmpr_is_me_page()) {
        return;
    }
    defined('DONOTCACHEPAGE') || define('DONOTCACHEPAGE', true);
    nocache_headers();
    header('Cache-Control: private, no-store, max-age=0');
    header('X-LiteSpeed-Cache-Control: no-cache');
    $want = (string) get_query_var('kmpr_me_tab');
    if ($want === kmpr_me_tab()) {
        return;
    }
    // «دوستان» for somebody who has not signed in yet: the account page asks for that and keeps the invitation.
    $add = isset($_GET['add']) && is_string($_GET['add']) ? preg_replace('/[^A-Za-z0-9_-]/', '', wp_unslash($_GET['add'])) : ''; // phpcs:ignore WordPress.Security.NonceVerification
    $to  = $want === 'friends' && !is_user_logged_in() && function_exists('kmpr_friends_on') && kmpr_friends_on()
        ? ($add !== '' ? add_query_arg('add', $add, home_url('/account/')) : home_url('/account/'))
        : kmpr_me_url();
    wp_safe_redirect($to, 302);
    exit;
}, 5);
add_filter('template_include', function ($template) {
    return kmpr_is_me_page() ? get_template_directory() . '/template-parts/games/me.php' : $template;
});
add_filter('pre_get_document_title', function ($title) {
    return kmpr_is_me_page() ? kmpr_me_tabs()[kmpr_me_tab()][2] . ' — ' . get_bloginfo('name') : $title;
}, 20);
add_filter('wp_robots', function ($robots) {
    if (kmpr_is_me_page()) {
        $robots['noindex'] = true; // everybody sees something else here
        $robots['follow']  = true;
        unset($robots['index']);
    }
    return $robots;
});
add_filter('body_class', function ($classes) {
    return kmpr_is_me_page() ? array_merge(array_diff($classes, array('home', 'blog')), array('is-me')) : $classes;
});
// Without a post the SEO plugin would describe the blog.
foreach (array('wpseo_canonical', 'wpseo_opengraph_url') as $kmpr_me_f) {
    add_filter($kmpr_me_f, fn($v) => kmpr_is_me_page() ? kmpr_me_url(kmpr_me_tab()) : $v, 20);
}
add_filter('wpseo_opengraph_title', fn($v) => kmpr_is_me_page() ? 'پروفایل من در Karcade' : $v, 20);
foreach (array('wpseo_metadesc', 'wpseo_opengraph_desc') as $kmpr_me_f) {
    add_filter($kmpr_me_f, fn($v) => kmpr_is_me_page() ? 'رتبه، رکورد، نشان‌ها و تنظیمات تو در گیم‌سنتر.' : $v, 20);
}
unset($kmpr_me_f);
add_filter('wpseo_json_ld_output', fn($v) => kmpr_is_me_page() ? false : $v, 20);

/* ---------- games ---------- */

/** What the scripts of the hub and of the profile know about a game. */
function kmpr_games_catalog_item($id, $online)
{
    $d = kmpr_game_data($id, 'medium_large');
    return array('id' => $id, 'engine' => $d['engine'], 'title' => $d['title'], 'url' => $d['url'], 'slug' => (string) get_post_field('post_name', $id), 'cover' => $d['poster'] ?: ($d['cover']['url'] ?? ''), 'shot' => $d['shot'], 'accent' => $d['accent_hex'], 'genre' => $d['genre'], 'online' => $online, 'icon' => kmpr_game_icon_svg($d['engine']));
}

/** Games a visitor can see: id => engine. Switched-off ones are left out by inc/games-off.php. */
function kmpr_me_games()
{
    $out = array();
    $all = kmpr_game_engines();
    foreach (get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => -1, 'orderby' => array('menu_order' => 'ASC', 'date' => 'DESC'), 'no_found_rows' => true)) as $p) {
        $e = (string) kmpr_game_meta($p->ID, 'game_engine');
        if (isset($all[$e])) {
            $out[(int) $p->ID] = $e;
        }
    }
    return $out;
}

/* ---------- ranks ---------- */

/** One player for other people's eyes. $r: player_id, nickname (of the score), pn + avatar (of the profile, newer). */
function kmpr_me_person($r)
{
    $nick = (string) ($r['pn'] ?? '') !== '' ? $r['pn'] : (string) ($r['nickname'] ?? '');
    return array(
        'nick'   => $nick !== '' ? $nick : 'بازیکن ناشناس',
        'avatar' => kmpr_game_avatar_clean($r['avatar'] ?? ''),
        'player' => substr(hash('sha256', $r['player_id']), 0, 10),
    );
}

/** Runs SELECTs on the scores table as one query and adds the profile of every row's player. */
function kmpr_me_union($parts)
{
    global $wpdb;
    if (!$parts) {
        return array();
    }
    $p = kmpr_games_players_table();
    return (array) $wpdb->get_results('SELECT x.*, p.nickname pn, p.avatar FROM ((' . implode(') UNION ALL (', $parts) . ")) x LEFT JOIN {$p} p ON p.player_id = x.player_id", ARRAY_A); // phpcs:ignore WordPress.DB.PreparedSQL -- every part is prepared by its caller
}

/** The order of every board (kmpr_game_leaderboard): higher score, then who had it first. */
function kmpr_me_order($a, $b)
{
    return array((int) $b['score'], $a['created_at'], (int) $a['id']) <=> array((int) $a['score'], $b['created_at'], (int) $b['id']);
}

/** Every game: number of ranked players and its first three. The same for everybody: 60 s, dropped by a new score. */
function kmpr_me_boards($ids)
{
    $key = 'kmpr_me_boards';
    $was = get_transient($key);
    if (is_array($was) && $was['ids'] === $ids) {
        return $was['games'];
    }
    global $wpdb;
    $t   = kmpr_games_table();
    $in  = implode(',', array_map('intval', $ids));
    $out = array();
    foreach ((array) $wpdb->get_results("SELECT game_id, COUNT(*) n FROM {$t} WHERE score > 0 AND game_id IN ({$in}) GROUP BY game_id", ARRAY_A) as $r) { // phpcs:ignore -- integers
        $out[(int) $r['game_id']] = array('n' => (int) $r['n'], 'top' => array());
    }
    $rows = kmpr_me_union(array_map(fn($id) => $wpdb->prepare("SELECT id, game_id, player_id, nickname, score, created_at FROM {$t} WHERE game_id = %d AND score > 0 ORDER BY score DESC, created_at ASC, id ASC LIMIT 3", $id), array_keys($out))); // phpcs:ignore
    usort($rows, 'kmpr_me_order');
    foreach ($rows as $r) {
        $out[(int) $r['game_id']]['top'][] = kmpr_me_person($r) + array('score' => (int) $r['score']);
    }
    set_transient($key, array('ids' => $ids, 'games' => $out), 60);
    return $out;
}

/**
 * @param bool   $around two neighbours on each side (the board of one game); otherwise only the one above
 * @param string $since  only records made after this moment (UTC), '' = all
 *
 * Every game this player has a row in. Rank = place on the board of the game, so of two equal scores the older one is higher.
 * `gap` = points missing to pass the one above; 0 = the score cannot go higher than theirs.
 */
function kmpr_me_rows($pid, $games, $boards, $around = false, $since = '')
{
    global $wpdb;
    $t    = kmpr_games_table();
    $in   = implode(',', array_map('intval', array_keys($games)));
    $new  = $since !== '' ? $wpdb->prepare(' AND created_at >= %s', $since) : '';
    $newm = str_replace('created_at', 'm.created_at', $new);
    $newo = str_replace('created_at', 'o.created_at', $new);
    $mine = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare("SELECT id, game_id, score, plays, created_at FROM {$t} WHERE game_id IN ({$in}) AND player_id = %s", $pid), ARRAY_A) as $r) { // phpcs:ignore
        $mine[(int) $r['game_id']] = $r;
    }
    $ahead = array();
    foreach ((array) $wpdb->get_results($wpdb->prepare(
        "SELECT m.game_id, COUNT(o.id) n FROM {$t} m LEFT JOIN {$t} o ON o.game_id = m.game_id AND o.score >= m.score
            AND (o.score > m.score OR o.created_at < m.created_at OR (o.created_at = m.created_at AND o.id < m.id)){$newo}
        WHERE m.game_id IN ({$in}) AND m.player_id = %s AND m.score > 0{$newm} GROUP BY m.game_id", // phpcs:ignore
        $pid
    ), ARRAY_A) as $r) {
        $ahead[(int) $r['game_id']] = (int) $r['n'];
    }
    // Two neighbours on each side, all games in one query (each part reads the index game_score).
    $parts = array();
    foreach ($ahead as $id => $n) {
        $m   = $mine[$id];
        $s   = (int) $m['score'];
        $sel = "SELECT %d side, id, game_id, player_id, nickname, score, created_at FROM {$t} WHERE game_id = %d{$new}";
        if ($n > 0) {
            $parts[] = $wpdb->prepare("{$sel} AND score >= %d AND (score > %d OR created_at < %s OR (created_at = %s AND id < %d)) ORDER BY score ASC, created_at DESC, id DESC LIMIT " . ($around ? 2 : 1), 1, $id, $s, $s, $m['created_at'], $m['created_at'], $m['id']); // phpcs:ignore
        }
        if (!$around) {
            continue;
        }
        $parts[] = $wpdb->prepare("{$sel} AND score > 0 AND score <= %d AND (score < %d OR created_at > %s OR (created_at = %s AND id > %d)) ORDER BY score DESC, created_at ASC, id ASC LIMIT 2", 0, $id, $s, $s, $m['created_at'], $m['created_at'], $m['id']); // phpcs:ignore
    }
    $near = array();
    $rows = kmpr_me_union($parts);
    usort($rows, 'kmpr_me_order');
    foreach ($rows as $r) {
        $near[(int) $r['game_id']][(int) $r['side']][] = kmpr_me_person($r) + array('score' => (int) $r['score']);
    }
    $conf = kmpr_game_engines();
    $out  = array();
    foreach ($mine as $id => $m) {
        $row = array('game' => $id, 'engine' => $games[$id], 'best' => (int) $m['score'], 'plays' => (int) $m['plays'], 'rank' => null, 'of' => (int) ($boards[$id]['n'] ?? 0), 'above' => null);
        if (isset($ahead[$id])) {
            $rank  = $ahead[$id] + 1;
            $up    = $near[$id][1] ?? array();
            $down  = $near[$id][0] ?? array();
            $row['rank'] = $rank;
            $row['of']   = max($row['of'], $rank + count($down));
            if ($around) {
                foreach ($up as $i => $p) {
                    $row['around'][] = array('rank' => $rank - count($up) + $i) + $p;
                }
                $row['around'][] = array('rank' => $rank, 'me' => true, 'score' => $row['best']);
                foreach ($down as $i => $p) {
                    $row['around'][] = array('rank' => $rank + 1 + $i) + $p;
                }
            }
            if ($up) {
                $p            = end($up);
                $row['above'] = $p + array('gap' => max(0, min($p['score'] + 1, (int) $conf[$games[$id]]['max']) - $row['best']));
            }
        }
        $out[] = $row;
    }
    // Best place first; the same place is worth more among more players.
    usort($out, fn($a, $b) => array($a['rank'] ?? PHP_INT_MAX, -$a['of'], -$a['plays']) <=> array($b['rank'] ?? PHP_INT_MAX, -$b['of'], -$b['plays']));
    return $out;
}

/** Place by XP, in the order of «برترین بازیکن‌ها» (kmpr_game_top_players). */
function kmpr_me_xp($me)
{
    global $wpdb;
    $t   = kmpr_games_players_table();
    $xp  = (int) ($me['xp'] ?? 0);
    $out = array('xp' => $xp, 'rank' => null, 'of' => (int) $wpdb->get_var("SELECT COUNT(*) FROM {$t} WHERE xp > 0"), 'above' => null); // phpcs:ignore
    if ($xp > 0) {
        $ahead = $wpdb->prepare('xp >= %d AND (xp > %d OR last_seen_at < %s OR (last_seen_at = %s AND player_id < %s))', $xp, $xp, $me['last_seen_at'], $me['last_seen_at'], $me['player_id']);
        $out['rank'] = 1 + (int) $wpdb->get_var("SELECT COUNT(*) FROM {$t} WHERE {$ahead}"); // phpcs:ignore -- prepared above
        if ($out['rank'] > 1 && ($r = $wpdb->get_row("SELECT player_id, nickname, avatar, xp FROM {$t} WHERE {$ahead} ORDER BY xp ASC, last_seen_at DESC, player_id DESC LIMIT 1", ARRAY_A))) { // phpcs:ignore
            $out['above'] = kmpr_me_person($r) + array('xp' => (int) $r['xp'], 'gap' => (int) $r['xp'] - $xp + 1);
        }
    }
    return $out;
}

add_action('rest_api_init', function () {
    register_rest_route('kmpr/v1', '/games/me', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => function (WP_REST_Request $req) {
            $pid = $req->get_param('player_id'); // a signed-in member's own id, whatever was sent (inc/accounts.php)
            $pid = is_string($pid) ? strtolower($pid) : '';
            if (!kmpr_game_valid_player($pid)) {
                $res = kmpr_game_error('شناسه بازیکن معتبر نیست.', 400, 'bad_player');
            } elseif (!kmpr_room_rate('me', 200, 10 * MINUTE_IN_SECONDS)) { // many phones share one address
                $res = kmpr_game_error('کمی آهسته‌تر!', 429, 'rate');
            } else {
                $me  = kmpr_game_profile_row($pid);
                $out = array('ok' => true, 'storage' => kmpr_games_storage_mode(), 'player' => substr(hash('sha256', $pid), 0, 10), 'profile' => kmpr_game_profile_public($me), 'rows' => array(), 'xp' => null);
                if (kmpr_games_server_scores()) {
                    $games       = kmpr_me_games();
                    $boards      = $games ? kmpr_me_boards(array_keys($games)) : array();
                    $out['rows'] = $games ? kmpr_me_rows($pid, $games, $boards) : array();
                    $out['xp']   = kmpr_me_xp($me);
                }
                $res = rest_ensure_response($out);
            }
            $res->header('Cache-Control', 'no-store');
            return $res;
        },
    ));
});
