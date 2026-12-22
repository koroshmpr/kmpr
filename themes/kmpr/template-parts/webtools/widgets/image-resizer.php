<?php
/**
 * Widget «image-resizer» — markup for javascript/webtools/image-resizer.js.
 * Pick or drop photos → choose a goal in plain words → new size + download, with a before/after preview.
 * The 3×4 goal adds a crop frame; width / quality / file type are extras. Everything runs on the visitor's device.
 *
 * @package KMPR
 */

$goal  = 'group flex min-h-16 min-w-0 flex-col justify-center rounded-2xl border border-white/15 px-3 py-2 text-start transition-colors hover:border-white/30 aria-pressed:border-amber-400 aria-pressed:bg-amber-400/15';
$goals = array(
    '200'    => array('زیر ۲۰۰ کیلوبایت', 'برای فرم‌ها و ثبت‌نام'),
    '1000'   => array('زیر ۱ مگابایت', 'برای ایمیل و سایت'),
    '3x4'    => array('عکس ۳×۴', 'برش برای سایت ثبت‌نام'),
    'custom' => array('خودم می‌گویم', 'حجم، عرض و کیفیت'),
);
$input = 'min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-base font-bold text-slate-100 outline-none focus:border-amber-400/70 aria-invalid:border-rose-400';
$chip  = 'min-h-12 min-w-0 rounded-xl border border-white/15 px-1 text-sm font-bold text-slate-200 transition-colors hover:border-white/30 aria-pressed:border-amber-400 aria-pressed:bg-amber-400/15 aria-pressed:text-amber-200';
$range = 'h-11 w-full min-w-0 cursor-pointer accent-amber-400';
$types = array('auto' => 'خودکار', 'jpeg' => 'JPG', 'png' => 'PNG', 'webp' => 'WebP');
$sum   = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-slate-200 hover:text-white [&::-webkit-details-marker]:hidden';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-ir aria-label="کم کردن حجم عکس">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-x-8" data-ir-js hidden>
        <div class="grid min-w-0 gap-5">
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="ir-pick-l">۱. عکست را انتخاب کن</p>
                <input type="file" accept="image/*,.heic,.heif" multiple hidden data-ir-file aria-label="انتخاب عکس">
                <button type="button" class="flex min-h-36 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-400/50 bg-amber-400/5 p-4 text-center transition-colors hover:bg-amber-400/10 data-[small]:min-h-14 data-[small]:flex-row data-[small]:border data-[small]:border-white/20 data-[small]:bg-transparent data-[small]:p-2 data-[over]:border-amber-400 data-[over]:bg-amber-400/20" data-ir-pick>
                    <svg width="32" height="32" class="shrink-0 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12.5V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18V7a2.5 2.5 0 0 1 2.5-2.5H13"/><path d="m4.5 17 4-4.2 3.2 3 2.6-2.4 5.2 5"/><path d="M18.5 2.5v6M15.5 5.5h6"/></svg>
                    <span class="text-lg font-black text-slate-100" data-ir-pick-t>انتخاب عکس</span>
                    <span class="text-xs leading-6 text-slate-400" data-ir-pick-s>یکی یا چندتا؛ روی کامپیوتر می‌توانی عکس را اینجا بکشی</span>
                </button>
                <p class="mt-2 text-xs leading-6 text-slate-400">عکس‌ها از دستگاه خودت بیرون نمی‌روند.</p>
                <div class="mt-2 grid gap-2 empty:hidden" data-ir-errors role="alert"></div>
            </div>
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="ir-goal-l">۲. چه می‌خواهی؟</p>
                <div class="grid grid-cols-2 gap-2" role="group" aria-labelledby="ir-goal-l">
                    <?php foreach ($goals as $k => $g) : ?>
                        <button type="button" class="<?= esc_attr($goal); ?>" data-ir-goal="<?= esc_attr($k); ?>" aria-pressed="<?= (string) $k === '200' ? 'true' : 'false'; ?>">
                            <b class="text-sm leading-6 text-slate-100 group-aria-pressed:text-amber-200"><?= esc_html($g[0]); ?></b>
                            <span class="text-xs leading-5 text-slate-400"><?= esc_html($g[1]); ?></span>
                        </button>
                    <?php endforeach; ?>
                </div>
            </div>

            <div class="grid gap-3" data-ir-panel="3x4" hidden>
                <div>
                    <p class="mb-2 text-sm font-bold text-slate-200" id="ir-w34-l">سایت چه اندازه‌ای خواسته؟ (عرض × ارتفاع به پیکسل)</p>
                    <div class="grid grid-cols-3 gap-2" role="group" aria-labelledby="ir-w34-l">
                        <?php foreach (array(300 => '۳۰۰×۴۰۰', 450 => '۴۵۰×۶۰۰', 600 => '۶۰۰×۸۰۰') as $w => $l) : ?>
                            <button type="button" class="<?= esc_attr($chip); ?>" data-ir-w34="<?= (int) $w; ?>" aria-pressed="<?= $w === 300 ? 'true' : 'false'; ?>"><span dir="ltr"><?= esc_html($l); ?></span></button>
                        <?php endforeach; ?>
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-2">
                    <label class="block min-w-0"><span class="mb-2 block text-sm text-slate-300">عرض (پیکسل)</span>
                        <input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" class="<?= esc_attr($input); ?>" data-ir-in="w34" value="۳۰۰"></label>
                    <label class="block min-w-0"><span class="mb-2 block text-sm text-slate-300">تا چند کیلوبایت؟</span>
                        <input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" class="<?= esc_attr($input); ?>" data-ir-in="kb34" value="۲۰۰"></label>
                </div>
            </div>

            <div class="grid gap-3" data-ir-panel="custom" hidden>
                <div class="grid grid-cols-2 gap-2">
                    <label class="block min-w-0"><span class="mb-2 block text-sm text-slate-300">تا چند کیلوبایت؟</span>
                        <input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" class="<?= esc_attr($input); ?>" data-ir-in="kb" value="۵۰۰"></label>
                    <label class="block min-w-0"><span class="mb-2 block text-sm text-slate-300">عرض عکس (پیکسل)</span>
                        <input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" class="<?= esc_attr($input); ?>" data-ir-in="w" placeholder="بدون تغییر"></label>
                </div>
                <label class="block"><span class="flex items-center justify-between text-sm text-slate-300"><span>کیفیت</span><b class="text-slate-100" data-ir-qv>۸۵٪</b></span>
                    <input type="range" min="30" max="95" step="5" value="85" class="<?= esc_attr($range); ?>" data-ir-q></label>
                <p class="text-xs leading-6 text-slate-400">هر کادری را که لازم نداری خالی بگذار.</p>
            </div>
            <p class="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-sm leading-7 text-rose-200" data-ir-inerr role="alert" hidden></p>
        </div>

        <div class="grid min-w-0 gap-4">
            <p class="sr-only" data-ir-live role="status"></p>
            <div class="rounded-2xl border border-white/10 bg-slate-950/60 p-4" data-ir-crop hidden>
                <p class="text-base font-black text-slate-100">صورت را وسط کادر بیاور</p>
                <p class="mt-1 text-xs leading-6 text-slate-400">عکس را با انگشت یا موس جابه‌جا کن؛ با کیبورد از کلیدهای جهت استفاده کن.</p>
                <div class="mx-auto mt-3 w-full max-w-60">
                    <div class="relative aspect-[3/4] w-full cursor-grab touch-none overflow-hidden rounded-xl bg-white outline-offset-4 select-none focus-visible:outline-2 focus-visible:outline-amber-400 active:cursor-grabbing" data-ir-frame tabindex="0" role="group" aria-label="کادر برش ۳×۴؛ با کلیدهای جهت عکس را جابه‌جا کن">
                        <img alt="" draggable="false" class="pointer-events-none absolute max-w-none" data-ir-cimg>
                        <svg class="pointer-events-none absolute inset-0 size-full" viewBox="0 0 300 400" fill="none" aria-hidden="true"><ellipse cx="150" cy="172" rx="82" ry="108" stroke="#0f172a" stroke-opacity=".45" stroke-width="4"/><ellipse cx="150" cy="172" rx="82" ry="108" stroke="#fff" stroke-width="2" stroke-dasharray="7 7"/></svg>
                    </div>
                    <label class="mt-2 flex items-center gap-3 text-sm text-slate-300"><span class="shrink-0">بزرگ‌نمایی</span>
                        <input type="range" min="1" max="4" step="0.05" value="1" class="<?= esc_attr($range); ?>" data-ir-zoom></label>
                </div>
            </div>

            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-ir-answer></div>
            <ul class="divide-y divide-white/10 rounded-2xl border border-white/10 px-3 empty:hidden" data-ir-list aria-label="عکس‌های انتخاب‌شده"></ul>

            <figure class="min-w-0" data-ir-compare hidden>
                <div class="relative mx-auto max-w-full overflow-hidden rounded-2xl border border-white/10 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-amber-400" dir="ltr" data-ir-box style="--p:50%">
                    <img alt="عکس کم‌حجم‌شده" class="absolute inset-0 size-full" data-ir-after>
                    <div class="absolute inset-0" style="clip-path:inset(0 calc(100% - var(--p)) 0 0)" data-ir-old><img alt="" class="size-full" data-ir-before></div>
                    <div class="pointer-events-none" data-ir-marks>
                        <span class="absolute start-2 top-2 rounded-full bg-slate-950/80 px-3 py-1 text-xs font-bold text-slate-100">قبل</span>
                        <span class="absolute end-2 top-2 rounded-full bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950">بعد</span>
                        <span class="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow" style="left:var(--p)"></span>
                        <span class="absolute top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-slate-900 shadow-lg" style="left:var(--p)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5"/></svg></span>
                    </div>
                    <input type="range" min="0" max="100" value="50" class="absolute inset-0 m-0 size-full cursor-ew-resize touch-pan-y opacity-0" aria-label="مقایسه‌ی قبل و بعد" data-ir-split>
                </div>
                <figcaption class="mt-2 text-center text-xs leading-6 text-slate-400" data-ir-cap></figcaption>
            </figure>

            <div class="divide-y divide-white/10 border-y border-white/10">
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>نوع فایل را خودم انتخاب می‌کنم (JPG، PNG، WebP)</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="pb-4">
                        <div class="grid grid-cols-4 gap-2" role="group" aria-label="نوع فایل خروجی">
                            <?php foreach ($types as $k => $l) : ?>
                                <button type="button" class="<?= esc_attr($chip); ?>" data-ir-type="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'auto' ? 'true' : 'false'; ?>"><?= esc_html($l); ?></button>
                            <?php endforeach; ?>
                        </div>
                        <p class="mt-3 text-sm leading-7 text-slate-300">«خودکار» برای بیشتر کارها درست است: عکس‌ها JPG می‌شوند و عکسی که پس‌زمینه‌ی شفاف دارد شفاف می‌ماند. JPG شفافیت ندارد و پس‌زمینه را سفید می‌کند.</p>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>چه چیزی از داخل عکس پاک می‌شود؟</span><?= $plus; // phpcs:ignore ?></summary>
                    <p class="pb-4 text-sm leading-7 text-slate-300">گوشی‌ها کنار عکس چیزهایی مثل تاریخ، مدل گوشی و گاهی محل عکس‌برداری را ذخیره می‌کنند. در فایل جدید این‌ها نیست؛ خود عکس اصلی در گوشی‌ات دست نمی‌خورد.</p>
                </details>
            </div>
        </div>
    </div>
</section>
