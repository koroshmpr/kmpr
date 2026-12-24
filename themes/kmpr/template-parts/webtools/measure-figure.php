<?php
/**
 * «چطور اندازه بگیرم؟» — a small line drawing + steps, shared by the measuring widgets.
 * $args: key (height|foot|women|men|finger), title, steps (string[]), how (value of data-ms-how), hidden (bool).
 * Slate lines = body, amber = where the tape goes.
 *
 * @package KMPR
 */

$figs = array(
    'height' => '<path d="M92 12v136M20 148h84"/><path d="M92 28h-6M92 44h-9M92 60h-6M92 76h-9M92 92h-6M92 108h-9M92 124h-6"/><circle cx="66" cy="38" r="12"/><path d="M66 50v52M66 62 54 90M66 62l12 28M66 102l-9 46M66 102l9 46"/><g class="text-amber-400" stroke="currentColor"><path d="M48 25h44" stroke-width="3"/><path d="M32 27v119M27 33l5-7 5 7M27 140l5 7 5-7"/></g>',
    'foot'   => '<rect x="24" y="8" width="72" height="144" rx="5"/><path d="M57 138c-9 0-13-8-12-19 1-13 0-22-4-34-5-16-1-36 14-42 14-5 25 6 26 22 1 14-6 24-7 38-1 9 2 15 0 23-2 8-8 12-17 12Z"/><circle cx="52" cy="33" r="6.5"/><circle cx="64" cy="33" r="4.5"/><circle cx="73" cy="37" r="4"/><circle cx="80" cy="43" r="3.5"/><g class="text-amber-400" stroke="currentColor"><path d="M34 26h56M34 139h56" stroke-dasharray="4 4"/><path d="M108 27v111M103 33l5-7 5 7M103 132l5 7 5-7"/></g>',
    'women'  => '<path d="M50 12c0 8-2 12-9 15-10 4-15 8-17 20l-6 40M70 12c0 8 2 12 9 15 10 4 15 8 17 20l6 40"/><path d="M36 52c0 14 8 20 7 32-1 12-13 20-13 38 0 10 2 18 3 28M84 52c0 14-8 20-7 32 1 12 13 20 13 38 0 10-2 18-3 28M60 130v20"/><g class="text-amber-400" stroke="currentColor" stroke-width="2.6"><path d="M36 56c14 7 34 7 48 0M43 84c10 5 24 5 34 0M30 118c18 8 42 8 60 0"/></g><g fill="currentColor" stroke="none" font-size="11" font-weight="800" class="text-amber-300"><text x="60" y="52" text-anchor="middle">۱</text><text x="60" y="80" text-anchor="middle">۲</text><text x="60" y="114" text-anchor="middle">۳</text></g>',
    'men'    => '<path d="M50 10v12c-3 4-14 6-24 10-8 4-10 12-11 22l-3 38M70 10v12c3 4 14 6 24 10 8 4 10 12 11 22l3 38"/><path d="M33 52c0 20 5 34 5 50 0 16-3 30-3 48M87 52c0 20-5 34-5 50 0 16 3 30 3 48M60 126v24"/><g class="text-amber-400" stroke="currentColor" stroke-width="2.6"><path d="M50 18c6 4 14 4 20 0M33 58c16 7 38 7 54 0M38 104c13 6 31 6 44 0"/></g><g fill="currentColor" stroke="none" font-size="11" font-weight="800" class="text-amber-300"><text x="60" y="53" text-anchor="middle">۱</text><text x="60" y="99" text-anchor="middle">۲</text><text x="60" y="36" text-anchor="middle">۳</text></g>',
    'finger' => '<path d="M42 152V34c0-24 36-24 36 0v118"/><path d="M50 32c0-13 20-13 20 0v8c0 6-20 6-20 0ZM50 72c6 3 14 3 20 0M50 78c6 3 14 3 20 0"/><g class="text-amber-400" stroke="currentColor"><path d="M42 112c10 7 26 7 36 0" stroke-width="3.4"/><path d="M78 112c10-5 16-3 22 4M78 113c9 2 12 8 14 15"/><path d="M42 134h36M47 130l-5 4 5 4M73 130l5 4-5 4" stroke-width="1.8"/></g>',
);
$fig = $figs[$args['key']] ?? '';
?>
<div class="grid grid-cols-[6.5rem_minmax(0,1fr)] items-start gap-4 rounded-2xl bg-slate-950/50 p-4" data-ms-how="<?= esc_attr($args['how'] ?? ''); ?>"<?= !empty($args['hidden']) ? ' hidden' : ''; ?>>
    <svg viewBox="0 0 120 160" class="h-auto w-full text-slate-400" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><?= $fig; // phpcs:ignore -- static SVG ?></svg>
    <div class="min-w-0">
        <p class="font-black text-slate-100"><?= esc_html($args['title']); ?></p>
        <ol class="mt-2 list-[persian] space-y-2 ps-5 text-sm leading-7 text-slate-300 marker:font-bold marker:text-amber-300">
            <?php foreach ($args['steps'] as $s) : ?><li><?= esc_html($s); ?></li><?php endforeach; ?>
        </ol>
    </div>
</div>
