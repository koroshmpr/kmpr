<?php
/**
 * Home — free tools teaser: online tools strip (/tools/, inc/web-tools.php) + Tailwind components (/tailwind-components/) + AI prompts (/ai-prompts/).
 * Copy in «صفحه اصلی › ابزارها». Each card shows only when its tool is switched on; nothing → no section.
 * Pure HTML (no JS); links go to the archive, category pages and a few items.
 */
if (!function_exists('kmpr_tool_on') || kmpr_field('home_tools_hide', false)) {
    return;
}
$cards = array();
foreach (array('uikit', 'prompts') as $key) {
    if (!kmpr_tool_on($key)) {
        continue;
    }
    $items = kmpr_tool_items($key);
    if (!$items) {
        continue;
    }
    $cards[$key] = $items;
}
$online = (function_exists('kmpr_webtools_on') && kmpr_webtools_on()) ? array_slice(kmpr_tool_items('webtools'), 0, 3) : array();
if (!$cards && !$online) {
    return;
}
$arrow = '<svg width="16" height="16" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.61l4.16 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.61 9.25h10.64A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>';
$meta  = array(
    'uikit'   => array(
        'title' => 'کامپوننت‌های Tailwind',
        'text'  => 'بخش‌های آماده فارسی و راست‌چین برای سایت و لندینگ؛ پیش‌نمایش زنده در موبایل، تبلت و دسکتاپ و کپی کد با یک کلیک.',
        'unit'  => 'کامپوننت',
        'btn'   => 'همه کامپوننت‌ها',
        'tone'  => 'sky',
        'icon'  => '<svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 21V9"/></svg>',
    ),
    'prompts' => array(
        'title' => 'پرامپت‌های آماده هوش مصنوعی',
        'text'  => 'پرامپت‌های فارسی و امتحان‌شده برای ChatGPT، Claude و Gemini؛ جاهای خالی را پر کن، کپی کن و نتیجه بگیر.',
        'unit'  => 'پرامپت',
        'btn'   => 'همه پرامپت‌ها',
        'tone'  => 'violet',
        'icon'  => '<svg width="22" height="22" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/><path d="M8.5 11h7M8.5 14h4"/></svg>',
    ),
);
$tone = array(
    'sky'    => array('ring' => 'text-sky-300 bg-sky-400/10 border-sky-400/25', 'glow' => 'bg-sky-500/15', 'btn' => 'bg-sky-400 hover:bg-sky-300'),
    'violet' => array('ring' => 'text-violet-300 bg-violet-400/10 border-violet-400/25', 'glow' => 'bg-violet-500/15', 'btn' => 'bg-violet-400 hover:bg-violet-300'),
);
?>
<section class="relative py-20 lg:py-28 border-t border-white/10 overflow-x-clip" aria-labelledby="home-tools-title">
    <div class="container mx-auto px-4 sm:px-6">
        <header class="mb-10 lg:mb-12 flex flex-wrap items-end justify-between gap-6">
            <div class="max-w-2xl">
            <span class="inline-flex items-center gap-2 text-xs font-black text-secondary mb-4" data-aos="fade-up"><span class="w-6 h-px bg-secondary"></span><?= esc_html(kmpr_field('home_tools_kicker')); ?></span>
            <h2 id="home-tools-title" class="text-3xl sm:text-4xl lg:text-5xl font-black text-white leading-tight" data-aos="fade-up"><?= esc_html(kmpr_field('home_tools_title')); ?></h2>
            <?php if (kmpr_field('home_tools_text')) : ?>
                <p class="mt-4 text-sm sm:text-base text-slate-300 leading-8" data-aos="fade-up"><?= esc_html(kmpr_field('home_tools_text')); ?></p>
            <?php endif; ?>
            </div>
            <?php if ($online) : ?>
                <a href="<?= esc_url(kmpr_webtools_url()); ?>" class="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 px-5 text-sm font-bold text-slate-100 hover:bg-white/5">همه ابزارها</a>
            <?php endif; ?>
        </header>

        <?php if ($online) : ?>
            <ul class="mb-6 grid gap-3 <?= array(1 => '', 2 => 'md:grid-cols-2', 3 => 'md:grid-cols-3')[count($online)]; ?>" aria-label="ابزارهای آنلاین">
                <?php foreach ($online as $o) : ?>
                    <li>
                        <a href="<?= esc_url($o['url']); ?>" class="group flex items-center gap-4 rounded-2xl border border-white/10 bg-slate-900/60 p-4 sm:p-5 hover:border-amber-400/50" data-aos="fade-up">
                            <span class="inline-grid size-12 shrink-0 place-items-center rounded-xl bg-amber-400/10 text-amber-300"><?= kmpr_webtools_icon($o['icon']); // phpcs:ignore ?></span>
                            <span class="min-w-0 flex-1">
                                <b class="block text-base sm:text-lg text-white group-hover:text-amber-300"><?= esc_html($o['title']); ?></b>
                                <span class="mt-1 block text-sm leading-7 text-slate-400 line-clamp-2"><?= esc_html($o['desc']); ?></span>
                            </span>
                        </a>
                    </li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>

        <?php if ($cards) : ?>
        <div class="grid gap-6 <?= count($cards) > 1 ? 'lg:grid-cols-2' : 'max-w-3xl'; ?>">
            <?php foreach ($cards as $key => $items) :
                $m    = $meta[$key];
                $t    = $tone[$m['tone']];
                $url  = kmpr_vpage_url($key);
                $cats = array_slice(kmpr_tool_cats($key), 0, 5, true);
                $pick = array_slice($items, 0, 4);
                ?>
                <article class="relative flex flex-col rounded-3xl border border-white/10 bg-slate-900/60 p-6 sm:p-8 overflow-hidden isolate" data-aos="fade-up" aria-labelledby="home-tool-<?= esc_attr($key); ?>">
                    <div class="absolute -top-24 -start-24 size-72 rounded-full blur-3xl <?= esc_attr($t['glow']); ?> -z-10" aria-hidden="true"></div>

                    <div class="flex items-start justify-between gap-4">
                        <span class="inline-grid place-items-center size-12 rounded-2xl border <?= esc_attr($t['ring']); ?>"><?= $m['icon']; // phpcs:ignore -- static SVG ?></span>
                        <span class="inline-flex items-center px-3 py-1 rounded-full border text-xs font-bold whitespace-nowrap <?= esc_attr($t['ring']); ?>"><?= esc_html(kmpr_fa_num(count($items)) . ' ' . $m['unit'] . ' رایگان'); ?></span>
                    </div>

                    <h3 id="home-tool-<?= esc_attr($key); ?>" class="mt-5 text-xl sm:text-2xl font-black text-white"><a href="<?= esc_url($url); ?>" class="hover:text-secondary transition-colors"><?= esc_html($m['title']); ?></a></h3>
                    <p class="mt-3 text-sm sm:text-base text-slate-300 leading-8"><?= esc_html($m['text']); ?></p>

                    <?php if ($key === 'prompts' && !empty($pick[0]['text'])) :
                        // A real prompt as the visual: [placeholders] highlighted like on the prompts page.
                        $snippet = mb_substr(preg_replace('/\s+/u', ' ', $pick[0]['text']), 0, 170);
                        $snippet = preg_replace('/\[([^\]]{1,40})\]/u', '<mark class="px-1 rounded bg-violet-400/20 text-violet-200">[$1]</mark>', esc_html($snippet));
                        ?>
                        <div class="mt-6 rounded-2xl border border-white/10 bg-slate-950/70 p-4" aria-hidden="true">
                            <div class="flex items-center justify-between gap-3 mb-2 text-xs text-slate-400"><span><?= esc_html($pick[0]['title']); ?></span><span class="inline-flex items-center px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-200 whitespace-nowrap">کپی</span></div>
                            <p class="text-sm text-slate-200 leading-7"><?= $snippet; // phpcs:ignore -- escaped above ?>…</p>
                        </div>
                    <?php elseif ($key === 'uikit') : ?>
                        <div class="mt-6 rounded-2xl border border-white/10 bg-slate-950/70 p-4" aria-hidden="true">
                            <div class="flex items-center gap-1.5 mb-3"><span class="size-2.5 rounded-full bg-rose-400/80"></span><span class="size-2.5 rounded-full bg-amber-400/80"></span><span class="size-2.5 rounded-full bg-emerald-400/80"></span><span class="ms-auto text-xs text-slate-400" dir="ltr">&lt;section class="…"&gt;</span></div>
                            <div class="grid grid-cols-3 gap-2">
                                <span class="col-span-2 h-14 rounded-xl bg-sky-400/15 border border-sky-400/20"></span>
                                <span class="h-14 rounded-xl bg-white/5 border border-white/10"></span>
                                <span class="h-8 rounded-lg bg-white/5 border border-white/10"></span>
                                <span class="h-8 rounded-lg bg-white/5 border border-white/10"></span>
                                <span class="h-8 rounded-lg bg-secondary/25 border border-secondary/30"></span>
                            </div>
                        </div>
                    <?php endif; ?>

                    <?php if ($cats) : ?>
                        <nav class="mt-6" aria-label="<?= esc_attr('دسته‌های ' . $m['title']); ?>">
                            <ul class="flex flex-wrap gap-2">
                                <?php foreach ($cats as $slug => $c) : ?>
                                    <li><a href="<?= esc_url(kmpr_tool_term_link($key, $slug)); ?>" class="inline-flex items-center min-h-10 px-4 rounded-full bg-white/5 border border-white/10 text-sm text-slate-200 hover:bg-white/10 hover:text-white whitespace-nowrap transition-colors"><?= esc_html($c[0]); ?></a></li>
                                <?php endforeach; ?>
                            </ul>
                        </nav>
                    <?php endif; ?>

                    <ul class="mt-6 divide-y divide-white/10 border-y border-white/10">
                        <?php foreach ($pick as $it) : ?>
                            <li><a href="<?= esc_url($it['url']); ?>" class="group flex items-center justify-between gap-4 min-h-12 py-2 text-sm sm:text-base text-slate-200 hover:text-white"><span class="truncate"><?= esc_html($it['title']); ?></span><span class="text-slate-500 group-hover:text-secondary transition-colors"><?= $arrow; // phpcs:ignore ?></span></a></li>
                        <?php endforeach; ?>
                    </ul>

                    <div class="mt-auto pt-6">
                        <a href="<?= esc_url($url); ?>" class="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full <?= esc_attr($t['btn']); ?> text-slate-950 font-black whitespace-nowrap transition-colors"><?= esc_html($m['btn']); ?><?= $arrow; // phpcs:ignore ?></a>
                    </div>
                </article>
            <?php endforeach; ?>
        </div>
        <?php endif; ?>
    </div>
</section>
