/**
 * «گشنه‌سواران» (slug and engine `sky-shooter`, once «تیرانداز آسمان») — two hungry cowboys at sunset, a catapult and forks.
 * The parts: sky/rules.js (what flies, the 36 levels, the free game, the duel; pure), story.js, art.js + hunters.js + places.js (pictures),
 * scene.js (the moving picture), solo.js (one player), versus.js (two, online or with the robot; server: inc/games-sky.php),
 * pages.js (menu, map, «آسمان من», cards), save.js (what has been reached). This file only ties them to the shell.
 */
import { CATALOG } from '../catalog.js';
import { listeners, loadFont } from '../lib/util.js';
import { createScene } from './sky/scene.js';
import { createPages } from './sky/pages.js';
import { createSave } from './sky/save.js';
import { createSolo } from './sky/solo.js';
import { createVersus } from './sky/versus.js';
import { PACKS, PER } from './sky/rules.js';
import { SOUNDS } from './sky/sounds.js';
import { ARMS, ARM_IDS } from './sky/arms.js';

export const achievements = CATALOG['sky-shooter'].achievements;

export function mount(stage, api) {
	api.setRatio('16/9', '4/5');
	const L = listeners(), save = createSave();
	let run = null, free = false, versus = null, sky = 0, dead = false;
	loadFont();
	api.sounds?.(new URL('../../../audio/sky/hunt.mp3', import.meta.url).href, SOUNDS);

	const scene = createScene(stage, api, {
		step: (dt) => {
			const auto = held && run && run.forks && run.forks.gear.auto;
			if (auto && run.forks.n && (held.t += dt) >= auto && scene.under(held.x, held.y, run.forks.gear.reach + (api.touch ? 12 * scene.v.u : 4)).length) { held.t = 0; press(held.x, held.y); } // the finger stays down: a new ray for whatever comes under it
			return run ? run.step(dt) : 0;
		}, gone: (e) => run && run.gone(e), bite: (i) => run && run.bite && run.bite(i), foe: (e) => !!(run && run.foe && run.foe(e)), seat: () => (run && run.m === 'duel' ? run.seat : -1),
		boss: (e) => { pages.cutIn(e.T, e.kind); api.sfx('neigh'); },
	});
	const pages = createPages(scene.el, api, save, act);
	const solo = createSolo(api, scene, pages, save, (R, then) => { if (run === R && !dead) then(); });
	const set = (R) => { run = R; if (api.running) scene.loop.start(); };

	function menu() {
		if (versus && versus.on) versus.quit();
		pages.hudOff(); pages.hush(); free = false;
		api.setScore(0); api.hud({ level: 'منو', levelLabel: 'مرحله', lives: null, extra: null });
		set(solo.idle(PACKS[Math.floor(save.next / PER)].id));
		pages.menu();
	}
	/** The sheet of the duel offers the sky of this very moment, so it is built again when the choice has changed. */
	function duel() {
		const now = save.mask * 262144 + save.opened.length;
		if (versus && (versus.on || sky === now)) return versus;
		versus && versus.destroy();
		sky = now;
		versus = createVersus(stage, api, { scene, pages, save, menu, run: set, begin() { free = false; pages.hide(); api.begin(); }, clear() { pages.hide(); pages.hudOff(); pages.hush(); set(solo.idle('lake')); } });
		return versus;
	}
	function act(a, n) {
		if (a === 'menu') menu();
		else if (a === 'map') { pages.hush(); pages.map(); } else if (a === 'sky') pages.sky();
		else if (a === 'arms') pages.arms();
		else if (a === 'arm') { save.arm = n; const top = pages.page.scrollTop; pages.arms(); pages.page.scrollTop = top; }
		else if (a === 'swap') swap(n);
		else if (a === 'level') { pages.hide(); free = false; if (api.running) api.begin(); set(solo.playLevel(+n)); }
		else if (a === 'free') { pages.hide(); free = true; api.begin(); set(solo.playFree()); }
		else if (a === 'duel') duel().open();
		else if (a === 'pick') { if (!save.toggle(n)) return api.toast('دست‌کم دو تا باید بماند.'); const top = pages.page.scrollTop, b = pages.page.querySelector(`[data-sk="pick:${n}"]`), on = save.sky.includes(n); b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); pages.page.scrollTop = top; }
	}

	/** The next one into the hands, or the one with this number. In a match for two every one is open. */
	function swap(to) {
		if (!run || !run.forks) return;
		const list = run.m === 'duel' ? ARM_IDS : save.arms, now = run.forks.id;
		if (list.length < 2) { const next = ARMS[ARM_IDS[1]]; return api.toast(`«${next.name}» با تمام کردن فصل «${PACKS[Math.floor(next.at / PER)].name}» باز می‌شود.`); }
		const id = to ? ARM_IDS[to - 1] : list[(list.indexOf(now) + 1) % list.length];
		if (!list.includes(id) || id === now) return;
		run.forks.set(id); api.sfx('flip');
		if (run.arm) run.arm(id); else { scene.arm(0, id); scene.arm(1, id); }
		if (save.has(id)) save.arm = id;
		scene.say(scene.v.W / 2, scene.v.base - 40, ARMS[id].name, '#ffd23f', 1.1);
	}

	/* ---------- hands ---------- */
	let held = null;
	const drop = () => (held = null);
	const press = (x, y) => { if (run && api.running && !pages.name && !(versus && versus.held())) run.press(x, y); };
	L.on(scene.el, 'pointerdown', (e) => { if (e.button > 0 || e.target.closest('.sk-page, .sk-hud button')) return; e.preventDefault(); const [x, y] = scene.world(e.clientX, e.clientY); Object.assign(scene.aim, { x, y, on: e.pointerType === 'mouse' }); press(x, y); held = { x, y, t: 0, id: e.pointerId }; });
	L.on(window, 'pointerup', drop); L.on(window, 'pointercancel', drop); L.on(window, 'blur', drop);
	L.on(scene.el, 'pointermove', (e) => { if (held && held.id === e.pointerId) [held.x, held.y] = scene.world(e.clientX, e.clientY); if (e.pointerType !== 'mouse') return; const [x, y] = scene.world(e.clientX, e.clientY); Object.assign(scene.aim, { x, y, on: true }); });
	L.on(scene.el, 'pointerleave', () => (scene.aim.on = false));
	const keys = new Set();
	L.on(window, 'keydown', (e) => {
		if (!api.running || pages.name || !run || run.m === 'menu' || e.target.closest?.('input, textarea, button')) return;
		if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(scene.aim.x, scene.aim.y); } else if (/^(Digit|Numpad)[1-6]$/.test(e.code)) swap(+e.code.slice(-1)); else if (e.key.startsWith('Arrow')) { e.preventDefault(); keys.add(e.key); if (!scene.aim.on) Object.assign(scene.aim, { x: scene.v.W / 2, y: 220, on: true }); }
	});
	L.on(window, 'keyup', (e) => keys.delete(e.key));
	const steer = setInterval(() => { if (!keys.size) return; const a = scene.aim, d = 9; a.x = Math.max(0, Math.min(scene.v.W, a.x + (keys.has('ArrowRight') ? d : 0) - (keys.has('ArrowLeft') ? d : 0))); a.y = Math.max(0, Math.min(scene.v.base, a.y + (keys.has('ArrowDown') ? d : 0) - (keys.has('ArrowUp') ? d : 0))); }, 16);

	const inst = {
		get run() { return run; }, scene, pages, save, solo, act, get versus() { return versus; },
		start(opts = {}) {
			if (opts.join || (opts.mode && opts.mode.type === 'ai')) { set(solo.idle('lake')); pages.hide(); duel().start(opts); return; }
			if (versus && versus.on) versus.quit();
			duel(); // «ساخت اتاق» of the page needs it ready
			if (free && !opts.restoring) act('free');
			else if (!opts.restoring && !save.stars) act('level', 0);
			else menu();
			scene.loop.start();
		},
		pause() { scene.loop.stop(); keys.clear(); },
		resume() { scene.loop.start(); },
		serialize() { return run && run.save ? run.save() : null; },
		restore(d) {
			if (!d || d.v !== 2) throw new Error('old snapshot');
			pages.hide();
			if (d.m === 'free') { free = true; set(solo.playFree(d)); } else set(solo.playLevel(d.n));
		},
		destroy() { dead = true; clearInterval(steer); L.off(); versus && versus.destroy(); pages.destroy(); scene.destroy(); },
	};
	stage.kmprDebug = inst;
	return inst;
}
