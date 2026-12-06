<?php
/**
 * Shop single — buy box: category chips, H1, tagline, status, badges, price, plan picker, highlights, CTAs, contact, trust, meta.
 * $args: 'product', 'boot' (kmpr_shop_request_boot()), 'settings', 'has_demo' (bool), 'default_plan'
 * id="request" is the no-JS fallback target of «…#request» links (JS opens the request dialog instead).
 */
$p      = $args['product'];
$boot   = (array) ($args['boot'] ?? array());
$s      = (array) ($args['settings'] ?? array());
$plans  = (array) ($p['plans'] ?? array());
$def    = (string) ($args['default_plan'] ?? '');
$status = $p['status'] ?? 'available';
$st_cls = array(
    'available' => 'bg-emerald-400/15 text-emerald-200 border-emerald-400/30',
    'preorder'  => 'bg-sky-400/15 text-sky-200 border-sky-400/30',
    'soon'      => 'bg-amber-400/15 text-amber-200 border-amber-400/30',
);
$st_dot = array('available' => 'bg-emerald-400', 'preorder' => 'bg-sky-400', 'soon' => 'bg-amber-400');
$check  = '<svg width="18" height="18" class="shrink-0 mt-0.5 text-secondary" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>';

/** One price block (product or plan). */
$price_block = function ($label, $old, $now, $mode) {
    $disc = ($old > 0 && $now > 0 && $old > $now && $mode !== 'quote') ? (int) round(($old - $now) / $old * 100) : 0;
    ?>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <bdi class="text-2xl sm:text-3xl font-black text-white"><?= esc_html($label); ?></bdi>
        <?php if ($disc > 0) : ?>
            <del class="text-sm font-bold text-slate-400"><?= esc_html(kmpr_shop_money((int) $old)); ?></del>
            <span class="px-2.5 py-1 rounded-full bg-rose-500 text-white text-xs font-black whitespace-nowrap"><?= esc_html(kmpr_fa_num($disc)); ?>٪ تخفیف</span>
        <?php endif; ?>
    </div>
    <?php
};
// Changelog → «نسخه x · به‌روزرسانی مداوم» link in the box (version then leaves the meta line).
$log     = (array) ($p['changelog'] ?? array());
$log_ver = $log ? (string) (($p['version'] ?? '') ?: ($log[0]['version'] ?? '')) : '';
$meta = array_values(array_filter(array(
    !empty($p['sku']) ? 'کد محصول: <bdi>' . esc_html($p['sku']) . '</bdi>' : '',
    (!empty($p['version']) && !$log) ? 'نسخه ' . esc_html(kmpr_fa_num($p['version'])) : '',
    !empty($p['updated']) ? 'به‌روزرسانی: ' . esc_html(kmpr_fa_num($p['updated'])) : '',
)));
$trust = array_filter(array(
    !empty($p['delivery']) ? array('truck', 'تحویل: ' . $p['delivery']) : null,
    !empty($p['support']) ? array('shield', $p['support']) : null,
));
foreach (array_slice((array) ($s['guarantees'] ?? array()), 0, max(0, 4 - count($trust))) as $g) {
    $trust[] = array('check', $g);
}
?>
<div id="request" class="scroll-mt-32 lg:scroll-mt-40">
    <?php if (!empty($p['cats'])) : ?>
        <ul class="flex flex-wrap gap-2 mb-4">
            <?php foreach ($p['cats'] as $c) : ?>
                <li><a href="<?= esc_url($c['url']); ?>" class="inline-flex items-center min-h-8 px-3 py-1 rounded-full bg-white/[0.05] border border-white/10 hover:border-secondary/40 text-xs font-bold text-slate-200 hover:text-white transition-colors"><?= esc_html($c['name']); ?></a></li>
            <?php endforeach; ?>
        </ul>
    <?php endif; ?>

    <h1 class="text-3xl leading-[1.35] sm:text-4xl xl:text-[2.75rem] xl:leading-[1.3] font-black text-white tracking-tight"><?= esc_html($p['title']); ?></h1>
    <?php if (!empty($p['tagline'])) : ?>
        <p class="mt-4 text-base lg:text-lg text-slate-300 leading-loose"><?= esc_html($p['tagline']); ?></p>
    <?php endif; ?>

    <div class="mt-5 flex flex-wrap items-center gap-2">
        <?php if (!empty($p['status_label'])) : ?>
            <span class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-black whitespace-nowrap <?= esc_attr($st_cls[$status] ?? $st_cls['available']); ?>">
                <span class="size-2 rounded-full shrink-0 <?= esc_attr($st_dot[$status] ?? 'bg-emerald-400'); ?>" aria-hidden="true"></span><?= esc_html($p['status_label']); ?>
            </span>
        <?php endif; ?>
        <?php foreach ((array) ($p['badges'] ?? array()) as $b) : ?>
            <span class="px-3 py-1.5 rounded-full bg-secondary/10 border border-secondary/25 text-xs font-bold text-amber-200"><?= esc_html($b); ?></span>
        <?php endforeach; ?>
    </div>

    <div class="mt-6 p-5 sm:p-6 rounded-3xl bg-slate-900/80 border border-white/10 backdrop-blur-xl">
        <!-- Price (follows the selected plan) -->
        <div aria-live="polite">
            <?php if ($plans) :
                foreach ($plans as $pl) : ?>
                    <div <?= $pl['key'] === $def ? '' : 'x-cloak'; ?> x-show="$store.shop.plan === <?= esc_attr(wp_json_encode((string) $pl['key'])); ?>">
                        <span class="block text-xs font-bold text-slate-400 mb-1.5">قیمت پلن <?= esc_html($pl['name']); ?></span>
                        <?php $price_block($pl['price_label'], (int) ($pl['price_old'] ?? 0), (int) ($pl['price'] ?? 0), $p['price_mode'] ?? ''); ?>
                    </div>
                <?php endforeach;
            else : ?>
                <span class="block text-xs font-bold text-slate-400 mb-1.5">قیمت</span>
                <?php $price_block($p['price_label'], (int) ($p['price_old'] ?? 0), (int) ($p['price'] ?? 0), $p['price_mode'] ?? ''); ?>
            <?php endif; ?>
        </div>

        <?php if ($plans) : ?>
            <fieldset class="mt-5">
                <legend class="text-sm font-black text-slate-100 mb-3">انتخاب پلن</legend>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-2.5">
                    <?php foreach ($plans as $pl) : ?>
                        <label class="relative flex items-start gap-3 min-h-11 p-3.5 rounded-2xl border cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-secondary"
                               :class="$store.shop.plan === <?= esc_attr(wp_json_encode((string) $pl['key'])); ?> ? 'border-secondary bg-secondary/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'">
                            <input type="radio" name="sp-plan" value="<?= esc_attr($pl['key']); ?>" x-model="$store.shop.plan" class="sr-only" <?php checked($pl['key'], $def); ?>>
                            <span class="mt-0.5 size-5 shrink-0 rounded-full border-2 flex items-center justify-center"
                                  :class="$store.shop.plan === <?= esc_attr(wp_json_encode((string) $pl['key'])); ?> ? 'border-secondary' : 'border-slate-500'" aria-hidden="true">
                                <span class="size-2.5 rounded-full bg-secondary" x-show="$store.shop.plan === <?= esc_attr(wp_json_encode((string) $pl['key'])); ?>"></span>
                            </span>
                            <span class="min-w-0">
                                <span class="flex flex-wrap items-center gap-2">
                                    <span class="text-sm font-black text-white"><?= esc_html($pl['name']); ?></span>
                                    <?php if (!empty($pl['featured'])) : ?><span class="px-2 py-0.5 rounded-full bg-secondary text-slate-950 text-[10px] font-black whitespace-nowrap">پیشنهادی</span><?php endif; ?>
                                </span>
                                <bdi class="block mt-1 text-xs font-bold text-slate-300"><?= esc_html($pl['price_label']); ?></bdi>
                            </span>
                        </label>
                    <?php endforeach; ?>
                </div>
            </fieldset>
        <?php endif; ?>

        <?php if (!empty($p['highlights'])) : ?>
            <ul class="mt-5 pt-5 border-t border-white/10 space-y-2.5">
                <?php foreach ($p['highlights'] as $h) : ?>
                    <li class="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed"><?= $check; ?><span><?= esc_html($h); ?></span></li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>

        <div class="mt-6 flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-2.5" id="shop-buy">
            <a href="#how-to-buy" @click.prevent="$store.shop.request(<?= $plans ? '$store.shop.plan' : ''; ?>)"
               class="flex-1 inline-flex items-center justify-center gap-2.5 min-h-12 px-8 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 font-black text-base whitespace-nowrap shadow-[0_10px_40px_-10px] shadow-secondary/60 transition-colors">
                <svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 3H2"/><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/></svg>
                ثبت درخواست خرید
            </a>
            <?php if (!empty($args['has_demo'])) : ?>
                <a href="#demo" class="inline-flex items-center justify-center gap-2 min-h-12 px-7 py-3.5 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/15 hover:border-white/30 text-slate-100 font-bold text-sm sm:text-base whitespace-nowrap transition-colors">
                    <svg width="18" height="18" class="shrink-0 text-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="14" rx="2"/><path d="M8 21h8M12 18v3"/></svg>
                    مشاهده دمو زنده
                </a>
            <?php endif; ?>
        </div>
        <?php if ($log) : ?>
            <a href="#changelog" class="mt-3 inline-flex items-center gap-2 min-h-10 text-xs sm:text-sm font-bold text-emerald-200 hover:text-emerald-100 transition-colors">
                <span class="size-2 rounded-full shrink-0 bg-emerald-400" aria-hidden="true"></span>
                <span><?= $log_ver ? 'نسخه <bdi>' . esc_html(kmpr_fa_num($log_ver)) . '</bdi> · ' : ''; ?>به‌روزرسانی مداوم</span>
                <svg width="14" height="14" class="shrink-0 rtl:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
            </a>
        <?php endif; ?>
        <p class="mt-3 text-xs text-slate-400 leading-relaxed">بدون پرداخت آنلاین؛ بعد از ثبت درخواست تماس می‌گیرم، پیش‌فاکتور می‌فرستم و بعد کار شروع می‌شود.</p>

        <div class="mt-5 pt-5 border-t border-white/10">
            <span class="block text-xs font-bold text-slate-400 mb-2.5">یا همین حالا بپرسید<?= !empty($s['hours']) ? ' · ' . esc_html(kmpr_fa_num($s['hours'])) : ''; ?></span>
            <?php get_template_part('template-parts/shop/channels', null, array(
                'channels' => (array) ($boot['channels'] ?? array()),
                'phone'    => $boot['phone'] ?? ($s['phone'] ?? ''),
                'class'    => 'flex flex-wrap gap-2',
            )); ?>
        </div>
    </div>

    <?php if ($trust) : ?>
        <ul class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <?php foreach ($trust as $t) : ?>
                <li class="flex items-center gap-2.5 p-3 rounded-2xl bg-white/[0.025] border border-white/10 text-xs sm:text-sm font-bold text-slate-200">
                    <span class="size-9 shrink-0 rounded-xl bg-emerald-400/10 text-emerald-300 flex items-center justify-center"><?= kmpr_shop_icon($t[0] === 'check' ? 'shield' : $t[0], 18); ?></span>
                    <span class="min-w-0"><?= esc_html(kmpr_fa_num($t[1])); ?></span>
                </li>
            <?php endforeach; ?>
        </ul>
    <?php endif; ?>

    <?php if ($meta) : ?>
        <p class="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
            <?php foreach ($meta as $n => $m) : ?>
                <?php if ($n) : ?><span aria-hidden="true">·</span><?php endif; ?>
                <span><?= $m; // escaped above ?></span>
            <?php endforeach; ?>
        </p>
    <?php endif; ?>
</div>
