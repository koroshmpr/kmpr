<?php
/**
 * /games/coffee/ (inc/arcade-coffee.php), about two and a half seconds (a tap goes on at once): «بیبو» plays one of his little plans (coffee-scenes.php) and says
 * something to the visitor; meanwhile the click is noted, then the donation page opens. Whoever comes back with the back button (or closes the app's own browser) finds him waiting beside the cup.
 * Everything is in this file, because it must stand there at once; a page for guests is kept ready, so nothing personal may be printed.
 *
 * @package KMPR
 */

if (!defined('ABSPATH')) {
    exit;
}

$to    = esc_url_raw(str_replace('{amount}', 'KMPRAMOUNT', (string) kmpr_am_opt('am_support_url')));
$plain = kmpr_am_support_url();
$host  = wp_parse_url($to, PHP_URL_SCHEME) . '://' . wp_parse_url($to, PHP_URL_HOST);
$font  = get_template_directory_uri() . '/public/fonts/yekanBakh/';
$games = get_post_type_archive_link('game');
$tools = post_type_exists('web_tool') ? get_post_type_archive_link('web_tool') : '';
$cfg   = array(
    'to'    => $to,
    'rest'  => esc_url_raw(rest_url('kmpr/v1/games/coffee')),
    'tools' => $tools ?: $games,
    // Two lines in one entry = the second comes a second later (the coffee is spilled, the burger is ready). `back` = when the visitor is here again.
    'plans' => array(
        'spill' => array('say' => array(array('نمی‌ریزه، حواسم هست!', 'ریخت! یکی دیگه می‌خری؟'), array('من حرفه‌ای‌ام، نگاه کن!', 'خب… اینو ندیدی!')), 'back' => 'کف اینجا رو هم تمیز کردم. تقریباً.'),
        'pizza' => array('say' => array('میشه این دفعه برام پیتزا هم بخری؟', 'گفتی قهوه، من شنیدم پیتزا!', 'قهوه بدون پیتزا که قهوه نیست!'), 'back' => 'پیتزا شوخی بود… یعنی تقریباً.'),
        'burger' => array('say' => array(array('می‌دونی الان چی می‌چسبه؟', 'برگر!'), array('اول قهوه، بعدش…', 'برگر!'), array('یه چیزی کمه…', 'آهان، برگر!')), 'back' => 'برگر؟ کدوم برگر؟ من که چیزی نخوردم!'),
        'trip'  => array('say' => array('از کار توی این سایت خسته شدم، رفتم سفر!', 'به کوروش بگو من رفتم مرخصی!', 'قهوه‌م رو بیرون‌بر بگیر، پروازم دیر شد!'), 'back' => 'سفر کنسل شد، دلم برای بازی‌ها تنگ شد.'),
        'work'  => array('say' => array('از صبح توی این سایت می‌دوم. یه قهوه لطفاً!', 'کوروش حقوقم رو با قهوه میده…', 'سایت خوابش برد… نه، من خوابم برد!'), 'back' => 'کوروش نفهمید چرت زدم. تو هم نگو.'),
        'knock' => array('say' => array('هی! آره، با خودتم. قهوه یادت نره!', 'شیشه‌ت شکست؟ با یه قهوه حل میشه!', 'تو هم منو می‌بینی؟ پس قهوه با تو!'), 'back' => 'شیشه‌ت رو هم با چسب درست کردم.'),
        'nino'  => array('say' => array('هیس! این یکی برای نینوئه.', 'به نظرت نینو پاپیون دوست داره؟', 'به نینو نگو، می‌خوام غافلگیرش کنم!'), 'back' => 'به نینو که چیزی نگفتی؟'),
    ),
);
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#3a2016">
<title>یک قهوه مهمان کن | Karcade</title>
<link rel="preconnect" href="<?= esc_url($host); ?>">
<link rel="preload" as="font" type="font/woff2" crossorigin href="<?= esc_url($font); ?>Yekan_Bakh_FaNum_07_Heavy.woff2">
<noscript><meta http-equiv="refresh" content="1;url=<?= esc_url($plain); ?>"></noscript>
<style>
@font-face { font-family: yb; font-weight: 900; font-display: swap; src: url('<?= esc_url($font); ?>Yekan_Bakh_FaNum_07_Heavy.woff2') format('woff2'); }
@font-face { font-family: yb; font-weight: 500; font-display: swap; src: url('<?= esc_url($font); ?>Yekan_Bakh_FaNum_05_Medium.woff2') format('woff2'); }
@view-transition { navigation: auto; }
::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: .12s; }
* { box-sizing: border-box; margin: 0; }
html, body { height: 100%; }
html { background: #3a2016; }
[data-now="nino"], [data-now="nino"] body { background: #45193a; }
[data-now="burger"], [data-now="burger"] body { background: #17402c; }
[data-now="trip"], [data-now="trip"] body { background: #14506b; }
[data-now="work"], [data-now="work"] body { background: #25324c; }
[data-now="knock"], [data-now="knock"] body { background: #0a1120; }
body { display: grid; align-content: center; min-height: 100svh; overflow: hidden; font: 500 1rem/1.9 yb, Tahoma, sans-serif; text-align: center; color: #f7ecdf; background: #3a2016; }
[hidden] { display: none !important; }
h1 { font-size: clamp(1.5rem, 6.5vw, 2.25rem); font-weight: 900; line-height: 1.6; color: #fff; }
p { color: #e6d0bb; }
.txt { padding: 1.5rem 1.25rem 0; }
svg { display: block; }
.run { width: min(88vw, 23rem); height: auto; max-height: 50svh; margin: 0 auto; overflow: visible; } /* the floor runs out of the picture to both edges */
/* `spill`: he runs → html.tip the cup goes over → html.sea-on flood, he floats. The floating goes on until the next page is
   there, and any moment of it is a whole picture: Safari stops drawing when a page is left. Only transform and opacity move. */
.f-a { animation: blink .2s steps(1) infinite; }
.f-b { animation: blink .2s steps(1) -.1s infinite; }
.in { animation: in .26s cubic-bezier(.2, .9, .3, 1.25) both; }
.bob { animation: bob .2s steps(1) infinite; }
.cup { transform-origin: 38px 26px; animation: tilt .4s ease-in-out infinite alternate; }
.heart { transform-origin: 34.5px 20px; animation: beat .4s ease-in-out infinite alternate; }
.floor { animation: floor .3s linear infinite; }
.drop { animation: drop .4s linear infinite; }
.drop + .drop { animation-delay: -.2s; }
.puff { animation: puff .5s steps(5) infinite; }
.puff + .puff { animation-delay: -.25s; }
.sea, .boat, .jet { opacity: 0; }
.tip .cup { animation: over .16s ease-in forwards; }
.tip .jet { animation: jet .34s ease-out forwards; }
.sea-on .runner { opacity: 0; transition: opacity .01s .13s; }
.sea-on .sea { opacity: 1; animation: rise .3s cubic-bezier(.2, .8, .3, 1.1) both; }
.sea-on .boat { opacity: 1; animation: pop .34s .1s cubic-bezier(.2, .9, .3, 1.5) both; }
.sea-on .rock { transform-origin: 36px 26px; animation: rock .9s ease-in-out infinite alternate; }
.wave { animation: wave .8s linear infinite; }
.wave.is-2 { animation: wave 1.3s linear infinite reverse; }
.bub { animation: bub 1s steps(6) infinite; }
.bub + .bub { animation-delay: -.4s; }
.bub + .bub + .bub { animation-delay: -.7s; }
/* what he says: a bubble whose tip points up to him */
.say { position: relative; display: inline-block; max-width: 34rem; padding: .55rem 1.1rem .7rem; text-wrap: balance; color: #2c170d; background: #f7ecdf; animation: word .24s cubic-bezier(.2, .9, .3, 1.5) both; }
.say::before { content: ''; position: absolute; top: -.75rem; right: calc(50% - .4rem); width: .8rem; height: .75rem; background: linear-gradient(#f7ecdf, #f7ecdf) center top / .27rem 50% no-repeat, linear-gradient(#f7ecdf, #f7ecdf) center bottom / .8rem 50% no-repeat; }
p.say { font-size: 1.1rem; font-weight: 900; margin-top: .4rem; }
.txt p:not(.say) { margin-top: .5rem; }
.sea-on #say, .two #say { animation-name: word2; }
/* pizza */
.beg { transform-origin: 18px 30px; animation: beg .5s ease-in-out infinite alternate; }
.eye { transform-origin: 2.75px 4.4px; animation: eye .4s .05s cubic-bezier(.2, .9, .3, 1.7) both, wet .16s .5s steps(2) infinite; }
.lip { transform-origin: 5px 7.2px; animation: lip .3s ease-in-out infinite alternate; }
.wish { transform-origin: 26px 12px; animation: grow .32s .14s cubic-bezier(.2, .9, .3, 1.5) both, float 1s .5s ease-in-out infinite alternate; }
/* burger: it is stacked layer by layer, the bun lands with the word «برگر!» */
.lay { animation: lay .17s ease-in both; }
.lay:nth-child(2) { animation-delay: .17s; }
.lay:nth-child(3) { animation-delay: .34s; }
.lay:nth-child(4) { animation-delay: .5s; }
.lay:nth-child(5) { animation-delay: .66s; }
.lay:nth-child(6) { animation-delay: .84s; }
.brg { transform-origin: 30px 30px; animation: squash .5s 1s ease-in-out infinite alternate; }
.want { transform-origin: 20px 30px; animation: want .5s ease-in-out infinite alternate; }
.drool { animation: drool .9s ease-in infinite; }
/* nino */
.shy { transform-origin: 11px 30px; animation: shy .7s ease-in-out infinite alternate; }
.look { animation: look 1s steps(1) infinite; }
.blush { animation: blush .5s ease-in-out infinite alternate; }
.gift { transform-origin: 30px 30px; animation: gift .3s .08s cubic-bezier(.2, .9, .3, 1.5) both; }
.bow { transform-origin: 30px 17px; animation: shy .35s ease-in-out infinite alternate; }
.love { animation: love 1.1s linear infinite; }
.love + .love { animation-delay: -.4s; }
.love + .love + .love { animation-delay: -.75s; }
/* trip */
.march { animation: in .3s cubic-bezier(.2, .9, .3, 1.2) both; }
.bag { transform-origin: 28px 29px; animation: bag .2s ease-in-out infinite alternate; }
.sun { transform-origin: -1px -1px; animation: beat 1s ease-in-out infinite alternate; }
.cloud { animation: cloud 2.4s ease-in-out infinite alternate; }
.cloud.is-2 { animation-duration: 3.1s; }
.plane { animation: plane 2.6s linear infinite; }
/* work */
.nod { transform-origin: 18px 28px; animation: nod 1.1s ease-in infinite; }
.lid { transform-origin: 5px 2.9px; animation: lid 1.1s ease-in infinite; }
.sweat { animation: sweat .8s ease-in infinite; }
.type { animation: type .12s steps(1) infinite; }
.zzz { opacity: 0; animation: zzz 1.4s linear infinite; }
.zzz + .zzz { animation-delay: -.7s; }
.page { animation: page .2s ease-in both; }
.page + .page { animation-delay: .2s; }
.page + .page + .page { animation-delay: .4s; }
.page + .page + .page + .page { animation-delay: .6s; }
/* knock */
.near { transform-origin: 18px 30px; animation: near .42s cubic-bezier(.4, 0, .3, 1.2) both; }
.tap { transform-origin: 18px 30px; animation: tap .9s .42s ease-out infinite; }
.crack { transform-origin: 31px 5px; animation: crack .12s .5s ease-out both; }
.toc text { opacity: 0; animation: toc .9s .46s ease-out infinite; }
.toc text + text { animation-delay: .6s; }
.wink { transform-origin: 5px 4.6px; animation: wink 1.3s .6s steps(1) infinite; }
[data-now="knock"] body { animation: shake .16s .48s linear; }
.txt { position: relative; }
@keyframes blink { 0% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes in { from { transform: translateX(26px); } }
@keyframes bob { 0% { transform: none; } 50% { transform: translateY(-2px); } }
@keyframes tilt { from { transform: rotate(-5deg); } to { transform: rotate(6deg); } }
@keyframes over { to { transform: translate(-3px, 1px) rotate(-38deg); } }
@keyframes beat { from { transform: none; } to { transform: scale(1.18); } }
@keyframes floor { to { transform: translateX(16px); } }
@keyframes drop { 0% { transform: translate(0, 0); } 40% { transform: translate(5px, -4px); } 100% { transform: translate(16px, 15px); } }
@keyframes puff { 0% { transform: none; opacity: .8; } 100% { transform: translate(12px, -4px); opacity: 0; } }
@keyframes jet { 0% { opacity: 1; transform: translate(4px, -4px) scale(.4); } 100% { opacity: 1; transform: translateY(14px); } }
@keyframes rise { from { transform: translateY(70px); } }
@keyframes pop { from { transform: translateY(26px); } }
@keyframes rock { from { transform: translateY(-1px) rotate(-6deg); } to { transform: translateY(1px) rotate(6deg); } }
@keyframes wave { to { transform: translateX(12px); } }
@keyframes bub { from { transform: translateY(6px); opacity: .9; } to { transform: translateY(-5px); opacity: 0; } }
@keyframes beg { from { transform: rotate(-3deg); } to { transform: rotate(3deg) scaleY(1.04); } }
@keyframes eye { from { transform: scale(.45); } to { transform: scale(1.12); } }
@keyframes wet { 0% { transform: scale(1.12) translateX(-.08px); } 50% { transform: scale(1.12) translateX(.08px); } }
@keyframes lip { to { transform: scale(1.35, .7); } }
@keyframes grow { from { transform: scale(0); } }
@keyframes float { to { transform: translateY(-1.5px) rotate(3deg); } }
@keyframes lay { 0% { transform: translateY(-46px); opacity: 0; } 12% { opacity: 1; } }
@keyframes squash { from { transform: scale(1.06, .93); } to { transform: scale(.98, 1.05); } }
@keyframes want { from { transform: none; } to { transform: rotate(5deg) translateX(.6px); } }
@keyframes drool { from { transform: none; opacity: 1; } 70% { opacity: 1; } to { transform: translateY(3.4px); opacity: 0; } }
@keyframes shy { from { transform: rotate(-3deg); } to { transform: rotate(4deg); } }
@keyframes look { 0% { transform: translateX(.8px); } 35% { transform: translateX(-.8px); } 70% { transform: translate(0, .7px); } }
@keyframes blush { to { opacity: .45; } }
@keyframes gift { from { transform: translateX(24px) rotate(12deg); } }
@keyframes love { 0% { transform: translateY(8px) scale(.6); opacity: 0; } 25% { opacity: 1; } 100% { transform: translateY(-12px); opacity: 0; } }
@keyframes bag { from { transform: rotate(-4deg); } to { transform: rotate(5deg) translateY(-1px); } }
@keyframes cloud { to { transform: translateX(6px); } }
@keyframes plane { from { transform: translate(46px, -4px) rotate(4deg); } to { transform: translate(-60px, -13px) rotate(4deg); } }
@keyframes nod { 0%, 12% { transform: none; } 78% { transform: translateY(4px) rotate(5deg); } 84% { transform: translateY(-2px); } }
@keyframes lid { 0%, 12% { transform: scaleY(.45); } 78% { transform: scaleY(1.5); } 84% { transform: scaleY(0); } }
@keyframes sweat { from { transform: none; opacity: 1; } to { transform: translateY(9px); opacity: 0; } }
@keyframes type { 50% { transform: translateY(.4px); } }
@keyframes zzz { 0% { transform: translate(-3px, 5px) scale(.7); opacity: 0; } 25% { opacity: 1; } 100% { transform: translate(5px, -9px) scale(1.1); opacity: 0; } }
@keyframes page { from { transform: translateY(-34px) rotate(14deg); } }
@keyframes near { 0% { transform: scale(.35); } 25% { transform: scale(.5) translateY(-5px); } 50% { transform: scale(.7); } 75% { transform: scale(1.1) translateY(-4px); } 100% { transform: scale(1.4); } }
@keyframes tap { 0%, 44%, 100% { transform: none; } 6%, 22% { transform: rotate(3deg) scale(1.05); } 14%, 34% { transform: rotate(-1deg); } }
@keyframes crack { from { transform: scale(0); } }
@keyframes toc { 0% { transform: translateY(2px); opacity: 0; } 8%, 30% { transform: none; opacity: 1; } 45%, 100% { opacity: 0; } }
@keyframes wink { 0%, 100% { transform: none; } 88% { transform: scaleY(.15); } }
@keyframes shake { 25% { transform: translate(6px, -4px); } 50% { transform: translate(-5px, 3px); } 75% { transform: translate(3px, 2px); } }
@keyframes word { from { transform: translateY(.5rem) scale(.85); opacity: 0; } }
@keyframes word2 { from { transform: translateY(1.2rem) scale(.7); opacity: 0; } }
/* back again */
.sit { width: min(20rem, 78vw); height: auto; margin: 0 auto; }
.sit .is-look { opacity: 0; }
.gcof__steam path { animation: steam 2.4s steps(4) infinite; }
.gcof__steam path + path { animation-delay: -1.2s; }
@keyframes steam { 0% { transform: translateY(2px); opacity: 0; } 40% { opacity: .85; } 100% { transform: translateY(-2px); opacity: 0; } }
.sit .gcof__me { animation: hop .9s cubic-bezier(.3, 0, .4, 1) infinite; }
@keyframes hop { 0%, 55%, 100% { transform: none; } 25% { transform: translateY(-3px); } 40% { transform: translateY(.4px); } 70% { transform: translateY(-1px); } }
.shelf { height: .6rem; background: #7a4527; }
.go { display: flex; flex-wrap: wrap; justify-content: center; gap: .75rem; margin-top: 1.25rem; }
.go a, .late a { display: inline-flex; align-items: center; justify-content: center; min-height: 3rem; padding: 0 1.5rem; font-weight: 900; white-space: nowrap; text-decoration: none; color: #f7ecdf; border-radius: .125rem; }
.go a:first-child { color: #1a1204; background: #f5a524; }
.go a:last-child, .late a { text-decoration: underline; text-underline-offset: .35em; }
#hi { outline: 0; }
a:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
.late { min-height: 3rem; }
@media (max-height: 420px) { .txt { padding-top: .9rem; } .run { max-height: 42svh; } h1 { font-size: 1.25rem; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } .f-b, .drop, .puff, .plane { opacity: 0; } }
</style>
</head>
<body>
<main id="on">
	<?php require __DIR__ . '/coffee-scenes.php'; ?>
	<div class="txt" role="status">
		<h1 class="say" id="say">یک قهوه مهمان کن</h1>
		<p>می‌رویم به صفحه حمایت</p>
		<p class="late"><a id="late" href="<?= esc_url($plain); ?>" rel="nofollow" hidden>باز نشد؟ این‌جا بزن</a><noscript><a href="<?= esc_url($plain); ?>" rel="nofollow">رفتن به صفحه حمایت</a></noscript></p>
	</div>
</main>
<main id="back" hidden>
	<div class="sit"><?= kmpr_am_cup_svg(); // phpcs:ignore -- static SVG ?></div>
	<div class="shelf"></div>
	<div class="txt">
		<h1 tabindex="-1" id="hi">خوش برگشتی!</h1>
		<p class="say" id="joke">منتظرت بودم.</p>
		<p class="go"><a id="home" href="<?= esc_url($games); ?>">برگشت به بازی‌ها</a><a id="again" href="<?= esc_url($plain); ?>" rel="nofollow">دوباره باز کردن صفحه حمایت</a></p>
	</div>
</main>
<script>
(function (c) {
	var $ = function (id) { return document.getElementById(id); };
	var part = location.hash.slice(1).split('.');
	var src = /^[a-z]{1,8}$/.test(part[0]) ? part[0] : 'other';
	var to = c.to.replace('KMPRAMOUNT', /^\d{1,9}$/.test(part[2] || '') ? part[2] : '');
	var gone = false, started = false, token = '';
	var state = history.state || {}, root = document.documentElement;
	var any = function (a) { return a[Math.floor(Math.random() * a.length)]; };
	var plan = state.p || part[3], say;
	if (!c.plans[plan]) plan = deal();
	say = [].concat(any(c.plans[plan].say));

	/** Every plan once before one comes again; the present for «نینو» only in every second round. */
	function deal() {
		var all = Object.keys(c.plans), d = {}, p;
		try { d = JSON.parse(localStorage.getItem('kmpr_cof_deck') || '{}') || {}; } catch (e) { /* a new deck every time */ }
		var left = (Array.isArray(d.left) ? d.left : []).filter(function (x) { return c.plans[x]; });
		if (!left.length) {
			d.n = (d.n || 0) + 1;
			left = all.filter(function (x) { return x !== d.last && (x !== 'nino' || d.n % 2 === 0); });
		}
		p = any(left);
		try { localStorage.setItem('kmpr_cof_deck', JSON.stringify({ n: d.n, last: p, left: left.filter(function (x) { return x !== p; }) })); } catch (e) { /* see above */ }
		return p;
	}
	$('again').href = $('late').href = to;

	function send(d) {
		var body = JSON.stringify(d);
		try {
			if (navigator.sendBeacon && navigator.sendBeacon(c.rest, new Blob([body], { type: 'application/json' }))) return;
		} catch (e) { /* the other way */ }
		fetch(c.rest, { method: 'POST', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: body }).catch(function () {});
	}
	function leave() {
		if (gone) return;
		gone = true;
		try { localStorage.setItem('kmpr_cof', JSON.stringify({ t: token, at: Date.now() })); } catch (e) { /* private mode: only the click is known */ }
		// `b`: this tab was somewhere on the site before, so «back» can lead to exactly that place
		state = { cof: 1, b: history.length > 1, p: plan };
		history.replaceState(state, '');
		location.href = to;
		setTimeout(function () { $('late').hidden = false; }, 4000);
	}
	function welcome() {
		var p = null;
		try { p = JSON.parse(localStorage.getItem('kmpr_cof') || 'null'); if (p) localStorage.removeItem('kmpr_cof'); } catch (e) { /* nothing kept */ }
		if (p && p.t) send({ ev: 'back', t: p.t });
		if (!$('back').hidden) return;
		$('on').hidden = true;
		root.removeAttribute('data-now');
		$('joke').textContent = c.plans[plan].back;
		$('back').hidden = false;
		if (src === 'tools') { $('home').href = c.tools; $('home').textContent = 'برگشت به ابزارها'; }
		if (state.b) $('home').onclick = function (e) { e.preventDefault(); history.back(); };
		$('hi').focus({ preventScroll: true });
	}
	function start() {
		if (started) return;
		started = true;
		var b = crypto.getRandomValues(new Uint8Array(16)), pid = '';
		for (var i = 0; i < 16; i++) token += (b[i] + 256).toString(16).slice(1);
		try { pid = (JSON.parse(localStorage.getItem('kmpr_arcade_v1') || 'null') || {}).id || ''; } catch (e) { /* no player here */ }
		send({ ev: 'go', t: token, src: src, game: +part[1] || 0, player_id: pid });
		var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		// counted from the first picture, so he is really seen; without pictures (tab in the background) it goes on all the same
		requestAnimationFrame(function () { requestAnimationFrame(function () {
			addEventListener('pointerdown', function (e) { if (performance.now() - seen > 500 && !e.target.closest('a')) leave(); }); // in a hurry
			var seen = performance.now();
			if (calm) return void setTimeout(leave, 1200);
			if (plan === 'spill') {
				setTimeout(function () { root.classList.add('tip'); }, 900);
				setTimeout(function () { root.classList.add('sea-on'); $('say').textContent = say[1]; }, 1040);
			} else if (say[1]) {
				setTimeout(function () { $('say').textContent = say[1]; root.classList.add('two'); }, 1000);
			}
			setTimeout(leave, 2600);
		}); });
		setTimeout(leave, 3400);
	}

	document.querySelector('[data-plan="' + plan + '"]').removeAttribute('hidden');
	root.dataset.now = plan;
	$('say').textContent = say[0];
	addEventListener('pageshow', function (e) { if (e.persisted && gone) welcome(); });
	document.addEventListener('visibilitychange', function () { if (gone && document.visibilityState === 'visible') welcome(); });
	if (state.cof) welcome();
	else if (document.prerendering) document.addEventListener('prerenderingchange', start, { once: true });
	else start();
})(<?= wp_json_encode($cfg, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE); // phpcs:ignore ?>);
</script>
</body>
</html>
