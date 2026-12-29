/**
 * «گشنه‌سواران» — two hunters, one sky. Sheet, rooms and result of an online match come from lib/match.js; this is the hunt itself.
 * Blue shoots blue things, red shoots red ones, the golden goose belongs to the faster fork. Online the server makes the sky and counts
 * (inc/games-sky.php): a hit is shown at once here and reported in small batches. Against the robot the same state is kept in this file.
 */
import { createMatchUI, playerAvatar } from '../../lib/match.js';
import { fa, esc } from '../../lib/util.js';
import { BLOCK, DUEL, GOLD, PACKS, SKY, THINGS, WRONG, duelPace, duelPart, make, rng } from './rules.js';
import { ARM_IDS, bang } from './arms.js';
import { createForks, heard } from './solo.js';
import { unmask } from './save.js';

export const BOTS = {
	easy: { name: 'نوآموز', hint: 'تازه چنگال دستش گرفته', hue: 150, hit: 0.5, slow: 1.5, slip: 0.08 },
	medium: { name: 'هفت‌چنگال', hint: 'دستش تند است', hue: 35, hit: 0.72, slow: 1.05, slip: 0.05 },
	hard: { name: 'کابوی آهنی', hint: 'کم خطا می‌کند', hue: 350, hit: 0.9, slow: 0.7, slip: 0.02 },
};
const HEARTS = 6, INTRO = 4500;

