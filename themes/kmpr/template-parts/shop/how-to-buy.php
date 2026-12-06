<?php
/**
 * Shop — "buying without a payment gateway: how it works" (steps + guarantees + phone/hours + messengers).
 * $args: 'settings' (kmpr_shop_settings()), 'channels' (optional, from the request boot), 'id', 'cta' (bool: show «ثبت درخواست» opening the dialog)
 */
$s     = (array) ($args['settings'] ?? (function_exists('kmpr_shop_settings') ? kmpr_shop_settings() : array()));
$steps = array_values(array_filter((array) ($s['steps'] ?? array()), function ($r) {
    return is_array($r) && !empty($r['title']);
}));
$guar  = array_values(array_filter((array) ($s['guarantees'] ?? array())));
if (!$steps && !$guar) {
    return;
}
$sid = $args['id'] ?? 'shop-how-title';
?>
<section id="how-to-buy" class="relative py-20 lg:py-28 border-t border-white/10 overflow-x-clip scroll-mt-32 lg:scroll-mt-40" aria-labelledby="<?= esc_attr($sid); ?>">
    <div class="aurora w-[30rem] h-[30rem] top-1/4 -end-60 bg-secondary/10 -z-10" aria-hidden="true"></div>
    <div class="container mx-auto px-4 sm:px-6">
        <?php kmpr_srv_head('خرید بدون درگاه پرداخت', 'خرید چطور انجام می‌شود؟', 'اینجا درگاه پرداخت آنلاین ندارد؛ عمداً. اول با هم صحبت می‌کنیم تا مطمئن شوید محصول دقیقاً به کارتان می‌آید، بعد پیش‌فاکتور و قرارداد، و پرداخت مرحله‌ای.', $sid, true); ?>

        <?php if ($steps) : ?>
            <ol class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-5" data-stagger="80">
                <?php foreach ($steps as $i => $step) : ?>
                    <li class="spotlight relative p-6 sm:p-7 rounded-3xl bg-white/[0.025] border border-white/10 hover:border-secondary/40 transition-colors" data-aos="fade-up">
                        <span class="size-11 rounded-2xl bg-secondary/15 border border-secondary/30 text-secondary font-black text-lg flex items-center justify-center"><?= esc_html(kmpr_fa_num($i + 1)); ?></span>
                        <h3 class="mt-5 text-lg font-black text-white"><?= esc_html($step['title']); ?></h3>
                        <?php if (!empty($step['desc'])) : ?>
                            <p class="mt-2 text-sm text-slate-300 leading-loose"><?= esc_html($step['desc']); ?></p>
                        <?php endif; ?>
                    </li>
                <?php endforeach; ?>
            </ol>
        <?php endif; ?>

        <div class="mt-8 lg:mt-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <?php if ($guar) : ?>
                <div class="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-emerald-500/10 via-white/[0.02] to-transparent border border-emerald-400/20" data-aos="fade-up">
                    <h3 class="text-lg sm:text-xl font-black text-white mb-5">تضمین‌ها</h3>
                    <ul class="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
                        <?php foreach ($guar as $g) : ?>
                            <li class="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed">
                                <svg width="18" height="18" class="shrink-0 mt-0.5 text-emerald-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></svg>
                                <span><?= esc_html($g); ?></span>
                            </li>
                        <?php endforeach; ?>
                    </ul>
                </div>
            <?php endif; ?>
            <div class="<?= $guar ? 'lg:col-span-5' : 'lg:col-span-12'; ?> p-6 sm:p-8 rounded-3xl bg-white/[0.03] border border-white/10 flex flex-col" data-aos="fade-up">
                <h3 class="text-lg sm:text-xl font-black text-white">سوال دارید؟ مستقیم بپرسید</h3>
                <?php if (!empty($s['hours'])) : ?>
                    <p class="mt-2 flex items-center gap-2 text-sm text-slate-300">
                        <svg width="16" height="16" class="shrink-0 text-secondary" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
                        پاسخگویی: <?= esc_html(kmpr_fa_num($s['hours'])); ?>
                    </p>
                <?php endif; ?>
                <?php get_template_part('template-parts/shop/channels', null, array(
                    'channels' => $args['channels'] ?? array(),
                    'phone'    => $s['phone'] ?? '',
                    'class'    => 'mt-5 flex flex-wrap gap-2',
                )); ?>
                <?php if (!empty($args['cta'])) : ?>
                    <button type="button" @click="$store.shop.request()"
                            class="mt-5 lg:mt-auto lg:self-start inline-flex items-center justify-center gap-2 min-h-11 px-8 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm font-black whitespace-nowrap transition-colors">
                        ثبت درخواست خرید
                    </button>
                <?php endif; ?>
            </div>
        </div>
    </div>
</section>
