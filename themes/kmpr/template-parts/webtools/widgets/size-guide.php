<?php
/**
 * Widget «size-guide» — markup for javascript/webtools/size-guide.js.
 * Pick what you buy, write the body measurement → size; each tab shows how to measure (measure-figure.php).
 * Nothing is stored or sent anywhere.
 *
 * @package KMPR
 */

$seg   = 'min-h-12 rounded-xl bg-white/[0.05] px-2 text-base font-black leading-6 text-slate-300 transition-colors hover:text-white aria-pressed:bg-amber-400 aria-pressed:text-slate-950';
$sub   = 'min-h-11 rounded-xl border border-white/15 px-2 text-sm font-bold text-slate-200 transition-colors hover:bg-white/5 aria-pressed:border-amber-400 aria-pressed:text-amber-300';
$field = 'min-h-14 w-full min-w-0 rounded-xl border border-white/15 bg-slate-950/70 px-3 text-center text-xl font-black text-slate-100 outline-none focus:border-amber-400/70';
$tabs  = array('shoe' => 'کفش', 'women' => 'لباس زنانه', 'men' => 'لباس مردانه', 'kid' => 'لباس بچه', 'ring' => 'انگشتر');

$input = function ($name, $label, $ph, $attr = '') use ($field) {
    return '<label class="block min-w-0"' . $attr . '><span class="mb-1 block text-sm text-slate-300">' . esc_html($label) . '</span>'
        . '<input type="text" inputmode="decimal" maxlength="6" autocomplete="off" enterkeyhint="done" class="' . esc_attr($field) . '" data-ms-in="' . esc_attr($name) . '" placeholder="' . esc_attr($ph) . '"></label>';
};
$how = array(
    'shoe'  => array('foot', 'طول پا را این‌طور بگیر', array('عصر، با جورابی که می‌پوشی، روی یک کاغذ بایست و پاشنه را به دیوار بچسبان.', 'جلوی بلندترین انگشت خط بکش و از لبه‌ی دیوار تا خط را اندازه بگیر.', 'هر دو پا را بگیر و عدد بزرگ‌تر را بنویس.')),
    'women' => array('women', 'متر را کجا بگذارم؟', array('دور سینه: برجسته‌ترین جای سینه؛ متر پشت بدن هم صاف باشد.', 'دور کمر: باریک‌ترین جا، کمی بالای ناف.', 'دور باسن: پهن‌ترین جا؛ پاها کنار هم.')),
    'men'   => array('men', 'متر را کجا بگذارم؟', array('دور سینه: زیر بغل و روی پهن‌ترین جای سینه.', 'دور کمر: همان‌جا که شلوار را می‌بندی.', 'دور گردن: پایین گردن؛ یک انگشت زیر متر جا باشد.')),
    'kid'   => array('height', 'قد بچه را این‌طور بگیر', array('بدون کفش پشت به دیوار بایستد و روبه‌رو را نگاه کند.', 'یک کتاب صاف روی سرش بگذار و زیرش خط بکش.', 'نوزاد را خوابیده، از سر تا پاشنه اندازه بگیر.')),
    'ring'  => array('finger', 'دور انگشت را این‌طور بگیر', array('نخ یا نوار کاغذ باریک را دور انگشت، جای انگشتر، بپیچ؛ نه شل نه سفت.', 'جایی که به هم می‌رسد علامت بزن و طولش را با خط‌کش بخوان.', 'از بند انگشت هم باید رد شود. دست سرد کوچک‌تر است؛ عصر اندازه بگیر.')),
);
?>
<section class="scroll-mt-28 rounded-3xl border border-white/10 bg-slate-900/60 p-4 md:p-6" data-sg aria-label="راهنمای سایز">
    <noscript><p class="text-slate-300">برای این ابزار، جاوااسکریپت مرورگر را روشن کن.</p></noscript>
    <div class="grid items-start gap-6 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-x-8" data-ms-js hidden>
        <div class="grid min-w-0 gap-5">
            <div>
                <p class="mb-2 text-base font-black text-slate-100" id="sg-tab-l">۱. سایز چی را می‌خواهی؟</p>
                <div class="grid grid-cols-6 gap-1 rounded-2xl bg-slate-950/70 p-1" role="group" aria-labelledby="sg-tab-l">
                    <?php foreach ($tabs as $k => $label) : ?>
                        <button type="button" class="<?= esc_attr($seg . (in_array($k, array('kid', 'ring'), true) ? ' col-span-3' : ' col-span-2')); ?>" data-ms-mode="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'shoe' ? 'true' : 'false'; ?>"><?= esc_html($label); ?></button>
                    <?php endforeach; ?>
                </div>
            </div>
            <div>
                <p class="mb-2 text-base font-black text-slate-100">۲. اندازه‌ات را بنویس</p>
                <?php // phpcs:disable -- escaped inside the helper ?>
                <div class="grid gap-3" data-ms-pane="shoe">
                    <div class="grid grid-cols-3 gap-2" role="group" aria-label="برای چه کسی؟">
                        <?php foreach (array('women' => 'زنانه', 'men' => 'مردانه', 'kid' => 'بچگانه') as $k => $l) : ?><button type="button" class="<?= esc_attr($sub); ?>" data-sg-who="<?= esc_attr($k); ?>" aria-pressed="<?= $k === 'women' ? 'true' : 'false'; ?>"><?= esc_html($l); ?></button><?php endforeach; ?>
                    </div>
                    <?= $input('foot', 'طول پا به سانت', '۲۴٫۵'); ?>
                </div>
                <div class="grid grid-cols-3 gap-2" data-ms-pane="women" hidden><?= $input('bust', 'دور سینه', '۹۲') . $input('waist', 'دور کمر', '۷۶') . $input('hip', 'دور باسن', '۱۰۰'); ?></div>
                <div class="grid grid-cols-3 gap-2" data-ms-pane="men" hidden><?= $input('chest', 'دور سینه', '۱۰۰') . $input('belly', 'دور کمر', '۸۶') . $input('neck', 'دور گردن', '۴۰'); ?></div>
                <div data-ms-pane="kid" hidden><?= $input('tall', 'قد بچه به سانت', '۱۰۸'); ?></div>
                <div class="grid gap-3" data-ms-pane="ring" hidden>
                    <div class="grid grid-cols-2 gap-2" role="group" aria-label="چی را اندازه گرفتی؟">
                        <button type="button" class="<?= esc_attr($sub); ?>" data-sg-by="round" aria-pressed="true">دور انگشت</button>
                        <button type="button" class="<?= esc_attr($sub); ?>" data-sg-by="dia" aria-pressed="false">قطر یک انگشتر</button>
                    </div>
                    <?= $input('round', 'دور انگشت به میلی‌متر', '۵۴', ' data-sg-field="round"') . $input('dia', 'قطر داخل انگشتر به میلی‌متر', '۱۷٫۲', ' data-sg-field="dia" hidden'); ?>
                </div>
                <?php // phpcs:enable ?>
                <p class="mt-2 text-xs leading-6 text-slate-400">سایز برندها کمی با هم فرق دارد؛ اگر فروشنده جدول خودش را دارد، همان را ملاک بگیر.</p>
            </div>
        </div>
        <div class="grid min-w-0 gap-4">
            <div class="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/60 p-5 md:p-6" data-ms-answer aria-live="polite"></div>
            <ul class="divide-y divide-white/10 rounded-2xl border border-white/10 px-4 empty:hidden" data-ms-rows></ul>
            <?php foreach ($how as $k => $h) {
                get_template_part('template-parts/webtools/measure-figure', null, array('key' => $h[0], 'title' => $h[1], 'steps' => $h[2], 'how' => $k, 'hidden' => $k !== 'shoe'));
            } ?>
            <details class="group rounded-2xl border border-white/10 px-4" data-ms-pane="shoe">
                <summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 py-3 text-base font-bold text-slate-100 hover:text-amber-200 [&::-webkit-details-marker]:hidden"><span>سایز کفش را دارم؛ طول پا چند سانت است؟</span><svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></summary>
                <div class="grid gap-3 pb-5"><?= $input('eu', 'سایز کفش (اروپایی)', '۴۲'); // phpcs:ignore -- escaped inside ?><p class="text-base font-bold leading-8 text-slate-100 empty:hidden" data-sg-back aria-live="polite"></p></div>
            </details>
        </div>
    </div>
    <div class="pointer-events-none fixed inset-x-0 bottom-28 z-50 lg:bottom-6 flex justify-center px-4" aria-live="polite"><span class="min-w-0 max-w-sm translate-y-4 truncate rounded-full bg-slate-100 px-5 py-2.5 text-sm font-bold text-slate-950 opacity-0 shadow-lg transition duration-200" data-ms-toast></span></div>
</section>
