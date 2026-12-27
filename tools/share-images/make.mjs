/**
 * Share pictures (Open Graph, 1200×630 JPG): what Telegram, WhatsApp and the like show for a link to kmpr.ir.
 *
 *   node tools/share-images/make.mjs                 all of them
 *   node tools/share-images/make.mjs hokm ranks …    only these (engine or section names)
 *
 * Needs the local site (names of the games, covers) and puppeteer-core (tools/korosh-qc/node_modules).
 * Games  → themes/kmpr/public/images/og/games/<engine>.jpg   (screenshot from arcade/shots, colours from tools/posters/cfg)
 * Sections → themes/kmpr/public/images/og/<section>.jpg      (list: SECTIONS below)
 * inc/share-images.php picks the picture of a page; a game without a file here shares its poster until this was run.
 * WhatsApp cuts the middle square out of the picture: title and subject stay between x = 285 and x = 915.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), WPC = path.join(HERE, '../..'), THEME = path.join(WPC, 'themes/kmpr');
const puppeteer = createRequire(path.join(WPC, 'tools/korosh-qc/x.js'))('puppeteer-core');
const IMG = path.join(THEME, 'public/images'), OUT = path.join(IMG, 'og');
const url = (f) => 'file://' + encodeURI(f);
const read = (f) => fs.readFileSync(f, 'utf8');

/* ---------- from the local site ---------- */
const wp = JSON.parse(
	execFileSync('sh', [path.join(WPC, 'tools/accounts-qc/wp.sh'), `
$o = array('games' => array(), 'up' => wp_get_upload_dir()['basedir'], 'icons' => array());
foreach (get_posts(array('post_type' => 'game', 'post_status' => 'publish', 'posts_per_page' => -1, 'orderby' => 'menu_order')) as $p) $o['games'][] = array('slug' => $p->post_name, 'title' => $p->post_title, 'engine' => kmpr_game_meta($p->ID, 'game_engine', 'jota'));
$pic = function ($type, $n, $names = array()) { $r = array(); foreach (get_posts(array('post_type' => $type, 'posts_per_page' => 60, 'post_status' => 'publish')) as $p) { if ($names && !in_array($p->post_name, $names, true)) continue; $m = wp_get_attachment_metadata(get_post_thumbnail_id($p)); if (!empty($m['width']) && $m['width'] >= 1100 && $m['width'] / $m['height'] > 1.4 && $m['width'] / $m['height'] < 1.9) $r[] = $m['file']; } return array_slice($r, 0, $n); };
$o['blog'] = $pic('post', 3); $o['services'] = $pic('services', 9, array('website', 'online-store', 'seo')); $o['portfolio'] = $pic('portfolio', 9, array('landing-maker', 'macanagency', 'pentahome', 'rokarno'));
foreach (array('calendar', 'qr', 'percent', 'loan', 'ruler', 'text', 'image', 'person') as $k) $o['icons'][$k] = kmpr_webtools_icon($k, 58);
echo json_encode($o, JSON_UNESCAPED_UNICODE);`]).toString().replace(/^[^{]*/, '')
);
const up = (f) => url(path.join(wp.up, f));
const shot = (s) => url([`${s}-wide`, s].map((n) => path.join(IMG, 'arcade/shots', n + '.webp')).find((f) => fs.existsSync(f)) || path.join(IMG, 'arcade/posters', s + '.webp'));
const poster = (s) => url(path.join(IMG, 'arcade/posters', s + '.webp'));

/* ---------- parts ---------- */
const symbols = read(path.join(THEME, 'template-parts/games/gapo-symbols.php')).replace(/<\?php[\s\S]*?\?>/g, '');
const sprite = `<svg width="0" height="0" style="position:absolute">${symbols}</svg>`;
const bibo = (f, size, css = '') => `<svg class="bibo" viewBox="0 0 10 10" width="${size}" height="${size}" style="${css}"><use href="#kc-gapo-${f}"/></svg>`;
const mark = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M14 15v21M6 41h16" stroke="#e8edf5" stroke-width="6"/><path d="M38 12 25 25l13 13" stroke="#f5a524" stroke-width="8"/><circle cx="14" cy="11" r="8" fill="#f0483e"/><circle cx="11.3" cy="8.3" r="2" fill="#fff" opacity=".8"/></svg>`;
const karcade = `<div class="kc" dir="ltr">${mark(38)}<b>arcade</b></div>`;
const kmpr = `<div class="km" dir="ltr"><img src="${url(path.join(IMG, 'kmpr-favicon.svg'))}" width="44" height="44"><b>KMPR<i>.</i></b></div>`;
const line = (d, n = 58, w = 1.8) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const RAYS = 'repeating-conic-gradient(from 0deg at 50% 46%, rgb(255 255 255 / .075) 0 7.5deg, transparent 7.5deg 15deg)';

const arcade = (title, art, a, b) => `<div class="g" style="background:${RAYS},linear-gradient(135deg,${a},${b})">${art}<div class="band"><h1 data-fit="104">${title}</h1>${karcade}</div></div>`;
const site = (title, art) => `<div class="s"><div class="art">${art}</div><h1 data-fit="88">${title}</h1>${kmpr}</div>`;
const fan = (list, w, cls = '') => `<div class="fan ${cls}">${list.map((x, i) => `<img src="${x}" class="f${i}" style="width:${w}px">`).join('')}</div>`;

/* ---------- games ---------- */
const icons = JSON.parse(read(path.join(WPC, 'tools/posters/icons.json')));
function game(g) {
	const f = path.join(WPC, 'tools/posters/cfg', g.slug + '.json'), c = fs.existsSync(f) ? JSON.parse(read(f)) : {};
	const a = c.layout === 'bleed' ? c.a || c.b || '#233a6b' : c.a || '#233a6b', b = c.b || '#0f1d3a', ic = icons[g.engine] || icons[g.slug] || '';
	const art = `<i class="gh l">${ic}</i><i class="gh r">${ic}</i><div class="frame"><img src="${shot(g.slug)}"></div>`;
	return arcade(g.title.replace(/\s*\(.*\)$/, ''), art, a, b);
}

/* ---------- sections ---------- */
const { avatarSvg, AVATARS, AVATAR_HUES } = await import(url(path.join(THEME, 'javascript/games/lib/avatar.js')));
const face = (i, h, n) => avatarSvg('', { style: AVATARS[i].id, hue: AVATAR_HUES[h % AVATAR_HUES.length].h }, n);
const step = (n, h, c, i, hue) => `<div class="step"><span class="av">${face(i, hue, 132)}</span><b style="height:${h}px;background:${c}">${n}</b></div>`;
const tile = (svg) => `<span class="tile">${svg}</span>`;
const SECTIONS = {
	games: () => arcade('بازی آنلاین، بدون نصب', `<div class="wall">${['mench', 'pasur', 'type-code', 'hokm', 'korosh-run', 'panj-dast', 'takhte', 'tehran-taxi'].map((s) => `<img src="${poster(s)}">`).join('')}</div>`, '#1b2c55', '#0b1220'),
	ranks: () => arcade('رتبه‌ها و رکوردها', `<div class="podium">${step('۲', 118, '#9fb0cc', 9, 5)}${step('۱', 184, '#f5a524', 3, 1)}${step('۳', 82, '#d9824a', 16, 8)}</div>`, '#3b4a9c', '#141c3f'),
	me: () => arcade('پروفایل بازیکن', `<div class="faces">${face(20, 2, 210)}${face(5, 1, 290)}${face(12, 6, 210)}</div>`, '#0f766e', '#10243f'),
	bibo: () => arcade('دنیای بیبو', `<div class="floor"></div>${bibo('c', 350, 'left:425px;top:66px')}`, '#6d5bd0', '#1d1a4a'),
	support: () => arcade('حمایت از گیم‌سنتر', `<div class="floor"></div>${bibo('c', 280, 'left:330px;top:136px')}<svg class="cup" viewBox="0 0 14 14" width="238" height="238" shape-rendering="crispEdges"><path fill="#fff" d="M1 5h9v8H1zM10 6h3v1h-3zM12 7h1v3h-1zM10 10h3v1h-3z"/><path fill="#c9d3e6" d="M1 12h9v1H1zM8 5h2v7H8z"/><path fill="#7a4a2b" d="M2 5h7v1H2z"/><path fill="#ff4d5a" d="M3 7h1v1H3zM5 7h1v1H5zM2.500 8h4v1h-4zM3.500 9h2v1h-2zM4 10h1v1H4z"/><path fill="#fff" opacity=".6" d="M3 2h1v2H3zM6 1h1v3H6z"/></svg>`, '#d97a2b', '#7a2c22'),
	blog: () => site('آموزش طراحی سایت و سئو', fan(wp.blog.map(up), 470, 'up')),
	services: () => site('خدمات طراحی سایت', fan(wp.services.map(up), 470, 'up')),
	portfolio: () => site('نمونه‌کارها', fan(wp.portfolio.slice(0, 3).map(up), 450)),
	tools: () => site('ابزارهای آنلاین رایگان', `<div class="tiles">${Object.values(wp.icons).map(tile).join('')}</div>`),
	'tailwind-components': () => site('کامپوننت‌های آماده Tailwind', `<div class="ui"><div class="card"><i class="ph"></i><p></p><p class="sh"></p><div><u>خرید</u><u class="o">جزئیات</u></div></div><div class="col"><div class="fld"><p class="sh"></p></div><div class="fld on"><p></p></div><div class="sw"><i class="on"></i><p class="sh"></p></div><div class="bars">${[46, 78, 60, 108, 88].map((h) => `<i style="height:${h}px"></i>`).join('')}</div></div></div>`),
	'ai-prompts': () => site('پرامپت‌های آماده هوش مصنوعی', `<div class="chat"><p class="q">برای سایتم یک متن معرفی بنویس</p><p class="a">${line('<path d="M12 3l1.900 5.100L19 10l-5.100 1.900L12 17l-1.900-5.100L5 10l5.100-1.900zM19 16l.8 2.200 2.200.8-2.200.8L19 22l-.8-2.200-2.200-.8 2.200-.8z"/>', 54)}<span><i></i><i></i><i class="h"></i></span></p></div>`),
	shop: () => site('سایت و پلاگین آماده', fan([up2('ready-store-products'), up2('ready-store-cover'), up2('ready-store-magazine')], 460, 'mid')),
	about: () => site('درباره کوروش محمدپور', `<img class="me" src="${url(path.join(IMG, 'hero/korosh-cutout.webp'))}">`),
	resume: () => site('رزومه کوروش محمدپور', `<div class="cv"><span class="cvp"><img src="${url(path.join(IMG, 'hero/korosh-cutout.webp'))}"></span><div><p></p><p class="sh"></p><p class="am"></p><p></p><p></p><p class="sh"></p></div></div>`),
	contact: () => site('ارتباط با من', `<div class="tiles big">${[
		'<path d="M22 16.900v3a2 2 0 0 1-2.200 2A19.800 19.800 0 0 1 2.100 4.200 2 2 0 0 1 4.100 2h3a2 2 0 0 1 2 1.700c.1 1 .4 1.900.7 2.800a2 2 0 0 1-.5 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.4c.9.3 1.800.6 2.800.7a2 2 0 0 1 1.700 2z"/>',
		'<path d="M21.500 3.500 2.500 10.800l6 2.200 2.300 6.500 3.200-4 5 3.700zM8.500 13l9-6.500-6.700 9"/>',
		'<rect x="2.500" y="4.500" width="19" height="15" rx="1.500"/><path d="m3 6 9 7 9-7"/>',
	].map((d) => tile(line(d, 88, 1.6))).join('')}</div>`),
	account: () => site('حساب کاربری', `<div class="login"><span>${line('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', 84)}</span><p></p><p></p><u>ورود</u></div>`),
};
function up2(n) {
	return url(path.join(IMG, 'shop', n + '.webp'));
}

const font = (f, w) => `@font-face{font-family:Y;font-weight:${w};src:url(${url(path.join(THEME, 'public/fonts/yekanBakh', f + '.woff2'))})}`;
const css = `${font('Yekan_Bakh_FaNum_06_Bold', 700)}${font('Yekan_Bakh_FaNum_07_Heavy', 900)}
*{box-sizing:border-box;margin:0}html,body{width:1200px;height:630px;overflow:hidden}body{font:900 40px/1.25 Y;color:#fff;direction:rtl;background:#0b1220}
.g,.s{position:relative;width:1200px;height:630px;overflow:hidden}
.band{position:absolute;inset:auto 0 0;height:192px;background:#0b1220;border-top:6px solid #f5a524;display:flex;flex-direction:column;align-items:center;padding-top:10px}
h1{font:900 100px/1.24 Y,"Avenir Next",Arial,sans-serif;white-space:nowrap;width:max-content}
.band h1{height:112px;display:flex;align-items:center}
.kc,.km{display:flex;align-items:center;gap:7px}.kc b{font:700 33px/1 "Avenir Next",Arial,sans-serif;letter-spacing:.5px;color:#e8edf5}
.km{position:absolute;left:0;right:0;bottom:30px;justify-content:center;gap:12px}.km b{font:800 30px/1 "Avenir Next",Arial,sans-serif;letter-spacing:2px;color:#e8edf5}.km i{color:#f5a524;font-style:normal}
.frame{position:absolute;left:264px;top:26px;width:672px;height:440px;border:9px solid #0b1220;border-bottom:0;border-radius:6px 6px 0 0;overflow:hidden;background:#0b1220;box-shadow:12px 0 0 rgb(0 0 0 / .22)}
.frame img{width:100%;height:auto;display:block}
.gh{position:absolute;top:96px;width:250px;height:250px;color:#fff;opacity:.3}.gh svg{width:100%;height:100%}.gh.l{left:-46px;transform:rotate(-12deg)}.gh.r{right:-46px;transform:rotate(12deg)}
.wall{position:absolute;left:-52px;top:-22px;width:1304px;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;transform:rotate(-2deg)}.wall img{width:100%;display:block;border-radius:5px}
.podium{position:absolute;left:300px;width:600px;bottom:192px;display:flex;align-items:flex-end;gap:14px}.step{flex:1;display:flex;flex-direction:column;align-items:center}.step b{width:100%;display:flex;align-items:center;justify-content:center;font-size:84px;color:#0b1220;border-radius:5px 5px 0 0}.av{margin-bottom:12px}.av svg,.faces svg{display:block;border-radius:6px}
.faces{position:absolute;inset:0 0 192px;display:flex;align-items:center;justify-content:center;gap:22px}
.bibo{position:absolute;overflow:visible}.floor{position:absolute;inset:auto 0 192px;height:22px;background:rgb(0 0 0 / .28)}.cup{position:absolute;left:640px;top:178px}
.s{background:linear-gradient(rgb(255 255 255 / .028) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(90deg,rgb(255 255 255 / .028) 1px,transparent 1px) 0 0/48px 48px,radial-gradient(620px 420px at 86% 6%,rgb(217 119 6 / .34),transparent),radial-gradient(640px 460px at 8% 96%,rgb(56 78 190 / .34),transparent),#050914}
.s .art{position:absolute;inset:0 0 246px}.s h1{position:absolute;left:0;right:0;top:404px;margin:auto;height:120px;display:flex;align-items:center}
.fan{position:absolute;inset:0}.fan img{position:absolute;aspect-ratio:16/9;object-fit:cover;object-position:50% 0;border-radius:6px;border:4px solid #41547f;top:56px;left:50%}
.fan.mid img{aspect-ratio:16/10}.f0{transform:translateX(-112%) rotate(-5deg);filter:brightness(.8)}.f2{transform:translateX(12%) rotate(5deg);filter:brightness(.8)}.fan.up .f1{filter:brightness(1.45)}.fan.up .f0,.fan.up .f2{filter:brightness(1.1)}.f1{z-index:2;transform:translateX(-50%) scale(1.14)}
.tiles{position:absolute;left:300px;right:300px;top:62px;display:grid;grid-template-columns:repeat(4,1fr);gap:16px}.tile{height:146px;display:flex;align-items:center;justify-content:center;background:#f5a524;color:#0b1220;border-radius:6px}.tile:nth-child(3n+2){background:#17233f;color:#f5a524}
.tiles.big{grid-template-columns:repeat(3,1fr);top:128px}.tiles.big .tile{height:190px}
.ui{position:absolute;left:290px;right:290px;top:46px;height:326px;display:flex;gap:18px}.ui p,.cv p,.login p,.chat i{display:block;height:15px;border-radius:3px;background:#5b6a8c}.sh{width:62%}
.card,.col>div,.cv,.login{background:#121c33;border:2px solid #2a3859;border-radius:6px}.card{width:290px;padding:16px;display:flex;flex-direction:column;gap:14px}.ph{flex:1;border-radius:4px;background:linear-gradient(135deg,#f5a524,#d9542c)}.card div{display:flex;gap:10px}.ui u,.login u{flex:1;text-align:center;text-decoration:none;font:700 24px/50px Y;background:#f5a524;color:#0b1220;border-radius:4px}.ui u.o{background:none;color:#e8edf5;box-shadow:inset 0 0 0 2px #41517a}
.col{flex:1;display:flex;flex-direction:column;gap:14px}.fld{height:62px;padding:22px 18px}.fld.on{border-color:#f5a524!important}.sw{height:58px;display:flex;align-items:center;gap:16px;padding:0 16px}.sw i{width:58px;height:30px;border-radius:15px;background:radial-gradient(circle at 15px 15px,#fff 10px,transparent 11px),#f5a524}.sw p{flex:1}.bars{flex:1;display:flex;align-items:flex-end;gap:12px;padding:0 18px}.bars i{flex:1;background:#38bdf8;border-radius:3px 3px 0 0}.bars i:nth-child(4){background:#f5a524}
.chat{position:absolute;left:290px;right:290px;top:70px;display:flex;flex-direction:column;gap:20px}.chat p{border-radius:6px;padding:28px 28px}.q{align-self:flex-start;background:#f5a524;color:#0b1220;font:900 38px/1.5 Y}.a{align-self:flex-end;width:540px;padding:34px 30px!important;display:flex;gap:20px;align-items:center;background:#121c33;border:2px solid #2a3859;color:#f5a524}.a span{flex:1;display:grid;gap:15px}.a .h{width:55%}
.me{position:absolute;left:50%;top:34px;width:380px;transform:translateX(-50%);-webkit-mask:linear-gradient(#000 300px,transparent 350px)}
.cv{position:absolute;left:310px;right:310px;top:50px;height:330px;display:flex;gap:28px;padding:26px}.cvp{width:196px;overflow:hidden;border-radius:4px;background:linear-gradient(160deg,#f5a524,#b4531f)}.cvp img{width:236px;margin:14px -20px 0}.cv div{flex:1;display:grid;align-content:center;gap:24px}.cv p{height:18px}.cv .am{background:#f5a524;width:40%}
.login{position:absolute;left:400px;right:400px;top:38px;height:346px;display:flex;flex-direction:column;gap:16px;padding:22px 34px;align-items:stretch;color:#f5a524}.login span{display:flex;justify-content:center}.login p{height:52px;background:#0b1220;box-shadow:inset 0 0 0 2px #34436a}.login u{flex:0 0 58px;line-height:56px;font-size:28px}`;

/* ---------- render ---------- */
const want = process.argv.slice(2);
const jobs = [
	...wp.games.map((g) => [g.engine, `games/${g.engine}`, () => game(g)]),
	...Object.entries(SECTIONS).map(([k, f]) => [k, k, f]),
].filter(([k]) => !want.length || want.includes(k));
fs.mkdirSync(path.join(OUT, 'games'), { recursive: true });
const browser = await puppeteer.launch({ headless: 'new', executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const tmp = path.join(OUT, '.page.html');
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
let total = 0;
for (const [, name, html] of jobs) {
	fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><style>${css}</style>${sprite}${html()}`);
	await page.goto(url(tmp), { waitUntil: 'load' });
	const px = await page.evaluate(async () => {
		await document.fonts.load('900 40px Y', 'ک');
		await document.fonts.ready;
		const h = document.querySelector('h1');
		let n = Number(h.dataset.fit);
		for (h.style.fontSize = n + 'px'; h.scrollWidth > 598 && n > 40; ) h.style.fontSize = --n + 'px';
		return [n, [...document.images].filter((i) => !i.naturalWidth).length];
	});
	const file = path.join(OUT, name + '.jpg');
	let q = 84, kb = 999;
	for (; q >= 60 && kb > 90; q -= 6) {
		await page.screenshot({ path: file, type: 'jpeg', quality: q });
		kb = fs.statSync(file).size / 1024;
	}
	total += kb;
	if (px[0] < 48 || px[1] || kb > 90) console.log('NOTE', name, 'title', px[0] + 'px', 'missing pictures', px[1], Math.round(kb) + 'KB');
}
fs.unlinkSync(tmp);
console.log(jobs.length, 'pictures,', Math.round(total) + 'KB');
browser.process().kill('SIGKILL');
process.exit(0);
