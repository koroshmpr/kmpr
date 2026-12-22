<?php
/**
 * Widget «date-converter» — markup for javascript/webtools/date-converter.js (built to public/js/webtools/).
 *
 * Built for non-technical visitors: one question (which calendar is your date), day/month/year pickers,
 * ONE big answer with one copy button, a second calendar below it, four plain facts. Everything else
 * (other ways to write the date, Hijri ±1 day, many dates at once) sits in closed «more» sections.
 * Server side prints today's date, so the page is useful (and indexable) before JS runs.
 *
 * Included from template-parts/webtools/single.php ($t = the tool item).
 *
 * @package KMPR
 */

list($jy, $jm, $jd, $now) = kmpr_wt_today();
$hijri = kmpr_wt_hijri_label($now);
$week  = array('یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه');
$wd    = $week[(int) $now->format('w')];
$seg   = 'min-h-12 rounded-xl px-3 text-base font-black text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$field = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-lg text-slate-100 outline-none focus:border-amber-400/70';
$btn   = 'inline-flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 px-3 text-sm font-bold text-slate-200 hover:bg-white/5';
$sum   = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-slate-200 hover:text-white [&::-webkit-details-marker]:hidden';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-dc aria-label="تبدیل تاریخ">
    <div class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8">

        <div class="grid gap-4" data-dc-js hidden>
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="dc-cal-l">۱. تاریخ تو کدام است؟</p>
                <div class="grid grid-cols-3 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="dc-cal-l">
                    <button type="button" class="<?= esc_attr($seg); ?>" data-dc-cal="j" aria-pressed="true">شمسی</button>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-dc-cal="g" aria-pressed="false">میلادی</button>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-dc-cal="h" aria-pressed="false">قمری</button>
                </div>
            </div>

            <div>
                <p class="mb-2 text-base font-black text-slate-100">۲. روز، ماه و سال را انتخاب کن</p>
                <div class="grid grid-cols-[4.75rem_minmax(0,1fr)_6rem] gap-2">
                    <label class="min-w-0"><span class="sr-only">روز</span><select class="<?= esc_attr($field); ?>" data-dc-d aria-label="روز"></select></label>
                    <label class="min-w-0"><span class="sr-only">ماه</span><select class="<?= esc_attr($field); ?>" data-dc-m aria-label="ماه"></select></label>
                    <label class="min-w-0"><span class="sr-only">سال</span><input type="text" inputmode="numeric" maxlength="4" class="<?= esc_attr($field); ?> text-center" data-dc-y aria-label="سال" autocomplete="off"></label>
                </div>
                <p class="mt-2 hidden text-sm text-rose-300" data-dc-err role="alert"></p>
            </div>

            <div class="grid grid-cols-3 gap-2">
                <button type="button" class="<?= esc_attr($btn); ?>" data-dc-step="-1"><svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>روز قبل</button>
                <button type="button" class="<?= esc_attr($btn); ?>" data-dc-today>امروز</button>
                <button type="button" class="<?= esc_attr($btn); ?>" data-dc-step="1">روز بعد<svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg></button>
            </div>
        </div>

        <div class="grid min-w-0 gap-4 lg:row-span-2">
            <div class="rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-dc-answer aria-live="polite">
                <span class="text-sm font-bold text-amber-300">امروز به شمسی:</span>
                <p class="mt-2 text-3xl font-black leading-tight text-white md:text-4xl"><?= esc_html($wd . ' ' . kmpr_fa_num($jd) . ' ' . kmpr_wt_jmonths()[$jm] . ' ' . kmpr_fa_num($jy)); ?></p>
                <p class="mt-2 text-lg text-slate-300">برابر با <?= esc_html(kmpr_fa_num((int) $now->format('j')) . ' ' . kmpr_wt_gmonths()[(int) $now->format('n')] . ' ' . kmpr_fa_num($now->format('Y'))); ?></p>
                <noscript><p class="mt-3 text-sm text-slate-400">برای تبدیل تاریخ‌های دیگر، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
            </div>

            <div class="rounded-2xl border border-white/10 bg-slate-950/40 p-4" data-dc-second>
                <?php if ($hijri) : ?>
                    <span class="text-xs text-slate-400">امروز به قمری:</span>
                    <p class="mt-1 font-bold text-slate-100"><?= esc_html($hijri); ?></p>
                <?php endif; ?>
            </div>

            <ul class="divide-y divide-white/10 rounded-2xl border border-white/10 px-4" data-dc-facts data-dc-js hidden></ul>

            <div class="flex flex-wrap gap-2" data-dc-js hidden>
                <button type="button" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 px-5 text-sm font-bold text-slate-200 hover:bg-white/5" data-dc-copy-all>کپی هر سه تاریخ</button>
                <button type="button" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 px-5 text-sm font-bold text-slate-200 hover:bg-white/5" data-dc-copy-link><svg width="15" height="15" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg>فرستادن برای کسی</button>
            </div>

            <div class="hidden flex-wrap items-center gap-2" data-dc-hist></div>

            <div class="divide-y divide-white/10 border-y border-white/10" data-dc-js hidden>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>این تاریخ را به شکل دیگری لازم داری؟</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-4 pb-4" data-dc-more-list></div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>تاریخ قمری با تقویم رسمی یک روز فرق دارد؟</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="pb-4 text-sm leading-7 text-slate-300">
                        <p>ماه قمری با دیدن هلال ماه شروع می‌شود و گاهی تقویم رسمی ایران یک روز با این حساب فرق دارد. اگر فرق داشت، یک روز جابه‌جایش کن:</p>
                        <div class="mt-3 flex items-center gap-2">
                            <button type="button" class="<?= esc_attr($btn); ?> px-4" data-dc-hoff="-1">یک روز عقب</button>
                            <span class="min-w-24 text-center font-bold text-slate-100" data-dc-hoff-val>بدون تغییر</span>
                            <button type="button" class="<?= esc_attr($btn); ?> px-4" data-dc-hoff="1">یک روز جلو</button>
                        </div>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>چند تاریخ را با هم تبدیل کن</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-4">
                        <label class="block">
                            <span class="mb-1 block text-sm text-slate-300">هر تاریخ را در یک خط بنویس (مثلاً از اکسل کپی کن)</span>
                            <textarea rows="5" class="w-full rounded-xl border border-white/15 bg-slate-950/70 p-3 text-base leading-7 text-slate-100 outline-none focus:border-amber-400/70" data-dc-bin spellcheck="false" placeholder="1403/05/12&#10;2024/08/02&#10;۲۵ اسفند ۱۴۰۲"></textarea>
                        </label>
                        <div class="grid grid-cols-2 gap-2">
                            <label class="min-w-0"><span class="mb-1 block text-sm text-slate-300">تبدیل به</span>
                                <select class="<?= esc_attr($field); ?> min-h-12 text-base" data-dc-bto><option value="g">میلادی</option><option value="j">شمسی</option><option value="h">قمری</option></select></label>
                            <label class="min-w-0"><span class="mb-1 block text-sm text-slate-300">شکل نوشتن</span>
                                <select class="<?= esc_attr($field); ?> min-h-12 text-base" data-dc-bfmt><option value="num">1403/05/12</option><option value="fanum">۱۴۰۳/۰۵/۱۲</option><option value="long">۱۲ مرداد ۱۴۰۳</option></select></label>
                        </div>
                        <textarea rows="5" readonly class="w-full rounded-xl border border-white/10 bg-slate-950/40 p-3 text-base leading-7 text-slate-200" data-dc-bout aria-label="نتیجه"></textarea>
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="text-sm text-slate-400" data-dc-bstat></span>
                            <button type="button" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-amber-400 px-5 text-sm font-black text-slate-950 hover:bg-amber-300" data-dc-bcopy>کپی نتیجه</button>
                        </div>
                    </div>
                </details>
            </div>
        </div>

        <div class="rounded-2xl border border-white/10 bg-slate-950/50 p-3 lg:col-start-1" data-dc-cal-grid data-dc-js hidden aria-label="تقویم ماه"></div>
    </div>

    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-dc-toast></span></div>
</section>
