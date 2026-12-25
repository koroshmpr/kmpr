/**
 * «پنجه آتشین» — four ways to type, all our own: «هجوم» (sleepwalkers walk to your desk, words over their heads), «بادکنک»,
 * «مسابقه» and the old 60-second «آزمون سرعت». Pick the mode, level, word pack and look on the first screen; the choice is kept.
 * Parts: typing/{classic,battle,race,typer,sound,art,words}.js
 */
import { CATALOG } from '../catalog.js';
import { store } from '../lib/store.js';
import { h, listeners, loadFont } from '../lib/util.js';
import { mount as mountClassic } from './typing/classic.js';
import { createBattle } from './typing/battle.js';
import { createRace } from './typing/race.js';
import { createSound } from './typing/sound.js';
import { PACKS } from './typing/words.js';
import { STYLES, scene, ground, foe, desk, balloon, racer } from './typing/art.js';

export const achievements = CATALOG['type-code'].achievements;

const LEVELS = {
	easy: { label: 'آسان', wpm: 13, slow: 1.35, mult: 0.8, lives: 5 },
	normal: { label: 'معمولی', wpm: 22, slow: 1.1, mult: 1, lives: 4 },
	hard: { label: 'سخت', wpm: 36, slow: 0.95, mult: 1.5, lives: 3 },
	wild: { label: 'کابوس', wpm: 60, slow: 0.72, mult: 2.2, lives: 3 },
};
const MODES = {
	horde: { label: 'هجوم', desc: 'کلمه بالای سرشان را بزن تا نرسند' },
	balloon: { label: 'بادکنک', desc: '۷۵ ثانیه، بدون باخت، قرمزها تله‌اند' },
	race: { label: 'مسابقه', desc: 'جمله را تندتر از دو رقیب تایپ کن' },
	test: { label: 'آزمون سرعت', desc: '۶۰ ثانیه؛ سرعت و دقتت چند است؟' },
};
const KEY = 'kmpr_tc_cfg';
let current = null;

