<?php
/**
 * Home — shop teaser «فروشگاه / محصولات آماده»: up to 3 products (template-parts/shop/card.php, size sm)
 * + «همه محصولات». Copy and product pick in «صفحه اصلی › فروشگاه».
 * Renders nothing when the shop is off, the section is hidden or there are no published products.
 */
if (!function_exists('kmpr_shop_on') || !kmpr_shop_on() || !function_exists('kmpr_shop_products') || kmpr_field('home_shop_hide', false)) {
    return;
}
$ids      = array_values(array_filter(array_map('intval', (array) kmpr_field('home_shop_items', array()))));
$products = $ids ? (array) kmpr_shop_products(array('ids' => $ids, 'limit' => 3)) : array(); // picked order kept
if (!$products) {
    $products = (array) kmpr_shop_products(array('limit' => 3));
}
$products = array_slice(array_filter($products), 0, 3);
if (!$products) {
    return;
}
$count = count($products);
$grid  = $count === 1 ? 'max-w-md' : ($count === 2 ? 'sm:grid-cols-2 max-w-4xl' : 'sm:grid-cols-2 lg:grid-cols-3');
$url   = kmpr_shop_url();
$solo  = $count === 1; // one product: copy beside the card instead of a lone card under a wide header
$arrow = '<svg width="16" height="16" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>';
?>
<section class="relative py-16 lg:py-24 overflow-x-clip" aria-labelledby="home-shop-title">
    <div class="container mx-auto px-4 sm:px-6 <?= $solo ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16 lg:items-center' : ''; ?>">
        <header class="flex flex-col gap-6 mb-10 <?= $solo ? 'lg:items-start lg:mb-0' : 'lg:flex-row lg:items-end lg:justify-between lg:mb-12'; ?>">
            <div class="max-w-2xl">
                <span class="inline-flex items-center gap-2 text-xs font-black text-secondary mb-4" data-aos="fade-up"><span class="w-6 h-px bg-secondary"></span><?= esc_html(kmpr_field('home_shop_kicker')); ?></span>
                <h2 id="home-shop-title" class="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight" data-aos="fade-up"><?= esc_html(kmpr_field('home_shop_title')); ?></h2>
                <?php if (kmpr_field('home_shop_text')) : ?>
                    <p class="mt-4 text-sm sm:text-base text-slate-300 leading-8" data-aos="fade-up"><?= esc_html(kmpr_field('home_shop_text')); ?></p>
                <?php endif; ?>
            </div>
            <a href="<?= esc_url($url); ?>" class="hidden lg:inline-flex shrink-0 items-center justify-center gap-2 min-h-11 px-6 py-3 rounded-full border border-white/15 bg-white/5 text-slate-100 font-black whitespace-nowrap hover:border-secondary hover:text-secondary transition-colors" data-aos="fade-up"><?= esc_html(kmpr_field('home_shop_btn')); ?><?= $arrow; // phpcs:ignore -- static SVG ?></a>
        </header>

        <div class="grid gap-6 <?= esc_attr($solo ? 'max-w-md lg:max-w-none' : $grid); ?>">
            <?php foreach ($products as $product) : ?>
                <div class="min-w-0" data-aos="fade-up"><?php get_template_part('template-parts/shop/card', null, array('product' => $product, 'size' => 'sm')); ?></div>
            <?php endforeach; ?>
        </div>

        <div class="mt-10 flex justify-center lg:hidden <?= $solo ? 'lg:col-span-2' : ''; ?>">
            <a href="<?= esc_url($url); ?>" class="inline-flex items-center justify-center gap-2 min-h-11 px-6 py-3 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 font-black whitespace-nowrap transition-colors"><?= esc_html(kmpr_field('home_shop_btn')); ?><?= $arrow; // phpcs:ignore -- static SVG ?></a>
        </div>
    </div>
</section>
