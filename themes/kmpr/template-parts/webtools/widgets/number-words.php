<?php
/**
 * Widget «number-words» — markup for javascript/webtools/number-words.js.
 * One number field + rial / toman / plain switch → the amount in words with one copy button,
 * then the other currency, the ordinal form and the grouped number.
 *
 * @package KMPR
 */

$seg = 'min-h-12 rounded-xl px-3 text-base font-black text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-nw aria-label="عدد به حروف">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-x-8" data-nw-js hidden>
        <div class="grid gap-4">
            <label class="block">
                <span class="mb-2 block text-base font-black text-slate-100">۱. عدد یا مبلغ را بنویس</span>
                <input type="text" inputmode="decimal" class="min-h-16 w-full min-w-0 rounded-2xl border border-white/15 bg-slate-950/70 px-4 text-center text-2xl font-black tracking-wide text-slate-100 outline-none focus:border-amber-400/70" data-nw-in autocomplete="off" placeholder="۲٬۵۰۰٬۰۰۰" aria-describedby="nw-hint">
                <span id="nw-hint" class="mt-2 block text-xs leading-6 text-slate-400">جداکننده‌ی سه‌رقمی خودش اضافه می‌شود. عدد اعشاری را با ممیز بنویس (۱۲٫۵).</span>
            </label>
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="nw-unit-l">۲. واحدش چیست؟</p>
                <div class="grid grid-cols-3 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="nw-unit-l">
                    <button type="button" class="<?= esc_attr($seg); ?>" data-nw-unit="rial" aria-pressed="true">ریال</button>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-nw-unit="toman" aria-pressed="false">تومان</button>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-nw-unit="none" aria-pressed="false">فقط عدد</button>
                </div>
            </div>
        </div>
        <div class="grid min-w-0 gap-4">
            <div class="rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-nw-answer aria-live="polite"></div>
            <ul class="divide-y divide-white/10 rounded-2xl border border-white/10 px-4 empty:hidden" data-nw-extra></ul>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-nw-toast></span></div>
</section>
