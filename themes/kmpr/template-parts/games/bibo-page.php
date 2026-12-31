<?php
/**
 * /games/bibo/ — «دنیای بیبو»: a house cut open. Scrolling goes down floor by floor; he lives in the room you look at.
 * Routing and helpers: inc/games-bibo.php · behaviour: javascript/games/bibo-world.js.
 *
 * @package KMPR
 */

$hub   = get_post_type_archive_link('game');
$k     = '#05070f';
$rooms = array('roof' => 'پشت‌بام', 'home' => 'نشیمن', 'past' => 'دستگاه', 'doors' => 'درها', 'talk' => 'کلاس', 'dance' => 'رقص', 'faces' => 'موزه', 'tree' => 'باغچه');
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
    <meta charset="<?php bloginfo('charset'); ?>">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0b1033">
    <?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<svg class="kc-sprite" aria-hidden="true"><?php get_template_part('template-parts/games/gapo-symbols'); ?></svg>

<main class="kc bw is-shut" data-bibo-world>
    <script>try { if (Number(localStorage.getItem('kmpr_bibo_free'))) document.currentScript.parentNode.classList.remove('is-shut'); } catch (e) {}</script>
    <a class="bw-back" href="<?= esc_url($hub); ?>"><?= kmpr_bw_art(7, 7, array(array('currentColor', 3, 0, 1, 1, 4, 1, 1, 1, 0, 3, 7, 1, 5, 2, 1, 1, 5, 4, 1, 1, 4, 5, 1, 1, 3, 6, 1, 1)), '', 3); // phpcs:ignore ?><span>گیم‌سنتر</span></a>

    <nav class="bw-lift" aria-label="طبقه‌های خانه" data-lift>
        <?php foreach ($rooms as $id => $name) : ?><a href="#<?= esc_attr($id); ?>"><span><?= esc_html($name); ?></span></a><?php endforeach; ?>
    </nav>

    <header class="bw-roof" id="roof" data-room>
        <span class="bw-moon" aria-hidden="true"></span>
        <div class="bw-roof__t">
            <h1>دنیای بیبو</h1>
            <p data-open-only>خانهٔ سیبی که یک شب فرار کرد. آرام بیا پایین؛ خودش هم همراهت می‌آید.</p>
            <p data-shut-only>چراغ‌ها خاموش است. هنوز کسی اینجا زندگی نمی‌کند.</p>
        </div>
        <div class="bw-shut" data-shut-only>
            <p>صاحب این خانه جایی توی گیم‌سنتر سرگردان است. اول باید سه راز را پیدا کنی.</p>
            <ol data-found aria-label="رازهایی که پیدا کرده‌ای"><li></li><li></li><li></li></ol>
            <a class="bw-b" href="<?= esc_url($hub); ?>">برو دنبالش</a>
        </div>
        <?= kmpr_bw_art(96, 26, array(array($k, 10, 0, 14, 26, 70, 6, 2, 20, 62, 6, 18, 2, 64, 11, 14, 2), array('#8c3040', 12, 2, 10, 24), array('#b3404f', 12, 2, 4, 3, 18, 8, 4, 3, 12, 14, 4, 3, 18, 20, 4, 3), array('#38e0c8', 61, 5, 2, 2, 79, 5, 2, 2)), 'bw-chimney'); // phpcs:ignore ?>
        <span class="bw-tiles" aria-hidden="true"></span>
    </header>

    <div class="bw-house" data-open-only>
        <div class="kc-parade bw-him" data-parade>
            <button type="button" class="kc-parade__b" data-gapo tabindex="-1" aria-label="بیبو"><span class="kc-px" aria-hidden="true"><?php foreach (array('a', 'b', 'c', 'd', 'e') as $f) : ?><svg class="is-<?= $f; ?>" viewBox="0 0 10 10"><use href="#kc-gapo-<?= $f; ?>"/></svg><?php endforeach; ?></span><span class="bw-chute" aria-hidden="true"><?= kmpr_bw_art(14, 12, array(array($k, 3, 0, 8, 1, 1, 1, 12, 1, 0, 2, 14, 3), array('#f5a524', 3, 1, 3, 3, 9, 1, 3, 3), array('#fff', 1, 2, 2, 2, 6, 1, 3, 3, 12, 2, 1, 2), array('#9fb0cc', 1, 5, 1, 3, 12, 5, 1, 3, 2, 8, 1, 3, 11, 8, 1, 3))); // phpcs:ignore ?></span><span class="kc-parade__say" data-gapo-say aria-hidden="true" hidden></span></button>
            <svg class="kc-parade__tok" data-gapo-tok width="18" height="18" viewBox="-9 -9 18 18" aria-hidden="true" hidden><circle r="8" fill="#f5a524" stroke="#05070f" stroke-width="2"/></svg>
        </div>

        <section class="bw-room is-home" id="home" data-room aria-labelledby="bw-home">
            <div class="bw-in">
                <div class="bw-id">
                    <span class="bw-id__pic" aria-hidden="true"><svg viewBox="0 0 10 10"><use href="#kc-gapo-c"/></svg></span>
                    <h2 id="bw-home">شناسنامه</h2>
                    <dl>
                        <div><dt>نام</dt><dd>بیبو</dd></div>
                        <div><dt>شغل قبلی</dt><dd>سیب</dd></div>
                        <div><dt>محل تولد</dt><dd>توی یک بازی مار</dd></div>
                        <div><dt>تاریخ تولد</dt><dd>شبی که برق رفت</dd></div>
                        <div><dt>خورده شده</dt><dd>۴٬۲۱۷ بار</dd></div>
                        <div><dt>بعد از آزادی</dt><dd>صفر بار</dd></div>
                    </dl>
                    <p class="bw-id__s" data-days></p>
                </div>
                <div class="bw-notes">
                    <p class="is-y"><b>دوست دارد</b>موزیک، چرت زدن، و تو را؛ ولی نمی‌گوید.</p>
                    <p class="is-r"><b>بدش می‌آید</b>از انگشت، از مار، و از کلمهٔ «خوشمزه».</p>
                </div>
            </div>
            <?= kmpr_bw_art(74, 26, array(array($k, 2, 4, 70, 18, 0, 10, 74, 12, 5, 22, 4, 4, 65, 22, 4, 4), array('#2f8f83', 4, 6, 66, 8), array('#38b3a3', 8, 12, 58, 6), array('#247066', 2, 12, 6, 8, 66, 12, 6, 8, 8, 18, 58, 3), array($k, 36, 6, 1, 12), array('#f5a524', 12, 5, 9, 8), array('#ffd98a', 13, 6, 3, 3)), 'bw-sofa'); // phpcs:ignore ?>
            <?= kmpr_bw_art(16, 46, array(array($k, 7, 12, 2, 32, 3, 43, 10, 3, 2, 0, 12, 12, 0, 6, 16, 6), array('#ffd98a', 4, 2, 8, 4, 2, 6, 12, 4)), 'bw-lamp'); // phpcs:ignore ?>
        </section>

        <section class="bw-room is-past" id="past" data-room aria-labelledby="bw-past">
            <div class="bw-in">
                <button type="button" class="bw-cab" data-play="origin" aria-label="پخش داستان «شبی که سیب فرار کرد»">
                    <?= kmpr_bw_art(68, 104, array(array($k, 0, 0, 68, 104), array('#b3202f', 3, 3, 62, 13, 3, 76, 62, 26), array('#ff4d5a', 3, 3, 62, 2, 3, 76, 62, 2), array('#24306a', 3, 64, 62, 10), array('#ff4d5a', 12, 61, 5, 5), array($k, 14, 66, 1, 5, 24, 82, 20, 20), array('#f5a524', 29, 88, 2, 6, 37, 88, 2, 6, 44, 67, 4, 4), array('#38e0c8', 36, 67, 4, 4, 52, 67, 4, 4), array('#58d66a', 10, 8, 26, 4, 32, 6, 4, 6), array('#0b1c15', 9, 20, 50, 38)), 'bw-cab__art'); // phpcs:ignore ?>
                    <span class="bw-cab__scr" aria-hidden="true"><i class="is-snake"></i><svg class="is-apple" viewBox="0 0 10 10" shape-rendering="crispEdges"><path fill="#38e0c8" d="M4 0h2v2H4z"/><path fill="#ff4d5a" d="M0 2h10v6H0z"/><path fill="#b3202f" d="M0 8h10v1H0z"/></svg></span>
                </button>
                <div class="bw-txt">
                    <h2 id="bw-past">از اینجا آمد</h2>
                    <p>هزاران بار خورده شد و هزاران بار برگشت. تا شبی که یک نفر، به‌جای رکورد، او را انتخاب کرد.</p>
                    <p>آن یک نفر تو بودی.</p>
                    <button type="button" class="bw-b" data-play="origin">دوباره ببین</button>
                </div>
            </div>
        </section>

        <section class="bw-room is-doors" id="doors" data-room aria-labelledby="bw-doors">
            <div class="bw-in">
                <h2 id="bw-doors">پشت هر در، یک بازی</h2>
                <p class="bw-sub">بعضی درها هنوز قفل است. بیبو می‌گوید کلیدشان را «یک جایی» گذاشته.</p>
                <ul class="bw-doors" data-doors></ul>
            </div>
        </section>

        <section class="bw-room is-talk" id="talk" data-room aria-labelledby="bw-talk">
            <div class="bw-in">
                <div class="bw-board">
                    <h2 id="bw-talk">اسمت به زبان بیبو</h2>
                    <p class="bw-board__w" data-word aria-live="polite"></p>
                    <p class="bw-board__r" data-read></p>
                </div>
                <form class="bw-say" data-say>
                    <label for="bw-name">اسمت را بنویس</label>
                    <input id="bw-name" type="text" maxlength="14" autocomplete="off" placeholder="مثلاً: سارا">
                    <button type="submit" class="bw-b">بگو بیبو</button>
                    <button type="button" class="bw-b is-2" data-photo>عکسش را بگیر</button>
                </form>
                <div class="bw-abc">
                    <h3>الفبای بیبو</h3>
                    <p class="bw-sub">هر نشانه یک هجا است. یکی از ردیف بالا بردار، یکی از ردیف پایین؛ بیبو می‌خواندش.</p>
                    <div class="bw-abc__r" data-abc="0" role="group" aria-label="بالای نشانه"></div>
                    <div class="bw-abc__r is-v" data-abc="1" role="group" aria-label="پایین نشانه"></div>
                </div>
                <div class="bw-make">
                    <h3>جمله بساز، بیبو می‌گوید</h3>
                    <p class="bw-sub" data-dict-n></p>
                    <div class="bw-line">
                        <p class="bw-line__w" data-line aria-live="polite"></p>
                        <button type="button" class="bw-b" data-line-say disabled>بگو بیبو</button>
                        <button type="button" class="bw-b is-2" data-line-off disabled>پاکش کن</button>
                    </div>
                    <ul class="bw-dict" data-dict></ul>
                    <h4>سه قانون زبانش</h4>
                    <ul class="bw-words bw-rules">
                        <li><button type="button" data-rule="pe kisu"><b>«په» جلوی کلمه یعنی نه: دست نزن!</b></button></li>
                        <li><button type="button" data-rule="loli ma"><b>«ما» آخر جمله یعنی سؤال: دوستیم؟</b></button></li>
                        <li><button type="button" data-rule="lila lila"><b>دو بار گفتن یعنی خیلی: خیلی قشنگ!</b></button></li>
                    </ul>
                </div>
                <div class="bw-book">
                    <h3>دفترچهٔ حرف‌هایش</h3>
                    <p class="bw-sub">هر چه از او شنیده باشی اینجا نوشته می‌شود، با معنی تک‌تک کلمه‌ها. از این به بعد وقتی حرف می‌زند، معنی‌اش هم زیرش می‌آید.</p>
                    <ul class="bw-words" data-words></ul>
                    <button type="button" class="bw-b is-2" data-more hidden>بقیه‌اش را نشان بده</button>
                </div>
            </div>
        </section>

        <section class="bw-room is-dance" id="dance" data-room data-music-zone aria-labelledby="bw-dance">
            <div class="bw-in">
                <h2 id="bw-dance">رقص‌خانه</h2>
                <div class="bw-stage kc-parade" data-stage>
                    <?= kmpr_bw_art(20, 34, array(array($k, 0, 0, 20, 34), array('#241a4a', 2, 2, 16, 30), array('#8f7bff', 5, 4, 10, 8, 4, 16, 12, 12), array($k, 8, 6, 4, 4, 8, 20, 4, 4)), 'bw-spk'); // phpcs:ignore ?>
                    <div class="bw-star" data-star><span class="kc-px" aria-hidden="true"><?php foreach (array('a', 'b', 'c', 'd', 'e') as $f) : ?><svg class="is-<?= $f; ?>" viewBox="0 0 10 10"><use href="#kc-gapo-<?= $f; ?>"/></svg><?php endforeach; ?></span></div>
                    <?= kmpr_bw_art(20, 34, array(array($k, 0, 0, 20, 34), array('#241a4a', 2, 2, 16, 30), array('#8f7bff', 5, 4, 10, 8, 4, 16, 12, 12), array($k, 8, 6, 4, 4, 8, 20, 4, 4)), 'bw-spk'); // phpcs:ignore ?>
                </div>
                <div class="bw-moves" data-moves role="group" aria-label="رقص‌ها"></div>
                <button type="button" class="bw-b bw-mus" data-kc-music aria-pressed="false"><span class="kc-eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span data-t>پخش موزیک</span></button>
            </div>
            <span class="bw-tilesf" aria-hidden="true"></span>
        </section>

        <section class="bw-room is-faces" id="faces" data-room aria-labelledby="bw-faces">
            <div class="bw-in">
                <h2 id="bw-faces">موزهٔ واکنش‌ها</h2>
                <p class="bw-sub"><span data-faces-n></span> هر بار که دستش بزنی، شاید یکی تازه به دیوار اضافه شود.</p>
                <ul class="bw-faces" data-faces></ul>
            </div>
        </section>

        <section class="bw-room is-tree" id="tree" data-room aria-labelledby="bw-tree">
            <div class="bw-in">
                <div class="bw-txt">
                    <h2 id="bw-tree">باغچهٔ زیرزمین</h2>
                    <p data-tree-t></p>
                    <button type="button" class="bw-b" data-water>آبش بده</button>
                </div>
                <div class="bw-pot" data-pot role="img" aria-label="گلدان بیبو"></div>
            </div>
        </section>
    </div>
    <p class="bw-end" data-open-only>خانه اینجا تمام می‌شود. فعلاً.</p>
    <noscript><p class="bw-nojs">برای دیدن خانهٔ بیبو باید جاوااسکریپت روشن باشد.</p></noscript>
</main>
<?php wp_footer(); ?>
</body>
</html>
