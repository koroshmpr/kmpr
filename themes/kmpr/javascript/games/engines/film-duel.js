/**
 * «دوئل فیلم» — a two-player film quiz: 3 rounds, one topic per round, four options, 15 s per question.
 * Winner = more right answers; tie → less total time. The speed bonus only feeds the leaderboard score.
 *
 * Modes
 *  - online: both players answer the same questions at the same time. Rules, timing and answers live in
 *    inc/games-film-duel.php; this file only draws the seat's view (norm() turns it into «0 = me, 1 = opponent»).
 *  - ai: createBot() mimics the server and returns the very same view shape, so one renderer serves both.
 *  - local: one phone, passed after every question; each player gets different questions of equal difficulty.
 * Questions for ai/local come from GET kmpr/v1/games/film-duel/deck, one topic at a time.
 *
 * Time: online = server clock (offset estimated from view.now), ai/local = a virtual clock that stops while the
 * menu is open, the tab is hidden or the shell is paused. A single 100 ms interval drives everything.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { achIcon } from '../lib/ach-icons.js';
import { fa, faDec, esc, listeners, shuffle, pick } from '../lib/util.js';

export const achievements = CATALOG['film-duel'].achievements;

const ROUNDS = 3;
const PER = 5; // questions per round (online / bot)
const PAIRS = 4; // question pairs per round (side by side)
const Q_MS = 15000;
const REVEAL = 1500;
const INTRO = 3000;
const LEVELS = ['', 'آسان', 'متوسط', 'سخت'];
const BOTS = {
	easy: { p: [0.62, 0.42, 0.25], t: [5200, 11500], x: 1, name: 'ربات تازه‌کار', hue: 172 },
	medium: { p: [0.82, 0.62, 0.42], t: [3600, 9000], x: 1.5, name: 'ربات سینمارو', hue: 265 },
	hard: { p: [0.94, 0.82, 0.64], t: [2200, 6200], x: 2, name: 'ربات منتقد', hue: 340 },
};

/* slugs = "topics" in inc/data/film-duel.json.php (checked by film-duel.test.js --bank) */
const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ARCH = svg('<path d="M5 21V11c0-4 3-5.5 7-8 4 2.5 7 4 7 8v10zM9 21v-8c0-2 1-2.8 3-4 2 1.2 3 2 3 4v8M3 21h18"/>');
const CLAP = svg('<path d="M4 10h16v10H4zM4 10 3.2 6.2 18.6 3l.8 3.8zM8 5.2l2.2 3.5M13 4.2l2.2 3.5"/>');
const TOPICS = {
	iran: ['سینمای ایران', ARCH],
	dir: ['کارگردان‌ها', CLAP],
	anim: ['انیمیشن', 'brush'],
	classic: ['هالیوود کلاسیک', 'film'],
	scifi: ['علمی‌تخیلی و فانتزی', 'rocket'],
	hero: ['ابرقهرمان‌ها', 'shield'],
	role: ['بازیگر و نقش', 'users'],
	series: ['سریال‌ها', 'monitor'],
	craft: ['موسیقی و پشت صحنه', 'music'],
	award: ['اسکار و جشنواره‌ها', 'trophy'],
	plot: ['داستان فیلم', 'file'],
};
const tName = (t) => (TOPICS[t] || [''])[0];
const tIcon = (t) => (((TOPICS[t] || [])[1] || '')[0] === '<' ? TOPICS[t][1] : achIcon((TOPICS[t] || [])[1], 24));
const OK = svg('<path d="m5 12.5 4.5 4.5L19 7.5"/>');
const NO = svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
const HALF = svg('<circle cx="12" cy="12" r="9"/><path d="M12 3v18M15.5 9.5v5"/>');
const PHONE = svg('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>');
const secs = (ms) => faDec(ms / 1000, 1);
const bdi = (s) => `<bdi>${esc(s)}</bdi>`;

/* ---------- device memory: seen questions per topic, topics won, names of the last side-by-side match ---------- */
const KEY = 'kmpr_fd_v1';
const mem = (() => {
	try {
		return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
	} catch (e) {
		return {};
	}
})();
mem.seen = mem.seen || {};
mem.won = mem.won || [];
const memSave = () => {
	try {
		localStorage.setItem(KEY, JSON.stringify(mem));
	} catch (e) {
		/* private mode */
	}
};
const markSeen = (t, id) => {
	mem.seen[t] = [...(mem.seen[t] || []).filter((x) => x !== id), id].slice(-40);
	memSave();
};

/** Questions of one topic: [{ id, q, o:[4], r, d }] — throws a readable message. */
async function deck(t, mix) {
	const g = window.kmprGames || {};
	const u = new URL(`${(g.rest || '/wp-json/kmpr/v1/games').replace(/\/$/, '')}/film-duel/deck`, window.location.origin);
	u.searchParams.set('t', t);
	u.searchParams.set('mix', mix);
	u.searchParams.set('seen', (mem.seen[t] || []).join(','));
	let j = null;
	try {
		j = await (await fetch(u, { headers: g.nonce ? { 'X-WP-Nonce': g.nonce } : {}, cache: 'no-store' })).json();
	} catch (e) {
		throw new Error('سؤال‌ها از اینترنت می‌آیند و الان وصل نیستی. اتصالت را بررسی کن و دوباره بزن.');
	}
	if (!j || !j.ok || !j.q || j.q.length < mix.length) throw new Error((j && j.message) || 'سؤال‌ها نرسید. یک بار دیگر امتحان کن.');
	return j.q.map(([id, q, o, k, d]) => ({ id, q, o, d, r: (((k - 3 - id * 7) % 4) + 4) % 4 }));
}

const offer = (used) => shuffle(Object.keys(TOPICS).filter((t) => !used.includes(t))).slice(0, 3);
const rights = (list) => list.filter((a) => a[2] === 1).length;
const msSum = (list) => list.reduce((n, a) => n + a[1], 0);
const totals = (hist) => [0, 1].map((x) => [hist.reduce((n, h) => n + h.s[x], 0), hist.reduce((n, h) => n + h.ms[x], 0)]);
const winnerOf = (tot) => {
	const d = tot[0][0] - tot[1][0] || tot[1][1] - tot[0][1];
	return d === 0 ? 'draw' : d > 0 ? 0 : 1;
};

/* ================================================================== *
 * Bot match: same phases and view as the server handler (me = 0)
 * ================================================================== */
