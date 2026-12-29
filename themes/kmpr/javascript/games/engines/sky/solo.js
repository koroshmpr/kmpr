/** «گشنه‌سواران» — one player: the 36 levels and the free game. A run is { step(dt) → its clock, press(x, y), gone(e) } for scene.js. */
import { ARMS, bang } from './arms.js';
import { BOSS, HEARTS, SKY, THINGS, WAVE, endless, level, PACKS, paceAt, starsOf } from './rules.js';
import { ENDS, GLAD, SAD } from './story.js';
import { fa, pick } from '../../lib/util.js';

const VOICE = { goose: 'honk', Goose: 'honk', gold: 'honk', crow: 'caw', magpie: 'caw', Crow: 'caw', parrot: 'squawk' }; // who cries in its own way
const SOUND = { bird: 'quack', pop: 'pop', paper: 'paper', metal: 'metal', stone: 'stones' };
export const heard = (api, e) => api.sfx(VOICE[e.kind] || SOUND[e.T.hear] || 'pop');
const CALL = { 5: 'پنج‌تا پشت هم!', 10: 'ده‌تا! چشم عقاب', 15: 'پانزده‌تا! چه دستی', 20: 'بیست‌تا! افسانه‌ای' };

/** The magazine: with most arms a hit gives the shot back; an empty one needs a moment. show(left, waiting, gear id). */
export function createForks(api, show, id) {
	let G = ARMS[id], n = G.shots, wait = 0;
	const tell = () => show(n, wait > 0, id);
	tell();
	return {
		get n() { return n; }, get gear() { return G; }, get id() { return id; },
		/** Another one in the hands: it has to be loaded first. */
		set(to) { if (to === id) return; id = to; G = ARMS[id]; n = 0; wait = 0.45; tell(); },
		step(dt) { if (wait > 0 && (wait -= dt) <= 0) { n = G.shots; api.sfx(G.load || 'flip'); tell(); } },
		take() { if (!n) return false; n--; if (!n) wait = G.reload; tell(); return true; },
		back() { if (!G.back) return; if (wait > 0) { wait = 0; n = 0; } n = Math.min(G.shots, n + 1); tell(); },
	};
}

