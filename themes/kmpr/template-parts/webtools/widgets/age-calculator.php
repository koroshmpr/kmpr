<?php
/**
 * Widget «age-calculator» — markup for javascript/webtools/age-calculator.js.
 * Main path: birth date → exact age (one big answer + copy). Below, plain facts (next birthday, days lived, …)
 * and three everyday questions in closed rows: age gap with someone else, «if at N years old…», age on a date.
 * Nothing is stored or sent anywhere.
 *
 * @package KMPR
 */

$seg   = 'min-h-12 rounded-xl px-3 text-base font-black text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$field = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-lg text-slate-100 outline-none focus:border-amber-400/70';
$small = 'min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-base text-slate-100 outline-none focus:border-amber-400/70';
$sum   = 'flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-base font-bold text-slate-100 hover:text-amber-200 [&::-webkit-details-marker]:hidden';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
$date  = function ($key) use ($small) {
    return '<div class="grid grid-cols-[4.5rem_minmax(0,1fr)_5.5rem] gap-2" data-ag-date="' . esc_attr($key) . '">'
        . '<select class="' . esc_attr($small) . '" data-p="d" aria-label="روز"></select>'
        . '<select class="' . esc_attr($small) . '" data-p="m" aria-label="ماه"></select>'
        . '<input type="text" inputmode="numeric" maxlength="4" class="' . esc_attr($small) . ' text-center" data-p="y" aria-label="سال" placeholder="سال" autocomplete="off">'
        . '</div>';
};
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-ag aria-label="محاسبه سن">
    <noscript><p class="text-slate-300">برای محاسبه سن، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-x-8" data-ag-js hidden>

        <div class="grid gap-4">
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="ag-cal-l">۱. تاریخ تولدت شمسی است یا میلادی؟</p>
                <div class="grid grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="ag-cal-l">
                    <button type="button" class="<?= esc_attr($seg); ?>" data-ag-cal="j" aria-pressed="true">شمسی</button>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-ag-cal="g" aria-pressed="false">میلادی</button>
                </div>
            </div>
            <div>
                <p class="mb-2 text-base font-black text-slate-100">۲. روز، ماه و سال تولدت</p>
                <div class="grid grid-cols-[4.75rem_minmax(0,1fr)_6rem] gap-2" data-ag-date="birth">
                    <select class="<?= esc_attr($field); ?>" data-p="d" aria-label="روز تولد"></select>
                    <select class="<?= esc_attr($field); ?>" data-p="m" aria-label="ماه تولد"></select>
                    <input type="text" inputmode="numeric" maxlength="4" class="<?= esc_attr($field); ?> text-center" data-p="y" aria-label="سال تولد" placeholder="سال" autocomplete="off">
                </div>
                <p class="mt-2 hidden text-sm text-rose-300" data-ag-err role="alert"></p>
            </div>
        </div>

        <div class="grid min-w-0 gap-4">
            <div class="rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-ag-answer aria-live="polite"></div>
            <ul class="hidden divide-y divide-white/10 rounded-2xl border border-white/10 px-4" data-ag-facts></ul>

            <div class="hidden divide-y divide-white/10 border-y border-white/10" data-ag-more>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>اختلاف سنم با همسر، دوست یا هر کس دیگر</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-5">
                        <label class="block"><span class="mb-1 block text-sm text-slate-300">اسمش (اختیاری)</span><input type="text" class="<?= esc_attr($small); ?>" data-ag-name placeholder="مثلاً سارا" maxlength="30" autocomplete="off"></label>
                        <div><span class="mb-1 block text-sm text-slate-300">تاریخ تولدش</span><?= $date('other'); // phpcs:ignore -- escaped inside ?></div>
                        <div class="text-base leading-8 text-slate-200" data-ag-out="other" aria-live="polite"></div>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>اگر در فلان سن… (مثلاً بچه‌دار شدن در ۱۷ سالگی)</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-5">
                        <label class="flex flex-wrap items-center gap-3 text-base text-slate-200">اگر در
                            <input type="text" inputmode="numeric" maxlength="3" value="۱۷" class="min-h-12 w-20 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-base text-slate-100 outline-none focus:border-amber-400/70" data-ag-n aria-label="سن">
                            سالگی…</label>
                        <div class="text-base leading-8 text-slate-200" data-ag-out="n" aria-live="polite"></div>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>سنم در یک تاریخ مشخص (برای ثبت‌نام، استخدام، بیمه)</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-5">
                        <div><span class="mb-1 block text-sm text-slate-300">کدام تاریخ؟</span><?= $date('on'); // phpcs:ignore -- escaped inside ?></div>
                        <div class="text-base leading-8 text-slate-200" data-ag-out="on" aria-live="polite"></div>
                    </div>
                </details>
            </div>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-ag-toast></span></div>
</section>
