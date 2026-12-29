<?php
/**
 * Karcade — game center hub (/games/) and genre archives (/games/genre/{slug}/).
 * Hero with five picks that change on every visit, «امروز» (daily challenge · continue · random game), then the poster
 * wall: every game on one screen or two, filtered in place by the chips above it. One support card at the end.
 * The lobby is a hash tab (#lobby — header nav + phone dock switch it); ranks (/games/ranks/) and profile (/games/me/) are pages.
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

update_post_thumbnail_cache($wp_query); // the pictures of all games at once
$catalog = array();
$cats    = array(); // id => 'slug slug [online] [new] [hot]' (filter of the poster wall)
foreach ($ids as $id) {
    $t          = get_the_terms($id, 'game_category'); // from the cache of the main query
    $cats[$id]  = implode(' ', is_array($t) ? wp_list_pluck($t, 'slug') : array());
    $cats[$id] .= ($is_on($id) ? ' online' : '') . (in_array($id, array_slice($by_date, 0, 10), true) ? ' new' : '') . (in_array($id, $hot_ids, true) ? ' hot' : '');
    $catalog[]  = kmpr_games_catalog_item($id, $is_on($id));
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
        <?php get_template_part('template-parts/games/gapo-symbols'); // «بیبو» ?>
    </svg>

    <div class="kc-wrap">
        <nav aria-label="مسیر صفحه" class="kc-crumbs<?= $term ? '' : ' is-quiet'; ?>">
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
            </nav>
        <?php endif; ?>

        <!-- Pane: games -->
        <section class="gc-pane" id="games" role="tabpanel" data-pane="games" aria-label="بازی‌ها">
            <?php if (!$term && $picks) : ?>
                <div class="kc-hero" data-gc-spot aria-roledescription="carousel" aria-label="بازی‌های ویژه">
                    <div class="kc-feat">
                        <?php foreach ($picks as $i => $sid) :
                            $sg   = kmpr_game_data($sid, 'full');
                            $img  = $pic($sid, 'wide'); // the large screenshot is for wide screens; the pictures of the other slides are loaded shortly before their turn (hub.js)
                            $imgs = ($i ? 'data-' : '') . 'src="' . esc_url($img) . '"' . ($img !== $pic($sid) ? ' ' . ($i ? 'data-' : '') . 'srcset="' . esc_url($pic($sid)) . ' 800w, ' . esc_url($img) . ' 1600w" sizes="(max-width: 1023px) 266px, 640px"' : '');
                            $look = kmpr_game_poster_look($sid);
                            $pl   = $plays($sid);
                            $cnt  = kmpr_lines(kmpr_game_meta($sid, 'game_how_to_play')); ?>
                            <article class="kc-feat__slide<?= $i === 0 ? ' is-active' : ''; ?>" data-gc-slide data-id="<?= (int) $sid; ?>" style="--a:<?= esc_attr($look[0]); ?>;--b:<?= esc_attr($look[1]); ?>;--fx:<?= (float) $look[3]; ?>%;--fy:<?= (float) $look[4]; ?>%;--z:<?= (float) $look[5]; ?>" aria-roledescription="slide" aria-label="<?= esc_attr(kmpr_fa_num($i + 1) . ' از ' . kmpr_fa_num(count($picks))); ?>"<?= $i ? ' aria-hidden="true"' : ''; ?>>
                                <span class="kc-feat__bg" aria-hidden="true"></span>
                                <span class="kc-feat__pat is-<?= esc_attr($look[2]); ?>" aria-hidden="true"></span>
                                <span class="kc-feat__dev" aria-hidden="true">
                                    <span class="kc-feat__scr"><?php if ($img) : ?><img <?= $imgs; // phpcs:ignore ?> width="800" height="500" alt=""<?= $i === 0 ? ' fetchpriority="high"' : ''; ?> decoding="async"><?php endif; ?></span>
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
                            $sg = kmpr_game_data($sid, 'thumbnail'); $look = kmpr_game_poster_look($sid); ?>
                            <a href="<?= esc_url($sg['url']); ?>" class="kc-pick" style="--a:<?= esc_attr($look[0]); ?>;--b:<?= esc_attr($look[1]); ?>;--fx:<?= (float) $look[3]; ?>%;--fy:<?= (float) $look[4]; ?>%" role="tab" data-gc-dot="<?= (int) $i; ?>" aria-selected="<?= $i === 0 ? 'true' : 'false'; ?>">
                                <span class="kc-pick__pic" aria-hidden="true"><?php $tp = $pic($sid); if ($tp) : ?><img src="<?= esc_url($tp); ?>"<?= kmpr_game_srcset($tp, '110px'); // phpcs:ignore ?> width="800" height="500" alt="" loading="lazy" decoding="async"><?php endif; ?><span class="kc-pick__ic"><?= kmpr_game_icon_svg($sg['engine']); // phpcs:ignore ?></span></span>
                                <span class="kc-pick__b"><b><?= esc_html($sg['title']); ?></b><small><?= esc_html($sg['genre']); ?></small><span class="kc-pick__bar" aria-hidden="true"><i></i></span></span>
                            </a>
                        <?php endforeach; ?>
                    </div>
                </div>
                <?php $live = kmpr_games_live_count(); $says = array('', 'رکوردت را بزن', 'بدون نصب، همین حالا', 'با رفیقت آنلاین بازی کن', 'هر روز یک چالش تازه'); ?>
                <div class="kc-parade" data-parade>
                    <button type="button" class="kc-parade__b" data-gapo tabindex="-1" aria-label="بیبو، شخصیت گیم‌سنتر"><span class="kc-px" aria-hidden="true"><svg class="is-a" viewBox="0 0 10 10"><use href="#kc-gapo-a"/></svg><svg class="is-b" viewBox="0 0 10 10"><use href="#kc-gapo-b"/></svg><svg class="is-c" viewBox="0 0 10 10"><use href="#kc-gapo-c"/></svg><svg class="is-d" viewBox="0 0 10 10"><use href="#kc-gapo-d"/></svg><svg class="is-e" viewBox="0 0 10 10"><use href="#kc-gapo-e"/></svg></span><span class="kc-parade__say" data-gapo-say aria-hidden="true" hidden></span></button>
                    <svg class="kc-parade__tok" data-gapo-tok width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true" hidden><circle r="8" fill="#f5a524" stroke="#05070f" stroke-width="2"/><path d="M-2-3.5V3.5M2.5-3.5-1.8 0 2.5 3.5" fill="none" stroke="#14110f" stroke-width="2"/></svg>
                </div>
                <div class="kc-board"><div class="kc-tick" aria-hidden="true"><?php for ($r = 0; $r < 4; $r++) : ?><ul><?php foreach ($says as $n => $say) : ?><li><?php if ($say === '') : ?><span><span data-games-n="<?= (int) $live; ?>"><?= esc_html(kmpr_fa_num($live)); ?></span> بازی، همه رایگان</span><?php else : echo esc_html($say); endif; ?><svg width="20" height="20" viewBox="-10 -10 20 20"><?php if ($n % 2) : ?><path d="M-7 0H7M0-7V7" stroke="currentColor" stroke-width="5"/><?php else : ?><circle r="8" fill="currentColor"/><path d="M-2-3.5V3.5M2.5-3.5-1.8 0 2.5 3.5" fill="none" stroke="#f5a524" stroke-width="2"/><?php endif; ?></svg></li><?php endforeach; ?></ul><?php endfor; ?></div><button type="button" class="kc-mus" data-kc-music aria-pressed="false"><span class="kc-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="sr-only" data-t>پخش موزیک</span></button></div>
            <?php endif; ?>

            <div class="kc-flow" id="all-games">
                <?php if (!$term && $ids) :
                    $quick = $ids[abs(crc32('kmpr-quick-' . wp_date('Y-m-d'))) % count($ids)];
                    $first = $mixed[0]; // not one of the hero's games
                    $fd    = kmpr_game_data($first, 'thumbnail'); ?>
                    <section class="kc-sec kc-today-sec" aria-labelledby="kc-today-t">
                        <div class="kc-sh"><h2 id="kc-today-t">امروز</h2></div>
                        <?php /* Each card looks like what it does: the game you left with your week · a target to reach before midnight · a machine that draws a game. */ ?>
                        <div class="kc-today">
                            <?php $fl = kmpr_game_poster_look($first); ?>
                            <a href="<?= esc_url($fd['url']); ?>" class="kc-td kc-td--go" data-gc-streak style="--a:<?= esc_attr($fl[0]); ?>;--b:<?= esc_attr($fl[1]); ?>">
                                <span class="kc-td__scr" aria-hidden="true"><?php $fp = $pic($first); if ($fp) : ?><img src="<?= esc_url($fp); ?>" width="800" height="500" alt="" loading="lazy" decoding="async" data-resume-img><?php endif; ?></span>
                                <span class="kc-td__in">
                                    <small data-resume-k>از اینجا شروع کن</small>
                                    <b data-streak-title><?= esc_html($fd['title']); ?></b>
                                    <span class="kc-td__p" data-streak-sub>رکوردها و نشان‌هایت روی همین دستگاه می‌مانند.</span>
                                    <span class="kc-days" data-streak-days hidden></span>
                                    <span class="kc-td__cta"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-play"/></svg><span data-resume-cta>بازی کن</span></span>
                                </span>
                            </a>
                            <?php if ($daily) :
                                $dn = kmpr_game_data($daily['id'], 'thumbnail'); $dl = kmpr_game_poster_look($daily['id']); ?>
                                <a href="<?= esc_url($dn['url']); ?>" class="kc-td kc-td--day" data-daily data-engine="<?= esc_attr($daily['engine']); ?>" data-target="<?= (int) $daily['target']; ?>" style="--a:<?= esc_attr($dl[0]); ?>;--b:<?= esc_attr($dl[1]); ?>">
                                    <span class="kc-td__top">
                                        <span class="kc-goal"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle cx="50" cy="50" r="43" pathLength="100" data-daily-ring/></svg><span class="kc-goal__n"><strong><?= esc_html(kmpr_game_num($daily['target'])); ?></strong><em>امتیاز</em></span><span class="kc-goal__ic" aria-hidden="true"><?= kmpr_game_icon_svg($daily['engine']); // phpcs:ignore ?></span></span>
                                    </span>
                                    <span class="kc-td__in">
                                        <small>چالش امروز</small>
                                        <b><?= esc_html($dn['title']); ?></b>
                                        <span class="kc-td__p"><span class="kc-td__need" data-daily-best="امروز تا {n} رسیدی">هنوز امتحانش نکرده‌ای</span><span class="kc-tc__done" data-daily-done hidden><?= $ic('check', 14); // phpcs:ignore ?>به هدف رسیدی!</span></span>
                                        <span class="kc-td__p kc-td__clock" data-daily-left="bare"></span>
                                        <span class="kc-td__cta" data-daily-cta>قبول است</span>
                                    </span>
                                </a>
                            <?php endif; ?>
                            <a href="<?= esc_url(get_permalink($quick)); ?>" class="kc-td kc-td--luck" data-quick-play>
                                <span class="kc-td__top">
                                    <span class="kc-slot" aria-hidden="true"><span class="kc-reel" data-quick-reel><?php foreach (array_slice($mixed, 1, 3) as $rid) : if ($rp = $pic($rid)) : ?><img src="<?= esc_url($rp); ?>"<?= kmpr_game_srcset($rp, '110px'); // phpcs:ignore ?> width="800" height="500" alt="" loading="lazy" decoding="async"><?php endif; endforeach; ?></span><i class="kc-slot__arm"></i></span>
                                </span>
                                <span class="kc-td__in">
                                    <small>نمی‌دانی چه بازی کنی؟</small>
                                    <b class="gc-now__t">یک بازی شانسی</b>
                                    <span class="kc-td__p" data-quick-label>اول بازی‌هایی که هنوز امتحان نکرده‌ای</span>
                                    <span class="kc-td__cta"><?= $ic('dice', 18); // phpcs:ignore ?>بچرخان</span>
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
                                    'lazy'  => !$term || $n > 5, // on the hub the wall starts below the first screen
                                    // 36vw for a tile of 46vw: with it a 3x phone takes the 480 px copy too, and nobody sees the difference
                                    'sizes' => $big ? ($n % 20 === 0 ? '(max-width: 639px) 92vw, 380px' : '(max-width: 639px) 36vw, 380px') : '(max-width: 639px) 36vw, 200px',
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
            </div>
        </section>

        <?php if (!$term) : ?>
            <!-- Pane: lobby -->
            <section class="gc-pane" id="lobby" role="tabpanel" data-pane="lobby" aria-label="لابی" hidden>
                <?php /* Order (owner, 2026-12-27): requests to play (for me, then for everybody) → who is here, with the search → start a game → chat. */ ?>
                <div class="kc-pane-head lb-head"><h2>لابی</h2><p class="lb-count"><i aria-hidden="true"></i><span data-online-label>نگاه می‌کنم کی اینجاست…</span></p></div>
                <div class="lb">
                    <?php if ($online_ids) : ?>
                    <section class="lb-box lb-req" aria-labelledby="lb-req-t" data-lb-req>
                        <h3 id="lb-req-t">درخواست‌های بازی</h3>
                        <ul class="lb-list" data-req-mine aria-live="polite" hidden></ul>
                        <ul class="lb-list" data-lobby aria-live="polite" hidden></ul>
                        <div class="lb-none" data-req-none><p>الان کسی منتظر نیست. تو درخواست بده تا بقیه اینجا ببینند.</p><button type="button" class="lb-btn" data-req-start>درخواست می‌دهم</button></div>
                        <ul class="lb-list" data-req-friends aria-live="polite" aria-label="درخواست‌های دوستی" hidden></ul>
                    </section>
                    <?php endif; ?>
                    <section class="lb-box lb-who" aria-labelledby="lb-on-t">
                        <h3 id="lb-on-t">کی اینجاست؟</h3>
                        <?php if (kmpr_friends_on()) : // search of members and of who is here (javascript/account/find.js) ?><div class="lb-find" data-friend-find></div><?php endif; ?>
                        <ul class="lb-list" data-online aria-live="polite"><li class="lb-row is-ghost"><i></i><span></span></li><li class="lb-row is-ghost"><i></i><span></span></li></ul>
                        <button type="button" class="lb-more" data-online-more hidden></button>
                    </section>

                    <?php if ($online_ids) : $lb0 = kmpr_game_data($online_ids[0], 'thumbnail')['url']; ?>
                    <section class="lb-start" aria-labelledby="lb-start-t" data-lb-start>
                        <h3 id="lb-start-t">با یک نفر بازی کن</h3>
                        <div class="lb-games" role="radiogroup" aria-labelledby="lb-start-t">
                            <?php foreach ($online_ids as $k => $rid) :
                                $rd = kmpr_game_data($rid, 'thumbnail');
                                $rp = $rd['poster'] ?: kmpr_game_shot_url($rid); ?>
                                <label class="lb-game">
                                    <input type="radio" name="lb-game" value="<?= esc_attr($rd['engine']); ?>" data-url="<?= esc_url($rd['url']); ?>" data-id="<?= (int) $rid; ?>"<?= empty(kmpr_game_room_handlers()[$rd['engine']]['friends']) ? '' : ' data-friends'; ?> <?= checked($k, 0, false); ?>>
                                    <?php if ($rp) : ?><img src="<?= esc_url($rp); ?>"<?= kmpr_game_srcset($rp, '160px'); // phpcs:ignore ?> alt="" width="160" height="100" loading="lazy" decoding="async"><?php else : ?><span class="lb-game__ic"><?= kmpr_game_icon_svg($rd['engine']); // phpcs:ignore ?></span><?php endif; ?>
                                    <b><?= esc_html($rd['title']); ?></b>
                                    <small data-lb-wait="<?= esc_attr($rd['engine']); ?>" hidden></small>
                                </label>
                            <?php endforeach; ?>
                        </div>
                        <div class="lb-go">
                            <a class="lb-btn lb-btn--main" data-lb-find href="<?= esc_url(add_query_arg('find', '1', $lb0)); ?>" rel="nofollow">حریف پیدا کن</a>
                            <a class="lb-btn" data-lb-invite href="<?= esc_url(add_query_arg('create', '1', $lb0)); ?>" rel="nofollow">دوستم را دعوت می‌کنم</a>
                        </div>
                        <p class="lb-note">اگر کسی منتظر نباشد، درخواستت در فهرست بالا می‌آید تا یکی قبول کند.</p>
                        <?php /* The field is not on the page until it is asked for: nothing can put the keyboard up by itself. */ ?>
                        <button type="button" class="lb-code-open" data-lb-code-open aria-expanded="false" aria-controls="lb-code-form">کد دعوت دارم</button>
                        <form class="lb-code" id="lb-code-form" data-lb-code hidden>
                            <label class="sr-only" for="lb-code">کد دعوت</label>
                            <input id="lb-code" name="code" dir="ltr" maxlength="6" placeholder="کد ۶ حرفی" autocomplete="off" autocapitalize="characters" spellcheck="false">
                            <button type="submit" class="lb-btn">برو تو</button>
                        </form>
                        <p class="lb-err" data-lb-err role="alert"></p>
                    </section>
                    <?php endif; ?>

                    <section class="lb-box lb-chat" aria-labelledby="lb-chat-t" data-chat>
                        <div class="lb-chat__h">
                            <h3 id="lb-chat-t">گپ لابی</h3>
                            <small>پیام‌ها بعد از یک روز پاک می‌شوند</small>
                            <button type="button" class="lb-chat__mod" data-chat-toggle hidden></button>
                        </div>
                        <div class="lb-chat__log" data-chat-log role="log" aria-live="polite" tabindex="0" aria-label="پیام‌ها"><p class="lb-empty">پیام‌ها را می‌آورم…</p></div>
                        <button type="button" class="lb-chat__new" data-chat-new hidden>پیام تازه</button>
                        <form class="lb-chat__f" data-chat-form>
                            <label class="sr-only" for="lb-chat-in">پیام تو</label>
                            <input id="lb-chat-in" name="text" maxlength="200" autocomplete="off" enterkeyhint="send" placeholder="یک چیزی بگو…">
                            <button type="submit" class="lb-chat__send" aria-label="فرستادن پیام"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12 4 4.5l3 7.5-3 7.5zM7 12h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" transform="matrix(-1 0 0 1 25 0)"/></svg></button>
                        </form>
                        <p class="lb-err" data-chat-err role="alert"></p>
                    </section>
                </div>
            </section>

            <!-- Pane: ranks & challenge (the player's own page is /games/me/) -->
            <?php // Addresses in old messages: ranks and profile have their own pages since 2026-12-25. A smooth jump to #suggest is sometimes cut off while the page is still being built: looked at again after loading. ?>
            <script>(function(){var h=location.hash.slice(1),to={ranks:'<?= esc_js(kmpr_ranks_url()); ?>',leaders:'<?= esc_js(kmpr_ranks_url()); ?>',profile:'<?= esc_js(kmpr_me_url()); ?>',medals:'<?= esc_js(kmpr_me_url('medals')); ?>',badges:'<?= esc_js(kmpr_me_url('medals')); ?>',friends:'<?= esc_js(kmpr_me_url('friends')); ?>'}[h],p=document.querySelectorAll('[data-pane]'),t=null;if(!h)return;if(to){location.replace(to);return;}try{p.forEach(function(x){if(x.dataset.pane===h||x.querySelector('#'+CSS.escape(h)))t=x;});}catch(e){}if(t)p.forEach(function(x){x.hidden=x!==t;});var a=document.getElementById(h);if(a&&!a.dataset.pane)addEventListener('load',function(){setTimeout(function(){if(scrollY<40&&a.getBoundingClientRect().top>innerHeight)a.scrollIntoView({behavior:'instant'});},400);});})();</script>
        <?php endif; ?>
        <?php get_template_part('template-parts/games/hub-feedback'); ?>
    </div>
</div>
<?= kmpr_games_archive_schema($ids); // phpcs:ignore WordPress.Security.EscapeOutput -- JSON-LD built with wp_json_encode. ?>
