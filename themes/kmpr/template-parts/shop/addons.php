<?php
/**
 * Shop single — paid add-ons (id="addons", right after the plans). Each card toggles the add-on in $store.shop
 * (javascript/shop/index.js); the request dialog ticks the same keys and sends them as `addons`.
 * Data: kmpr_shop_product()['addons'] = [{key, name, desc, price, percent, period, period_label, price_label}] (active only).
 * $args: 'product'
 */
$p      = $args['product'];
$addons = array_values(array_filter((array) ($p['addons'] ?? array()), function ($a) {
    return is_array($a) && !empty($a['key']) && !empty($a['name']);
}));
if (!$addons) {
    return;
}
$n    = count($addons);
$cols = $n >= 3 ? 'md:grid-cols-2 xl:grid-cols-3' : ($n === 2 ? 'md:grid-cols-2 max-w-[52rem] mx-auto' : 'max-w-[28rem] mx-auto');
$plus = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
$tick = '<svg width="18" height="18" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>';
?>
<section id="addons" class="relative py-20 lg:py-28 border-t border-white/10 scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-addons-title">
    <div class="container mx-auto px-4 sm:px-6">
        <?php kmpr_srv_head('افزودنی‌ها', 'هر وقت لازم شد، بیشترش کنید', 'قابلیت‌های اختیاری کنار هر پلن؛ انتخاب‌هایتان خودکار در فرم درخواست می‌آید.', 'shop-addons-title', true); ?>

        <ul class="grid grid-cols-1 <?= esc_attr($cols); ?> gap-5 lg:gap-6 items-stretch" data-stagger="100">
            <?php foreach ($addons as $i => $a) :
                $k   = wp_json_encode((string) $a['key']);
                $on  = '$store.shop.hasAddon(' . $k . ')';
                $tid = 'shop-addon-' . $i;
                $per = (string) (($a['period_label'] ?? '') ?: ((($a['period'] ?? '') === 'yearly') ? 'سالانه' : 'یک‌بار')); ?>
                <li class="flex" data-aos="fade-up">
                    <article class="relative flex flex-col w-full p-6 sm:p-7 rounded-3xl border transition-colors"
                             :class="<?= esc_attr($on); ?> ? 'bg-secondary/[0.07] border-secondary/60' : 'bg-white/[0.025] border-white/10 hover:border-white/20'"
                             aria-labelledby="<?= esc_attr($tid); ?>">
                        <div class="flex items-start justify-between gap-3">
                            <h3 id="<?= esc_attr($tid); ?>" class="text-lg sm:text-xl font-black text-white"><?= esc_html($a['name']); ?></h3>
                            <span class="shrink-0 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/15 text-xs font-bold text-slate-200 whitespace-nowrap"><?= esc_html($per); ?></span>
                        </div>
                        <?php if (!empty($a['desc'])) : ?>
                            <p class="mt-2.5 text-sm text-slate-300 leading-relaxed"><?= esc_html($a['desc']); ?></p>
                        <?php endif; ?>
                        <div class="flex-1"></div>
                        <?php if (!empty($a['price_label'])) : ?>
                            <bdi class="block mt-5 text-lg sm:text-xl font-black text-white"><?= esc_html($a['price_label']); ?></bdi>
                        <?php endif; ?>
                        <button type="button" @click="$store.shop.toggleAddon(<?= esc_attr($k); ?>)"
                                :aria-pressed="<?= esc_attr($on); ?> ? 'true' : 'false'" aria-pressed="false"
                                :class="<?= esc_attr($on); ?> ? 'bg-secondary hover:bg-amber-500 text-slate-950 border-secondary' : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/15 text-slate-100'"
                                class="mt-6 inline-flex items-center justify-center gap-2 w-full min-h-12 px-6 py-3 rounded-full border text-sm font-black whitespace-nowrap transition-colors">
                            <span class="contents" x-show="!<?= esc_attr($on); ?>"><?= $plus; ?></span>
                            <span class="contents" x-show="<?= esc_attr($on); ?>" x-cloak><?= $tick; ?></span>
                            <span x-text="<?= esc_attr($on); ?> ? 'حذف از درخواست' : 'افزودن به درخواست'">افزودن به درخواست</span>
                        </button>
                    </article>
                </li>
            <?php endforeach; ?>
        </ul>

        <div x-show="$store.shop.addonList().length" x-cloak x-transition.opacity
             class="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 text-center" role="status">
            <p class="text-sm font-bold text-slate-200"><span x-text="$store.shop.fa($store.shop.addonList().length)"></span> افزودنی به درخواستتان اضافه شد.</p>
            <button type="button" @click="$store.shop.request()"
                    class="inline-flex items-center justify-center gap-2 min-h-12 px-8 py-3 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors">
                ثبت درخواست
            </button>
        </div>
    </div>
</section>
