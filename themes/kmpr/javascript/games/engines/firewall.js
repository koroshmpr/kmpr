/**
 * «فایروال» (slug and engine `firewall`; the name may still change, it stands in catalog.js and inc/games.php only) — a shooter in a rainy city at night:
 * aim and shoot, duck behind the cover to load, step aside when somebody fires. Whoever is hit falls apart into green code; there is no blood.
 * The parts: firewall/rules.js (places, stages, the endless night, the sim; pure), scene.js (the picture), atlas.js (written by tools/firewall-art),
 * pages.js (menu, map, sight and clothes, cards, buttons), save.js (what is reached), sounds.js (written by tools/firewall-sounds), air.js (rain, hum).
 * This file ties them to the shell.
 */
import { CATALOG } from '../catalog.js';
import { fa, listeners, loadFont } from '../lib/util.js';
import { HEARTS, STAGES, createSim, wave } from './firewall/rules.js';
import { createScene } from './firewall/scene.js';
import { createPages } from './firewall/pages.js';
import { createSave } from './firewall/save.js';
import { createAir } from './firewall/air.js';
import { SOUNDS } from './firewall/sounds.js';

export const achievements = CATALOG.firewall.achievements;

export function mount(stage, api) {
	api.setRatio('16/9', '4/5');
	const L = listeners(), save = createSave(), air = createAir(), mine = { ...save.mine };
	let run = null, free = false, dead = false;
	loadFont();
	api.sounds?.(new URL('../../../audio/firewall/city.mp3', import.meta.url).href, SOUNDS);
	const scene = createScene(stage, api, mine, { step: (dt) => run && run.step(dt) }), pages = createPages(scene.el, api, scene, save, act);
	air.enabled = api.soundOn;

	/* ---------- a run: one stage, or the endless night ---------- */
	const plus = (n) => `+${fa(n)}`;
	function play(plan, o) {
		const S0 = o.free ? wave(o.wave || 0) : plan, hud = pages.hudOn(o.free ? 'free' : 'stage', o.free ? 1 : plan.stops.length);
		let hold = o.free ? 0.2 : pages.speak(o.n), min = 0.35, ready = false, over = false, heads = 0;
		const v = () => scene.v, say = (...a) => scene.say(...a), over1 = (p) => Math.max(v().top + 60, p.y - 372 * p.s);
		const lives = () => api.hud({ level: o.free ? sim.g.S.wave : o.n + 1, levelLabel: o.free ? 'موج' : 'مرحله', lives: Math.max(0, sim.g.lives), extra: null });
		const once = (k, t) => { if (save.tip(k)) pages.tip(t); };
		const on = {
			dodge: () => api.sfx('cloth'), duck: (load) => { api.sfx('cloth'); if (load) setTimeout(() => run === R && api.sfx('out'), 90); }, loaded: () => api.sfx('load'),
			empty: (p) => { api.sfx('empty'); say(p.x, p.y - 40, 'خشاب خالی', '#fb7185'); hud.call(); }, shoot: () => { api.sfx('shot'); scene.shoot(); if (sim.g.ammo === 2) once('load', api.touch ? 'تیرت رو به تمام است. «پناه» را بزن تا خشاب پر شود.' : 'تیرت رو به تمام است. کلیک راست کن تا خشاب پر شود.'); },
			miss: (p) => { scene.dust(p.x, p.y, 5); api.sfx('stone'); }, clang: (p) => { api.sfx('clang'); scene.dust(p.x, p.y, 6, '#d9f3ff'); once('shield', 'صبر کن تا نشانه بگیرد؛ سپر که پایین آمد بزن.'); },
			bombshot: (p) => { api.sfx('boom'); scene.flash(p.x, p.y, 2.4); scene.dust(p.x, p.y, 14, '#ffb35c'); say(p.x, p.y - 30, `توی هوا! ${plus(p.pts)}`); api.unlock('bomb'); },
			bosshit: ({ p, head, pts }) => { api.sfx('fall'); scene.code(p.x, p.y - 180 * p.s, 40, 90, 5, 0.8); say(p.x + p.dir * 70, over1(p) + 60, (head ? 'سر! ' : '') + plus(pts)); },
			down: ({ f, p, head, pts }) => { scene.drop(f, p); api.sfx('fall'); say(p.x, over1(p), (head ? 'سر! ' : '') + plus(pts), head ? '#ffffff' : undefined); api.unlock('first'); if (head && ++heads === 8) api.unlock('heads'); if (f.kind === 'rider') api.unlock('rider'); },
			bossdown: ({ f, p, pts, rest }) => { scene.drop(f, p, true); rest.forEach((x) => scene.drop(x.f, x.p)); scene.jolt(); api.sfx('boom'); api.sfx('fall'); say(p.x, over1(p), plus(pts), '#ffffff', true); },
			heart: ({ f, p }) => { if (p) { scene.drop(f, p); say(p.x, over1(p), 'یک جان برگشت', '#8ff5cd'); } else say(v().W / 2, v().top + v().H * 0.3, 'یک جان برگشت', '#8ff5cd'); api.sfx('heart'); lives(); }, case: ({ f, p, pts }) => { scene.drop(f, p); api.sfx('heart'); say(p.x, over1(p), `کیف ${plus(pts)}`, '#8ff5cd'); },
			courier: () => o.free && once('courier', 'آن که بی‌اسلحه می‌دود کیف کمک‌ها را دزدیده. بزنش!'), car: () => api.sfx('car'), boss: () => { api.sfx('boss'); say(v().W * (v().wide ? 0.3 : 0.5), v().top + v().H * 0.21, 'رئیس', '#ff8a7e', true); },
			aim: (f) => { if (f.kind === 'bomber') once('bomb', 'بمب را توی هوا بزن، یا جاخالی بده. پناه فایده ندارد.'); }, throw: () => api.sfx('throw'),
			fire: ({ f, b }) => { const p = sim.foeAt(f), [x, y] = scene.muzzle(p, f); b.from = { x, y }; scene.flash(x, y, p.s); api.sfx(f.kind === 'agent' || f.kind === 'shield' ? 'theirs' : 'burst'); if (b.first) once('dodge', api.touch ? 'تیر که راه افتاد، با فلش‌ها جاخالی بده یا «پناه» را بزن.' : 'تیر که راه افتاد، با A یا D جاخالی بده یا کلیک راست کن.'); },
			hurt: (why) => { api.sfx(why === 'bomb' ? 'boom' : 'hurt'); if (why === 'bomb') api.sfx('hurt'); scene.hurt(); scene.jolt(); lives(); }, cover: (b) => { api.sfx('stone'); scene.dust(b.tx, v().bottom - 70 * v().hs, 7); },
			near: ({ pts }) => { api.sfx('past'); if (pts) say(sim.g.hx, v().chest - 150 * v().hs, `جاخالی ${plus(pts)}`, '#7fd8ff'); if (sim.g.dodged === 10 && !o.free) api.unlock('dodge10'); }, boom: ({ x, hit }) => { if (!hit) api.sfx('boom'); scene.jolt(); scene.flash(x, v().bottom - 90, 3); scene.dust(x, v().bottom - 80, 16, '#ffb35c'); },
			move: ({ S, cut }) => {
				if (cut) { scene.night(); scene.setPlace(S.place); air.play(S.place); }
				if (o.free) { api.sfx('bell'); say(v().W / 2, v().top + v().H * 0.21, `موج ${fa(S.wave)}`, '#ffcf73', true); save.free(sim.g.score, S.wave); if (S.wave === 8) api.unlock('wave8'); lives(); look(S); }
			},
			lost: () => { api.sfx('over'); }, won: () => { api.sfx(sim.g.S.hp ? 'end' : 'level'); },
			lostover: () => done(false), wonover: () => done(true),
		};
		const sim = createSim(o.free ? { free: true, wave: o.wave || 0 } : plan, v(), o.seed ?? Math.floor(Math.random() * 1e9), (n, d) => on[n] && on[n](d), o);
		/** The pictures of this wave and of the next one; the game waits when the first are not here yet. */
		const look = async (S) => { ready = false; const ok = await scene.prepare(S.place, !!(S.hp || (S.stops && S.stops.some((x) => x.hp)))); if (dead || run !== R) return; if (!ok) { pages.wait(true); setTimeout(() => run === R && !dead && look(S), 1500); return; } ready = true; pages.wait(false); scene.setPlace(S.place); if (o.free) { const n = wave(sim.g.i + 1); scene.forget([S.place, n.place]); scene.prepare(n.place, !!n.hp); } else scene.forget([S.place]); };
		const done = (won) => {
			if (over || run !== R) return; over = true; const g = sim.g;
			if (o.free) { save.free(g.score, g.S.wave); if (g.score >= 15000) api.unlock('s15k'); if (g.score >= 40000) api.unlock('s40k'); pages.hudOff(); api.over({ score: g.score, meta: { summary: `${fa(g.killed)} نفر تا موج ${fa(g.S.wave)}${g.dodged ? `، ${fa(g.dodged)} جاخالی` : ''}` } }); return; }
			const r = { won, goals: sim.stars(), score: g.score, acc: sim.acc, dodged: g.dodged, hurts: g.hurts, news: [], more: false, why: g.fired && sim.acc < 0.5 ? 'عجله نکن؛ یک تیر درست بهتر از سه تیر تند است.' : g.dodged < 3 ? 'تیر که راه افتاد، جاخالی بده یا پناه بگیر.' : 'اول آن را بزن که حلقه‌اش زودتر بسته می‌شود.' };
			if (won) { Object.assign(r, save.win(o.n, r)); if (!g.hurts) api.unlock('clean'); if (save.done) api.unlock('city'); if (save.stars === STAGES.length * 3) api.unlock('stars'); } else save.lose(o.n);
			pages.hudOff(); pages.card(o.n, r); run = { m: 'card', step() {}, save: () => null };
		};
		const R = {
			m: o.free ? 'free' : 'stage', n: o.n, sim, get waiting() { return hold > 0 || !ready; },
			step(dt) {
				if (min > 0) min -= dt;
				if (hold > 0 || !ready) { hold -= dt; if (hold <= 0) { if (ready) pages.hush(); else pages.wait(true); } return; }
				sim.step(dt); const g = sim.g; hud.way(o.free ? 0 : g.phase === 'won' ? 9 : g.i, g.all ? g.done / g.all : 0); hud.ammo(g.ammo); hud.down(g.down); hud.combo(Math.round(sim.mult * 10) / 10); if (g.score !== R.told) { R.told = g.score; api.setScore(g.score); }
			},
			shoot(x, y, slack) { if (hold > 0 || !ready) { if (min <= 0 && ready) { hold = 0; pages.hush(); } return; } sim.shoot(x, y, slack); },
			dodge(d) { if (!R.waiting) sim.dodge(d); }, duck(v2) { if (!R.waiting || !v2) sim.duck(v2); },
			save: () => (over || sim.g.phase === 'lost' || sim.g.phase === 'won' ? null : o.free ? { v: 1, m: 'free', seed: o.seed ?? 0, ...sim.state() } : { v: 1, m: 'stage', n: o.n }),
		};
		run = R; scene.clear(); scene.sim = sim; scene.setPlace(S0.place); air.play(S0.place); api.setScore(sim.g.score); lives(); api.warm?.(['pop', 'flip', 'whoosh', 'stones', 'coin', 'hit', 'boom', 'level', 'over']); look(S0);
		if (o.free) { say(v().W / 2, v().top + v().H * 0.21, `موج ${fa(sim.g.S.wave)}`, '#ffcf73', true); }
		if (api.running) scene.loop.start();
		return R;
	}
	const stageRun = (n) => play(STAGES[n], { n, ease: save.ease(n) });
	const freeRun = (d = {}) => play(null, { free: true, wave: Math.max(0, Math.min(400, +d.wave || 0)), score: +d.score || 0, lives: Math.max(1, Math.min(HEARTS, +d.lives || HEARTS)), dodged: +d.dodged || 0, killed: +d.killed || 0 });

	function menu() {
		pages.hudOff(); pages.hush(); free = false; const n = save.next, S = STAGES[n];
		run = { m: 'menu', step() {}, save: () => null }; scene.clear(); scene.sim = createSim(S, scene.v, 1); scene.sim.g.phase = 'idle'; scene.setPlace(S.place); scene.prepare(S.place).then(() => !dead && scene.draw()); air.play(S.place);
		api.setScore(0); api.hud({ level: 'منو', levelLabel: 'مرحله', lives: null, extra: null }); pages.menu(); if (api.running) scene.loop.start();
	}
	function act(a, n) {
		if (a === 'menu') menu(); else if (a === 'map') pages.map(); else if (a === 'look') pages.look();
		else if (a === 'stage') { if (!save.can(+n)) return; pages.hide(); free = false; if (api.running) api.begin(); stageRun(+n); }
		else if (a === 'free') { pages.hide(); free = true; if (api.running) api.begin(); freeRun(); }
		else if (['colour', 'size', 'shape', 'wear'].includes(a)) { save.choose(a, a === 'wear' ? n : +n); Object.assign(mine, save.mine); pages.look(); pages.page.querySelector(`[data-fw="${a}:${n}"]`)?.focus({ preventScroll: true }); }
	}

	/* ---------- hands ---------- */
	const can = () => api.running && run && run.sim && !pages.name, side = (d) => can() && run.dodge(d), duck = (v) => { if (!v || can()) run && run.duck && run.duck(v); };
	let low = null; // a finger that began on the hero: a swipe
	L.on(scene.el, 'pointerdown', (e) => {
		const b = e.target.closest('button'); if (b && b.dataset.do) { e.preventDefault(); if (b.dataset.do === 'duck') { try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } duck(true); } else side(b.dataset.do === 'left' ? -1 : 1); return; }
		if (b || e.target.closest('.fw-page')) return;
		e.preventDefault(); const mouse = e.pointerType === 'mouse';
		if (mouse && (e.button === 2 || (e.button === 0 && e.ctrlKey))) return duck(true); if (mouse && e.button) return; if (!can()) return;
		const [x, y] = scene.world(e.clientX, e.clientY), v = scene.v;
		if (!mouse && !run.waiting && y > v.bottom - (v.wide ? 170 : 215)) { low = { x: e.clientX, y: e.clientY, id: e.pointerId }; return; }
		Object.assign(scene.aim, { x, y, mouse, seen: 1.4 }); run.shoot(x, y, mouse ? 5 / v.k : 20 / v.k);
	});
	const up = (e) => { if (e.type === 'blur' || e.button === 2 || e.target?.closest?.('[data-do="duck"]') || (e.pointerType === 'mouse' && e.ctrlKey)) duck(false); if (low && low.id === e.pointerId) low = null; };
	for (const t of ['pointerup', 'pointercancel', 'blur']) L.on(window, t, up);
	L.on(scene.el, 'pointermove', (e) => {
		if (low && low.id === e.pointerId) { const dx = e.clientX - low.x, dy = e.clientY - low.y; if (Math.abs(dx) > 26 && Math.abs(dx) > Math.abs(dy)) { side(Math.sign(dx)); low = null; } else if (dy > 26) { duck(true); duck(false); low = null; } return; }
		if (e.pointerType !== 'mouse') return; const l = e.getCoalescedEvents?.() ?? [], q = l.length ? l[l.length - 1] : e, [x, y] = scene.world(q.clientX, q.clientY); Object.assign(scene.aim, { x, y, mouse: true });
	});
	L.on(scene.el, 'contextmenu', (e) => e.preventDefault());
	// the buttons also work with a keyboard or a screen reader (a click without a finger)
	L.on(scene.el, 'click', (e) => { const b = e.target.closest('[data-do]'); if (!b || e.detail) return; if (b.dataset.do === 'duck') { duck(true); duck(false); } else side(b.dataset.do === 'left' ? -1 : 1); });
	const DOWN = ['KeyS', 'KeyR', 'ArrowDown'];
	L.on(window, 'keydown', (e) => {
		if (!can() || e.target.closest?.('input, textarea') || e.metaKey || e.ctrlKey) return; const c = e.code;
		if (c === 'Enter' || c === 'Space') { if (e.target.closest?.('button')) return; e.preventDefault(); if (run.waiting) run.shoot(0, 0, 0); else if (c === 'Space' && !e.repeat) side(run.sim.g.lane > 0 ? -1 : 1); return; }
		const d = c === 'KeyA' || c === 'ArrowLeft' ? -1 : c === 'KeyD' || c === 'ArrowRight' ? 1 : 0; if (!d && !DOWN.includes(c)) return; e.preventDefault(); if (e.repeat) return; if (d) side(d); else duck(true);
	});
	L.on(window, 'keyup', (e) => DOWN.includes(e.code) && duck(false));
	L.on(window, 'kmpr:sound-changed', () => { air.enabled = api.soundOn; if (api.running) air.play(); });

	const inst = {
		get run() { return run; }, get sim() { return run && run.sim; }, scene, pages, save, act, air,
		start(opts = {}) { air.enabled = api.soundOn; if (opts.restoring) menu(); else if (free) act('free'); else if (save.fresh) act('stage', 0); else menu(); scene.loop.start(); },
		pause() { scene.loop.stop(); duck(false); air.stop(); }, resume() { scene.loop.start(); air.play(); },
		serialize() { return run && run.save ? run.save() : null; },
		restore(d) { if (!d || d.v !== 1) throw new Error('old snapshot'); pages.hide(); if (d.m === 'free') { free = true; freeRun(d); } else { free = false; stageRun(Math.max(0, Math.min(STAGES.length - 1, +d.n || 0))); } },
		destroy() { dead = true; L.off(); pages.destroy(); air.destroy(); scene.destroy(); },
	};
	stage.kmprDebug = inst;
	return inst;
}
