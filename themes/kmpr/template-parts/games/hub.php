<?php
/**
 * Karcade — game center hub (/games/) and genre archives (/games/genre/{slug}/).
 * Hero with five picks that change on every visit, «امروز» (daily challenge · continue · random game), then the poster
 * wall: every game on one screen or two, filtered in place by the chips above it. One support card at the end.
 * Lobby and ranks stay as hash tabs (#lobby, #ranks — header nav + phone dock switch them).
 * SVG icons only (sprite below) — no emoji, no icon fonts. Every game stays a plain crawlable link; ItemList JSON-LD at the end.
 *
 * @var array $args ['term' => WP_Term|null]
 */
global $wp_query;
$term    = $args['term'] ?? null;
$stats   = kmpr_games_stats();
$ids     = wp_list_pluck($wp_query->posts, 'ID');
$daily   = $term ? null : kmpr_games_daily();
$genres  = get_terms(array('taxonomy' => 'game_category', 'hide_empty' => true));
$genres  = is_wp_error($genres) ? array() : $genres;
$engines = kmpr_game_engines();
$is_on   = fn($id) => !empty($engines[(string) kmpr_game_meta($id, 'game_engine')]['online']);
$plays   = fn($id) => (int) ($stats['games'][$id]['plays'] ?? 0);

$by_date = $ids;
usort($by_date, fn($a, $b) => strcmp(get_post_field('post_date', $b), get_post_field('post_date', $a)));
$by_plays = $ids;
usort($by_plays, fn($a, $b) => $plays($b) <=> $plays($a));

// Another order on every visit (2026-12-24): five hero picks the visitor has not seen lately, and a shuffled list.
// $ids itself keeps the owner's order (JSON-LD, daily game, genre pictures).
$picks = $term ? array() : kmpr_games_hero_picks($ids);
$mixed = kmpr_games_mixed($ids, $picks);

$new_cut    = strtotime('-45 days');
$online_ids = array_values(array_filter($ids, $is_on));
$hot_ids    = array_values(array_filter(array_slice($by_plays, 0, 10), fn($id) => $plays($id) > 0));
$new_ids    = array_values(array_filter(array_slice($by_date, 0, 10), fn($id) => strtotime(get_post_field('post_date', $id)) >= $new_cut));