export function createVersus(stage, api, x) {
	const { scene, pages, save } = x, v = scene.v;
	let V = null, P = null, mode = null, off = 0, lastV = 0, run = null, end = null, dead = false, bot = null, bite = [0, 0];
	const ui = createMatchUI(stage, api, {
		ai: Object.entries(BOTS).map(([id, b]) => ({ id, label: b.name, hint: b.hint })),
		online: true, pace: (w) => (w.status === 'playing' && w.state && !w.state.over ? 420 : 0), // this one is quick: look often while it runs
		note: 'آبی مال آبی، قرمز مال قرمز. هدفِ رنگ دیگر را بزنی، ۶۰ امتیاز کم می‌شود.',
		options: [
			{ key: 'duo', label: 'چطور بازی کنیم؟', value: 0, online: true, choices: [[0, 'رقابتی'], [1, 'همکاری']], note: 'رقابتی: ۷۵ ثانیه، هرکس بیشتر گرفت. همکاری: شش جان مشترک، تا هرجا که دوام بیاورید.' },
			{ key: 'sky', label: 'آسمان', value: save.mask, online: true, choices: [[save.mask, 'آسمان من'], [save.opened.reduce((m, k) => m | (1 << SKY.indexOf(k)), 0) || 0, 'هرچه باز کرده‌ام']].filter((c, i, l) => !i || c[0] !== l[0][0]) },
		],
		summary: () => (V ? (V.duo ? `همکاری، ${fa(V.pts[0] + V.pts[1])} امتیاز` : `${fa(V.pts[0])} به ${fa(V.pts[1])}`) : ''),
		onStart, onRoomState: (w) => mode === 'online' && onRoom(w), onMenu: () => { stop(); x.menu(); },
		onRoundResolved: () => new Promise((ok) => { end = ok; setTimeout(ok, 1500); }), resultCap: 4000,
		resultText: (w) => { const s = w.state, a = s.pts[w.seat], b = s.pts[1 - w.seat], left = s.forfeit !== null && s.forfeit !== undefined; if (s.duo) return { title: left ? 'شکار نیمه‌تمام ماند' : 'با هم سیر شدید!', text: `${fa(a + b)} امتیاز مشترک: ${fa(s.n[w.seat])} شکار از تو، ${fa(s.n[1 - w.seat])} از رفیقت` }; return left ? null : { title: s.winner === 'draw' ? 'مساوی!' : s.winner === w.seat ? 'شام مال توست!' : 'شام مال حریف شد', text: `${fa(a)} به ${fa(b)}` }; },
	});
	ui.root.classList.add('sk-mx');
	const layer = ui.root.querySelector('[data-layer]'), kit = api._matchUI;
	// the shell treats the page as a match only while a duel or its sheet is open
	const hook = () => { if (!dead) api._matchUI = ui.mode || !layer.hidden ? kit : null; };
	const mo = new MutationObserver(() => {
		const top = layer.querySelector('.mxm-top');
		if (top && !ui.mode && !top.querySelector('.mxm-back')) top.insertAdjacentHTML('afterbegin', '<button type="button" class="mxm-back" data-sk-home><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg><span>منو</span></button>');
		hook();
	});
	mo.observe(layer, { childList: true, attributes: true, attributeFilter: ['hidden'] });
	const home = (e) => { if (e.target.closest('[data-sk-home]')) { kit.quit(); stop(); ui.hideLayer(); x.menu(); hook(); } };
	layer.addEventListener('click', home);
	const open = (go) => { stop(); x.clear(); ui.menu(); hook(); if (go) go(); };
	api._duel = { open: () => open(), create: () => open(kit.create), quick: () => open(kit.quick) };
	hook();

	function stop() { if (run) run.dead = true; run = V = bot = mode = null; if (end) end(); end = null; pages.hudOff(); pages.hush(); }
	const me = () => (mode === 'online' ? V.seat : 0);

	/* ---------- the state ---------- */
	function onStart(m) {
		stop();
		x.begin();
		hook();
		mode = m.type;
		if (mode === 'online') { lastV = 0; off = -Infinity; return onRoom(m.view); }
		const o = m.options || {}, B = BOTS[m.level] || BOTS.easy, kinds = unmask(+o.sky || save.mask), duo = +o.duo ? 1 : 0;
		P = [{ name: 'تو', av: playerAvatar('me', 34) }, { name: B.name, av: playerAvatar({ player: `sk-${m.level}`, avatar: { style: 'bot', hue: B.hue } }, 34) }];
		bot = createBot(B, kinds, duo);
		V = bot.V;
		play();
	}
	function onRoom(w) {
		const s = w.state;
		if (!s || !s.evs || w.v < lastV) return;
		lastV = w.v;
		off = Math.max(off, s.now - Date.now());
		const f = (seat) => w.players.find((q) => q.seat === seat) || { nick: 'حریف' };
		P = [0, 1].map((i) => { const q = f(i); return { name: q.nick, av: playerAvatar(q, 34), off: i !== w.seat && (!q.online || q.left) }; });
		const fresh = !V || V.m !== s.m;
		V = { ...s, seat: w.seat, evs: s.evs.map(([t, k, side], i) => ({ id: s.base + i, t: t / 1000, kind: SKY[k] || 'gold', side })) };
		if (fresh) play(); else run && run.sync();
	}

	/* ---------- the hunt ---------- */
	function play() {
		const mine = me(), hud = pages.hudOn('vs'), kinds = [...new Set(V.evs.map((e) => e.kind))], used = new Set(), local = new Set(), out = [], bad = [], shown = new Set();
		let next = 0, tick = 0, sent = 0, batch = Date.now() % 1e9, hearts = V.hearts, over = false, combo = 0, sending = false, clk = null, lateT = 0, note = false;
		const late = [], away = new Set(); // what the other one has hit and is still to be shown; what flew away from me and the server does not know yet
		scene.clear(); scene.setPlace(PACKS.find((p) => p.kinds.includes(kinds[V.m % kinds.length] === 'gold' ? kinds[0] : kinds[V.m % kinds.length]) || p.id === 'lake').id);
		scene.belly(0, 0); scene.belly(1, 0); bite = [0, 0];
		scene.warm(kinds, [0, 1]);
		api.warm(['twang', 'munch', 'wrong', 'quack', 'pop', 'paper', 'metal', 'stones', 'hurt']);
		const R = (run = { m: 'duel', seat: mine, get t() { return clock(); } });
		const real = () => (Date.now() + off - V.at) / 1000, clock = () => (mode === 'online' ? clk ?? real() : bot.t);
		const forks = createForks(api, hud.forks, save.arm), hold = (id) => { scene.arm(mine, id); };
		hold(save.arm); scene.arm(1 - mine, mode === 'ai' ? ARM_IDS[Math.floor(Math.random() * ARM_IDS.length)] : ARM_IDS[(V.arm || [])[1 - mine] || 0]);
		/** The hearts as they are now: what I lost myself is known here before the server says so. */
		const life = () => { let n = V.hearts; for (const id of away) if (V.got[id - V.base] === null) n--; return Math.max(0, n); };
		const lose = () => { const n = life(); if (V.duo && n < hearts) { api.sfx('hurt'); scene.say(v.W / 2, 110, 'در رفت!', '#ff9d9d', 1.2); scene.mood(0, 3); scene.mood(1, 3); } hearts = n; };
		const worth = (e) => (e.kind === 'gold' ? GOLD : THINGS[e.kind].pts);
		/** Server points plus what I have hit and the server does not know yet. */
		const pts = (i) => { let n = V.pts[i]; if (i === mine) { for (const id of local) { const e = V.evs[id - V.base]; if (e && V.got[id - V.base] === null) n += worth(e); } n += WRONG * bad.length; } return Math.max(0, n); };
		const bar = () => {
			api.setScore(V.duo ? pts(0) + pts(1) : pts(mine));
			const t = clock(), left = V.duo ? null : Math.max(0, Math.ceil(DUEL - Math.max(0, t))), side = (i) => `<span class="is-${i}${P[i].off ? ' is-off' : ''}">${P[i].av}<span><b>${esc(P[i].name)}</b>${V.duo ? `<i>${fa(V.n[i])} شکار</i>` : `<i>${fa(pts(i))}</i>`}</span></span>`;
			hud.html('vs', `${side(0)}<strong class="${left !== null && left <= 10 ? 'is-hot' : ''}">${V.duo ? `${fa(pts(0) + pts(1))}<small aria-label="${fa(life())} جان">${'♥'.repeat(life())}<u>${'♥'.repeat(HEARTS - life())}</u></small>` : `${fa(left)}<small>${note ? 'اینترنت کند است' : 'ثانیه'}</small>`}</strong>${side(1)}`);
		};
		const goal = `<div class="sk-talk__in"><p class="sk-talk__no">${V.duo ? 'همکاری' : 'رقابتی، ۷۵ ثانیه'}</p><p class="sk-colour is-${mine}">تو <b>${mine ? 'قرمزها' : 'آبی‌ها'}</b> را بزن!</p><p class="sk-tip">${mine ? 'آبی' : 'قرمز'} بزنی، ۶۰ امتیاز کم می‌شود. غاز طلایی مال هر دوست.</p></div>`;
		if (clock() < 0) { pages.talk.innerHTML = goal; pages.talk.hidden = false; }
		bar();
		api.hud({ level: V.duo ? 'همکاری' : 'رقابتی', levelLabel: 'دونفره', lives: null, extra: null });

		const flush = async () => {
			if (mode !== 'online' || sending || (!out.length && !bad.length)) return;
			sending = true;
			const h = out.splice(0, 24), w = bad.slice(0, 12), room = ui.room, k = ++batch;
			for (let i = 0; i < 8 && room && ui.room === room && !R.dead; i++) {
				let res = null;
				try { res = await room.move({ a: 'hit', h, w, k, g: ARM_IDS.indexOf(forks.id) }); } catch (e) { room.fails++; }
				if ((res && res.ok) || (res && res.code && !['busy', 'rate'].includes(res.code))) break;
				await new Promise((r) => setTimeout(r, 160 + i * 200));
			}
			bad.splice(0, w.length);
			sending = false;
		};
		const finish = () => {
			over = true;
			const won = V.duo || V.winner === mine;
			if (V.winner !== 'draw' && !V.duo) { scene.mood(V.winner, 4, 30); scene.mood(1 - V.winner, 3, 30); } else { scene.mood(0, 4, 30); scene.mood(1, 4, 30); }
			api.sfx('bell'); setTimeout(() => R.dead || api.sfx(won ? 'level' : 'over'), 900);
			if (V.winner === mine && !V.duo) api.unlock('duel');
			if (V.duo && V.pts[0] + V.pts[1] >= 10000) api.unlock('friends');
			bar();
			if (end) { const f = end; end = null; setTimeout(f, 1200); }
			if (mode === 'ai') { const V0 = V, s = V0.duo ? V0.pts[0] + V0.pts[1] : V0.pts[0]; setTimeout(() => { if (R.dead) return; const r = V0.duo ? 'win' : V0.winner === 0 ? 'win' : V0.winner === 'draw' ? 'draw' : 'loss'; api.over({ score: Math.round(s / (V0.duo ? 2 : 1)), meta: { result: r, summary: V0.duo ? `با ${P[1].name} ${fa(s)} امتیاز گرفتید` : `${{ win: 'شام مال توست!', draw: 'مساوی شدید.', loss: 'شام مال ربات شد.' }[r]} ${fa(V0.pts[0])} به ${fa(V0.pts[1])}` } }); }, 1500); }
			return won;
		};
		Object.assign(R, {
			step(dt) {
				if (mode === 'ai') bot.step(dt);
				if (!V || R.dead) return 0;
				// the clock of the server, but never in jumps: a small error is taken away bit by bit
				if (mode === 'online') { const want = real(); clk = clk === null || Math.abs(want - clk) > 1 ? want : clk + dt + Math.max(-dt * 0.1, Math.min(dt * 0.1, want - clk - dt)); }
				// the hits of the other one come in bundles; they are shown one after the other
				if (late.length && (lateT -= dt) <= 0) { const id = late.shift(), e = scene.things.find((q) => q.id === id); if (e) { const wx = e.x * v.W, g = 1 - mine; lateT = Math.max(0.07, Math.min(0.2, 0.42 / (late.length + 1))); scene.shoot(g, wx, e.y); scene.burst(e, g); scene.after(() => heard(api, e)); scene.say(wx, e.y - 14, `+${fa(worth(e))}`, g ? '#ffb3bb' : '#b8d8ff', 0.85); } }
				const t = clock();
				if (t >= 0 && !pages.talk.hidden) { pages.hush(); if (t < 1) api.sfx('bell'); }
				forks.step(dt);
				// what comes now (a page that was asleep skips what is long gone)
				while (next < V.base + V.evs.length) {
					const e = V.evs[next - V.base];
					if (!e) { next = Math.max(next + 1, V.base); continue; }
					if (e.t > t) break;
					next++;
					if (V.got[e.id - V.base] !== null || used.has(e.id)) continue;
					const k = duelPace(e.t), a = t - e.t;
					if (a < make(e, V.m, k).life) scene.spawn(e, V.m, k, a);
				}
				if ((tick += dt) > 0.2) { tick = 0; note = mode === 'online' && !!ui.room && ui.room.heard > 0 && performance.now() - ui.room.heard > 3500; bar(); if (performance.now() - sent > 200) { sent = performance.now(); flush(); } }
				if (V.over && !over) finish();
				return t;
			},
			sync() {
				if (R.dead) return;
				// what the other one has shot since the last look
				for (const e of scene.things) if (V.got[e.id - V.base] === 1 - mine && !shown.has(e.id)) { shown.add(e.id); late.push(e.id); }
				for (const id of local) if (V.got[id - V.base] === 1 - mine && !shown.has(id)) { shown.add(id); scene.say(v.W / 2, 150, 'غاز طلایی را او زودتر زد!', '#ff9d9d', 1.1); }
				if (mode === 'online' && V.arm) scene.arm(1 - mine, ARM_IDS[V.arm[1 - mine]] || 'sling');
				lose();
				bar();
			},
			press(px, py) {
				if (over || V.over || clock() < 0) return;
				if (!forks.take()) { api.sfx('click'); return; }
				const G = forks.gear;
				scene.shoot(mine, px, py); api.sfx(bang(forks.id, mine));
				const near = (api.touch ? 12 * v.u : 4) + G.reach, all = scene.under(px, py, near).filter((e) => !shown.has(e.id)), hit = (G.wide ? scene.under(px, py, near + G.wide * v.ts) : all).filter((e) => (e.side === mine || e.side === 2) && !shown.has(e.id)).slice(0, G.many), foe = all[0];
				if (hit.length) for (const good of hit) {
					forks.back(); combo++;
					used.add(good.id); local.add(good.id);
					scene.burst(good, mine); scene.after(() => heard(api, good));
					scene.say(good.x * v.W, good.y - 16, `+${fa(worth(good))}`, good.kind === 'gold' ? '#ffd23f' : '#fff4d0');
					if (combo % 5 === 0) scene.say(v.W / 2, 150, `${fa(combo)} تا پشت هم!`, '#ffd23f', 1.2);
					if (mode === 'ai') bot.hit(good.id, 0); else out.push(good.id);
				} else if (foe) {
					combo = 0; api.sfx('wrong'); scene.mood(mine, 3);
					scene.say(px, py - 18, `مال ${mine ? 'آبیه' : 'قرمزه'}! −۶۰`, '#ff9d9d', 1.05);
					if (mode === 'ai') bot.wrong(0); else bad.push(foe.id);
				} else combo = 0;
				bar();
			},
			forks, arm: hold,
			gone(e) { if (mode === 'ai') bot.gone(e); else if (V.duo && e.side === mine && !used.has(e.id)) { away.add(e.id); lose(); bar(); } },
			foe: (e) => e.side === 1 - mine,
			bite(i) { api.sfx('munch'); scene.belly(i, ++bite[i] / (V.duo ? 14 : 9)); },
			save: () => null,
		});
		x.run(R);
	}

	/* ---------- the robot keeps the state the server would keep ---------- */
	function createBot(B, kinds, duo) {
		const R = rng((Math.random() * 1e9) | 0), plan = [];
		const S = { m: 1, seat: 0, duo, base: 0, evs: [], got: [], pts: [0, 0], n: [0, 0], bad: [0, 0], hearts: HEARTS, winner: null, over: false, forfeit: null };
		let made = 0, t = -INTRO / 1000;
		const more = (sec) => { for (const e of duelPart(R, made, sec, kinds, !!duo)) { const id = S.evs.length; S.evs.push({ ...e, id }); S.got.push(null); if (e.side !== 0 && R() < (e.side === 2 ? B.hit * 0.45 : B.hit)) plan.push({ id, at: e.t + 0.8 + R() * 1.6 * B.slow }); else if (e.side === 0 && R() < B.slip) plan.push({ id, at: e.t + 1.4, slip: true }); } made += sec; plan.sort((a, b) => a.at - b.at); };
		more(duo ? BLOCK * 2 : DUEL);
		const close = () => { S.over = true; S.winner = duo ? 'draw' : S.pts[0] === S.pts[1] ? 'draw' : S.pts[0] > S.pts[1] ? 0 : 1; };
		return {
			V: S, get t() { return t; },
			step(dt) {
				t += dt;
				if (S.over) return;
				if (duo && t > made - BLOCK) more(BLOCK);
				while (plan.length && plan[0].at <= t) {
					const p = plan.shift(), e = scene.things.find((q) => q.id === p.id);
					if (!e || S.got[p.id] !== null) continue;
					if (p.slip) { scene.shoot(1, e.x * v.W, e.y); scene.say(e.x * v.W, e.y - 16, '−۶۰', '#ff9d9d', 0.8); scene.mood(1, 3); S.pts[1] = Math.max(0, S.pts[1] + WRONG); S.bad[1]++; } else { S.got[p.id] = 1; S.pts[1] += e.kind === 'gold' ? GOLD : THINGS[e.kind].pts; S.n[1]++; run.sync(); }
				}
				if (!duo && t >= DUEL) close();
			},
			hit(id, seat) { if (S.got[id] !== null) return; S.got[id] = seat; S.pts[seat] += S.evs[id].kind === 'gold' ? GOLD : THINGS[S.evs[id].kind].pts; S.n[seat]++; },
			wrong(seat) { S.pts[seat] = Math.max(0, S.pts[seat] + WRONG); S.bad[seat]++; },
			gone(e) { if (!duo || S.over || e.side === 2 || S.got[e.id] !== null) return; S.got[e.id] = -1; S.hearts--; run.sync(); if (S.hearts <= 0) close(); },
		};
	}

	return {
		ui, get on() { return !!ui.mode; }, get V() { return V; }, held: () => ui.layerOpen, get mode() { return mode; },
		open: () => open(),
		start(opts) { x.begin(); ui.start(opts); hook(); },
		quit() { if (ui.mode) ui.menu(); ui.hideLayer(); stop(); hook(); },
		destroy() { dead = true; stop(); layer.removeEventListener('click', home); mo.disconnect(); ui.destroy(); if (api._matchUI === kit) api._matchUI = null; },
	};
}
