<?php
/**
 * /track/ — the customer follows a request: status, the owner's answers, writing back.
 * Static page (cacheable, noindex); everything personal comes from kmpr/v1/request-track. Server: inc/request-thread.php · behaviour:
 * javascript/request-track.js · look: tailwind/custom/request-track.css.
 *
 * @package KMPR
 */

// Before any other script: the private part of the link leaves the address bar, so no other script on the page can read it.
add_action('wp_head', function () {
    echo "<script>(function(){var m=/^#([A-Z]{2}-\\d{6}-[A-Z0-9]{4})\\.([0-9a-f]{32})$/.exec(location.hash);if(m){window.kmprTrack={code:m[1],key:m[2]};history.replaceState(history.state,'',location.pathname+location.search)}})()</script>\n";
}, 0);
get_header();
$conf = array(
    'endpoint' => esc_url_raw(rest_url('kmpr/v1/request-track')),
    'max'      => KMPR_THREAD_TEXT,
);
$ico = fn($d, $s = 20) => '<svg width="' . $s . '" height="' . $s . '" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' . $d . '</svg>';
?>
<section class="tr bg-slate-950 text-white" x-data='requestTrack(<?= wp_json_encode($conf, JSON_HEX_APOS | JSON_HEX_TAG | JSON_UNESCAPED_UNICODE); ?>)' aria-label="پیگیری درخواست">

    <!-- Which request? -->
    <div x-show="!req" class="tr-find mx-auto w-full max-w-md px-4 py-10 lg:py-16">
        <h1 class="text-3xl lg:text-4xl font-black leading-snug">پیگیری درخواست</h1>
        <p class="mt-3 text-sm sm:text-base leading-loose text-slate-300">کد پیگیری را بعد از ثبت درخواست گرفته‌اید. جواب من و وضعیت کار همین‌جاست.</p>

        <div x-show="saved.length" x-cloak class="mt-6">
            <h2 class="text-sm font-black text-slate-200">درخواست‌های شما روی این دستگاه</h2>
            <ul class="mt-2 grid gap-2">
                <template x-for="s in saved" :key="s.code">
                    <li>
                        <button type="button" @click="openSaved(s)" :disabled="busy" class="tr-saved">
                            <span class="min-w-0"><b class="block text-sm" x-text="s.title"></b><bdi dir="ltr" class="font-mono text-xs text-slate-400" x-text="s.code"></bdi></span>
                            <?= $ico('<path d="m15 18-6-6 6-6"/>', 18); // phpcs:ignore ?>
                        </button>
                    </li>
                </template>
            </ul>
        </div>

        <form class="mt-6 grid gap-4" @submit.prevent="find()" novalidate>
            <div>
                <label for="tr-code" class="mb-1.5 block text-sm font-bold text-slate-200">کد پیگیری</label>
                <input id="tr-code" x-ref="code" x-model="code" type="text" dir="ltr" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="KM-260101-ABCD" class="kmpr-input font-mono text-left" :aria-invalid="!!error" aria-describedby="tr-err">
            </div>
            <div>
                <label for="tr-phone" class="mb-1.5 block text-sm font-bold text-slate-200">شماره موبایلی که در فرم نوشتید</label>
                <input id="tr-phone" x-ref="phone" x-model="phone" type="tel" inputmode="tel" dir="ltr" autocomplete="tel" maxlength="20" placeholder="09121234567" class="kmpr-input font-mono text-left" :aria-invalid="!!error" aria-describedby="tr-err">
            </div>
            <p id="tr-err" role="alert" class="text-sm font-bold leading-relaxed text-rose-300 empty:hidden" x-text="error"></p>
            <button type="submit" :disabled="busy" class="min-h-12 rounded-full bg-secondary px-8 font-black text-slate-950 transition-colors hover:bg-amber-500 disabled:cursor-wait disabled:opacity-60" x-text="busy ? 'در حال باز کردن…' : 'دیدن درخواست'">دیدن درخواست</button>
        </form>
        <p class="mt-6 text-sm leading-loose text-slate-400">کد را پیدا نمی‌کنید؟ <a class="font-bold text-secondary underline underline-offset-4" href="<?= esc_url(kmpr_contact_url('telegram')); ?>" target="_blank" rel="noopener">در تلگرام پیام بدهید</a>. هنوز درخواستی ثبت نکرده‌اید؟ <a class="font-bold text-secondary underline underline-offset-4" href="<?= esc_url(kmpr_request_url()); ?>">فرم درخواست پروژه</a></p>
        <noscript><p class="mt-4 text-sm text-rose-300">این صفحه به جاوااسکریپت نیاز دارد.</p></noscript>
    </div>

    <!-- The conversation -->
    <div x-show="req" x-cloak x-ref="app" class="tr-app">
        <header class="tr-top">
            <button type="button" @click="leave()" class="tr-ib" aria-label="برگشت به فهرست درخواست‌ها"><?= $ico('<path d="m9 18 6-6-6-6"/>', 22); // phpcs:ignore ?></button>
            <div class="min-w-0 flex-1">
                <h2 x-ref="title" tabindex="-1" class="truncate text-base font-black outline-none" x-text="req?.title"></h2>
                <p class="flex flex-wrap items-center gap-x-2 text-xs text-slate-400"><bdi dir="ltr" class="font-mono" x-text="req?.code"></bdi><b class="text-secondary" x-text="req?.status.label"></b></p>
            </div>
            <button type="button" @click="refresh(true)" class="tr-ib" :class="{ 'is-busy': busy }" aria-label="خبر تازه"><?= $ico('<path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/>', 18); // phpcs:ignore ?></button>
        </header>

        <ol x-show="req?.status.step" class="tr-steps" aria-label="مرحله‌های کار">
            <template x-for="(s, i) in steps" :key="i">
                <li :class="{ 'is-done': i + 1 < req?.status.step, 'is-now': i + 1 === req?.status.step }" :aria-current="i + 1 === req?.status.step ? 'step' : null" x-text="s"></li>
            </template>
        </ol>

        <div class="tr-log" x-ref="log" role="log" aria-label="گفت‌وگو" tabindex="0">
            <div class="tr-m is-me"><p class="tr-t" x-text="req?.text || 'درخواست بدون توضیح ثبت شد.'"></p><time x-text="when(req?.at)"></time></div>
            <p x-show="req && !req.items.length" class="tr-note">درخواستتان رسید. جواب همین‌جا می‌آید؛ اگر چیزی از قلم افتاده، زیر همین صفحه بنویسید.</p>
            <template x-for="(m, i) in req?.items || []" :key="i">
                <div class="tr-m" :class="m.me ? 'is-me' : 'is-him'">
                    <b x-show="!m.me">کوروش</b>
                    <p class="tr-t"><template x-for="(p, j) in parts(m)" :key="j"><span><a x-show="p.url" :href="p.url || null" target="_blank" rel="noopener noreferrer" dir="ltr" x-text="p.url"></a><span x-show="!p.url" x-text="p.text"></span></span></template></p>
                    <time x-text="when(m.t)"></time>
                </div>
            </template>
            <p x-show="req && !req.status.step" class="tr-note">این درخواست بسته شده. اگر نظرتان عوض شد، همین‌جا بنویسید.</p>
            <button type="button" class="tr-forget" @click="forget()">پاک کردن این درخواست از این دستگاه</button>
        </div>

        <form class="tr-bar" @submit.prevent="send()" x-show="req?.open">
            <p role="alert" class="tr-err empty:hidden" x-text="error"></p>
            <div class="flex items-end gap-2">
                <label for="tr-text" class="sr-only">پیام شما</label>
                <textarea id="tr-text" x-ref="text" x-model="text" rows="1" maxlength="<?= (int) KMPR_THREAD_TEXT; ?>" placeholder="پیام شما…" class="kmpr-input tr-in" @input="grow()" @keydown.enter="if (($event.ctrlKey || $event.metaKey) && !$event.isComposing) { $event.preventDefault(); send(); }"></textarea>
                <button type="submit" class="tr-send" :disabled="sending || !text.trim()" :aria-busy="sending"><?= $ico('<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>', 20); // phpcs:ignore ?><span class="sr-only">فرستادن</span></button>
            </div>
        </form>
        <p x-show="req && !req.open" class="tr-note tr-bar">این گفت‌وگو پر شده؛ ادامه‌اش را <a class="font-bold text-secondary underline" href="<?= esc_url(kmpr_contact_url('telegram')); ?>" target="_blank" rel="noopener">در تلگرام</a> بنویسید.</p>
        <p class="sr-only" role="status" x-text="news"></p>
    </div>
</section>
<?php
get_footer();
