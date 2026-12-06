<?php
/**
 * Shop single — feature groups grid («امکانات»).
 * $args: 'product'
 */
$p      = $args['product'];
$groups = array_values(array_filter((array) ($p['groups'] ?? array()), function ($g) {
    return is_array($g) && !empty($g['title']);
}));
if (!$groups) {
    return;
}
?>
<section id="features" class="relative py-20 lg:py-28 scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-features-title">
    <div class="container mx-auto px-4 sm:px-6">
        <?php kmpr_srv_head('امکانات', 'هر چیزی که در ' . $p['title'] . ' دارید', '', 'shop-features-title'); ?>
        <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 lg:gap-5" data-stagger="70">
            <?php foreach ($groups as $g) : ?>
                <article class="spotlight flex flex-col p-6 sm:p-7 rounded-3xl bg-white/[0.025] border border-white/10 hover:border-secondary/40 transition-colors" data-aos="fade-up">
                    <div class="flex items-center gap-3">
                        <span class="size-12 shrink-0 rounded-2xl bg-secondary/10 border border-secondary/25 text-secondary flex items-center justify-center"><?= kmpr_shop_icon($g['icon'] ?: 'bolt', 24); ?></span>
                        <h3 class="text-lg font-black text-white leading-snug"><?= esc_html($g['title']); ?></h3>
                    </div>
                    <?php if (!empty($g['intro'])) : ?>
                        <p class="mt-4 text-sm text-slate-300 leading-loose"><?= esc_html($g['intro']); ?></p>
                    <?php endif; ?>
                    <?php if (!empty($g['items'])) : ?>
                        <ul class="mt-5 pt-5 border-t border-white/10 space-y-3">
                            <?php foreach ($g['items'] as $it) : ?>
                                <li class="flex items-start gap-2.5">
                                    <svg width="18" height="18" class="shrink-0 mt-0.5 text-secondary" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>
                                    <span class="text-sm leading-relaxed">
                                        <span class="font-bold text-slate-100"><?= esc_html($it['title'] ?? ''); ?></span>
                                        <?php if (!empty($it['desc'])) : ?><span class="block mt-0.5 text-slate-400"><?= esc_html($it['desc']); ?></span><?php endif; ?>
                                    </span>
                                </li>
                            <?php endforeach; ?>
                        </ul>
                    <?php endif; ?>
                </article>
            <?php endforeach; ?>
        </div>
    </div>
</section>
