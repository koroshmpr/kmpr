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
    <div class="kc-ask__b" data-ask-stage data-mode="">
        <h2 id="kc-ask-t">بازی بعدی را تو بگو</h2>
        <p>اسمش را بنویس؛ همه پیشنهادها را خودم می‌خوانم و بازی‌های بعدی را از بینشان می‌سازم.</p>
        <?php /* the card shows what is being typed; «بیبو» walks on its top edge (lib/ask-stage.js) */ ?>
        <div class="kc-ask__stage">
            <div class="kc-ask__track">
                <span class="kc-parade__say" data-ask-say aria-hidden="true" hidden></span>
                <button type="button" class="kc-ask__bibo" data-ask-bibo tabindex="-1" aria-label="بیبو، شخصیت گیم‌سنتر"><span class="kc-px" data-face="front" aria-hidden="true"><svg class="is-a" viewBox="0 0 10 10"><use href="#kc-gapo-a"/></svg><svg class="is-b" viewBox="0 0 10 10"><use href="#kc-gapo-b"/></svg><svg class="is-c" viewBox="0 0 10 10"><use href="#kc-gapo-c"/></svg><svg class="is-d" viewBox="0 0 10 10"><use href="#kc-gapo-d"/></svg><svg class="is-e" viewBox="0 0 10 10"><use href="#kc-gapo-e"/></svg></span><b data-ask-loot aria-hidden="true" hidden></b></button>
            </div>
            <div class="kc-ask__card is-empty" data-ask-card aria-hidden="true"><b data-ask-name>اسمش با تو</b><span data-ask-how>چندنفره؟</span></div>
        </div>
    </div>
    <form class="fbx-form kc-ask__f" novalidate data-suggest>
        <label class="fbx-l"><span>اسم بازی یا ایده‌ات</span><input name="title" maxlength="80" autocomplete="off" placeholder="مثلاً: اتل متل، دبرنا، مار و پله"></label>
        <fieldset class="fbx-kinds">
            <legend>چطور بازی شود؟ (اختیاری)</legend>
            <?php foreach (kmpr_gsug_modes() as $k => $l) : ?><label><input type="radio" name="mode" value="<?= esc_attr($k); ?>"><span><?= esc_html($l); ?></span></label><?php endforeach; ?>
        </fieldset>
        <details class="kc-ask__more">
        <summary>توضیح بیشتر و راه تماس (اختیاری)</summary>
        <label class="fbx-l"><span>توضیح</span><textarea name="text" rows="3" maxlength="1200" placeholder="چطور بازی می‌شود؟ کجا دیده‌ای؟"></textarea></label>
        <label class="fbx-l"><span>اگر می‌خواهی خبرت کنم: موبایل، ایمیل یا آیدی تلگرام</span><input name="contact" maxlength="80" autocomplete="off" dir="auto"></label>
        </details>
        <input type="text" name="website" tabindex="-1" autocomplete="off" class="game-hp" aria-hidden="true">
        <div class="fbx-end"><button type="submit" class="kc-btn kc-btn--p">فرستادن پیشنهاد</button><p class="fbx-say" role="status" aria-live="polite" data-say></p></div>
    </form>
</section>
