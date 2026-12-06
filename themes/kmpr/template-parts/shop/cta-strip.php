<?php
/**
 * Shop — small "ready-made products for this" strip (services / portfolio singles, home).
 * $args: 'products' (arrays from kmpr_shop_product()), 'title' (h2 text), 'text' (optional), 'id' (optional heading id)
 */
if (!function_exists('kmpr_shop_on') || !kmpr_shop_on()) {
    return;
}
$products = array_values(array_filter((array) ($args['products'] ?? array()), 'is_array'));
if (!$products) {
    return;
}
$products = array_slice($products, 0, 3);
$sid      = $args['id'] ?? 'shop-strip-title';
$title    = ($args['title'] ?? '') ?: 'محصولات آماده برای همین کار';
?>
<section class="relative py-16 lg:py-20 border-t border-white/10" aria-labelledby="<?= esc_attr($sid); ?>">
    <div class="container mx-auto px-4 sm:px-6">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 lg:mb-10">
            <div class="max-w-[40rem]">
                <span class="inline-flex items-center gap-2 text-xs font-black text-secondary mb-3"><span class="w-6 h-px bg-secondary"></span>فروشگاه</span>
                <h2 id="<?= esc_attr($sid); ?>" class="text-2xl sm:text-3xl font-black text-white leading-tight"><?= esc_html($title); ?></h2>
                <p class="mt-3 text-sm sm:text-base text-slate-300 leading-loose"><?= esc_html(($args['text'] ?? '') ?: 'نسخه آماده و تست‌شده، سریع‌تر و به‌صرفه‌تر از سفارش از صفر؛ با نصب، شخصی‌سازی و پشتیبانی.'); ?></p>
            </div>
            <a href="<?= esc_url(kmpr_shop_url()); ?>"
               class="self-start sm:self-auto inline-flex items-center gap-2 min-h-11 px-6 py-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors">
                همه محصولات
                <svg width="16" height="16" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>
            </a>
        </div>
        <ul class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5" role="list">
            <?php foreach ($products as $product) : ?>
                <li><?php get_template_part('template-parts/shop/card', null, array('product' => $product, 'size' => 'sm', 'heading' => 'h3')); ?></li>
            <?php endforeach; ?>
        </ul>
    </div>
</section>
