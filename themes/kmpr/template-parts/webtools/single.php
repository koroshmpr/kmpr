<?php
/**
 * /tools/{slug}/ — one online tool: short header, the widget right away (above the fold on phones),
 * then the guide text (`wt_body`), widget extras (e.g. the month table), FAQ, other tools + collections.
 *
 * @package KMPR
 */

$cur    = kmpr_vpage_live();
$t      = $cur['item'];
$widget = sanitize_key($t['widget']);
$wfile  = $widget !== '' ? locate_template('template-parts/webtools/widgets/' . $widget . '.php') : '';
$others = array_values(array_filter(kmpr_webtools_all_links(), function ($l) use ($t) {
    return $l['url'] !== $t['url'];
}));

get_header();
?>
<div class="mx-auto max-w-6xl px-4 pt-6 pb-16 md:pt-10">
    <article aria-labelledby="wt-h1">
        <header class="max-w-3xl">
            <?php kmpr_vpage_breadcrumb('webtools', $t); ?>
            <div class="mt-4 flex items-center gap-4">
                <?= kmpr_webtools_tile($t['icon'], 'md'); // phpcs:ignore -- static SVG ?>
                <h1 id="wt-h1" data-vt-title class="min-w-0 text-2xl font-black leading-tight text-slate-100 md:text-4xl"><?= esc_html($t['title']); ?></h1>
            </div>
            <?php if ($t['desc']) : ?><p class="mt-3 text-sm leading-7 text-slate-300 md:text-base md:leading-8"><?= esc_html($t['desc']); ?></p><?php endif; ?>
        </header>

        <?php if ($wfile) : ?>
            <div class="mt-6"><?php include $wfile; ?></div>
        <?php endif; ?>

        <?php $cta = kmpr_webtools_cta($widget); // the owner's own related service (settings: wt_cta_on / wt_cta) ?>
        <?php if ($cta) : ?>
            <aside class="mt-6 flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between print:hidden" aria-label="خدمات مرتبط">
                <div class="min-w-0">
                    <p class="font-black text-slate-100"><?= esc_html($cta[0]); ?></p>
                    <p class="mt-1 text-sm leading-7 text-slate-300"><?= esc_html($cta[1]); ?></p>
                </div>
                <a href="<?= esc_url($cta[3]); ?>" class="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/40 px-5 text-sm font-bold text-amber-300 transition-colors hover:bg-amber-400/10"><?= esc_html($cta[2]); ?></a>
            </aside>
        <?php endif; ?>

        <div class="mt-14 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <div class="min-w-0">
                <?php if (trim($t['body']) !== '') : ?>
                    <div class="wt-prose max-w-3xl text-base leading-8 text-slate-300 [&_a]:text-amber-300 [&_code]:rounded-md [&_code]:bg-white/[0.06] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-sm [&_code]:text-slate-100 [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:mb-4 [&_h2]:text-2xl [&_h2]:font-black [&_h2]:text-slate-100 [&_h2:first-child]:mt-0 [&_h3]:mt-8 [&_h3]:mb-3 [&_h3]:text-lg [&_h3]:font-black [&_h3]:text-slate-100 [&_li]:mt-2 [&_ol]:list-[persian] [&_ol]:ps-6 [&_p]:mt-4 [&_strong]:text-slate-100 [&_ul]:list-disc [&_ul]:ps-6 [&_ul]:marker:text-amber-400 [&_table]:mt-5 [&_table]:w-full [&_table]:text-sm [&_td]:border-t [&_td]:border-white/10 [&_td]:p-2.5 [&_th]:p-2.5 [&_th]:text-start [&_th]:text-slate-400">
                        <?= wp_kses_post($t['body']); ?>
                    </div>
                <?php endif; ?>

                <?php if ($widget !== '') {
                    do_action('kmpr_webtool_after_body', $widget, $t);
                } ?>

                <?php if ($t['faq']) : ?>
                    <section class="mt-14 max-w-3xl" aria-labelledby="wt-faq-h">
                        <h2 id="wt-faq-h" class="text-2xl font-black text-slate-100">سؤال‌های رایج</h2>
                        <div class="mt-5 divide-y divide-white/10 border-y border-white/10">
                            <?php foreach ($t['faq'] as $i => $f) : ?>
                                <details class="group py-1"<?= $i === 0 ? ' open' : ''; ?>>
                                    <summary class="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-3 font-bold text-slate-100 [&::-webkit-details-marker]:hidden">
                                        <span><?= esc_html($f[0]); ?></span>
                                        <svg width="18" height="18" class="shrink-0 text-slate-400 transition-transform group-open:rotate-45" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>
                                    </summary>
                                    <p class="pb-4 text-sm leading-7 text-slate-300"><?= esc_html($f[1]); ?></p>
                                </details>
                            <?php endforeach; ?>
                        </div>
                    </section>
                <?php endif; ?>
            </div>

            <aside class="lg:sticky lg:top-24" aria-labelledby="wt-more-h">
                <h2 id="wt-more-h" class="mb-3 text-sm font-black text-slate-400">ابزارهای دیگر</h2>
                <ul class="grid grid-cols-2 gap-3 lg:grid-cols-1" role="list">
                    <?php foreach ($others as $l) : ?>
                        <li data-vt-card>
                            <a href="<?= esc_url($l['url']); ?>" title="<?= esc_attr($l['title']); ?>" class="group flex h-full flex-col items-center gap-3 rounded-2xl border border-white/10 bg-slate-900 p-4 text-center transition-colors hover:border-amber-400/40 lg:flex-row lg:p-3 lg:text-start">
                                <?= kmpr_webtools_tile($l['icon'], 'md'); // phpcs:ignore -- static SVG ?>
                                <b data-vt-title class="min-w-0 text-sm leading-6 text-slate-100 group-hover:text-amber-300"><?= esc_html($l['short'] ?: $l['title']); ?></b>
                            </a>
                        </li>
                    <?php endforeach; ?>
                </ul>
                <a href="<?= esc_url(kmpr_webtools_url()); ?>" class="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-amber-300 hover:text-amber-200">همه ابزارها</a>
                <div class="mt-3"><?php get_template_part('template-parts/webtools/support', null, array('compact' => true)); ?></div>
            </aside>
        </div>
    </article>
</div>
<?php
get_footer();
