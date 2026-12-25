/** «مسابقه» of «پنجه آتشین»: type three sentences, your typewriter car races two others. Wrong letters are dropped and cost speed. */
import { createCanvas, createLoop } from '../../lib/canvas.js';
import { Particles } from '../../lib/fx.js';
import { fa, clamp, shuffle, esc } from '../../lib/util.js';
import { norm, same } from './classic.js';
import { createTyper } from './typer.js';
import { STYLES, scene, racer, box, seg, disc, text } from './art.js';

const NAMES = ['تو', 'بردیا', 'نیلا'];

export function createRace(root, api, cfg, sound) {
	const S = STYLES[cfg.style], pack = cfg.pack, lvl = cfg.level, calm = api.reducedMotion;
	const road = document.createElement('div'), card = document.createElement('div');
	road.className = 'tw-road';
	card.className = 'tw-card';
	card.innerHTML = '<p class="tw-line"></p><p class="tw-next"></p>';
	root.append(road, card);
	const lineEl = card.firstChild, nextEl = card.lastChild;
	card.dir = pack.lang === 'fa' ? 'rtl' : 'ltr';
	card.classList.toggle('is-code', cfg.packId === 'code');
	let s = null, over = 0;
	const cv = createCanvas(road, { vh: 300, onResize: () => s && !loop.running && draw() });
	const g = cv.ctx, view = cv.view, parts = new Particles(80);
	const typer = createTyper(root, api, { lang: () => pack.lang, onText });
	const wpm = () => (s.go > 0 ? Math.round((s.done + s.n) / 5 / (Math.max(3, s.go) / 60)) : 0);
	const place = () => 1 + s.cars.slice(1).filter((c) => c.x > s.cars[0].x).length;
	const hud = () => api.hud({ level: fa(place()), levelLabel: 'جایگاه', extra: fa(wpm()), extraLabel: 'کلمه در دقیقه' });
	const render = () => {
		const t = s.lines[s.i] || '';
		// neighbours share one span, so Persian letters stay joined
		lineEl.innerHTML = `<b>${esc(t.slice(0, s.n))}</b><u>${esc(t[s.n] === ' ' ? '\u00a0' : t[s.n] || '')}</u>${esc(t.slice(s.n + 1))}`;
		nextEl.textContent = s.lines[s.i + 1] || 'خط آخر!';
	};
	const score = () => { const a = s.total ? s.good / s.total : 1; return Math.round(wpm() * a * a * 10 * lvl.mult * [1.25, 1.1, 1][place() - 1]); };
	function onText(v) {
		if (over || s.wait > 0) return '';
		const t = s.lines[s.i];
		let i = 0;
		while (i < v.length && i < t.length && same(v[i], t[i])) i++;
		if (i > s.n) { s.total += i - s.n; s.good += i - s.n; sound.key((s.cars[0].x - 0.5) * 0.8); s.combo++; }
		if (i < v.length && i < t.length) { s.total++; s.combo = 0; sound.miss(); card.classList.remove('is-bad'); void card.offsetWidth; card.classList.add('is-bad'); }
		s.n = i;
		if (i >= t.length) {
			s.done += t.length;
			s.n = 0;
			s.i++;
			sound.word(5);
			if (s.i >= s.lines.length) { s.cars[0].x = 1; end(); return ''; }
			render();
			return '';
		}
		render();
		return v.slice(0, i);
	}
	const end = () => {
		if (over) return;
		over = 1;
		const pl = place(), w = wpm(), a = Math.round((s.total ? s.good / s.total : 0) * 100), pts = score();
		typer.stop();
		sound.stop();
		sound.end(pl === 1);
		api.setScore(pts);
		hud();
		if (pl === 1) api.unlock('race1');
		if (s.done >= s.len) { if (w >= 30) api.unlock('wpm30'); if (w >= 50) api.unlock('wpm50'); if (w >= 70) api.unlock('wpm70'); if (a >= 98) api.unlock('acc98'); }
		const say = s.done < s.len ? 'وقت تمام شد و هنوز به خط پایان نرسیدی.' : pl === 1 ? 'اول شدی!' : `${pl === 2 ? 'دوم' : 'سوم'} شدی.`;
		setTimeout(() => { if (over === 1) { loop.stop(); api.over({ score: pts, meta: { result: pl === 1 ? 'win' : 'loss', wpm: w, accuracy: a, summary: `${say} سرعت ${fa(w)} کلمه در دقیقه، دقت ${fa(a)}٪. ${pl === 1 ? 'یک سطح سخت‌تر را امتحان کن.' : 'چشمت یک کلمه جلوتر از دستت باشد.'}` } }); } }, 1500);
	};
	const update = (dt) => {
		s.t += dt;
		parts.update(dt);
		if (over) return;
		if (s.wait > 0) { const a = Math.ceil(s.wait); s.wait -= dt; if (Math.ceil(s.wait) !== a && s.wait > 0) sound.pop(); if (s.wait <= 0) sound.wave(); return; }
		s.go += dt;
		const me = s.cars[0], to = (s.done + s.n) / s.len;
		me.x += (to - me.x) * Math.min(1, dt * 5);
		if (!calm && to - me.x > 0.004) parts.burst(roadX(me.x) - 40, 238, { n: 1, color: '#fff', speed: 60, size: 6, life: 0.4 });
		for (const c of s.cars.slice(1)) { c.v += ((c.base * (1 + Math.sin(s.go * c.f + c.n) * 0.22)) - c.v) * dt; c.x = Math.min(1, c.x + ((c.v * 5) / 60 / s.len) * dt); }
		sound.heat(clamp(s.combo / 30, 0.2, 1), 1.08);
		if ((s.hudT -= dt) <= 0) { s.hudT = 0.4; hud(); api.setScore(s.done + s.n ? score() : 0); }
		if (s.go > 180) end();
	};
	const roadX = (x) => 62 + x * (view.vw - 130);
	const draw = () => {
		const W = view.vw;
		cv.reset();
		g.save();
		g.scale(0.5, 0.5);
		scene(g, W * 2, s.t, cfg.style, calm);
		g.restore();
		g.fillStyle = S.ground[0];
		g.fillRect(0, 128, W, 172);
		seg(g, [0, 128, W, 128], cfg.style === 'neon' ? S.line : '#16120f', 3);
		for (const y of [186, 242]) for (let x = 0; x < W; x += 46) seg(g, [x, y, x + 22, y], cfg.style === 'paper' ? '#9db4d8' : 'rgba(255,255,255,.4)', 3);
		const fx = roadX(1) + 44;
		for (let i = 0; i < 12; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#16120f' : '#fff'; g.fillRect(fx + j * 10, 130 + i * 14.2, 10, 14.2); }
		for (const i of [2, 1, 0]) { const c = s.cars[i], x = roadX(c.x), y = 178 + (2 - i) * 54; g.save(); g.translate(x, y); g.scale(0.72, 0.72); disc(g, 0, 4, 50, 7, 'rgba(0,0,0,.25)', 0); racer(g, i, c.x < 1 && s.wait <= 0 ? s.t : 0, i === 0); g.restore(); }
		parts.draw(g);
		if (s.wait > 0) { box(g, W / 2 - 44, 40, 88, 76, 20, 'rgba(12,10,28,.85)', 0); text(g, fa(Math.ceil(s.wait)), W / 2, 80, 48, '#fff'); }
		else if (over) { box(g, W / 2 - 90, 44, 180, 56, 18, 'rgba(12,10,28,.85)', 0); text(g, ['اول شدی!', 'دوم شدی', 'سوم شدی'][place() - 1], W / 2, 73, 28, '#ffd23f'); }
	};
	const loop = createLoop((dt) => { update(dt); draw(); });
	return {
		start() {
			over = 0;
			const lines = shuffle(pack.race).slice(0, 3).map(norm), len = lines.join('').length;
			s = { t: 0, go: 0, wait: 3, i: 0, n: 0, done: 0, total: 0, good: 0, combo: 0, hudT: 0, lines, len, cars: [{ x: 0 }, ...[0.82, 1.02].map((k, i) => ({ x: 0, v: 0, n: i + 1, f: 0.5 + i * 0.37, base: lvl.wpm * 1.15 * k * (0.94 + Math.random() * 0.12) }))] };
			api.setScore(0);
			render();
			hud();
			sound.play();
			typer.start();
			loop.start();
		},
		pause() { loop.stop(); sound.stop(); typer.stop(); },
		resume() { if (over) return; loop.start(); sound.play(); const v = s.lines[s.i].slice(0, s.n); typer.start(); typer.set(v); },
		destroy() { over = 2; loop.stop(); sound.stop(); typer.destroy(); cv.destroy(); road.remove(); card.remove(); },
		loop, step: update, draw, type: (v) => { const k = onText(v); typer.set(k); return k; }, get s() { return s; }, get over() { return over; },
	};
}
export { NAMES };
