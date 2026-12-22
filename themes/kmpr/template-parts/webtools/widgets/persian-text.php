<?php
/**
 * Widget «persian-text» — markup for javascript/webtools/persian-text.js.
 * Paste text → live word/character counts → one button fixes it (Arabic ی/ک, half-spaces, spaces around
 * punctuation, Persian punctuation and digits) → copy. A second button fixes text typed with the wrong keyboard
 * language. Which fixes run is in a closed «what gets fixed» row. Nothing leaves the browser.
 *
 * @package KMPR
 */

$sum  = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-slate-200 hover:text-white [&::-webkit-details-marker]:hidden';
$plus = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
$opts = array(
    'yk'     => array('ی و ک عربی را فارسی کن (ي ← ی، ك ← ک)', true),
    'zwnj'   => array('نیم‌فاصله بگذار (می‌روم، کتاب‌ها، بزرگ‌تر، خانه‌ام)', true),
    'space'  => array('فاصله‌های اضافه و فاصله‌ی قبل و بعد از علامت‌ها را درست کن', true),
    'punct'  => array('علامت‌های انگلیسی را فارسی کن (, ? ; ← ، ؟ ؛)', true),
    'digits' => array('عددهای انگلیسی را فارسی کن (123 ← ۱۲۳)', true),
);
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-pt aria-label="درست کردن متن فارسی">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid gap-4" data-pt-js hidden>
        <label class="block">
            <span class="mb-2 block text-base font-black text-slate-100">متنت را اینجا بچسبان یا بنویس</span>
            <textarea rows="9" class="w-full rounded-2xl border border-white/15 bg-slate-950/70 p-4 text-base leading-8 text-slate-100 outline-none focus:border-amber-400/70" data-pt-text dir="auto" placeholder="مثلاً: ما مي خواهيم كتاب ها را بخوانيم ,اما وقت نداريم ."></textarea>
        </label>

        <p class="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300" data-pt-stats aria-live="polite"></p>

        <div class="flex flex-wrap gap-2">
            <button type="button" class="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 hover:bg-amber-300" data-pt-fix>درست کن</button>
            <button type="button" class="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-2xl border border-white/15 px-5 text-base font-bold text-slate-100 hover:bg-white/5" data-pt-copy>
                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>کپی متن</button>
            <button type="button" class="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-2xl px-4 text-sm font-bold text-slate-400 hover:text-slate-200" data-pt-undo hidden>برگرداندن متن قبلی</button>
        </div>
        <p class="hidden rounded-2xl border border-amber-400/30 bg-slate-950/60 p-4 text-base leading-7 text-slate-100" data-pt-msg role="status"></p>

        <div class="divide-y divide-white/10 border-y border-white/10">
            <details class="group">
                <summary class="<?= esc_attr($sum); ?>"><span>با کیبورد اشتباه تایپ کرده‌ای؟ (مثلاً sghl به‌جای سلام)</span><?= $plus; // phpcs:ignore ?></summary>
                <div class="pb-4 text-sm leading-7 text-slate-300">
                    <p>اگر یادت رفته زبان کیبورد را عوض کنی، این دکمه حروف را به زبان درست برمی‌گرداند. اگر بیشتر متن انگلیسی باشد به فارسی تبدیل می‌شود و برعکس.</p>
                    <button type="button" class="mt-3 inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border border-white/15 px-4 text-sm font-bold text-slate-100 hover:bg-white/5" data-pt-kbd>زبان حروف را عوض کن</button>
                </div>
            </details>
            <details class="group">
                <summary class="<?= esc_attr($sum); ?>"><span>«درست کن» چه چیزهایی را درست می‌کند؟</span><?= $plus; // phpcs:ignore ?></summary>
                <div class="grid gap-2 pb-4">
                    <?php foreach ($opts as $k => $o) : ?>
                        <label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-slate-200">
                            <input type="checkbox" class="size-5 shrink-0 accent-amber-400" data-pt-opt="<?= esc_attr($k); ?>"<?= $o[1] ? ' checked' : ''; ?>>
                            <span><?= esc_html($o[0]); ?></span>
                        </label>
                    <?php endforeach; ?>
                </div>
            </details>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-pt-toast></span></div>
</section>
