/**
 * «بدلکار» — the duel on the page: sheet and rooms from lib/match.js, the robot from duel.js, the picture from cut-scene.js.
 * Both play the same scene at the same time (3 takes, 75 s); then both best takes are shown together, and the better one wins it.
 */
import { createMatchUI, playerAvatar } from '../../lib/match.js';
import { fa, esc, listeners } from '../../lib/util.js';
import { createBot, BOTS, TRIES, GRACE } from './duel.js';

const BACK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

/** x: { menu, begin(), place(scene, left, top, sec), watch(scene, takes, done), idle(text), actor() } of cut-scene.js */
export function createVersus(stage, k, x) {
	const api = k.api, L = listeners();
	let V = null, P = null, bot = null, mode = null, level = 'easy', key = '', shown = '', loop = 0, T = 0, lastP = 0, off = 0, lastV = 0, match = 0, lastTick = 0, sending = false, sent = 0, asked = '', end = null, dead = false, html = '', card = '';

	const ui = createMatchUI(stage, api, {
		ai: Object.entries(BOTS).map(([id, b]) => ({ id, label: b.name, hint: b.hint })),
		online: true,
		note: 'هر دو یک صحنه، سه برداشت، ۷۵ ثانیه. بعد هر دو پرش را با هم می‌بینید.',
		summary: () => (V ? `دوئل، صحنهٔ ${fa(V.round + 1)} از ${fa(3)}` : ''),
		onStart, onRoomState: (v) => mode === 'online' && onRoom(v), onMenu: () => { stop(); x.menu(); },
		// the result waits until both have seen the last scene
		onRoundResolved: (v) => new Promise((ok) => { const f = v.state.forfeit; if (f !== null && f !== undefined) ok(); else if (card) setTimeout(ok, 2600); else end = ok; }), resultCap: 26000,
		resultText: (v) => { const s = v.state, m = v.seat; return s.forfeit !== null && s.forfeit !== undefined ? null : { title: s.winner === 'draw' ? 'هیچ‌کس نیفتاد. یا هر دو!' : s.winner === m ? 'نقش اول مال تو شد!' : 'این نقش به حریف رسید', text: `صحنه‌ها: تو ${fa(s.wins[m])}، حریف ${fa(s.wins[1 - m])}` }; },
	});
	ui.root.classList.add('bd-mx');
	const layer = ui.root.querySelector('[data-layer]'), kit = api._matchUI;
	/** The shell treats the page as a match only while a duel (or its sheet) is open; the films keep their own ways. */
	const hook = () => { if (!dead) api._matchUI = ui.mode || !layer.hidden ? kit : null; };
	const mo = new MutationObserver(() => {
		const top = layer.querySelector('.mxm-top');
		if (top && !ui.mode && !top.querySelector('.mxm-back')) top.insertAdjacentHTML('afterbegin', `<button type="button" class="mxm-back" data-bd-home>${BACK}<span>فیلم‌ها</span></button>`);
		hook();
	});
	mo.observe(layer, { childList: true, attributes: true, attributeFilter: ['hidden'] });
	L.on(layer, 'click', (e) => { if (e.target.closest('[data-bd-home]')) { kit.quit(); stop(); x.menu(); hook(); } });
	const open = (go) => { stop(); ui.menu(); hook(); if (go) go(); };
	api._duel = { open: () => open(), create: () => open(kit.create), quick: () => open(kit.quick) }; // «ساخت اتاق» / «حریف پیدا کن» of the hub
	hook();

	const held = () => !api.running || document.hidden || ui.layerOpen;
	const now = () => (mode === 'online' ? Date.now() + off : T + (held() ? 0 : Math.min(1500, performance.now() - lastP)));
	const left = () => (V.until - now()) / 1000;
	function stop() {
		clearInterval(loop);
		loop = 0;
		V = bot = mode = null;
		key = shown = card = html = '';
		if (end) end();
		end = null;
	}
	function onStart(m) {
		stop();
		x.begin();
		hook();
		mode = m.type;
		T = 0;
		lastP = performance.now();
		loop = setInterval(tick, 200);
		if (mode === 'online') { lastV = 0; match = 0; off = -Infinity; return onRoom(m.view); }
		level = BOTS[m.level] ? m.level : 'easy';
		P = [{ name: 'تو', av: playerAvatar('me', 34) }, { name: BOTS[level].name, av: playerAvatar({ player: `bd-${level}`, avatar: { style: 'bot', hue: BOTS[level].hue } }, 34) }];
		bot = createBot(level, now, onBot);
		return onBot();
	}
	const onBot = () => { if (dead || mode !== 'ai' || !bot) return; V = bot.view(); paint(); };
	function onRoom(v) {
		const s = v.state;
		if (!s || !s.phase || v.v < lastV) return;
		lastV = v.v;
		off = Math.max(off, s.now - Date.now());
		const f = (seat) => v.players.find((q) => q.seat === seat) || { nick: 'حریف' }, a = f(v.seat), b = f(1 - v.seat), sw = (l) => (l ? [l[v.seat], l[1 - v.seat]] : l), side = (q) => (q === null || q === undefined || q === 'draw' ? q : Number(q) === v.seat ? 0 : 1);
		P = [{ name: a.nick, av: playerAvatar(a, 34) }, { name: b.nick, av: playerAvatar(b, 34), off: !b.online || b.left }];
		V = { ...s, ready: sw(s.ready), n: sw(s.n), landed: sw(s.landed), wins: sw(s.wins), winner: side(s.winner), forfeit: side(s.forfeit), hist: s.hist.map((q) => ({ c: q.c, b: sw(q.b), w: side(q.w) })) };
		if (V.m !== match) { match = V.m; key = shown = card = ''; }
		paint();
	}
	/** Takes and «next» are repeated until the server has them. */
	let line = Promise.resolve();
	const send = (m) => (line = line.then(() => push(m), () => push(m))); // one after the other: «done» must not overtake a take
	async function push(m) {
		if (mode === 'ai') return bot && bot.move(m);
		const room = ui.room;
		for (let i = 0; i < 8; i++) {
			if (dead || !room || ui.room !== room || mode !== 'online') return false;
			let res = null;
			try { res = await room.move(m); } catch (e) { room.fails++; }
			if (res && res.ok) return true;
			if (res && res.code && !['busy', 'rate'].includes(res.code)) return false; // stale or over: the poll brings the truth
			await new Promise((r) => setTimeout(r, res && res.code === 'busy' ? 180 : 500 + i * 300));
		}
		return false;
	}
	const done = () => { const id = `${V.m}:${V.round}:done`; if (asked === id || V.phase !== 'shoot' || V.ready[0]) return; asked = id; send({ a: 'done', r: V.round }); };

	function paint() {
		if (!V) return;
		const id = `${V.m}:${V.round}`;
		if (V.phase === 'show' || V.over) return show();
		if (key !== id) {
			key = id;
			card = html = '';
			sent = V.n[0];
			x.place(V.scene, TRIES - V.n[0], V.mine, Math.max(0.3, (V.at - now()) / 1000));
			if (V.ready[0]) x.idle(''); // came back to a scene that is already done
		}
		bar();
	}
	/** Names, scenes won, takes of both, and the clock. */
	function bar() {
		const el = k.ui.querySelector('.bd__vs');
		if (!el || !V) return;
		const last = V.hist[V.hist.length - 1], wins = V.wins.map((w, i) => w - ((V.phase === 'show' || V.over) && !card && last && last.w === i ? 1 : 0)); // no word before the pictures
		const t = V.phase === 'shoot' ? Math.max(0, Math.min(75, Math.ceil(left()))) : null, side = (i) => `<span class="${i ? 'is-it' : 'is-me'}${P[i].off ? ' is-off' : ''}">${P[i].av}<span><b>${esc(P[i].name)}</b><i aria-label="${fa(TRIES - V.n[i])} برداشت مانده">${V.phase === 'shoot' ? Array.from({ length: TRIES }, (_, q) => `<u${q < V.n[i] ? ' class="is-gone"' : ''}></u>`).join('') + (V.landed[i] ? '<em>فرود آمد</em>' : '') : ''}</i></span></span>`;
		const now0 = `${side(0)}<strong class="${t !== null && t <= 10 ? 'is-hot' : ''}"><small>${fa(wins[0])} : ${fa(wins[1])}</small>${t === null ? '' : fa(t)}</strong>${side(1)}`;
		if (now0 !== html) el.innerHTML = html = now0;
	}
	function show() {
		const h = V.hist[V.hist.length - 1], id = `${V.m}:${V.hist.length}`;
		if (V.forfeit !== null && V.forfeit !== undefined) { shown = id; card = ''; x.idle(null); if (end) end(); return; }
		if (shown === id) return card && result(h);
		shown = id;
		key = card = html = '';
		const takes = h.b.map((b, i) => b && { ...b, name: P[i].name }).filter(Boolean), then = () => { if (shown !== id || !V) return; card = id; bar(); result(h, true); };
		if (takes.length) x.watch(h.c, takes, then); else then();
		bar();
	}
	/** The card under the picture: who won this scene. */
	function result(h, fresh) {
		const won = h.w === 0, sec = Math.max(0, Math.ceil(left())), wait = V.ready[0] && !V.over, line = (i) => `<li class="${h.w === i ? 'is-win' : ''}">${P[i].av}<b>${esc(P[i].name)}</b><i>${h.b[i] ? '★'.repeat(h.b[i].s) || 'افتاد' : 'نپرید'}</i><strong>${fa(h.b[i] ? h.b[i].p : 0)}</strong></li>`;
		const btn = V.over ? (mode === 'ai' ? `<button type="button" class="cn__go" data-vs="submit">ثبت ${fa(points())} امتیاز و ادامه</button>` : '') : `<button type="button" class="cn__go" data-vs="next"${wait ? ' disabled' : ''}>${wait ? 'منتظر حریف…' : 'صحنهٔ بعد'}${mode === 'online' ? ` (${fa(sec)})` : ''}</button>`;
		x.card(`<h3>${V.over ? (V.winner === 'draw' ? 'دوئل مساوی شد' : V.winner === 0 ? 'دوئل را بردی!' : 'این دوئل را باختی') : h.w === null ? 'مساوی!' : won ? 'این صحنه مال تو شد!' : `این صحنه را ${esc(P[1].name)} برد`}</h3><ul>${line(0)}${line(1)}</ul>${btn}`);
		if (!fresh) return;
		k.fx(won ? 'ovation' : h.w === 1 ? 'thud' : 'applause');
		if (!V.over) return;
		if (V.winner === 0) k.unlock('duel');
		if (end) { const f = end; end = null; setTimeout(f, 2600); }
	}
	const points = () => Math.round(V.hist.reduce((n, h) => n + (h.b[0] ? h.b[0].p : 0), 0) * BOTS[level].x) + (V.winner === 0 ? 1000 : 0);
	L.on(k.ui, 'click', (e) => {
		const b = e.target.closest('[data-vs]');
		if (!b || b.disabled || !V) return;
		k.fx('click');
		if (b.dataset.vs === 'next') { b.disabled = true; send({ a: 'next', r: V.round }); } else {
			const r = V.winner === 0 ? 'win' : V.winner === 'draw' ? 'draw' : 'loss', p = points();
			b.disabled = true;
			stop();
			k.score = p;
			k.end(r === 'win', { win: 'نقش اول مال تو شد!', draw: 'دوئل مساوی شد.', loss: 'این نقش به ربات رسید.' }[r], { result: r });
		}
	});

	function tick() {
		const p = performance.now();
		if (!held()) T += Math.min(1500, p - lastP);
		lastP = p;
		if (!V || (mode === 'ai' && held())) return;
		if (mode === 'ai') bot.step();
		if (!V) return;
		bar();
		if (card) result(V.hist[V.hist.length - 1]);
		if (V.phase === 'shoot' && !V.over && left() <= 0 && !x.busy()) { x.idle('وقت تمام شد!'); done(); }
		if (mode !== 'online' || !ui.room || !ui.room.view) return;
		const o = ui.room.view.players.find((q) => q.seat !== ui.room.view.seat);
		if (o && P[1]) P[1].off = !o.online || o.left;
		// deadlines are applied by whoever is awake (seat 1 a little later, so they rarely collide)
		const due = V.phase === 'shoot' ? V.until + GRACE + 100 : V.until + 100;
		if (!V.over && now() > due + ui.room.view.seat * 500 && p - lastTick > 1500 && !sending) {
			lastTick = p;
			sending = true;
			ui.room.move({ a: 'tick' }).catch(() => {}).then(() => (sending = false));
		}
	}
	return {
		ui, open: () => open(),
		get on() { return !!ui.mode; },
		get V() { return V; },
		get bot() { return bot; }, // for the QC tests
		get rival() { return P ? P[1].name : ''; },
		held: () => ui.layerOpen,
		/** One of my takes is over. */
		took(t) { if (!V || V.phase !== 'shoot') return; send({ a: 'take', r: V.round, k: sent++, ...t }); },
		done,
		time: () => (V ? left() : 0),
		start(opts) { x.begin(); ui.start(opts); hook(); },
		/** Back to the films, whatever was open. */
		quit() { if (ui.mode) ui.menu(); ui.hideLayer(); stop(); hook(); },
		stop,
		destroy() { dead = true; stop(); L.off(); mo.disconnect(); ui.destroy(); },
	};
}
