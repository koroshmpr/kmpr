<?php
/**
 * «امتیاز، انتقاد و پیشنهاد» — stars + an open message form to the maker. One card per game page (#feedback).
 * Behaviour: javascript/games/lib/feedback.js. Each half has its own switch (gs_rating_on, gs_feedback_on).
 *
 * @var array $args ['game' => kmpr_game_data()]
 */
$g      = $args['game'] ?? null;
$stars  = $g && kmpr_gr_on();
$form   = $g && kmpr_gfb_on();
if (!$stars && !$form) {
    return;
}
$r     = kmpr_game_rating($g['id']);
$star  = '<svg width="30" height="30" class="shrink-0" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.5 1.2 6.4L12 17.3l-5.7 3.1 1.2-6.4L2.800 9.500l6.400-.8Z"/></svg>';
$kinds = array(
    'idea' => array('پیشنهاد', 'چه چیزی به این بازی اضافه شود یا بهتر شود؟'),
    'crit' => array('انتقاد', 'از چه چیزی خوشت نیامد؟ راحت بگو.'),
    'bug'  => array('مشکل فنی', 'چه شد و کجای بازی؟ مثلاً: بعد از مرحله ۳ دکمه پرش کار نکرد'),
    'love' => array('تعریف', 'از چه چیزی خوشت آمد؟'),
);
?>
<section class="gs-card fbx" id="feedback" aria-labelledby="fbx-title" data-fbx data-game="<?= (int) $g['id']; ?>" data-title="<?= esc_attr($g['title']); ?>">
    <h2 id="fbx-title" class="gs-card__t"><?= $stars ? ($form ? 'امتیاز، انتقاد و پیشنهاد' : 'امتیاز تو به این بازی') : 'انتقاد و پیشنهاد'; ?></h2>
    <?php if ($stars) : ?>
        <div class="fbx-rate" data-rate>
            <div class="fbx-rate__pick">
                <p class="fbx-rate__q" id="fbx-q" data-rate-q>به «<?= esc_html($g['title']); ?>» چند می‌دهی؟</p>
                <div class="fbx-stars" role="group" aria-labelledby="fbx-q">
                    <?php for ($i = 1; $i <= 5; $i++) : ?><button type="button" data-star="<?= (int) $i; ?>" aria-pressed="false" aria-label="<?= esc_attr(kmpr_fa_num($i)); ?> ستاره از ۵"><?= $star; // phpcs:ignore ?><small aria-hidden="true"><?= esc_html(kmpr_fa_num($i) . (1 === $i ? ' بد' : (5 === $i ? ' عالی' : ''))); ?></small></button><?php endfor; ?>
                </div>
            </div>
            <p class="fbx-rate__avg" data-rate-avg<?= $r['show'] ? '' : ' hidden'; ?>><b data-rate-v><?= esc_html(kmpr_fa_num(number_format($r['avg'], 1, '٫', ''))); ?></b><span>از <span data-rate-n><?= esc_html(kmpr_fa_num($r['n'])); ?></span> امتیاز</span></p>
        </div>
        <p class="fbx-say" role="status" aria-live="polite" data-rate-say></p>
        <?php if (kmpr_am_support_on()) : // after 4 or 5 stars (arcade-monetize.js) ?><p class="fbx-cof" data-rate-cof data-am="sup" data-am-s="rate" hidden><a href="<?= esc_url(kmpr_am_support_url()); ?>" target="_blank" rel="noopener nofollow" data-am-go="sup"><?= kmpr_am_icon('coffee', 20); // phpcs:ignore ?>خوشت آمد؟ یک قهوه مهمان کن</a></p><?php endif; ?>
    <?php endif; ?>
    <?php if ($form) : ?>
        <form class="fbx-form" novalidate data-fb-form>
            <p class="gs-card__p">این بازی را خودم، کوروش محمدپور، ساخته‌ام و همه پیام‌ها را خودم می‌خوانم.</p>
            <fieldset class="fbx-kinds">
                <legend class="sr-only">نوع پیام</legend>
                <?php foreach ($kinds as $k => $v) : ?><label><input type="radio" name="kind" value="<?= esc_attr($k); ?>" data-ph="<?= esc_attr($v[1]); ?>"<?= $k === 'idea' ? ' checked' : ''; ?>><span><?= esc_html($v[0]); ?></span></label><?php endforeach; ?>
            </fieldset>
            <label class="fbx-l"><span class="sr-only">متن پیام</span><textarea name="text" rows="3" maxlength="1200" placeholder="<?= esc_attr($kinds['idea'][1]); ?>"></textarea></label>
            <label class="fbx-l"><span>اگر جواب می‌خواهی: موبایل، ایمیل یا آیدی تلگرام (اختیاری)</span><input name="contact" maxlength="80" autocomplete="off" dir="auto"></label>
            <input type="text" name="website" tabindex="-1" autocomplete="off" class="game-hp" aria-hidden="true">
            <div class="fbx-end"><button type="submit" class="kc-btn kc-btn--p">فرستادن پیام</button><p class="fbx-say" role="status" aria-live="polite" data-say></p></div>
        </form>
    <?php endif; ?>
    <a class="gs-maker__biz" href="<?= esc_url(kmpr_request_url()); ?>">برای کسب‌وکارت بازی اختصاصی می‌خواهی؟ سفارش بده</a>
</section>
