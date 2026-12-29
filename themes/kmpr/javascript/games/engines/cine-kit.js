/**
 * Shared kit of the «فیلم» games: canvas + loop + sound + panels + life cycle, so an engine only holds its own rules and
 * drawings. `cine(slug, make, opts)` returns { achievements, mount, destroy }; make(k) returns
 * { reset(idle, opts), update, draw, down?, move?, up?, key?, save?, load?, resize?, live?, blocked?, destroy? }. All stories, characters, drawings and tunes in
 * these games are our own.
 */
import { foley } from '../lib/foley.js';
import { CATALOG } from '../catalog.js';
import { store } from '../lib/store.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { h, listeners, clamp, loadFont, FONT } from '../lib/util.js';

export const INK = '#16120f';
export const TAU = Math.PI * 2;

/* ---------- drawing helpers ---------- */
export const box = (g, x, y, w, hh, r, fill, line = 3) => {
	g.beginPath();
	g.roundRect ? g.roundRect(x, y, w, hh, Math.min(r, Math.abs(w) / 2, Math.abs(hh) / 2)) : g.rect(x, y, w, hh);
	if (fill) { g.fillStyle = fill; g.fill(); }
	if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
};
export const disc = (g, x, y, rx, ry, fill, line = 3) => {
	g.beginPath();
	g.ellipse(x, y, rx, ry, 0, 0, TAU);
	if (fill) { g.fillStyle = fill; g.fill(); }
	if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); }
};
export const poly = (g, p, fill, line = 3, open = false) => {
	g.beginPath();
	for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]);
	if (!open) g.closePath();
	if (fill) { g.fillStyle = fill; g.fill(); }
	if (line) { g.strokeStyle = INK; g.lineWidth = line; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
};
export const seg = (g, p, color, w) => {
	g.beginPath();
	for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1]);
	g.strokeStyle = color;
	g.lineWidth = w;
	g.lineCap = g.lineJoin = 'round';
	g.stroke();
};
export const text = (g, s, x, y, px = 18, color = '#fff', align = 'center') => {
	g.font = `900 ${px}px ${FONT}`;
	g.textAlign = align;
	g.textBaseline = 'middle';
	g.fillStyle = color;
	g.fillText(s, x, y);
};

