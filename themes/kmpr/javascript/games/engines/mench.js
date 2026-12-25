/**
 * «منچ» — the traditional cross-and-circle race board game (public domain), 2 or 4 players.
 * Modes via lib/match.js: vs AI (easy / medium / hard), pass-and-play on one device, or online with 2–4 people.
 * Rules: a 6 brings a piece out and gives another roll (nothing on the track yet = three tries per
 * turn); landing on an opponent outside a star square sends it home and gives another roll; exact
 * roll to reach the centre; three 6s in a row burn the turn. First player with all four home wins.
 * Online (inc/games-mench.php, same rules: change both) the server throws the die and sends one character per event;
 * onView() / netNext() play them here one after another through the same roll → afterRoll → move → landed as offline.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar, BTN_PRIMARY, BTN_GHOST } from '../lib/match.js';
import { fa, listeners, pick, esc } from '../lib/util.js';

export const achievements = CATALOG.mench.achievements;

/* ---------- geometry (15×15 cells; seat 0 = bottom-left, then clockwise) ---------- */
const TRACK = (() => {
	const t = [];
	const seg = (x, y, dx, dy, n) => {
		for (let i = 0; i < n; i++) t.push([x + dx * i, y + dy * i]);
	};
	seg(6, 13, 0, -1, 5);
	seg(5, 8, -1, 0, 6);
	seg(0, 7, 0, -1, 2);
	seg(1, 6, 1, 0, 5);
	seg(6, 5, 0, -1, 6);
	seg(7, 0, 1, 0, 2);
	seg(8, 1, 0, 1, 5);
	seg(9, 6, 1, 0, 6);
	seg(14, 7, 0, 1, 2);
	seg(13, 8, -1, 0, 5);
	seg(8, 9, 0, 1, 6);
	seg(7, 14, -1, 0, 2);
	return t; // 52 cells
})();
const START = [0, 13, 26, 39];
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const HOME_COL = [(j) => [7, 13 - j], (j) => [1 + j, 7], (j) => [7, 1 + j], (j) => [13 - j, 7]];
const YARD = [[0, 9], [0, 0], [9, 0], [9, 9]];
const YARD_SPOTS = [[2, 2], [4, 2], [2, 4], [4, 4]];
const FINISH = 56; // 0..50 track, 51..55 home column, 56 home
const COLORS = [
	{ name: 'قرمز', c: '#f04d63', d: '#8f1d33' },
	{ name: 'سبز', c: '#34c77b', d: '#0f6b41' },
	{ name: 'زرد', c: '#f8bf3c', d: '#94600b' },
	{ name: 'آبی', c: '#4f93ff', d: '#1d4596' },
];
const KEYS = ['size', 'bots', 'goal']; // settings of an online table
const LEVEL_PTS = { easy: 400, medium: 900, hard: 1600 };
const LEVEL_FA = { easy: 'آسان', medium: 'متوسط', hard: 'زرنگ' };
const RANK_FA = ['اول', 'دوم', 'سوم', 'چهارم'];
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const TRIES = 3; // rolls per turn while a player has nothing on the track

const abs = (seat, p) => (START[seat] + p) % 52;

/* ---------- art ---------- */
/** Eight-pointed star (two crossed squares), the motif of the safe squares. */
const star8 = (cx, cy, r) =>
	Array.from({ length: 16 }, (_, i) => {
		const a = (i * Math.PI) / 8;
		const q = i % 2 ? r * 0.765 : r;
		return `${(cx + q * Math.sin(a)).toFixed(2)},${(cy - q * Math.cos(a)).toFixed(2)}`;
	}).join(' ');
const PAWN = '<svg viewBox="0 0 24 30" aria-hidden="true"><ellipse cx="12" cy="26.6" rx="9.6" ry="3" fill="#040814" opacity=".45"/><path d="M12 1.5a5.6 5.6 0 0 1 3.6 9.9c.5 4.7 1.9 7.9 4.7 10.7 1.3 1.4.7 3.2-1 3.8-4.5 1.5-10.1 1.5-14.6 0-1.7-.6-2.3-2.4-1-3.8 2.8-2.8 4.2-6 4.7-10.7A5.6 5.6 0 0 1 12 1.5Z" fill="var(--pc)" stroke="#fff" stroke-opacity=".85" stroke-width="1.1"/><path d="M15.6 11.4c.5 4.7 1.9 7.9 4.7 10.7 1.3 1.4.7 3.2-1 3.8-2.2.75-4.75 1.12-7.3 1.12 3.2-3.5 3.2-9.8 1-14.5Z" fill="var(--pd)" opacity=".55"/><circle cx="10.2" cy="5.4" r="1.7" fill="#fff" opacity=".75"/></svg>';

/** `rot` = quarter turns, so that everybody has their own yard at the bottom left. */
function boardSvg(seats, rot = 0) {
	const C = 10;
	const tile = (x, y, fill) => `<rect x="${x * C + 0.45}" y="${y * C + 0.45}" width="9.1" height="9.1" rx="2.2" fill="${fill}"/>`;
	let s = '<svg viewBox="0 0 150 150" width="100%" height="100%" aria-hidden="true">' + `<g transform="rotate(${-90 * rot} 75 75)">`;
	YARD.forEach(([qx, qy], seat) => {
		const on = seats.includes(seat);
		const { c } = COLORS[seat];
		const x = qx * C;
		const y = qy * C;
		s += `<g class="mn-yard" data-yard="${seat}"><rect x="${x + 1.4}" y="${y + 1.4}" width="57.2" height="57.2" rx="8" fill="${on ? c : '#fff'}" fill-opacity="${on ? 0.2 : 0.03}" stroke="${on ? c : '#fff'}" stroke-opacity="${on ? 0.5 : 0.07}" stroke-width="0.9"/>`;
		if (on) {
			s += `<rect x="${x + 9}" y="${y + 9}" width="42" height="42" rx="9" fill="#0a1124" fill-opacity=".55"/>`;
			YARD_SPOTS.forEach(([sx, sy]) => (s += `<circle cx="${x + sx * C}" cy="${y + sy * C}" r="7" fill="${c}" fill-opacity=".16" stroke="${c}" stroke-opacity=".55" stroke-width=".8"/>`));
		} else [21, 14, 7].forEach((r) => (s += `<polygon points="${star8(x + 30, y + 30, r)}" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width=".9"/>`));
		s += '</g>';
	});
	TRACK.forEach(([x, y], i) => {
		const owner = START.indexOf(i);
		const mine = owner >= 0 && seats.includes(owner);
		s += tile(x, y, mine ? COLORS[owner].c : SAFE.has(i) ? '#3f4f78' : '#2a375a');
		if (SAFE.has(i)) s += `<polygon points="${star8(x * C + 5, y * C + 5, 3.4)}" fill="${mine ? '#fff' : 'none'}" fill-opacity=".9" stroke="${mine ? '#fff' : '#d5def5'}" stroke-width=".8"/>`;
	});
	HOME_COL.forEach((f, seat) => {
		const on = seats.includes(seat);
		for (let j = 0; j < 5; j++) {
			const [x, y] = f(j);
			s += tile(x, y, on ? COLORS[seat].c : '#17213c');
			if (on) s += `<path transform="translate(${x * C + 5} ${y * C + 5}) rotate(${seat * 90})" d="M-1.9 1 0-1 1.9 1" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/>`;
		}
	});
	['60.6,89.4 89.4,89.4 75,75', '60.6,60.6 60.6,89.4 75,75', '60.6,60.6 89.4,60.6 75,75', '89.4,60.6 89.4,89.4 75,75'].forEach(
		(pts, seat) => (s += `<polygon points="${pts}" fill="${seats.includes(seat) ? COLORS[seat].c : '#17213c'}" stroke="#0f1830" stroke-width=".9" stroke-linejoin="round"/>`)
	);
	return s + '</g></svg>';
}

