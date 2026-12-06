<?php
/**
 * Shop single — pricing cards (featured plan emphasised; per-plan CTA opens the request dialog with that plan) + includes/excludes.
 * $args: 'product'
 */
$p     = $args['product'];
$plans = (array) ($p['plans'] ?? array());
$inc   = (array) ($p['includes'] ?? array());
$exc   = (array) ($p['excludes'] ?? array());
if (!$plans && !$inc && !$exc) {
    return;
}
$yes = '<svg width="18" height="18" class="shrink-0 mt-0.5 text-emerald-300" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>';
$no  = '<svg width="18" height="18" class="shrink-0 mt-0.5 text-slate-500" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"/></svg>';
$cols = count($plans) >= 3 ? 'md:grid-cols-2 xl:grid-cols-3' : (count($plans) === 2 ? 'md:grid-cols-2 max-w-[52rem] mx-auto' : 'max-w-[28rem] mx-auto');
?>
<section id="plans" class="relative py-20 lg:py-28 border-t border-white/10 scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-plans-title">
    <div class="container mx-auto px-4 sm:px-6">
        <?php kmpr_srv_head('پلن‌ها و قیمت', $plans ? 'پلن مناسب کسب‌وکارتان را انتخاب کنید' : 'چه چیزهایی در قیمت هست؟', $plans ? 'قیمت‌ها شفاف است؛ بعد از تماس، پیش‌فاکتور دقیق دریافت می‌کنید.' : '', 'shop-plans-title', true); ?>

        <?php if ($plans) : ?>
            <div class="grid grid-cols-1 <?= esc_attr($cols); ?> gap-5 lg:gap-6 items-stretch" data-stagger="100">
                <?php foreach ($plans as $pl) :
                    $hot  = !empty($pl['featured']);
                    $old  = (int) ($pl['price_old'] ?? 0);
                    $now  = (int) ($pl['price'] ?? 0);
                    $disc = ($old > $now && $now > 0) ? (int) round(($old - $now) / $old * 100) : 0; ?>
                    <article class="relative flex flex-col rounded-3xl p-7 sm:p-8 transition-colors <?= $hot ? 'bg-slate-900 border-2 border-secondary/60 shadow-[0_20px_60px_-20px] shadow-secondary/40 xl:-translate-y-3' : 'bg-white/[0.025] border border-white/10 hover:border-white/20'; ?>" data-aos="fade-up">
                        <?php if ($hot) : ?>
                            <span class="absolute -top-3.5 start-7 px-3 py-1 rounded-full bg-secondary text-slate-950 text-xs font-black whitespace-nowrap">پیشنهاد من</span>
                        <?php endif; ?>
                        <h3 class="text-xl sm:text-2xl font-black <?= $hot ? 'text-secondary' : 'text-white'; ?>"><?= esc_html($pl['name']); ?></h3>
                        <?php if (!empty($pl['desc'])) : ?>
                            <p class="mt-2 text-sm text-slate-300 leading-relaxed"><?= esc_html($pl['desc']); ?></p>
                        <?php endif; ?>
                        <div class="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <bdi class="text-2xl font-black text-white"><?= esc_html($pl['price_label']); ?></bdi>
                            <?php if ($disc) : ?>
                                <del class="text-sm font-bold text-slate-400"><?= esc_html(kmpr_shop_money($old)); ?></del>
                                <span class="px-2 py-0.5 rounded-full bg-rose-500 text-white text-xs font-black whitespace-nowrap"><?= esc_html(kmpr_fa_num($disc)); ?>٪</span>
                            <?php endif; ?>
                        </div>
                        <?php if (!empty($pl['features'])) : ?>
                            <ul class="mt-6 pt-6 border-t border-white/10 space-y-3 flex-1">
                                <?php foreach ($pl['features'] as $f) :
                                    $ok = !empty($f['included']); ?>
                                    <li class="flex items-start gap-2.5 text-sm <?= $ok ? 'text-slate-200' : 'text-slate-400 line-through decoration-slate-600'; ?>">
                                        <?= $ok ? $yes : $no; ?>
                                        <span><span class="sr-only"><?= $ok ? 'دارد: ' : 'ندارد: '; ?></span><?= esc_html($f['text']); ?></span>
                                    </li>
                                <?php endforeach; ?>
                            </ul>
                        <?php else : ?>
                            <div class="flex-1"></div>
                        <?php endif; ?>
                        <button type="button" @click="$store.shop.request(<?= esc_attr(wp_json_encode((string) $pl['key'])); ?>)"
                                class="mt-8 inline-flex items-center justify-center w-full min-h-12 px-6 py-3 rounded-full text-sm font-black whitespace-nowrap transition-colors <?= $hot ? 'bg-secondary hover:bg-amber-500 text-slate-950' : 'bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-slate-100'; ?>">
                            <?= esc_html(($pl['cta'] ?? '') ?: 'درخواست ' . $pl['name']); ?>
                        </button>
                    </article>
                <?php endforeach; ?>
            </div>
        <?php endif; ?>

        <?php if ($inc || $exc) : ?>
            <div class="<?= $plans ? 'mt-12 lg:mt-16' : ''; ?> grid grid-cols-1 <?= ($inc && $exc) ? 'md:grid-cols-2' : 'max-w-[40rem] mx-auto'; ?> gap-5">
                <?php if ($inc) : ?>
                    <div class="p-6 sm:p-8 rounded-3xl bg-emerald-500/[0.06] border border-emerald-400/20" data-aos="fade-up">
                        <h3 class="text-lg font-black text-white mb-5">در قیمت هست</h3>
                        <ul class="space-y-3">
                            <?php foreach ($inc as $line) : ?>
                                <li class="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed"><?= $yes; ?><span><?= esc_html($line); ?></span></li>
                            <?php endforeach; ?>
                        </ul>
                    </div>
                <?php endif; ?>
                <?php if ($exc) : ?>
                    <div class="p-6 sm:p-8 rounded-3xl bg-white/[0.025] border border-white/10" data-aos="fade-up">
                        <h3 class="text-lg font-black text-white mb-5">جداگانه حساب می‌شود</h3>
                        <ul class="space-y-3">
                            <?php foreach ($exc as $line) : ?>
                                <li class="flex items-start gap-2.5 text-sm text-slate-300 leading-relaxed"><?= $no; ?><span><?= esc_html($line); ?></span></li>
                            <?php endforeach; ?>
                        </ul>
                    </div>
                <?php endif; ?>
            </div>
        <?php endif; ?>
    </div>
</section>
