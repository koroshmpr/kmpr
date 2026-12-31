<?php
/**
 * Shop — purchase request dialog (native <dialog>: focus containment, Esc, aria) + JSON boot data.
 * Steps: plan (plan radios when none was preselected + add-on checkboxes; add-ons alone when there are no plans)
 *        → contact → success (tracking code + chosen add-ons + messengers).
 * Open from anywhere inside a [data-shop] root with  @click="$store.shop.request()"  or  $store.shop.request('plan-key').
 * Self-contained: carries its own [data-shop] root, so it can be dropped on any page (javascript/shop is then lazy-loaded).
 * $args: 'product' (kmpr_shop_product())
 */
if (!function_exists('kmpr_shop_on') || !kmpr_shop_on()) {
    return;
}
$p = $args['product'] ?? null;
if (!is_array($p) || empty($p['id'])) {
    return;
}
$boot   = kmpr_shop_request_boot($p);
$s      = kmpr_shop_settings();
$pid    = (int) $p['id'];
$plans  = (array) ($p['plans'] ?? array());
$addons = array_values(array_filter((array) ($boot['product']['addons'] ?? array()), function ($a) {
    return is_array($a) && !empty($a['key']) && !empty($a['name']);
}));
$first  = $plans || $addons; // the dialog has a first (plan / add-ons) step
$uid    = 'rq' . $pid;
$logged = !empty($boot['user']['logged']);
$chan   = array(
    'call'     => 'تماس تلفنی',
    'telegram' => 'تلگرام',
    'bale'     => 'بله',
    'whatsapp' => 'واتس‌اپ',
);
$err = function ($field) use ($uid) {
    return '<p id="' . esc_attr($uid . '-' . $field . '-err') . '" x-show="errors.' . $field . '" x-text="errors.' . $field . '" x-cloak class="mt-1.5 text-xs font-bold text-rose-300" role="alert"></p>';
};
$aria = function ($field) use ($uid) {
    return ':aria-invalid="errors.' . $field . ' ? \'true\' : \'false\'" aria-describedby="' . esc_attr($uid . '-' . $field . '-err') . '"';
};
?>
<div data-shop x-ignore x-data="shopRequest(<?= (int) $pid; ?>)" class="contents">
    <script type="application/json" data-shop-boot="<?= (int) $pid; ?>"><?= wp_json_encode($boot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP); ?></script>

    <dialog x-ref="dlg" id="<?= esc_attr($uid); ?>" aria-labelledby="<?= esc_attr($uid); ?>-title" @close="onClose()" @cancel="if (sending) $event.preventDefault()"
            class="m-auto max-sm:mb-0 p-0 w-[calc(100%-1.5rem)] max-sm:w-full max-w-xl max-sm:max-w-none max-h-[calc(100svh-1.5rem)] max-sm:max-h-[94svh] rounded-3xl max-sm:rounded-b-none bg-slate-900 text-slate-100 border border-white/10 shadow-2xl shadow-black/60 backdrop:bg-slate-950/80 backdrop:backdrop-blur-sm open:flex open:flex-col overflow-hidden">

        <!-- Header -->
        <div class="flex items-start gap-3 px-5 sm:px-7 pt-5 sm:pt-6 pb-4 border-b border-white/10 shrink-0">
            <div class="min-w-0 flex-1">
                <h2 id="<?= esc_attr($uid); ?>-title" tabindex="-1" class="text-lg sm:text-xl font-black text-white focus:outline-none" x-text="step === 'done' ? 'درخواست شما ثبت شد' : 'درخواست خرید'">درخواست خرید</h2>
                <p class="mt-1 text-xs sm:text-sm text-slate-300 truncate">
                    <?= esc_html($p['title']); ?><template x-if="planName()"><span> · پلن <span x-text="planName()"></span></span></template><template x-if="addonCount()"><span> · + <span x-text="fa(addonCount())"></span> افزودنی</span></template>
                </p>
            </div>
            <button type="button" @click="close()" :disabled="sending" aria-label="بستن"
                    class="shrink-0 size-11 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-100 flex items-center justify-center transition-colors disabled:opacity-50">
                <svg width="18" height="18" class="shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
            </button>
        </div>

        <?php if ($first) : ?>
            <!-- Progress -->
            <ol class="flex items-center gap-2 px-5 sm:px-7 pt-4 shrink-0 text-xs font-bold" x-show="step !== 'done'" aria-label="مراحل">
                <li class="flex items-center gap-2" :class="step === 'plan' ? 'text-secondary' : 'text-slate-400'" :aria-current="step === 'plan' ? 'step' : null">
                    <span class="size-6 rounded-full border flex items-center justify-center" :class="step === 'plan' ? 'border-secondary bg-secondary/15' : 'border-white/15'">۱</span><?= $plans ? 'انتخاب پلن' : 'افزودنی‌ها'; ?>
                </li>
                <li class="flex-1 h-px bg-white/10" aria-hidden="true"></li>
                <li class="flex items-center gap-2" :class="step === 'contact' ? 'text-secondary' : 'text-slate-400'" :aria-current="step === 'contact' ? 'step' : null">
                    <span class="size-6 rounded-full border flex items-center justify-center" :class="step === 'contact' ? 'border-secondary bg-secondary/15' : 'border-white/15'">۲</span>اطلاعات تماس
                </li>
            </ol>
        <?php endif; ?>

        <form @submit.prevent="submit()" novalidate class="flex-1 min-h-0 flex flex-col">
            <div x-ref="body" class="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-7 py-5">

                <?php if ($first) : ?>
                    <!-- Step: plan (+ add-ons) -->
                    <div x-show="step === 'plan'" x-cloak class="space-y-6">
                    <?php if ($plans) : ?>
                    <fieldset>
                        <legend class="text-sm font-black text-slate-100 mb-3">کدام پلن را می‌خواهید؟</legend>
                        <div class="space-y-2.5">
                            <?php foreach ($plans as $pl) : ?>
                                <label class="flex items-center gap-3 min-h-14 p-4 rounded-2xl border cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-secondary"
                                       :class="$store.shop.plan === <?= esc_attr(wp_json_encode((string) $pl['key'])); ?> ? 'border-secondary bg-secondary/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'">
                                    <input type="radio" name="<?= esc_attr($uid); ?>-plan" value="<?= esc_attr($pl['key']); ?>" x-model="$store.shop.plan" class="size-5 shrink-0 accent-amber-500">
                                    <span class="min-w-0 flex-1">
                                        <span class="flex flex-wrap items-center gap-2 text-sm font-black text-white"><?= esc_html($pl['name']); ?>
                                            <?php if (!empty($pl['featured'])) : ?><span class="px-2 py-0.5 rounded-full bg-secondary text-slate-950 text-[10px] font-black">پیشنهادی</span><?php endif; ?>
                                        </span>
                                        <?php if (!empty($pl['desc'])) : ?><span class="block mt-0.5 text-xs text-slate-300 leading-relaxed"><?= esc_html($pl['desc']); ?></span><?php endif; ?>
                                    </span>
                                    <bdi class="shrink-0 text-xs sm:text-sm font-black text-slate-100"><?= esc_html($pl['price_label']); ?></bdi>
                                </label>
                            <?php endforeach; ?>
                        </div>
                        <?= $err('plan'); ?>
                    </fieldset>
                    <?php endif; ?>
                    <?php if ($addons) : ?>
                    <fieldset>
                        <legend class="text-sm font-black text-slate-100 mb-1"><?= $plans ? 'افزودنی‌ها' : 'کدام افزودنی‌ها را می‌خواهید؟'; ?> <span class="text-xs font-medium text-slate-400">(اختیاری)</span></legend>
                        <p class="text-xs text-slate-400 mb-3 leading-relaxed">هر کدام را بخواهید تیک بزنید؛ قیمت نهایی در پیش‌فاکتور می‌آید.</p>
                        <div class="space-y-2.5">
                            <?php foreach ($addons as $ad) :
                                $k = wp_json_encode((string) $ad['key']); ?>
                                <label class="flex items-center gap-3 min-h-14 p-4 rounded-2xl border cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-secondary"
                                       :class="$store.shop.hasAddon(<?= esc_attr($k); ?>, pid) ? 'border-secondary bg-secondary/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'">
                                    <input type="checkbox" value="<?= esc_attr($ad['key']); ?>" :checked="$store.shop.hasAddon(<?= esc_attr($k); ?>, pid)" @change="$store.shop.toggleAddon(<?= esc_attr($k); ?>, pid)" class="size-5 shrink-0 rounded accent-amber-500">
                                    <span class="min-w-0 flex-1">
                                        <span class="flex flex-wrap items-center gap-2 text-sm font-black text-white"><?= esc_html($ad['name']); ?>
                                            <span class="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[10px] font-bold text-slate-200 whitespace-nowrap"><?= ($ad['period'] ?? '') === 'yearly' ? 'سالانه' : 'یک‌بار'; ?></span>
                                        </span>
                                    </span>
                                    <?php if (!empty($ad['price_label'])) : ?><bdi class="shrink-0 max-w-[45%] text-end text-xs sm:text-sm font-black text-slate-100"><?= esc_html($ad['price_label']); ?></bdi><?php endif; ?>
                                </label>
                            <?php endforeach; ?>
                        </div>
                    </fieldset>
                    <?php endif; ?>
                    </div>
                <?php endif; ?>

                <!-- Step: contact -->
                <div x-show="step === 'contact'" <?= $first ? 'x-cloak' : ''; ?> class="space-y-4">
                    <p x-show="error" x-text="error" x-cloak role="alert" class="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-400/30 text-sm font-bold text-rose-200"></p>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label for="<?= esc_attr($uid); ?>-name" class="kmpr-label">نام و نام خانوادگی <span class="text-rose-300" aria-hidden="true">*</span></label>
                            <input id="<?= esc_attr($uid); ?>-name" type="text" x-model.trim="form.name" required maxlength="80" autocomplete="name" enterkeyhint="next" class="kmpr-input" <?= $aria('name'); ?>>
                            <?= $err('name'); ?>
                        </div>
                        <div>
                            <label for="<?= esc_attr($uid); ?>-phone" class="kmpr-label">شماره موبایل <span class="text-rose-300" aria-hidden="true">*</span></label>
                            <input id="<?= esc_attr($uid); ?>-phone" type="tel" dir="ltr" inputmode="tel" x-model.trim="form.phone" required maxlength="20" autocomplete="tel" enterkeyhint="next" placeholder="09xxxxxxxxx" class="kmpr-input text-left" <?= $aria('phone'); ?>>
                            <?= $err('phone'); ?>
                        </div>
                        <div>
                            <label for="<?= esc_attr($uid); ?>-email" class="kmpr-label">ایمیل <span class="text-xs font-medium text-slate-400">(اختیاری)</span></label>
                            <input id="<?= esc_attr($uid); ?>-email" type="email" dir="ltr" x-model.trim="form.email" maxlength="120" autocomplete="email" enterkeyhint="next" class="kmpr-input text-left" <?= $aria('email'); ?>>
                            <?= $err('email'); ?>
                        </div>
                        <div>
                            <label for="<?= esc_attr($uid); ?>-tg" class="kmpr-label">آیدی تلگرام <span class="text-xs font-medium text-slate-400">(اختیاری)</span></label>
                            <input id="<?= esc_attr($uid); ?>-tg" type="text" dir="ltr" x-model.trim="form.telegram" maxlength="40" autocomplete="off" enterkeyhint="next" placeholder="@username" class="kmpr-input text-left" <?= $aria('telegram'); ?>>
                            <?= $err('telegram'); ?>
                        </div>
                    </div>

                    <fieldset>
                        <legend class="kmpr-label">از چه راهی با شما در ارتباط باشم؟</legend>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <?php foreach ($chan as $key => $label) : ?>
                                <label class="flex items-center justify-center gap-2 min-h-11 px-3 rounded-xl border text-sm font-bold cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-secondary"
                                       :class="form.channel === '<?= $key; ?>' ? 'border-secondary bg-secondary/10 text-white' : 'border-white/10 bg-white/[0.02] text-slate-200 hover:border-white/25'">
                                    <input type="radio" name="<?= esc_attr($uid); ?>-channel" value="<?= $key; ?>" x-model="form.channel" class="sr-only">
                                    <?= esc_html($label); ?>
                                </label>
                            <?php endforeach; ?>
                        </div>
                        <?= $err('channel'); ?>
                    </fieldset>

                    <div>
                        <label for="<?= esc_attr($uid); ?>-msg" class="kmpr-label">توضیحات <span class="text-xs font-medium text-slate-400">(اختیاری)</span></label>
                        <textarea id="<?= esc_attr($uid); ?>-msg" rows="3" x-model="form.message" maxlength="2000" class="kmpr-input resize-none min-h-24" placeholder="مثلاً: حوزه کسب‌وکار، دامنه دارید یا نه، زمان مدنظر…" <?= $aria('message'); ?>></textarea>
                        <?= $err('message'); ?>
                    </div>

                    <!-- Honeypot -->
                    <div class="absolute -start-[9999px] w-px h-px overflow-hidden" aria-hidden="true">
                        <label for="<?= esc_attr($uid); ?>-hp">وب‌سایت</label>
                        <input id="<?= esc_attr($uid); ?>-hp" type="text" name="website_url_confirm" x-model="form.website_url_confirm" tabindex="-1" autocomplete="off">
                    </div>

                    <?php if (!$logged && !empty($boot['account_url'])) : ?>
                        <p class="flex items-start gap-2 p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/20 text-xs sm:text-sm text-sky-100 leading-relaxed">
                            <svg width="18" height="18" class="shrink-0 mt-0.5 text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
                            <span>بدون ثبت‌نام هم می‌توانید درخواست بدهید. <a href="<?= esc_url($boot['account_url']); ?>" class="font-black text-sky-300 hover:text-sky-200 underline underline-offset-4">با ثبت‌نام، وضعیت سفارش را در حساب کاربری‌ات ببین</a></span>
                        </p>
                    <?php endif; ?>
                    <?php if (!empty($s['request_note'])) : ?>
                        <p class="text-xs text-slate-400 leading-relaxed"><?= esc_html($s['request_note']); ?></p>
                    <?php endif; ?>
                </div>

                <!-- Step: done -->
                <div x-show="step === 'done'" x-cloak class="text-center py-4" role="status">
                    <div class="mx-auto size-16 rounded-full bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 flex items-center justify-center">
                        <svg width="30" height="30" class="shrink-0" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>
                    </div>
                    <p class="mt-5 text-sm sm:text-base text-slate-200 leading-loose" x-text="doneMessage"></p>
                    <?php if ($addons) : ?>
                        <div x-show="sentAddons.length" x-cloak class="mt-4 mx-auto max-w-sm p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-start">
                            <span class="block text-xs font-bold text-slate-400 mb-2">افزودنی‌های درخواستی</span>
                            <ul class="space-y-1.5">
                                <template x-for="n in sentAddons" :key="n">
                                    <li class="flex items-start gap-2 text-sm font-bold text-slate-100">
                                        <svg width="16" height="16" class="shrink-0 mt-1 text-secondary" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M16.7 4.15a.75.75 0 0 1 .15 1.05l-8 10.5a.75.75 0 0 1-1.13.08l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.9 3.9 7.47-9.82a.75.75 0 0 1 1.05-.15Z" clip-rule="evenodd"/></svg>
                                        <span x-text="n"></span>
                                    </li>
                                </template>
                            </ul>
                        </div>
                    <?php endif; ?>
                    <div class="mt-5 inline-flex items-center gap-2 p-1.5 ps-4 rounded-full bg-slate-950/70 border border-white/10">
                        <span class="text-xs font-bold text-slate-400">کد پیگیری</span>
                        <code dir="ltr" class="text-base font-black text-secondary tracking-wider" x-text="code"></code>
                        <button type="button" @click="copyCode()" class="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-bold text-slate-100 whitespace-nowrap transition-colors" x-text="copied ? 'کپی شد' : 'کپی'">کپی</button>
                    </div>
                    <a :href="track" class="mt-5 mx-auto flex w-fit min-h-12 items-center rounded-full bg-secondary px-8 text-sm font-black text-slate-950 transition-colors hover:bg-amber-500">دیدن وضعیت و جواب من</a>
                    <p class="mt-6 text-xs sm:text-sm text-slate-300">برای پیگیری سریع‌تر، کد را در پیام‌رسان بفرستید:</p>
                    <?php get_template_part('template-parts/shop/channels', null, array(
                        'channels' => array_intersect_key((array) ($boot['channels'] ?? array()), array('telegram' => 1, 'bale' => 1, 'whatsapp' => 1)),
                        'class'    => 'mt-3 flex flex-wrap justify-center gap-2',
                    )); ?>
                    <?php if (!empty($boot['account_url'])) : ?>
                        <p class="mt-6 text-sm">
                            <a href="<?= esc_url($boot['account_url']); ?>" class="font-black text-secondary hover:text-amber-300">
                                <?= $logged ? 'پیگیری وضعیت در حساب کاربری' : 'ساخت حساب برای پیگیری وضعیت سفارش'; ?>
                            </a>
                        </p>
                    <?php endif; ?>
                </div>
            </div>

            <!-- Footer actions -->
            <div class="flex items-center gap-2.5 px-5 sm:px-7 py-4 border-t border-white/10 bg-slate-950/40 shrink-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <?php if ($first) : ?>
                    <button type="button" x-show="step === 'plan'" @click="toContact()"
                            class="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-8 py-3 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm sm:text-base font-black whitespace-nowrap transition-colors">
                        ادامه
                    </button>
                    <button type="button" x-show="step === 'contact'" x-cloak @click="step = 'plan'" :disabled="sending"
                            class="inline-flex items-center justify-center min-h-12 px-5 py-3 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors disabled:opacity-50">
                        <?= $plans ? 'تغییر پلن' : 'افزودنی‌ها'; ?>
                    </button>
                <?php endif; ?>
                <button type="submit" x-show="step === 'contact'" <?= $first ? 'x-cloak' : ''; ?> :disabled="sending" :aria-busy="sending ? 'true' : 'false'"
                        class="flex-1 inline-flex items-center justify-center gap-2 min-h-12 px-8 py-3 rounded-full bg-secondary hover:bg-amber-500 text-slate-950 text-sm sm:text-base font-black whitespace-nowrap transition-colors disabled:opacity-60 disabled:cursor-wait">
                    <span x-show="sending" x-cloak class="size-4 rounded-full border-2 border-slate-950 border-t-transparent animate-spin" aria-hidden="true"></span>
                    <span x-text="sending ? 'در حال ارسال…' : 'ثبت درخواست'">ثبت درخواست</span>
                </button>
                <button type="button" x-show="step === 'done'" x-cloak @click="close()"
                        class="flex-1 inline-flex items-center justify-center min-h-12 px-8 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-100 text-sm font-bold whitespace-nowrap transition-colors">
                    بستن
                </button>
            </div>
        </form>
    </dialog>
</div>
