<?php
/**
 * /games/support/ — why support, the owner's goal with its progress, and the people who helped (inc/arcade-support.php).
 *
 * @package KMPR
 */

get_header();
$o      = kmpr_sup_opts();
$names  = kmpr_sup_names();
$uses   = function_exists('kmpr_lines') ? kmpr_lines(kmpr_am_opt('am_support_uses')) : array();
$pct    = $o['target'] > 0 ? min(100, (int) floor($o['raised'] / $o['target'] * 100)) : 0;
$qr     = kmpr_am_support_qr_id();
$ext    = ' target="_blank" rel="noopener nofollow" data-am-go="sup"';
$games  = get_post_type_archive_link('game');
?>
<div class="kc ks">
    <div class="kc-wrap ks__in">
        <header class="ks__hero" data-am="sup" data-am-s="page">
            <div>
                <h1>حمایت از گیم‌سنتر</h1>
                <p class="ks__lead"><?= esc_html(kmpr_am_opt('am_support_text')); ?></p>
                <p class="kc-sup__thanks" data-am-thanks role="status" hidden><?= esc_html(kmpr_am_opt('am_support_thanks')); ?></p>
                <div class="ks__cta">
                    <a class="kc-btn kc-btn--p" href="<?= esc_url(kmpr_am_support_url()); ?>"<?= $ext; // phpcs:ignore ?>><?= kmpr_am_icon('coffee', 20); // phpcs:ignore ?><span>حمایت با یک قهوه</span></a>
                    <a class="kc-btn kc-btn--g" href="<?= esc_url($games); ?>">برگشت به بازی‌ها</a>
                </div>
            </div>
            <?php if ($qr) : ?>
                <figure class="ks__qr">
                    <?= wp_get_attachment_image($qr, 'full', false, array('width' => 148, 'height' => 148, 'decoding' => 'async', 'sizes' => '148px', 'alt' => 'کد QR صفحه حمایت')); ?>
                    <figcaption>با دوربین گوشی اسکن کن</figcaption>
                </figure>
            <?php endif; ?>
        </header>

        <?php if ($o['title'] !== '') : ?>
            <section class="ks__box ks__goal" aria-labelledby="ks-goal">
                <h2 id="ks-goal"><?= esc_html($o['title']); ?></h2>
                <?php if ($o['text'] !== '') : ?><p><?= nl2br(esc_html($o['text'])); ?></p><?php endif; ?>
                <?php if ($o['target'] > 0) : ?>
                    <div class="ks__bar" role="progressbar" aria-labelledby="ks-goal" aria-valuemin="0" aria-valuemax="100" aria-valuenow="<?= (int) $pct; ?>"><i style="width:<?= (int) $pct; ?>%"></i></div>
                    <p class="ks__sum"><b><?= esc_html(kmpr_am_num($o['raised'])); ?></b> از <?= esc_html(kmpr_am_num($o['target'])); ?> تومان<span><?= esc_html(kmpr_fa_num($pct)); ?>٪</span></p>
                <?php endif; ?>
            </section>
        <?php endif; ?>

        <div class="ks__two">
            <section class="ks__box" aria-labelledby="ks-names">
                <h2 id="ks-names">حامی‌ها</h2>
                <?php if ($names) : ?>
                    <ul class="ks__names">
                        <?php foreach ($names as $n) : ?>
                            <li><span class="ks__av" aria-hidden="true"><?= esc_html(mb_substr($n['name'], 0, 1)); ?></span><span><b><?= esc_html($n['name']); ?></b><?php if ($n['note'] !== '') : ?><small><?= esc_html($n['note']); ?></small><?php endif; ?></span></li>
                        <?php endforeach; ?>
                    </ul>
                <?php else : ?>
                    <p>این صندلی‌ها منتظر اسم حامی‌ها هستند. اولی می‌تواند تو باشی.</p>
                    <div class="ks__seats">
                        <a href="<?= esc_url(kmpr_am_support_url()); ?>"<?= $ext; // phpcs:ignore ?> aria-label="اولین حامی باش"><?= kmpr_am_icon('coffee', 24); // phpcs:ignore ?></a>
                        <?php for ($i = 0; $i < 7; $i++) : ?><i style="--i:<?= (int) $i; ?>" aria-hidden="true"></i><?php endfor; ?>
                    </div>
                    <ol class="ks__how">
                        <li>یک قهوه مهمان کن و اسمت را در پیام حمایت بنویس.</li>
                        <li>اسمت را همین‌جا اضافه می‌کنم؛ اگر نخواهی، ناشناس می‌ماند.</li>
                    </ol>
                <?php endif; ?>
            </section>
            <?php if ($uses) : ?>
                <section class="ks__box" aria-labelledby="ks-uses">
                    <h2 id="ks-uses">حمایت تو صرف چه می‌شود؟</h2>
                    <ul class="ks__uses"><?php foreach ($uses as $u) : ?><li><?= kmpr_am_icon('check', 18); // phpcs:ignore ?><span><?= esc_html($u); ?></span></li><?php endforeach; ?></ul>
                </section>
            <?php endif; ?>
        </div>

        <p class="ks__ig">پول لازم نیست؛ دنبال کردن و معرفی کردن هم حمایت است. <a href="<?= esc_url(KMPR_KARCADE_INSTAGRAM); ?>" target="_blank" rel="noopener"><?= kmpr_instagram_icon(20); // phpcs:ignore ?>اینستاگرام Karcade</a></p>

        <?php $new = get_posts(array('post_type' => 'game', 'numberposts' => 6, 'orderby' => 'date', 'order' => 'DESC')); ?>
        <?php if ($new) : ?>
            <section class="ks__box" style="margin-top:1rem" aria-labelledby="ks-made">
                <h2 id="ks-made">تازه‌ترین بازی‌هایی که ساخته شد</h2>
                <div class="ks__made">
                    <?php foreach ($new as $g) : $src = kmpr_game_shot_url($g->ID, 'poster'); if (!$src) { continue; } ?>
                        <a href="<?= esc_url(get_permalink($g)); ?>"><img src="<?= esc_url($src); ?>" width="320" height="200" loading="lazy" decoding="async" alt="<?= esc_attr(get_the_title($g)); ?>"></a>
                    <?php endforeach; ?>
                </div>
            </section>
        <?php endif; ?>
    </div>
</div>
<?php
get_footer();
