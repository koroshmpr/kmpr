<?php
/**
 * Widget «loan-calculator» — markup for javascript/webtools/loan-calculator.js.
 * Loan amount (toman) + yearly rate + months → ONE big monthly instalment with one copy button, then the total
 * and the interest. Closed rows: payment table (print / copy), the reverse question, and the effect of a fee or
 * blocked deposit.
 *
 * @package KMPR
 */

$field = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-xl font-black text-slate-100 outline-none focus:border-amber-400/70 aria-[invalid=true]:border-rose-400/70';
$small = 'min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-base font-bold text-slate-100 outline-none focus:border-amber-400/70';
$chip  = 'min-h-14 min-w-0 rounded-xl border border-white/15 px-1 text-base font-bold text-slate-300 transition-colors hover:bg-white/5 aria-pressed:border-amber-400 aria-pressed:bg-amber-400/15 aria-pressed:text-amber-200';
$sum   = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-slate-200 hover:text-white [&::-webkit-details-marker]:hidden';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-ln aria-label="محاسبه قسط وام">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-x-8" data-ln-js hidden>
        <div class="grid min-w-0 gap-5">
            <div>
                <label for="ln-amount" class="mb-2 block text-base font-black text-slate-100">۱. مبلغ وام چند تومان است؟</label>
                <input id="ln-amount" type="text" inputmode="numeric" enterkeyhint="done" class="min-h-16 w-full min-w-0 rounded-2xl border border-white/15 bg-slate-950/70 px-3 text-center text-2xl font-black text-slate-100 outline-none focus:border-amber-400/70 aria-[invalid=true]:border-rose-400/70" data-ln-amount autocomplete="off" placeholder="۱۰۰٬۰۰۰٬۰۰۰" aria-describedby="ln-words">
                <p id="ln-words" class="mt-2 min-h-6 text-sm leading-6 text-slate-400" data-ln-words></p>
            </div>
            <div>
                <label for="ln-rate" class="mb-2 block text-base font-black text-slate-100">۲. سود سالانه چند درصد است؟</label>
                <div class="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
                    <input id="ln-rate" type="text" inputmode="decimal" enterkeyhint="done" maxlength="6" class="<?= esc_attr($field); ?>" data-ln-rate autocomplete="off" value="۲۳" aria-describedby="ln-rate-hint">
                    <div class="grid grid-cols-3 gap-2" role="group" aria-label="چند نمونه درصد سود">
                        <?php foreach (array('4' => '۴٪', '18' => '۱۸٪', '23' => '۲۳٪') as $v => $l) : ?>
                            <button type="button" class="<?= esc_attr($chip); ?>" data-ln-set="rate" data-v="<?= esc_attr($v); ?>" aria-pressed="<?= (string) $v === '23' ? 'true' : 'false'; ?>"><?= esc_html($l); ?></button>
                        <?php endforeach; ?>
                    </div>
                </div>
                <p id="ln-rate-hint" class="mt-2 text-xs leading-6 text-slate-400">این درصدها فقط نمونه‌اند؛ درصدی را بنویس که در قرارداد خودت آمده.</p>
            </div>
            <div>
                <label for="ln-months" class="mb-2 block text-base font-black text-slate-100">۳. چند ماهه پس می‌دهی؟ <span class="text-sm font-bold text-slate-400" data-ln-years></span></label>
                <div class="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2">
                    <input id="ln-months" type="text" inputmode="numeric" enterkeyhint="done" maxlength="3" class="<?= esc_attr($field); ?>" data-ln-months autocomplete="off" value="۲۴">
                    <div class="grid grid-cols-4 gap-1.5" role="group" aria-label="چند نمونه مدت به ماه">
                        <?php foreach (array('12' => '۱۲', '24' => '۲۴', '36' => '۳۶', '60' => '۶۰') as $v => $l) : ?>
                            <button type="button" class="<?= esc_attr($chip); ?>" data-ln-set="months" data-v="<?= esc_attr($v); ?>" aria-label="<?= esc_attr($l); ?> ماه" aria-pressed="<?= (string) $v === '24' ? 'true' : 'false'; ?>"><?= esc_html($l); ?></button>
                        <?php endforeach; ?>
                    </div>
                </div>
            </div>
        </div>

        <div class="grid min-w-0 gap-4">
            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-ln-answer aria-live="polite"></div>
            <div class="min-w-0 rounded-2xl border border-white/10 p-4 empty:hidden" data-ln-facts></div>

            <div class="min-w-0 divide-y divide-white/10 border-y border-white/10">
                <details class="group" data-ln-table-row>
                    <summary class="<?= esc_attr($sum); ?>"><span>جدول قسط‌ها با تاریخ (چاپ و کپی)</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid min-w-0 gap-4 pb-4">
                        <fieldset class="min-w-0">
                            <legend class="mb-2 text-sm text-slate-300">تاریخ اولین قسط</legend>
                            <div class="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-2 sm:max-w-sm">
                                <select class="<?= esc_attr($small); ?>" data-ln-day aria-label="روز اولین قسط"></select>
                                <select class="<?= esc_attr($small); ?>" data-ln-month aria-label="ماه اولین قسط"></select>
                            </div>
                        </fieldset>
                        <div class="min-w-0" data-ln-table></div>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>با قسطی که از پسش برمی‌آیم، چقدر وام بگیرم؟</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-4">
                        <label class="block">
                            <span class="mb-2 block text-sm text-slate-300">ماهی چند تومان می‌توانی قسط بدهی؟</span>
                            <input type="text" inputmode="numeric" enterkeyhint="done" class="<?= esc_attr($small); ?> sm:max-w-sm" data-ln-pay autocomplete="off" placeholder="۵٬۰۰۰٬۰۰۰">
                        </label>
                        <div data-ln-reverse aria-live="polite"></div>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>کارمزد یا پول بلوکه هم گرفته‌اند؟ هزینه‌ی واقعی وام</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-4">
                        <div class="grid gap-3 sm:grid-cols-2">
                            <label class="block">
                                <span class="mb-2 block text-sm text-slate-300">کارمزد و هزینه‌ی اول کار (تومان)</span>
                                <input type="text" inputmode="numeric" enterkeyhint="done" class="<?= esc_attr($small); ?>" data-ln-fee autocomplete="off" placeholder="۲٬۰۰۰٬۰۰۰">
                            </label>
                            <label class="block">
                                <span class="mb-2 block text-sm text-slate-300">پولی که تا آخر وام بلوکه می‌ماند (تومان)</span>
                                <input type="text" inputmode="numeric" enterkeyhint="done" class="<?= esc_attr($small); ?>" data-ln-block autocomplete="off" placeholder="۱۰٬۰۰۰٬۰۰۰">
                            </label>
                        </div>
                        <div data-ln-real aria-live="polite"></div>
                    </div>
                </details>
            </div>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-24 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-ln-toast></span></div>
</section>
