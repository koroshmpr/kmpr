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
<div class="mx-auto max-w-6xl px-4 pt-28 pb-16 md:pt-36">

    <section class="grid items-stretch gap-6 rounded-3xl border border-white/10 bg-slate-900/50 p-6 md:p-10 lg:grid-cols-[minmax(0,1fr)_22rem]" aria-labelledby="wt-h1">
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
        <h2 id="wt-online-h" class="text-2xl font-black text-slate-100 md:text-3xl"><?= $term ? esc_html($term->name) : 'ابزارهای آنلاین'; ?></h2>
        <?php if (!$tools) : ?>
            <p class="mt-6 text-slate-300">در این دسته هنوز ابزاری نیست. <a href="<?= esc_url(kmpr_webtools_url()); ?>" class="text-amber-300 underline underline-offset-4">همه ابزارها را ببین</a>.</p>
        <?php endif; ?>
        <?php foreach ($cats as $slug => $c) :
            $group = array_values(array_filter($tools, function ($t) use ($slug) { return $t['cat'] === $slug; }));
            if (!$group) { continue; } ?>
            <div class="mt-8">
                <?php if (!$term && count($used) > 1) : ?>
                    <h3 class="text-sm font-bold text-slate-400"><a href="<?= esc_url(kmpr_tool_term_link('webtools', $slug)); ?>" class="hover:text-amber-300"><?= esc_html($c[0]); ?></a></h3>
                <?php endif; ?>
                <ul class="mt-3 divide-y divide-white/10 border-y border-white/10">
                    <?php foreach ($group as $t) : ?>
                        <li>
                            <a href="<?= esc_url($t['url']); ?>" class="group flex items-start gap-4 py-5 sm:items-center">
                                <span class="mt-1 text-amber-300 sm:mt-0"><?= kmpr_webtools_icon($t['icon'], 26); // phpcs:ignore ?></span>
                                <span class="min-w-0">
                                    <b class="block text-lg text-slate-100 group-hover:text-amber-300 md:text-xl"><?= esc_html($t['title']); ?></b>
                                    <span class="mt-1 block max-w-2xl text-sm leading-7 text-slate-400"><?= esc_html($t['desc']); ?></span>
                                </span>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
            </div>
        <?php endforeach; ?>
    </section>

    <?php if ($cols) : ?>
        <section id="wt-collections" class="mt-16 scroll-mt-28" aria-labelledby="wt-col-h">
            <h2 id="wt-col-h" class="text-2xl font-black text-slate-100 md:text-3xl">برای سازنده‌های سایت</h2>
            <p class="mt-3 max-w-2xl text-sm leading-7 text-slate-400">اگر سایت می‌سازی یا با هوش مصنوعی کار می‌کنی، این دو مجموعه‌ی آماده هم رایگان است.</p>
            <ul class="mt-6 grid gap-4 md:grid-cols-2">
                <?php foreach ($cols as $c) :
                    $ccats = array_slice(kmpr_tool_cats($c['key']), 0, 4, true); ?>
                    <li class="flex flex-col rounded-2xl border border-white/10 bg-slate-900/60 p-5 md:p-6">
                        <div class="flex items-start justify-between gap-4">
                            <span class="inline-grid size-11 place-items-center rounded-xl bg-white/5 text-slate-200"><?= kmpr_webtools_icon($c['icon']); // phpcs:ignore ?></span>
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
