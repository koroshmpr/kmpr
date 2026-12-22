<?php
/**
 * /tailwind-components/{slug}/ — one component on its own indexable page:
 * [sticky sidebar (≥ lg) | breadcrumb, H1, sticky search/chips bar, live preview + code + copy, previous/next in the
 * category, how to use it, related components (live thumbnails), coffee support card].
 *
 * @package KMPR
 */

$cur     = kmpr_vpage_live();
$c       = $cur['item'];
$cats    = kmpr_uikit_cats();
$cat     = $cats[$c['cat']] ?? array('کامپوننت', '');
$seo     = kmpr_uikit_item_seo($c);
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
$no_js   = !preg_match('/<script|\son[a-z]+=/', $c['html']);
$has_css = strpos($c['html'], '<style') !== false;
$sib     = kmpr_uikit_by_cat()[$c['cat']] ?? array();
$prev    = $next = null;
foreach ($sib as $i => $s) {
    if ($s['id'] === $c['id']) {
        $prev = $sib[$i - 1] ?? null;
        $next = $sib[$i + 1] ?? null;
        break;
    }
}
$code = 'rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[13px] text-slate-100';

get_header();
?>
<div class="uk mx-auto max-w-7xl px-4 pt-6 pb-16 md:pt-10">
    <div class="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-12">
        <?php get_template_part('template-parts/ui-kit/sidebar', null, array('cur_cat' => $c['cat'], 'cur_id' => $c['id'])); ?>

        <article class="min-w-0" aria-labelledby="uk-h1">
            <header>
                <?php kmpr_vpage_breadcrumb('uikit', $c); ?>
                <h1 id="uk-h1" class="mt-5 text-3xl font-black leading-tight text-slate-100 md:text-4xl md:leading-tight"><?= esc_html($seo[0]); ?></h1>
                <?php if ($c['desc'] !== '') : ?><p class="mt-3 max-w-3xl text-base leading-8 text-slate-300"><?= esc_html($c['desc']); ?></p><?php endif; ?>
                <ul class="mt-4 flex flex-wrap gap-2 text-xs font-bold">
                    <li><a href="<?= esc_url(kmpr_tool_term_link('uikit', $c['cat'])); ?>" class="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-amber-400/10 px-3 text-amber-300 hover:bg-amber-400/20"><?= kmpr_uikit_cat_icon($c['cat'], 14); // phpcs:ignore ?><?= esc_html($cat[0]); ?></a></li>
                    <li class="inline-flex min-h-8 items-center rounded-full bg-white/[0.05] px-3 text-slate-300">ریسپانسیو</li>
                    <li class="inline-flex min-h-8 items-center rounded-full bg-white/[0.05] px-3 text-slate-300">راست‌چین</li>
                    <li class="inline-flex min-h-8 items-center rounded-full bg-white/[0.05] px-3 text-slate-300">HTML و React</li>
                    <li class="inline-flex min-h-8 items-center rounded-full bg-white/[0.05] px-3 text-slate-300">حالت تیره</li>
                    <?php if ($no_js) : ?><li class="inline-flex min-h-8 items-center rounded-full bg-white/[0.05] px-3 text-slate-300">بدون جاوااسکریپت</li><?php endif; ?>
                    <?php if ($has_css) : ?><li class="inline-flex min-h-8 items-center rounded-full bg-white/[0.05] px-3 text-slate-300">یک انیمیشن CSS کوچک کنار کد</li><?php endif; ?>
                </ul>
            </header>

            <div class="mt-6"></div>
            <?php get_template_part('template-parts/ui-kit/toolbar', null, array('cur_cat' => $c['cat'], 'count' => count(kmpr_uikit_items()), 'live' => false)); ?>

            <div class="mt-4">
                <?php get_template_part('template-parts/ui-kit/item', null, array('c' => $c, 'heading' => 'h2', 'link' => false, 'bare' => true, 'height' => 420, 'eager' => true, 'cat_name' => $cat[0])); ?>
            </div>

            <?php if ($prev || $next) : ?>
                <nav class="mt-4 grid gap-3 sm:grid-cols-2" aria-label="کامپوننت قبلی و بعدی">
                    <?php foreach (array(array($prev, 'قبلی', 'm10 6 6 6-6 6', ''), array($next, 'بعدی', 'm14 6-6 6 6 6', 'sm:col-start-2 sm:text-left')) as $nv) :
                        if (!$nv[0]) { continue; } ?>
                        <a href="<?= esc_url($nv[0]['url']); ?>" class="group flex min-h-16 items-center gap-3 rounded-2xl bg-white/[0.03] px-4 py-3 hover:bg-white/[0.06] <?= esc_attr($nv[3]); ?>">
                            <?php if ($nv[1] === 'قبلی') : ?><svg width="18" height="18" class="shrink-0 text-slate-500 group-hover:text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="<?= esc_attr($nv[2]); ?>"/></svg><?php endif; ?>
                            <span class="min-w-0 flex-1">
                                <span class="block text-xs text-slate-500"><?= esc_html($nv[1]); ?></span>
                                <span class="block truncate text-sm font-bold text-slate-200 group-hover:text-amber-300"><?= esc_html($nv[0]['title']); ?></span>
                            </span>
                            <?php if ($nv[1] === 'بعدی') : ?><svg width="18" height="18" class="shrink-0 text-slate-500 group-hover:text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="<?= esc_attr($nv[2]); ?>"/></svg><?php endif; ?>
                        </a>
                    <?php endforeach; ?>
                </nav>
            <?php endif; ?>

            <div class="mt-10 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
                <section aria-labelledby="uk-how-h" class="rounded-3xl bg-[#16223a] p-6 md:p-7">
                    <h2 id="uk-how-h" class="text-xl font-black text-slate-100">چطور از این کامپوننت استفاده کنم؟</h2>
                    <ol class="mt-5 grid gap-4 text-sm leading-7 text-slate-300">
                        <?php foreach (array(
                            'اگر shadcn/ui نداری، <a href="#install" class="font-bold text-amber-300 underline underline-offset-4">تم</a> را یک بار در فایل CSS پروژه بگذار (Tailwind نسخه ۴).',
                            'تب HTML یا React را انتخاب کن و کد را کپی کن. نسخه React یک کامپوننت TSX کامل است و کتابخانه اضافه نمی‌خواهد.',
                            'روی تگ <code dir="ltr" class="' . $code . '">html</code> ویژگی <code dir="ltr" class="' . $code . '">dir="rtl"</code> بگذار. فاصله‌ها منطقی‌اند (ms، me، start، end) و در چپ‌چین هم درست می‌مانند.',
                            'متن، تصویر و لینک‌های نمونه را عوض کن. اگر از یک کامپوننت چند بار در یک صفحه استفاده می‌کنی، id فیلدها را یکتا کن.',
                        ) as $n => $step) : ?>
                            <li class="flex gap-3"><span class="grid size-7 shrink-0 place-items-center rounded-full bg-amber-400/10 text-xs font-black text-amber-300"><?= esc_html(kmpr_fa_num($n + 1)); ?></span><span class="min-w-0"><?= wp_kses_post($step); ?></span></li>
                        <?php endforeach; ?>
                    </ol>
                </section>
                <?php if ($support) : ?>
                    <aside aria-label="حمایت"><?php kmpr_am_render_support_card('uikit-item', true); ?></aside>
                <?php endif; ?>
            </div>

            <div class="mt-6"><?php get_template_part('template-parts/ui-kit/install'); ?></div>

            <section class="mt-14" aria-labelledby="uk-rel-h">
                <div class="flex items-end justify-between gap-4">
                    <h2 id="uk-rel-h" class="text-xl font-black text-slate-100 md:text-2xl">کامپوننت‌های مرتبط</h2>
                    <a href="<?= esc_url(kmpr_uikit_url()); ?>" class="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-sm font-bold text-amber-300 hover:bg-white/[0.05]">همه <?= esc_html(kmpr_fa_num(count(kmpr_uikit_items()))); ?> کامپوننت</a>
                </div>
                <ul class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <?php foreach (kmpr_uikit_related($c) as $r) {
                        get_template_part('template-parts/ui-kit/card', null, array('c' => $r, 'cat_name' => $cats[$r['cat']][0] ?? ''));
                    } ?>
                </ul>
            </section>
        </article>
    </div>
</div>
<?php
get_template_part('template-parts/ui-kit/script');
get_footer();
