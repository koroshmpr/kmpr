<?php
/**
 * Shop single — technical specs table (+ version / last update / delivery / support rows when present).
 * $args: 'product'
 */
$p    = $args['product'];
$rows = array_values(array_filter((array) ($p['specs'] ?? array()), function ($r) {
    return is_array($r) && !empty($r['label']);
}));
$have = array_map(function ($r) {
    return trim($r['label']);
}, $rows);
foreach (array('نسخه' => 'version', 'آخرین به‌روزرسانی' => 'updated', 'زمان تحویل' => 'delivery', 'پشتیبانی' => 'support') as $label => $key) {
    if (!empty($p[$key]) && !in_array($label, $have, true)) {
        $rows[] = array('label' => $label, 'value' => $p[$key]);
    }
}
if (!$rows) {
    return;
}
?>
<section id="specs" class="relative py-20 lg:py-28 border-t border-white/10 scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-specs-title">
    <div class="container mx-auto px-4 sm:px-6">
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-16">
            <div class="lg:col-span-4">
                <?php kmpr_srv_head('مشخصات', 'مشخصات فنی', 'جزئیات فنی و آنچه تحویل می‌گیرید، یک‌جا.', 'shop-specs-title'); ?>
            </div>
            <div class="lg:col-span-8 rounded-3xl border border-white/10 overflow-hidden" data-aos="fade-up">
                <table class="w-full text-sm sm:text-base">
                    <caption class="sr-only">مشخصات فنی <?= esc_html($p['title']); ?></caption>
                    <tbody>
                        <?php foreach ($rows as $r) : ?>
                            <tr class="odd:bg-white/[0.035] even:bg-transparent border-b border-white/5 last:border-0">
                                <th scope="row" class="w-[38%] sm:w-1/3 px-4 sm:px-6 py-4 text-start align-top font-bold text-slate-300"><?= esc_html($r['label']); ?></th>
                                <td class="px-4 sm:px-6 py-4 align-top font-bold text-slate-100 leading-relaxed break-words"><?= esc_html((string) ($r['value'] ?? '')); ?></td>
                            </tr>
                        <?php endforeach; ?>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</section>
