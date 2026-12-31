<?php
/**
 * /tools/ (and /tools/category/{term}/) — hub of the free tools (inc/web-tools.php).
 * Banner with today's date in three calendars (real data, links to the converter) → online tools →
 * copy-and-use collections (Tailwind components, AI prompts) → «suggest a tool» line. Pure HTML, no JS.
 *
 * @package KMPR
 */

$arc   = kmpr_tool_archive();
$term  = $arc ? $arc['term'] : null;
$cats  = kmpr_tool_cats('webtools');
$tools = array_values(array_filter(kmpr_tool_items('webtools'), function ($t) use ($term) {
    return !$term || $t['cat'] === $term->slug;
}));
$cols  = $term ? array() : kmpr_webtools_collections();
$seo   = kmpr_webtools_seo();
$h1    = $term ? 'ابزارهای آنلاین ' . $term->name : $seo['title'];
$conv  = null;
foreach (kmpr_tool_items('webtools') as $t) {
    if ($t['widget'] === 'date-converter') {
        $conv = $t;
        break;
    }
}
list($jy, $jm, $jd, $now) = kmpr_wt_today();
$hijri = kmpr_wt_hijri_label($now);
$week  = array('یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه');
$used  = array();
foreach (kmpr_tool_items('webtools') as $t) {
    $used[$t['cat']] = true;
}

