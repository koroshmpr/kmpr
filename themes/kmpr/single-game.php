<?php
/**
 * Single game — player shell, how to play, controls, leaderboard, personal stats,
 * game info, tech used + GitHub, other games, VideoGame JSON-LD.
 */
get_header();

while (have_posts()) :
    the_post();
    $g        = kmpr_game_data(get_the_ID(), 'large');
    $stats    = kmpr_games_stats();
    $plays    = $stats['games'][$g['id']]['plays'] ?? 0;
    $players  = $stats['games'][$g['id']]['players'] ?? 0;
    $is_online = !empty(kmpr_game_engines()[$g['engine']]['online']);
    // Related = same genre first (also feeds «بازی بعدی» on the game-over screen), then fill from the rest.
    $terms    = get_the_terms($g['id'], 'game_category');
    $same     = ($terms && !is_wp_error($terms)) ? get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 6, 'post__not_in' => array($g['id']), 'orderby' => 'menu_order date', 'order' => 'ASC', 'fields' => 'ids', 'no_found_rows' => true, 'tax_query' => array(array('taxonomy' => 'game_category', 'terms' => wp_list_pluck($terms, 'term_id'))))) : array();
    $fill     = count($same) < 3 ? get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 3 - count($same), 'post__not_in' => array_merge(array($g['id']), $same), 'orderby' => 'rand', 'fields' => 'ids', 'no_found_rows' => true)) : array();
    $next     = array_merge($same, $fill);
    $others   = array_slice(array_merge($next, count($next) < 6 ? get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 6 - count($next), 'post__not_in' => array_merge(array($g['id']), $next), 'orderby' => 'menu_order date', 'order' => 'ASC', 'fields' => 'ids', 'no_found_rows' => true)) : array()), 0, 6);
    $g['next'] = array_map(function ($id) {
        return array('url' => get_permalink($id), 'title' => get_the_title($id), 'engine' => (string) get_post_meta($id, 'game_engine', true), 'shot' => kmpr_game_shot_url($id));
    }, $next);
    $proof    = $plays >= 50; // tiny counts read as «nobody plays this»
    ?>
    <article class="relative isolate overflow-hidden flex flex-col" style="--accent: <?= esc_attr($g['accent_hex']); ?>">
        <div class="aurora w-[32rem] h-[32rem] -top-56 -start-40 bg-secondary/20 -z-10" aria-hidden="true"></div>
        <!-- Game banner as the page backdrop (cover image, or generated 2D art) -->
        <div class="gs-banner" aria-hidden="true">
            <?php if ($g['shot']) : ?>
                <img src="<?= esc_url($g['shot']); ?>" alt="" width="800" height="500" decoding="async" fetchpriority="low">
            <?php else : echo kmpr_game_art_html($g, 'gc-art--banner'); // phpcs:ignore ?>
            <?php endif; ?>
        </div>

        <!-- Arcade-cabinet marquee: back to hub, neon title, live stats, how-to popover — then the stage -->
        <header class="gs-head container mx-auto px-3 sm:px-6 order-1">
            <nav aria-label="مسیر صفحه" class="sr-only">
                <ol>
                    <li><a href="<?= esc_url(home_url('/')); ?>">خانه</a></li>
                    <li><a href="<?= esc_url(get_post_type_archive_link('game')); ?>">بازی‌ها</a></li>
                    <li aria-current="page"><?= esc_html($g['title']); ?></li>
                </ol>
            </nav>
            <div class="gs-mq max-w-6xl mx-auto">
                <a href="<?= esc_url(get_post_type_archive_link('game')); ?>" class="gs-mq__back" aria-label="بازگشت به گیم‌سنتر">
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
                    <span class="hidden sm:inline">گیم‌سنتر</span>
                </a>
                <span class="gs-mq__art">
                    <?php if ($g['shot']) : ?>
                        <img src="<?= esc_url($g['shot']); ?>" width="48" height="48" alt="" decoding="async">
                    <?php else : echo kmpr_game_art_html($g, 'gc-art--sm'); // phpcs:ignore ?>
                    <?php endif; ?>
                </span>
                <div class="min-w-0 flex-1">
                    <h1 class="gs-mq__title"><?= esc_html($g['title']); ?></h1>
                    <p class="gs-mq__meta">
                        <?php if ($g['genre']) : ?><a href="<?= esc_url($g['genre_url']); ?>"><?= esc_html($g['genre']); ?></a> · <?php endif; ?>
                        <?= esc_html($g['diff_label']); ?><?= $is_online ? ' · <span class="text-emerald-300">آنلاین</span>' : ''; ?>
                    </p>
                </div>
                <dl class="gs-mq__stats">
                    <div class="gs-mq__here" data-here-wrap hidden><dt>الان اینجا</dt><dd><span class="gs-mq__dot" aria-hidden="true"></span><b data-here>۰</b></dd></div>
                    <?php if ($proof) : ?>
                        <div><dt>دست</dt><dd><?= esc_html(kmpr_game_num($plays)); ?></dd></div>
                        <div class="hidden sm:block"><dt>بازیکن</dt><dd><?= esc_html(kmpr_game_num($players)); ?></dd></div>
                    <?php endif; ?>
                </dl>
                <?php if ($g['how'] || $g['controls']) : ?>
                    <button type="button" class="gs-mq__how" popovertarget="gs-how" aria-label="راهنمای بازی">
                        <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/></svg>
                        <span class="hidden sm:inline">راهنما</span>
                    </button>
                    <div id="gs-how" popover class="gs-pop">
                        <p class="gs-pop__t">چطور بازی کنم؟</p>
                        <?php if ($g['how']) : ?><ol class="gs-pop__how"><?php foreach ($g['how'] as $i => $step) : ?><li><b><?= esc_html(kmpr_fa_num($i + 1)); ?></b><span><?= esc_html($step); ?></span></li><?php endforeach; ?></ol><?php endif; ?>
                        <?php if ($g['controls']) : ?><ul class="gs-pop__keys"><?php foreach ($g['controls'] as $c) : ?><li><kbd dir="ltr"><?= esc_html($c['key']); ?></kbd><span><?= esc_html($c['action']); ?></span></li><?php endforeach; ?></ul><?php endif; ?>
                        <button type="button" class="gs-pop__x" popovertarget="gs-how" popovertargetaction="hide">فهمیدم</button>
                    </div>
                <?php endif; ?>
            </div>
        </header>

        <section class="gs-stagewrap container mx-auto px-2 sm:px-6 pb-10 order-1" aria-label="صفحه بازی">
            <div class="max-w-6xl mx-auto">
                <?php do_action('kmpr_game_slot', $g['id'], 'before_stage'); ?>
                <?php get_template_part('template-parts/games/player', null, array('game' => $g)); ?>
                <?php do_action('kmpr_game_slot', $g['id'], 'after_stage'); ?>
            </div>
        </section>

        <div class="container mx-auto px-4 sm:px-6 pb-16 order-3">
            <div class="gs-grid max-w-6xl mx-auto">
                <div class="gs-col gs-col--main">
                    <?php if ($g['how'] || $g['controls'] || $g['mobile']) : ?>
                        <section class="gs-card gs-o-how" aria-labelledby="how-title">
                            <h2 id="how-title" class="gs-card__t"><?= esc_html(kmpr_game_opt('gs_how_title')); ?></h2>
                            <?php if ($g['how']) : ?>
                                <ol class="gs-steps">
                                    <?php foreach ($g['how'] as $i => $step) : ?><li><b><?= esc_html(kmpr_fa_num($i + 1)); ?></b><span><?= esc_html($step); ?></span></li><?php endforeach; ?>
                                </ol>
                            <?php endif; ?>
                            <?php if ($g['controls']) : ?>
                                <div class="gs-keys gs-only-mouse">
                                    <h3>با کیبورد و ماوس</h3>
                                    <ul><?php foreach ($g['controls'] as $c) : ?><li><kbd dir="auto"><?= esc_html($c['key']); ?></kbd><span><?= esc_html($c['action']); ?></span></li><?php endforeach; ?></ul>
                                </div>
                            <?php endif; ?>
                            <?php if ($g['mobile']) : ?>
                                <div class="gs-keys">
                                    <h3>روی گوشی</h3>
                                    <?php foreach ($g['mobile'] as $m) : ?><p><?= esc_html($m); ?></p><?php endforeach; ?>
                                </div>
                            <?php endif; ?>
                        </section>
                    <?php endif; ?>

                    <div class="gs-o-maker"><?php get_template_part('template-parts/games/maker', null, array('game' => $g)); ?></div>

                    <section class="gs-card gs-o-about" aria-labelledby="about-title">
                        <h2 id="about-title" class="gs-card__t">درباره این بازی</h2>
                        <div class="prose prose-invert max-w-none text-slate-300 leading-8 prose-p:my-3 prose-headings:text-white prose-strong:text-white">
                            <?php the_content(); ?>
                        </div>
                        <?php if ($g['tech'] || $g['github']) : ?>
                            <details class="gs-tech">
                                <summary><?= esc_html(kmpr_game_opt('gs_tech_title')); ?></summary>
                                <?php if ($g['tech']) : ?><p><?= esc_html(implode('، ', $g['tech'])); ?></p><?php endif; ?>
                                <?php if ($g['github']) : ?><a href="<?= esc_url($g['github']); ?>" target="_blank" rel="noopener">مشاهده کد روی گیت‌هاب</a><?php endif; ?>
                            </details>
                        <?php endif; ?>
                    </section>
                    <div class="gs-o-support"><?php do_action('kmpr_game_slot', $g['id'], 'sidebar'); // support card after the scores, not before ?></div>
                </div>

                <aside class="gs-col gs-col--side" aria-label="جدول امتیاز و آمار شما">
                    <div class="gs-o-lb"><?php get_template_part('template-parts/games/leaderboard', null, array('game' => $g)); ?></div>
                    <section class="gs-card gs-o-stats" aria-labelledby="mystats-title" style="--accent: <?= esc_attr($g['accent_hex']); ?>">
                        <div class="flex items-center justify-between gap-3">
                            <h2 id="mystats-title" class="gs-card__t">آمار و دستاوردهای تو</h2>
                            <a href="<?= esc_url(get_post_type_archive_link('game')); ?>#profile" class="inline-flex min-h-11 items-center text-sm font-bold text-secondary hover:underline">پروفایل</a>
                        </div>
                        <div data-player-stats data-engine="<?= esc_attr($g['engine']); ?>" class="min-h-40">
                            <p class="text-sm text-slate-400">در حال بارگذاری آمار…</p>
                        </div>
                    </section>
                </aside>
            </div>
        </div>

        <?php if ($others) : ?>
            <section class="gs-more container mx-auto px-4 sm:px-6 pb-12 order-2 lg:order-4 lg:pb-20" aria-labelledby="more-games-title">
                <svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false">
                    <symbol id="kc-i-play" viewBox="0 0 24 24"><path d="M7 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 7 5.5Z" fill="currentColor"/></symbol>
                    <symbol id="kc-i-cup" viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0V4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
                </svg>
                <div class="max-w-6xl mx-auto">
                    <div class="flex items-center justify-between gap-4 mb-4">
                        <h2 id="more-games-title" class="text-xl sm:text-2xl font-black text-white"><?= esc_html(kmpr_game_opt('gs_more_title')); ?></h2>
                        <a href="<?= esc_url(get_post_type_archive_link('game')); ?>" class="shrink-0 inline-flex items-center min-h-11 px-5 rounded-full bg-white/[0.04] border border-white/10 hover:border-white/30 text-sm font-bold text-slate-100 whitespace-nowrap">همه بازی‌ها</a>
                    </div>
                    <ul class="gs-rail">
                        <?php foreach ($others as $oid) {
                            get_template_part('template-parts/games/kcard', null, array('id' => $oid, 'class' => 'gs-rail__item', 'lazy' => true));
                        } ?>
                    </ul>
                </div>
            </section>
        <?php endif; ?>
    </article>
    <?= kmpr_game_schema(get_the_ID()); // phpcs:ignore WordPress.Security.EscapeOutput -- JSON-LD via wp_json_encode. ?>
<?php endwhile;

get_footer();
