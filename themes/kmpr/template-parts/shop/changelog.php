<?php
/**
 * Shop single — version history timeline (id="changelog"): newest release open, older ones in <details>.
 * Data: kmpr_shop_product()['changelog'] = [{version, date (shamsi), date_raw (Ymd), items[]}], newest first.
 * $args: 'product'
 */
$p   = $args['product'];
$log = array_values(array_filter((array) ($p['changelog'] ?? array()), function ($e) {
    return is_array($e) && (!empty($e['version']) || !empty($e['items']));
}));
if (!$log) {
    return;
}
$latest = $log[0];
$last   = (string) (($latest['date'] ?? '') ?: ($p['updated'] ?? ''));
$tick   = '<svg width="16" height="16" class="shrink-0 mt-1 text-secondary" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>';

/** Machine date (Y-m-d) for <time datetime> from Ymd. */
$iso = function ($e) {
    $raw = (string) ($e['date_raw'] ?? '');
    return preg_match('/^(\d{4})(\d{2})(\d{2})$/', $raw, $m) ? $m[1] . '-' . $m[2] . '-' . $m[3] : '';
};
/** Version chip + date line. */
$head = function ($e, $is_new) use ($iso) {
    $d = $iso($e);
    ?>
    <span class="flex flex-wrap items-center gap-2">
        <?php if (!empty($e['version'])) : ?>
            <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-black whitespace-nowrap <?= $is_new ? 'bg-secondary text-slate-950' : 'bg-white/[0.06] border border-white/15 text-slate-100'; ?>">نسخه <bdi class="ms-1"><?= esc_html(kmpr_fa_num($e['version'])); ?></bdi></span>
        <?php endif; ?>
        <?php if ($is_new) : ?>
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-[11px] font-black text-emerald-200 whitespace-nowrap">آخرین نسخه</span>
        <?php endif; ?>
        <?php if (!empty($e['date'])) : ?>
            <time <?= $d ? 'datetime="' . esc_attr($d) . '"' : ''; ?> class="text-xs font-bold text-slate-400"><?= esc_html(kmpr_fa_num($e['date'])); ?></time>
        <?php endif; ?>
    </span>
    <?php
};
$items = function ($e) use ($tick) {
    $list = array_filter(array_map('trim', (array) ($e['items'] ?? array())));
    if (!$list) {
        return;
    }
    ?>
    <ul class="mt-4 space-y-2.5">
        <?php foreach ($list as $line) : ?>
            <li class="flex items-start gap-2.5 text-sm sm:text-base text-slate-200 leading-relaxed"><?= $tick; ?><span class="min-w-0"><?= esc_html($line); ?></span></li>
        <?php endforeach; ?>
    </ul>
    <?php
};
$dot = 'absolute top-6 -start-[calc(0.5rem+1px)] size-4 rounded-full border-2';
?>
<section id="changelog" class="relative py-20 lg:py-28 border-t border-white/10 scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-changelog-title">
    <div class="container mx-auto px-4 sm:px-6">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
            <div class="lg:col-span-4">
                <?php kmpr_srv_head('تاریخچه نسخه‌ها', 'همیشه در حال بهتر شدن', 'این محصول مدام به‌روز می‌شود؛ هر نسخه چه چیزی اضافه کرد، این‌جاست.', 'shop-changelog-title'); ?>
                <?php if ($last) : ?>
                    <p class="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.04] border border-white/10 text-xs sm:text-sm font-bold text-slate-200">
                        <span class="size-2 rounded-full shrink-0 bg-emerald-400" aria-hidden="true"></span>
                        آخرین به‌روزرسانی: <?= esc_html(kmpr_fa_num($last)); ?>
                    </p>
                <?php endif; ?>
            </div>
            <ol class="lg:col-span-8 relative ms-2 border-s border-white/10 space-y-4" data-aos="fade-up">
                <?php foreach ($log as $n => $e) :
                    $new = $n === 0; ?>
                    <li class="relative ps-6 sm:ps-8">
                        <span class="<?= esc_attr($dot); ?> <?= $new ? 'bg-secondary border-secondary shadow-[0_0_0_4px] shadow-secondary/20' : 'bg-slate-950 border-slate-500'; ?>" aria-hidden="true"></span>
                        <?php if ($new) : ?>
                            <article class="p-5 sm:p-6 rounded-3xl bg-slate-900/80 border border-secondary/30">
                                <h3 class="sr-only">نسخه <?= esc_html(kmpr_fa_num((string) ($e['version'] ?? ''))); ?></h3>
                                <?php $head($e, true); $items($e); ?>
                            </article>
                        <?php else : ?>
                            <details class="group rounded-3xl bg-white/[0.025] border border-white/10 open:border-white/20 transition-colors">
                                <summary class="flex items-center justify-between gap-3 min-h-14 px-5 sm:px-6 py-3 cursor-pointer list-none [&::-webkit-details-marker]:hidden rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary">
                                    <h3 class="min-w-0"><?php $head($e, false); ?></h3>
                                    <svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                                </summary>
                                <div class="px-5 sm:px-6 pb-5 -mt-2"><?php $items($e); ?></div>
                            </details>
                        <?php endif; ?>
                    </li>
                <?php endforeach; ?>
            </ol>
        </div>
    </div>
</section>
