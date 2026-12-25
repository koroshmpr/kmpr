/**
 * «هجوم» and «بادکنک» of «پنجه آتشین». Words ride on things that move; typing a word removes it.
 * horde: they walk up the street to your desk, wave after wave. balloon: 75 s, no lives, the red ones must be left alone.
 */
import { createCanvas, createLoop } from '../../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../../lib/fx.js';
import { fa, clamp, pick, FONT } from '../../lib/util.js';
import { norm as plain, same } from './classic.js';
import { createTyper } from './typer.js';
import { STYLES, HOR, scene, ground, foe as drawFoe, desk, balloon, box, disc, text } from './art.js';

const COLORS = ['#4dabf7', '#ffd43b', '#69db7c', '#b197fc', '#ffa94d'];
const ROUND = 75;
/** The half space is not typed: «ساعت‌ساز» is typed as one word. */
const norm = (x) => plain(x.replace(/\u200c/g, ''));

export function createBattle(root, api, cfg, sound, mode) {
	const S = STYLES[cfg.style], pack = cfg.pack, lvl = cfg.level, calm = api.reducedMotion, horde = mode === 'horde';
	let s = null, over = 0;
	const cv = createCanvas(root, { vh: 600, onResize: () => s && !loop.running && draw() });
	const g = cv.ctx, view = cv.view;
	const parts = new Particles(calm ? 80 : 240), shake = new Shake(!calm), floats = new FloatTexts();
	const typer = createTyper(root, api, { lang: () => pack.lang, onText });
	// canvas text is never smaller than 15 css px, also with a phone keyboard open
	const px = () => clamp(17 / view.scale, 23, 46);

	const hud = () => (horde
		? api.hud({ level: s.wave, levelLabel: 'موج', lives: s.lives, extra: s.combo > 1 ? `×${fa(s.combo)}` : '—', extraLabel: 'پشت‌سرهم' })
		: api.hud({ level: fa(Math.max(0, Math.ceil(ROUND - s.t))), levelLabel: 'ثانیه', lives: null, extra: s.combo > 1 ? `×${fa(s.combo)}` : '—', extraLabel: 'پشت‌سرهم' }));
	const word = (kind) => {
		const used = new Set(s.foes.map((f) => f.w[0]).concat(s.foes.map((f) => (f.w[0] === 'آ' ? 'ا' : f.w[0]))));
		const list = kind === 'fast' ? pack.short.filter((x) => x.length < 5) : kind === 'heavy' ? pack.long : s.wave > 2 && Math.random() < 0.45 ? pack.mid : pack.short;
		for (let i = 0; i < 40; i++) { const w = norm(pick(list)); if (!used.has(w[0]) && !(w[0] === 'آ' && used.has('ا')) && !s.recent.includes(w)) { s.recent.push(w); if (s.recent.length > 24) s.recent.shift(); return w; } }
		const free = pack.short.map(norm).filter((x) => !used.has(x[0]) && !(x[0] === 'آ' && used.has('ا')));
		return free.length ? pick(free) : null;
	};
	const cps = () => (lvl.wpm * 5) / 60 * (horde ? 1 + (s.wave - 1) * 0.085 : 1 + (s.t / ROUND) * 0.5);
	const startWave = (n) => {
		s.wave = n;
		s.queue = 6 + Math.min(16, n * 2);
		s.boss = n % 4 === 0;
		s.rest = 2.2;
		s.banner = 2.2;
		sound.wave();
		hud();
	};
	const spawn = () => {
		if (horde && s.boss && s.queue === 1) {
			if (s.foes.length) return;
			const say = [0, 1, 2].map(() => norm(pick(pack.say)));
			s.foes.push(make('heavy', say[0], { boss: true, say, part: 0, lane: 0, time: Math.max(16, (say.join('').length / cps()) * 1.7) }));
			s.queue = 0;
			sound.groan(0, true);
			return;
		}
		const r = Math.random(), trap = !horde && r < 0.16 && s.t > 6;
		const kind = r > 0.86 && (s.wave > 1 || !horde) ? 'heavy' : r > 0.68 && s.wave > 1 ? 'fast' : 'walk';
		const w = word(kind);
		if (!w) return;
		const time = clamp((13 - s.wave * 0.3) * lvl.slow, 5.5, 18) * (kind === 'fast' ? 0.66 : kind === 'heavy' ? 1.3 : 1);
		const f = make(kind, w, { time, trap });
		s.foes.push(f);
		s.gap = (w.length / cps()) * (horde ? 1.12 : 0.95) + (trap ? 0 : 0.25);
		if (horde) { s.queue--; if (!--s.toGift) { f.gift = pick(['slow', 'bomb', s.lives < lvl.lives ? 'life' : 'slow']); s.toGift = 9 + Math.floor(Math.random() * 5); } if (Math.random() < 0.4) sound.groan(f.lane * 0.7); }
	};
	const make = (kind, w, more = {}) => {
		// the lane farthest from the last ones
		let lane = 0, best = -1;
		for (let i = 0; i < 6; i++) { const x = Math.random() * 1.7 - 0.85, d = Math.min(...s.foes.slice(-3).map((f) => Math.abs(f.lane - x)), 9); if (d > best) { best = d; lane = x; } }
		return { kind, w, lane, p: 0, n: 0, hit: 0, seed: Math.floor(Math.random() * 60), step: Math.random() * 6, color: more.trap ? '#ff5a5a' : pick(COLORS), ...more };
	};
	const pos = (f) => {
		const W = view.vw;
		if (!horde) return { x: W / 2 + f.lane * W * 0.4 + (calm ? 0 : Math.sin(s.t * 1.2 + f.seed) * 10), y: 640 - f.p * 700, k: clamp(W / 560, 0.62, 1) };
		const e = (1 / (1 + 4 * (1 - f.p)) - 0.2) / 0.8, k = (0.46 + e * 0.92) * (f.boss ? 1.35 : 1) * clamp(W / 560, 0.72, 1);
		return { x: W / 2 + f.lane * W * 0.46 * (0.55 + e * 0.38), y: HOR + 34 + e * 262, k };
	};
	const pan = (f) => clamp(f.lane, -0.8, 0.8);
	const release = () => { s.target = null; typer.set(''); };
	const gain = (n, f, color = '#fff3b0') => { const v = n * lvl.mult * (1 + Math.min(s.combo, 30) * 0.02); s.score += v; api.setScore(Math.round(s.score)); if (f) { const q = pos(f); floats.add(q.x, q.y - 100 * q.k, `+${fa(v)}`, color, 26); } };
	const kill = (f, by) => {
		const q = pos(f);
		s.foes.splice(s.foes.indexOf(f), 1);
		parts.burst(q.x, q.y - 55 * q.k, { n: calm ? 10 : 26, color: horde ? S.shot : f.color, speed: 240, size: 7, life: 0.6 });
		s.ghosts.push({ ...f, q, a: 1 });
		if (f === s.target) release();
		if (by === 'bomb') { gain(f.w.length * 0.5, f); return; }
		s.kills++;
		s.combo++;
		s.bestCombo = Math.max(s.bestCombo, s.combo);
		gain(f.w.length + (f.boss ? 60 : f.kind === 'heavy' ? 4 : 0), f);
		horde ? sound.fall(pan(f)) : sound.pop(pan(f));
		sound.word(f.w.length / 2, pan(f) * 0.5);
		if (f.boss) { api.unlock('boss'); shake.add(9, 0.4); }
		if (f.gift === 'slow') { s.slow = 7; sound.gift(); s.note = ['چای تازه‌دم! همه کند شدند', 2]; }
		if (f.gift === 'life') { s.lives++; sound.gift(); s.note = ['یک جان گرفتی', 2]; }
		if (f.gift === 'bomb') { sound.gift(); shake.add(8, 0.3); s.note = ['زنگ ساعت! همه پریدند', 2]; [...s.foes].filter((x) => !x.boss).forEach((x) => kill(x, 'bomb')); }
		hud();
	};
	const wrong = () => { s.total++; s.combo = 0; s.bad = 0.25; sound.miss(); hud(); };
	const lost = (f) => {
		s.foes.splice(s.foes.indexOf(f), 1);
		if (f === s.target) release();
		if (!horde) { if (!f.trap) { s.combo = 0; s.missed++; } hud(); return; }
		s.lives -= f.boss ? 2 : 1;
		s.combo = 0;
		s.hurt = 0.5;
		shake.add(12, 0.4);
		sound.hurt();
		hud();
		if (s.lives <= 0) end();
	};
	/** Typed text → the letters that count. Wrong letters are dropped, so nobody has to press Backspace. */
	function onText(v) {
		if (over) return '';
		if (!v) { s.target && (s.target.n = 0); s.target = null; return ''; }
		if (!s.target) {
			const c = v[0], list = s.foes.filter((f) => same(c, f.w[0]) && f.p > 0.01).sort((a, b) => (a.trap ? 1 : 0) - (b.trap ? 1 : 0) || b.p - a.p);
			if (!list.length) { wrong(); return ''; }
			s.target = list[0];
			s.target.n = 0;
		}
		const f = s.target;
		let i = 0;
		while (i < v.length && i < f.w.length && same(v[i], f.w[i])) i++;
		if (i > f.n) {
			const add = i - f.n;
			s.total += add;
			s.good += add;
			f.n = i;
			f.hit = 0.16;
			s.press = 1;
			const q = pos(f);
			if (!calm) s.shots.push({ x: view.vw / 2, y: 520, tx: q.x, ty: q.y - 60 * q.k, t: 0, c: f.w[i - 1] });
			sound.key(pan(f));
		}
		if (i < v.length && i < f.w.length) { wrong(); if (!i) { s.target = null; return ''; } }
		if (f.n >= f.w.length) {
			if (f.trap) { s.foes.splice(s.foes.indexOf(f), 1); s.t = Math.min(ROUND, s.t + 4); s.combo = 0; s.note = ['بادکنک اخمو! ۴ ثانیه کم شد', 2]; sound.hurt(); shake.add(8, 0.3); release(); hud(); } else if (f.boss && f.part < 2) { f.part++; f.w = f.say[f.part]; f.n = 0; f.p = Math.max(0, f.p - 0.12); gain(15, f); sound.word(5); release(); } else kill(f);
			return '';
		}
		return f.w.slice(0, 0) + v.slice(0, i);
	}
	const wpm = () => Math.round((s.good / 5) / (Math.max(20, s.active) / 60));
	const end = () => {
		if (over) return;
		over = 1;
		typer.stop();
		sound.stop();
		const w = wpm(), acc = s.total ? Math.round((s.good / s.total) * 100) : 0;
		if (s.active > 40) { if (w >= 30) api.unlock('wpm30'); if (w >= 50) api.unlock('wpm50'); if (w >= 70) api.unlock('wpm70'); if (acc >= 98 && s.good > 100) api.unlock('acc98'); }
		sound.end(!horde || s.wave > 4);
		const head = horde ? `تا موج ${fa(s.wave)} رسیدی و ${fa(s.kills)} کلمه را زدی.` : `${fa(s.kills)} بادکنک ترکید${s.missed ? ` و ${fa(s.missed)} تا در رفت` : ''}.`;
		setTimeout(() => { if (over === 1) { loop.stop(); api.over({ score: Math.round(s.score), meta: { wpm: w, accuracy: acc, summary: `${head} سرعت ${fa(w)} کلمه در دقیقه، دقت ${fa(acc)}٪، بهترین زنجیره ${fa(s.bestCombo)}.` } }); } }, 1100);
	};

	const update = (dt) => {
		if (over) { s.ghosts = []; return; }
		s.t += dt;
		s.slow = Math.max(0, s.slow - dt);
		s.press = Math.max(0, s.press - dt * 7);
		s.bad = Math.max(0, s.bad - dt);
		s.hurt = Math.max(0, s.hurt - dt);
		s.banner = Math.max(0, s.banner - dt);
		if (s.note && (s.note[1] -= dt) <= 0) s.note = null;
		if (s.foes.length) s.active += dt;
		if (!horde) { const q = Math.ceil(ROUND - s.t); if (q !== s.sec) { s.sec = q; hud(); } if (s.t >= ROUND) return end(); }
		if (s.rest > 0) s.rest -= dt;
		else {
			// a thin street fills up faster, whatever the level
			const want = horde ? Math.min(5, 3 + Math.floor(s.wave / 4)) : 3, few = want - s.foes.length;
			s.gap -= dt * (s.slow ? 0.6 : 1) * (few > 1 ? 7 : few > 0 ? 3.2 : 1);
			const max = view.vw < 480 ? 5 : 8;
			if ((!horde || s.queue > 0) && s.gap <= 0 && s.foes.length < max) spawn();
			else if (!s.foes.length && horde && s.queue > 0) s.gap = Math.min(s.gap, 0.25);
			else if (!s.foes.length && !horde) s.gap = Math.min(s.gap, 0.4);
			if (horde && !s.queue && !s.foes.length) {
				gain(10 * s.wave);
				if (s.wave === 5) api.unlock('wave5');
				startWave(s.wave + 1);
			}
		}
		const v = s.slow ? 0.42 : 1;
		for (const f of [...s.foes]) { f.p += (dt / f.time) * v; f.step += dt * v * (f.kind === 'fast' ? 1.7 : 1); f.hit = Math.max(0, f.hit - dt); if (f.p >= 1) lost(f); if (over) return; }
		if (s.kills >= 20 && s.combo >= 20) api.unlock('chain20');
		sound.heat(clamp(s.combo / 14, 0.05, 1), 1 + Math.min(0.22, (s.wave - 1) * 0.02));
		s.shots = s.shots.filter((q) => (q.t += dt * 6) < 1);
		s.ghosts = s.ghosts.filter((q) => (q.a -= dt * 3) > 0);
		parts.update(dt);
		floats.update(dt);
		shake.update(dt);
	};

	const rtl = pack.lang === 'fa';
	// typed without the half space, shown with it («ساعت‌ساز»)
	const full = new Map([pack.short, pack.mid, pack.long, pack.say].flat().filter((x) => x.includes('\u200c')).map((x) => [norm(x), x]));
	const typed = (t, n) => { let i = 0; for (let k = 0; i < t.length && k < n; i++) if (t[i] !== '\u200c') k++; return t.slice(0, i); };
	const label = (f, x, y, size) => {
		const word = full.get(f.w) || f.w;
		g.font = `900 ${size}px ${rtl ? FONT : 'ui-monospace, Menlo, Consolas, monospace'}`;
		g.direction = rtl ? 'rtl' : 'ltr';
		const w = g.measureText(word).width, on = f === s.target, h = size * 1.55, bw = w + size * 1.1, l = x - w / 2;
		box(g, x - bw / 2, y - h / 2, bw, h, h * 0.34, f.trap ? '#ffe3e3' : S.tag, 0);
		g.beginPath();
		g.roundRect(x - bw / 2, y - h / 2, bw, h, h * 0.34);
		g.lineWidth = on ? 4 : 2.5;
		g.strokeStyle = on ? S.shot : f.trap ? '#ff5a5a' : cfg.style === 'neon' ? S.line : '#16120f';
		g.stroke();
		g.textAlign = 'center';
		g.textBaseline = 'middle';
		g.fillStyle = f.trap ? '#a61e1e' : S.ink;
		g.fillText(word, x, y + 1);
		if (f.n) {
			// the typed part in colour; the clip keeps Persian letters joined
			const d = g.measureText(typed(word, f.n) + (rtl && word[typed(word, f.n).length] !== '\u200c' && f.n < f.w.length && /[^اأآدذرزژو ]/.test(f.w[f.n - 1]) ? '\u200d' : '')).width;
			g.save();
			g.beginPath();
			rtl ? g.rect(l + w - d, y - h / 2, d + 4, h) : g.rect(l - 4, y - h / 2, d + 4, h);
			g.clip();
			g.fillStyle = S.tag;
			g.fillRect(l - 2, y - size * 0.72, w + 4, size * 1.44);
			g.fillStyle = S.done;
			g.fillText(word, x, y + 1);
			g.restore();
		}
		if (f.gift) { disc(g, x + bw / 2 - 2, y - h / 2, size * 0.5, size * 0.5, f.gift === 'life' ? '#ff6b81' : f.gift === 'bomb' ? '#ffd23f' : '#74c69d', 2.5); text(g, f.gift === 'life' ? '+' : f.gift === 'bomb' ? '!' : '~', x + bw / 2 - 2, y - h / 2 + 1, size * 0.7, '#16120f'); }
		return bw;
	};
	const draw = () => {
		const W = view.vw;
		cv.reset();
		g.save();
		shake.apply(g);
		scene(g, W, s.t, cfg.style, calm);
		ground(g, W, horde ? s.t : 0, cfg.style, calm);
		const order = [...s.foes].sort((a, b) => a.p - b.p), size = px();
		for (const q of s.ghosts) if (horde) { g.save(); g.globalAlpha = Math.max(0, q.a); g.translate(q.q.x, q.q.y); g.scale(q.q.k * (1 + (1 - q.a) * 0.2), q.q.k * q.a); drawFoe(g, cfg.style, { ...q, hit: 0 }); g.restore(); }
		for (const f of order) {
			const q = pos(f);
			g.save();
			g.globalAlpha = Math.min(1, f.p * 14);
			g.translate(q.x, q.y);
			g.scale(q.k, q.k);
			horde ? drawFoe(g, cfg.style, f) : balloon(g, cfg.style, f.color, f.trap, Math.sin(s.t * 2 + f.seed));
			g.restore();
			if (s.slow && horde) { g.globalAlpha = 0.25; disc(g, q.x, q.y, 40 * q.k, 10 * q.k, '#9ff0d0', 0); g.globalAlpha = 1; }
		}
		if (horde) desk(g, W, cfg.style, s.press, s.hurt);
		// letters fly from the desk
		for (const q of s.shots) { const x = q.x + (q.tx - q.x) * q.t, y = q.y + (q.ty - q.y) * q.t - Math.sin(q.t * Math.PI) * 30; box(g, x - 13, y - 13, 26, 26, 7, S.shot, 2.5); text(g, q.c, x, y + 1, 17, cfg.style === 'paper' ? '#fff' : '#16120f'); }
		// labels last and never on top of each other: the nearest keeps its place
		const taken = [];
		for (const f of order.slice().reverse().sort((a, b) => (b === s.target) - (a === s.target))) {
			const q = pos(f), h = size * 1.7;
			g.font = `900 ${size}px ${FONT}`;
			const bw = g.measureText(f.w).width + size * 1.4, x = clamp(q.x, bw / 2 + 6, W - bw / 2 - 6);
			let y = clamp(horde ? q.y - 148 * q.k - 6 : q.y - 100 * q.k, h / 2 + 8, 560);
			for (let i = 0; i < 9; i++) { const c = taken.find((t) => Math.abs(t.x - x) < (t.w + bw) / 2 && Math.abs(t.y - y) < h); if (!c) break; y = c.y - h - 1 > h / 2 ? c.y - h - 1 : c.y + h + 1; }
			taken.push({ x, y, w: bw });
			g.globalAlpha = Math.min(1, f.p * 14) * (s.target && f !== s.target ? 0.82 : 1);
			label(f, x, y, size);
			g.globalAlpha = 1;
		}
		parts.draw(g);
		floats.draw(g);
		g.restore();
		if (s.hurt) { g.fillStyle = `rgba(230,40,60,${s.hurt * 0.5})`; g.fillRect(0, 0, W, 600); }
		if (s.banner > 0 && horde) { g.globalAlpha = Math.min(1, s.banner * 2); const b = Math.min(1, W / 480); box(g, W / 2 - 170 * b, 92, 340 * b, 92, 22, 'rgba(12,10,28,.82)', 0); text(g, `موج ${fa(s.wave)}`, W / 2, 124, 34, '#fff'); text(g, s.boss ? 'رئیسشان هم آمده!' : `${S.foe} راه افتادند`, W / 2, 160, 19, S.accent === '#d6336c' ? '#ffb3cc' : S.accent); g.globalAlpha = 1; }
		if (s.note) { const m = size * 0.86; g.font = `900 ${m}px ${FONT}`; const w = g.measureText(s.note[0]).width + 40; box(g, W / 2 - w / 2, 34, w, m * 2, 14, 'rgba(12,10,28,.88)', 0); text(g, s.note[0], W / 2, 34 + m, m, '#fff'); }
		if (s.bad > 0) { g.strokeStyle = `rgba(255,70,90,${s.bad * 3})`; g.lineWidth = 12; g.strokeRect(0, 0, W, 600); }
	};
	const loop = createLoop((dt) => { update(dt); draw(); });
	const reset = () => { over = 0; s = { t: 0, wave: 1, lives: lvl.lives, score: 0, kills: 0, combo: 0, bestCombo: 0, missed: 0, total: 0, good: 0, active: 0, foes: [], ghosts: [], shots: [], recent: [], target: null, queue: 0, gap: 0, rest: horde ? 0 : 1, banner: 0, press: 0, bad: 0, hurt: 0, slow: 0, toGift: 7, sec: -1, note: null }; parts.clear(); };

	return {
		start() {
			reset();
			api.setScore(0);
			if (horde) startWave(1); else { s.note = ['قرمزهای اخمو را تایپ نکن', 3.5]; hud(); }
			sound.play();
			typer.start();
			loop.start();
		},
		pause() { loop.stop(); sound.stop(); typer.stop(); },
		resume() { if (over) return; loop.start(); sound.play(); const v = s.target ? s.target.w.slice(0, s.target.n) : ''; typer.start(); typer.set(v); },
		destroy() { over = 2; loop.stop(); sound.stop(); typer.destroy(); cv.destroy(); },
		loop, step: update, draw, type: (v) => { const k = onText(v); typer.set(k); return k; }, get s() { return s; }, get over() { return over; },
	};
}
