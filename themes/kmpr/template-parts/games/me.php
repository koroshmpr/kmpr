<?php
/**
 * «پروفایل من» — /games/me/ and /games/me/{tab}/ (inc/games-me.php). Player bar on top, then the menu (desktop: sticky
 * column on the right, phones: one sticky row) beside the open tab. Every tab has its own address and is printed open from
 * there; javascript/games/profile.js fills the tabs and changes them without a reload.
 *
 * @package KMPR
 */

get_header();

$acct    = function_exists('kmpr_acct_on') && kmpr_acct_on();
$member  = is_user_logged_in();
$light   = $member && kmpr_acct_is_light(get_current_user_id()); // connected by code, no e-mail yet
$tabs    = kmpr_me_tabs();
$tab     = kmpr_me_tab();
$daily   = kmpr_games_daily();
$engines = kmpr_game_engines();
$catalog = array();
foreach (kmpr_me_games() as $id => $engine) {
    $catalog[] = kmpr_games_catalog_item($id, !empty($engines[$engine]['online']));
}
$ic   = fn($name, $s = 20) => '<svg width="' . (int) $s . '" height="' . (int) $s . '" viewBox="0 0 24 24" aria-hidden="true"><use href="#kc-i-' . esc_attr($name) . '"/></svg>';
$panel = fn($k) => 'id="me-' . ($k ?: 'home') . '" role="tabpanel" aria-labelledby="me-tab-' . ($k ?: 'home') . '" data-me-panel="' . $k . '"' . ($k !== $tab ? ' hidden' : '');
$wait  = '<p class="me-wait" role="status"><i></i><i></i><i></i><span class="sr-only">در حال بارگذاری</span></p>';
?>
<div class="kc me" data-me>
    <script type="application/json" data-arcade-games><?= wp_json_encode($catalog, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG); ?></script>
    <?php get_template_part('template-parts/games/me-icons'); ?>

    <div class="kc-wrap me__in">
        <header class="me-bar">
            <button type="button" class="me-bar__av" data-profile-edit data-profile="avatar" aria-label="عوض کردن عکس و نام"></button>
            <div class="me-bar__who">
                <h1 data-profile="name">بازیکن مهمان</h1>
                <p><b data-me-level>سطح ۱</b><span data-me-next></span></p>
                <span class="me-xp" data-me-xp role="progressbar" aria-label="پیشرفت تا سطح بعد" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></span>
            </div>
        </header>

        <div class="me__grid">
            <div class="me-nav" role="tablist" aria-label="بخش‌های پروفایل" data-me-tabs>
                <?php foreach ($tabs as $k => $t) : ?>
                    <a href="<?= esc_url(kmpr_me_url($k)); ?>" id="me-tab-<?= esc_attr($k ?: 'home'); ?>" role="tab" aria-controls="me-<?= esc_attr($k ?: 'home'); ?>" aria-selected="<?= $k === $tab ? 'true' : 'false'; ?>" data-me-tab="<?= esc_attr($k); ?>" data-title="<?= esc_attr($t[2] . ' — ' . get_bloginfo('name')); ?>"><?= $ic($t[1], 22); // phpcs:ignore ?><span><?= esc_html($t[0]); ?></span></a>
                <?php endforeach; ?>
            </div>

            <div class="me__body">
                <section <?= $panel(''); // phpcs:ignore ?>>
                    <h2 class="sr-only">خلاصه</h2>
                    <div class="me-home">
                        <?php // before the first paint: how much room the answer will need (profile.css) ?>
                        <script>try{const r=localStorage.kmpr_arcade_v1||'{}',e=document.currentScript.parentElement;e.classList.toggle('is-known',Object.keys(JSON.parse(r).games||{}).length>0);e.classList.toggle('is-duel',/"type":"match"/.test(r));const n=Object.values(JSON.parse(localStorage.kmpr_fav||'{}')).filter(v=>v%2).length;e.classList.toggle('has-favs',n>0);e.style.setProperty('--r3',Math.ceil(n/3));e.style.setProperty('--r5',Math.ceil(n/5))}catch(e){}</script>
                        <div class="me-card me-home__go" data-me-go></div>
                        <div class="me-card me-home__mine" data-me-mine></div>
                        <div class="me-card me-home__best" data-me-best><?= $wait; // phpcs:ignore ?></div>
                        <div class="me-card me-week" data-me-week></div>
                        <?php if ($daily) :
                            $dg = kmpr_game_data($daily['id'], 'medium_large'); ?>
                            <a class="me-card me-day" href="<?= esc_url($dg['url']); ?>" data-daily data-engine="<?= esc_attr($daily['engine']); ?>" data-target="<?= (int) $daily['target']; ?>">
                                <h3>چالش امروز <small data-daily-left></small></h3>
                                <p>در «<?= esc_html($dg['title']); ?>» به <b><?= esc_html(kmpr_game_num($daily['target'])); ?></b> امتیاز برس.</p>
                                <span class="me-day__bar" aria-hidden="true"><i data-daily-bar></i></span>
                                <span class="me-day__f"><span class="kc-td__need">امروز <b data-daily-best>—</b></span><span class="me-day__ok" data-daily-done hidden><?= $ic('check', 18); // phpcs:ignore ?>انجام شد</span><span class="me-go">بازی کن<?= $ic('chev', 18); // phpcs:ignore ?></span></span>
                            </a>
                        <?php endif; ?>
                        <div class="me-card me-last" data-me-last hidden></div>
                    </div>
                </section>

                <section <?= $panel('ranks'); // phpcs:ignore ?>>
                    <div class="me-h"><h2>رتبه‌های من</h2><a class="me-go" href="<?= esc_url(kmpr_ranks_url()); ?>">همهٔ جدول‌ها<?= $ic('chev', 18); // phpcs:ignore ?></a></div>
                    <div data-me-ranks><?= $wait; // phpcs:ignore ?></div>
                </section>

                <section <?= $panel('medals'); // phpcs:ignore ?>>
                    <div class="me-h"><h2>نشان‌ها</h2><p data-badges-count></p></div>
                    <div data-badges></div>
                </section>

                <?php if (isset($tabs['friends'])) : ?>
                    <section <?= $panel('friends'); // phpcs:ignore ?>>
                        <h2 class="sr-only">دوستان</h2>
                        <div class="me-friends" data-friends-root></div>
                    </section>
                <?php endif; ?>

                <section <?= $panel('settings'); // phpcs:ignore ?>>
                    <div class="me-h"><h2>تنظیمات</h2><p class="me-saved" data-me-saved role="status"></p></div>
                    <div class="me-set">
                        <h3>تو</h3>
                        <div class="me-card">
                            <button type="button" class="me-opt" data-profile-edit>
                                <span class="me-opt__av" data-gh-avatar aria-hidden="true"></span>
                                <span><b>عکس و نام</b><small>همین را بقیه در جدول‌ها و بازی آنلاین می‌بینند.</small></span>
                                <em>عوض کن</em>
                            </button>
                        </div>
                        <h3>بازی</h3>
                        <div class="me-card">
                            <button type="button" class="me-opt" role="switch" aria-checked="false" data-me-switch="sound">
                                <?= $ic('sound', 24); // phpcs:ignore ?><span><b>صدای بازی‌ها</b><small>در همهٔ بازی‌ها با هم خاموش و روشن می‌شود.</small></span><i class="me-sw" aria-hidden="true"></i>
                            </button>
                            <button type="button" class="me-opt" role="switch" aria-checked="true" data-me-switch="reactions">
                                <?= $ic('face', 24); // phpcs:ignore ?><span><b>ری‌اکشن‌های بازی آنلاین</b><small>اگر حواست را پرت می‌کنند خاموش کن؛ نه می‌بینی و نه می‌فرستی.</small></span><i class="me-sw" aria-hidden="true"></i>
                            </button>
                            <button type="button" class="me-opt" data-gh-install-menu hidden>
                                <?= $ic('install', 24); // phpcs:ignore ?><span><b>نصب گیم‌سنتر</b><small>مثل یک اپ روی صفحهٔ گوشی یا کامپیوترت می‌نشیند.</small></span><em>نصب</em>
                            </button>
                        </div>
                        <?php if (isset($tabs['friends'])) : // filled and painted by javascript/account/push.js ?>
                            <h3>دعوت دوستان</h3>
                            <div class="me-card me-inv" data-inv-set="<?= esc_attr(wp_json_encode(kmpr_inv_set_out(get_current_user_id()))); ?>">
                                <button type="button" class="me-opt" role="switch" aria-checked="true" data-inv-sw="on">
                                    <?= $ic('users', 24); // phpcs:ignore ?><span><b>دعوت به بازی</b><small>خاموش باشد، هیچ دعوتی به تو نمی‌رسد.</small></span><i class="me-sw" aria-hidden="true"></i>
                                </button>
                                <button type="button" class="me-opt" role="switch" aria-checked="false" data-inv-sw="here">
                                    <?= $ic('bell', 24); // phpcs:ignore ?><span><b>خبر روی این دستگاه</b><small>وقتی سایت بسته است هم درخواست بازی دوستت برسد.</small></span><i class="me-sw" aria-hidden="true"></i>
                                </button>
                                <button type="button" class="me-opt" role="switch" aria-checked="false" data-inv-sw="quiet">
                                    <?= $ic('moon', 24); // phpcs:ignore ?><span><b>ساعت آرامش</b><small>در این ساعت‌ها هیچ خبری به گوشی‌ات نمی‌آید.</small></span><i class="me-sw" aria-hidden="true"></i>
                                </button>
                                <div class="me-hours" data-inv-hours hidden><label>از <select name="from" aria-label="شروع ساعت آرامش"></select></label><label>تا <select name="to" aria-label="پایان ساعت آرامش"></select></label></div>
                                <a class="me-opt" href="<?= esc_url(kmpr_me_url('friends')); ?>" data-inv-mute>
                                    <?= $ic('mute', 24); // phpcs:ignore ?><span><b>بی‌صدا کردن یک دوست</b><small>کنار اسم هر دوست، در سه‌نقطه، می‌شود فقط دعوت او را بی‌صدا کرد.</small></span><?= $ic('chev', 20); // phpcs:ignore ?>
                                </a>
                            </div>
                        <?php endif; ?>
                        <h3>حساب</h3>
                        <div class="me-card">
                            <?php if ($member) : ?>
                                <div class="me-opt me-opt--text"><?= $ic('users', 24); // phpcs:ignore ?><span><?php if ($light) : ?><b>دستگاه‌هایت به هم وصل‌اند</b><small>رکوردها، نشان‌ها و مرحله‌ها روی همه یکی است.</small><?php else : ?><b data-me-mail dir="ltr"><?= esc_html(wp_get_current_user()->user_email); ?></b><small>با همین وارد شده‌ای. امتیازها و نشان‌هایت با حسابت می‌مانند.</small><?php endif; ?></span></div>
                                <?php if ($acct) : ?>
                                    <?php if (kmpr_acct_is_visitor(get_current_user_id())) : ?>
                                        <button type="button" class="me-opt" data-acct-link="show"><?= $ic('devices', 24); // phpcs:ignore ?><span><b>دستگاه دیگرم را وصل کن</b><small>با یک کد، بدون ایمیل و رمز.</small></span><?= $ic('chev', 20); // phpcs:ignore ?></button>
                                    <?php endif; ?>
                                    <a class="me-opt" href="<?= esc_url(home_url('/account/')); ?>#<?= $light ? 'ka-secure-t' : 'ka-sec-t'; ?>"><?= $ic('key', 24); // phpcs:ignore ?><span><b><?= $light ? 'ایمیل و رمز بگذار' : 'رمز و مشخصات حساب'; ?></b><small><?= $light ? 'تا اگر همهٔ دستگاه‌هایت عوض شد هم برگردی.' : 'در صفحهٔ حساب باز می‌شود.'; ?></small></span><?= $ic('chev', 20); // phpcs:ignore ?></a>
                                    <button type="button" class="me-opt me-opt--out" data-me-logout><?= $ic('exit', 24); // phpcs:ignore ?><span><b>خروج از حساب</b><small>اول همه‌چیز ذخیره می‌شود، بعد از این دستگاه پاک.</small></span></button>
                                <?php endif; ?>
                            <?php elseif ($acct) : ?>
                                <button type="button" class="me-opt" data-acct-link="show"><?= $ic('devices', 24); // phpcs:ignore ?><span><b>دستگاه دیگرم را وصل کن</b><small>همین بازیکن روی گوشی و کامپیوتر دیگرت؛ با یک کد، بدون ایمیل.</small></span><?= $ic('chev', 20); // phpcs:ignore ?></button>
                                <button type="button" class="me-opt" data-acct-link="enter"><?= $ic('key', 24); // phpcs:ignore ?><span><b>کد دارم</b><small>کدی که دستگاه دیگرت نشان می‌دهد.</small></span><?= $ic('chev', 20); // phpcs:ignore ?></button>
                                <div class="me-join">
                                    <p><b>الان فقط همین مرورگر تو را می‌شناسد.</b> با یک حساب، رکوردها و نشان‌هایت گم نمی‌شوند، حتی اگر گوشی‌ات عوض شود، و می‌توانی دوست اضافه کنی. یک ایمیل و یک رمز کافی است.</p>
                                    <div><a class="kc-btn kc-btn--p kc-btn--sm" href="<?= esc_url(home_url('/account/?tab=register')); ?>" data-acct-open="register">ساخت حساب</a><a class="kc-btn kc-btn--g kc-btn--sm" href="<?= esc_url(home_url('/account/')); ?>" data-acct-open="login">ورود</a></div>
                                </div>
                            <?php else : ?>
                                <div class="me-join"><p><b>پروفایلت روی همین مرورگر است.</b> ثبت‌نام لازم نیست؛ فقط اگر حافظهٔ مرورگر را پاک کنی، رکوردها و نشان‌هایت هم از این دستگاه پاک می‌شوند.</p></div>
                            <?php endif; ?>
                        </div>
                    </div>
                </section>
            </div>
        </div>
    </div>
    <!-- Profile editor -->
    <dialog class="arcade-dialog pf-sheet" data-profile-dialog aria-labelledby="profile-dialog-title">
        <form method="dialog" class="flex flex-col gap-5" data-profile-form>
            <div class="pf-head" data-pf-grab>
                <h2 id="profile-dialog-title" class="text-xl font-black text-white" tabindex="-1" autofocus>پروفایل بازیکن</h2>
                <button type="button" value="cancel" class="pf-x" aria-label="بستن"><?= $ic('close'); // phpcs:ignore ?></button>
            </div>
            <div class="flex items-center gap-4">
                <span class="pf-now" data-edit-preview></span>
                <div class="flex-1 min-w-0">
                    <label for="arcade-nick" class="block text-sm font-bold text-slate-300 mb-1.5">نام مستعار</label>
                    <input id="arcade-nick" name="nickname" maxlength="24" class="game-nick__input w-full" autocomplete="nickname" enterkeyhint="done" placeholder="مثلاً: کدنویس شب">
                </div>
            </div>
            <fieldset>
                <legend class="pf-lg">عکس پروفایل <b data-edit-name aria-live="polite"></b></legend>
                <div class="pf-tabs" data-edit-groups></div>
                <div class="pf-faces" data-edit-styles></div>
            </fieldset>
            <fieldset>
                <legend class="pf-lg">رنگ زمینه</legend>
                <div class="pf-hues" data-edit-hues></div>
            </fieldset>
            <?php if (!is_user_logged_in()) : ?><p class="text-xs text-slate-400 leading-6">پروفایل با یک شناسه تصادفی روی همین مرورگر ساخته می‌شود؛ بدون ثبت‌نام و بدون اطلاعات شخصی.</p><?php endif; ?>
            <p class="pf-err" data-profile-err role="alert"></p>
            <button value="save" class="kc-btn kc-btn--p justify-center pf-save" data-profile-save><span class="pf-save__t">ذخیره پروفایل</span><span class="pf-save__s" aria-hidden="true"><i></i><i></i><i></i></span><svg class="pf-save__ok" width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" pathLength="1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </form>
    </dialog>
</div>
<?php
get_footer();