/** Small live picture for the mode and look buttons. */
function picture(c, mode, style) {
	const g = c.getContext('2d'), W = 300, H = 180;
	c.width = W * 2;
	c.height = H * 2;
	g.setTransform(2, 0, 0, 2, 0, 0);
	const wide = (W / H) * 600;
	g.save();
	g.scale(H / 600, H / 600);
	scene(g, wide, 1, style, true);
	ground(g, wide, 0, style, true);
	const at = (x, y, k, f) => { g.save(); g.translate(x, y); g.scale(k, k); f(); g.restore(); };
	if (mode === 'balloon') { at(250, 330, 2.1, () => balloon(g, style, '#69db7c', false, 0.4)); at(520, 470, 2.5, () => balloon(g, style, '#ff5a5a', true, -0.4)); at(790, 280, 2, () => balloon(g, style, '#4dabf7', false, 0.2)); } else if (mode === 'race') { at(300, 370, 2.1, () => racer(g, 2, 0)); at(700, 540, 2.7, () => racer(g, 0, 0)); } else if (mode === 'test') at(wide / 2, 0, 1, () => { g.translate(0, 600); g.scale(3.4, 3.4); g.translate(-wide / 2, -600); desk(g, wide, style, 0, 0); }); else { at(250, 440, 1.9, () => foe(g, style, { step: 0.4, hit: 0, seed: 1, kind: 'walk' })); at(520, 570, 3, () => foe(g, style, { step: 1.1, hit: 0, seed: 3, kind: 'heavy' })); at(790, 420, 1.7, () => foe(g, style, { step: 2, hit: 0, seed: 2, kind: 'fast' })); }
	g.restore();
}

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	const L = listeners(), sound = createSound();
	let cfg = { mode: 'horde', level: api.touch ? 'easy' : 'normal', pack: 'fa', style: 'alley' }, run = null;
	try { const c = JSON.parse(localStorage.getItem(KEY)) || {}; for (const [k, all] of [['mode', MODES], ['level', LEVELS], ['pack', PACKS], ['style', STYLES]]) if (all[c[k]]) cfg[k] = c[k]; } catch (e) { /* private mode */ }
	const root = h('<div class="tw"></div>');
	stage.appendChild(root);
	const vv = window.visualViewport;
	// phones: everything fits above the keyboard
	const fit = () => {
		let top = '', height = '';
		if (vv && api.touch && vv.scale < 1.05) {
			const r = stage.getBoundingClientRect(), bottom = vv.offsetTop + vv.height;
			if (run && bottom < r.bottom - 80 && bottom > r.top) { const y = Math.max(0, vv.offsetTop - r.top); top = y + 'px'; height = Math.max(130, bottom - r.top - y) + 'px'; }
		}
		root.style.top = top;
		root.style.height = height;
	};
	if (vv) { L.on(vv, 'resize', fit); L.on(vv, 'scroll', fit); }
	L.on(window, 'kmpr:sound-changed', () => { sound.enabled = !!store.player.sound; });

	const stop = () => { run && run.destroy(); run = null; root.className = 'tw'; root.innerHTML = ''; fit(); };
	const seg = (name, all, label) => `<fieldset class="tw-set tw-set--${name}"><legend>${label}</legend><div>${Object.entries(all).map(([k, v]) => `<label><input type="radio" name="tw-${name}" value="${k}"${cfg[name] === k ? ' checked' : ''}><span>${name === 'style' ? `<canvas data-pic="${k}" aria-hidden="true"></canvas>` : ''}${v.label}</span></label>`).join('')}</div></fieldset>`;
	const menu = () => {
		stop();
		const el = h(`<form class="tw-menu"><fieldset class="tw-modes"><legend>کدام را بازی کنیم؟</legend><div>${Object.entries(MODES).map(([k, v]) => `<label><input type="radio" name="tw-mode" value="${k}"${cfg.mode === k ? ' checked' : ''}><span><canvas data-mode-pic="${k}" aria-hidden="true"></canvas><b>${v.label}</b><small>${v.desc}</small></span></label>`).join('')}</div></fieldset>
			${seg('level', LEVELS, 'سختی')}${seg('pack', PACKS, 'کلمه‌ها')}${seg('style', STYLES, 'حال‌وهوا')}
			<div class="tw-foot"><button type="submit" class="tw-go">بزن بریم</button></div></form>`);
		root.appendChild(el);
		const paint = () => {
			el.dataset.for = cfg.mode;
			el.querySelectorAll('[data-pic]').forEach((c) => picture(c, 'horde', c.dataset.pic));
			el.querySelectorAll('[data-mode-pic]').forEach((c) => picture(c, c.dataset.modePic, cfg.style));
		};
		paint();
		L.on(el, 'change', (e) => {
			cfg = { ...cfg, [e.target.name.slice(3)]: e.target.value };
			try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (err) { /* private mode */ }
			sound.style(cfg.style);
			sound.key();
			paint();
		});
		L.on(el, 'keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
		L.on(el, 'submit', (e) => { e.preventDefault(); go(); });
		if (!api.touch) el.querySelector('.tw-go').focus({ preventScroll: true });
		api.hud({ level: '—', levelLabel: 'حالت', lives: null, extra: null });
	};
	const go = () => {
		if (!api.running) return;
		stop();
		root.className = `tw is-on tw--${cfg.style}`;
		sound.style(cfg.style);
		sound.heat(0.05);
		const c = { style: cfg.style, level: LEVELS[cfg.level], pack: PACKS[cfg.pack], packId: cfg.pack };
		if (cfg.mode === 'test') {
			// the editor keeps its own rules; only its sounds come from here
			const own = { type: () => sound.key(), wrong: () => sound.miss(), coin: () => sound.word(5), flip: () => sound.word(3), click: () => sound.plain() };
			const child = Object.create(api, { sfx: { value: (n) => (own[n] ? own[n]() : api.sfx(n)) } });
			run = mountClassic(root, child);
		} else run = cfg.mode === 'race' ? createRace(root, api, c, sound) : createBattle(root, api, c, sound, cfg.mode);
		run.start();
		fit();
	};
	loadFont();
	menu();

	const inst = {
		start: menu,
		pause() { run && run.pause(); },
		resume() { run && run.resume(); },
		destroy() { stop(); L.off(); sound.destroy(); root.remove(); if (stage.kmprDebug === inst) delete stage.kmprDebug; },
		go(c) { cfg = { ...cfg, ...c }; go(); },
		get run() { return run; },
	};
	stage.kmprDebug = inst; // QC hook
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
