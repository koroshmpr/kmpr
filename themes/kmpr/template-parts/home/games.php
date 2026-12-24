<?php
/**
 * Home — Game Center teaser (arcade strip). Copy in «صفحه اصلی › بازی‌ها».
 * Pure HTML/CSS: the games JS bundle is NOT loaded on the home page.
 */
if (!post_type_exists('game') || kmpr_field('home_games_hide', false)) {
    return;
}
$ids = array_slice(array_filter(array_map('intval', (array) kmpr_field('home_games_items', array()))), 0, 6);
if (!$ids) {
    $all      = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => 20, 'orderby' => array('menu_order' => 'ASC', 'date' => 'DESC'), 'fields' => 'ids', 'no_found_rows' => true));
    $featured = array_values(array_filter($all, fn($id) => kmpr_game_meta($id, 'game_is_featured', false)));
    $ids      = array_slice(array_values(array_unique(array_merge($featured, $all))), 0, 6);
}
if (!$ids) {
    return;
}
$games_url = get_post_type_archive_link('game') ?: home_url('/games/');
$count     = (int) wp_count_posts('game')->publish;

// Film of real gameplay (public/video/karcade.mp4) with links to the games it shows: slug → seconds on screen.
$film   = !kmpr_field('home_games_film_hide', false) && is_file(KMPR_DIR . '/public/video/karcade.mp4');
$scenes = array();
if ($film) {
    $times = array('hokm' => '4-8', 'takhte' => '8-12', 'dor' => '12-16', 'tehran-taxi' => '16-20', 'penalty' => '20-21', 'haft-sang' => '21-22', 'piano' => '28-42.5');
    $posts = get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'post_name__in' => array_keys($times), 'posts_per_page' => count($times), 'orderby' => 'post_name__in', 'no_found_rows' => true));
    foreach ($posts as $p) {
        $scenes[] = array('title' => get_the_title($p), 'url' => get_permalink($p), 't' => $times[$p->post_name]);
    }
}
?>
<section class="py-16 lg:py-24" aria-labelledby="home-games-title">
    <div class="container mx-auto px-4 sm:px-6">
        <div class="hg px-5 py-8 sm:p-10 lg:p-12" data-aos="fade-up">
            <div class="hg__dots" aria-hidden="true"></div>
            <div class="<?= $film ? 'hg-film' : ''; ?> mb-8 lg:mb-12">
                <div class="max-w-2xl">
                    <span class="inline-flex items-center gap-2 text-xs font-black text-secondary"><span class="w-6 h-px bg-secondary"></span><?= esc_html(kmpr_field('home_games_kicker')); ?></span>
                    <h2 id="home-games-title" class="mt-3 text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-snug"><?= esc_html(kmpr_field('home_games_title')); ?></h2>
                    <p class="mt-4 text-sm sm:text-base text-slate-300 leading-8"><?= esc_html(kmpr_field('home_games_text')); ?></p>
                </div>
                <?php if ($film) {
                    get_template_part('template-parts/home/games-video');
                } ?>
                <div class="hg-film__cta">
                    <?php if ($film && $scenes) { ?>
                        <div class="kf-now" data-kf-now>
                            <p class="text-sm font-bold text-slate-300">در این فیلم، روی هر کدام بزن و بازی کن:</p>
                            <ul>
                                <?php foreach ($scenes as $sc) { ?>
                                    <li><a href="<?= esc_url($sc['url']); ?>" data-t="<?= esc_attr($sc['t']); ?>"><?= esc_html($sc['title']); ?></a></li>
                                <?php } ?>
                            </ul>
                        </div>
                    <?php } ?>
                    <div class="flex flex-col sm:flex-row sm:items-center gap-x-5 gap-y-3 <?= $film ? '' : 'mt-6'; ?>">
                        <a href="<?= esc_url($games_url); ?>" class="inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-lg font-black whitespace-nowrap shadow-[0_10px_40px_-10px] shadow-secondary/60 transition-colors" data-magnetic>
                            <svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 7h10a5 5 0 0 1 4.9 6l-.8 4a2.6 2.6 0 0 1-4.4 1.3L14.8 16H9.2l-1.9 2.3A2.6 2.6 0 0 1 2.9 17l-.8-4A5 5 0 0 1 7 7Zm0 3v1.25H5.75v1.5H7V14h1.5v-1.25h1.25v-1.5H8.5V10H7Zm9.25.25a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm2 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"/></svg>
                            <?= esc_html(kmpr_field('home_games_btn')); ?>
                        </a>
                        <span class="text-sm text-slate-300 text-center whitespace-nowrap"><?= esc_html(kmpr_fa_num($count)); ?> بازی رایگان، بدون نصب</span>
                    </div>
                </div>
            </div>
            <ul class="hg-rail" aria-label="بازی‌های منتخب">
                <?php foreach ($ids as $id) {
                    // Same card as the Game Center (glossy app icon, accent glow, «بازی کن») so both places feel like one product.
                    get_template_part('template-parts/games/tile', null, array('id' => $id, 'class' => 'hg-rail__item', 'best' => false));
                } ?>
            </ul>
        </div>
    </div>
</section>
