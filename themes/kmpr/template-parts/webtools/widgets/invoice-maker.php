<?php
/**
 * Widget «invoice-maker» — markup for javascript/webtools/invoice-maker.js.
 * Items (name, quantity, unit price) + seller / buyer names → ONE payable total with one print / PDF button and a
 * live A4 preview. Closed rows: seller details + logo, buyer details, discount + tax, number + date + note.
 *
 * @package KMPR
 */

$field = 'min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-base font-bold text-slate-100 outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-amber-400/70 aria-[invalid=true]:border-rose-400/70';
$area  = $field . ' block resize-y py-3 leading-7';
$seg   = 'min-h-11 min-w-0 rounded-xl px-3 text-base font-black text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$ghost = 'inline-flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-2xl border border-white/15 px-4 text-sm font-bold text-slate-100 transition-colors hover:bg-white/5';
$sum   = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-slate-200 hover:text-white [&::-webkit-details-marker]:hidden';
$lab   = 'mb-2 block text-sm text-slate-300';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-iv aria-label="فاکتورساز">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[25rem_minmax(0,1fr)] lg:gap-x-8" data-iv-js hidden>
        <div class="grid min-w-0 gap-6">
            <div class="grid grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-label="نوع برگه">
                <button type="button" class="<?= esc_attr($seg); ?>" data-iv-set="type" data-v="inv" aria-pressed="true">فاکتور</button>
                <button type="button" class="<?= esc_attr($seg); ?>" data-iv-set="type" data-v="pre" aria-pressed="false">پیش‌فاکتور</button>
            </div>

            <div class="min-w-0">
                <div class="mb-3 flex items-center justify-between gap-3">
                    <h2 class="min-w-0 text-base font-black text-slate-100">۱. چه چیزی فروختی؟</h2>
                    <div class="grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-label="قیمت‌ها به">
                        <button type="button" class="<?= esc_attr($seg); ?>" data-iv-set="unit" data-v="toman" aria-pressed="true">تومان</button>
                        <button type="button" class="<?= esc_attr($seg); ?>" data-iv-set="unit" data-v="rial" aria-pressed="false">ریال</button>
                    </div>
                </div>
                <ol class="grid gap-3" role="list" data-iv-rows></ol>
                <button type="button" class="<?= esc_attr($ghost); ?> mt-3 w-full border-dashed" data-iv-add>
                    <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>اضافه کردن کالا
                </button>
            </div>

            <div class="grid min-w-0 gap-3">
                <h2 class="text-base font-black text-slate-100">۲. فروشنده و خریدار</h2>
                <label class="block"><span class="<?= esc_attr($lab); ?>">اسم فروشگاه یا خودت</span>
                    <input type="text" class="<?= esc_attr($field); ?>" data-iv-f="seller.name" maxlength="80" autocomplete="off" placeholder="فروشگاه بهار"></label>
                <label class="block"><span class="<?= esc_attr($lab); ?>">اسم خریدار</span>
                    <input type="text" class="<?= esc_attr($field); ?>" data-iv-f="buyer.name" maxlength="80" autocomplete="off" placeholder="مریم احمدی"></label>
            </div>

            <div class="min-w-0 divide-y divide-white/10 border-y border-white/10">
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>لوگو، تلفن، نشانی و شماره کارت فروشنده</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid min-w-0 gap-3 pb-4">
                        <div>
                            <span class="<?= esc_attr($lab); ?>">لوگو (اختیاری)</span>
                            <div class="flex min-w-0 items-center gap-2">
                                <span class="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1" data-iv-logo-box hidden><img alt="لوگوی انتخاب‌شده" class="max-h-full max-w-full object-contain" data-iv-logo-img></span>
                                <button type="button" class="<?= esc_attr($ghost); ?> grow" data-iv-logo-pick>انتخاب عکس لوگو</button>
                                <button type="button" class="<?= esc_attr($ghost); ?>" data-iv-logo-del hidden>برداشتن</button>
                                <input type="file" accept="image/*" class="hidden" data-iv-logo tabindex="-1" aria-label="فایل لوگو">
                            </div>
                        </div>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">تلفن فروشنده</span><input type="tel" class="<?= esc_attr($field); ?>" data-iv-f="seller.phone" data-kind="num" maxlength="40" autocomplete="off"></label>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">نشانی فروشنده</span><textarea rows="2" class="<?= esc_attr($area); ?>" data-iv-f="seller.addr" maxlength="200"></textarea></label>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">شماره کارت یا شبا برای پرداخت</span><input type="text" class="<?= esc_attr($field); ?>" data-iv-f="seller.card" data-kind="num" maxlength="40" autocomplete="off"></label>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">کد ملی یا اقتصادی فروشنده</span><input type="text" class="<?= esc_attr($field); ?>" data-iv-f="seller.id" data-kind="num" maxlength="30" autocomplete="off"></label>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>تلفن و نشانی خریدار</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid min-w-0 gap-3 pb-4">
                        <label class="block"><span class="<?= esc_attr($lab); ?>">تلفن خریدار</span><input type="tel" class="<?= esc_attr($field); ?>" data-iv-f="buyer.phone" data-kind="num" maxlength="40" autocomplete="off"></label>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">نشانی خریدار</span><textarea rows="2" class="<?= esc_attr($area); ?>" data-iv-f="buyer.addr" maxlength="200"></textarea></label>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">کد ملی یا اقتصادی خریدار</span><input type="text" class="<?= esc_attr($field); ?>" data-iv-f="buyer.id" data-kind="num" maxlength="30" autocomplete="off"></label>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>تخفیف و مالیات</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid min-w-0 gap-4 pb-4">
                        <div>
                            <label for="iv-disc" class="<?= esc_attr($lab); ?>">تخفیف روی کل فاکتور</label>
                            <div class="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                                <input id="iv-disc" type="text" inputmode="decimal" class="<?= esc_attr($field); ?>" data-iv-f="disc" data-kind="money" autocomplete="off" placeholder="۵۰٬۰۰۰">
                                <div class="grid grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-0.5" role="group" aria-label="تخفیف به">
                                    <button type="button" class="<?= esc_attr($seg); ?>" data-iv-set="discMode" data-v="amount" aria-pressed="true" data-iv-unit>تومان</button>
                                    <button type="button" class="<?= esc_attr($seg); ?>" data-iv-set="discMode" data-v="pct" aria-pressed="false">درصد</button>
                                </div>
                            </div>
                        </div>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">مالیات چند درصد است؟ (اگر نداری خالی بگذار)</span>
                            <input type="text" inputmode="decimal" class="<?= esc_attr($field); ?>" data-iv-f="tax" data-kind="dec" maxlength="6" autocomplete="off" placeholder="بدون مالیات">
                            <span class="mt-2 block text-xs leading-6 text-slate-400">مالیات روی مبلغ بعد از تخفیف حساب می‌شود. درصد درست را از حسابدارت بپرس.</span></label>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span class="min-w-0">شماره، تاریخ و یادداشت <span class="block text-xs leading-6 font-normal text-slate-400" data-iv-meta></span></span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid min-w-0 gap-3 pb-4">
                        <label class="block"><span class="<?= esc_attr($lab); ?>">شماره‌ی فاکتور</span><input type="text" class="<?= esc_attr($field); ?>" data-iv-f="no" data-kind="num" maxlength="20" autocomplete="off"></label>
                        <fieldset class="min-w-0">
                            <legend class="<?= esc_attr($lab); ?>">تاریخ</legend>
                            <div class="grid grid-cols-[4.25rem_minmax(0,1fr)_5.5rem] gap-2">
                                <select class="<?= esc_attr($field); ?>" data-iv-d="d" aria-label="روز"></select>
                                <select class="<?= esc_attr($field); ?>" data-iv-d="m" aria-label="ماه"></select>
                                <select class="<?= esc_attr($field); ?>" data-iv-d="y" aria-label="سال"></select>
                            </div>
                        </fieldset>
                        <label class="block"><span class="<?= esc_attr($lab); ?>">یادداشت پایین فاکتور</span><textarea rows="3" class="<?= esc_attr($area); ?>" data-iv-f="note" maxlength="600" placeholder="مثلاً: تا ۷ روز امکان تعویض دارد."></textarea></label>
                    </div>
                </details>
            </div>
        </div>

        <div class="grid min-w-0 gap-4 lg:sticky lg:top-24">
            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6">
                <div data-iv-answer aria-live="polite"></div>
                <button type="button" class="mt-4 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 px-6 text-base font-black text-slate-950 transition-colors hover:bg-amber-300" data-iv-print>
                    <svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/></svg>چاپ یا ذخیره‌ی PDF
                </button>
                <p class="mt-3 text-xs leading-6 text-slate-400">برای PDF، در پنجره‌ی چاپ به‌جای چاپگر «Save as PDF» را انتخاب کن. اگر پنجره باز نشد، صفحه را در کروم یا سافاری باز کن.</p>
                <div class="mt-3 flex flex-wrap gap-2">
                    <button type="button" class="<?= esc_attr($ghost); ?> grow" data-iv-copy>کپی متن برای پیام</button>
                    <button type="button" class="<?= esc_attr($ghost); ?> grow" data-iv-new>فاکتور جدید</button>
                    <button type="button" class="<?= esc_attr($ghost); ?> w-full" data-iv-undo hidden>برگرداندن فاکتور قبلی</button>
                </div>
            </div>

            <div class="min-w-0">
                <div class="mb-2 flex min-h-11 items-center justify-between gap-3">
                    <h2 class="text-sm font-black text-slate-300">پیش‌نمایش برگه</h2>
                    <button type="button" class="inline-flex min-h-11 items-center px-3 text-sm font-bold text-amber-300 hover:text-amber-200" data-iv-zoom aria-pressed="false">بزرگ‌تر ببین</button>
                </div>
                <div class="relative min-w-0 overflow-hidden rounded-lg bg-white shadow-lg" role="region" aria-label="پیش‌نمایش برگه" data-iv-frame><div class="absolute top-0 right-0 w-[794px] origin-top-right" data-iv-paper></div></div>
                <p class="mt-2 text-xs leading-6 text-slate-400" data-iv-pages hidden>این فاکتور از یک صفحه بیشتر است؛ موقع چاپ خودش صفحه‌بندی می‌شود.</p>
            </div>

            <p class="text-xs leading-6 text-slate-400">این یک فاکتور ساده است، نه صورتحساب الکترونیکی رسمی مالیاتی. مشخصات فروشنده و آخرین فاکتور فقط در همین مرورگر می‌ماند.
                <button type="button" class="inline-flex min-h-11 items-center px-1 font-bold text-slate-200 underline underline-offset-4 hover:text-white" data-iv-clear>پاک کردن همه‌ی اطلاعات</button></p>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-6" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 rounded-2xl bg-slate-100 px-5 py-2.5 text-center text-sm leading-6 font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-iv-toast></span></div>
</section>