export function createSolo(api, scene, pages, save, done) {
	const v = scene.v;
	/** What both games do with a shot; `R` = the run. */
	const fire = (R, x, y) => {
		const who = x < v.W / 2 ? 0 : 1, G = R.forks.gear;
		if (!R.forks.take()) { api.sfx('click'); scene.mood(who, 3, 0.4); return; }
		scene.shoot(who, x, y);
		api.sfx(bang(R.forks.id, who));
		const near = (api.touch ? 12 * v.u : 4) + G.reach, all = scene.under(x, y, near), good = (G.wide ? scene.under(x, y, near + G.wide * v.ts) : all).filter((e) => !e.T.friend).slice(0, G.many);
		if (!good.length) {
			if (all[0]) { const e = all[0]; scene.burst(e, who, false); scene.mood(0, 3); scene.mood(1, 3); scene.after(() => api.sfx('wrong')); scene.say(x, y - 20, e.kind === 'bird' ? 'رفیقمون بود!' : 'لک‌لک رو نه!', '#ff9d9d'); R.friend(e); } else { R.miss(x, y); }
			R.combo = 0;
			return;
		}
		R.forks.back();
		let down = 0;
		for (const e of good) {
			e.hp -= G.dmg;
			if (e.hp > 0) { scene.crack(e); scene.after(() => api.sfx('hit')); continue; }
			down++;
			scene.burst(e, who);
			scene.after(() => heard(api, e));
			R.hit(e, who);
		}
		if (down) { R.combo++; R.top = Math.max(R.top, R.combo); if (CALL[R.combo]) scene.say(v.W / 2, 150, CALL[R.combo], '#ffd23f', 1.35); if (R.combo === 10) api.unlock('perfect_round'); }
		if (down > 1) { scene.say(x, y - 44, 'دو تا با یک تیر!', '#9df0cf', 1.1); api.unlock('double'); }
	};
	const points = (e, k = 1) => Math.round((e.T.pts * (e.mini ? 1.5 : 1) * (e.full > 1 && !e.T.hp ? 1.5 : 1) * k) / 5) * 5;
	const claps = (e) => { if (e.kind === 'gold') { api.unlock('golden'); scene.after(() => api.sfx('coin')); } api.unlock('first'); };

	function playLevel(n) {
		const L = level(n), hud = pages.hudOn('level');
		let i = 0, t = 0, score = 0, hits = 0, over = 0, bites = 0;
		scene.clear(); scene.setPlace(L.pack.id); scene.mist = 0;
		scene.warm(L.evs.map((e) => e.kind));
		api.warm(['twang', 'munch', 'wrong', 'hit', ...new Set(L.evs.map((e) => SOUND[THINGS[e.kind].hear]))]);
		api.setScore(0); api.hud({ level: pages.nameOf(n), levelLabel: 'مرحله', lives: null, extra: null });
		scene.belly(0, 0); scene.belly(1, 0); scene.arm(0, save.arm); scene.arm(1, save.arm);
		let talk = pages.speak(L);
		const R = { m: 'level', n, L, combo: 0, top: 0, forks: createForks(api, hud.forks, save.arm), get t() { return t; }, get hits() { return hits; } };
		const bar = () => { hud.fill(Math.min(1, hits / L.good)); hud.text('count', `${fa(hits)} از ${fa(L.need)}`); [L.need, L.two, L.three].forEach((x, j) => hud.mark(j + 1, (100 * x) / L.good, hits >= x)); };
		bar();
		const end = () => {
			over = 9;
			const st = starsOf(L, hits), won = st > 0, had = save.arms.length, fresh = won ? save.win(n, st, score) : [], arm = save.arms.length > had ? save.arm : null;
			if (won) { if (L.boss) api.unlock('round5'); if (st === 3 && hits >= L.good) api.unlock('clean'); if (save.opened.length === SKY.length) api.unlock('sky'); if (n === 35) api.unlock('end'); }
			for (const r of [0, 1]) scene.mood(r, won ? 4 : 3, 30);
			if (won) setTimeout(() => api.sfx('burp'), 260);
			setTimeout(() => api.sfx(won ? (L.boss ? 'end' : 'level') : 'over'), won ? 750 : 150);
			setTimeout(() => done(R, () => { pages.hudOff(); pages.card(L, { stars: st, hits, score, fresh, arm, who: n % 2, line: won ? (L.boss ? ENDS[L.c] : pick(GLAD)) : pick(SAD) }); }), 700);
		};
		Object.assign(R, {
			step(dt) {
				if (talk > 0) { if ((talk -= dt) <= 0) pages.hush(); return t; }
				t += dt; R.forks.step(dt);
				while (i < L.evs.length && L.evs[i].t <= t) { const e = L.evs[i++]; scene.spawn(e, L.seed, L.pace, t - e.t); }
				if (L.mist) scene.mist = Math.min(1, t / 3) * (over ? 0 : 0.92);
				if (!over && i >= L.evs.length && !scene.things.some((e) => !e.T.friend)) over = 0.001;
				if (over && over < 1 && (over += dt) >= 1) end();
				return t;
			},
			press(x, y) { if (talk > 0) { talk = 0.0001; return; } if (!over) fire(R, x, y); },
			hit(e) { const p = points(e, 1 + Math.min(10, R.combo) * 0.05); const was = hits, boss = e.T.move === 'boss'; score += p; hits += boss ? BOSS : 1; claps(e); api.setScore(score); scene.say(e.x * v.W, e.y - 16, `+${fa(p)}`, e.kind === 'gold' ? '#ffd23f' : '#fff4d0', boss ? 1.7 : 1); bar(); if (was < L.need && hits >= L.need) { scene.say(v.W / 2, 190, 'سیر شدیم! باز هم بزن', '#9df0cf', 1.2); api.sfx('coin'); } },
			friend() { hits = Math.max(0, hits - 1); bar(); }, miss() {},
			bite() { bites++; api.sfx('munch'); const b = Math.min(4, (4 * bites) / Math.max(1, L.three)); scene.belly(0, b); scene.belly(1, b); },
			gone(e) { if (!e.T.friend && !over) R.combo = 0; },
			save: () => (over ? null : { v: 2, m: 'level', n }),
		});
		return R;
	}

	function playFree(old) {
		const kinds = old ? old.kinds.filter((k) => SKY.includes(k)) : save.sky, seed = old ? old.seed : (Math.random() * 1e9) | 0, gen = endless(seed, kinds), hud = pages.hudOn('free');
		let t = old ? old.t : -0.6, score = old ? old.score : 0, hits = old ? old.hits : 0, hearts = old ? old.hearts : HEARTS, ev = gen.next(), over = 0, wave = 0, bites = 0;
		while (ev.t < t) ev = gen.next();
		scene.clear(); const mine = pick(kinds); scene.setPlace(PACKS.find((p) => p.kinds.includes(mine)).id);
		scene.warm([...kinds, 'gold', 'bird', 'stork']); api.warm(['twang', 'munch', 'wrong', 'hit', 'quack', 'pop', 'paper', 'metal', 'stones']);
		scene.arm(0, save.arm); scene.arm(1, save.arm);
		const R = { m: 'free', combo: 0, top: old ? old.top : 0, forks: createForks(api, hud.forks, save.arm), get t() { return t; }, get hearts() { return hearts; } };
		const bar = () => { api.setScore(score); api.hud({ level: Math.max(1, wave), levelLabel: 'موج', lives: hearts, extra: null }); hud.text('count', `موج ${fa(Math.max(1, wave))}`); const m = mult(); hud.text('combo', m > 1 ? `×${fa(m)}` : ''); };
		const mult = () => Math.min(3, 1 + Math.floor(R.combo / 6) * 0.5);
		bar();
		Object.assign(R, {
			step(dt) {
				t += dt; R.forks.step(dt);
				const w = 1 + Math.floor(Math.max(0, t) / WAVE);
				if (w !== wave) { wave = w; bar(); if (w > 1) { scene.say(v.W / 2, 130, `موج ${fa(w)}`, '#ffd23f', 1.7); api.sfx('bell'); } if (w === 6) api.unlock('wave6'); }
				while (!over && ev.t <= t) { scene.spawn(ev, seed, paceAt(ev.t), t - ev.t); ev = gen.next(); }
				if (over && over < 1 && (over += dt) >= 1) {
					over = 9;
					save.free(score);
					done(R, () => api.over({ score, meta: { summary: `${fa(hits)} شکار تا موج ${fa(wave)}، بهترین ردیف ${fa(R.top)}` } }));
				}
				return t;
			},
			press(x, y) { if (!over) fire(R, x, y); if (!over) bar(); },
			hit(e) { const p = points(e, mult()); score += p; hits++; claps(e); scene.say(e.x * v.W, e.y - 16, `+${fa(p)}`, e.kind === 'gold' ? '#ffd23f' : '#fff4d0'); if (score >= 10000) api.unlock('s10k'); if (score >= 40000) api.unlock('s40k'); },
			friend(e) { score = Math.max(0, score + e.T.pts); }, miss(x, y) { if (score > 0) { score = Math.max(0, score - 10); scene.say(x, y, '−۱۰', '#ffb3a8', 0.85); } },
			bite() { bites++; api.sfx('munch'); const b = Math.min(4, bites / 12); scene.belly(0, b); scene.belly(1, b); },
			gone(e) {
				if (e.T.friend || e.kind === 'gold' || over) return;
				R.combo = 0; hearts--; api.sfx('hurt');
				scene.say(e.x * v.W, 70, 'در رفت!', '#ff9d9d'); scene.mood(0, 3); scene.mood(1, 3);
				if (hearts <= 0) { over = 0.001; scene.mood(0, 3, 9); scene.mood(1, 3, 9); }
				bar();
			},
			save: () => (over ? null : { v: 2, m: 'free', kinds, seed, t, score, hits, hearts, top: R.top }),
		});
		return R;
	}

	/** Behind the menu: a quiet evening in the place where the player is. */
	function idle(place) {
		const gen = endless(7, PACKS.find((p) => p.id === place).kinds);
		let t = 0, ev = gen.next();
		scene.clear(); scene.setPlace(place); scene.belly(0, 1); scene.belly(1, 1);
		return { m: 'menu', step(dt) { t += dt; while (ev.t <= t) { if (!THINGS[ev.kind].friend && scene.things.length < 5) scene.spawn(ev, 7, 1, t - ev.t); ev = gen.next(); } return t; }, press() {}, gone() {}, save: () => null };
	}
	return { playLevel, playFree, idle };
}