get_header();
?>
<div class="mx-auto max-w-6xl px-4 pt-6 pb-16 md:pt-10">

    <section class="grid items-stretch gap-6 rounded-3xl border border-white/10 bg-[#16223a] p-6 md:p-10 lg:grid-cols-[minmax(0,1fr)_22rem]" aria-labelledby="wt-h1">
        <div class="min-w-0 flex flex-col">
            <?php kmpr_vpage_breadcrumb('webtools', null, $term); ?>
            <h1 id="wt-h1" class="mt-6 text-3xl font-black leading-tight text-slate-100 md:text-5xl"><?= esc_html($h1); ?></h1>
            <p class="mt-5 max-w-xl text-base leading-8 text-slate-300">
                ابزارهای ساده و رایگان برای کارهای روزمره؛ بدون تبلیغ و بدون ثبت‌نام. کافی است چیزی را وارد کنی و جواب را کپی کنی.
            </p>
        </div>

        <?php if ($conv) : ?>
            <a href="<?= esc_url($conv['url']); ?>" class="group block rounded-2xl border border-white/10 bg-slate-950/60 p-5 hover:border-amber-400/40" aria-label="<?= esc_attr('امروز در سه تقویم — ' . $conv['title']); ?>">
                <span class="flex items-center justify-between text-xs font-bold text-slate-400">
                    <span>امروز، <?= esc_html($week[(int) $now->format('w')]); ?></span>
                    <span class="text-amber-300/90 group-hover:text-amber-300"><?= kmpr_webtools_icon('calendar', 18); // phpcs:ignore ?></span>
                </span>
                <span class="mt-4 block text-3xl font-black text-slate-100"><?= esc_html(kmpr_fa_num($jd) . ' ' . kmpr_wt_jmonths()[$jm]); ?></span>
                <span class="mt-1 block text-sm text-slate-400"><?= esc_html(kmpr_fa_num($jy)); ?> خورشیدی</span>
                <span class="mt-5 grid gap-2 border-t border-white/10 pt-4 text-sm">
                    <span class="flex justify-between gap-3"><span class="text-slate-400">میلادی</span><span class="text-slate-200"><?= esc_html(kmpr_fa_num((int) $now->format('j')) . ' ' . kmpr_wt_gmonths()[(int) $now->format('n')] . ' ' . kmpr_fa_num($now->format('Y'))); ?></span></span>
                    <?php if ($hijri) : ?><span class="flex justify-between gap-3"><span class="text-slate-400">قمری</span><span class="text-slate-200"><?= esc_html($hijri); ?></span></span><?php endif; ?>
                </span>
                <span class="mt-5 block text-sm font-bold text-amber-300 group-hover:underline group-hover:underline-offset-4">تبدیل یک تاریخ دیگر</span>
            </a>
        <?php endif; ?>
    </section>

    <section class="mt-14" aria-labelledby="wt-online-h">
        <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <h2 id="wt-online-h" class="text-2xl font-black text-slate-100 md:text-3xl"><?= $term ? esc_html($term->name) : 'ابزارهای آنلاین'; ?></h2>
            <?php if (count($used) > 1) : ?>
                <nav aria-label="دسته‌های ابزار" class="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
                    <ul class="flex gap-2">
                        <li><a href="<?= esc_url(kmpr_webtools_url()); ?>" class="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border px-4 text-sm font-bold <?= $term ? 'border-white/10 text-slate-300 hover:border-white/25 hover:text-white' : 'border-amber-400/50 bg-amber-400/10 text-amber-200'; ?>"<?= $term ? '' : ' aria-current="page"'; ?>>همه</a></li>
                        <?php foreach ($cats as $slug => $c) :
                            if (empty($used[$slug])) { continue; }
                            $on = $term && $term->slug === $slug; ?>
                            <li><a href="<?= esc_url(kmpr_tool_term_link('webtools', $slug)); ?>" class="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border px-4 text-sm font-bold <?= $on ? 'border-amber-400/50 bg-amber-400/10 text-amber-200' : 'border-white/10 text-slate-300 hover:border-white/25 hover:text-white'; ?>"<?= $on ? ' aria-current="page"' : ''; ?>><?= esc_html($c[0]); ?></a></li>
                        <?php endforeach; ?>
                    </ul>
                </nav>
            <?php endif; ?>
        </div>
        <?php if (!$tools) : ?>
            <p class="mt-6 text-slate-300">در این دسته هنوز ابزاری نیست. <a href="<?= esc_url(kmpr_webtools_url()); ?>" class="text-amber-300 underline underline-offset-4">همه ابزارها را ببین</a>.</p>
        <?php else : ?>
            <ul class="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
                <?php foreach ($tools as $t) :
                    $ex = kmpr_webtools_sample($t['widget']); ?>
                    <li data-vt-card>
                        <a href="<?= esc_url($t['url']); ?>" class="group relative flex h-full flex-col rounded-3xl border border-white/10 bg-slate-900 p-6 transition-[border-color,transform,box-shadow] duration-300 hover:-translate-y-1 hover:border-amber-400/40 hover:shadow-[0_24px_60px_-30px_rgb(245_158_11/0.45)] md:p-7">
                            <span class="flex items-start justify-between gap-4">
                                <?= kmpr_webtools_tile($t['icon']); // phpcs:ignore -- static SVG ?>
                                <span class="rounded-full border border-white/10 px-3 py-1 text-xs font-bold text-slate-400"><?= esc_html($cats[$t['cat']][0] ?? ''); ?></span>
                            </span>
                            <b data-vt-title class="mt-5 block text-xl font-black text-slate-100 group-hover:text-amber-300 md:text-2xl"><?= esc_html($t['title']); ?></b>
                            <span class="mt-2 block text-sm leading-7 text-slate-400"><?= esc_html($t['desc']); ?></span>
                            <?php if ($ex) : ?>
                                <span class="mt-auto pt-5">
                                    <span class="flex min-w-0 items-center gap-3 rounded-2xl bg-slate-950/70 px-4 py-3 text-sm">
                                        <span class="shrink-0 text-xs font-bold text-slate-500">مثال</span>
                                        <span class="min-w-0 truncate text-slate-300"><?= esc_html($ex[0]); ?></span>
                                        <svg width="14" height="14" class="shrink-0 text-amber-400" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>
                                        <span class="min-w-0 truncate font-bold text-slate-100"><?= esc_html($ex[1]); ?></span>
                                    </span>
                                </span>
                            <?php endif; ?>
                        </a>
                    </li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>
    </section>

    <div class="mt-14"><?php get_template_part('template-parts/webtools/support'); ?></div>

    <?php if ($cols) : ?>
        <section id="wt-collections" class="mt-16 scroll-mt-28" aria-labelledby="wt-col-h">
            <h2 id="wt-col-h" class="text-2xl font-black text-slate-100 md:text-3xl">برای سازنده‌های سایت</h2>
            <p class="mt-3 max-w-2xl text-sm leading-7 text-slate-400">اگر سایت می‌سازی یا با هوش مصنوعی کار می‌کنی، این دو مجموعه‌ی آماده هم رایگان است.</p>
            <ul class="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                <?php foreach ($cols as $c) :
                    $ccats = array_slice(kmpr_tool_cats($c['key']), 0, 4, true); ?>
                    <li class="flex flex-col rounded-3xl border border-white/10 bg-slate-900 p-6 md:p-7">
                        <div class="flex items-start justify-between gap-4">
                            <?= kmpr_webtools_tile($c['icon']); // phpcs:ignore -- static SVG ?>
                            <a href="<?= esc_url($c['url']); ?>" class="text-sm text-slate-400 hover:text-amber-300"><?= esc_html('همه ' . kmpr_fa_num($c['count']) . ' ' . $c['unit']); ?></a>
                        </div>
                        <h3 class="mt-4 text-lg font-black text-slate-100"><a href="<?= esc_url($c['url']); ?>" class="hover:text-amber-300"><?= esc_html($c['title']); ?></a></h3>
                        <p class="mt-2 text-sm leading-7 text-slate-400"><?= esc_html($c['desc']); ?></p>
                        <?php if ($ccats) : ?>
                            <ul class="mt-4 flex flex-wrap gap-2" aria-label="<?= esc_attr('دسته‌های ' . $c['title']); ?>">
                                <?php foreach ($ccats as $slug => $cc) : ?>
                                    <li><a href="<?= esc_url(kmpr_tool_term_link($c['key'], $slug)); ?>" class="inline-flex min-h-10 items-center whitespace-nowrap rounded-full border border-white/10 px-3.5 text-sm text-slate-300 hover:border-white/25 hover:text-white"><?= esc_html($cc[0]); ?></a></li>
                                <?php endforeach; ?>
                            </ul>
                        <?php endif; ?>
                    </li>
                <?php endforeach; ?>
            </ul>
        </section>
    <?php endif; ?>

    <aside class="mt-16 flex flex-col gap-4 border-t border-white/10 pt-8 sm:flex-row sm:items-center sm:justify-between" aria-label="پیشنهاد ابزار">
        <p class="text-sm leading-7 text-slate-300">ابزاری لازم داری که اینجا نیست؟ بنویس چه کاری باید بکند؛ اگر به کار بقیه هم بیاید، می‌سازمش.</p>
        <a href="<?= esc_url(home_url('/contact-us/')); ?>" class="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-white/15 px-6 text-sm font-bold text-slate-100 hover:bg-white/5">پیشنهاد ابزار</a>
    </aside>
</div>
<?php
get_footer();
