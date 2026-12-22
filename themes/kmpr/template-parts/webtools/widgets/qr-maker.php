<?php
/**
 * Widget «qr-maker» — markup for javascript/webtools/qr-maker.js.
 * Pick what the code should do (link/text, WhatsApp, Wi-Fi, call, contact card), fill one or two fields → the code with
 * one big download button, then copy and SVG. Closed rows: colours (with a contrast guard) and the damage-resistance level.
 *
 * @package KMPR
 */

$input = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-4 text-lg font-bold text-slate-100 outline-none placeholder:font-normal placeholder:text-slate-500 focus:border-amber-400/70 aria-[invalid=true]:border-rose-400/70';
$label = 'mb-2 block text-base font-black text-slate-100';
$tab   = 'min-h-12 min-w-0 rounded-xl px-1 text-base font-black text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$sum   = 'flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-bold text-slate-200 hover:text-white [&::-webkit-details-marker]:hidden';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
$opt   = ' <span class="text-sm font-bold text-slate-400">(اگر خواستی)</span>';

$types = array(
    'text' => array('لینک یا متن', 'col-span-2'),
    'wa'   => array('واتساپ', 'col-span-2'),
    'wifi' => array('وای‌فای', 'col-span-2'),
    'tel'  => array('تماس تلفنی', 'col-span-3'),
    'card' => array('کارت ویزیت', 'col-span-3'),
);
$inks = array(
    '#000000' => 'مشکی',
    '#12305c' => 'سرمه‌ای',
    '#0b5a3c' => 'سبز',
    '#8c1224' => 'زرشکی',
    '#56238f' => 'بنفش',
    '#6b3410' => 'قهوه‌ای',
);
$levels = array(
    'L' => 'کم',
    'M' => 'معمولی',
    'Q' => 'زیاد',
    'H' => 'خیلی زیاد',
);
$mono = ' [font-family:ui-monospace,Menlo,Consolas,monospace]'; // the site font draws 1 as ۱; passwords and addresses must look as typed
$ltr = 'dir="ltr" autocapitalize="off" autocorrect="off" spellcheck="false" autocomplete="off"';
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-qr aria-label="ساخت کد QR">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-x-8" data-qr-js hidden>
        <div class="grid min-w-0 gap-5">
            <div>
                <p class="<?= esc_attr($label); ?>" id="qr-type-l">۱. کد QR برای چه کاری است؟</p>
                <div class="grid grid-cols-6 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="qr-type-l">
                    <?php foreach ($types as $k => $v) : ?>
                        <button type="button" class="<?= esc_attr($v[1] . ' ' . $tab); ?>" data-qr-type="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'text' ? 'true' : 'false'; ?>"><?= esc_html($v[0]); ?></button>
                    <?php endforeach; ?>
                </div>
            </div>

            <div data-qr-panel="text">
                <label for="qr-text" class="<?= esc_attr($label); ?>">۲. لینک یا متن را بنویس</label>
                <textarea id="qr-text" rows="2" dir="auto" autocapitalize="off" spellcheck="false" class="<?= esc_attr($input); ?> block py-3 leading-8" data-qr-f="text" aria-describedby="qr-msg qr-text-h"></textarea>
                <p id="qr-text-h" class="mt-2 text-xs leading-6 text-slate-400">مثلاً آدرس سایت، صفحه‌ی اینستاگرام، منوی کافه یا یک یادداشت کوتاه.</p>
            </div>

            <div class="grid gap-4" data-qr-panel="wa" hidden>
                <div>
                    <label for="qr-wa" class="<?= esc_attr($label); ?>">۲. شماره‌ی واتساپ</label>
                    <input id="qr-wa" type="tel" inputmode="tel" <?= $ltr; // phpcs:ignore ?> class="<?= esc_attr($input); ?> text-center" data-qr-f="wa" placeholder="۰۹۱۲۳۴۵۶۷۸۹" aria-describedby="qr-msg">
                </div>
                <div>
                    <label for="qr-wam" class="<?= esc_attr($label); ?>">پیام آماده<?= $opt; // phpcs:ignore ?></label>
                    <textarea id="qr-wam" rows="2" dir="auto" class="<?= esc_attr($input); ?> block py-3 leading-8" data-qr-f="wam" aria-describedby="qr-wam-h"></textarea>
                    <p id="qr-wam-h" class="mt-2 text-xs leading-6 text-slate-400">این متن از قبل نوشته شده؛ طرف مقابل فقط دکمه‌ی فرستادن را می‌زند.</p>
                </div>
            </div>

            <div class="grid gap-4" data-qr-panel="wifi" hidden>
                <div>
                    <label for="qr-ssid" class="<?= esc_attr($label); ?>">۲. نام وای‌فای</label>
                    <input id="qr-ssid" type="text" <?= $ltr; // phpcs:ignore ?> class="<?= esc_attr($input . $mono); ?>" data-qr-f="ssid" placeholder="My-WiFi" aria-describedby="qr-msg qr-ssid-h">
                    <p id="qr-ssid-h" class="mt-2 text-xs leading-6 text-slate-400">دقیقاً همان که در فهرست وای‌فای گوشی می‌بینی؛ بزرگ و کوچک بودن حروف مهم است.</p>
                </div>
                <div data-qr-passbox>
                    <label for="qr-pass" class="<?= esc_attr($label); ?>">رمز وای‌فای</label>
                    <input id="qr-pass" type="text" <?= $ltr; // phpcs:ignore ?> class="<?= esc_attr($input . $mono); ?>" data-qr-f="pass" aria-describedby="qr-msg">
                </div>
                <div class="grid">
                    <label class="flex min-h-11 cursor-pointer items-center gap-3 text-base text-slate-200"><input type="checkbox" class="size-5 shrink-0 accent-amber-400" data-qr-f="open">این وای‌فای رمز ندارد</label>
                    <label class="flex min-h-11 cursor-pointer items-center gap-3 text-base text-slate-200"><input type="checkbox" class="size-5 shrink-0 accent-amber-400" data-qr-f="hid">نامش در فهرست دیده نمی‌شود (مخفی)</label>
                </div>
            </div>

            <div data-qr-panel="tel" hidden>
                <label for="qr-tel" class="<?= esc_attr($label); ?>">۲. شماره تلفن</label>
                <input id="qr-tel" type="tel" inputmode="tel" <?= $ltr; // phpcs:ignore ?> class="<?= esc_attr($input); ?> text-center" data-qr-f="tel" placeholder="۰۲۱۱۲۳۴۵۶۷۸" aria-describedby="qr-msg qr-tel-h">
                <p id="qr-tel-h" class="mt-2 text-xs leading-6 text-slate-400">تلفن ثابت را با کد شهر بنویس.</p>
            </div>

            <div class="grid gap-4" data-qr-panel="card" hidden>
                <div class="grid grid-cols-2 gap-3">
                    <div class="min-w-0">
                        <label for="qr-fn" class="<?= esc_attr($label); ?>">۲. نام</label>
                        <input id="qr-fn" type="text" autocomplete="off" class="<?= esc_attr($input); ?>" data-qr-f="fn" aria-describedby="qr-msg">
                    </div>
                    <div class="min-w-0">
                        <label for="qr-ln" class="<?= esc_attr($label); ?>">نام خانوادگی</label>
                        <input id="qr-ln" type="text" autocomplete="off" class="<?= esc_attr($input); ?>" data-qr-f="ln" aria-describedby="qr-msg">
                    </div>
                </div>
                <div>
                    <label for="qr-mob" class="<?= esc_attr($label); ?>">موبایل</label>
                    <input id="qr-mob" type="tel" inputmode="tel" <?= $ltr; // phpcs:ignore ?> class="<?= esc_attr($input); ?> text-center" data-qr-f="mob" placeholder="۰۹۱۲۳۴۵۶۷۸۹" aria-describedby="qr-msg">
                </div>
                <details class="group border-y border-white/10">
                    <summary class="<?= esc_attr($sum); ?>"><span>شغل، تلفن ثابت، ایمیل، سایت و نشانی</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-4 pb-4">
                        <?php
                        foreach (array(
                            'job'  => array('شغل یا سمت', 'type="text" autocomplete="off"'),
                            'org'  => array('شرکت یا فروشگاه', 'type="text" autocomplete="off"'),
                            'land' => array('تلفن ثابت با کد شهر', 'type="tel" inputmode="tel" ' . $ltr),
                            'mail' => array('ایمیل', 'type="email" ' . $ltr),
                            'site' => array('سایت', 'type="text" inputmode="url" ' . $ltr),
                            'adr'  => array('نشانی', 'type="text" autocomplete="off"'),
                        ) as $k => $v) :
                            ?>
                            <div>
                                <label for="qr-<?= esc_attr($k); ?>" class="<?= esc_attr($label); ?>"><?= esc_html($v[0]); ?></label>
                                <input id="qr-<?= esc_attr($k); ?>" <?= $v[1]; // phpcs:ignore ?> class="<?= esc_attr($input . (in_array($k, array('mail', 'site'), true) ? $mono : '')); ?>" data-qr-f="<?= esc_attr($k); ?>" aria-describedby="qr-msg">
                            </div>
                        <?php endforeach; ?>
                    </div>
                </details>
            </div>
        </div>

        <div class="grid min-w-0 gap-4 lg:sticky lg:top-24">
            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6">
                <div class="grid items-center gap-5 sm:grid-cols-[16rem_minmax(0,1fr)] sm:gap-6">
                    <div class="mx-auto w-full max-w-64">
                        <img class="kmpr-no-critical block aspect-square w-full rounded-2xl" data-qr-img alt="" hidden>
                        <svg data-qr-ghost viewBox="0 0 29 29" class="mx-auto block w-36 rounded-2xl border border-dashed border-white/15 text-slate-600 sm:w-full" fill="none" stroke="currentColor" aria-hidden="true"><path d="M5.5 5.5h5v5h-5zM18.5 5.5h5v5h-5zM5.5 18.5h5v5h-5z"/><path stroke-dasharray="1 1.5" d="M13.5 5v19M15.5 13.5h8.5M15.5 16.5h8.5M15.5 19.5h8.5M15.5 22.5h8.5M5 14.5h7"/></svg>
                    </div>
                    <div class="grid min-w-0 gap-4">
                        <div id="qr-msg" class="min-w-0" data-qr-msg aria-live="polite"></div>
                        <div class="grid grid-cols-2 gap-2" data-qr-acts hidden>
                            <button type="button" class="col-span-2 inline-flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-400 px-4 text-lg font-black text-slate-950 hover:bg-amber-300" data-qr-do="png"><svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/></svg>دانلود عکس کد</button>
                            <button type="button" class="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/15 px-2 text-sm font-bold text-slate-200 hover:bg-white/5" data-qr-do="copy">کپی عکس</button>
                            <button type="button" class="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/15 px-2 text-sm font-bold text-slate-200 hover:bg-white/5" data-qr-do="svg">فایل چاپ (SVG)</button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="min-w-0 divide-y divide-white/10 border-y border-white/10">
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>رنگ کد را عوض کن</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-4 pb-4">
                        <div class="flex flex-wrap gap-2" role="group" aria-label="رنگ‌های آماده">
                            <?php foreach ($inks as $hex => $name) : ?>
                                <button type="button" class="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-3 text-sm font-bold text-slate-200 hover:bg-white/5 aria-pressed:border-amber-400 aria-pressed:bg-amber-400/15 aria-pressed:text-amber-200" data-qr-ink="<?= esc_attr($hex); ?>" aria-pressed="<?= $hex === '#000000' ? 'true' : 'false'; ?>"><span class="size-5 rounded-full border border-white/40" style="background:<?= esc_attr($hex); ?>"></span><?= esc_html($name); ?></button>
                            <?php endforeach; ?>
                        </div>
                        <div class="grid grid-cols-2 gap-3 sm:max-w-sm">
                            <label class="block text-sm font-bold text-slate-300">رنگ دلخواه کد<input type="color" value="#000000" class="mt-2 block h-12 w-full cursor-pointer rounded-xl border border-white/15 bg-slate-950/70 p-1.5" data-qr-c="fg" aria-describedby="qr-cmsg"></label>
                            <label class="block text-sm font-bold text-slate-300">رنگ زمینه<input type="color" value="#ffffff" class="mt-2 block h-12 w-full cursor-pointer rounded-xl border border-white/15 bg-slate-950/70 p-1.5" data-qr-c="bg" aria-describedby="qr-cmsg"></label>
                        </div>
                        <p id="qr-cmsg" class="text-sm leading-7 text-slate-400" data-qr-cmsg aria-live="polite">کد باید پررنگ و زمینه کم‌رنگ باشد تا گوشی راحت آن را بخواند.</p>
                    </div>
                </details>
                <details class="group">
                    <summary class="<?= esc_attr($sum); ?>"><span>اگر کد لک شد یا خش افتاد، باز هم خوانده شود</span><?= $plus; // phpcs:ignore ?></summary>
                    <div class="grid gap-3 pb-4">
                        <div class="grid grid-cols-4 gap-1 rounded-2xl bg-slate-950/70 p-1 sm:max-w-md" role="group" aria-label="مقاومت کد در برابر خرابی">
                            <?php foreach ($levels as $k => $v) : ?>
                                <button type="button" class="min-h-12 min-w-0 rounded-xl px-1 text-sm font-black text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950" data-qr-level="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'M' ? 'true' : 'false'; ?>"><?= esc_html($v); ?></button>
                            <?php endforeach; ?>
                        </div>
                        <p class="text-sm leading-7 text-slate-400">برای برچسب روی میز یا در مغازه «زیاد» بهتر است. هرچه مقاومت بیشتر باشد، خانه‌های کد هم بیشتر و ریزتر می‌شود.</p>
                    </div>
                </details>
            </div>
            <p class="text-xs leading-6 text-slate-400">چیزی که می‌نویسی از گوشی یا کامپیوترت بیرون نمی‌رود. قبل از چاپ، یک بار کد را با گوشی خودت امتحان کن.</p>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-4 lg:bottom-6" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 rounded-3xl bg-slate-100 px-5 py-2.5 text-center text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-qr-toast></span></div>
</section>
