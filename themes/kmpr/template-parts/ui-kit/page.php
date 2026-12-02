<?php
/**
 * /tailwind-components/ — copyable Tailwind components (see inc/ui-kit.php).
 * Without JS: every preview and its code are visible. With JS: preview/code tabs, device widths, copy button,
 * iframes sized to their content.
 *
 * @package KMPR
 */

$arc   = kmpr_tool_archive();
$term  = $arc ? $arc['term'] : null; // category page → only that category
$items = array_values(array_filter(kmpr_uikit_items(), function ($c) use ($term) {
    return !$term || $c['cat'] === $term->slug;
}));
$cats  = kmpr_uikit_cats();
$h1    = $term ? 'کامپوننت ' . $term->name . ' با Tailwind CSS' : kmpr_uikit_seo()['title'];
$by    = $by_all = array();
foreach ($items as $c) {
    $by[$c['cat']][] = $c;
}
foreach (kmpr_uikit_items() as $c) {
    $by_all[$c['cat']][] = $c;
}
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
$cat_i = 0;

get_header();
?>
<div class="uk">
    <header class="uk-hero mx-auto max-w-6xl px-4 pt-28 pb-10 md:pt-36">
        <?php kmpr_vpage_breadcrumb('uikit', null, $term); ?>
        <p class="mt-6 text-sm font-bold text-amber-400">رایگان · فارسی · راست‌چین</p>
        <h1 class="mt-3 text-3xl font-black leading-tight text-slate-100 md:text-5xl"><?= esc_html($h1); ?></h1>
        <p class="mt-5 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">
            <?= esc_html(kmpr_fa_num(count($items))); ?> کامپوننت آماده که در پروژه‌های خودم استفاده می‌کنم: پیش‌نمایش زنده را در اندازه موبایل و دسکتاپ ببین، کد را کپی کن و در پروژه Tailwind خودت بچسبان. اسلایدرها و منوی موبایل بدون جاوااسکریپت کار می‌کنند.
        </p>
        <nav class="mt-7 flex flex-wrap gap-2" aria-label="دسته کامپوننت‌ها">
            <?php foreach ($cats as $key => $cat) : if (empty($by_all[$key])) { continue; } ?>
                <a href="<?= esc_url(kmpr_tool_term_link('uikit', $key)); ?>"<?= ($term && $term->slug === $key) ? ' aria-current="page"' : ''; ?> class="aria-[current=page]:border-amber-400 aria-[current=page]:text-amber-300 inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.04] px-5 py-2 text-sm font-bold text-slate-200 hover:border-amber-400/60 hover:text-amber-300"><?= esc_html($cat[0]); ?> <span class="text-xs text-slate-400"><?= esc_html(kmpr_fa_num(count($by_all[$key]))); ?></span></a>
            <?php endforeach; ?>
        </nav>
        <p class="mt-5 text-xs leading-6 text-slate-400">سازگار با Tailwind CSS نسخه ۴ (اکثر کلاس‌ها در نسخه ۳ هم کار می‌کنند). استفاده در پروژه‌های شخصی و تجاری آزاد است.</p>
    </header>

    <?php foreach ($cats as $key => $cat) :
        if (empty($by[$key])) {
            continue;
        }
        $cat_i++; ?>
        <section id="cat-<?= esc_attr($key); ?>" class="mx-auto max-w-6xl scroll-mt-24 px-4 py-8" aria-labelledby="cat-<?= esc_attr($key); ?>-h">
            <h2 id="cat-<?= esc_attr($key); ?>-h" class="text-2xl font-black text-slate-100 md:text-3xl"><?php if ($term) : ?>کامپوننت <?= esc_html($cat[0]); ?><?php else : ?><a href="<?= esc_url(kmpr_tool_term_link('uikit', $key)); ?>" class="hover:text-amber-300">کامپوننت <?= esc_html($cat[0]); ?></a><?php endif; ?></h2>
            <p class="mt-2 text-sm text-slate-400"><?= esc_html($cat[1]); ?></p>
            <div class="mt-6 grid gap-8">
                <?php foreach ($by[$key] as $c) {
                    get_template_part('template-parts/ui-kit/item', null, array('c' => $c, 'heading' => 'h3', 'link' => true));
                } ?>
            </div>
        </section>
        <?php if ($cat_i === 2 && $support) : ?>
            <div class="mx-auto max-w-3xl px-4 py-6"><?php kmpr_am_render_support_card('uikit'); ?></div>
        <?php endif; ?>
    <?php endforeach; ?>

    <section class="mx-auto max-w-6xl px-4 pt-6 pb-16" aria-labelledby="uk-end-h">
        <div class="grid items-center gap-6 rounded-3xl border border-white/10 bg-gradient-to-l from-amber-500/10 to-transparent p-6 md:grid-cols-[1fr_auto] md:p-8">
            <div>
                <h2 id="uk-end-h" class="text-xl font-black text-slate-100 md:text-2xl">این کامپوننت‌ها به کارت آمد؟</h2>
                <p class="mt-2 text-sm leading-7 text-slate-300">اگر به دردت خورد، با یک قهوه حمایت کن تا کامپوننت‌های بیشتری اضافه کنم. اگر هم سایت کامل و اختصاصی می‌خواهی، با هم بسازیمش.</p>
            </div>
            <?php $req = function_exists('kmpr_request_url') ? kmpr_request_url() : home_url('/contact-us/'); ?>
            <a href="<?= esc_url($req); ?>" class="inline-flex items-center justify-center whitespace-nowrap rounded-full border border-white/20 px-7 py-3.5 font-bold text-slate-100 hover:bg-white/10">درخواست طراحی سایت</a>
        </div>
        <?php if ($support) : ?>
            <div class="mx-auto mt-8 max-w-3xl"><?php kmpr_am_render_support_card('uikit-end', true); ?></div>
        <?php endif; ?>
    </section>
</div>
<?php get_template_part('template-parts/ui-kit/script'); ?>
<?php
get_footer();
