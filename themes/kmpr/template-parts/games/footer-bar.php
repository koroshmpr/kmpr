<?php
/**
 * End of every Karcade page (replaces the site footer, see footer.php): the support band, then what we want a player to do
 * next — play online with friends, the parts of the game center, the maker's work — and the genres.
 *
 * @package KMPR
 */
$games_url = get_post_type_archive_link('game') ?: home_url('/games/');
$genres    = get_terms(array('taxonomy' => 'game_category', 'hide_empty' => true, 'orderby' => 'count', 'order' => 'DESC'));
$blog      = get_term_by('slug', 'web-game-development', 'category');
$sup_page  = function_exists('kmpr_sup_page_on') && kmpr_sup_page_on();
// Best known games for two and more people; one that is off or renamed simply leaves the list.
$with      = get_posts(array('post_type' => 'game', 'post_name__in' => array('hokm', 'pasur', 'takhte', 'mench'), 'orderby' => 'post_name__in', 'numberposts' => 4, 'suppress_filters' => false));

if (kmpr_am_support_on() && !kmpr_is_support_page()) {
    kmpr_am_render_support_band();
}
?>
    <div class="gfoot">
        <div class="gfoot__in">
            <div class="gfoot__brand">
                <a href="<?= esc_url($games_url); ?>" class="gh__brand" aria-label="Karcade، خانه گیم‌سنتر">
                    <?= kmpr_karcade_mark(34); // phpcs:ignore ?>
                    <span class="gh__word" aria-hidden="true">arcade</span>
                </a>
                <p>بازی‌های فارسی رایگان، بدون نصب و در همین مرورگر. همه را کوروش محمدپور از صفر ساخته است.</p>
                <a class="gfoot__ig" href="<?= esc_url(KMPR_KARCADE_INSTAGRAM); ?>" target="_blank" rel="noopener"><?= kmpr_instagram_icon(22); // phpcs:ignore ?><span>بازی تازه را اول در اینستاگرام ببین</span></a>
            </div>
            <nav aria-labelledby="gfoot-with">
                <p id="gfoot-with" class="gfoot__h">با دوستانت بازی کن</p>
                <ul>
                    <li><a href="<?= esc_url($games_url); ?>#lobby">لابی آنلاین</a></li>
                    <?php foreach ($with as $p) : ?><li><a href="<?= esc_url(get_permalink($p)); ?>"><?= esc_html(get_the_title($p)); ?></a></li><?php endforeach; ?>
                </ul>
            </nav>
            <nav aria-labelledby="gfoot-com">
                <p id="gfoot-com" class="gfoot__h">گیم‌سنتر</p>
                <ul>
                    <li><a href="<?= esc_url($games_url); ?>">همه بازی‌ها</a></li>
                    <li><a href="<?= esc_url(kmpr_ranks_url()); ?>">برترین بازیکن‌ها</a></li>
                    <li><a href="<?= esc_url(kmpr_me_url()); ?>">پروفایل من</a></li>
                    <?php if (kmpr_gsug_on()) : ?><li><a href="<?= esc_url($games_url); ?>#suggest">پیشنهاد بازی تازه</a></li><?php endif; ?>
                    <?php if ($sup_page) : ?><li><a href="<?= esc_url(kmpr_sup_page_url()); ?>">حمایت از گیم‌سنتر</a></li><?php endif; ?>
                </ul>
            </nav>
            <nav class="gfoot__me" aria-labelledby="gfoot-me">
                <p id="gfoot-me" class="gfoot__h">کوروش محمدپور</p>
                <ul>
                    <li><a href="<?= esc_url(kmpr_request_url()); ?>" class="gfoot__b2b">ساخت بازی برای برند تو</a></li>
                    <li><a href="<?= esc_url(home_url('/')); ?>">سایت اصلی</a></li>
                    <li><a href="<?= esc_url(get_post_type_archive_link('services') ?: home_url('/services/')); ?>">خدمات</a></li>
                    <li><a href="<?= esc_url($blog && !is_wp_error($blog) ? get_term_link($blog) : home_url('/blog/')); ?>">مقاله‌های بازی‌سازی</a></li>
                </ul>
            </nav>
            <?php if ($genres && !is_wp_error($genres)) : ?>
                <nav class="gfoot__genres" aria-labelledby="gfoot-gen">
                    <p id="gfoot-gen" class="gfoot__h">نوع بازی</p>
                    <ul><?php foreach ($genres as $gt) : ?><li><a href="<?= esc_url(get_term_link($gt)); ?>"><?= esc_html($gt->name); ?></a></li><?php endforeach; ?></ul>
                </nav>
            <?php endif; ?>
            <div class="gfoot__copy">
                <span>© <?= esc_html(shamsi_date('Y', time())); ?> Karcade</span>
                <a href="<?= esc_url(get_privacy_policy_url() ?: home_url('/privacy-policy/')); ?>">حریم خصوصی</a>
            </div>
        </div>
    </div>
