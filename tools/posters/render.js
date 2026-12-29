#!/usr/bin/env node
// Card posters for the game center.
//   node render.js <slug>…        preview PNGs (800×500) in $POSTER_OUT (default: os tmp /kmpr-posters)
//   node render.js --final <slug>…|--all   also writes themes/kmpr/public/images/arcade/posters/<slug>.webp
// Per-game settings: cfg/<slug>.json (see README.md). Data: games.json + icons.json (dumped from WordPress).
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const ROOT = __dirname, THEME = path.join(ROOT, '../../themes/kmpr');
const SHOTS = path.join(THEME, 'public/images/arcade/shots'), DEST = path.join(THEME, 'public/images/arcade/posters');
const FONTS = path.join(THEME, 'public/fonts/yekanBakh');
const OUT = process.env.POSTER_OUT || path.join(os.tmpdir(), 'kmpr-posters');
const pp = require(require.resolve('puppeteer-core', { paths: [path.join(ROOT, '../game-qc'), path.join(ROOT, '../korosh-qc')] }));
const games = JSON.parse(fs.readFileSync(path.join(ROOT, 'games.json'), 'utf8'));
const icons = JSON.parse(fs.readFileSync(path.join(ROOT, 'icons.json'), 'utf8'));
const args = process.argv.slice(2), FINAL = args.includes('--final'), ALL = args.includes('--all');
const slugs = ALL ? games.map((g) => g.slug) : args.filter((a) => !a.startsWith('--'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const furl = (p) => 'file://' + encodeURI(p);

function config(g) {
	const d = {
		layout: 'tilt', // tilt | bleed
		a: g.accent_hex || '#f59e0b', b: '', // background gradient (135deg, a → b); b empty = darker a
		ink: '#16120f', // title colour
		shadow: '', // hard title shadow colour ('' = none)
		hl: '#ffffff', // small bar under the title
		pattern: 'dots', patA: 10, // dots | rays | grid | rings | stripes | none, strength in %
		title: g.title, size: 84, tag: '', tagSize: 25, tw: 47, // title text ("\n" = line break), px, tagline, text column width %
		align: 'right', // right | center (bottom centre)
		icon: true, // sticker with the game icon above the title
		ghost: false, // huge faint icon in the background
		shot: 'auto', // auto | card | wide
		picture: '', // a picture from figures/ in place of the screenshot, e.g. 'figures/style.webp'
		focus: [50, 50], zoom: 1, // which part of the screenshot shows (object-position %, scale)
		art: { x: -8, y: 24, w: 56, rot: -7, ar: 1.6 }, // tilt layout: frame left/top/width in % of the poster, rotation, aspect ratio
		figure: null, // cut-out in front of the frame: { src: 'figures/x.png', x, w (% of the poster), y (bottom, %), rot }
		shade: 100, // bleed layout: strength of the dark side behind the text, %
	};
	const f = path.join(ROOT, 'cfg', g.slug + '.json');
	const c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
	const o = { ...d, ...c, art: { ...d.art, ...(c.art || {}) } };
	if (!o.b) o.b = `color-mix(in oklab, ${o.a} 78%, #0b1220)`;
	return o;
}

function html(g, c) {
	const wide = path.join(SHOTS, g.slug + '-wide.webp'), card = path.join(SHOTS, g.slug + '.webp');
	const shot = c.picture ? path.join(ROOT, c.picture) : c.shot === 'card' ? card : c.shot === 'wide' ? wide : fs.existsSync(wide) ? wide : card;
	const icon = (icons[g.engine] || '').replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"');
	const [fx, fy] = c.focus;
	return `<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><style>
@font-face{font-family:YB;font-weight:900;src:url("${furl(path.join(FONTS, 'Yekan_Bakh_FaNum_07_Heavy.woff2'))}")}
@font-face{font-family:YB;font-weight:700;src:url("${furl(path.join(FONTS, 'Yekan_Bakh_FaNum_06_Bold.woff2'))}")}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:800px;height:500px;overflow:hidden;background:#000}
.p{position:relative;width:800px;height:500px;overflow:hidden;font-family:YB,sans-serif;direction:rtl;color:var(--ink);background:linear-gradient(135deg,var(--a),var(--b));--pc:color-mix(in srgb,var(--ink) ${c.patA}%,transparent)}
.glow{position:absolute;inset:0;background:radial-gradient(55% 65% at 24% 34%,rgb(255 255 255/.26),transparent 70%)}
.pat{position:absolute;inset:0}
.pat-dots{background-image:radial-gradient(circle,var(--pc) 0 3.2px,transparent 3.8px);background-size:22px 22px;-webkit-mask-image:linear-gradient(115deg,transparent 30%,#000 100%)}
.pat-rays{background:repeating-conic-gradient(from 0deg at 28% 62%,var(--pc) 0 6deg,transparent 6deg 12deg)}
.pat-grid{background-image:linear-gradient(var(--pc) 2px,transparent 2px),linear-gradient(90deg,var(--pc) 2px,transparent 2px);background-size:40px 40px}
.pat-rings{background:repeating-radial-gradient(circle at 28% 62%,transparent 0 28px,var(--pc) 28px 32px)}
.pat-stripes{background:repeating-linear-gradient(-45deg,var(--pc) 0 14px,transparent 14px 36px)}
.pat-none{display:none}
.ghost{position:absolute;right:-70px;top:-90px;width:430px;height:430px;transform:rotate(12deg);opacity:.13;filter:brightness(0)}
.art{position:absolute;left:${c.art.x}%;top:${c.art.y}%;width:${c.art.w}%;aspect-ratio:${c.art.ar};transform:rotate(${c.art.rot}deg);border-radius:22px;border:5px solid #16120f;box-shadow:13px 13px 0 rgb(22 18 15/.88);overflow:hidden;background:#0b1220}
.art img{display:block;width:100%;height:100%;object-fit:cover;object-position:${fx}% ${fy}%;transform:scale(${c.zoom});transform-origin:${fx}% ${fy}%}
.L-bleed .art{inset:0;width:100%;height:100%;aspect-ratio:auto;transform:none;border:0;border-radius:0;box-shadow:none}
.shade{display:none}
.fig{position:absolute;left:${c.figure?.x ?? 0}%;bottom:${c.figure?.y ?? 0}%;width:${c.figure?.w ?? 40}%;transform:rotate(${c.figure?.rot ?? 0}deg);filter:drop-shadow(9px 7px 0 rgb(22 18 15/.8))}
.L-bleed .shade{display:block;position:absolute;inset:0;opacity:${c.shade / 100};background:linear-gradient(to left,var(--b) 0%,color-mix(in srgb,var(--b) 86%,transparent) 26%,transparent 64%),linear-gradient(to top,color-mix(in srgb,var(--b) 75%,transparent),transparent 42%)}
.L-bleed .glow,.L-bleed .pat{display:none}
.txt{position:absolute;right:38px;bottom:34px;width:${c.tw}%;display:flex;flex-direction:column;align-items:flex-start;text-align:right}
.A-center .txt{right:50%;transform:translateX(50%);align-items:center;text-align:center}
.ico{width:82px;height:82px;padding:9px;border-radius:22px;background:#fff;border:4px solid #16120f;box-shadow:6px 6px 0 #16120f;transform:rotate(6deg);margin-bottom:16px}
.ico svg{display:block;width:100%;height:100%}
h1{font-weight:900;font-size:${c.size}px;line-height:1.1;white-space:pre-line;color:var(--ink);${c.shadow ? `text-shadow:4px 4px 0 ${c.shadow};` : ''}}
.bar{width:74px;height:9px;border-radius:5px;background:var(--hl);border:0;margin:12px 0 10px}
.tag{font-weight:700;font-size:${c.tagSize}px;line-height:1.35;opacity:.86}
</style><div class="p L-${c.layout} A-${c.align}" style="--a:${c.a};--b:${c.b};--ink:${c.ink};--hl:${c.hl}">
<div class="glow"></div><div class="pat pat-${c.pattern}"></div>${c.ghost ? `<div class="ghost">${icon}</div>` : ''}
<div class="art"><img src="${furl(shot)}"></div><div class="shade"></div>${c.figure ? `<img class="fig" src="${furl(path.join(ROOT, c.figure.src))}">` : ''}
<div class="txt">${c.icon ? `<div class="ico">${icon}</div>` : ''}<h1>${esc(c.title)}</h1><div class="bar"></div>${c.tag ? `<p class="tag">${esc(c.tag)}</p>` : ''}</div>
</div></html>`;
}

// At most two browsers at a time on this machine.
const LOCKS = path.join(os.tmpdir(), 'kmpr-poster-locks');
async function lock() {
	fs.mkdirSync(LOCKS, { recursive: true });
	for (;;) {
		for (const n of [0, 1]) {
			const d = path.join(LOCKS, 's' + n);
			try { fs.mkdirSync(d); return d; } catch (e) {
				try { if (Date.now() - fs.statSync(d).mtimeMs > 120000) fs.rmdirSync(d); } catch (_) {}
			}
		}
		await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
	}
}

(async () => {
	if (!slugs.length) { console.log('usage: node render.js [--final] <slug>… | --all'); process.exit(1); }
	fs.mkdirSync(OUT, { recursive: true }); if (FINAL) fs.mkdirSync(DEST, { recursive: true });
	const l = await lock();
	const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--allow-file-access-from-files'] });
	try {
		const p = await b.newPage(); await p.setViewport({ width: 800, height: 500, deviceScaleFactor: 2 });
		for (const slug of slugs) {
			const g = games.find((x) => x.slug === slug); if (!g) { console.log(slug, 'UNKNOWN SLUG'); continue; }
			let c; try { c = config(g); } catch (e) { console.log(slug, 'BAD JSON', e.message); continue; }
			const f = path.join(OUT, slug + '.html'); fs.writeFileSync(f, html(g, c));
			await p.goto(furl(f), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await new Promise((r) => setTimeout(r, 150));
			const w = await p.evaluate(() => {
				const out = [], q = (s) => document.querySelector(s), t = q('.txt'), h = q('h1'), r = t.getBoundingClientRect(), img = q('.art img');
				if (!img.naturalWidth) out.push('screenshot missing');
				if (h.scrollWidth > t.clientWidth + 2) out.push('title wider than the text column: lower "size" or raise "tw"');
				if (r.top < 100) out.push('text block reaches the top ' + Math.round(r.top) + 'px: the site badges sit there, keep it below 100px');
				if (r.left < 0 || r.right > 800) out.push('text block leaves the poster');
				if (!document.querySelector('.L-bleed')) {
					// No letter may touch the tilted frame or its hard shadow: smaller letters first, then the frame moves aside.
					const art = q('.art'), GAP = 20, cs = getComputedStyle(h), ctx = document.createElement('canvas').getContext('2d');
					const lines = () => {
						const size = parseFloat(cs.fontSize), node = h.firstChild, res = [];
						ctx.font = '900 ' + size + 'px YB';
						ctx.direction = 'rtl';
						let at = 0;
						for (const part of node.data.split('\n')) {
							const g = document.createRange();
							g.setStart(node, at);
							g.setEnd(node, at + part.length);
							at += part.length + 1;
							for (const b of g.getClientRects()) {
								const m = ctx.measureText(part), base = b.top + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
								if (b.width > 2) res.push([b.left, base - m.actualBoundingBoxAscent, b.right, base + m.actualBoundingBoxDescent]);
							}
						}
						return res;
					};
					/** px of the title that lie over the frame (0 = free, with a gap) */
					const over = () => {
						const m = new DOMMatrix(getComputedStyle(art).transform), W = art.offsetWidth, H = art.offsetHeight, cx = art.offsetLeft + W / 2, cy = art.offsetTop + H / 2, inv = m.inverse();
						let worst = 0;
						for (const [l, t, r, b] of lines()) for (let y = t; y <= b; y += 4) for (let x = l; x <= r; x += 4) {
							const p = inv.transformPoint(new DOMPoint(x - cx, y - cy));
							if (p.x > -W / 2 - GAP && p.x < W / 2 + 13 + GAP && p.y > -H / 2 - GAP && p.y < H / 2 + 13 + GAP) worst = Math.max(worst, W / 2 + 13 + GAP - p.x);
						}
						return worst;
					};
					const size0 = parseFloat(cs.fontSize), x0 = art.offsetLeft, was = over();
					let size = size0, x = x0;
					while (over() && size > Math.max(62, size0 * 0.8)) h.style.fontSize = (size -= 2) + 'px';
					while (over() && x > x0 - 110) art.style.left = (x -= 4) + 'px';
					if (was) out.push('title was ' + Math.round(was) + 'px over the frame: letters ' + size0 + '→' + size + ', frame moved ' + (x0 - x) + 'px' + (over() ? ', STILL OVER: change art/size/title' : ''));
				}
				return out;
			});
			const big = path.join(OUT, slug + '@2x.png'), png = path.join(OUT, slug + '.png');
			await p.screenshot({ path: big, clip: { x: 0, y: 0, width: 800, height: 500 } });
			execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', big, '-vf', 'scale=800:500:flags=lanczos', png]);
			if (FINAL) execFileSync('cwebp', ['-quiet', '-q', '82', png, '-o', path.join(DEST, slug + '.webp')]), execFileSync('sh', [path.join(__dirname, 'small.sh'), slug]);
			fs.unlinkSync(big); fs.unlinkSync(f);
			console.log(slug, 'ok', png, w.length ? 'NOTE: ' + w.join(' | ') : '');
		}
	} finally { await b.close(); try { fs.rmdirSync(l); } catch (_) {} }
})().catch((e) => { console.error(e); process.exit(1); });
