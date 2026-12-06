<?php
/**
 * Shop single — related products (card.php) + related services links.
 * $args: 'product'
 */
$p        = $args['product'];
$related  = array_values(array_filter(array_map('kmpr_shop_product', array_slice(array_map('intval', (array) ($p['related_ids'] ?? array())), 0, 3))));
$services = array_values(array_filter(array_map('intval', (array) ($p['service_ids'] ?? array())), function ($id) {
    return $id && get_post_status($id) === 'publish';
}));
if (!$related && !$services) {
    return;
}
?>
<section class="relative py-20 lg:py-28 border-t border-white/10" aria-labelledby="shop-related-title">
    <div class="container mx-auto px-4 sm:px-6">
        <?php if ($related) : ?>
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-6">
                <?php kmpr_srv_head('محصولات مرتبط', 'شاید این‌ها هم به کارتان بیاید', '', 'shop-related-title'); ?>
                <a href="<?= esc_url(kmpr_shop_url()); ?>" class="self-start sm:self-auto mb-10 lg:mb-14 inline-flex items-center gap-2 min-h-11 px-6 py-3 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors">
                    همه محصولات
                    <svg width="16" height="16" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>
                </a>
            </div>
            <ul class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6" role="list" data-stagger="90">
                <?php foreach ($related as $rp) : ?>
                    <li data-aos="fade-up"><?php get_template_part('template-parts/shop/card', null, array('product' => $rp, 'size' => 'md', 'heading' => 'h3')); ?></li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>

        <?php if ($services) : ?>
            <div class="<?= $related ? 'mt-12 lg:mt-16' : ''; ?> p-6 sm:p-8 rounded-3xl bg-white/[0.025] border border-white/10" data-aos="fade-up">
                <<?= $related ? 'h3' : 'h2 id="shop-related-title"'; ?> class="text-lg sm:text-xl font-black text-white">خدمات مرتبط</<?= $related ? 'h3' : 'h2'; ?>>
                <p class="mt-2 text-sm text-slate-300 leading-relaxed">برای شخصی‌سازی بیشتر، سئو، سرعت یا پشتیبانی بعد از خرید:</p>
                <ul class="mt-5 flex flex-wrap gap-2.5">
                    <?php foreach ($services as $sid) : ?>
                        <li>
                            <a href="<?= esc_url(get_permalink($sid)); ?>" class="inline-flex items-center gap-2.5 min-h-11 px-5 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-secondary/40 text-sm font-bold text-slate-100 whitespace-nowrap transition-colors">
                                <span class="text-secondary"><?= function_exists('kmpr_service_icon') ? kmpr_service_icon($sid, 18) : ''; ?></span>
                                <?= esc_html(get_the_title($sid)); ?>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </div>
        <?php endif; ?>
    </div>
</section>