/** Portrait in a 100×100 box. p: { skin, hair, long, hat, hatC, glasses, stache, coat, item, bg (null = none), sad } */
export function portrait(g, p) {
	if (p.bg !== null) {
		g.fillStyle = p.bg || '#31415f';
		g.fillRect(0, 0, 100, 100);
	}
	if (p.long) box(g, 25, 30, 50, 50, 20, p.hair);
	poly(g, [10, 104, 18, 80, 38, 72, 62, 72, 82, 80, 90, 104], p.coat);
	poly(g, [40, 72, 50, 90, 60, 72], '#f8f1e4', 2.5);
	box(g, 42, 60, 16, 16, 6, p.skin);
	disc(g, 50, 46, 20, 23, p.skin);
	if (p.hat !== 'scarf') {
		g.beginPath();
		g.arc(50, 41, 21, Math.PI * 1.02, Math.PI * 1.98);
		g.quadraticCurveTo(52, 30, 30, 40);
		g.closePath();
		g.fillStyle = p.hair;
		g.fill();
		g.strokeStyle = INK;
		g.lineWidth = 3;
		g.stroke();
	}
	disc(g, 42, 47, 2.6, 3.4, INK, 0);
	disc(g, 58, 47, 2.6, 3.4, INK, 0);
	seg(g, [37, 40, 45, 39], INK, 2.4);
	seg(g, [55, 39, 63, 40], INK, 2.4);
	seg(g, [50, 48, 48, 54, 51, 54], 'rgba(22,18,15,.55)', 2);
	seg(g, p.sad ? [45, 63, 50, 60.5, 55, 63] : [45, 61, 50, 62.5, 55, 61], '#a33b35', 2.6);
	if (p.stache) poly(g, [36, 58, 50, 54, 64, 58, 57, 60, 50, 58.5, 43, 60], p.hair, 1.5);
	if (p.glasses) {
		disc(g, 42, 47, 8, 7.5, 'rgba(255,255,255,.35)', 2.8);
		disc(g, 58, 47, 8, 7.5, 'rgba(255,255,255,.35)', 2.8);
	}
	if (p.hat === 'brim') { disc(g, 50, 30, 33, 6, p.hatC); box(g, 31, 9, 38, 21, 9, p.hatC); g.fillStyle = INK; g.fillRect(32.5, 23, 35, 4); }
	if (p.hat === 'cap') { g.beginPath(); g.arc(50, 31, 22, Math.PI, 0); g.closePath(); g.fillStyle = p.hatC; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); poly(g, [28, 31, 20, 36, 46, 34, 50, 31], p.hatC); }
	if (p.hat === 'scarf') {
		g.beginPath();
		g.moveTo(50, 17);
		g.bezierCurveTo(80, 17, 78, 52, 70, 78);
		g.lineTo(56, 71);
		g.bezierCurveTo(74, 60, 70, 33, 50, 33);
		g.bezierCurveTo(30, 33, 26, 60, 44, 71);
		g.lineTo(30, 78);
		g.bezierCurveTo(22, 52, 20, 17, 50, 17);
		g.fillStyle = p.hatC;
		g.fill();
		g.strokeStyle = INK;
		g.lineWidth = 3;
		g.stroke();
	}
	if (p.item === 'flower') { seg(g, [76, 92, 78, 80], '#2f8f4e', 3); disc(g, 78, 77, 7, 7, '#ff6b8b', 2.5); disc(g, 78, 77, 2.4, 2.4, '#ffd23f', 0); }
	if (p.item === 'umbrella') { seg(g, [88, 100, 88, 62], INK, 4); g.beginPath(); g.arc(88, 62, 17, Math.PI, 0); g.closePath(); g.fillStyle = '#e24b4b'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); }
	if (p.item === 'bag') { g.beginPath(); g.arc(20, 82, 8, Math.PI, 0); g.lineWidth = 3; g.strokeStyle = INK; g.stroke(); box(g, 7, 82, 26, 20, 4, '#b5713a'); }
}
export const paintAll = (root, find) => root.querySelectorAll('canvas[data-p]').forEach((c) => {
	const g = c.getContext('2d');
	c.width = c.height = 200;
	g.setTransform(2, 0, 0, 2, 0, 0);
	portrait(g, find(+c.dataset.p));
});

