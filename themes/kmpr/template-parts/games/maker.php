<?php
/**
 * «از سازنده» — who made the game + a direct line to the maker (bug / idea / thanks). One card per game page.
 * The form opens in a dialog handled by javascript/games/lib/feedback.js. Hidden when gs_feedback_on is off.
 *
 * @var array $args ['game' => kmpr_game_data()]
 */
$g = $args['game'] ?? null;
if (!$g || !function_exists('kmpr_gfb_on') || !kmpr_gfb_on()) {
    return;
}
?>
<section class="gs-card gs-maker" aria-labelledby="maker-title">
    <h2 id="maker-title" class="gs-card__t">حرفی با سازنده داری؟</h2>
    <p class="gs-card__p">این بازی را خودم، کوروش محمدپور، ساخته‌ام و پیام‌ها را خودم می‌خوانم. اگر جایی گیر کرد یا ایده‌ای داری، همین‌جا بنویس.</p>
    <div class="gs-maker__row">
        <button type="button" class="gs-chipbtn" data-feedback="bug"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="7" y="7" width="10" height="13" rx="5"/><path d="M9 7a3 3 0 0 1 6 0M12 11v9M3 13h4M17 13h4M4 8l3 2M20 8l-3 2"/></svg>مشکلی دیدم</button>
        <button type="button" class="gs-chipbtn" data-feedback="idea"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/></svg>ایده دارم</button>
        <button type="button" class="gs-chipbtn" data-feedback="love"><svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/></svg>نظرم را بگویم</button>
    </div>
    <a class="gs-maker__biz" href="<?= esc_url(kmpr_request_url()); ?>">برای کسب‌وکارت بازی اختصاصی می‌خواهی؟ سفارش بده</a>
</section>
