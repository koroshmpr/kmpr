<?php
/**
 * Widget «id-check» — markup for javascript/webtools/id-check.js.
 * One field takes a national code (10 digits) or a bank card number (16 digits); the script tells which one it is
 * and shows one big answer. Closed rows: what the check means, and the card prefix → bank list.
 * Nothing is stored or sent anywhere: the field has no name, no form around it and autocomplete is off.
 *
 * @package KMPR
 */

$sum  = 'flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-base font-bold text-slate-100 hover:text-amber-200 [&::-webkit-details-marker]:hidden';
$plus = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-ic aria-label="بررسی کد ملی و شماره کارت">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div data-ic-js hidden>
        <div class="grid items-start gap-5 lg:grid-cols-[24rem_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8">
            <div class="min-w-0">
                <label for="ic-in" class="mb-2 block text-base font-black text-slate-100">کد ملی یا شماره کارت را بنویس</label>
                <div class="relative">
                    <input id="ic-in" type="text" inputmode="numeric" dir="ltr" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" class="min-h-16 w-full min-w-0 rounded-2xl border border-white/15 bg-slate-950/70 px-12 text-center text-lg font-black text-slate-100 outline-none placeholder:font-bold placeholder:text-slate-500 placeholder-shown:[direction:rtl] focus:border-amber-400/70 min-[380px]:text-xl" data-ic-in placeholder="۱۰ یا ۱۶ رقم" aria-describedby="ic-hint">
                    <button type="button" class="absolute inset-y-0 left-0 my-auto inline-flex size-12 items-center justify-center rounded-xl text-slate-400 hover:text-white" data-ic-clear aria-label="پاک کردن شماره" hidden>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
                    </button>
                </div>
                <p id="ic-hint" class="mt-2 text-xs leading-6 text-slate-400">خودش می‌فهمد کدام است: کد ملی ۱۰ رقم دارد و شماره کارت ۱۶ رقم.</p>
            </div>
            <div class="min-w-0 rounded-2xl border border-white/10 bg-slate-950/60 p-5 lg:col-start-2 lg:row-span-2 lg:row-start-1 data-[tone=bad]:border-rose-400/40 data-[tone=ok]:border-emerald-400/40 md:p-6" data-ic-answer></div>
            <p class="flex items-start gap-2 text-sm leading-7 text-slate-300">
                <svg width="18" height="18" class="mt-1 shrink-0 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
                <span>شماره‌ات جایی فرستاده یا ذخیره نمی‌شود. بررسی در گوشی یا کامپیوتر خودت انجام می‌شود.</span>
            </p>
        </div>

        <div class="mt-6 divide-y divide-white/10 border-t border-white/10">
            <details class="group">
                <summary class="<?= esc_attr($sum); ?>"><span>«درست است» یعنی چه و چه چیزی را ثابت نمی‌کند؟</span><?= $plus; // phpcs:ignore -- static SVG ?></summary>
                <div class="max-w-3xl pb-5 text-sm leading-7 text-slate-300">
                    <p>رقم‌های کد ملی و شماره کارت با یک فرمول به هم وصل‌اند. اگر یک رقم اشتباه نوشته شود، معمولاً فرمول به هم می‌خورد و ابزار می‌فهمد.</p>
                    <p class="mt-2">ولی درست بودن فرمول ثابت نمی‌کند که این کد ملی برای کسی صادر شده، کارت فعال است یا شماره مال چه کسی است. پیش از واریز پول، نام صاحب کارت را در برنامه‌ی بانکت ببین.</p>
                </div>
            </details>
            <details class="group" data-ic-banks>
                <summary class="<?= esc_attr($sum); ?>"><span>شش رقم اول هر کارت مال کدام بانک است؟</span><?= $plus; // phpcs:ignore -- static SVG ?></summary>
                <ul class="grid gap-x-8 pb-5 sm:grid-cols-2 lg:grid-cols-3" role="list" data-ic-list></ul>
            </details>
        </div>
    </div>
    <p class="sr-only" role="status" data-ic-live></p>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-ic-toast></span></div>
</section>