/* ---------- rules (pure, on the state object) ---------- */
const legal = (st, seat, v) => st.tok[seat].reduce((out, p, k) => (p !== FINISH && (p < 0 ? v === 6 : p + v <= FINISH) && out.push(k), out), []);
const occupants = (st, a, except) => {
	const out = [];
	st.seats.forEach((seat) => seat !== except && st.tok[seat].forEach((p, k) => p >= 0 && p <= 50 && abs(seat, p) === a && out.push([seat, k])));
	return out;
};
const onTrack = (st, seat) => st.tok[seat].some((p) => p >= 0 && p < FINISH);
/** Opponent pieces that could reach absolute square `a` with one roll. */
const threats = (st, a, me) => {
	if (SAFE.has(a)) return 0;
	let n = 0;
	st.seats.forEach((seat) => {
		if (seat === me) return;
		st.tok[seat].forEach((q) => {
			if (q < 0 || q > 50) return;
			const d = (a - abs(seat, q) + 52) % 52;
			if (d >= 1 && d <= 6 && q + d <= 50) n++;
		});
	});
	return n;
};
const evalMove = (st, seat, k, v, level) => {
	const p = st.tok[seat][k];
	const np = p < 0 ? 0 : p + v;
	let sc = np * 0.25;
	if (np === FINISH) sc += 100;
	if (p < 0) sc += 55;
	if (np > 50 && p <= 50) sc += 40;
	if (np <= 50) {
		const a = abs(seat, np);
		const caps = SAFE.has(a) ? [] : occupants(st, a, seat);
		if (caps.length) sc += 85 + caps.reduce((m, [s2, k2]) => m + st.tok[s2][k2] * 0.6, 0);
		if (SAFE.has(a)) sc += 18;
		if (level === 'hard') sc -= threats(st, a, seat) * (22 + np * 0.4);
	}
	if (level === 'hard' && p >= 0 && p <= 50) sc += threats(st, abs(seat, p), seat) * (16 + p * 0.4);
	return sc + Math.random() * (level === 'hard' ? 2 : 14);
};
const aiChoose = (st, seat, v, opts, lvl) => {
	if (lvl === 'easy' && Math.random() < 0.55) return pick(opts);
	let best = opts[0];
	let bs = -Infinity;
	for (const k of opts) {
		const sc = evalMove(st, seat, k, v, lvl);
		if (sc > bs) ((bs = sc), (best = k));
	}
	return best;
};
const freshState = (seats, goal = 4) => ({ seats, goal, place: [], n: 0, tok: [0, 1, 2, 3].map(() => [-1, -1, -1, -1]), turn: 0, dice: 0, phase: 'roll', sixes: 0, tries: 0, caps: [0, 0, 0, 0], lost: [0, 0, 0, 0], rolls: 0, best: 0 });

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('mn-stage');
	const L = listeners();
	const calm = api.reducedMotion;
	const STEP = calm ? 60 : 125;
	let mode = null;
	let net = null; // online: { me, people, V: the server's state, busy, … }
	/** Online, far behind the others (a call, another tab): catch up faster. */
	const hurry = () => (net && net.V && st && net.V.n - st.n > 14 ? 0.5 : 1);
	let st = null; // game state
	let paused = false;
	let sel = -1; // piece picked with the arrow keys

	/* ---------- clock: every delayed step stops while paused, in a hidden tab or under the menu ---------- */
	const tasks = new Set();
	const held = () => paused || document.hidden || ui.layerOpen;
	const arm = (t) => {
		t.at = performance.now();
		t.id = setTimeout(() => {
			tasks.delete(t);
			t.fn();
		}, t.ms);
	};
	const later = (fn, ms) => {
		const t = { fn, ms: ms * hurry(), id: 0, at: 0 };
		tasks.add(t);
		if (!held()) arm(t);
		return t;
	};
	const sync = () => {
		const h = held();
		tasks.forEach((t) => {
			if (h && t.id) {
				clearTimeout(t.id);
				t.id = 0;
				t.ms = Math.max(0, t.ms - (performance.now() - t.at));
			} else if (!h && !t.id) arm(t);
		});
	};
	const clearTasks = () => {
		tasks.forEach((t) => clearTimeout(t.id));
		tasks.clear();
		if (net) net.next = null;
	};

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'آسان' },
			{ id: 'medium', label: 'متوسط' },
			{ id: 'hard', label: 'زرنگ', hint: 'خطر را حساب می‌کند و فرصت زدن را از دست نمی‌دهد' },
		],
		local: true,
		localTitle: 'دورهمی روی همین گوشی',
		face: 'plain',
		localGo: 'شروع بازی',
		localDesc: 'نوبتی، دو یا چهار نفر روی یک دستگاه',
		online: true,
		table: {
			look: { online: ['آنلاین با آدم واقعی', 'دو تا چهار نفر سر یک میز، هر کس با گوشی خودش.', 'ساختن یا پیدا کردن میز'] },
			ways: {
				title: 'سر کدام میز؟',
				quick: ['همین حالا یک میز پیدا کن', 'سر میزی می‌نشینی که منتظر بازیکن است. اگر نباشد، میز تازه‌ای باز می‌شود.', 'میز پیدا کن'],
				invite: ['با دوستانم', 'میز می‌سازی، لینکش را می‌فرستی و هر وقت دو نفر یا بیشتر شدید شروع می‌کنی.', 'میز بساز'],
			},
			// nothing can happen without me on my own turn; a finished match only waits for «again»
			room: { engine: 'mench', path: '/mench', lobby: (v, kit) => lobbyHtml(v, kit), pace: ({ state: s, seat }) => (s.ph === 'lobby' ? 1500 : s.over ? 2500 : s.turn === seat ? 3000 : 1000) },
		},
		options: [{ key: 'players', label: 'تعداد بازیکن', choices: [[2, '۲ نفر'], [4, '۴ نفر']], value: 2 }],
		summary: () => (st ? st.seats.map((k) => `${net ? names(k) : COLORS[k].name} ${fa(homeCount(k))} از ${fa(st.goal)}`).join(' · ') : ''),
		onStart: (m) => {
			mode = m;
			if (m.type === 'online') return netStart();
			newGame();
		},
		onRoomState: (v) => onView(v),
		onLobby: () => {
			reset();
			seenLobby = true;
		},
		onMenu: () => {
			seenLobby = false;
			reset();
		},
	});
	const reset = () => {
		clearTasks();
		mode = null;
		st = null;
		net = null;
		idle();
	};
	const layerWatch = new MutationObserver(sync);
	layerWatch.observe(ui.root.querySelector('[data-layer]'), { attributes: true, attributeFilter: ['hidden'] });

	const wrap = document.createElement('div');
	wrap.className = 'mn';
	wrap.innerHTML = `<div class="mn-board" data-mn-board>
		<div class="mn-bg" data-mn-bg></div>
		<div class="mn-toks" data-mn-toks></div>
		<button type="button" class="mn-dice" data-mn-dice aria-label="ریختن تاس" disabled><span class="mn-dice__face" data-mn-face>${'<i></i>'.repeat(9)}</span></button>
		<div class="mn-fx" data-mn-fx aria-hidden="true"></div>
		<button type="button" class="mn-self" data-mn-self hidden>ربات به جایت بازی می‌کند. <b>خودم بازی می‌کنم</b></button>
	</div>`;
	ui.board.appendChild(wrap);
	const q = (s) => wrap.querySelector(s);
	const boardEl = q('[data-mn-board]');
	const bgEl = q('[data-mn-bg]');
	const toksEl = q('[data-mn-toks]');
	const diceEl = q('[data-mn-dice]');
	const fxEl = q('[data-mn-fx]');
	const selfEl = q('[data-mn-self]');
	const pipEls = [...q('[data-mn-face]').children];

	const face = (v) => {
		pipEls.forEach((el, i) => el.classList.toggle('on', PIPS[v].includes(i)));
		diceEl.dataset.v = v;
	};

	/* ---------- players ---------- */
	const homeCount = (seat) => st.tok[seat].filter((p) => p === FINISH).length;
	/** My own colour; -1 when everybody plays on this device. */
	const mySeat = () => (net ? net.me : mode && mode.type === 'ai' ? 0 : -1);
	const person = (seat) => net && net.people.find((p) => p.seat === seat);
	/** Not played from this device. */
	const isAi = (seat) => (net ? seat !== net.me || !!person(seat)?.auto : !!mode && mode.type === 'ai' && seat !== 0);
	const names = (seat) => (net ? (seat === net.me ? 'تو' : person(seat)?.nick || `ربات ${COLORS[seat].name}`) : !mode ? COLORS[seat].name : mode.type !== 'ai' ? `بازیکن ${COLORS[seat].name}` : seat === 0 ? 'تو' : `ربات ${COLORS[seat].name}`);
	const colorVars = (seat) => `--pc:${COLORS[seat].c};--pd:${COLORS[seat].d}`;
	let chipEls = {};
	const buildChips = (seats) => {
		wrap.querySelectorAll('.mn-chip').forEach((e) => e.remove());
		chipEls = {};
		seats.forEach((seat) => {
			const el = document.createElement('div');
			el.className = 'mn-chip';
			el.dataset.at = (seat - rot + 4) % 4;
			el.style.cssText = colorVars(seat);
			const local = mode && mode.type === 'local';
			const av = local ? PAWN : net && seat !== net.me && person(seat) ? playerAvatar(person(seat)) : seat === (net ? net.me : 0) ? playerAvatar('me') : playerAvatar({ player: 'mench-bot-' + seat, avatar: { style: 'bot', hue: [0, 140, 48, 220][seat] } });
			el.innerHTML = `<span class="mn-chip__av">${av}</span><span class="mn-chip__txt"><b>${esc(mode ? names(seat) : seat ? 'حریف' : 'تو')}</b><span class="mn-chip__row"><span class="mn-pips">${'<i></i>'.repeat(st ? st.goal : 4)}</span><small></small></span></span>`;
			el.dataset.who = person(seat)?.player || '';
			wrap.appendChild(el);
			chipEls[seat] = el;
		});
	};
	const renderPlayers = () => {
		if (!st) return;
		st.seats.forEach((seat) => {
			const el = chipEls[seat];
			const home = homeCount(seat);
			const on = st.turn === seat && st.phase !== 'over';
			el.classList.toggle('is-on', on);
			el.querySelectorAll('.mn-pips i').forEach((i, n) => i.classList.toggle('on', n < home));
			const p = person(seat);
			const gone = !!p && (p.left || p.auto || !p.online); // a bot plays for them until they are back
			const place = st.place.indexOf(seat);
			el.classList.toggle('is-away', gone);
			el.querySelector('small').textContent = place >= 0 ? `نفر ${RANK_FA[place]}` : gone ? 'فعلاً ربات' : st.caps[seat] ? `${fa(st.caps[seat])} زده` : '';
			el.querySelector('.mn-pips').setAttribute('aria-label', `${fa(home)} از ${fa(st.goal)} رسیده`);
			bgEl.querySelector(`[data-yard="${seat}"]`).classList.toggle('is-on', on);
		});
	};

	/* ---------- pieces ---------- */
	let rot = 0; // quarter turns of the board, online only
	const cellOf = (seat, k, p) => {
		let c = homeCell(seat, k, p);
		for (let i = 0; i < rot; i++) c = [c[1], 14 - c[0]];
		return c;
	};
	const homeCell = (seat, k, p) => {
		if (p < 0 || p === FINISH) return [YARD[seat][0] + YARD_SPOTS[k][0] - 0.5, YARD[seat][1] + YARD_SPOTS[k][1] - 0.5];
		return p <= 50 ? TRACK[abs(seat, p)] : HOME_COL[seat](p - 51);
	};
	const put = (el, x, y) => {
		el.style.setProperty('--x', (((x + 0.5) / 15) * 100).toFixed(2));
		el.style.setProperty('--y', (((y + 0.5) / 15) * 100).toFixed(2));
	};
	let tokEls = [];
	let aims = [];
	const buildTokens = () => {
		toksEl.innerHTML = '';
		fxEl.innerHTML = '';
		aims = [];
		tokEls = [];
		st.seats.forEach((seat) => {
			tokEls[seat] = [0, 1, 2, 3].map((k) => {
				const b = document.createElement('span');
				b.className = 'mn-tok';
				b.style.cssText = colorVars(seat);
				b.dataset.seat = seat;
				b.dataset.k = k;
				b.innerHTML = `${PAWN}<svg class="mn-medal" viewBox="0 0 24 24" aria-hidden="true"><polygon points="${star8(12, 12, 11)}" fill="var(--pc)"/><path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg><b class="mn-tok__n">${fa(k + 1)}</b>`;
				toksEl.appendChild(b);
				return b;
			});
		});
	};
	const OFF = [[-0.2, -0.12], [0.2, 0.14], [0.2, -0.12], [-0.2, 0.14]];
	const render = () => {
		if (!st) return;
		const groups = new Map(); // pieces sharing a square stand side by side
		st.seats.forEach((seat) =>
			st.tok[seat].forEach((p, k) => {
				const [x, y] = cellOf(seat, k, p);
				const key = p < 0 || p === FINISH ? `y${seat}${k}` : `${x},${y}`;
				if (!groups.has(key)) groups.set(key, []);
				groups.get(key).push([seat, k, x, y, p]);
			})
		);
		const can = st.phase === 'move' && !isAi(st.turn) && !(net && net.busy) ? legal(st, st.turn, st.dice) : [];
		groups.forEach((list) =>
			list.forEach(([seat, k, x, y, p], i) => {
				const el = tokEls[seat][k];
				const off = list.length > 1 ? OFF[i % 4] : [0, 0];
				const ok = seat === st.turn && can.includes(k);
				put(el, x + off[0], y + off[1]);
				el.classList.toggle('is-small', list.length > 1);
				el.classList.toggle('is-home', p === FINISH);
				el.classList.remove('is-enter');
				el.classList.toggle('is-can', ok);
				el.classList.toggle('is-sel', ok && k === sel);
				el.style.zIndex = String(10 + Math.round(y * 2) + i);
			})
		);
		// where each movable piece would land (also tappable)
		aims.forEach((a) => a.el.remove());
		aims = can.map((k) => {
			const p = st.tok[st.turn][k];
			const np = p < 0 ? 0 : p + st.dice;
			const [x, y] = np === FINISH ? [7, 7] : cellOf(st.turn, k, np);
			const el = document.createElement('span');
			const hit = np <= 50 && !SAFE.has(abs(st.turn, np)) && occupants(st, abs(st.turn, np), st.turn).length;
			el.className = `mn-aim${hit ? ' is-hit' : ''}${k === sel ? ' is-sel' : ''}`;
			el.style.cssText = colorVars(st.turn);
			el.textContent = hit ? '' : fa(k + 1);
			put(el, x, y);
			toksEl.appendChild(el);
			return { k, el };
		});
	};

	/* ---------- effects ---------- */
	const hop = (el) => !calm && el.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(-26%) scale(1.08)' }, { transform: 'none' }], { duration: STEP + 20, easing: 'ease-out' });
	const fx = (el, frames, duration) => {
		fxEl.appendChild(el);
		const a = el.animate(frames, { duration, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
		a.onfinish = a.oncancel = () => el.remove();
	};
	const pop = (x, y, text, seat) => {
		const el = document.createElement('b');
		el.className = 'mn-pop';
		el.textContent = text;
		el.style.cssText = colorVars(seat);
		put(el, Math.min(12, Math.max(2, x)), Math.max(1.4, y - 0.9));
		fx(el, calm ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translateY(60%) scale(.7)' }, { opacity: 1, transform: 'none', offset: 0.2 }, { opacity: 1, transform: 'translateY(-20%)', offset: 0.75 }, { opacity: 0, transform: 'translateY(-70%)' }], 1200);
	};
	const burst = (x, y, seat, n = 10) => {
		if (calm) return;
		for (let i = 0; i < n; i++) {
			const el = document.createElement('i');
			el.className = 'mn-bit';
			el.style.cssText = colorVars(seat);
			put(el, x, y);
			const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
			const r = 26 + Math.random() * 30;
			fx(el, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(.3)` }], 480 + Math.random() * 220);
		}
	};
	const buzz = (p) => api.touch && navigator.vibrate && navigator.vibrate(p);

	/* ---------- game start ---------- */
	const board = (seats) => {
		bgEl.innerHTML = boardSvg(seats, rot);
		buildChips(seats);
	};
	const newGame = () => {
		clearTasks();
		st = freshState(Number(mode && mode.options && mode.options.players) === 4 ? [0, 1, 2, 3] : [0, 2]);
		board(st.seats);
		buildTokens();
		face(6);
		turnStart();
	};
	const idle = () => {
		rot = 0;
		selfEl.hidden = true;
		board([0, 2]);
		toksEl.innerHTML = '';
		fxEl.innerHTML = '';
		face(6);
		diceEl.disabled = true;
		diceEl.className = 'mn-dice';
		diceEl.style.setProperty('--dc', '#64748b');
	};

	/* ---------- turn flow ---------- */
	const status = (t, tone = '') => ui.status(t, tone);
	const turnStart = (note = '') => {
		if (!st || st.phase === 'over') return;
		st.phase = 'roll';
		st.dice = 0;
		sel = -1;
		const ai = isAi(st.turn);
		diceEl.style.setProperty('--dc', COLORS[st.turn].c);
		diceEl.disabled = ai;
		diceEl.setAttribute('aria-label', 'ریختن تاس');
		diceEl.classList.remove('is-rolling');
		diceEl.classList.toggle('is-ready', !ai);
		if (net) {
			net.note = note;
			net.busy = true; // until netNext() has looked: the next throw may already be known
		}
		renderPlayers();
		render();
		if (net) return netNext();
		if (ai) {
			status(note || `نوبت ${names(st.turn)}…`);
			later(roll, 480);
		} else status(note || (mode.type === 'ai' ? 'نوبت توست: تاس بریز' : `نوبت ${names(st.turn)}: تاس بریز`), 'turn');
	};

	/** `known` = a throw that the server has already told; without it my own tap asks for one. */
	const roll = (known = 0) => {
		if (!st || st.phase !== 'roll') return;
		if (net && !known) net.send({ a: 'roll', n: st.n });
		st.phase = 'rolling';
		st.pre = { sixes: st.sixes, tries: st.tries };
		diceEl.disabled = true;
		diceEl.classList.remove('is-ready');
		diceEl.classList.add('is-rolling');
		api.sfx('click');
		if (!isAi(st.turn)) buzz(10);
		let v = net ? known : (st.dice = 1 + Math.floor(Math.random() * 6));
		let n = calm ? 5 : 0;
		const spin = () => {
			if (net && !v) v = netTake(); // the die keeps turning until the server has answered
			face(1 + Math.floor(Math.random() * 6));
			later(++n < 6 || !v ? spin : () => afterRoll(v), 62);
		};
		spin();
	};

	const afterRoll = (v) => {
		diceEl.classList.remove('is-rolling');
		face(v);
		diceEl.setAttribute('aria-label', `تاس: ${fa(v)}`);
		st.dice = v;
		st.rolls++;
		const seat = st.turn;
		const ai = isAi(seat);
		if (v === 6 && ++st.sixes === 3) {
			api.sfx('wrong');
			status(`سه شش پشت‌سرهم! نوبت ${names(seat)} سوخت`, 'loss');
			return later(nextTurn, 1100);
		}
		const opts = legal(st, seat, v);
		if (!opts.length) {
			// a 6 always has a move while a piece is in the yard; without one it still gives another roll
			const stuck = !onTrack(st, seat);
			const left = stuck ? TRIES - ++st.tries : 0;
			if (v === 6) return status('شش آمد ولی حرکتی نیست؛ دوباره'), later(turnStart, 900);
			if (left > 0) {
				status(`برای بیرون آمدن ۶ لازم است؛ ${fa(left)} فرصت دیگر`);
				return later(() => turnStart(ai ? '' : `دوباره تاس بریز؛ ${fa(left)} فرصت داری`), 520);
			}
			status(stuck ? 'شش نیامد؛ نوبت نفر بعد' : `با ${fa(v)} حرکتی نیست؛ نوبت نفر بعد`);
			return later(nextTurn, 800);
		}
		if (net) {
			// one possible piece, a bot or somebody quick: the server already knows it
			st.phase = 'move';
			return netNext();
		}
		if (ai) return later(() => move(seat, aiChoose(st, seat, v, opts, mode.level || 'medium'), v), 360);
		if (new Set(opts.map((k) => st.tok[seat][k])).size === 1) return later(() => move(seat, opts[0], v), 260);
		st.phase = 'move';
		askPiece();
	};
	const askPiece = () => {
		render();
		status(api.touch ? 'کدام مهره؟ روی مهره روشن بزن' : 'کدام مهره؟ کلیک کن یا کلید شماره‌اش را بزن', 'turn');
	};

	const move = (seat, k, v) => {
		if (!st || st.phase === 'anim' || st.phase === 'over') return;
		st.saved = pack(); // a reload in the middle of the animation replays this same dice
		st.phase = 'anim';
		sel = -1;
		render();
		const from = st.tok[seat][k];
		const target = from < 0 ? 0 : from + v;
		const el = tokEls[seat][k];
		status(from < 0 ? `${names(seat)}: یک مهره بیرون آمد` : `${names(seat)}: ${fa(v)} خانه جلو`);
		const stepTo = (p) => {
			st.tok[seat][k] = p;
			api.sfx('flip');
			render();
			el.style.zIndex = '60';
			hop(el);
			if (p === FINISH) {
				put(el, 7, 7);
				el.classList.remove('is-home');
				el.classList.add('is-enter');
			}
			if (p < target) later(() => stepTo(p + 1), STEP);
			else later(() => landed(seat, k, target, v), p === FINISH ? STEP * 2 : STEP);
		};
		stepTo(from < 0 ? 0 : from + 1);
	};

	const landed = (seat, k, p, v) => {
		let bonus = '';
		const ai = isAi(seat);
		const me = mySeat();
		const you = seat === me && !ai;
		const [x, y] = p === FINISH ? [7, 6] : cellOf(seat, k, p);
		const caps = p <= 50 && !SAFE.has(abs(seat, p)) ? occupants(st, abs(seat, p), seat) : [];
		if (caps.length) {
			caps.forEach(([s2, k2]) => {
				if (seat === me) st.best = Math.max(st.best, st.tok[s2][k2]);
				st.tok[s2][k2] = -1;
				st.lost[s2]++;
				tokEls[s2][k2].classList.add('is-hit');
				later(() => tokEls[s2] && tokEls[s2][k2].classList.remove('is-hit'), 600);
				burst(x, y, s2);
			});
			st.caps[seat] += caps.length;
			bonus = you ? 'زدی! یک تاس جایزه' : ai && caps.some(([s2]) => s2 === me) ? 'مهره‌ات را زد و جایزه گرفت' : `${names(seat)} زد؛ یک تاس جایزه`;
			api.sfx(ai && caps.some(([s2]) => s2 === me) ? 'hurt' : 'hit');
			buzz([20, 30, 20]);
			pop(x, y, caps.length > 1 ? `${fa(caps.length)} تا با هم!` : you ? 'زدی!' : 'زده شد!', seat);
			if (you) {
				api.unlock('capture');
				if (st.caps[me] >= 3) api.unlock('hunter');
			}
		}
		if (p === FINISH) {
			bonus = ai ? 'یک مهره رساند؛ دوباره می‌ریزد' : 'رسید! یک تاس جایزه';
			api.sfx('coin');
			burst(7, 7, seat, 14);
			pop(x, y, 'رسید!', seat);
			if (you) api.unlock('home');
		}
		render();
		renderPlayers();
		if (homeCount(seat) >= st.goal) return net ? netPlaced(seat) : win(seat);
		if (v === 6 || bonus) {
			if (v !== 6) st.sixes = 0;
			st.tries = 0;
			return later(() => turnStart(bonus || (ai ? 'شش آورد؛ دوباره می‌ریزد' : 'شش آوردی: دوباره تاس بریز')), bonus ? 520 : 260);
		}
		later(nextTurn, 160);
	};

	const nextTurn = () => {
		if (!st) return;
		st.sixes = 0;
		st.tries = 0;
		do st.turn = st.seats[(st.seats.indexOf(st.turn) + 1) % st.seats.length];
		while (st.place.includes(st.turn));
		turnStart();
	};

	const win = (seat) => {
		st.phase = 'over';
		diceEl.disabled = true;
		renderPlayers();
		render();
		const caps = st.caps[seat];
		if (mode.type === 'local') {
			api.sfx('level');
			status(`${names(seat)} برد!`, 'win');
			const rest = st.seats.filter((s) => s !== seat).map((s) => `${COLORS[s].name} ${fa(homeCount(s))} مهره رساند`);
			return later(() => ui.result({ title: `${COLORS[seat].name} برد!`, text: `${caps ? `${fa(caps)} مهره زد و ` : ''}هر چهار مهره را زودتر رساند؛ ${rest.join('، ')}.`, tone: 'win', onPrimary: newGame }), 900);
		}
		const lost = st.lost[0];
		if (seat === 0) {
			const lvl = mode.level || 'medium';
			api.unlock('win');
			if (lvl === 'hard') api.unlock('win_hard');
			if (!lost) api.unlock('clean');
			const pts = Math.min(6000, Math.round(LEVEL_PTS[lvl] * (st.seats.length === 4 ? 1.5 : 1) + caps * 60 + (lost ? 0 : 300)));
			api.sfx('level');
			status('بردی!', 'win');
			burst(7, 7, 0, 18);
			const what = `${st.seats.length === 4 ? 'از سه ربات' : 'از ربات'} «${LEVEL_FA[lvl]}» بردی: ${caps ? fa(caps) : 'هیچ'} مهره${caps ? '' : '‌ای ن'}${caps ? ' ' : ''}زدی و ${lost ? `${fa(lost)} مهره از دست دادی` : 'هیچ مهره‌ای از دست ندادی'}.`;
			const best = st.best > 5 ? ` بهترین لحظه: زدن مهره‌ای که ${fa(st.best)} خانه راه آمده بود.` : '';
			const tip = !caps ? 'هر مهره‌ای که بزنی ۶۰ امتیاز و یک تاس اضافه دارد.' : lost ? 'اگر هیچ مهره‌ای از دست ندهی ۳۰۰ امتیاز جایزه می‌گیری.' : lvl !== 'hard' ? 'سطح بالاتر امتیاز بیشتری دارد.' : 'رکوردت را با زدن مهره‌های بیشتر بالا ببر.';
			return later(() => api.over({ score: pts, meta: { mode: lvl, result: 'win', players: st.seats.length, summary: `${what}${best} ${tip}` } }), 1100);
		}
		api.sfx('over');
		status(`${names(seat)} برد`, 'loss');
		const mine = homeCount(0);
		const tip = lost > 2 ? `${fa(lost)} بار مهره‌ات را زدند؛ مهره را روی خانه‌های ستاره نگه دار، آنجا امن است.` : !st.caps[0] ? 'این بار دنبال زدن باش: هر مهره‌ای که بزنی یک تاس اضافه می‌گیری.' : 'با هر ۶ یک مهره تازه بیرون بیاور تا انتخاب بیشتری داشته باشی.';
		later(() => ui.result({ title: mine === 3 ? 'خیلی نزدیک بود!' : 'این بار نشد', text: `${names(seat)} زودتر رسید؛ تو ${mine ? `${fa(mine)} مهره رسانده بودی` : 'هنوز مهره‌ای نرسانده بودی'}. ${tip}`, tone: 'loss', onPrimary: newGame }), 1000);
	};

	/* ---------- online: the server's events, played one after another ---------- */
	let seenLobby = false; // the match began while this page was looking: show it from the first throw
	const netStart = () => {
		st = null;
		const my = (net = { me: ui.room.view.seat, people: [], V: null, busy: true, note: '', bad: 0, gone: new Set() });
		net.send = (m) =>
			ui.room
				.move(m)
				.catch(() => ({ ok: false, message: 'اینترنت قطع شد؛ دوباره بزن.' }))
				.then((res) => {
					if (net !== my || res.ok) return;
					netSnap(); // refused or lost: show the board as the server has it
					if (res.message && res.code !== 'stale') status(res.message, 'loss');
				});
		api.setScore(0);
	};
	const onView = (view) => {
		if (!net || !view.state || view.state.ph !== 'play') return;
		net.me = view.seat;
		net.people = view.players;
		net.V = view.state;
		if (view.now) net.off = view.now - Date.now() / 1000;
		view.players.forEach((p) => {
			const away = p.left || !p.online;
			if (p.seat === net.me || away === net.gone.has(p.seat)) return;
			net.gone[away ? 'add' : 'delete'](p.seat);
			if (st && !net.V.over) api.toast(`<span>${away ? `${esc(p.nick)} رفت؛ فعلاً ربات جایش بازی می‌کند.` : `${esc(p.nick)} برگشت.`}</span>`);
		});
		selfEl.hidden = !person(net.me)?.auto || net.V.over || net.V.place.includes(net.me);
		if (!st || st.m !== net.V.m) return netOpen();
		if (Object.keys(chipEls).some((seat) => (chipEls[seat].dataset.who || '') !== (person(Number(seat))?.player || ''))) buildChips(st.seats); // a late friend took a bot's chair
		renderPlayers();
		netNext();
	};
	/** First look at a match. */
	const netOpen = () => {
		clearTasks();
		const v = net.V;
		rot = net.me;
		st = { ...freshState(v.seats, v.goal), m: v.m, turn: v.first };
		if (!seenLobby || v.n > 40 || v.n > v.log.length) return netSnap(true);
		board(st.seats);
		buildTokens();
		face(6);
		turnStart(v.first === net.me ? 'تاس به نام تو افتاد؛ تو شروع می‌کنی' : '');
	};
	/** The board exactly as the server has it, without a film. */
	const netSnap = (first = false) => {
		clearTasks();
		const v = net.V;
		Object.assign(st, { m: v.m, seats: v.seats, goal: v.goal, tok: v.tok.map((a) => a.slice()), turn: v.turn, dice: v.dice, sixes: v.six, tries: v.try, caps: v.caps.slice(), lost: v.lost.slice(), place: v.place.slice(), n: v.n, more: v.more, phase: v.over ? 'over' : v.dice ? 'move' : 'roll' });
		sel = -1;
		net.busy = true;
		board(st.seats);
		buildTokens();
		face(v.dice || 6);
		diceEl.disabled = true;
		diceEl.className = 'mn-dice';
		diceEl.style.setProperty('--dc', COLORS[st.turn].c);
		renderPlayers();
		render();
		if (v.over) return netOver(first);
		netNext();
	};
	/** The next event this page has not shown yet; '' = up to date, null = too far behind. */
	const netPeek = () => {
		const { n, log } = net.V;
		if (net.V.m !== st.m || n - st.n > 60 || n - st.n > log.length) return null;
		return n > st.n ? log[log.length - (n - st.n)] : '';
	};
	/** Answer to my own tap on the die. */
	const netTake = () => {
		const c = Number(netPeek());
		if (c) st.n++;
		return c || 0;
	};
	const netNext = () => {
		if (!net || !st || !net.V || !['roll', 'move', 'over'].includes(st.phase) || net.next) return;
		const c = netPeek();
		const roll1 = c > 0;
		if (c === null || (roll1 && st.phase !== 'roll') || (c >= 'a' && c <= 'd' && st.phase !== 'move')) return netSnap();
		if (!c) return st.n > net.V.n ? null : netIdle();
		if (c === 'm' || c === 'x') {
			st.n++;
			if (c === 'x') return ((st.phase = 'over'), netOver());
			// the others want their places: the result makes room for the board
			clearTasks();
			if (ui.root.querySelector('.mn-places')) ui.hideLayer();
			st.more = true;
			st.phase = 'roll';
			leaveTrack(st.place[0]);
			return nextTurn();
		}
		net.busy = true;
		diceEl.disabled = true;
		diceEl.classList.remove('is-ready');
		const bot = !person(st.turn);
		if (roll1) status(net.note || `نوبت ${names(st.turn)}…`);
		net.next = later(
			() => {
				net.next = null;
				st.n++;
				if (roll1) roll(Number(c));
				else move(st.turn, 'abcd'.indexOf(c), st.dice);
			},
			roll1 ? (net.note ? 420 : bot ? 380 : 120) : 300
		);
	};
	/** Everything shown: compare with the server, then wait for a person. */
	const netIdle = () => {
		const v = net.V;
		if (st.phase === 'over') return;
		if (v.over || v.turn !== st.turn || v.dice !== (st.phase === 'move' ? st.dice : 0) || v.tok.join() !== st.tok.join()) {
			net.bad++;
			return netSnap();
		}
		const mine = !isAi(st.turn);
		net.busy = !mine;
		if (st.phase === 'move') return mine ? askPiece() : (render(), status(`${names(st.turn)} مهره‌اش را انتخاب می‌کند…`));
		diceEl.disabled = !mine;
		diceEl.classList.toggle('is-ready', mine);
		status(net.note || (mine ? 'نوبت توست: تاس بریز' : `نوبت ${names(st.turn)}…`), mine ? 'turn' : '');
	};
	/** A finished player's other pieces leave the board (short matches). */
	const leaveTrack = (seat) => {
		st.tok[seat] = st.tok[seat].map((p) => (p === FINISH ? p : -1));
		render();
	};
	const netPlaced = (seat) => {
		st.place.push(seat);
		const left = st.seats.filter((x) => !st.place.includes(x));
		if (left.length === 1) st.place.push(left[0]);
		if (left.length === 1 || !st.more) {
			st.phase = 'over';
			return netOver();
		}
		renderPlayers();
		status(`${names(seat)} نفر ${RANK_FA[st.place.length - 1]} ${seat === net.me ? 'شدی' : 'شد'}`, seat === net.me ? 'win' : '');
		later(() => {
			leaveTrack(seat);
			nextTurn();
		}, 1100);
	};
	/** `quiet` = the end was not seen on this page (a reload). */
	const netOver = (quiet = false) => {
		const my = st.place.indexOf(net.me);
		const won = my === 0;
		const rest = st.seats.filter((x) => !st.place.includes(x)).sort((a, b) => homeCount(b) - homeCount(a) || st.tok[b].reduce((n, p) => n + p, 0) - st.tok[a].reduce((n, p) => n + p, 0));
		net.busy = true;
		diceEl.disabled = true;
		selfEl.hidden = true;
		renderPlayers();
		render();
		if (won && !st.more && !quiet) {
			burst(7, 7, net.me, 18);
			if (!st.lost[net.me]) api.unlock('clean');
		}
		status(won ? 'بردی!' : my > 0 && st.seats.length > 2 ? `نفر ${RANK_FA[my]} شدی` : `${names(st.place[0])} برد`, won ? 'win' : '');
		const row = (seat, i) => `<li style="${colorVars(seat)}"${seat === net.me ? ' class="is-me"' : ''}><i>${i >= 0 ? fa(i + 1) : ''}</i>${PAWN}<b>${esc(names(seat))}</b><small>${homeCount(seat) ? `${fa(homeCount(seat))} مهره رسید` : 'هنوز مهره‌ای نرسید'}${st.caps[seat] ? `، ${fa(st.caps[seat])} زد` : ''}</small></li>`;
		const more = !st.more && my < 0 && rest.length > 1;
		later(
			() =>
				ui.tableResult({
					won,
					seen: quiet || st.more,
					title: won ? 'بردی!' : my > 0 && st.seats.length > 2 ? `نفر ${RANK_FA[my]} شدی` : `${names(st.place[0])} برد`,
					text: more ? 'هنوز جای دوم مانده؛ می‌خواهی ادامه بدهی؟' : won ? `زودتر از بقیه ${fa(st.goal)} مهره‌ات را رساندی.` : 'یک دست دیگر، شاید تاس با تو باشد.',
					html: `<ol class="mn-places">${st.place.map(row).join('')}${rest.map((x) => row(x, -1)).join('')}</ol>${more ? `<button type="button" class="${BTN_PRIMARY} col-span-2" data-tb="more" data-autofocus>ادامه برای جاهای بعدی</button>` : ''}<button type="button" class="${more ? BTN_GHOST : BTN_PRIMARY}" data-tb="again"${more ? '' : ' data-autofocus'}>یک بازی دیگر</button>`,
				}),
			quiet ? 60 : 1100
		);
	};

	/** Lobby of the table: the four colours as they lie on the board (`kit` = top, heading, invite from lib/match.js). */
	const lobbyHtml = (v, kit) => {
		const { opts } = v.state;
		v.at ||= Date.now() / 1000; // the same answer may be drawn again later
		const end = v.state.go && v.state.go - v.now + v.at; // on the clock of this device
		const wait = Math.max(1, Math.ceil(end - Date.now() / 1000));
		const n = v.players.length;
		const bots = opts.bots ? Math.max(0, opts.size - n) : 0;
		const chair = (seat) => {
			const p = v.players.find((x) => x.seat === seat);
			const { name } = COLORS[seat];
			if (p) return `<div class="mn-chair" style="${colorVars(seat)}">${playerAvatar(p.seat === v.seat ? 'me' : p, 44)}<span><b>${esc(p.nick)}</b><small>${p.seat === v.seat ? `تو، ${name}` : name}</small></span></div>`;
			return `<button type="button" class="mn-chair is-free" data-tb="seat" data-c="${seat}" style="${colorVars(seat)}" aria-label="رنگ ${name} را برمی‌دارم">${PAWN}<span><b>${name}</b><small>این رنگ را می‌خواهم</small></span></button>`;
		};
		const set = (key, label, choices) =>
			`<div class="mn-set"><span>${label}</span><div role="group" aria-label="${label}">${choices.map(([val, l]) => `<button type="button" data-tb="${key}" data-t="${val}" aria-pressed="${opts[key] === val}"${key === 'size' && val < n ? ' disabled' : ''}>${l}</button>`).join('')}</div></div>`;
		const host = v.players[0];
		const count = [`${fa(n)} نفر`, bots ? `${fa(bots)} ربات` : ''].filter(Boolean).join(' و ');
		const start = v.host ? `<button type="button" class="mxm-go" data-tb="start"${n < 2 ? ' disabled' : ''}>${n < 2 ? 'منتظر نفر دوم…' : `شروع با ${count}`}</button>` : n < 2 ? '' : `<p class="mxm-sub">هر وقت ${esc(host.nick)} شروع را بزند، بازی شروع می‌شود.</p>`;
		return `${kit.top}
			${kit.heading(n < 2 ? (v.public ? 'منتظر بازیکن…' : 'منتظر دوستانت…') : 'میز منچ', n < 2 ? (v.public ? 'همین‌جا بمان؛ هر کس دنبال میز بگردد، اینجا می‌نشیند.' : 'لینک را بفرست و همین‌جا بمان. از دو نفر می‌شود شروع کرد.') : 'رنگت را انتخاب کن؛ روی گوشی هر کس، خانه خودش پایین صفحه است.')}
			<div class="mn-chairs">${[1, 2, 0, 3].map(chair).join('')}</div>
			${end ? `<p class="mn-go" role="status">بازی تا <b data-mn-go="${end}">${fa(wait)}</b> ثانیه دیگر خودش شروع می‌شود${n < opts.size ? '؛ شاید یکی دیگر هم برسد' : ''}.</p>` : ''}
			<p class="mxm-err" data-mx-err role="alert"></p>
			${n < 2 && !v.public ? kit.invite : start}
			${v.host ? `<div class="mn-sets">${set('size', 'چند نفره؟', [[2, '۲'], [3, '۳'], [4, '۴']])}${set('bots', 'جای خالی', [[0, 'خالی بماند'], [1, 'ربات بنشیند']])}${set('goal', 'طول بازی', [[2, 'کوتاه، ۲ مهره'], [4, 'کامل، ۴ مهره']])}</div>` : `<p class="mxm-sub">${opts.goal === 4 ? 'بازی کامل: هر چهار مهره باید برسد.' : 'بازی کوتاه: هر که زودتر دو مهره برساند.'}</p>`}
			${n < 2 && !v.public ? start : kit.invite}
			${n < 2 ? '<button type="button" class="mxm-small" data-tb="robots">تا بیایند با ربات بازی می‌کنم</button>' : ''}
			<button type="button" class="mxm-small" data-mx="cancel">از این میز می‌روم</button>`;
	};
	L.on(ui.root, 'click', (e) => {
		const b = e.target.closest('[data-tb], [data-mn-self]');
		if (!b || !ui.room) return;
		api.sfx('click');
		const a = b.dataset.tb || 'back';
		if (a === 'robots') return ui.meanwhile({ type: 'ai', level: 'medium', options: { players: 4 } });
		const once = ['start', 'again', 'more'].includes(a);
		if (once) b.disabled = true;
		ui.room
			.move(a === 'seat' ? { a, c: Number(b.dataset.c) } : KEYS.includes(a) ? { a: 'opts', [a]: Number(b.dataset.t) } : { a })
			.catch(() => ({ ok: false, message: 'اینترنت قطع شد؛ دوباره بزن.' }))
			.then((res) => {
				if (once) b.disabled = false;
				const err = ui.root.querySelector('[data-mx-err]');
				if (err && !res.ok && res.message) err.textContent = res.message;
			});
	});
	/** Count-down of a public lobby, and the last seconds of my own turn before the bot plays it. */
	const clock = setInterval(() => {
		const go = ui.root.querySelector('[data-mn-go]');
		if (go) go.textContent = fa(Math.max(1, Math.ceil(go.dataset.mnGo - Date.now() / 1000)));
		if (!net || !st || net.busy || ui.layerOpen || !net.V.dl) return;
		const left = Math.ceil(net.V.dl - (Date.now() / 1000 + (net.off || 0)));
		if (left <= 10 && left > 0) status(`${st.phase === 'move' ? 'مهره‌ات را انتخاب کن' : 'تاس بریز'}؛ ${fa(left)} ثانیه وقت داری`, 'turn');
	}, 500);

	/* ---------- input ---------- */
	const humanTurn = () => api.running && !paused && st && mode && !isAi(st.turn) && !ui.layerOpen && !(net && net.busy);
	const pickToken = (k) => {
		if (legal(st, st.turn, st.dice).includes(k)) {
			if (net) net.send({ a: 'go', k, n: st.n++ }); // it moves at once; the server only confirms it
			move(st.turn, k, st.dice);
		} else api.sfx('wrong');
	};
	L.on(boardEl, 'click', (e) => {
		if (!humanTurn()) return;
		if (st.phase === 'roll') return roll(); // rolling is the only thing to do: the whole board is the button
		if (st.phase !== 'move') return;
		// nearest movable piece (or its landing square) to the tap point
		const cell = boardEl.clientWidth / 15;
		const dist = (el) => {
			const b = el.getBoundingClientRect();
			return Math.hypot(b.left + b.width / 2 - e.clientX, b.top + b.height / 2 - e.clientY);
		};
		let best = -1;
		let bd = cell * 2.4;
		aims.forEach((a) => {
			const d = Math.min(dist(tokEls[st.turn][a.k]), dist(a.el) + cell * 0.35);
			if (d < bd) ((bd = d), (best = a.k));
		});
		if (best >= 0) pickToken(best);
	});
	L.on(window, 'keydown', (e) => {
		if (!humanTurn() || e.ctrlKey || e.metaKey || e.altKey) return;
		const el = e.target.closest ? e.target : document.body;
		if (el.closest('input, textarea, dialog')) return;
		const go = e.key === ' ' || e.key === 'Enter';
		if (go) {
			if (el !== diceEl && el.closest('button, a, summary')) return; // a focused button keeps its own key
			e.preventDefault();
			if (e.repeat) return;
			if (st.phase === 'roll') roll();
			else if (st.phase === 'move' && sel >= 0) pickToken(sel);
			return;
		}
		if (st.phase !== 'move') return;
		const n = e.key.length === 1 ? Math.max('1234'.indexOf(e.key), '۱۲۳۴'.indexOf(e.key)) : -1;
		if (n >= 0) {
			e.preventDefault();
			pickToken(n);
		} else if (/^Arrow/.test(e.key)) {
			e.preventDefault();
			const opts = legal(st, st.turn, st.dice);
			const d = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
			sel = sel < 0 ? opts[d > 0 ? 0 : opts.length - 1] : opts[(opts.indexOf(sel) + d + opts.length) % opts.length];
			render();
			status('Enter یعنی همین مهره برود', 'turn');
		}
	});
	L.on(document, 'visibilitychange', sync);

	/* ---------- save / restore ---------- */
	const pack = () => {
		const pre = (st.phase !== 'roll' && st.pre) || st;
		return { tok: st.tok.map((a) => a.slice()), turn: st.turn, seats: st.seats, caps: st.caps.slice(), lost: st.lost.slice(), rolls: st.rolls, best: st.best, dice: st.phase === 'roll' ? 0 : st.dice, sixes: pre.sixes, tries: pre.tries };
	};

	idle();

	const inst = {
		noAutoPause: true,
		/** test/debug hook (read-only use) */
		get _s() {
			return st;
		},
		get _net() {
			return net;
		},
		serialize() {
			if (!st || !mode || net || st.phase === 'over') return null;
			return st.phase === 'anim' ? st.saved : pack();
		},
		restore(d) {
			if (!d || !mode || !Array.isArray(d.tok) || d.tok.length !== 4 || !Array.isArray(d.seats) || !d.seats.includes(d.turn)) return;
			clearTasks();
			const n = (v, max) => Math.min(max, Math.max(0, Math.floor(Number(v) || 0)));
			const four = (a) => [0, 1, 2, 3].map((i) => n(a && a[i], 999));
			st = freshState(d.seats.length === 4 ? [0, 1, 2, 3] : [0, 2]);
			Object.assign(st, { tok: d.tok.map((a) => [0, 1, 2, 3].map((k) => n(Number(a[k]) + 1, FINISH + 1) - 1)), turn: d.turn, caps: four(d.caps), lost: four(d.lost), rolls: n(d.rolls, 9999), best: n(d.best, 50), sixes: n(d.sixes, 2), tries: n(d.tries, TRIES - 1) });
			board(st.seats);
			buildTokens();
			turnStart();
			const v = n(d.dice, 6);
			if (v) {
				// the dice was already thrown: same number again, no re-roll by reloading
				clearTasks();
				st.phase = 'rolling';
				st.pre = { sixes: st.sixes, tries: st.tries };
				st.dice = v;
				diceEl.disabled = true;
				diceEl.classList.remove('is-ready');
				later(() => afterRoll(v), 300);
			}
		},
		start(opts = {}) {
			paused = false; // the shell pauses the engine on game over and never resumes it before a new run
			clearTasks();
			ui.start(opts);
		},
		pause() {
			paused = true;
			sync();
		},
		resume() {
			paused = false;
			sync();
		},
		destroy() {
			clearTasks();
			clearInterval(clock);
			layerWatch.disconnect();
			L.off();
			ui.destroy();
			stage.classList.remove('mn-stage');
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
	};
	inst._r = { legal, occupants, onTrack, aiChoose, freshState, abs, SAFE, FINISH, TRIES, tasks, onView, ui };
	stage.kmprDebug = inst; // QC hook (tools/game-qc/new-games)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
