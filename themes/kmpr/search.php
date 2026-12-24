<?php
/**
 * Search results: every part of the site in one ranked list (inc/search-engine.php), with a tab per section.
 * /?s=…&in=<type>&pg=N — `pg`, not /page/N/, because the main query knows nothing about this list and would answer 404.
 */
get_header();

$term   = get_search_query(false);
$labels = kmpr_search_labels();
$run    = kmpr_search_run($term);
$in     = sanitize_key(wp_unslash($_GET['in'] ?? $_GET['post_type'] ?? '')); // post_type: links from before
$in     = isset($labels[$in]) ? $in : '';
$counts = array_count_values(array_column($run['items'], 'type'));
$items  = $in ? array_values(array_filter($run['items'], function ($i) use ($in) {
    return $i['type'] === $in;
})) : $run['items'];
$per    = 24;
$pages  = max(1, (int) ceil(count($items) / $per));
$pg     = max(1, min($pages, absint($_GET['pg'] ?? 1)));
$shown  = array_slice($items, ($pg - 1) * $per, $per);
$link   = function ($type, $page = 1) use ($term) {
    return add_query_arg(array_filter(array('s' => rawurlencode($term), 'in' => $type, 'pg' => $page > 1 ? $page : null)), home_url('/'));
};
$mark   = function ($text) use ($run, $term) {
    $words = array_filter(preg_split('/[\s\x{200c}]+/u', $run['did'] ?: $term), function ($w) {
        return mb_strlen($w) > 1;
    });
    if (!$words) {
        return esc_html($text);
    }
    $re = implode('|', array_map(function ($w) {
        return strtr(preg_quote($w, '/'), array('ی' => '[یيىئ]', 'ي' => '[یيىئ]', 'ک' => '[کك]', 'ك' => '[کك]', 'ا' => '[اآأإ]', 'آ' => '[اآأإ]'));
    }, $words));
    // Split on the raw text, escape each part.
    return implode('', array_map(function ($part, $i) {
        return $i % 2 ? '<mark class="rounded bg-secondary/25 text-amber-200">' . esc_html($part) . '</mark>' : esc_html($part);
    }, $parts = (array) preg_split('/(' . $re . ')/iu', $text, -1, PREG_SPLIT_DELIM_CAPTURE), array_keys($parts)));
};
$pill   = 'inline-flex shrink-0 items-center gap-1.5 min-h-11 px-4 rounded-full text-sm font-bold whitespace-nowrap transition-colors ';
?>
<section class="container mx-auto px-4 sm:px-6 py-8 lg:py-16 text-start">
    <div class="max-w-3xl mx-auto mb-8">
        <?php get_template_part('template-parts/search-bar'); ?>
    </div>

    <div class="max-w-5xl mx-auto">
        <h1 class="text-2xl sm:text-3xl font-black text-white break-words">
            <?= $term !== '' ? 'جستجوی «' . esc_html($term) . '»' : 'جستجو در سایت'; ?>
        </h1>
        <p class="mt-2 text-sm text-slate-400">
            <?php if ($run['did'] !== '') : ?>
                نتیجه‌ها برای «<a class="font-bold text-amber-200" href="<?= esc_url(add_query_arg('s', rawurlencode($run['did']), home_url('/'))); ?>"><?= esc_html($run['did']); ?></a>» ·
            <?php endif; ?>
            <?= esc_html(number_format_i18n(count($run['items']))); ?> مورد
        </p>

        <?php if ($run['items']) : ?>
            <nav class="mt-6 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="بخش‌های نتیجه">
                <?php foreach (array('' => 'همه') + wp_list_pluck($labels, 1) as $k => $label) :
                    $n = $k === '' ? count($run['items']) : ($counts[$k] ?? 0);
                    if (!$n) {
                        continue;
                    } ?>
                    <a href="<?= esc_url($link($k)); ?>" <?= $k === $in ? 'aria-current="page"' : ''; ?> class="<?= $pill . ($k === $in ? 'bg-secondary text-slate-950' : 'bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white'); ?>">
                        <?= esc_html($label); ?> <span class="opacity-70 tabular-nums"><?= esc_html(number_format_i18n($n)); ?></span>
                    </a>
                <?php endforeach; ?>
            </nav>
        <?php endif; ?>

        <?php if ($shown) : ?>
            <ul class="mt-6 grid gap-3 md:grid-cols-2">
                <?php foreach ($shown as $it) : ?>
                    <li class="min-w-0">
                        <a href="<?= esc_url($it['url']); ?>" class="group flex h-full items-start gap-4 rounded-3xl bg-white/[0.04] p-4 transition-colors hover:bg-white/[0.08]">
                            <?php if ($it['icon']) : ?>
                                <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-slate-950" aria-hidden="true"><?= $it['icon']; // theme markup (kmpr_webtools_icon) ?></span>
                            <?php elseif ($it['img']) : ?>
                                <img src="<?= esc_url($it['img']); ?>" alt="" width="56" height="56" loading="lazy" class="size-14 shrink-0 rounded-2xl object-cover bg-slate-800">
                            <?php else : ?>
                                <span class="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/[0.06] text-lg font-black text-secondary" aria-hidden="true"><?= esc_html(mb_substr($it['typeName'], 0, 1)); ?></span>
                            <?php endif; ?>
                            <span class="min-w-0 flex-1">
                                <span class="block truncate text-xs text-slate-400"><b class="text-secondary"><?= esc_html($it['typeName']); ?></b><?= $it['meta'] !== '' ? ' · ' . esc_html($it['meta']) : ''; ?></span>
                                <span class="mt-1 block font-black leading-7 text-white line-clamp-2 transition-colors group-hover:text-secondary"><?= $mark($it['title']); ?></span>
                                <?php if ($it['excerpt'] !== '') : ?>
                                    <span class="mt-1 block text-sm leading-6 text-slate-400 line-clamp-2"><?= $mark($it['excerpt']); ?></span>
                                <?php endif; ?>
                            </span>
                        </a>
                    </li>
                <?php endforeach; ?>
            </ul>

            <?php if ($pages > 1) : ?>
                <nav class="mt-10 flex items-center justify-center gap-3" aria-label="صفحه‌های نتیجه">
                    <?php if ($pg > 1) : ?><a class="<?= $pill; ?>bg-white/[0.05] text-slate-200 hover:bg-white/10" rel="prev" href="<?= esc_url($link($in, $pg - 1)); ?>">قبلی</a><?php endif; ?>
                    <span class="text-sm text-slate-400">صفحه <?= esc_html(number_format_i18n($pg)); ?> از <?= esc_html(number_format_i18n($pages)); ?></span>
                    <?php if ($pg < $pages) : ?><a class="<?= $pill; ?>bg-white/[0.05] text-slate-200 hover:bg-white/10" rel="next" href="<?= esc_url($link($in, $pg + 1)); ?>">بعدی</a><?php endif; ?>
                </nav>
            <?php endif; ?>
        <?php else : ?>
            <div class="mt-10 rounded-3xl bg-white/[0.04] px-6 py-12 text-center">
                <p class="font-black text-white"><?= $term !== '' ? 'چیزی پیدا نشد.' : 'دنبال چه می‌گردید؟'; ?></p>
                <p class="mt-2 text-sm leading-7 text-slate-400">کلمه کوتاه‌تری بنویسید یا از این بخش‌ها شروع کنید:</p>
                <div class="mt-5 flex flex-wrap justify-center gap-2">
                    <?php foreach (array_filter(kmpr_search_index(), function ($r) { return $r['type'] === 'section' && is_int($r['id']); }) as $r) : ?>
                        <a href="<?= esc_url($r['url']); ?>" class="<?= $pill; ?>bg-white/[0.06] text-slate-200 hover:bg-white/10"><?= esc_html($r['title']); ?></a>
                    <?php endforeach; ?>
                </div>
            </div>
        <?php endif; ?>
    </div>
</section>
<?php get_footer(); ?>