$catalog = array();
$cats    = array(); // id => 'slug slug [online] [new] [hot]' (filter of the poster wall)
foreach ($ids as $id) {
    $t          = wp_get_post_terms($id, 'game_category', array('fields' => 'slugs'));
    $cats[$id]  = implode(' ', is_wp_error($t) ? array() : $t);
    $cats[$id] .= ($is_on($id) ? ' online' : '') . (in_array($id, array_slice($by_date, 0, 10), true) ? ' new' : '') . (in_array($id, $hot_ids, true) ? ' hot' : '');
    $d          = kmpr_game_data($id, 'medium_large');
    $catalog[]  = array('id' => $id, 'engine' => $d['engine'], 'title' => $d['title'], 'url' => $d['url'], 'cover' => $d['poster'] ?: ($d['cover']['url'] ?? ''), 'shot' => $d['shot'], 'accent' => $d['accent_hex'], 'genre' => $d['genre'], 'online' => $is_on($id), 'icon' => kmpr_game_icon_svg($d['engine']));
}
$title = $term ? $term->name : kmpr_game_opt('ga_title');
$text  = $term ? ($term->description ?: 'بازی‌های ژانر ' . $term->name . '؛ همه را خودم از صفر با جاوااسکریپت ساخته‌ام.') : kmpr_game_opt('ga_text');
$ic    = fn($name, $s = 18) => '<svg width="' . (int) $s . '" height="' . (int) $s . '" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-' . esc_attr($name) . '"/></svg>';
$pic   = fn($id, $size = 'card') => kmpr_game_shot_url($id, $size) ?: (get_the_post_thumbnail_url($id, $size === 'wide' ? 'full' : 'medium_large') ?: '');
?>
<div class="kc" data-arcade-hub>
    <div class="kc-lamp" aria-hidden="true"></div>
    <script type="application/json" data-arcade-games><?= wp_json_encode($catalog, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG); ?></script>
    <svg width="0" height="0" class="kc-sprite" aria-hidden="true" focusable="false">
        <symbol id="kc-i-play" viewBox="0 0 24 24"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z" fill="currentColor"/></symbol>
        <symbol id="kc-i-help" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/></g></symbol>
        <symbol id="kc-i-chev" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
        <symbol id="kc-i-next" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
        <symbol id="kc-i-spark" viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8ZM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8Z" fill="currentColor"/></symbol>
        <symbol id="kc-i-flame" viewBox="0 0 24 24"><path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.2-6-4-8 0 2.5-1.5 4-3 4 .5-3-1-6-4-8 .3 3.5-3 6-3 11 0 4.2 3 8 7 8Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></symbol>
        <symbol id="kc-i-users" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20a6 6 0 0 1 12 0M14 20a4.5 4.5 0 0 1 7.5-3.3"/></g></symbol>
        <symbol id="kc-i-grid" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2"><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/></g></symbol>
        <symbol id="kc-i-dice" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><g fill="currentColor"><circle cx="9" cy="9" r="1.4"/><circle cx="15" cy="15" r="1.4"/><circle cx="15" cy="9" r="1.4"/><circle cx="9" cy="15" r="1.4"/><circle cx="12" cy="12" r="1.4"/></g></symbol>
        <symbol id="kc-i-target" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/></g><circle cx="12" cy="12" r="1.5" fill="currentColor"/></symbol>
        <symbol id="kc-i-cup" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></g></symbol>
        <symbol id="kc-i-check" viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></symbol>
        <symbol id="kc-i-user" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></g></symbol>
        <symbol id="kc-i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>
        <?php /* «بیبو»: the arcade's own pixel character (10×10), mouth shut / open from the side, then calm / angry / dizzy from the front */ ?>
        <symbol id="kc-gapo-a" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 0h2v1h-2zM1 1h2v1h-2zM1 9h2v1h-2zM6 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v1h-10zM0 3h5v1h-5zM8 3h2v1h-2zM0 4h5v1h-5zM8 4h2v1h-2zM0 5h5v1h-5zM8 5h2v1h-2zM0 6h2v1h-2zM0 7h2v1h-2z"/><path fill="#fff" d="M5 3h3v1h-3zM5 4h1v1h-1zM5 5h1v1h-1zM2 6h1v1h-1zM4 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM9 7h1v1h-1z"/><path fill="#05070f" d="M6 4h2v1h-2zM6 5h2v1h-2z"/><path fill="#b3202f" d="M3 6h1v1h-1zM5 6h1v1h-1zM7 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM8 7h1v1h-1zM0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-b" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 0h2v1h-2zM3 9h2v1h-2zM8 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 1h10v1h-10zM0 2h5v1h-5zM8 2h2v1h-2zM0 3h5v1h-5zM8 3h2v1h-2zM0 4h10v1h-10zM0 5h2v1h-2zM0 6h2v1h-2zM0 7h2v1h-2z"/><path fill="#fff" d="M5 2h3v1h-3zM5 3h1v1h-1zM3 5h1v1h-1zM5 5h1v1h-1zM7 5h1v1h-1zM9 5h1v1h-1zM2 7h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM8 7h1v1h-1z"/><path fill="#05070f" d="M6 3h2v1h-2z"/><path fill="#3b0a12" d="M2 5h1v1h-1zM4 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM2 6h7v1h-7zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM9 7h1v1h-1z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-c" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M4 0h2v1h-2zM4 1h2v1h-2zM1 9h2v1h-2zM7 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v1h-10zM0 3h1v1h-1zM4 3h2v1h-2zM9 3h1v1h-1zM0 4h1v1h-1zM4 4h2v1h-2zM9 4h1v1h-1zM0 5h1v1h-1zM4 5h2v1h-2zM9 5h1v1h-1zM0 6h10v1h-10zM0 7h3v1h-3zM7 7h3v1h-3z"/><path fill="#fff" d="M1 3h3v1h-3zM6 3h3v1h-3zM1 4h1v1h-1zM3 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM1 5h3v1h-3zM6 5h3v1h-3zM3 7h1v1h-1zM6 7h1v1h-1z"/><path fill="#05070f" d="M2 4h1v1h-1zM7 4h1v1h-1z"/><path fill="#b3202f" d="M4 7h2v1h-2zM0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-d" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M4 0h2v1h-2zM4 1h2v1h-2zM1 9h2v1h-2zM7 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h1v1h-1zM2 2h6v1h-6zM9 2h1v1h-1zM0 3h1v1h-1zM3 3h4v1h-4zM9 3h1v1h-1zM0 4h1v1h-1zM4 4h2v1h-2zM9 4h1v1h-1zM0 5h1v1h-1zM4 5h2v1h-2zM9 5h1v1h-1zM0 6h10v1h-10zM0 7h2v1h-2zM8 7h2v1h-2z"/><path fill="#05070f" d="M1 2h1v1h-1zM8 2h1v1h-1zM2 3h1v1h-1zM7 3h1v1h-1zM3 4h1v1h-1zM6 4h1v1h-1zM2 5h1v1h-1zM7 5h1v1h-1z"/><path fill="#fff" d="M1 3h1v1h-1zM8 3h1v1h-1zM1 4h2v1h-2zM7 4h2v1h-2zM1 5h1v1h-1zM3 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1z"/><path fill="#b3202f" d="M2 7h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-e" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M5 0h2v1h-2zM4 1h2v1h-2zM1 9h2v1h-2zM7 9h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v1h-10zM0 3h1v1h-1zM2 3h1v1h-1zM4 3h2v1h-2zM7 3h1v1h-1zM9 3h1v1h-1zM0 4h2v1h-2zM3 4h4v1h-4zM8 4h2v1h-2zM0 5h1v1h-1zM2 5h1v1h-1zM4 5h2v1h-2zM7 5h1v1h-1zM9 5h1v1h-1zM0 6h10v1h-10zM0 7h3v1h-3zM7 7h3v1h-3z"/><path fill="#05070f" d="M1 3h1v1h-1zM3 3h1v1h-1zM6 3h1v1h-1zM8 3h1v1h-1zM2 4h1v1h-1zM7 4h1v1h-1zM1 5h1v1h-1zM3 5h1v1h-1zM6 5h1v1h-1zM8 5h1v1h-1zM3 7h4v1h-4z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/></g></symbol>
        <?php /* the same without feet: they move on their own when he dances (lib/gapo-dance.js) */ ?>
        <symbol id="kc-gapo-f" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 0h2v1h-2zM1 1h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v1h-10zM0 3h5v1h-5zM8 3h2v1h-2zM0 4h5v1h-5zM8 4h2v1h-2zM0 5h5v1h-5zM8 5h2v1h-2zM0 6h2v1h-2zM0 7h2v1h-2z"/><path fill="#fff" d="M5 3h3v1h-3zM5 4h1v1h-1zM5 5h1v1h-1zM2 6h1v1h-1zM4 6h1v1h-1zM6 6h1v1h-1zM8 6h1v1h-1zM3 7h1v1h-1zM5 7h1v1h-1zM7 7h1v1h-1zM9 7h1v1h-1z"/><path fill="#05070f" d="M6 4h2v1h-2zM6 5h2v1h-2z"/><path fill="#b3202f" d="M3 6h1v1h-1zM5 6h1v1h-1zM7 6h1v1h-1zM9 6h1v1h-1zM2 7h1v1h-1zM4 7h1v1h-1zM6 7h1v1h-1zM8 7h1v1h-1zM0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-g" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M4 0h2v1h-2zM4 1h2v1h-2z"/><path fill="#ff4d5a" d="M0 2h10v1h-10zM0 3h1v1h-1zM4 3h2v1h-2zM9 3h1v1h-1zM0 4h1v1h-1zM4 4h2v1h-2zM9 4h1v1h-1zM0 5h1v1h-1zM4 5h2v1h-2zM9 5h1v1h-1zM0 6h10v1h-10zM0 7h3v1h-3zM7 7h3v1h-3z"/><path fill="#fff" d="M1 3h3v1h-3zM6 3h3v1h-3zM1 4h1v1h-1zM3 4h1v1h-1zM6 4h1v1h-1zM8 4h1v1h-1zM1 5h3v1h-3zM6 5h3v1h-3zM3 7h1v1h-1zM6 7h1v1h-1z"/><path fill="#05070f" d="M2 4h1v1h-1zM7 4h1v1h-1z"/><path fill="#b3202f" d="M4 7h2v1h-2zM0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-h" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 0h2v2h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#fff" d="M5 3h3v1h-3zM5 4h1v2h-1z"/><path fill="#05070f" d="M6 4h2v2h-2z"/><path fill="#b3202f" d="M6 7h4v1h-4zM0 8h10v1h-10z"/></g></symbol>
        <symbol id="kc-gapo-i" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M4 0h2v2h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M4 7h2v1h-2zM0 8h10v1h-10z"/><path fill="#fff" d="M3 7h1v1h-1zM6 7h1v1h-1z"/><path fill="#05070f" d="M1.5 3h2v.5h-2zM1 3.5h1v.5h-1zM3 3.5h1v.5h-1zM1 4h.5v1h-.5zM3.5 4h.5v1h-.5zM6.5 3h2v.5h-2zM6 3.5h1v.5h-1zM8 3.5h1v.5h-1zM6 4h.5v1h-.5zM8.5 4h.5v1h-.5z"/></g></symbol>
        <symbol id="kc-gapo-j" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 0h2v2h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M6 7h4v1h-4zM0 8h10v1h-10z"/><path fill="#05070f" d="M5.5 3h2v.5h-2zM5 3.5h1v.5h-1zM7 3.5h1v.5h-1zM5 4h.5v1h-.5zM7.5 4h.5v1h-.5z"/></g></symbol>
        <symbol id="kc-gapo-k" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M1 0h2v2h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M6 7h4v1h-4zM0 8h10v1h-10z"/><path fill="#05070f" d="M4 2.5h1.5v1h-1.5zM5.5 3h1.5v1h-1.5zM7 3.5h1.5v1h-1.5zM5 5h3v.6h-3z"/></g></symbol>
        <symbol id="kc-gapo-l" viewBox="0 0 10 10"><g shape-rendering="crispEdges"><path fill="#38e0c8" d="M4 -1h2v3h-2z"/><path fill="#ff4d5a" d="M0 2h10v6h-10z"/><path fill="#b3202f" d="M0 8h10v1h-10z"/><path fill="#fff" d="M1.0 2.5h3v.5h-3zM0.5 3h4v3h-4zM1.0 6h3v.5h-3zM6.0 2.5h3v.5h-3zM5.5 3h4v3h-4zM6.0 6h3v.5h-3z"/><path fill="#05070f" d="M2 4h1v1h-1zM7 4h1v1h-1zM4.5 7h1v1.5h-1z"/></g></symbol>
    </svg>

    <div class="kc-wrap">
        <nav aria-label="مسیر صفحه" class="kc-crumbs">
            <ol>
                <li><a href="<?= esc_url(home_url('/')); ?>">خانه</a></li>
                <li aria-hidden="true">/</li>
                <?php if ($term) : ?>
                    <li><a href="<?= esc_url(get_post_type_archive_link('game')); ?>">Karcade</a></li>
                    <li aria-hidden="true">/</li>
                    <li aria-current="page"><?= esc_html($term->name); ?></li>
                <?php else : ?>
                    <li aria-current="page">Karcade</li>
                <?php endif; ?>
            </ol>
        </nav>

        <header class="kc-head<?= $term ? '' : ' sr-only'; ?>">
            <h1><?= esc_html($title); ?></h1>
            <p><?= esc_html($text); ?></p>
            <?php if ($term) : ?><span class="kc-head__n"><?= esc_html(kmpr_fa_num(count($ids))); ?> بازی</span><?php endif; ?>
        </header>

        <?php if (!$term) : ?>
            <?php /* Tab state for hub.js (lobby / ranks panes). Hidden: the header nav and the phone dock are the visible tabs. */ ?>
            <nav class="kc-tabs" role="tablist" aria-label="بخش‌های Karcade" data-gc-tabs hidden>
                <a href="#games" role="tab" data-tab="games" aria-selected="true">بازی‌ها</a>
                <a href="#lobby" role="tab" data-tab="lobby" aria-selected="false">لابی</a>
                <a href="#ranks" role="tab" data-tab="ranks" aria-selected="false">رتبه‌ها</a>
            </nav>
        <?php endif; ?>

        <!-- Pane: games -->
        <section class="gc-pane" id="games" role="tabpanel" data-pane="games" aria-label="بازی‌ها">
            <?php if (!$term && $picks) : ?>
                <div class="kc-hero" data-gc-spot aria-roledescription="carousel" aria-label="بازی‌های ویژه">
                    <div class="kc-feat">
                        <?php foreach ($picks as $i => $sid) :
                            $sg   = kmpr_game_data($sid, 'full');
                            $img  = $pic($sid, 'wide');
                            $look = kmpr_game_poster_look($sid);
                            $pl   = $plays($sid);
                            $cnt  = kmpr_lines(kmpr_game_meta($sid, 'game_how_to_play')); ?>
                            <article class="kc-feat__slide<?= $i === 0 ? ' is-active' : ''; ?>" data-gc-slide data-id="<?= (int) $sid; ?>" style="--a:<?= esc_attr($look[0]); ?>;--b:<?= esc_attr($look[1]); ?>;--fx:<?= (float) $look[3]; ?>%;--fy:<?= (float) $look[4]; ?>%;--z:<?= (float) $look[5]; ?>" aria-roledescription="slide" aria-label="<?= esc_attr(kmpr_fa_num($i + 1) . ' از ' . kmpr_fa_num(count($picks))); ?>"<?= $i ? ' aria-hidden="true"' : ''; ?>>
                                <span class="kc-feat__bg" aria-hidden="true"></span>
                                <span class="kc-feat__pat is-<?= esc_attr($look[2]); ?>" aria-hidden="true"></span>
                                <span class="kc-feat__dev" aria-hidden="true">
                                    <span class="kc-feat__scr"><?php if ($img) : ?><img src="<?= esc_url($img); ?>" width="800" height="500" alt="" <?= $i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'; ?> decoding="async"><?php endif; ?></span>
                                    <span class="kc-feat__ic"><?= kmpr_game_icon_svg($sg['engine']); // phpcs:ignore ?></span>
                                </span>
                                <div class="kc-feat__in">
                                    <p class="kc-meta">
                                        <span><?= $sg['featured'] ? 'بازی ویژه' : 'پیشنهاد این بار'; ?></span>
                                        <?php if ($sg['genre']) : ?><span><?= esc_html($sg['genre']); ?></span><?php endif; ?>
                                        <span>سطح <?= esc_html($sg['diff_label']); ?></span>
                                    </p>
                                    <h2 class="kc-feat__t"><?= esc_html($sg['title']); ?></h2>
                                    <p class="kc-feat__p"><?= esc_html($sg['tagline'] ?: wp_strip_all_tags($sg['excerpt'])); ?></p>
                                    <div class="kc-ctas">
                                        <a href="<?= esc_url($sg['url']); ?>" class="kc-btn kc-btn--p gc-play"<?= $i ? ' tabindex="-1"' : ''; ?>><?= $ic('play'); // phpcs:ignore ?>بازی کن</a>
                                        <?php if ($sg['how']) : ?><a href="<?= esc_url($sg['url'] . '#how-title'); ?>" class="kc-btn kc-btn--g"<?= $i ? ' tabindex="-1"' : ''; ?>><?= $ic('help'); // phpcs:ignore ?>راهنما</a><?php endif; ?>
                                    </div>
                                    <dl class="kc-stats">
                                        <?php if ($pl >= 50) : ?><div><dt>دست بازی‌شده</dt><dd><?= esc_html(kmpr_game_num($pl)); ?></dd></div><?php endif; ?>
                                        <div><dt>رکورد تو</dt><dd data-game-best="<?= esc_attr($sg['engine']); ?>">—</dd></div>
                                    </dl>
                                </div>
                            </article>
                        <?php endforeach; ?>
                    </div>
                    <div class="kc-picks" role="tablist" aria-label="پیشنهادهای این بار">
                        <p class="kc-picks__h">این بار این‌ها را ببین</p>
                        <?php foreach ($picks as $i => $sid) :
                            $sg = kmpr_game_data($sid, 'thumbnail'); ?>
                            <a href="<?= esc_url($sg['url']); ?>" class="kc-pick" role="tab" data-gc-dot="<?= (int) $i; ?>" aria-selected="<?= $i === 0 ? 'true' : 'false'; ?>">
                                <?php $tp = $pic($sid, 'poster'); if ($tp) : ?><img src="<?= esc_url($tp); ?>" width="160" height="100" alt="" loading="lazy" decoding="async"><?php else : ?><span class="kc-pick__art"><?= kmpr_game_icon_svg($sg['engine']); // phpcs:ignore ?></span><?php endif; ?>
                                <span class="kc-pick__b"><b><?= esc_html($sg['title']); ?></b><small><?= esc_html($sg['genre']); ?></small><span class="kc-pick__bar" aria-hidden="true"><i></i></span></span>
                            </a>
                        <?php endforeach; ?>
                    </div>
                </div>
                <?php $says = array(kmpr_fa_num(count($ids)) . ' بازی، همه رایگان', 'رکوردت را بزن', 'بدون نصب، همین حالا', 'با رفیقت آنلاین بازی کن', 'هر روز یک چالش تازه'); ?>
                <div class="kc-parade" data-parade>
                    <button type="button" class="kc-parade__b" data-gapo tabindex="-1" aria-label="بیبو، شخصیت گیم‌سنتر"><span class="kc-px" aria-hidden="true"><svg class="is-a" viewBox="0 0 10 10"><use href="#kc-gapo-a"/></svg><svg class="is-b" viewBox="0 0 10 10"><use href="#kc-gapo-b"/></svg><svg class="is-c" viewBox="0 0 10 10"><use href="#kc-gapo-c"/></svg><svg class="is-d" viewBox="0 0 10 10"><use href="#kc-gapo-d"/></svg><svg class="is-e" viewBox="0 0 10 10"><use href="#kc-gapo-e"/></svg></span><span class="kc-parade__say" data-gapo-say aria-hidden="true" hidden></span></button>
                    <svg class="kc-parade__tok" data-gapo-tok width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true" hidden><circle r="8" fill="#f5a524" stroke="#05070f" stroke-width="2"/><path d="M-2-3.5V3.5M2.5-3.5-1.8 0 2.5 3.5" fill="none" stroke="#14110f" stroke-width="2"/></svg>
                </div>
                <div class="kc-board"><div class="kc-tick" aria-hidden="true"><?php for ($r = 0; $r < 4; $r++) : ?><ul><?php foreach ($says as $n => $say) : ?><li><?= esc_html($say); ?><svg width="20" height="20" viewBox="-10 -10 20 20"><?php if ($n % 2) : ?><path d="M-7 0H7M0-7V7" stroke="currentColor" stroke-width="5"/><?php else : ?><circle r="8" fill="currentColor"/><path d="M-2-3.5V3.5M2.5-3.5-1.8 0 2.5 3.5" fill="none" stroke="#f5a524" stroke-width="2"/><?php endif; ?></svg></li><?php endforeach; ?></ul><?php endfor; ?></div><button type="button" class="kc-mus" data-kc-music aria-pressed="false"><span class="kc-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="sr-only" data-t>پخش موزیک</span></button></div>
            <?php endif; ?>

            <div class="kc-flow" id="all-games">
                <?php if (!$term && $ids) :
                    $quick = $ids[abs(crc32('kmpr-quick-' . wp_date('Y-m-d'))) % count($ids)];
                    $first = $mixed[0]; // not one of the hero's games
                    $fd    = kmpr_game_data($first, 'thumbnail'); ?>
                    <section class="kc-sec kc-today-sec" aria-labelledby="kc-today-t">
                        <div class="kc-sh"><h2 id="kc-today-t">امروز</h2></div>
                        <div class="kc-today">
                            <a href="<?= esc_url($fd['url']); ?>" class="kc-td kc-td--go" data-gc-streak style="--accent: <?= esc_attr($fd['accent_hex']); ?>">
                                <?php $fp = $pic($first); if ($fp) : ?><img class="kc-td__bg" src="<?= esc_url($fp); ?>" width="800" height="500" alt="" loading="lazy" decoding="async" data-resume-img><?php endif; ?>
                                <span class="kc-td__in">
                                    <small data-resume-k>از اینجا شروع کن</small>
                                    <b data-streak-title><?= esc_html($fd['title']); ?></b>
                                    <span class="kc-td__p" data-streak-sub>رکوردها و نشان‌هایت روی همین دستگاه می‌مانند.</span>
                                    <span class="kc-days" data-streak-days hidden></span>
                                    <span class="kc-td__cta"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-play"/></svg><span data-resume-cta>بازی کن</span></span>
                                </span>
                            </a>
                            <?php if ($daily) :
                                $dn = kmpr_game_data($daily['id'], 'thumbnail'); $dp = $pic($daily['id']); ?>
                                <a href="<?= esc_url($dn['url']); ?>" class="kc-td kc-td--day" data-daily data-engine="<?= esc_attr($daily['engine']); ?>" data-target="<?= (int) $daily['target']; ?>" style="--accent: <?= esc_attr($dn['accent_hex']); ?>">
                                    <?php if ($dp) : ?><img class="kc-td__bg" src="<?= esc_url($dp); ?>" width="800" height="500" alt="" loading="lazy" decoding="async"><?php endif; ?>
                                    <span class="kc-td__in">
                                        <small>چالش امروز <span data-daily-left></span></small>
                                        <b><?= esc_html($dn['title']); ?></b>
                                        <span class="kc-td__p"><span class="kc-td__need">هدف: <?= esc_html(kmpr_game_num($daily['target'])); ?> امتیاز. تا الان: <span data-daily-best>—</span></span><span class="kc-tc__done" data-daily-done hidden><?= $ic('check', 14); // phpcs:ignore ?>انجام شد، فردا یکی تازه می‌آید</span></span>
                                        <span class="kc-td__bar" aria-hidden="true"><i data-daily-bar></i></span>
                                        <span class="kc-td__cta kc-td__cta--soft">قبول است</span>
                                    </span>
                                </a>
                            <?php endif; ?>
                            <a href="<?= esc_url(get_permalink($quick)); ?>" class="kc-td kc-td--luck" data-quick-play>
                                <span class="kc-reel" data-quick-reel aria-hidden="true"><?php foreach (array_slice($mixed, 1, 3) as $rid) : if ($rp = $pic($rid)) : ?><img src="<?= esc_url($rp); ?>" width="800" height="500" alt="" loading="lazy" decoding="async"><?php endif; endforeach; ?></span>
                                <span class="kc-td__in">
                                    <small>نمی‌دانی چه بازی کنی؟</small>
                                    <b class="gc-now__t">یک بازی شانسی</b>
                                    <span class="kc-td__p" data-quick-label>اول بازی‌هایی که هنوز امتحان نکرده‌ای</span>
                                    <span class="kc-td__cta kc-td__cta--soft"><?= $ic('dice', 18); // phpcs:ignore ?>بچرخان</span>
                                </span>
                            </a>
                        </div>
                    </section>
                <?php endif; ?>

                <?php if ($genres) : ?>
                    <nav aria-label="ژانرها" class="kc-chips has-mus<?= $term ? ' is-genre' : ''; ?>" data-gc-chips>
                        <ul class="gc-chips gc-noscroll">
                            <li><a href="<?= esc_url(get_post_type_archive_link('game')); ?>" class="gc-pill<?= !$term ? ' is-on' : ''; ?>"<?= !$term ? ' aria-current="page" data-gc-filter="all"' : ''; ?>>همه</a></li>
                            <?php if (!$term) : ?>
                                <li><a href="#cat-new" class="gc-pill" data-gc-filter="new" data-gc-name="تازه‌ها"><?= $ic('spark', 16); // phpcs:ignore ?>تازه‌ها</a></li>
                                <?php if (count($hot_ids) >= 5) : ?><li><a href="#cat-hot" class="gc-pill" data-gc-filter="hot" data-gc-name="محبوب‌ترین‌ها"><?= $ic('flame', 16); // phpcs:ignore ?>محبوب‌ترین‌ها</a></li><?php endif; ?>
                            <?php endif; ?>
                            <?php if (!$term && $online_ids) : ?>
                                <li><a href="#cat-online" class="gc-pill" data-gc-filter="online" data-gc-name="آنلاین با دوستان"><i class="kc-dot" aria-hidden="true"></i>آنلاین</a></li>
                            <?php endif; ?>
                            <?php foreach ($genres as $gt) : $on = $term && $term->term_id === $gt->term_id; ?>
                                <li><a href="<?= esc_url(get_term_link($gt)); ?>" class="gc-pill<?= $on ? ' is-on' : ''; ?>"<?= $on ? ' aria-current="page"' : ''; ?><?= !$term ? ' data-gc-filter="' . esc_attr($gt->slug) . '" data-gc-name="' . esc_attr($gt->name) . '"' : ''; ?>><?= esc_html($gt->name); ?></a></li>
                            <?php endforeach; ?>
                        </ul>
                        <?php if (!$term) : ?><button type="button" class="kc-mus is-mini" data-kc-music aria-pressed="false"><span class="kc-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="sr-only" data-t>پخش موزیک</span></button><?php endif; ?>
                    </nav>
                <?php endif; ?>

                <?php if ($ids) : ?>
                    <section class="kc-sec gc-all<?= $term ? ' is-term' : ''; ?>" aria-labelledby="gc-all-title" data-gc-all>
                        <div class="kc-sh">
                            <h2 id="gc-all-title"><span data-gc-all-title><?= esc_html($term ? 'همه بازی‌های ' . $term->name : 'همه بازی‌ها'); ?></span></h2>
                            <span class="kc-sh__n"><span data-gc-all-count><?= esc_html(kmpr_fa_num(count($ids))); ?></span> بازی</span>
                        </div>
                        <?php /* Poster wall: the poster already carries the title, so no caption. A larger tile every ten games (phones: every twenty). */ ?>
                        <ul class="kc-wall">
                            <?php foreach ($mixed as $n => $gid) {
                                $big = !$term && $n % 10 === 0 && count($mixed) - $n > 10;
                                get_template_part('template-parts/games/kcard', null, array(
                                    'id'    => $gid,
                                    'class' => 'kc-wall__item' . ($big ? ' is-big' . ($n % 20 === 0 ? ' is-big-m' : '') : ''),
                                    'cats'  => trim($cats[$gid]),
                                    'tag'   => in_array($gid, $new_ids, true) ? 'new' : '',
                                    'wall'  => true,
                                    'lazy'  => $n > 5,
                                ));
                            } ?>
                            <?php if (!$term) : ?>
                                <li class="kc-wall__end">
                                    <button type="button" class="kc-mach" data-kc-machine>
                                        <svg viewBox="0 0 92 104" aria-hidden="true"><path class="kc-mach__lever" d="M80 58V26" stroke="#94a3b8" stroke-width="5" stroke-linecap="round"/><circle class="kc-mach__lever" cx="80" cy="22" r="8" fill="#ef4444" stroke="#05070f" stroke-width="3"/><path d="M8 22Q8 6 24 6H54Q70 6 70 22V98H8Z" fill="#f4f6fb" stroke="#05070f" stroke-width="4"/><path d="M70 52H82V64H70" fill="#94a3b8" stroke="#05070f" stroke-width="3"/><rect x="17" y="17" width="44" height="28" rx="3" fill="#172554"/><path d="M27 31h8M31 27v8M46 26l7 5-7 5z" stroke="#f5a524" stroke-width="3" fill="#f5a524" stroke-linejoin="round" stroke-linecap="round"/><rect x="33" y="60" width="12" height="4" rx="2" fill="#05070f"/><rect x="19" y="74" width="40" height="15" rx="3" fill="#05070f"/></svg>
                                        <span><b>دستگاه بازی شانسی</b><small>بزن تا یک بازی برایت دربیاورد</small></span>
                                    </button>
                                </li>
                            <?php endif; ?>
                        </ul>
                        <?php do_action('kmpr_games_hub_slot', 'after_hero', $term); ?>
                        <p class="kc-empty" data-gc-all-empty hidden>بازی‌ای در این دسته نیست.</p>
                        <?php if (kmpr_gsug_on()) : ?><p class="kc-ask__link">بازی‌ای که می‌خواهی اینجا نیست؟ <a href="#suggest">پیشنهادش بده</a></p><?php endif; ?>
                    </section>
                <?php else : ?>
                    <p class="kc-empty">هنوز بازی‌ای در این بخش منتشر نشده است.</p>
                <?php endif; ?>

                <?php get_template_part('template-parts/games/suggest'); ?>
                <?php do_action('kmpr_games_hub_slot', 'after_rails', $term); ?>
            </div>
        </section>

        <?php if (!$term) : ?>
            <!-- Pane: lobby -->
            <section class="gc-pane" id="lobby" role="tabpanel" data-pane="lobby" aria-label="لابی" hidden>
                <div class="kc-pane-head"><h2>لابی</h2><p>اینجا با آدم واقعی بازی می‌کنی، نه با ربات.</p></div>
                <div class="lb">
                    <section class="lb-how" aria-labelledby="lb-how-t">
                        <h3 id="lb-how-t">چطور کار می‌کند؟</h3>
                        <ol>
                            <li><b>یک بازی انتخاب کن</b></li>
                            <li><b>«حریف پیدا کن» را بزن</b> اگر کسی نباشد، منتظر می‌مانی تا برسد.</li>
                            <li><b>بازی خودش شروع می‌شود</b></li>
                        </ol>
                    </section>

                    <?php if ($online_ids) : $lb0 = kmpr_game_data($online_ids[0], 'thumbnail')['url']; ?>
                    <section class="lb-start" aria-labelledby="lb-start-t" data-lb-start>
                        <h3 id="lb-start-t">چه بازی‌ای؟</h3>
                        <div class="lb-games" role="radiogroup" aria-labelledby="lb-start-t">
                            <?php foreach ($online_ids as $k => $rid) :
                                $rd = kmpr_game_data($rid, 'thumbnail');
                                $rp = $rd['poster'] ?: kmpr_game_shot_url($rid); ?>
                                <label class="lb-game">
                                    <input type="radio" name="lb-game" value="<?= esc_attr($rd['engine']); ?>" data-url="<?= esc_url($rd['url']); ?>" <?= checked($k, 0, false); ?>>
                                    <?php if ($rp) : ?><img src="<?= esc_url($rp); ?>" alt="" width="160" height="100" loading="lazy" decoding="async"><?php else : ?><span class="lb-game__ic"><?= kmpr_game_icon_svg($rd['engine']); // phpcs:ignore ?></span><?php endif; ?>
                                    <b><?= esc_html($rd['title']); ?></b>
                                    <small data-lb-wait="<?= esc_attr($rd['engine']); ?>" hidden></small>
                                </label>
                            <?php endforeach; ?>
                        </div>
                        <div class="lb-go">
                            <a class="lb-btn lb-btn--main" data-lb-find href="<?= esc_url(add_query_arg('find', '1', $lb0)); ?>" rel="nofollow">حریف پیدا کن</a>
                            <a class="lb-btn" data-lb-invite href="<?= esc_url(add_query_arg('create', '1', $lb0)); ?>" rel="nofollow">دوستم را دعوت می‌کنم</a>
                            <form class="lb-code" data-lb-code>
                                <label for="lb-code">کد دارم:</label>
                                <input id="lb-code" name="code" dir="ltr" maxlength="6" placeholder="کد دعوت" autocomplete="off" autocapitalize="characters" spellcheck="false">
                                <button type="submit" class="lb-btn">برو تو</button>
                            </form>
                        </div>
                        <p class="lb-err" data-lb-err role="alert"></p>
                    </section>
                    <?php endif; ?>

                    <section class="lb-box" aria-labelledby="lb-rooms-t">
                        <h3 id="lb-rooms-t">منتظر حریف‌اند</h3>
                        <ul class="lb-list" data-lobby aria-live="polite"><li class="lb-empty">نگاه می‌کنم کی منتظر است…</li></ul>
                    </section>
                    <section class="lb-box" aria-labelledby="lb-on-t">
                        <h3 id="lb-on-t">الان آنلاین <small data-online-label></small></h3>
                        <ul class="lb-list lb-list--scroll" data-online aria-live="polite"><li class="lb-empty">نگاه می‌کنم کی آنلاین است…</li></ul>
                        <p class="lb-note">برای بازی با یک نفر مشخص، «دوستم را دعوت می‌کنم» را بزن و لینک را خودت برایش بفرست.</p>
                    </section>
                </div>
            </section>

            <!-- Pane: ranks, profile & challenge -->
            <section class="gc-pane" id="ranks" role="tabpanel" data-pane="ranks" aria-label="رتبه‌ها و پروفایل" hidden>
                <div class="kc-pane-head"><h2>رتبه‌ها و پروفایل</h2><p>سطح و نشان‌های تو، برترین بازیکن‌ها و چالش امروز</p></div>
                <section class="gc-hud" id="profile" aria-label="پروفایل بازیکن" data-arcade-profile>
                    <div class="flex items-center gap-3 min-w-0">
                        <span class="gc-hud__avatar" data-profile="avatar"></span>
                        <div class="min-w-0">
                            <p class="text-base sm:text-lg font-black text-white truncate leading-tight" data-profile="name">بازیکن مهمان</p>
                            <p class="text-xs sm:text-sm text-slate-300 truncate">سطح <b class="text-amber-300" data-profile="level">۱</b>، <span data-profile="xp-text">۰ XP</span></p>
                        </div>
                    </div>
                    <div class="gc-hud__xp">
                        <div class="game-xp" role="progressbar" aria-label="پیشرفت تا سطح بعد" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-profile="xp-bar"><span style="width:0%"></span></div>
                    </div>
                    <dl class="gc-hud__stats">
                        <div><dt>بازی</dt><dd data-profile="plays">۰</dd></div>
                        <div><dt>رکورد</dt><dd data-profile="records">۰</dd></div>
                        <div><dt>نشان</dt><dd data-profile="ach">۰</dd></div>
                        <div><dt>برد</dt><dd data-profile="wl">۰</dd></div>
                    </dl>
                    <button type="button" class="gc-hud__btn" data-profile-edit><?= $ic('user'); // phpcs:ignore ?><span>ویرایش پروفایل</span></button>
                </section>
                <div class="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start mt-5">
                    <div class="xl:col-span-4 flex flex-col gap-5">
                        <?php if ($daily) :
                            $dg = kmpr_game_data($daily['id'], 'medium'); ?>
                            <div class="gc-panel gc-panel--daily" data-daily data-engine="<?= esc_attr($daily['engine']); ?>" data-target="<?= (int) $daily['target']; ?>">
                                <p class="inline-flex items-center gap-2 text-xs font-black text-secondary"><?= $ic('target', 16); // phpcs:ignore ?> چالش امروز، <?= esc_html(shamsi_date('j F', time())); ?></p>
                                <h3 class="mt-2 text-lg font-black text-white leading-8">در «<?= esc_html($dg['title']); ?>» به <span class="text-amber-300"><?= esc_html(kmpr_game_num($daily['target'])); ?></span> امتیاز برسید</h3>
                                <div class="mt-4 flex items-center justify-between gap-3 flex-wrap">
                                    <p class="text-sm text-slate-300">امروز: <b class="text-white text-base" data-daily-best>—</b> <span class="text-emerald-300 font-black" data-daily-done hidden>انجام شد</span></p>
                                    <a href="<?= esc_url($dg['url']); ?>" class="kc-btn kc-btn--p kc-btn--sm">قبول چالش</a>
                                </div>
                            </div>
                        <?php endif; ?>
                        <?php if (kmpr_games_server_scores()) : ?>
                            <div class="gc-panel scroll-mt-24" id="leaders">
                                <div class="flex items-center justify-between gap-3 mb-3">
                                    <h3 class="flex items-center gap-2 text-lg font-black text-white"><span class="text-secondary"><?= $ic('cup'); // phpcs:ignore ?></span> برترین بازیکن‌ها</h3>
                                    <span class="text-xs text-slate-400">بر اساس XP</span>
                                </div>
                                <ol class="flex flex-col gap-2" data-top-players>
                                    <li class="text-sm text-slate-400 py-5 text-center rounded-2xl border border-dashed border-white/10">در حال بارگذاری…</li>
                                </ol>
                            </div>
                        <?php endif; ?>
                        <?php do_action('kmpr_games_hub_slot', 'sidebar', $term); ?>
                    </div>
                    <div class="xl:col-span-8 min-w-0">
                        <section class="gc-panel" aria-label="نشان‌ها و بازی‌های اخیر">
                            <div class="grid grid-cols-1 lg:grid-cols-5 gap-6">
                                <div class="lg:col-span-3">
                                    <div class="flex items-center justify-between gap-3 mb-3">
                                        <h3 class="text-lg font-black text-white">نشان‌های من</h3>
                                        <span class="text-sm text-slate-300" data-badges-count></span>
                                    </div>
                                    <ul data-badges></ul>
                                </div>
                                <div class="lg:col-span-2">
                                    <h3 class="text-lg font-black text-white mb-3">بازی‌های اخیر</h3>
                                    <ul class="flex flex-col gap-2" data-recent>
                                        <li class="text-sm text-slate-400 py-5 text-center rounded-2xl border border-dashed border-white/10">هنوز سابقه‌ای ثبت نشده است.</li>
                                    </ul>
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
            </section>
            <script>(function(){var h=location.hash.slice(1),p=document.querySelectorAll('[data-pane]'),t=null;if(!h)return;try{p.forEach(function(x){if(x.dataset.pane===h||x.querySelector('#'+CSS.escape(h)))t=x;});}catch(e){}if(t)p.forEach(function(x){x.hidden=x!==t;});})();</script>
        <?php endif; ?>
    </div>

    <!-- Profile editor -->
    <dialog class="arcade-dialog" data-profile-dialog aria-labelledby="profile-dialog-title">
        <form method="dialog" class="flex flex-col gap-5" data-profile-form>
            <div class="flex items-center justify-between gap-3">
                <h2 id="profile-dialog-title" class="text-xl font-black text-white">پروفایل بازیکن</h2>
                <button value="cancel" class="inline-flex items-center justify-center size-11 rounded-2xl bg-white/[0.05] border border-white/10 text-slate-200" aria-label="بستن"><?= $ic('close'); // phpcs:ignore ?></button>
            </div>
            <div class="flex items-center gap-4">
                <span class="shrink-0" data-edit-preview></span>
                <div class="flex-1 min-w-0">
                    <label for="arcade-nick" class="block text-sm font-bold text-slate-300 mb-1.5">نام مستعار</label>
                    <input id="arcade-nick" name="nickname" maxlength="24" class="game-nick__input w-full" autocomplete="nickname" placeholder="مثلاً: کدنویس شب">
                </div>
            </div>
            <fieldset>
                <legend class="text-sm font-bold text-slate-300 mb-2">سبک آواتار</legend>
                <div class="grid grid-cols-4 gap-2" data-edit-styles></div>
            </fieldset>
            <fieldset>
                <legend class="text-sm font-bold text-slate-300 mb-2">رنگ</legend>
                <div class="flex flex-wrap gap-2" data-edit-hues></div>
            </fieldset>
            <p class="text-xs text-slate-400 leading-6">پروفایل با یک شناسه تصادفی روی همین مرورگر ساخته می‌شود؛ بدون ثبت‌نام و بدون اطلاعات شخصی.</p>
            <button value="save" class="kc-btn kc-btn--p justify-center">ذخیره پروفایل</button>
        </form>
    </dialog>
</div>
<?= kmpr_games_archive_schema($ids); // phpcs:ignore WordPress.Security.EscapeOutput -- JSON-LD built with wp_json_encode. ?>
