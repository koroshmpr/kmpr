<?php
/**
 * /ai-prompts/{slug}/ — one prompt on its own indexable page: breadcrumb, H1, the prompt with copy button,
 * how to fill it in, related prompts; sidebar = coffee support card + link to the Tailwind components.
 *
 * @package KMPR
 */

$cur     = kmpr_vpage_live();
$p       = $cur['item'];
$cats    = kmpr_prompts_data()['cats'];
$cat     = $cats[$p['cat']] ?? array('', '');
$seo     = kmpr_prompts_item_seo($p);
$support = function_exists('kmpr_am_render_support_card') && function_exists('kmpr_am_support_on') && kmpr_am_support_on();
preg_match_all('/\[([^\]\n]{1,60})\]/u', $p['text'], $m);
$holes   = array_values(array_unique($m[1]));
$ltr     = preg_match('/^[A-Za-z]/', $p['text']);

get_header();
?>
<div class="mx-auto max-w-6xl px-4 pt-28 pb-16 md:pt-36">
    <div class="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <article class="min-w-0" aria-labelledby="pr-h1">
            <header>
                <?php kmpr_vpage_breadcrumb('prompts', $p); ?>
                <p class="mt-6 text-sm font-bold text-amber-400">پرامپت <?= esc_html($cat[0]); ?> · ChatGPT · Claude · Gemini</p>
                <h1 id="pr-h1" class="mt-3 text-3xl font-black leading-tight text-slate-100 md:text-4xl">پرامپت <?= esc_html($p['title']); ?></h1>
                <p class="mt-4 text-base leading-8 text-slate-300"><?= esc_html($p['desc']); ?></p>
            </header>

            <section class="mt-8 rounded-3xl border border-white/10 bg-slate-900/60 p-5 md:p-6" data-pr data-cat="<?= esc_attr($p['cat']); ?>" aria-labelledby="pr-text-h">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <h2 id="pr-text-h" class="text-lg font-black text-slate-100">متن پرامپت</h2>
                    <button type="button" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-amber-400 px-5 py-2 text-sm font-black text-slate-950 hover:bg-amber-300" data-pr-copy hidden>
                        <svg width="16" height="16" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>
                        <span data-pr-label>کپی پرامپت</span>
                    </button>
                </div>
                <div class="mt-4 whitespace-pre-wrap rounded-2xl bg-slate-950/70 p-4 text-sm leading-7 text-slate-200 ring-1 ring-white/5 md:text-base md:leading-8"<?= $ltr ? ' dir="ltr"' : ''; ?> data-pr-text><?= kmpr_prompts_fmt($p['text']); // phpcs:ignore -- escaped inside ?></div>
            </section>

            <section class="mt-8 rounded-3xl border border-white/10 bg-slate-900/60 p-6" aria-labelledby="pr-how-h">
                <h2 id="pr-how-h" class="text-xl font-black text-slate-100">چطور از این پرامپت استفاده کنم؟</h2>
                <ol class="mt-4 list-[persian] space-y-3 ps-5 text-sm leading-7 text-slate-300 marker:font-black marker:text-amber-400">
                    <li>پرامپت را کپی کن و در ChatGPT، Claude، Gemini یا هر دستیار هوش مصنوعی دیگری بچسبان.</li>
                    <?php if ($holes) : ?>
                        <li>این جاهای خالی را با اطلاعات خودت پر کن:
                            <span class="mt-2 flex flex-wrap gap-1.5"><?php foreach ($holes as $h) : ?><mark class="rounded bg-amber-400/20 px-1.5 text-amber-200">[<?= esc_html($h); ?>]</mark><?php endforeach; ?></span>
                        </li>
                    <?php endif; ?>
                    <li>هرچه زمینه دقیق‌تری بدهی (مخاطب، هدف، محدودیت‌ها)، جواب به کارت نزدیک‌تر است.</li>
                    <li>اگر جواب کامل نبود، در همان گفت‌وگو بخواه بخش مشخصی را دقیق‌تر یا کوتاه‌تر کند.</li>
                    <?php if ($p['cat'] === 'image') : ?><li>پرامپت‌های تصویر انگلیسی نوشته شده‌اند چون بیشتر مدل‌های تصویرساز با انگلیسی دقیق‌ترند.</li><?php endif; ?>
                </ol>
            </section>

            <section class="mt-10" aria-labelledby="pr-rel-h">
                <h2 id="pr-rel-h" class="text-xl font-black text-slate-100">پرامپت‌های مرتبط</h2>
                <ul class="mt-5 grid gap-3 sm:grid-cols-2">
                    <?php foreach (kmpr_prompts_related($p) as $r) : ?>
                        <li>
                            <a href="<?= esc_url(kmpr_prompts_item_url($r)); ?>" class="block h-full rounded-2xl border border-white/10 bg-slate-900/60 p-4 hover:border-amber-400/50">
                                <span class="text-xs font-bold text-slate-400"><?= esc_html($cats[$r['cat']][0] ?? ''); ?></span>
                                <b class="mt-1 block text-slate-100"><?= esc_html($r['title']); ?></b>
                                <span class="mt-1 line-clamp-2 block text-xs leading-6 text-slate-400"><?= esc_html($r['desc']); ?></span>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
                <a href="<?= esc_url(kmpr_vpage_url('prompts')); ?>" class="mt-6 inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-white/20 px-6 py-2.5 text-sm font-bold text-slate-100 hover:bg-white/10">همه <?= esc_html(kmpr_fa_num(count(kmpr_prompts_items()))); ?> پرامپت</a>
            </section>
        </article>

        <aside class="grid gap-5 lg:sticky lg:top-24" aria-label="حمایت و ابزارهای دیگر">
            <?php if ($support) {
                kmpr_am_render_support_card('prompts-item', true);
            } ?>
            <?php if (function_exists('kmpr_uikit_on') && kmpr_uikit_on()) : ?>
                <a href="<?= esc_url(kmpr_vpage_url('uikit')); ?>" class="group rounded-3xl border border-white/10 bg-slate-900/60 p-5 hover:border-sky-400/50">
                    <span class="text-2xl" aria-hidden="true">🧩</span>
                    <b class="mt-2 block text-slate-100 group-hover:text-sky-300">کامپوننت‌های آماده Tailwind</b>
                    <span class="mt-1 block text-sm leading-7 text-slate-400">هدر، هیرو، اسلایدر، کارت و فوتر فارسی؛ پیش‌نمایش و کپی کد.</span>
                </a>
            <?php endif; ?>
        </aside>
    </div>
</div>
<?php
get_template_part('template-parts/prompts/script');
get_footer();