function createBot(level, now, changed, saved) {
	const B = BOTS[level] || BOTS.easy;
	const s = saved || { first: Math.random() < 0.5 ? 0 : 1, round: 0, phase: 'pick', offer: offer([]), used: [], hist: [], from: now() + 1800 };
	const chooser = () => (s.first + s.round) % 2;
	const load = async (t) => {
		s.phase = 'load';
		s.topic = t;
		s.err = '';
		changed();
		try {
			const qs = await deck(t, '11223');
			s.qs = qs;
			s.used.push(t);
			s.at = [now() + INTRO, now() + INTRO];
			s.ans = [[], []];
			s.half = null;
			s.plan = qs.map((q) => {
				const ok = Math.random() < B.p[q.d - 1];
				const ms = Math.round(B.t[0] + Math.random() * (B.t[1] - B.t[0]) + q.d * 250);
				return [ok ? q.r : pick([0, 1, 2, 3].filter((i) => i !== q.r)), ms, ok ? 1 : 0];
			});
			s.phase = 'play';
		} catch (e) {
			s.err = e.message;
		}
		changed();
	};
	const record = (x, a) => {
		s.ans[x].push(a);
		s.at[x] = now() + REVEAL;
		if (s.ans[0].length < PER || s.ans[1].length < PER) return;
		s.hist.push({ t: s.topic, s: s.ans.map(rights), ms: s.ans.map(msSum), q: s.qs.map((q, i) => ({ ...q, a: [s.ans[0][i], s.ans[1][i]] })) });
		s.phase = 'sum';
		if (s.hist.length >= ROUNDS) {
			s.over = true;
			s.winner = winnerOf(totals(s.hist));
		}
	};
	if (s.phase === 'load') load(s.topic);
	return {
		s,
		view: () => ({
			phase: s.phase,
			round: s.round,
			chooser: chooser(),
			offer: s.offer,
			topic: s.topic,
			err: s.err,
			hist: s.hist,
			total: totals(s.hist),
			over: !!s.over,
			winner: s.winner,
			opp: s.phase === 'play' ? s.ans[1].length : 0,
			me: s.phase === 'play' ? { n: s.ans[0].length, at: s.at[0], half: s.half, q: s.qs[s.ans[0].length], res: s.ans[0].map((a, i) => ({ c: a[0], ms: a[1], s: a[2], r: s.qs[i].r })) } : null,
		}),
		step() {
			if (s.phase === 'pick' && chooser() === 1 && now() > s.from + 1500) return load(pick(s.offer));
			if (s.phase !== 'play') return null;
			const i = s.ans[1].length;
			// once the player is done the bot stops «thinking» on screen; its recorded time stays the planned one
			if (i < PER && now() >= s.at[1] + (s.ans[0].length >= PER ? Math.min(s.plan[i][1], 350 - REVEAL) : s.plan[i][1])) {
				record(1, s.plan[i]);
				changed();
			}
			return null;
		},
		move(m) {
			if (m.a === 'pick' && s.phase === 'pick' && chooser() === 0) load(m.t);
			else if (m.a === 'retry' && s.phase === 'load' && s.err) load(s.topic);
			else if (m.a === 'ready' && s.phase === 'sum' && !s.over) {
				s.round++;
				s.phase = 'pick';
				s.offer = offer(s.used);
				s.from = now();
				changed();
			} else if (s.phase === 'play') {
				const i = s.ans[0].length;
				if (i >= PER || m.n !== s.round * 10 + i) return;
				const q = s.qs[i];
				if (m.a === 'half' && !s.half) s.half = [i, ...shuffle([0, 1, 2, 3].filter((k) => k !== q.r)).slice(0, 2)];
				else if (m.a === 'ans') record(0, [m.c, m.c < 0 ? Q_MS : Math.min(Q_MS, Math.max(0, Math.round(now() - s.at[0]))), m.c < 0 ? 2 : m.c === q.r ? 1 : 0]);
				changed();
			}
		},
	};
}

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('fd-stage');
	const L = listeners();
	let dead = false;
	let mode = null; // null | 'ai' | 'local' | 'online'
	let level = 'easy';
	let V = null; // normalised view (ai / online)
	let bot = null;
	let D = null; // side-by-side match state
	let P = []; // [{ name, av }] — 0 = me / player 1
	let scr = ''; // key of the screen on stage
	let cur = null; // question on screen
	let hold = null; // reveal in progress: performance time until which the question stays
	let vsEnd = 0;
	let done = false; // achievements of this match counted
	let match = 0; // online: match number inside the room
	let lastV = 0;
	let off = -Infinity; // online: server clock − device clock
	let T = 0; // virtual clock (ai / local)
	let lastP = performance.now();
	let lastTickSent = 0;
	let lastSec = 0;
	let sending = false;
	let badges = []; // achievements waiting to be shown, one at a time, so they never bury the result
	let badgeAt = 0;

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'تازه‌کار', hint: 'ربات؛ آرام و پراشتباه، برای گرم کردن' },
			{ id: 'medium', label: 'سینمارو', hint: 'ربات؛ بیشتر آسان‌ها را بلد است' },
			{ id: 'hard', label: 'منتقد', hint: 'ربات؛ سریع است و کم اشتباه می‌کند' },
		],
		local: true,
		online: true,
		summary: () => (mode === 'local' && D ? `دور ${fa(D.round + 1)} از ${fa(ROUNDS)}` : V ? `دور ${fa(V.round + 1)} از ${fa(ROUNDS)}` : ''),
		onStart,
		onRoomState: (v) => mode === 'online' && onRoom(v),
		onMenu: () => reset(),
	});

	/* ---------- DOM ---------- */
	const root = document.createElement('div');
	root.className = 'fd';
	root.innerHTML = '<header class="fd-top" data-top hidden></header><div class="fd-main" data-main></div>';
	ui.board.appendChild(root);
	const top = root.querySelector('[data-top]');
	const main = root.querySelector('[data-main]');
	const $ = (q) => main.querySelector(q);
	// This game draws its own end screen (round table + answer review), so the generic online result card is dropped
	// the moment match.js inserts it (before paint).
	const layer = ui.root.querySelector('[data-layer]');
	const mo = new MutationObserver(() => mode === 'online' && layer.querySelector('[data-mx="rematch"]') && ui.hideLayer());
	mo.observe(layer, { childList: true });

	const held = () => !api.running || document.hidden || ui.layerOpen;
	const now = () => (mode === 'online' ? Date.now() + off : T + (held() ? 0 : Math.min(400, performance.now() - lastP)));

	/** Swap the screen once per key. Returns true when it was (re)built. */
	const go = (key, html, cls = '') => {
		if (scr === key) return false;
		scr = key;
		main.className = `fd-main ${cls}`;
		main.innerHTML = typeof html === 'function' ? html() : html;
		main.scrollTop = 0;
		return true;
	};

	const reset = () => {
		flushBadges(true);
		mode = null;
		V = null;
		bot = null;
		D = null;
		cur = null;
		hold = null;
		vsEnd = 0;
		scr = '';
		top.hidden = true;
		main.innerHTML = '';
	};

	function onStart(m) {
		reset();
		mode = m.type;
		done = false;
		T = 0;
		lastP = performance.now();
		if (mode === 'online') {
			lastV = 0;
			match = 0;
			off = -Infinity;
			return onRoom(m.view);
		}
		if (mode === 'ai') {
			level = BOTS[m.level] ? m.level : 'easy';
			P = [{ name: 'تو', av: playerAvatar('me', 48) }, { name: BOTS[level].name, av: playerAvatar({ player: `fd-${level}`, avatar: { style: 'bot', hue: BOTS[level].hue } }, 48) }];
			vsEnd = performance.now() + 1800;
			bot = createBot(level, now, onBot);
			return onBot();
		}
		D = { round: 0, first: Math.random() < 0.5 ? 0 : 1, used: [], hist: [], phase: 'names' };
		paint();
		return null;
	}

	/* ================================================================== *
	 * Shared pieces
	 * ================================================================== */
	const mark = (st) => `<i class="fd-dot ${st === 1 ? 'is-ok' : st === 0 || st === 2 ? 'is-no' : st === 'x' ? 'is-on' : ''}">${st === 1 ? OK : st === 0 || st === 2 ? NO : ''}</i>`;
	const marks = (list, n) => Array.from({ length: n }, (_, i) => mark(list[i])).join('');

	/** Top bar: players, right answers of the closed rounds, progress dots of this round. */
	const head = (round, topic, score, dots, n, turn = null) => {
		const side = (x) => `<div class="fd-p fd-p--${x ? 'b' : 'a'}${turn === x ? ' is-turn' : ''}"><span class="fd-p__av">${P[x].av}</span><span class="fd-p__t"><b>${bdi(P[x].name)}</b><span class="fd-dots">${marks(dots[x], n)}</span></span><strong>${fa(score[x])}</strong></div>`;
		const html = `${side(0)}<div class="fd-mid"><span>دور ${fa(round + 1)} از ${fa(ROUNDS)}</span>${topic ? `<b>${tName(topic)}</b>` : ''}</div>${side(1)}`;
		if (top._h !== html) {
			top.innerHTML = html;
			top._h = html;
		}
		top.hidden = false;
	};

	const vsHtml = () => `<button type="button" class="fd-vs" data-do="skip" aria-label="رد کردن معرفی">
		<span class="fd-vs__p fd-vs__p--a">${P[0].av}<b>${bdi(P[0].name)}</b></span>
		<span class="fd-vs__m">${CLAP}<b>دوئل فیلم</b></span>
		<span class="fd-vs__p fd-vs__p--b">${P[1].av}<b>${bdi(P[1].name)}</b></span>
		<span class="fd-vs__r">هر کس جواب درست بیشتری بدهد می‌برد؛ در تساوی، زمان کمتر برنده است.</span>
	</button>`;

	const pickHtml = (list, who, mine) => `<div class="fd-pick">
		<p class="fd-kick">${mine ? 'موضوع این دور را انتخاب کن' : `${who} موضوع را انتخاب می‌کند…`}</p>
		<div class="fd-topics">${list.map((t, i) => `<button type="button" class="fd-topic" data-do="topic" data-t="${esc(t)}" style="--i:${i}" ${mine ? '' : 'disabled'}><span>${tIcon(t)}</span><b>${tName(t)}</b></button>`).join('')}</div>
		<p class="fd-note" data-count></p>
	</div>`;

	/** Film-leader countdown before the first question of a round. */
	const leaderHtml = (t) => `<div class="fd-lead"><div class="fd-lead__c"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 0v120M0 60h120"/><circle cx="60" cy="60" r="50"/><circle cx="60" cy="60" r="42"/><circle class="fd-lead__s" cx="60" cy="60" r="46" pathLength="100"/></svg><b data-lead>۳</b></div><p class="fd-kick">موضوع این دور</p><p class="fd-title">${tName(t)}</p></div>`;

	const showQ = (key, q, i, n, at, t, canHalf, extra) => {
		cur = { key, q, at, i, lock: null, done: false, ...extra };
		lastSec = 99;
		go(
			key,
			`<div class="fd-q">
				<div class="fd-time"><b data-sec>${fa(15)}</b><span class="fd-bar"><i data-bar></i></span><button type="button" class="fd-half" data-do="half" ${canHalf ? '' : 'disabled'} aria-label="حذف دو گزینه غلط، یک بار در هر دور">${HALF}<span>حذف دو گزینه</span></button></div>
				<div class="fd-card"><small>سؤال ${fa(i + 1)} از ${fa(n)}${q.d ? ` · ${LEVELS[q.d]}` : ''}</small><p>${bdi(q.q)}${t === 'plot' ? '<em>این داستان کدام فیلم است؟</em>' : ''}</p></div>
				<div class="fd-opts">${q.o.map((o, k) => `<button type="button" class="fd-opt" data-do="opt" data-k="${k}"><kbd>${fa(k + 1)}</kbd><span>${bdi(o)}</span><i></i></button>`).join('')}</div>
				<p class="fd-say" data-say aria-live="polite"></p>
			</div>`
		);
		markSeen(t, q.id);
	};
	const opts = () => [...main.querySelectorAll('.fd-opt')];
	const say = (t, tone = '') => {
		const e = $('[data-say]');
		if (e) {
			e.textContent = t;
			e.dataset.tone = tone;
		}
	};
	const lock = (c) => {
		cur.lock = c;
		opts().forEach((b, k) => {
			b.disabled = true;
			b.classList.toggle('is-pick', k === c);
		});
		const h = $('[data-do="half"]');
		if (h) h.disabled = true;
	};
	const cutTwo = (list) => {
		if (cur.half) return;
		cur.half = list;
		list.forEach((k) => {
			const b = opts()[k];
			if (b) {
				b.disabled = true;
				b.classList.add('is-cut');
			}
		});
		const h = $('[data-do="half"]');
		if (h) h.disabled = true;
	};
	const reveal = (res) => {
		cur.done = true;
		lock(res.c);
		main.firstElementChild.classList.add('is-done');
		opts().forEach((b, k) => {
			b.classList.toggle('is-ok', k === res.r);
			b.classList.toggle('is-no', k === res.c && k !== res.r);
			if (k === res.r || k === res.c) b.querySelector('i').innerHTML = k === res.r ? OK : NO;
		});
		say(res.s === 1 ? `درست، در ${secs(res.ms)} ثانیه` : res.s === 2 ? (res.c >= 0 ? 'دیر رسید؛ این جواب حساب نشد' : 'وقت تمام شد') : 'جواب درست سبز شد', res.s === 1 ? 'ok' : 'no');
		api.sfx(res.s === 1 ? 'coin' : 'wrong');
		if (navigator.vibrate && api.touch) navigator.vibrate(res.s === 1 ? 12 : [20, 40, 20]);
	};

	/** Timer bar + «time is up». */
	const clockUi = (timeout) => {
		if (!cur || cur.done || !scr.startsWith('q')) return;
		const left = Math.max(0, Math.min(Q_MS, cur.at + Q_MS - now()));
		const bar = $('[data-bar]');
		if (bar && (cur.lock === null || cur.lock === undefined)) {
			bar.style.transform = `scaleX(${(left / Q_MS).toFixed(4)})`;
			const s = Math.ceil(left / 1000);
			if (s !== lastSec) {
				lastSec = s;
				$('[data-sec]').textContent = fa(s);
				main.firstElementChild.classList.toggle('is-hot', s <= 5);
				if (s <= 5 && s > 0) api.sfx('type');
			}
			if (left <= 0) {
				lock(-1);
				timeout();
			}
		}
	};

	/* round summary */
	const sumHtml = (h, round, foot) => {
		const w = h.s[0] === h.s[1] ? null : h.s[0] > h.s[1] ? 0 : 1;
		const row = (x) => `<div class="fd-row fd-row--${x ? 'b' : 'a'}${w === x ? ' is-win' : ''}"><b class="fd-row__n">${bdi(P[x].name)}</b><span class="fd-dots">${h.q
			.filter((q) => q.a[x])
			.map((q, i) => mark(q.a[x][2]).replace('<i ', `<i style="--i:${i}" `))
			.join('')}</span><span class="fd-row__s"><strong>${fa(h.s[x])}</strong><small>${secs(h.ms[x])} ثانیه</small></span></div>`;
		const txt = w === null ? 'این دور مساوی شد' : mode === 'local' ? `این دور را ${bdi(P[w].name)} برد` : w === 0 ? 'این دور را بردی' : `این دور را ${bdi(P[1].name)} برد`;
		return `<div class="fd-sum"><p class="fd-kick">پایان دور ${fa(round + 1)} · ${tName(h.t)}</p><p class="fd-title">${txt}</p>${row(0)}${row(1)}${foot}</div>`;
	};

	/* end of the match */
	const review = (hist) =>
		hist
			.filter((h) => h.q)
			.map(
				(h) => `<h3>${tName(h.t)}</h3><ol>${h.q
					.map((q) => {
						const who = (x) => {
							const a = q.a[x];
							if (!a) return '';
							return `<span class="fd-who fd-who--${x ? 'b' : 'a'} ${a[2] === 1 ? 'is-ok' : 'is-no'}">${a[2] === 1 ? OK : NO}<span>${bdi(P[x].name)}: ${a[2] === 1 ? `درست، ${secs(a[1])} ثانیه` : a[2] === 2 ? 'بی‌جواب' : bdi(q.o[a[0]] || '—')}</span></span>`;
						};
						return `<li><p>${bdi(q.q)}</p><p class="fd-right">${OK}<b>${bdi(q.o[q.r])}</b></p><div>${who(0)}${who(1)}</div></li>`;
					})
					.join('')}</ol>`
			)
			.join('');

	const points = (hist) => {
		let n = 0;
		hist.forEach((h) => {
			(h.q || []).forEach((q) => q.a[0] && q.a[0][2] === 1 && (n += 100 + Math.round(50 * (1 - q.a[0][1] / Q_MS))));
			if (h.s[0] === PER) n += 100;
		});
		return Math.min(6000, Math.round(n * BOTS[level].x));
	};

	const endHtml = (hist, tot, w, note, acts) => {
		const title = w === 'draw' ? 'مساوی!' : mode === 'local' ? `${bdi(P[w].name)} برد!` : w === 0 ? 'بردی!' : 'باختی';
		const tie = tot[0][0] === tot[1][0] && w !== 'draw' && hist.length === ROUNDS;
		const why = note || (tie ? `درست‌ها برابر بود؛ ${mode === 'local' || w === 1 ? bdi(P[w].name) : 'تو'} ${secs(Math.abs(tot[0][1] - tot[1][1]))} ثانیه سریع‌تر ${mode === 'local' || w === 1 ? 'بود' : 'بودی'}.` : '');
		const cell = (h, x) => `<td class="${h.s[x] > h.s[1 - x] ? 'is-win' : ''}"><b>${fa(h.s[x])}</b><small>${secs(h.ms[x])} ث</small></td>`;
		return `<div class="fd-end fd-end--${w === 'draw' ? 'd' : mode === 'local' ? 'l' : w === 0 ? 'w' : 'x'}">
			<div class="fd-end__scroll">
				<p class="fd-title fd-title--xl">${title}</p>
				${why ? `<p class="fd-note">${why}</p>` : ''}
				<div class="fd-final">
					<div class="fd-p--a${w === 0 ? ' is-win' : ''}">${P[0].av}<b>${bdi(P[0].name)}</b></div>
					<p><strong class="fd-ca">${fa(tot[0][0])}</strong><span>جواب درست</span><strong class="fd-cb">${fa(tot[1][0])}</strong></p>
					<div class="fd-p--b${w === 1 ? ' is-win' : ''}">${P[1].av}<b>${bdi(P[1].name)}</b></div>
				</div>
				${
					hist.length
						? `<table class="fd-tab"><thead><tr><th>دور</th><th class="fd-ca">${bdi(P[0].name)}</th><th class="fd-cb">${bdi(P[1].name)}</th></tr></thead><tbody>${hist.map((h) => `<tr><th>${tName(h.t)}</th>${cell(h, 0)}${cell(h, 1)}</tr>`).join('')}<tr class="is-sum"><th>زمان کل</th><td>${secs(tot[0][1])} ثانیه</td><td>${secs(tot[1][1])} ثانیه</td></tr></tbody></table>
				<section class="fd-rev" data-rev><h2>مرور جواب‌ها</h2>${review(hist)}</section>`
						: ''
				}
			</div>
			<div class="fd-acts" data-acts>${acts}</div>
		</div>`;
	};
	const btn = (act, label, cls = '', dis = false) => `<button type="button" class="fd-btn ${cls}" data-do="${act}" ${dis ? 'disabled' : ''}>${label}</button>`;

	/** Achievements of a finished bot / online match. */
	const achieve = () => {
		if (done || !V || !V.over) return;
		done = true;
		badgeAt = performance.now() + 1600;
		const add = (id) => badges.push(id);
		const h = V.hist;
		const win = V.winner === 0;
		const fast = h.reduce((n, r) => n + (r.q || []).filter((q) => q.a[0] && q.a[0][2] === 1 && q.a[0][1] < 3000).length, 0);
		if (win) add('first_win');
		if (h.some((r) => r.s[0] === PER)) add('perfect_round');
		if (fast >= 5) add('speed');
		if (win && h.length === ROUNDS && h[0].s[0] < h[0].s[1]) add('comeback');
		h.forEach((r) => r.s[0] > r.s[1] && !mem.won.includes(r.t) && mem.won.push(r.t));
		memSave();
		if (mem.won.length >= 3) add('cinephile');
	};

	/** Show the next earned achievement; all = everything now (before leaving the screen). */
	const flushBadges = (all) => {
		while (badges.length && (all || performance.now() >= badgeAt)) {
			api.unlock(badges.shift());
			badgeAt = performance.now() + 2600;
		}
	};

	/* ================================================================== *
	 * Duel (bot + online): draws V
	 * ================================================================== */
	/** My result of question i in round r, from the running round or from a closed one. */
	const myRes = (r, i) => {
		if (V.phase === 'play' && V.round === r) return V.me && V.me.res[i];
		const q = V.hist[r] && V.hist[r].q && V.hist[r].q[i];
		return q && q.a[0] ? { c: q.a[0][0], ms: q.a[0][1], s: q.a[0][2], r: q.r } : null;
	};

	const sync = () => {
		if (cur && cur.duel && !cur.done && scr === cur.key) {
			const res = myRes(cur.round, cur.i);
			if (res) {
				reveal(res);
				hold = performance.now() + REVEAL - 100;
			} else if (V.me && V.me.half && V.me.half[0] === cur.i && V.round === cur.round) cutTwo(V.me.half.slice(1));
		}
		paint();
		if (mode === 'ai' && api.save) api.save();
	};
	const onBot = () => {
		if (dead || mode !== 'ai' || !bot) return;
		V = bot.view();
		sync();
	};

	const paintDuel = () => {
		const v = V;
		if (!v) return;
		const p = performance.now();
		if (p < vsEnd) {
			top.hidden = true;
			go('vs', vsHtml, 'is-full');
			return;
		}
		const t = now();
		const playing = v.phase === 'play' && !v.over;
		const showHead = () => head(v.round, v.phase === 'pick' ? '' : v.topic || (v.hist[v.round] || {}).t, [v.total[0][0], v.total[1][0]], playing ? [v.me.res.map((x) => x.s), Array(v.opp).fill('x')] : v.hist[v.round] && v.hist[v.round].q ? [0, 1].map((x) => v.hist[v.round].q.map((q) => q.a[x][2])) : [[], []], PER);
		if (hold !== null) {
			const forfeit = v.over && v.forfeit !== null && v.forfeit !== undefined;
			if (!forfeit && (playing && v.me.n < PER ? t < v.me.at : p < hold)) {
				if (playing) showHead();
				return;
			}
			hold = null;
		}
		if (v.over) {
			top.hidden = true;
			const online = mode === 'online';
			const note = v.forfeit === 0 ? 'بازی را ترک کردی یا ارتباطت قطع شد.' : v.forfeit === 1 ? 'حریف بازی را ترک کرد.' : '';
			const acts = online ? '' : `<p class="fd-note">امتیاز جدول: <b>${fa(points(v.hist))}</b><small>هر جواب درست ۱۰۰ + حداکثر ۵۰ برای سرعت، دور بی‌نقص ۱۰۰؛ ضریب این ربات ${faDec(BOTS[level].x, 1)}</small></p>${btn('submit', 'ثبت امتیاز و ادامه', 'is-main')}${btn('review', 'مرور جواب‌ها')}${btn('share', 'اشتراک')}`;
			if (go(`end:${match}`, () => endHtml(v.hist, v.total, v.winner, note, acts), 'is-full')) {
				achieve();
				if (!online) api.sfx(v.winner === 0 ? 'level' : 'over');
			}
			if (online) endActs();
			return;
		}
		showHead();
		if (v.phase === 'pick') {
			go(`pick:${match}:${v.round}`, () => pickHtml(v.offer, bdi(P[1].name), v.chooser === 0));
			const c = $('[data-count]');
			if (c && v.due) c.textContent = `${fa(Math.max(0, Math.ceil((v.due - t) / 1000)))} ثانیه تا انتخاب خودکار`;
			return;
		}
		if (v.phase === 'load') {
			go(`load:${v.round}:${v.err || ''}`, () => (v.err ? errHtml(v.err) : `<div class="fd-lead"><span class="mx-dots" aria-hidden="true"><i></i><i></i><i></i></span><p class="fd-title">${tName(v.topic)}</p></div>`));
			return;
		}
		if (v.phase === 'sum') {
			const due = Math.max(0, Math.ceil((v.due - t) / 1000));
			const mine = v.ready && v.ready[0];
			go(`sum:${match}:${v.round}`, () => sumHtml(v.hist[v.round], v.round, btn('ready', 'دور بعد', 'is-main')));
			const b = $('[data-do="ready"]');
			if (b && v.ready) {
				b.disabled = !!mine;
				b.textContent = mine ? `منتظر حریف… ${fa(due)}` : `دور بعد (${fa(due)})`;
			}
			return;
		}
		const me = v.me;
		if (me.n < PER && t < me.at) {
			// first question of the round, or a tab that came back during a reveal
			go(`lead:${match}:${v.round}:${me.n}`, () => leaderHtml(v.topic));
			const n = $('[data-lead]');
			if (n) n.textContent = fa(Math.min(3, Math.max(1, Math.ceil((me.at - t) / 1000))));
			return;
		}
		if (me.n < PER) {
			const key = `q:${match}:${v.round}:${me.n}`;
			if (scr !== key) {
				showQ(key, me.q, me.n, PER, me.at, v.topic, !me.half, { duel: true, round: v.round });
				if (me.half && me.half[0] === me.n) cutTwo(me.half.slice(1));
			}
			return;
		}
		go(`wait:${match}:${v.round}`, () => `<div class="fd-lead"><p class="fd-kick">این دور را تمام کردی</p><p class="fd-title">${fa(me.res.filter((x) => x.s === 1).length)} درست از ${fa(PER)}</p><span class="fd-dots fd-dots--big">${marks(me.res.map((x) => x.s), PER)}</span><p class="fd-note" data-opp></p></div>`);
		const o = $('[data-opp]');
		if (o) o.textContent = P[1].off ? 'اتصال حریف قطع شده؛ اگر برنگردد برنده تویی.' : `${P[1].name} روی سؤال ${fa(Math.min(PER, v.opp + 1))} از ${fa(PER)} است…`;
	};
	const errHtml = (m) => `<div class="fd-lead">${PHONE}<p class="fd-title">سؤال‌ها نرسید</p><p class="fd-note">${esc(m)}</p>${btn('retry', 'دوباره امتحان کن', 'is-main')}</div>`;

	/* ---------- online ---------- */
	/** Server view → «0 = me, 1 = opponent». */
	const norm = (st, seat) => {
		const sw = (a) => (a ? [a[seat], a[1 - seat]] : a);
		const side = (x) => (x === null || x === undefined || x === 'draw' ? x : x === seat ? 0 : 1);
		return {
			...st,
			chooser: side(st.chooser),
			winner: side(st.winner),
			forfeit: side(st.forfeit),
			total: sw(st.total),
			ready: sw(st.ready),
			hist: (st.hist || []).map((h) => ({ t: h.t, s: sw(h.s), ms: sw(h.ms), q: h.a ? h.q.map((q, i) => ({ ...q, a: [h.a[seat][i], h.a[1 - seat][i]] })) : null })),
		};
	};
	const roster = (v) => {
		const f = (seat) => v.players.find((x) => x.seat === seat) || { nick: 'حریف' };
		const o = f(1 - v.seat);
		P = [{ name: f(v.seat).nick, av: playerAvatar(f(v.seat), 48) }, { name: o.nick, av: playerAvatar(o, 48), off: !o.online || o.left, left: o.left, again: o.rematch }];
		P[0].again = f(v.seat).rematch;
	};
	const onRoom = (v) => {
		const st = v.state;
		if (!st || !st.phase || v.v < lastV) return; // an older poll that lost the race
		lastV = v.v;
		off = Math.max(off, st.now - Date.now());
		roster(v);
		V = norm(st, v.seat);
		if (V.m !== match) {
			match = V.m;
			done = false;
			cur = null;
			hold = null;
			scr = '';
			// no intro when re-joining a running match
			vsEnd = V.phase === 'pick' && !V.round && !V.over ? performance.now() + 1800 : 0;
		}
		sync();
	};
	const wait = (ms) => new Promise((r) => setTimeout(r, ms));
	/** Both seats move at once: «busy» (version race or a request in flight) and lost connections are retried. */
	const send = async (m) => {
		const room = ui.room;
		const key = scr;
		for (let k = 0; k < 7; k++) {
			if (dead || !room || ui.room !== room || mode !== 'online') return;
			let res = null;
			try {
				res = await room.move(m);
			} catch (e) {
				room.fails++;
			}
			if (res && res.ok) return;
			if (res && !['busy', 'rate'].includes(res.code) && res.code) return; // stale / over: the poll brings the truth
			await wait(res && res.code === 'busy' ? 160 : 500 + k * 300);
			if (scr !== key && m.a !== 'pick') return;
		}
		if (!dead && cur && scr === cur.key && !cur.done) say('اینترنتت قطع شده؛ جواب به سرور نرسید', 'no');
	};
	const move = (m) => (mode === 'ai' ? bot && bot.move(m) : send(m));
	const endActs = () => {
		const box = $('[data-acts]');
		if (!box) return;
		const o = P[1];
		const html = `${V.winner === 0 ? '<p class="fd-note">۶۰ امتیاز تجربه گرفتی</p>' : ''}${o.again && !P[0].again ? `<p class="fd-note is-hot">${bdi(o.name)} دوباره بازی می‌خواهد!</p>` : o.left ? '<p class="fd-note">حریف از اتاق رفت.</p>' : ''}${btn('rematch', P[0].again ? 'منتظر حریف…' : 'بازی دوباره', 'is-main', P[0].again || o.left)}${btn('review', 'مرور جواب‌ها')}${btn('share', 'اشتراک')}${btn('menu', 'خروج')}`;
		if (box._h !== html) {
			box.innerHTML = html;
			box._h = html;
		}
	};
	const onlineTick = () => {
		const room = ui.room;
		if (!V || !room || !room.view) return;
		const o = room.view.players.find((x) => x.seat !== room.view.seat);
		if (o) P[1].off = !o.online || o.left;
		root.classList.toggle('is-offline', room.fails >= 2);
		// lazy server deadlines: the first awake client asks (seat 1 a little later, so they rarely collide)
		const p = performance.now();
		if (!V.over && V.due && now() > V.due + 150 + room.view.seat * 450 && p - lastTickSent > 1500 && !sending) {
			lastTickSent = p;
			sending = true;
			room.move({ a: 'tick' }).catch(() => {}).then(() => (sending = false));
		}
	};

	/* ================================================================== *
	 * Side by side
	 * ================================================================== */
	const lName = (x) => bdi(P[x].name);
	const lStart = () => {
		const f = main.querySelector('form');
		const nm = [0, 1].map((x) => (f.elements[`p${x}`].value.trim() || `بازیکن ${fa(x + 1)}`).slice(0, 16));
		if (nm[0] === nm[1]) nm[1] += ' ۲';
		mem.names = nm;
		memSave();
		lBegin(nm);
	};
	const lPlayers = (nm) => {
		P = nm.map((name, x) => ({ name, av: playerAvatar({ player: `fd-l${x}`, avatar: { style: 'blocks', hue: x ? 288 : 200 } }, 48) }));
	};
	const lBegin = (nm) => {
		lPlayers(nm);
		D.names = nm;
		lPick();
		vsEnd = performance.now() + 1800;
		paint();
	};
	const lPick = () => {
		D.phase = 'pick';
		D.offer = offer(D.used);
	};
	const lLoad = async (t) => {
		const d = D;
		d.phase = 'load';
		d.topic = t;
		d.err = '';
		paint();
		try {
			const qs = await deck(t, '11222233');
			if (dead || D !== d) return;
			// each pair has one difficulty; a coin decides who gets which question
			for (let i = 0; i < qs.length; i += 2) if (Math.random() < 0.5) [qs[i], qs[i + 1]] = [qs[i + 1], qs[i]];
			Object.assign(d, { qs, ans: [[], []], half: [null, null], phase: 'cover', used: [...d.used, t] });
		} catch (e) {
			if (dead || D !== d) return;
			d.err = e.message;
		}
		paint();
	};
	/** Who answers next in this round: the opener alternates per round, the phone moves after every question. */
	const lTurn = () => {
		const first = (D.first + D.round) % 2;
		return D.ans[first].length === D.ans[1 - first].length ? first : 1 - first;
	};
	const lQ = (x, i) => D.qs[i * 2 + x];
	const lAnswer = (c) => {
		const x = lTurn();
		const i = D.ans[x].length;
		const q = lQ(x, i);
		const ms = c < 0 ? Q_MS : Math.min(Q_MS, Math.max(0, Math.round(now() - D.at)));
		lock(c);
		D.ans[x].push([c, ms, c < 0 ? 2 : c === q.r ? 1 : 0]);
		say(c < 0 ? 'وقت تمام شد' : 'جوابت ثبت شد', '');
		api.sfx('flip');
		D.phase = D.ans[0].length === D.ans[1].length ? 'reveal' : 'cover';
		D.half[x] = D.half[x] ? [-1] : null;
		hold = performance.now() + 650;
		api.save && api.save();
	};
	const lNext = () => {
		if (D.ans[0].length < PAIRS) D.phase = 'cover';
		else {
			D.hist.push({ t: D.topic, s: D.ans.map(rights), ms: D.ans.map(msSum), q: D.qs.map((q, k) => ({ ...q, a: k % 2 ? [null, D.ans[1][k >> 1]] : [D.ans[0][k >> 1], null] })) });
			D.phase = 'sum';
		}
		paint();
	};
	const paintLocal = () => {
		if (performance.now() < vsEnd) {
			top.hidden = true;
			go('vs', vsHtml, 'is-full');
			return;
		}
		if (hold !== null) {
			if (performance.now() < hold) return;
			hold = null;
		}
		const d = D;
		if (d.phase === 'names') {
			top.hidden = true;
			const nm = mem.names || [api.player.nickname || '', ''];
			go('names', () => `<form class="fd-names" data-names><p class="fd-title">چه کسانی بازی می‌کنند؟</p><p class="fd-note">بعد از هر سؤال گوشی را به هم بدهید. سؤال‌ها فرق دارد، ولی موضوع و سختی برای هر دو یکی است.</p>${[0, 1].map((x) => `<label class="fd-f fd-f--${x ? 'b' : 'a'}"><span>بازیکن ${fa(x + 1)}</span><input name="p${x}" maxlength="16" autocomplete="off" value="${esc(nm[x] || '')}" placeholder="${x ? 'مثلاً نگار' : 'مثلاً آرش'}"></label>`).join('')}<button type="submit" class="fd-btn is-main">شروع دوئل</button></form>`, 'is-full');
			return;
		}
		if (d.phase === 'end') {
			top.hidden = true;
			const tot = totals(d.hist);
			const w = winnerOf(tot);
			if (go('end', () => endHtml(d.hist, tot, w, '', `${btn('again', 'بازی دوباره', 'is-main')}${btn('review', 'مرور جواب‌ها')}${btn('share', 'اشتراک')}${btn('menu', 'منوی بازی')}`), 'is-full')) api.sfx('level');
			return;
		}
		const tot = totals(d.hist);
		const live = d.ans && d.phase !== 'pick' && d.phase !== 'sum' && d.phase !== 'load';
		const k = live ? Math.min(d.ans[0].length, d.ans[1].length) - (d.phase === 'reveal' ? 1 : 0) : 0; // pairs already shown to both
		const turn = d.phase === 'cover' || d.phase === 'q' ? lTurn() : null;
		if (d.phase !== 'reveal') head(d.round, d.phase === 'pick' ? '' : d.topic, [0, 1].map((x) => tot[x][0] + (live ? rights(d.ans[x].slice(0, k)) : 0)), [0, 1].map((x) => (live ? d.ans[x].map((a, i) => (i < k ? a[2] : 'x')) : [])), PAIRS, turn);
		if (d.phase === 'pick') {
			const c = (d.first + d.round) % 2;
			go(`pick:${d.round}`, () => pickHtml(d.offer, '', true).replace('موضوع این دور را انتخاب کن', `${lName(c)}، موضوع این دور را انتخاب کن`));
		} else if (d.phase === 'load') {
			go(`load:${d.round}:${d.err || ''}`, () => (d.err ? errHtml(d.err) : '<div class="fd-lead"><span class="mx-dots" aria-hidden="true"><i></i><i></i><i></i></span></div>'));
		} else if (d.phase === 'cover') {
			const n = d.ans[turn].length;
			go(`cover:${d.round}:${turn}:${n}`, () => `<div class="fd-cover fd-cover--${turn ? 'b' : 'a'}"><span class="fd-cover__i">${PHONE}</span><p class="fd-kick">گوشی را بده به</p><p class="fd-title fd-title--xl">${lName(turn)}</p><p class="fd-note">سؤال ${fa(n + 1)} از ${fa(PAIRS)}؛ با زدن دکمه، زمان شروع می‌شود.</p>${btn('go', `من ${lName(turn)} هستم، شروع`, 'is-main')}</div>`);
		} else if (d.phase === 'q') {
			const n = d.ans[turn].length;
			const key = `q:${d.round}:${turn}:${n}`;
			if (scr !== key) {
				showQ(key, lQ(turn, n), n, PAIRS, d.at, d.topic, !d.half[turn], {});
				if (d.half[turn] && d.half[turn].length === 2) cutTwo(d.half[turn]);
			}
		} else if (d.phase === 'reveal') {
			const i = d.ans[0].length - 1;
			const f = (d.first + d.round) % 2;
			const one = (x, k2) => {
				const q = lQ(x, i);
				const a = d.ans[x][i];
				return `<div class="fd-duo fd-duo--${x ? 'b' : 'a'} ${a[2] === 1 ? 'is-ok' : 'is-no'}" style="--i:${k2}"><header>${P[x].av}<b>${lName(x)}</b><span class="fd-duo__v">${a[2] === 1 ? OK : NO}<em>${a[2] === 1 ? 'درست' : a[2] === 2 ? 'بی‌جواب' : 'غلط'}</em></span></header><p>${bdi(q.q)}</p><p class="fd-duo__a">${a[2] === 1 ? `${bdi(q.o[q.r])} · ${secs(a[1])} ثانیه` : `${a[0] >= 0 ? `<s>${bdi(q.o[a[0]])}</s> ` : ''}جواب: <b>${bdi(q.o[q.r])}</b>`}</p></div>`;
			};
			if (go(`rev:${d.round}:${i}`, () => `<div class="fd-pair"><p class="fd-kick">نتیجه سؤال ${fa(i + 1)}</p>${one(f, 0)}${one(1 - f, 1)}${btn('next', i + 1 < PAIRS ? 'سؤال بعد' : 'پایان دور', 'is-main')}</div>`)) {
				d.revAt = performance.now();
				d.beep = 0;
			}
			// the verdicts flip one after the other; the score on top follows
			const el = performance.now() - d.revAt;
			const n = api.reducedMotion ? 2 : el > 1300 ? 2 : el > 550 ? 1 : 0;
			while (d.beep < n) {
				api.sfx(d.ans[d.beep ? 1 - f : f][i][2] === 1 ? 'coin' : 'wrong');
				d.beep++;
			}
			const upto = (x) => (n === 2 || (n === 1 && x === f) ? i + 1 : i);
			head(d.round, d.topic, [0, 1].map((x) => tot[x][0] + rights(d.ans[x].slice(0, upto(x)))), [0, 1].map((x) => d.ans[x].map((a, z) => (z < upto(x) ? a[2] : 'x'))), PAIRS);
		} else if (d.phase === 'sum') {
			go(`sum:${d.round}`, () => sumHtml(d.hist[d.round], d.round, btn('ready', d.round + 1 < ROUNDS ? 'دور بعد' : 'نتیجه نهایی', 'is-main')));
		}
	};

	/* ================================================================== *
	 * Loop + input
	 * ================================================================== */
	function paint() {
		if (dead || !mode) return;
		if (mode === 'local') D && paintLocal();
		else paintDuel();
	}
	const tick = () => {
		const p = performance.now();
		const stop = held();
		flushBadges();
		if (!mode) {
			lastP = p;
			return;
		}
		if (mode === 'online') onlineTick();
		else {
			if (stop) {
				// frozen: push the wall-clock deadlines (intro, reveals) as well
				const dt = p - lastP;
				if (hold !== null) hold += dt;
				if (vsEnd > lastP) vsEnd += dt;
				lastP = p;
				return;
			}
			T += Math.min(400, p - lastP);
			lastP = p;
			if (bot) bot.step();
		}
		paint();
		clockUi(() => answer(-1));
	};
	const timer = setInterval(tick, 100);

	const answer = (c) => {
		if (!cur || cur.done || scr !== cur.key) return;
		if (mode === 'local') {
			if (D.phase === 'q') lAnswer(c);
			return;
		}
		if (c >= 0) {
			lock(c);
			api.sfx('click');
		}
		move({ a: 'ans', n: cur.round * 10 + cur.i, c });
	};

	const share = async () => {
		const tot = mode === 'local' ? totals(D.hist) : V.total;
		const w = mode === 'local' ? winnerOf(tot) : V.winner;
		const text = `دوئل فیلم: ${P[0].name} ${fa(tot[0][0])}، ${P[1].name} ${fa(tot[1][0])}. ${w === 'draw' ? 'مساوی شدیم!' : mode === 'local' ? `${P[w].name} برد!` : w === 0 ? 'بردم!' : 'این بار باختم!'} تو چقدر فیلم دیده‌ای؟`;
		try {
			if (navigator.share) await navigator.share({ title: 'دوئل فیلم', text, url: api.sendUrl });
			else {
				await navigator.clipboard.writeText(`${text} ${api.sendUrl}`);
				api.toast('<span>متن و لینک کپی شد؛ برای دوستت بفرست</span>');
			}
			api.sent();
		} catch (e) {
			/* cancelled */
		}
	};

	const act = (b) => {
		const a = b.dataset.do;
		if (b.disabled) return;
		if (a === 'opt') {
			if (cur && cur.lock === null) answer(Number(b.dataset.k));
			return;
		}
		if (a !== 'skip') api.sfx('click');
		if (a === 'skip') {
			vsEnd = 0;
			paint();
		} else if (a === 'topic') {
			main.querySelectorAll('.fd-topic').forEach((x) => {
				x.disabled = true;
				x.classList.toggle('is-pick', x === b);
			});
			if (mode === 'local') lLoad(b.dataset.t);
			else move({ a: 'pick', t: b.dataset.t });
		} else if (a === 'half') {
			if (!cur || cur.lock !== null || cur.half) return;
			b.disabled = true;
			if (mode === 'local') {
				const x = lTurn();
				D.half[x] = shuffle([0, 1, 2, 3].filter((k) => k !== cur.q.r)).slice(0, 2);
				cutTwo(D.half[x]);
			} else move({ a: 'half', n: cur.round * 10 + cur.i });
		} else if (a === 'ready') {
			if (mode === 'local') {
				if (D.round + 1 < ROUNDS) {
					D.round++;
					lPick();
				} else D.phase = 'end';
				paint();
			} else {
				b.disabled = true;
				move({ a: 'ready' });
			}
		} else if (a === 'retry') {
			if (mode === 'local') lLoad(D.topic);
			else bot && bot.move({ a: 'retry' });
		} else if (a === 'go') {
			D.phase = 'q';
			D.at = now();
			paint();
		} else if (a === 'next') lNext();
		else if (a === 'submit') {
			const w = V.winner;
			flushBadges(true);
			api.over({ score: points(V.hist), meta: { mode: level, result: w === 0 ? 'win' : w === 'draw' ? 'draw' : 'loss', summary: `${w === 0 ? 'بردی' : w === 'draw' ? 'مساوی شدید' : 'باختی'}: تو ${fa(V.total[0][0])} جواب درست، ${BOTS[level].name} ${fa(V.total[1][0])}.` } });
		} else if (a === 'again') {
			const nm = D.names;
			const first = 1 - D.first;
			reset();
			mode = 'local';
			D = { round: 0, first, used: [], hist: [] };
			lBegin(nm);
		} else if (a === 'rematch') {
			b.disabled = true;
			b.textContent = 'منتظر حریف…';
			ui.room && ui.room.rematch().catch(() => {});
		} else if (a === 'review') $('[data-rev]')?.scrollIntoView({ block: 'start', behavior: api.reducedMotion ? 'auto' : 'smooth' });
		else if (a === 'share') share();
		else if (a === 'menu') ui.menu();
	};
	L.on(root, 'click', (e) => {
		const b = e.target.closest('[data-do]');
		if (b) act(b);
	});
	L.on(window, 'pagehide', () => flushBadges(true));
	// back online: ask at once instead of waiting for the poll back-off
	L.on(window, 'online', () => mode === 'online' && ui.room && ui.room.poll(true));
	L.on(root, 'submit', (e) => {
		e.preventDefault();
		if (e.target.matches('[data-names]')) lStart();
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !mode || ui.layerOpen || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.target.closest && e.target.closest('input, textarea')) return;
		const n = Math.max('1234'.indexOf(e.key), '۱۲۳۴'.indexOf(e.key));
		let b = null;
		if (n >= 0 && e.key.length === 1) b = main.querySelectorAll('.fd-opt, .fd-topic')[n];
		else if (e.key === 'Enter') {
			if (e.target.closest && e.target.closest('[data-do]')) return; // the focused button clicks by itself
			b = main.querySelector('.fd-vs, .fd-btn.is-main');
		} else if (e.key === 'h' || e.key === 'H' || e.key === 'ا') b = $('[data-do="half"]');
		if (!b) return;
		e.preventDefault();
		if (!b.disabled) act(b);
	});

	const inst = {
		noAutoPause: true,
		serialize() {
			if (mode === 'ai' && bot && !bot.s.over) return { k: 'ai', T, s: bot.s };
			if (mode === 'local' && D && !['names', 'end'].includes(D.phase)) return { k: 'local', T, s: D };
			return null;
		},
		restore(d) {
			if (!d || !d.s || d.k !== mode) return;
			T = d.T || 0;
			lastP = performance.now();
			vsEnd = 0;
			cur = null;
			hold = null;
			scr = '';
			if (mode === 'ai') {
				bot = createBot(level, now, onBot, d.s);
				onBot();
			} else {
				D = d.s;
				lPlayers(D.names);
				if (D.phase === 'load') lLoad(D.topic);
				else paint();
			}
		},
		start(opts2 = {}) {
			reset();
			ui.start(opts2);
		},
		pause() {},
		resume() {},
		destroy() {
			dead = true;
			clearInterval(timer);
			mo.disconnect();
			L.off();
			reset();
			ui.destroy();
			stage.classList.remove('fd-stage');
		},
		get _dbg() {
			return { mode, scr, V, D, cur, now: now(), bot: bot && bot.s, off };
		},
	};
	stage.kmprDebug = inst; // read-only QC hook
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
