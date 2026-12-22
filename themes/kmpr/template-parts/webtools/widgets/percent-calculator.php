<?php
/**
 * Widget «percent-calculator» — markup for javascript/webtools/percent-calculator.js.
 * Main path: pick the question in plain words, fill two fields → one big answer with one copy button.
 * Below, the reverse questions (old and new price, price before discount, price without tax, two discounts) in closed rows.
 * Nothing is stored or sent anywhere.
 *
 * @package KMPR
 */

$seg   = 'min-h-12 rounded-xl bg-white/[0.05] px-2 text-base font-black leading-6 text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$field = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-xl font-black text-slate-100 outline-none focus:border-amber-400/70';
$small = 'min-h-12 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-base text-slate-100 outline-none focus:border-amber-400/70';
$sum   = 'flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-base font-bold text-slate-100 hover:text-amber-200 [&::-webkit-details-marker]:hidden';
$plus  = '<svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';

$modes = array(
    'off'  => 'قیمت بعد از تخفیف',
    'of'   => 'چند درصدِ یک عدد',
    'what' => 'چند درصد می‌شود؟',
    'ud'   => 'زیاد یا کم کردن',
    'vat'  => 'قیمت با مالیات',
);

// The four fields of the main path; the script shows the two that the chosen question needs.
$main = array(
    // name => [label, placeholder, is a percent, start value]
    'x' => array('چه مقدار؟', '۴۵', false, ''),
    'a' => array('قیمت اصلی', '۴۵۰٬۰۰۰', false, ''),
    'p' => array('چند درصد؟', '۲۰', true, ''),
    'v' => array('نرخ مالیات', '۱۰', true, '۱۰'),
);

// Closed rows: key => [question, fields (name => label, placeholder, percent?, start value)].
$more = array(
    'chg' => array('قیمت قبلی و جدید را دارم؛ چند درصد فرق کرده؟', array(
        'a' => array('قیمت قبلی', '۸۰۰٬۰۰۰', false, ''),
        'b' => array('قیمت جدید', '۶۰۰٬۰۰۰', false, ''),
    )),
    'rev' => array('قیمت بعد از تخفیف را دارم؛ قبلش چند بوده؟', array(
        'a' => array('قیمت بعد از تخفیف', '۳۶۰٬۰۰۰', false, ''),
        'p' => array('درصد تخفیف', '۲۰', true, ''),
    )),
    'net' => array('قیمت با مالیات را دارم؛ بدون مالیات چند است؟', array(
        'a' => array('قیمت با مالیات', '۱٬۱۰۰٬۰۰۰', false, ''),
        'p' => array('نرخ مالیات', '۱۰', true, '۱۰'),
    )),
    'two' => array('دو تا تخفیف پشت سر هم دارم', array(
        'a' => array('قیمت اصلی', '۱٬۰۰۰٬۰۰۰', false, ''),
        'p' => array('تخفیف اول', '۲۰', true, ''),
        'q' => array('تخفیف دوم', '۱۰', true, ''),
    )),
);

$input = function ($name, $f, $class) {
    $in = '<input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" class="' . esc_attr($class . ($f[2] ? ' pe-9' : '')) . '" data-pc-in="' . esc_attr($name) . '"' . ($f[2] ? ' data-pc-pct' : '') . ' placeholder="' . esc_attr($f[1]) . '" value="' . esc_attr($f[3]) . '">';
    return $f[2] ? '<span class="relative block">' . $in . '<span class="pointer-events-none absolute inset-y-0 end-3 flex items-center text-lg font-black text-slate-400" aria-hidden="true">٪</span></span>' : $in;
};
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-pc aria-label="محاسبه درصد و تخفیف">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-x-8" data-pc-js hidden>

        <div class="grid min-w-0 gap-5">
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="pc-mode-l">۱. چی را حساب کنم؟</p>
                <div class="grid grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="pc-mode-l">
                    <?php foreach ($modes as $k => $label) : ?>
                        <button type="button" class="<?= esc_attr($seg . ($k === 'off' ? ' col-span-2' : '')); ?>" data-pc-mode="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'off' ? 'true' : 'false'; ?>"><?= esc_html($label); ?></button>
                    <?php endforeach; ?>
                </div>
            </div>
            <div>
                <p class="mb-2 text-base font-black text-slate-100">۲. عددها را بنویس</p>
                <div class="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-label="زیاد شود یا کم؟" data-pc-dirs hidden>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-pc-dir="up" aria-pressed="true">زیاد شود</button>
                    <button type="button" class="<?= esc_attr($seg); ?>" data-pc-dir="down" aria-pressed="false">کم شود</button>
                </div>
                <div class="grid grid-cols-[minmax(0,1fr)_7rem] gap-2" data-pc-form="main">
                    <?php foreach ($main as $name => $f) : ?>
                        <label class="block min-w-0"<?= in_array($name, array('x', 'v'), true) ? ' hidden' : ''; ?>>
                            <span class="mb-1 block text-sm text-slate-300" data-pc-label><?= esc_html($f[0]); ?></span>
                            <?= $input($name, $f, $field); // phpcs:ignore -- escaped inside ?>
                        </label>
                    <?php endforeach; ?>
                </div>
                <div class="mt-2 grid grid-cols-5 gap-2" role="group" aria-label="درصدهای پرکاربرد" data-pc-chips>
                    <?php foreach (array(10 => '۱۰', 15 => '۱۵', 20 => '۲۰', 30 => '۳۰', 50 => '۵۰') as $n => $fa) : ?>
                        <button type="button" class="min-h-11 rounded-xl border border-white/15 text-base font-bold text-slate-200 transition-colors hover:bg-white/5 aria-pressed:border-amber-400 aria-pressed:text-amber-300" data-pc-chip="<?= (int) $n; ?>" aria-pressed="false">&#x061C;<?= esc_html($fa); ?>٪</button>
                    <?php endforeach; ?>
                </div>
                <p class="mt-2 text-xs leading-6 text-slate-400" data-pc-hint></p>
            </div>
        </div>

        <div class="grid min-w-0 gap-4">
            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-pc-answer aria-live="polite"></div>
            <ul class="divide-y divide-white/10 rounded-2xl border border-white/10 px-4 empty:hidden" data-pc-extra></ul>

            <div class="divide-y divide-white/10 rounded-2xl border border-white/10 px-4">
                <?php foreach ($more as $key => $row) : ?>
                    <details class="group">
                        <summary class="<?= esc_attr($sum); ?>"><span><?= esc_html($row[0]); ?></span><?= $plus; // phpcs:ignore -- static SVG ?></summary>
                        <div class="grid gap-3 pb-5" data-pc-form="<?= esc_attr($key); ?>">
                            <div class="grid grid-cols-2 gap-2">
                                <?php foreach ($row[1] as $name => $f) : ?>
                                    <label class="block min-w-0<?= $key === 'two' && $name === 'a' ? ' col-span-2' : ''; ?>">
                                        <span class="mb-1 block text-sm text-slate-300"><?= esc_html($f[0]); ?></span>
                                        <?= $input($name, $f, $small); // phpcs:ignore -- escaped inside ?>
                                    </label>
                                <?php endforeach; ?>
                            </div>
                            <div class="min-w-0 empty:hidden" data-pc-out aria-live="polite"></div>
                        </div>
                    </details>
                <?php endforeach; ?>
            </div>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-pc-toast></span></div>
</section>
