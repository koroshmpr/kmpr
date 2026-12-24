<?php
/**
 * Karcade — game center hub (/games/) and genre archives (/games/genre/{slug}/).
 * Calm, screenshot-led layout (2026-12 redesign): hero with this week's picks, «امروز» (daily challenge ·
 * continue · random game), rails with real gameplay screenshots, genre tiles, all games, one support card.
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

// This week's picks: featured first, then (with real play data) the most played, then the newest. Max 5.
$picks = array();
foreach ($ids as $id) {
    if (kmpr_game_meta($id, 'game_is_featured', false)) {
        $picks[] = $id;
    }
}
$fill = array_merge($stats['plays'] >= 200 ? array_slice($by_plays, 0, 3) : array(), $by_date);
foreach ($fill as $id) {
    if (count($picks) >= 5) {
        break;
    }
    if (!in_array($id, $picks, true) && !$is_on($id)) {
        $picks[] = $id;
    }
}

$new_cut    = strtotime('-45 days');
$online_ids = array_values(array_filter($ids, $is_on));
$hot_ids    = array_values(array_filter(array_slice($by_plays, 0, 10), fn($id) => $plays($id) > 0));

$catalog = array();
$cats    = array(); // id => 'slug slug [online]' (phone grid filter)
foreach ($ids as $id) {
    $t          = wp_get_post_terms($id, 'game_category', array('fields' => 'slugs'));
    $cats[$id]  = implode(' ', is_wp_error($t) ? array() : $t);
    $cats[$id] .= $is_on($id) ? ' online' : '';
    $d          = kmpr_game_data($id, 'medium_large');
    $catalog[]  = array('id' => $id, 'engine' => $d['engine'], 'title' => $d['title'], 'url' => $d['url'], 'cover' => $d['poster'] ?: ($d['cover']['url'] ?? ''), 'accent' => $d['accent_hex'], 'genre' => $d['genre'], 'online' => $is_on($id), 'icon' => kmpr_game_icon_svg($d['engine']));
}
$title = $term ? $term->name : kmpr_game_opt('ga_title');
$text  = $term ? ($term->description ?: 'بازی‌های ژانر ' . $term->name . '؛ همه را خودم از صفر با جاوااسکریپت ساخته‌ام.') : kmpr_game_opt('ga_text');
$ic    = fn($name, $s = 18) => '<svg width="' . (int) $s . '" height="' . (int) $s . '" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-' . esc_attr($name) . '"/></svg>';
$pic   = fn($id, $size = 'card') => kmpr_game_shot_url($id, $size) ?: (get_the_post_thumbnail_url($id, $size === 'wide' ? 'full' : 'medium_large') ?: '');
$rail  = function ($key, $title, $icon, $note, $list, $tag = '', $more = '') use ($ic, $plays, $new_cut) {
    if (!$list) {
        return;
    } ?>
    <section class="kc-sec" aria-labelledby="kc-<?= esc_attr($key); ?>-t" data-gc-rail>
        <div class="kc-sh">
            <span class="kc-sh__ic"><?= $ic($icon, 16); // phpcs:ignore ?></span>
            <h2 id="kc-<?= esc_attr($key); ?>-t"><?= esc_html($title); ?></h2>
            <?php if ($note) : ?><span class="kc-sh__n"><?= esc_html($note); ?></span><?php endif; ?>
            <?php if ($more) : ?><a href="<?= esc_url($more); ?>" class="kc-sh__more">همه<?= $ic('chev', 16); // phpcs:ignore ?></a><?php endif; ?>
            <div class="kc-sh__arrows gc-rail__nav" aria-hidden="true">
                <button type="button" data-rail-dir="-1" tabindex="-1"><?= $ic('next', 16); // phpcs:ignore ?></button>
                <button type="button" data-rail-dir="1" tabindex="-1"><?= $ic('chev', 16); // phpcs:ignore ?></button>
            </div>
        </div>
        <ul class="kc-row gc-rail__track gc-noscroll">
            <?php foreach ($list as $rid) {
                $t = $tag;
                if ($tag === 'new') {
                    $t = strtotime(get_post_field('post_date', $rid)) >= $new_cut ? 'new' : '';
                }
                get_template_part('template-parts/games/kcard', null, array('id' => $rid, 'tag' => $t, 'plays' => $plays($rid)));
            } ?>
        </ul>
    </section>
    <?php
};
?>
<div class="kc" data-arcade-hub>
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
                            $pl   = $plays($sid);
                            $cnt  = kmpr_lines(kmpr_game_meta($sid, 'game_how_to_play')); ?>
                            <article class="kc-feat__slide<?= $i === 0 ? ' is-active' : ''; ?>" data-gc-slide aria-roledescription="slide" aria-label="<?= esc_attr(kmpr_fa_num($i + 1) . ' از ' . kmpr_fa_num(count($picks))); ?>"<?= $i ? ' aria-hidden="true"' : ''; ?>>
                                <?php if ($img) : ?>
                                    <img class="kc-feat__img" src="<?= esc_url($img); ?>" width="1600" height="1000" alt="" <?= $i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'; ?> decoding="async">
                                <?php else : ?>
                                    <span class="kc-feat__img kc-feat__art" aria-hidden="true"><?= kmpr_game_icon_svg($sg['engine']); // phpcs:ignore ?></span>
                                <?php endif; ?>
                                <div class="kc-feat__in">
                                    <p class="kc-meta">
                                        <span><?= $i === 0 && $sg['featured'] ? 'بازی ویژه' : 'انتخاب این هفته'; ?></span>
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
                    <div class="kc-picks" role="tablist" aria-label="انتخاب‌های این هفته">
                        <p class="kc-picks__h">انتخاب‌های این هفته</p>
                        <?php foreach ($picks as $i => $sid) :
                            $sg = kmpr_game_data($sid, 'thumbnail'); ?>
                            <a href="<?= esc_url($sg['url']); ?>" class="kc-pick" role="tab" data-gc-dot="<?= (int) $i; ?>" aria-selected="<?= $i === 0 ? 'true' : 'false'; ?>">
                                <?php $tp = $pic($sid); if ($tp) : ?><img src="<?= esc_url($tp); ?>" width="160" height="100" alt="" loading="lazy" decoding="async"><?php else : ?><span class="kc-pick__art"><?= kmpr_game_icon_svg($sg['engine']); // phpcs:ignore ?></span><?php endif; ?>
                                <span class="kc-pick__b"><b><?= esc_html($sg['title']); ?></b><small><?= esc_html($sg['genre']); ?></small><span class="kc-pick__bar" aria-hidden="true"><i></i></span></span>
                            </a>
                        <?php endforeach; ?>
                    </div>
                </div>
            <?php endif; ?>

            <?php if ($genres) : ?>
                <nav aria-label="ژانرها" class="kc-chips<?= $term ? ' is-genre' : ''; ?>" data-gc-chips>
                    <ul class="gc-chips gc-noscroll">
                        <li><a href="<?= esc_url(get_post_type_archive_link('game')); ?>" class="gc-pill<?= !$term ? ' is-on' : ''; ?>"<?= !$term ? ' aria-current="page" data-gc-filter="all"' : ''; ?>>همه</a></li>
                        <?php if (!$term && $online_ids) : ?>
                            <li><a href="#cat-online" class="gc-pill" data-gc-filter="online" data-gc-name="آنلاین با دوستان"><i class="kc-dot" aria-hidden="true"></i>آنلاین</a></li>
                        <?php endif; ?>
                        <?php foreach ($genres as $gt) : $on = $term && $term->term_id === $gt->term_id; ?>
                            <li><a href="<?= esc_url(get_term_link($gt)); ?>" class="gc-pill<?= $on ? ' is-on' : ''; ?>"<?= $on ? ' aria-current="page"' : ''; ?><?= !$term ? ' data-gc-filter="' . esc_attr($gt->slug) . '" data-gc-name="' . esc_attr($gt->name) . '"' : ''; ?>><?= esc_html($gt->name); ?></a></li>
                        <?php endforeach; ?>
                    </ul>
                </nav>
            <?php endif; ?>

            <div class="kc-flow" id="all-games">
                <?php if (!$term && $ids) :
                    $quick = $ids[abs(crc32('kmpr-quick-' . wp_date('Y-m-d'))) % count($ids)];
                    $first = $picks[0] ?? $ids[0];
                    $fd    = kmpr_game_data($first, 'thumbnail'); ?>
                    <section class="kc-sec kc-today-sec" aria-labelledby="kc-today-t">
                        <div class="kc-sh"><h2 id="kc-today-t">امروز</h2></div>
                        <div class="kc-today gc-noscroll">
                            <?php if ($daily) :
                                $dn = kmpr_game_data($daily['id'], 'thumbnail'); $dp = $pic($daily['id']); ?>
                                <a href="<?= esc_url($dn['url']); ?>" class="kc-tc" data-daily data-engine="<?= esc_attr($daily['engine']); ?>" data-target="<?= (int) $daily['target']; ?>">
                                    <?php if ($dp) : ?><img class="kc-tc__th" src="<?= esc_url($dp); ?>" width="264" height="176" alt="" loading="lazy" decoding="async"><?php else : ?><span class="kc-tc__th kc-tc__ic"><?= $ic('target', 32); // phpcs:ignore ?></span><?php endif; ?>
                                    <span class="kc-tc__b">
                                        <small>چالش امروز، <?= esc_html(shamsi_date('j F', time())); ?></small>
                                        <b><?= esc_html($dn['title']); ?></b>
                                        <span class="kc-tc__p">به <?= esc_html(kmpr_game_num($daily['target'])); ?> امتیاز برس. امروز: <span data-daily-best>—</span> <span class="kc-tc__done" data-daily-done hidden><?= $ic('check', 14); // phpcs:ignore ?>انجام شد</span></span>
                                    </span>
                                    <span class="kc-tc__go" aria-hidden="true"><?= $ic('chev'); // phpcs:ignore ?></span>
                                </a>
                            <?php endif; ?>
                            <a href="<?= esc_url($fd['url']); ?>" class="kc-tc" data-gc-streak>
                                <?php $fp = $pic($first); if ($fp) : ?><img class="kc-tc__th" src="<?= esc_url($fp); ?>" width="264" height="176" alt="" loading="lazy" decoding="async" data-resume-img><?php else : ?><span class="kc-tc__th kc-tc__ic"><?= $ic('play', 28); // phpcs:ignore ?></span><?php endif; ?>
                                <span class="kc-tc__b">
                                    <small data-resume-k>از اینجا شروع کن</small>
                                    <b data-streak-title><?= esc_html($fd['title']); ?></b>
                                    <span class="kc-tc__p" data-streak-sub>رکوردها و نشان‌هایت روی همین دستگاه ذخیره می‌شوند.</span>
                                    <span class="kc-prog" aria-hidden="true"><i data-streak-bar style="width:0%"></i></span>
                                </span>
                                <span class="kc-tc__go" aria-hidden="true"><?= $ic('chev'); // phpcs:ignore ?></span>
                            </a>
                            <a href="<?= esc_url(get_permalink($quick)); ?>" class="kc-tc" data-quick-play>
                                <span class="kc-tc__th kc-tc__ic kc-tc__dice"><?= $ic('dice', 34); // phpcs:ignore ?></span>
                                <span class="kc-tc__b">
                                    <small>نمی‌دانی چه بازی کنی؟</small>
                                    <b class="gc-now__t">یک بازی شانسی</b>
                                    <span class="kc-tc__p" data-quick-label>اول بازی‌هایی که هنوز امتحان نکرده‌ای</span>
                                </span>
                                <span class="kc-tc__go" aria-hidden="true"><?= $ic('chev'); // phpcs:ignore ?></span>
                            </a>
                        </div>
                    </section>

                    <?php
                    $rail('new', 'تازه‌ها', 'spark', kmpr_fa_num(min(10, count($by_date))) . ' بازی', array_slice($by_date, 0, 10), 'new');
                    if (count($hot_ids) >= 5) {
                        $rail('hot', 'محبوب‌ترین‌ها', 'flame', 'بیشترین دست بازی‌شده', $hot_ids, 'plays');
                    }
                    do_action('kmpr_games_hub_slot', 'after_hero', $term);
                    $rail('online', 'آنلاین با دوستان', 'users', 'با هوش مصنوعی، دونفره یا با لینک دعوت', $online_ids);
                    ?>

                    <section class="kc-sec" aria-labelledby="kc-genres-t">
                        <div class="kc-sh"><span class="kc-sh__ic"><?= $ic('grid', 16); // phpcs:ignore ?></span><h2 id="kc-genres-t">ژانرها</h2></div>
                        <ul class="kc-genres">
                            <?php $used = array();
                            foreach ($genres as $gt) :
                                $gids = array_values(array_filter($ids, fn($id) => strpos(' ' . $cats[$id] . ' ', ' ' . $gt->slug . ' ') !== false));
                                $gimg = '';
                                foreach ($gids as $gid) { // a different screenshot for every tile
                                    $u = $pic($gid);
                                    if ($u && !in_array($gid, $used, true)) {
                                        $gimg   = $u;
                                        $used[] = $gid;
                                        break;
                                    }
                                } ?>
                                <li><a href="<?= esc_url(get_term_link($gt)); ?>" class="kc-gn">
                                    <?php if ($gimg) : ?><img src="<?= esc_url($gimg); ?>" width="400" height="250" alt="" loading="lazy" decoding="async"><?php endif; ?>
                                    <span><b><?= esc_html($gt->name); ?></b><small><?= esc_html(kmpr_fa_num($gt->count)); ?> بازی</small></span>
                                </a></li>
                            <?php endforeach; ?>
                        </ul>
                    </section>
                <?php endif; ?>

                <?php if ($ids) : ?>
                    <section class="kc-sec gc-all<?= $term ? ' is-term' : ''; ?>" aria-labelledby="gc-all-title" data-gc-all>
                        <div class="kc-sh">
                            <h2 id="gc-all-title"><span data-gc-all-title><?= esc_html($term ? 'همه بازی‌های ' . $term->name : 'همه بازی‌ها'); ?></span></h2>
                            <span class="kc-sh__n"><span data-gc-all-count><?= esc_html(kmpr_fa_num(count($ids))); ?></span> بازی</span>
                        </div>
                        <ul class="kc-grid">
                            <?php foreach ($ids as $gid) {
                                get_template_part('template-parts/games/kcard', null, array('id' => $gid, 'class' => 'kc-grid__item', 'cats' => trim($cats[$gid])));
                            } ?>
                        </ul>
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
                <div class="kc-pane-head"><h2>لابی</h2><p>بازیکن‌های آنلاین، اتاق‌های منتظر حریف و ساخت اتاق خصوصی</p></div>
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div class="gc-panel lg:col-span-5">
                        <div class="flex items-center justify-between gap-3 mb-3">
                            <h3 class="flex items-center gap-2 text-lg font-black text-white"><i class="kc-dot" aria-hidden="true"></i> الان آنلاین</h3>
                            <span class="text-xs text-slate-400" data-online-label>در حال بررسی…</span>
                        </div>
                        <ul class="gc-online" data-online aria-live="polite"><li class="gc-online__wait">در حال پیدا کردن بازیکن‌های آنلاین…</li></ul>
                        <p class="mt-3 text-xs text-slate-400 leading-6">بازیکن‌هایی که همین حالا در Karcade هستند (هر ۲۵ ثانیه به‌روز می‌شود).</p>
                    </div>
                    <div class="lg:col-span-7 flex flex-col gap-5">
                        <div class="gc-panel">
                            <div class="flex items-center justify-between gap-3 mb-3">
                                <h3 class="text-lg font-black text-white">ساخت اتاق</h3>
                                <span class="text-xs text-slate-400">یک بازی انتخاب کن و لینک دعوت بگیر</span>
                            </div>
                            <ul class="gc-mk">
                                <?php foreach ($online_ids as $rid) :
                                    $rd = kmpr_game_data($rid, 'thumbnail'); ?>
                                    <li><a class="gc-mk__btn" href="<?= esc_url(add_query_arg('create', '1', $rd['url'])); ?>" style="--accent: <?= esc_attr($rd['accent_hex']); ?>" rel="nofollow">
                                        <span class="gc-mk__ic"><?= kmpr_game_icon_svg($rd['engine']); // phpcs:ignore ?></span>
                                        <span class="min-w-0"><b><?= esc_html($rd['title']); ?></b><small>اتاق خصوصی + لینک</small></span>
                                    </a></li>
                                <?php endforeach; ?>
                            </ul>
                        </div>
                        <div class="gc-panel">
                            <h3 class="flex items-center gap-2 text-lg font-black text-white mb-3"><i class="kc-dot" aria-hidden="true"></i> اتاق‌های منتظر حریف</h3>
                            <ul class="flex flex-col gap-2" data-lobby aria-live="polite">
                                <li class="text-sm text-slate-400 py-5 text-center rounded-2xl border border-dashed border-white/10">در حال بررسی اتاق‌ها…</li>
                            </ul>
                            <p class="mt-3 text-xs text-slate-400 leading-6">در بازی‌های آنلاین «حریف تصادفی» را بزنید تا اتاق شما اینجا دیده شود.</p>
                        </div>
                    </div>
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
