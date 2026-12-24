<?php
/**
 * «چه بازی‌ای بسازم؟» — players ask for a new game (hub + genre pages, #suggest). Switch gs_suggest_on.
 * Behaviour: javascript/games/lib/feedback.js; stored as game_feedback of kind «game».
 */
if (!kmpr_gsug_on()) {
    return;
}
?>
<section class="kc-sec kc-ask" id="suggest" aria-labelledby="kc-ask-t">
    <div class="kc-ask__b">
        <h2 id="kc-ask-t">بازی بعدی را تو بگو</h2>
        <p>بازی‌ای هست که دوست داری اینجا باشد؟ اسمش را بنویس؛ همه پیشنهادها را خودم می‌خوانم و برای ساخت بازی‌های بعدی از آن‌ها کمک می‌گیرم.</p>
    </div>
    <form class="fbx-form kc-ask__f" novalidate data-suggest>
        <label class="fbx-l"><span>اسم بازی یا ایده‌ات</span><input name="title" maxlength="80" autocomplete="off" placeholder="مثلاً: اتل متل، دبرنا، مار و پله"></label>
        <fieldset class="fbx-kinds">
            <legend>چطور بازی شود؟ (اختیاری)</legend>
            <?php foreach (kmpr_gsug_modes() as $k => $l) : ?><label><input type="radio" name="mode" value="<?= esc_attr($k); ?>"><span><?= esc_html($l); ?></span></label><?php endforeach; ?>
        </fieldset>
        <label class="fbx-l"><span>توضیح (اختیاری)</span><textarea name="text" rows="3" maxlength="1200" placeholder="چطور بازی می‌شود؟ کجا دیده‌ای؟"></textarea></label>
        <label class="fbx-l"><span>اگر می‌خواهی خبرت کنم: موبایل، ایمیل یا آیدی تلگرام (اختیاری)</span><input name="contact" maxlength="80" autocomplete="off" dir="auto"></label>
        <input type="text" name="website" tabindex="-1" autocomplete="off" class="game-hp" aria-hidden="true">
        <div class="fbx-end"><button type="submit" class="kc-btn kc-btn--p">فرستادن پیشنهاد</button><p class="fbx-say" role="status" aria-live="polite" data-say></p></div>
    </form>
</section>
