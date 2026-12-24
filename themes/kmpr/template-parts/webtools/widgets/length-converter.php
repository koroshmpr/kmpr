<?php
/**
 * Widget «length-converter» — markup for javascript/webtools/length-converter.js.
 * Four questions: height cm → feet/inches, feet/inches → cm, any length unit, screen inches → cm.
 * Nothing is stored or sent anywhere.
 *
 * @package KMPR
 */

$seg    = 'min-h-12 rounded-xl bg-white/[0.05] px-2 text-base font-black leading-6 text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$field  = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-xl font-black text-slate-100 outline-none focus:border-amber-400/70';
$select = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-base font-bold text-slate-100 outline-none focus:border-amber-400/70';
$units  = array('mm' => 'میلی‌متر', 'cm' => 'سانتی‌متر', 'm' => 'متر', 'km' => 'کیلومتر', 'in' => 'اینچ', 'ft' => 'فوت', 'yd' => 'یارد', 'mi' => 'مایل');
$modes  = array('cm' => 'قد: سانت به فوت', 'ft' => 'قد: فوت به سانت', 'len' => 'واحدهای دیگر', 'tv' => 'تلویزیون و مانیتور');

$input = function ($name, $label, $ph) use ($field) {
    return '<label class="block min-w-0"><span class="mb-1 block text-sm text-slate-300">' . esc_html($label) . '</span>'
        . '<input type="text" inputmode="decimal" maxlength="16" autocomplete="off" enterkeyhint="done" class="' . esc_attr($field) . '" data-ms-in="' . esc_attr($name) . '" placeholder="' . esc_attr($ph) . '"></label>';
};
$unit = function ($name, $label, $on) use ($select, $units) {
    $o = '';
    foreach ($units as $k => $u) {
        $o .= '<option value="' . esc_attr($k) . '"' . ($k === $on ? ' selected' : '') . '>' . esc_html($u) . '</option>';
    }
    return '<label class="block min-w-0"><span class="mb-1 block text-sm text-slate-300">' . esc_html($label) . '</span><select class="' . esc_attr($select) . '" data-ms-in="' . esc_attr($name) . '">' . $o . '</select></label>';
};
?>
<section class="rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-lc aria-label="تبدیل قد و اندازه">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-x-8" data-ms-js hidden>
        <div class="grid min-w-0 gap-5">
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="lc-mode-l">۱. چی را تبدیل کنم؟</p>
                <div class="grid grid-cols-2 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="lc-mode-l">
                    <?php foreach ($modes as $k => $label) : ?>
                        <button type="button" class="<?= esc_attr($seg); ?>" data-ms-mode="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'cm' ? 'true' : 'false'; ?>"><?= esc_html($label); ?></button>
                    <?php endforeach; ?>
                </div>
            </div>
            <div>
                <p class="mb-2 text-base font-black text-slate-100">۲. عدد را بنویس</p>
                <?php // phpcs:disable -- escaped inside the helpers ?>
                <div data-ms-pane="cm"><?= $input('cm', 'قد به سانت', '۱۷۵'); ?></div>
                <div class="grid grid-cols-2 gap-2" data-ms-pane="ft" hidden><?= $input('ft', 'فوت', '۵') . $input('inch', 'اینچ', '۹'); ?></div>
                <div class="grid gap-3" data-ms-pane="len" hidden>
                    <?= $input('n', 'اندازه', '۱۰'); ?>
                    <div class="grid grid-cols-[minmax(0,1fr)_3rem_minmax(0,1fr)] items-end gap-2">
                        <?= $unit('from', 'از', 'in'); ?>
                        <button type="button" class="inline-flex h-14 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/5" data-ms-swap aria-label="جابه‌جا کردن دو واحد"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h15l-4-4M20 15H5l4 4"/></svg></button>
                        <?= $unit('to', 'به', 'cm'); ?>
                    </div>
                </div>
                <div data-ms-pane="tv" hidden><?= $input('d', 'چند اینچ است؟', '۵۵'); ?></div>
                <?php // phpcs:enable ?>
            </div>
        </div>
        <div class="grid min-w-0 gap-4">
            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-ms-answer aria-live="polite"></div>
            <ul class="divide-y divide-white/10 rounded-2xl border border-white/10 px-4 empty:hidden" data-ms-rows></ul>
            <?php get_template_part('template-parts/webtools/measure-figure', null, array('key' => 'height', 'title' => 'قدت را درست اندازه بگیر', 'steps' => array(
                'بدون کفش، پشت به دیوار صاف بایست؛ پاشنه‌ها به دیوار بچسبد و روبه‌رو را نگاه کن.',
                'یک کتاب را صاف روی سرت بگذار و زیر آن روی دیوار خط بکش.',
                'از زمین تا خط را با متر بخوان. صبح‌ها قد کمی بلندتر از شب است.',
            ))); ?>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-ms-toast></span></div>
</section>