/* ---------- sound: one small synth, each game brings its own tune ---------- */
function synth(tune) {
	let ac = null, out = null, buf = null, fol = null, timer = 0, step = 0, next = 0, on = false, speed = 1;
	const ensure = () => {
		if (ac) return true;
		try {
			ac = new (window.AudioContext || window.webkitAudioContext)();
			out = ac.createGain();
			out.gain.value = 0.5;
			out.connect(ac.destination);
			fol = foley(ac, out);
			buf = ac.createBuffer(1, ac.sampleRate * 0.4, ac.sampleRate);
			const d = buf.getChannelData(0);
			for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
			return true;
		} catch (e) {
			return false;
		}
	};
	const tone = (type, f, t, len, vol, to) => {
		const o = ac.createOscillator(), g = ac.createGain();
		o.type = type;
		o.frequency.setValueAtTime(f, t);
		if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
		g.gain.setValueAtTime(0.0001, t);
		g.gain.linearRampToValueAtTime(vol, t + 0.008);
		g.gain.exponentialRampToValueAtTime(0.0006, t + len);
		o.connect(g).connect(out);
		o.start(t);
		o.stop(t + len + 0.02);
	};
	const hiss = (t, len, vol, f) => {
		const s = ac.createBufferSource(), g = ac.createGain(), q = ac.createBiquadFilter();
		s.buffer = buf;
		q.type = 'bandpass';
		q.frequency.value = f;
		g.gain.setValueAtTime(vol, t);
		g.gain.exponentialRampToValueAtTime(0.0006, t + len);
		s.connect(q).connect(g).connect(out);
		s.start(t);
		s.stop(t + len);
	};
	const hz = (n) => 440 * Math.pow(2, (tune.root + 12 * Math.floor(n / 7) + tune.scale[((n % 7) + 7) % 7] - 69) / 12);
	const tick = () => {
		const n = tune.drum.length, len = 30 / (tune.bpm * speed);
		while (next < ac.currentTime + 0.2) {
			const i = step % n, bar = Math.floor(step / n) % tune.form.length, d = tune.drum[i];
			if (d === 'D') tone('sine', 130, next, 0.2, 0.3, 46);
			else if (d === 't') hiss(next, 0.07, 0.13, 2300);
			else if (d === 'k') hiss(next, 0.03, 0.06, 5200);
			if (tune.bassOn.includes(i)) tone('triangle', hz(tune.bass[bar % tune.bass.length] - 7), next, len * 2.4, 0.19);
			const l = tune.lead[tune.form[bar]][i];
			if (l !== null && l !== undefined) {
				tone(tune.wave || 'triangle', hz(l + 7), next, len * (tune.hold || 1.6), tune.vol || 0.08);
				if (tune.echo) tone('sine', hz(l + 7), next + len * 1.5, len * 1.4, 0.025);
			}
			next += len;
			step++;
		}
	};
	const FX = {
		step: (t) => hiss(t, 0.04, 0.05, 900),
		slide: (t) => hiss(t, 0.2, 0.1, 1700),
		tick: (t) => hiss(t, 0.025, 0.09, 4200),
		whoosh: (t) => hiss(t, 0.35, 0.12, 700),
		beat: (t, o) => tone('sine', 130, t, 0.2, 0.3 * (o.vol ?? 1), 46),
		hat: (t, o) => hiss(t, 0.03, 0.06 * (o.vol ?? 1), 5200),
		note: (t, o) => tone(o.wave || 'triangle', o.f || 440, t, o.len || 0.3, 0.09 * (o.vol ?? 1)),
	};
	/** Computed recordings (lib/foley.js): hits, mistakes, the kittens. */
	const REAL = { alarm: ['alarm', 0.34], clap: ['clap', 0.7], pick: ['coin', 0.36], good: ['level', 0.62], win: ['level', 0.75], lose: ['over', 0.75], jump: ['jump', 0.45], click: ['click', 0.3], hurt: ['body', 0.85], bad: ['wood', 0.55], thud: ['hit', 0.7], metal: ['metal', 0.7], meow: ['meow', 0.5], mew: ['mew', 0.42], hiss: ['hiss', 0.4], yowl: ['yowl', 0.6], purr: ['purr', 0.7], splash: ['splash', 0.7], shatter: ['shatter', 0.6], spark: ['spark', 0.5], boom: ['boom', 0.8], applause: ['applause', 0.6], ovation: ['ovation', 0.7], shutter: ['shutter', 0.5], wood: ['wood', 0.6], body: ['body', 0.6], squish: ['squish', 0.6], flutter: ['flip', 0.6], horn: ['horn', 0.4] };
	const stop = () => { clearInterval(timer); timer = 0; };
	return {
		play() {
			stop();
			if (!on || !ensure()) return;
			ac.resume && ac.resume();
			next = ac.currentTime + 0.06;
			timer = setInterval(tick, 50);
		},
		stop,
		speed(v) { speed = v; },
		/** Another tune (a new object of the same form), from its first bar. */
		tune(v) { tune = v; step = 0; },
		rewind() { step = 0; },
		/** o: { vol 0…1, pan −1…1, rate } for the computed sounds. */
		fx(n, o = {}) {
			if (!on || !(FX[n] || REAL[n]) || !ensure()) return;
			if (FX[n]) FX[n](ac.currentTime + 0.005, o);
			else fol.play(REAL[n][0], { ...o, vol: REAL[n][1] * (o.vol ?? 1) });
		},
		set enabled(v) { on = !!v; if (!v) stop(); },
		destroy() { stop(); on = false; if (ac) { ac.close().catch(() => {}); ac = null; } },
	};
}

