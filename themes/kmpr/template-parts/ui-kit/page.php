<?php
/**
 * /tailwind-components/ and /tailwind-components/category/{term}/ (see inc/ui-kit.php).
 * Layout of a component library: page header → [sticky sidebar (≥ lg) | sticky search bar + content].
 * - All components: one gallery per category (live thumbnails → component pages).
 * - A category: every component of it with full preview / code / device widths / copy (item.php).
 * Without JS everything is visible; the search and the thumbnail scaling need script.php.
 *
 * @package KMPR
 */

$arc     = kmpr_tool_archive();
$term    = $arc ? $arc['term'] : null; // category page → only that category
$cats    = kmpr_uikit_cats();
$by      = kmpr_uikit_by_cat();
$total   = count(kmpr_uikit_items());
$shown   = $term ? ($by[$term->slug] ?? array()) : kmpr_uikit_items();
$h1      = $term ? 'کامپوننت ' . $term->name . ' با Tailwind CSS' : kmpr_uikit_seo()['title'];
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
$req     = function_exists('kmpr_request_url') ? kmpr_request_url() : home_url('/contact-us/');

get_header();
?>
<div class="uk mx-auto max-w-7xl px-4 pt-6 pb-16 md:pt-10">
    <div class="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)] xl:gap-12">
        <?php get_template_part('template-parts/ui-kit/sidebar', null, array('cur_cat' => $term ? $term->slug : '')); ?>

        <div class="min-w-0">
            <header class="max-w-3xl" aria-labelledby="uk-h1">
                <?php kmpr_vpage_breadcrumb('uikit', null, $term); ?>
                <h1 id="uk-h1" class="mt-5 text-3xl font-black leading-tight text-slate-100 md:text-5xl md:leading-tight"><?= esc_html($h1); ?></h1>
                <p class="mt-4 text-base leading-8 text-slate-300">
                    <?php if ($term) : ?>
                        <?= esc_html($term->description ?: 'کامپوننت‌های آماده ' . $term->name . '.'); ?>
                        پیش‌نمایش زنده را در اندازه موبایل و دسکتاپ ببین و کد را با یک کلیک کپی کن.
                    <?php else : ?>
                        <?= esc_html(kmpr_fa_num($total)); ?> کامپوننت ساده و تمیز، فارسی و راست‌چین، به سبک shadcn. پیش‌نمایش زنده را در موبایل، دسکتاپ و حالت تیره ببین و کد HTML یا React را کپی کن.
                    <?php endif; ?>
                </p>
                <ul class="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-400">
                    <?php foreach (array('رایگان، حتی برای کار تجاری', 'HTML و React', 'سازگار با shadcn/ui', 'بیشتر بدون جاوااسکریپت') as $f) : ?>
                        <li class="flex items-center gap-2"><svg width="16" height="16" class="shrink-0 text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg><?= esc_html($f); ?></li>
                    <?php endforeach; ?>
                </ul>
            </header>
            <div class="mt-6"></div>
            <?php get_template_part('template-parts/ui-kit/toolbar', null, array('cur_cat' => $term ? $term->slug : '', 'count' => count($shown), 'live' => true)); ?>

            <?php if (!$term) : ?><div class="mt-6"><?php get_template_part('template-parts/ui-kit/install'); ?></div><?php endif; ?>

            <p class="mt-10 hidden rounded-3xl bg-[#16223a] p-8 text-center text-slate-300" data-uk-empty>
                چیزی پیدا نشد. کلمه کوتاه‌تری بنویس، مثلاً «دکمه» یا «کارت».
            </p>

            <?php if ($term) : ?>
                <div class="mt-6 grid gap-10">
                    <?php foreach ($shown as $c) {
                        get_template_part('template-parts/ui-kit/item', null, array('c' => $c, 'heading' => 'h2', 'link' => true, 'cat_name' => $term->name));
                    } ?>
                </div>
                <?php if (!$shown) : ?>
                    <p class="mt-8 text-slate-300">در این دسته هنوز کامپوننتی نیست. <a href="<?= esc_url(kmpr_uikit_url()); ?>" class="font-bold text-amber-300 underline underline-offset-4">همه کامپوننت‌ها</a></p>
                <?php endif; ?>
            <?php else :
                $i = 0;
                foreach ($by as $key => $list) :
                    $i++; ?>
                    <section id="cat-<?= esc_attr($key); ?>" class="mt-10 scroll-mt-40 first-of-type:mt-6" aria-labelledby="cat-<?= esc_attr($key); ?>-h" data-uk-group>
                        <div class="flex items-end justify-between gap-4">
                            <div class="min-w-0">
                                <h2 id="cat-<?= esc_attr($key); ?>-h" class="flex items-center gap-2.5 text-xl font-black text-slate-100 md:text-2xl">
                                    <span class="grid size-9 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><?= kmpr_uikit_cat_icon($key, 18); // phpcs:ignore ?></span>
                                    <?= esc_html($cats[$key][0] ?? $key); ?>
                                </h2>
                                <?php if (!empty($cats[$key][1])) : ?><p class="mt-2 text-sm leading-7 text-slate-400"><?= esc_html($cats[$key][1]); ?></p><?php endif; ?>
                            </div>
                            <a href="<?= esc_url(kmpr_tool_term_link('uikit', $key)); ?>" class="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold text-amber-300 hover:bg-white/[0.05]" aria-label="<?= esc_attr('همه کامپوننت‌های ' . ($cats[$key][0] ?? $key) . ' با کد'); ?>">
                                همه با کد
                                <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6"/></svg>
                            </a>
                        </div>
                        <ul class="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            <?php foreach ($list as $c) {
                                get_template_part('template-parts/ui-kit/card', null, array('c' => $c, 'cat_name' => $cats[$key][0] ?? ''));
                            } ?>
                        </ul>
                    </section>
                    <?php if ($i === 2 && $support) : ?>
                        <div class="mt-10" data-uk-aside><?php kmpr_am_render_support_card('uikit'); ?></div>
                    <?php endif; ?>
                <?php endforeach;
            endif; ?>

            <section class="mt-14 grid items-center gap-5 rounded-3xl bg-[#16223a] p-6 md:grid-cols-[1fr_auto] md:p-8" aria-labelledby="uk-end-h">
                <div>
                    <h2 id="uk-end-h" class="text-xl font-black text-slate-100 md:text-2xl">سایت کامل و اختصاصی می‌خواهی؟</h2>
                    <p class="mt-2 text-sm leading-7 text-slate-300">این کامپوننت‌ها تکه‌هایی از سایت‌هایی است که می‌سازم. اگر سایت آماده، سریع و فارسی می‌خواهی، با هم بسازیمش.</p>
                </div>
                <a href="<?= esc_url($req); ?>" class="inline-flex min-h-12 items-center justify-center whitespace-nowrap rounded-full bg-amber-400 px-7 py-3 font-black text-slate-950 hover:bg-amber-300">درخواست طراحی سایت</a>
            </section>
            <?php if ($support && $term) : ?>
                <div class="mt-8"><?php kmpr_am_render_support_card('uikit-end', true); ?></div>
            <?php endif; ?>
        </div>
    </div>
</div>
<?php get_template_part('template-parts/ui-kit/script'); ?>
<?php
get_footer();
