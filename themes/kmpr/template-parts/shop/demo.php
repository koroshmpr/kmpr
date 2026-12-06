<?php
/**
 * Shop single — live demo: browser frame with desktop/tablet/mobile widths; the iframe loads only after a click.
 * Admin URL + credentials with copy buttons. No embed (sp_demo_embed off / no URL) → screenshot + external button.
 * $args: 'product'. Alpine: shopDemo (javascript/shop/demo.js).
 */
$p     = $args['product'];
$d     = (array) ($p['demo'] ?? array());
$url   = (string) ($d['url'] ?? '');
$shot  = $p['gallery'][0] ?? null;
$embed = $url && !empty($d['embed']);
if (!$url && !$shot) {
    return;
}
$host  = $url ? (wp_parse_url($url, PHP_URL_HOST) ?: $url) : '';
$creds = array_filter(array('نام کاربری' => (string) ($d['user'] ?? ''), 'رمز عبور' => (string) ($d['pass'] ?? '')));
$ext   = '<svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>';
$devices = array(
    'desktop' => array('دسکتاپ', '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>'),
    'tablet'  => array('تبلت', '<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M11 18h2"/>'),
    'mobile'  => array('موبایل', '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>'),
);
?>
<section id="demo" class="relative py-20 lg:py-28 border-t border-white/10 scroll-mt-32 lg:scroll-mt-40" aria-labelledby="shop-demo-title" x-data="shopDemo(<?= esc_attr(wp_json_encode($url, JSON_UNESCAPED_SLASHES)); ?>)">
    <div class="container mx-auto px-4 sm:px-6">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 lg:mb-10">
            <?php kmpr_srv_head('دمو زنده', 'قبل از خرید، خودتان امتحانش کنید', $embed ? 'نسخه واقعی و قابل کلیک را همین‌جا در اندازه دسکتاپ، تبلت یا موبایل ببینید؛ یا در تب جدید باز کنید.' : 'تصویر واقعی از محصول؛ نسخه زنده را در تب جدید باز کنید.', 'shop-demo-title'); ?>
            <?php if ($embed) : ?>
                <div role="radiogroup" aria-label="اندازه نمایش دمو" class="hidden sm:inline-flex self-start lg:self-auto lg:mb-14 p-1 rounded-full bg-white/[0.04] border border-white/10">
                    <?php foreach ($devices as $key => $dev) : ?>
                        <button type="button" role="radio" :aria-checked="device === '<?= $key; ?>' ? 'true' : 'false'" @click="device = '<?= $key; ?>'"
                                class="inline-flex items-center gap-2 min-h-11 px-4 rounded-full text-sm font-bold whitespace-nowrap transition-colors"
                                :class="device === '<?= $key; ?>' ? 'bg-secondary text-slate-950' : 'text-slate-200 hover:text-white'">
                            <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><?= $dev[1]; ?></svg>
                            <?= esc_html($dev[0]); ?>
                        </button>
                    <?php endforeach; ?>
                </div>
            <?php endif; ?>
        </div>

        <div class="grid grid-cols-1 <?= ($creds || !empty($d['admin_url'])) ? 'xl:grid-cols-12' : ''; ?> gap-6">
            <div class="<?= ($creds || !empty($d['admin_url'])) ? 'xl:col-span-9' : ''; ?> min-w-0">
                <div class="mx-auto w-full transition-[max-width] duration-500 ease-out" :class="{ 'max-w-[48rem]': device === 'tablet', 'max-w-[24.5rem]': device === 'mobile' }">
                    <div class="relative rounded-3xl border border-white/10 bg-slate-900/80 shadow-2xl shadow-black/40 overflow-hidden">
                        <!-- Browser chrome -->
                        <div class="flex items-center gap-3 px-4 h-11 bg-slate-950/70 border-b border-white/10" dir="ltr">
                            <div class="flex items-center gap-1.5 shrink-0" aria-hidden="true">
                                <span class="size-2.5 rounded-full bg-rose-400/80"></span><span class="size-2.5 rounded-full bg-amber-400/80"></span><span class="size-2.5 rounded-full bg-emerald-400/80"></span>
                            </div>
                            <div class="flex-1 min-w-0 flex items-center gap-2 h-7 px-3 rounded-full bg-white/[0.09] border border-white/10 text-xs text-slate-300">
                                <svg width="12" height="12" class="shrink-0 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>
                                <span class="truncate"><?= esc_html($host ?: $p['title']); ?></span>
                            </div>
                            <?php if ($url) : ?>
                                <a href="<?= esc_url($url); ?>" target="_blank" rel="noopener" class="shrink-0 size-8 rounded-full hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors" aria-label="باز کردن دمو در تب جدید"><?= $ext; ?></a>
                            <?php endif; ?>
                        </div>
                        <!-- Viewport -->
                        <div class="relative bg-[#0a1226] <?= $embed ? 'h-[70svh] min-h-[26rem] max-h-[52rem]' : 'aspect-[16/10]'; ?>">
                            <?php if ($embed) : ?>
                                <template x-if="loaded">
                                    <iframe :src="url" title="<?= esc_attr('دمو زنده ' . $p['title']); ?>" class="absolute inset-0 w-full h-full bg-white"
                                            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer-when-downgrade"
                                            @load="ready = true"></iframe>
                                </template>
                                <div x-show="loaded && !ready" x-cloak class="absolute inset-0 flex items-center justify-center bg-slate-950/70 text-sm font-bold text-slate-200" role="status">
                                    <span class="inline-flex items-center gap-2"><span class="size-4 rounded-full border-2 border-secondary border-t-transparent animate-spin" aria-hidden="true"></span>در حال بارگذاری دمو…</span>
                                </div>
                            <?php endif; ?>
                            <div <?= $embed ? 'x-show="!loaded"' : ''; ?> class="absolute inset-0">
                                <?php if ($shot) : ?>
                                    <img src="<?= esc_url($shot['url']); ?>" alt="<?= esc_attr(($shot['alt'] ?? '') ?: 'نمای محصول ' . $p['title']); ?>" loading="lazy" decoding="async" class="w-full h-full object-cover object-top <?= $embed ? 'opacity-40 blur-[2px]' : ''; ?>">
                                <?php else : ?>
                                    <div class="w-full h-full bp-dots" aria-hidden="true"></div>
                                <?php endif; ?>
                                <div class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center <?= $embed ? 'bg-slate-950/40' : 'bg-gradient-to-t from-slate-950/80 via-transparent'; ?>">
                                    <?php if ($embed) : ?>
                                        <button type="button" @click="load()"
                                                class="inline-flex items-center justify-center gap-2.5 min-h-12 px-8 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm sm:text-base font-black whitespace-nowrap shadow-[0_10px_40px_-10px] shadow-secondary/70 transition-colors">
                                            <svg width="20" height="20" class="shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l11-6.5a1 1 0 0 0 0-1.72l-11-6.5A1 1 0 0 0 8 5.5Z"/></svg>
                                            اجرای دمو در همین صفحه
                                        </button>
                                        <p class="text-xs text-slate-200">دمو فقط با کلیک شما بارگذاری می‌شود تا صفحه سریع بماند.</p>
                                    <?php elseif ($url) : ?>
                                        <a href="<?= esc_url($url); ?>" target="_blank" rel="noopener" class="mt-auto inline-flex items-center justify-center gap-2 min-h-12 px-8 py-3.5 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm sm:text-base font-black whitespace-nowrap transition-colors">
                                            <?= $ext; ?> مشاهده دمو زنده
                                        </a>
                                    <?php endif; ?>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <?php if ($url) : ?>
                    <p class="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-400">
                        <a href="<?= esc_url($url); ?>" target="_blank" rel="noopener" class="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-bold text-secondary hover:text-amber-300 whitespace-nowrap"><?= $ext; ?> باز کردن در تب جدید</a>
                        <?php if ($embed) : ?><span>اگر دمو اینجا باز نشد، از تب جدید ببینید.</span><?php endif; ?>
                    </p>
                <?php endif; ?>
            </div>

            <?php if ($creds || !empty($d['admin_url'])) : ?>
                <aside class="xl:col-span-3 self-start p-6 rounded-3xl bg-white/[0.03] border border-white/10" aria-labelledby="shop-demo-admin">
                    <h3 id="shop-demo-admin" class="flex items-center gap-2 text-base font-black text-white">
                        <?= kmpr_shop_icon('user', 20); ?> ورود به پنل مدیریت دمو
                    </h3>
                    <p class="mt-2 text-xs text-slate-300 leading-relaxed">پنل را آزادانه امتحان کنید؛ دمو مرتب به حالت اول برمی‌گردد.</p>
                    <?php if ($creds) : ?>
                        <dl class="mt-5 space-y-3">
                            <?php foreach ($creds as $label => $val) : ?>
                                <div>
                                    <dt class="text-xs font-bold text-slate-400 mb-1.5"><?= esc_html($label); ?></dt>
                                    <dd class="flex items-center gap-2">
                                        <code dir="ltr" class="flex-1 min-w-0 truncate px-3 py-2.5 rounded-xl bg-slate-950/70 border border-white/10 text-sm font-mono text-slate-100"><?= esc_html($val); ?></code>
                                        <button type="button" @click="copy(<?= esc_attr(wp_json_encode($val)); ?>, '<?= esc_js($label); ?>')"
                                                class="shrink-0 inline-flex items-center justify-center gap-1.5 min-h-11 min-w-11 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-bold text-slate-100 whitespace-nowrap transition-colors"
                                                :aria-label="copied === '<?= esc_js($label); ?>' ? 'کپی شد' : 'کپی <?= esc_js($label); ?>'">
                                            <svg x-show="copied !== '<?= esc_js($label); ?>'" width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>
                                            <svg x-show="copied === '<?= esc_js($label); ?>'" x-cloak width="16" height="16" class="shrink-0 text-emerald-300" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>
                                        </button>
                                    </dd>
                                </div>
                            <?php endforeach; ?>
                        </dl>
                        <p class="sr-only" role="status" x-text="copied ? 'کپی شد' : ''"></p>
                    <?php endif; ?>
                    <?php if (!empty($d['admin_url'])) : ?>
                        <a href="<?= esc_url($d['admin_url']); ?>" target="_blank" rel="noopener"
                           class="mt-5 w-full inline-flex items-center justify-center gap-2 min-h-11 px-6 py-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors">
                            <?= $ext; ?> ورود به پنل دمو
                        </a>
                    <?php endif; ?>
                </aside>
            <?php endif; ?>
        </div>
    </div>
</section>