/* ---------- life cycle ---------- */
export function cine(slug, make, { ratio = ['16/10', '3/4'], label = '', music }) {
	let current = null;
	function mount(stage, api) {
		api.setRatio(...ratio);
		const L = listeners(), sound = synth(music), calm = api.reducedMotion;
		let dead = false, ready = false, later = 0, tipT = 0, panelCb = null, score = 0, ended = true;
		sound.enabled = !!store.player.sound;
		const ui = h('<div class="cn"><p class="cn__tip" aria-live="polite" hidden></p><div class="cn__pads"></div><div class="cn__panel" hidden></div></div>');
		const tipEl = ui.querySelector('.cn__tip'), panel = ui.querySelector('.cn__panel'), pads = ui.querySelector('.cn__pads');
		const cv = createCanvas(stage, { vh: 600, onResize: () => { if (ready) { game.resize && game.resize(); if (!loop.running) paint(); } } });
		const { ctx, view } = cv;
		cv.canvas.classList.add('cn-canvas');
		cv.canvas.setAttribute('aria-label', label);
		stage.appendChild(ui);
		const k = {
			api, L, g: ctx, view, ui, calm, touch: api.touch, H: 600, t: 0,
			get W() { return view.vw; },
			keys: new Set(), ptr: null,
			parts: new Particles(calm ? 80 : 220), floats: new FloatTexts(), shake: new Shake(!calm),
			fx: sound.fx, sound,
			store: { get(n, d) { try { return JSON.parse(localStorage.getItem(`kmpr_${slug}_${n}`)) ?? d; } catch (e) { return d; } }, set(n, v) { try { localStorage.setItem(`kmpr_${slug}_${n}`, JSON.stringify(v)); } catch (e) { /* private mode */ } } },
			burst: (x, y, color, n = 12, speed = 160, size = 5) => k.parts.burst(x, y, { n: calm ? Math.ceil(n / 2) : n, color, speed, size, life: 0.6 }),
			float: (x, y, s, color = '#fff', px = 20) => k.floats.add(x, y, s, color, px),
			get score() { return score; },
			set score(v) { score = v; api.setScore(Math.round(v)); },
			tip(s, sec = 3.2) { tipEl.textContent = s; tipEl.hidden = !s; tipT = sec; },
			/** A choice panel; every [data-do] button calls cb(value, button). The game waits while it is open. */
			panel(html, cb) {
				panel.innerHTML = `<div class="cn__in">${html}</div>`;
				panel.hidden = false;
				panel.scrollTop = 0;
				tipEl.hidden = true;
				panelCb = cb;
				k.keys.clear();
				k.ptr = null;
				const b = panel.querySelector('[data-main]') || panel.querySelector('[data-do]');
				b && !k.touch && b.focus({ preventScroll: true });
				return panel;
			},
			close() { panel.hidden = true; panel.innerHTML = ''; panelCb = null; stage.focus && stage.focus({ preventScroll: true }); },
			get open() { return !panel.hidden; },
			pad(html) { pads.innerHTML = html; return pads; },
			unlock: (id) => api.unlock(id),
			after(ms, fn) { clearTimeout(later); later = setTimeout(() => !dead && !ended && fn(), ms); },
			end(won, summary, extra = {}) {
				if (ended) return;
				ended = true;
				clearTimeout(later);
				sound.stop();
				k.fx(won ? 'win' : 'lose');
				later = setTimeout(() => {
					if (dead) return;
					loop.stop();
					k.close();
					api.over({ score: Math.round(score), meta: { result: won ? 'win' : 'loss', summary, ...extra } });
				}, 900);
			},
			get ended() { return ended; },
		};
		const paint = () => {
			cv.reset();
			game.draw(ctx);
		};
		const tick = (dt) => {
			k.t += dt;
			if (tipT > 0 && (tipT -= dt) <= 0) tipEl.hidden = true;
			if (!k.open) {
				if (!ended) game.update(dt);
				k.parts.update(dt);
				k.floats.update(dt);
				k.shake.update(dt);
			}
		};
		const loop = createLoop((dt) => { tick(dt); paint(); });
		const game = make(k);

		const CODES = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'go', Enter: 'go', NumpadEnter: 'go', ShiftLeft: 'fast', ShiftRight: 'fast' };
		L.on(window, 'keydown', (e) => {
			if (!loop.running || ended || (game.blocked && game.blocked()) || e.ctrlKey || e.metaKey || e.altKey) return;
			if (/^(input|textarea)$/i.test(e.target.tagName)) return;
			if (k.open) {
				const all = [...panel.querySelectorAll('button:not(:disabled)')], i = all.indexOf(document.activeElement);
				const c = CODES[e.code];
				if (['up', 'down', 'left', 'right'].includes(c) && all.length) {
					e.preventDefault();
					all[(i + (c === 'down' || c === 'left' ? 1 : -1) + all.length) % all.length].focus();
				}
				return;
			}
			const c = CODES[e.code] || (/^(Digit|Numpad)[1-9]$/.test(e.code) ? e.code.slice(-1) : e.code === 'KeyX' ? 'x' : null);
			if (!c) return;
			e.preventDefault();
			if (!e.repeat) { k.keys.add(c); game.key && game.key(c); }
		});
		L.on(window, 'keyup', (e) => { const c = CODES[e.code]; if (c) { k.keys.delete(c); game.keyup && game.keyup(c); } });
		L.on(window, 'blur', () => k.keys.clear());
		const at = (e) => cv.toWorld(e.clientX, e.clientY);
		L.on(cv.canvas, 'pointerdown', (e) => {
			if (!loop.running || ended || k.open || k.ptr) return;
			e.preventDefault();
			const p = at(e);
			k.ptr = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, t: k.t };
			try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
			game.down && game.down(p.x, p.y);
		});
		L.on(cv.canvas, 'pointermove', (e) => {
			const p = at(e);
			game.hover && game.hover(p.x, p.y);
			if (!k.ptr || e.pointerId !== k.ptr.id) return;
			k.ptr.x = p.x;
			k.ptr.y = p.y;
			game.move && game.move(p.x, p.y);
		});
		const lift = (e) => {
			if (!k.ptr || e.pointerId !== k.ptr.id) return;
			const p = k.ptr;
			k.ptr = null;
			game.up && game.up(p.x, p.y, p);
		};
		L.on(cv.canvas, 'pointerup', lift);
		L.on(cv.canvas, 'pointercancel', lift);
		L.on(panel, 'click', (e) => {
			const b = e.target.closest('[data-do]');
			if (!b || b.disabled || !panelCb || ended) return;
			sound.fx('click');
			panelCb(b.dataset.do, b);
		});
		L.on(panel, 'keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') e.stopPropagation(); });
		L.on(window, 'kmpr:sound-changed', () => {
			sound.enabled = !!store.player.sound;
			if (loop.running && !ended) sound.play();
		});

		const inst = {
			/** A game with a duel (lib/match.js) runs on while the page is left alone. */
			get noAutoPause() { return !!(game.live && game.live()); },
			start(opts = {}) {
				loop.stop();
				clearTimeout(later);
				ended = false;
				k.close();
				k.keys.clear();
				k.ptr = null;
				k.parts.clear();
				k.floats.list.length = 0;
				k.score = 0;
				sound.speed(1);
				sound.rewind();
				k.pad('');
				game.reset(false, opts);
				sound.play();
				loop.start();
			},
			pause() { loop.stop(); sound.stop(); k.keys.clear(); if (k.ptr) { const p = k.ptr; k.ptr = null; game.up && game.up(p.x, p.y, { ...p, cancel: true }); } },
			resume() { if (ended) return; sound.play(); loop.start(); },
			destroy() {
				dead = true;
				loop.stop();
				clearTimeout(later);
				game.destroy && game.destroy();
				sound.destroy();
				L.off();
				cv.destroy();
				ui.remove();
				if (stage.kmprDebug === inst) delete stage.kmprDebug;
			},
			serialize() { const d = !ended && game.save ? game.save() : null; return d ? { ...d, score: Math.round(score) } : null; },
			restore(d) {
				if (!d || !game.load) throw new Error('no snapshot');
				ended = false;
				k.close();
				game.reset(true);
				game.load(d);
				k.score = +d.score || 0;
				paint();
			},
			// hooks for the QC scripts
			game, k, loop, view: paint, step: tick,
			get s() { return game.s; },
		};
		ready = true;
		game.reset(true);
		paint();
		loadFont().then(() => !dead && !loop.running && paint());
		current = inst;
		stage.kmprDebug = inst;
		return inst;
	}
	return { achievements: CATALOG[slug].achievements, mount, destroy() { current && current.destroy(); current = null; } };
}
export { clamp };
