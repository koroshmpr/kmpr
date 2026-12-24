<?php
/**
 * Karcade footer (replaces the site footer on game pages, see footer.php).
 * Brand + four link columns; the business offer is one quiet line, not a banner.
 */
$games_url = get_post_type_archive_link('game') ?: home_url('/games/');
$genres    = get_terms(array('taxonomy' => 'game_category', 'hide_empty' => true, 'number' => 4, 'orderby' => 'count', 'order' => 'DESC'));
$blog      = get_term_by('slug', 'web-game-development', 'category');
?>
    <div class="gfoot">
        <div class="gfoot__in">
            <div class="gfoot__brand">
                <a href="<?= esc_url($games_url); ?>" class="gh__brand" aria-label="Karcade، خانه گیم‌سنتر">
                    <?= kmpr_karcade_mark(34); // phpcs:ignore ?>
                    <span class="gh__word" aria-hidden="true">arcade</span>
                </a>
                <p>گیم‌سنتر کوروش محمدپور. همه بازی‌ها را از صفر با جاوااسکریپت ساخته‌ام و بدون نصب در مرورگر اجرا می‌شوند.</p>
                <a href="<?= esc_url(kmpr_request_url()); ?>" class="gfoot__b2b">برای کسب‌وکارتان بازی یا ابزار تعاملی می‌خواهید؟</a>
            </div>
            <nav aria-labelledby="gfoot-games">
                <p id="gfoot-games" class="gfoot__h">بازی‌ها</p>
                <ul>
                    <li><a href="<?= esc_url($games_url); ?>">همه بازی‌ها</a></li>
                    <?php if ($genres && !is_wp_error($genres)) : foreach ($genres as $gt) : ?>
                        <li><a href="<?= esc_url(get_term_link($gt)); ?>"><?= esc_html($gt->name); ?></a></li>
                    <?php endforeach; endif; ?>
                </ul>
            </nav>
            <nav aria-labelledby="gfoot-com">
                <p id="gfoot-com" class="gfoot__h">جامعه</p>
                <ul>
                    <li><a href="<?= esc_url($games_url); ?>#lobby">لابی آنلاین</a></li>
                    <li><a href="<?= esc_url($games_url); ?>#leaders">برترین بازیکن‌ها</a></li>
                    <li><a href="<?= esc_url($games_url); ?>#profile">پروفایل من</a></li>
                    <?php if (kmpr_gsug_on()) : ?><li><a href="<?= esc_url($games_url); ?>#suggest">پیشنهاد بازی تازه</a></li><?php endif; ?>
                    <?php if (function_exists('kmpr_sup_page_on') && kmpr_sup_page_on()) : ?><li><a href="<?= esc_url(kmpr_sup_page_url()); ?>">حمایت از گیم‌سنتر</a></li><?php endif; ?>
                </ul>
            </nav>
            <nav aria-labelledby="gfoot-me">
                <p id="gfoot-me" class="gfoot__h">کوروش محمدپور</p>
                <ul>
                    <li><a href="<?= esc_url(home_url('/')); ?>">سایت اصلی</a></li>
                    <li><a href="<?= esc_url(get_post_type_archive_link('service') ?: home_url('/services/')); ?>">خدمات</a></li>
                    <li><a href="<?= esc_url($blog && !is_wp_error($blog) ? get_term_link($blog) : home_url('/blog/')); ?>">مقاله‌های بازی‌سازی</a></li>
                </ul>
            </nav>
            <div class="gfoot__copy">
                <span>© <?= esc_html(shamsi_date('Y', time())); ?> Karcade، کوروش محمدپور</span>
                <span>برای بازی هیچ اطلاعات شخصی ذخیره نمی‌شود.</span>
            </div>
        </div>
    </div>
