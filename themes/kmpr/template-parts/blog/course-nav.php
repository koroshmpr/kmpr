<?php
/**
 * Course lesson list (lesson page sidebar + mobile sheet).
 * $args: pos (kmpr_lesson_position), info (kmpr_course_info), compact (bool, no header link)
 * Requires an ancestor x-data exposing `ids` (lesson ids) — progress comes from $store.lessons.
 */
$pos  = $args['pos'];
$info = $args['info'];
$pal  = kmpr_course_palette($info['color']);
$cur  = (int) get_the_ID();
?>
<div class="flex flex-col min-h-0">
    <div class="px-5 pt-5 pb-3">
        <a href="<?= esc_url($info['url']); ?>" class="group inline-flex items-center gap-2 text-xs font-black <?= esc_attr($pal['text']); ?> mb-3">
            <span class="size-1.5 rounded-full <?= esc_attr($pal['bg']); ?>" aria-hidden="true"></span>
            <span class="text-sm group-hover:underline underline-offset-4"><?= esc_html($info['title']); ?></span>
        </a>
        <div class="flex items-center gap-3 text-xs text-slate-400">
            <span class="shrink-0"><span x-text="$store.lessons.fa($store.lessons.doneCount(ids))">۰</span> از <?= esc_html(kmpr_fa_num($pos['total'])); ?> درس</span>
            <div class="flex-1 h-1 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-label="پیشرفت دوره" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="$store.lessons.progress(ids)">
                <div class="h-full rounded-full <?= esc_attr($pal['bg']); ?> transition-all duration-700" style="width:0" :style="'width:' + $store.lessons.progress(ids) + '%'"></div>
            </div>
        </div>
    </div>
    <ol class="relative list-none m-0 px-2 pb-3 overflow-y-auto overscroll-contain course-nav-list thin-scroll"
        x-init="$nextTick(() => { const a = $el.querySelector('[aria-current]'); if (!a) return; const li = a.parentElement; if (li.offsetTop + li.offsetHeight > $el.clientHeight - 16) $el.scrollTop = Math.max(0, li.offsetTop - 24); })">
        <?php foreach ($pos['lessons'] as $i => $lid) :
            $is_cur = ($lid === $cur); ?>
            <li>
                <a href="<?= esc_url(get_permalink($lid)); ?>" <?= $is_cur ? 'aria-current="page"' : ''; ?>
                   class="group flex items-start gap-3 px-3 py-2.5 rounded-2xl transition-colors <?= $is_cur ? 'bg-white/[0.06]' : 'hover:bg-white/[0.04]'; ?>">
                    <span class="shrink-0 mt-0.5 inline-flex items-center justify-center size-6 rounded-full text-xs font-black transition-colors"
                          :class="$store.lessons.has(<?= (int) $lid; ?>) ? 'bg-emerald-500 text-slate-950' : '<?= $is_cur ? 'bg-secondary text-slate-950' : 'bg-white/[0.06] text-slate-400'; ?>'">
                        <span x-show="!$store.lessons.has(<?= (int) $lid; ?>)"><?= esc_html(kmpr_fa_num($i + 1)); ?></span>
                        <svg x-show="$store.lessons.has(<?= (int) $lid; ?>)" x-cloak width="12" height="12" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.58l7.3-7.3a1 1 0 0 1 1.4 0Z" clip-rule="evenodd"/></svg>
                    </span>
                    <span class="min-w-0 flex-1 text-sm leading-7 line-clamp-2 <?= $is_cur ? 'font-black text-white' : 'font-medium text-slate-300 group-hover:text-white'; ?>"><?= esc_html(get_the_title($lid)); ?><?php if ($is_cur) : ?><span class="sr-only"> (درس فعلی)</span><?php endif; ?></span>
                </a>
            </li>
        <?php endforeach; ?>
    </ol>
</div>
