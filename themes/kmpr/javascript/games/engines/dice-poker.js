/**
 * «پوکر تاس» — an original poker-dice duel set in a tea house (قهوه‌خانه).
 * Five dice, up to three rolls per turn, hold any dice between rolls; best hand wins the hand,
 * first to win the majority of 3/5/7 hands wins the match.
 * Modes: vs AI (3 levels), local pass-and-play, and ONLINE rooms — online every die is rolled on the
 * server (inc/games-dice.php), the client only says which dice it holds.
 * The local game uses the very same state shape and rules as the server handler.
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar } from '../lib/match.js';
import { fa, listeners } from '../lib/util.js';

export const achievements = CATALOG['dice-poker'].achievements;

const ROLLS = 3;
export const RANKS = ['هیچ', 'جفت', 'دو جفت', 'سه‌تایی', 'ردیف', 'فول', 'چهارتایی', 'پنج‌تایی'];
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

/* ---------- rules (mirror of inc/games-dice.php) ---------- */
export function evalHand(dice) {
	const c = {};
	dice.forEach((d) => (c[d] = (c[d] || 0) + 1));
	const g = Object.entries(c).map(([f, n]) => [n, Number(f)]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
	const counts = g.map((x) => x[0]);
	const faces = g.map((x) => x[1]);
	const s = [...dice].sort((a, b) => a - b);
	const straight = g.length === 5 && s[4] - s[0] === 4;
	let rank = 0;
	if (counts[0] === 5) rank = 7;
	else if (counts[0] === 4) rank = 6;
	else if (counts[0] === 3 && counts[1] === 2) rank = 5;
	else if (straight) rank = 4;
	else if (counts[0] === 3) rank = 3;
	else if (counts[0] === 2 && counts[1] === 2) rank = 2;
	else if (counts[0] === 2) rank = 1;
	return [rank, ...faces];
}
export const cmpHand = (a, b) => {
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		const d = (a[i] || 0) - (b[i] || 0);
		if (d) return d;
	}
	return 0;
};
const roll6 = () => 1 + Math.floor(Math.random() * 6);

const initState = (best, prev) => {
	const first = prev ? 1 - prev.first : 0;
	return {
		best_of: best, need: Math.ceil(best / 2), hand: 1, first, starter: first, turn: first,
		dice: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]], held: [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
		rolls: [0, 0], done: [false, false], score: [0, 0], last: null, winner: null, over: false, seq: 0,
		series: prev ? prev.series : [0, 0, 0],
	};
};
const localMove = (s, seat, move) => {
	if (s.over || s.turn !== seat || s.done[seat]) return null;
	if (move.a === 'roll') {
		if (s.rolls[seat] >= ROLLS) return null;
		const hold = s.rolls[seat] === 0 ? [0, 0, 0, 0, 0] : move.hold.map((v) => (v ? 1 : 0));
		s.dice[seat] = s.dice[seat].map((d, i) => (hold[i] ? d : roll6()));
		s.held[seat] = hold;
		s.rolls[seat]++;
		s.seq++;
		if (s.rolls[seat] >= ROLLS) stand(s, seat);
		return s;
	}
	if (move.a === 'stand' && s.rolls[seat] > 0) {
		stand(s, seat);
		return s;
	}
	return null;
};
const stand = (s, seat) => {
	s.done[seat] = true;
	if (!s.done[1 - seat]) {
		s.turn = 1 - seat;
		return;
	}
	const h = [evalHand(s.dice[0]), evalHand(s.dice[1])];
	const c = cmpHand(h[0], h[1]);
	const w = c === 0 ? 'draw' : c > 0 ? 0 : 1;
	if (w !== 'draw') s.score[w]++;
	s.last = { hand: s.hand, dice: s.dice.map((d) => [...d]), rank: [h[0][0], h[1][0]], winner: w };
	for (const p of [0, 1]) {
		if (s.score[p] >= s.need) {
			s.over = true;
			s.winner = p;
			s.series[p]++;
			return;
		}
	}
	s.hand++;
	s.starter = 1 - s.starter;
	s.turn = s.starter;
	s.dice = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
	s.held = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]];
	s.rolls = [0, 0];
	s.done = [false, false];
};

/* ---------- AI ---------- */
function aiDecide(s, seat, level) {
	if (s.rolls[seat] === 0) return { a: 'roll', hold: [0, 0, 0, 0, 0] };
	const dice = s.dice[seat];
	const h = evalHand(dice);
	const rank = h[0];
	const opp = s.done[1 - seat] ? evalHand(s.dice[1 - seat]) : null;
	if (rank >= 5 && !(rank === 6 && level === 'hard' && s.rolls[seat] < ROLLS && (!opp || cmpHand(h, opp) <= 0))) return { a: 'stand' };
	if (opp && level !== 'easy' && cmpHand(h, opp) > 0 && (rank >= 3 || level === 'medium')) return { a: 'stand' };
	if (rank === 4) return { a: 'stand' };
	if (level === 'easy') {
		if (rank >= 1 && Math.random() < 0.35) return { a: 'stand' };
		return { a: 'roll', hold: dice.map(() => (Math.random() < 0.4 ? 1 : 0)) };
	}
	const c = {};
	dice.forEach((d) => (c[d] = (c[d] || 0) + 1));
	// straight draw: 4 distinct in a run of 5 (1–5 or 2–6) when we have no pair worth keeping
	if (rank <= 1 && level === 'hard') {
		for (const run of [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6]]) {
			const have = run.filter((f) => c[f]);
			if (have.length >= 4) {
				const used = new Set();
				return { a: 'roll', hold: dice.map((d) => (run.includes(d) && !used.has(d) ? (used.add(d), 1) : 0)) };
			}
		}
	}
	if (rank >= 1) return { a: 'roll', hold: dice.map((d) => (c[d] >= 2 ? 1 : 0)) };
	const hi = Math.max(...dice);
	let kept = false;
	return { a: 'roll', hold: dice.map((d) => (level === 'hard' && d === hi && !kept ? ((kept = true), 1) : 0)) };
}

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '4/5');
	const L = listeners();
	let mode = null;
	let s = null; // local / ai state (online: view.state)
	let view = null; // online view
	let hold = [0, 0, 0, 0, 0];
	let busy = false;
	let aiTimer = 0;
	let lastSeq = -1;
	let lastHandShown = 0;
	let lostHand = false;
	let bonus = 0;

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'آسان' },
			{ id: 'medium', label: 'متوسط' },
			{ id: 'hard', label: 'استاد قهوه‌خانه' },
		],
		local: true,
		online: true,
		options: [{ key: 'best_of', label: 'تعداد دست', choices: [[3, '۳ دست'], [5, '۵ دست'], [7, '۷ دست']], value: 3 }],
		seatLabel: (seat) => (seat === 0 ? 'تاس سفید' : 'تاس فیروزه‌ای'),
		summary: () => (s ? `دست ${fa(s.hand)} · ${fa(s.score[0])} : ${fa(s.score[1])}` : ''),
		activeSeat: (v) => (v.state && !v.state.over ? v.state.turn : null),
		onStart: (m) => {
			mode = m;
			clearTimeout(aiTimer);
			bonus = 0;
			lostHand = false;
			lastHandShown = 0;
			if (m.type === 'online') {
				view = m.view;
				renderOnline(view);
				return;
			}
			s = initState(Number(m.options && m.options.best_of) || 3, null);
			hold = [0, 0, 0, 0, 0];
			render();
		},
		onRoomState: (v) => renderOnline(v),
		resultText: (v) => {
			const st = v.state;
			if (!st || !st.score) return null;
			const me = v.seat;
			return { title: st.winner === me ? 'بردید! 🎲' : 'باختید', text: `نتیجه دست‌ها: شما ${fa(st.score[me])} — ${fa(st.score[1 - me])} حریف` };
		},
		onMenu: () => {
			clearTimeout(aiTimer);
			mode = null;
			s = null;
			view = null;
			render();
			ui.players(defaultPlayers());
		},
	});

	const defaultPlayers = () => [
		{ name: 'شما', avatar: playerAvatar('me'), sub: 'تاس سفید', seat: 0 },
		{ name: 'حریف', avatar: playerAvatar({ player: 'dp-bot', avatar: { style: 'bot', hue: 172 } }), sub: 'تاس فیروزه‌ای', seat: 1 },
	];

	/* ---------- DOM ---------- */
	const wrap = document.createElement('div');
	wrap.className = 'dp';
	wrap.innerHTML = `
		<div class="dp__row dp__row--top" data-row="top">
			<span class="dp__who" data-who="top"></span>
			<div class="dp__dice" data-dice="top"></div>
			<span class="dp__rank" data-rank="top"></span>
		</div>
		<p class="dp__last" data-last aria-live="polite"></p>
		<div class="dp__row dp__row--me" data-row="me">
			<span class="dp__who" data-who="me"></span>
			<div class="dp__dice" data-dice="me"></div>
			<span class="dp__rank" data-rank="me"></span>
		</div>
		<div class="dp__actions">
			<button type="button" class="dp__btn dp__btn--roll" data-act="roll">ریختن تاس</button>
			<button type="button" class="dp__btn dp__btn--stand" data-act="stand">بایست</button>
		</div>
		<p class="dp__hint" data-hint></p>`;
	ui.board.appendChild(wrap);
	const $ = (q) => wrap.querySelector(q);
	const dieHtml = (seat, i) => `<button type="button" class="dp-die dp-die--s${seat}" data-i="${i}" aria-pressed="false"><span class="dp-die__face">${Array.from({ length: 9 }, (_, k) => `<i data-k="${k}"></i>`).join('')}</span><span class="dp-die__tag">نگه‌دار</span></button>`;
	const rows = { top: $('[data-dice="top"]'), me: $('[data-dice="me"]') };
	const btnRoll = $('[data-act="roll"]');
	const btnStand = $('[data-act="stand"]');

	/* perspective: which seat is drawn at the bottom («me») */
	const meSeat = () => (mode && mode.type === 'online' && view ? view.seat : mode && mode.type === 'local' && s ? s.turn : 0);
	const state = () => (mode && mode.type === 'online' ? view && view.state : s);
	const canAct = () => {
		const st = state();
		if (!mode || !st || st.over || busy || ui.layerOpen) return false;
		if (mode.type === 'online') return st.turn === view.seat && !st.done[view.seat];
		if (mode.type === 'ai') return st.turn === 0;
		return true;
	};
	const seatName = (seat) => {
		if (!mode) return seat === 0 ? 'شما' : 'حریف';
		if (mode.type === 'ai') return seat === 0 ? 'شما' : 'هوش مصنوعی';
		if (mode.type === 'local') return seat === 0 ? 'بازیکن سفید' : 'بازیکن فیروزه‌ای';
		return seat === view.seat ? 'شما' : 'حریف';
	};

	const paintDice = (el, seat, dice, held, active, rolled) => {
		if (el.dataset.seat !== String(seat)) {
			el.innerHTML = [0, 1, 2, 3, 4].map((i) => dieHtml(seat, i)).join('');
			el.dataset.seat = String(seat);
		}
		[...el.children].forEach((b, i) => {
			const v = dice[i];
			const on = new Set(PIPS[v] || []);
			b.querySelectorAll('i').forEach((p) => p.classList.toggle('on', on.has(Number(p.dataset.k))));
			b.classList.toggle('is-blank', !v);
			b.classList.toggle('is-held', !!held[i]);
			b.disabled = !active;
			b.setAttribute('aria-pressed', String(!!held[i]));
			b.setAttribute('aria-label', v ? `تاس ${fa(i + 1)}: ${fa(v)}${held[i] ? '، نگه‌داشته' : ''}` : `تاس ${fa(i + 1)}`);
			if (rolled && !held[i] && v && !api.reducedMotion) {
				b.classList.remove('is-rolling');
				void b.offsetWidth;
				b.classList.add('is-rolling');
			}
		});
	};

	const render = () => {
		const st = state();
		const me = meSeat();
		const op = 1 - me;
		const seq = st ? st.seq || 0 : 0;
		const rolled = seq !== lastSeq;
		lastSeq = seq;
		const myTurnActive = canAct() && st.turn === me && st.rolls[me] > 0;
		const dice = (seat) => (st ? st.dice[seat] : [0, 0, 0, 0, 0]);
		// my hold selection only matters while it is my live turn; otherwise mirror the server's holds
		const myHeld = myTurnActive ? hold : st ? st.held[me] : [0, 0, 0, 0, 0];
		paintDice(rows.me, me, dice(me), myHeld, myTurnActive && st.rolls[me] < ROLLS, rolled && st && st.turn === me);
		paintDice(rows.top, op, dice(op), st ? st.held[op] : [0, 0, 0, 0, 0], false, rolled && st && st.turn === op);
		for (const [key, seat] of [['me', me], ['top', op]]) {
			const d = dice(seat);
			$(`[data-who="${key}"]`).textContent = seatName(seat);
			$(`[data-rank="${key}"]`).textContent = d[0] ? RANKS[evalHand(d)[0]] : '';
			$(`[data-row="${key}"]`).classList.toggle('is-turn', !!st && !st.over && st.turn === seat);
			$(`[data-row="${key}"]`).classList.toggle('is-done', !!st && st.done[seat]);
		}
		// last hand summary
		const last = st && st.last;
		$('[data-last]').textContent = last ? `دست ${fa(last.hand)}: ${seatName(0)} ${RANKS[last.rank[0]]} — ${seatName(1)} ${RANKS[last.rank[1]]} · ${last.winner === 'draw' ? 'مساوی' : `برنده: ${seatName(last.winner)}`}` : 'پنج تاس، سه بار ریختن؛ تاس‌های خوب را نگه دار.';
		// buttons
		const act = canAct();
		const r = st ? st.rolls[st.turn] : 0;
		btnRoll.disabled = !act || r >= ROLLS;
		btnStand.disabled = !act || r < 1;
		btnRoll.textContent = r === 0 ? 'ریختن تاس' : `ریختن دوباره (${fa(ROLLS - r)} مانده)`;
		$('[data-hint]').textContent = act && r > 0 && r < ROLLS ? (api.touch ? 'روی تاس‌ها بزن تا نگه داشته شوند' : 'کلید ۱ تا ۵ = نگه‌داشتن · Space = ریختن · S = بایست') : '';
		// players bar + status (online: match.js draws the bar)
		if (mode && mode.type !== 'online' && st) {
			const bot = { player: 'dp-bot-' + (mode.level || ''), avatar: { style: 'bot', hue: mode.level === 'hard' ? 340 : mode.level === 'medium' ? 265 : 172 } };
			const av = (seat) => (mode.type === 'ai' ? (seat === 1 ? playerAvatar(bot) : playerAvatar('me')) : playerAvatar({ player: 'dp-local-' + seat, avatar: { style: 'blocks', hue: seat ? 172 : 32 } }));
			ui.players([0, 1].map((seat) => ({ name: seatName(seat), avatar: av(seat), sub: seat ? 'تاس فیروزه‌ای' : 'تاس سفید', seat })), st.over ? null : st.turn, [st.score[0], st.score[1], 0]);
			if (!st.over) ui.status(mode.type === 'ai' ? (st.turn === 1 ? 'هوش مصنوعی تاس می‌ریزد…' : 'نوبت شماست') : `نوبت ${seatName(st.turn)}`, mode.type === 'ai' && st.turn === 1 ? '' : 'turn');
		}
	};

	const afterLocalMove = () => {
		const st = s;
		if (st.last && st.last.hand !== lastHandShown) handEnded(st.last, 0);
		hold = [0, 0, 0, 0, 0];
		render();
		api.save && api.save();
		if (st.over) return finishLocal();
		if (mode.type === 'ai' && st.turn === 1) queueAi();
	};

	const handEnded = (last, mySeat) => {
		lastHandShown = last.hand;
		const myRank = last.rank[mySeat];
		if (mode.type !== 'local') {
			if (myRank === 4) api.unlock('straight');
			if (myRank === 5) api.unlock('full');
			if (myRank === 7) api.unlock('five');
			if (last.winner === 1 - mySeat) lostHand = true;
			if (last.winner === mySeat && mode.type === 'ai') bonus += myRank * 20;
		}
		api.sfx(last.winner === 'draw' ? 'flip' : last.winner === mySeat || mode.type === 'local' ? 'coin' : 'wrong');
	};

	const finishLocal = () => {
		const st = s;
		const again = () => {
			s = initState(st.best_of, st);
			hold = [0, 0, 0, 0, 0];
			lostHand = false;
			bonus = 0;
			render();
			if (mode.type === 'ai' && s.turn === 1) queueAi();
		};
		if (mode.type === 'local') {
			ui.status(`${seatName(st.winner)} برد!`, 'win');
			setTimeout(() => ui.result({ title: `${seatName(st.winner)} برد!`, text: `نتیجه دست‌ها: سفید ${fa(st.score[0])} — ${fa(st.score[1])} فیروزه‌ای`, tone: 'win', onPrimary: again }), 900);
			return;
		}
		const lvl = mode.level;
		if (st.winner === 0) {
			api.unlock('win_ai');
			if (!lostHand) api.unlock('sweep');
			api.sfx('level');
			ui.status('بردید!', 'win');
			const pts = { easy: 150, medium: 400, hard: 800 }[lvl] * (st.best_of >= 5 ? 1.5 : 1) + Math.min(bonus, 600);
			setTimeout(() => api.over({ score: Math.round(pts), meta: { mode: lvl, result: 'win', summary: `${fa(st.score[0])} به ${fa(st.score[1])} هوش مصنوعی «${{ easy: 'آسان', medium: 'متوسط', hard: 'استاد قهوه‌خانه' }[lvl]}» را بردید.` } }), 900);
		} else {
			api.sfx('over');
			ui.status('هوش مصنوعی برد', 'loss');
			setTimeout(() => ui.result({ title: 'باختید', text: `نتیجه دست‌ها: شما ${fa(st.score[0])} — ${fa(st.score[1])} هوش مصنوعی`, tone: 'loss', onPrimary: again }), 900);
		}
	};

	const queueAi = () => {
		clearTimeout(aiTimer);
		render();
		aiTimer = setTimeout(() => {
			if (!s || s.over || s.turn !== 1 || !mode || mode.type !== 'ai') return;
			const m = aiDecide(s, 1, mode.level);
			localMove(s, 1, m);
			api.sfx(m.a === 'roll' ? 'flip' : 'click');
			afterLocalMove();
		}, s.rolls[1] === 0 ? 800 : 950);
	};

	/* ---------- online ---------- */
	const renderOnline = (v) => {
		view = v;
		const st = v && v.state;
		if (!st || !st.dice) return;
		if (st.last && st.last.hand !== lastHandShown) handEnded(st.last, v.seat);
		if (!(st.turn === v.seat && st.rolls[v.seat] > 0 && !st.done[v.seat])) hold = [0, 0, 0, 0, 0];
		render();
		if (st.over) ui.status(st.winner === v.seat ? 'بردید!' : 'باختید', st.winner === v.seat ? 'win' : 'loss');
		else ui.status(st.turn === v.seat ? 'نوبت شماست' : 'حریف تاس می‌ریزد…', st.turn === v.seat ? 'turn' : '');
	};

	/* ---------- actions ---------- */
	const act = async (a) => {
		if (!canAct()) return;
		const st = state();
		if (a === 'roll' && st.rolls[st.turn] >= ROLLS) return;
		if (a === 'stand' && st.rolls[st.turn] < 1) return;
		const move = a === 'roll' ? { a, hold: [...hold] } : { a };
		api.sfx(a === 'roll' ? 'flip' : 'click');
		if (navigator.vibrate && api.touch) navigator.vibrate(a === 'roll' ? 14 : 6);
		if (mode.type === 'online') {
			const room = ui.room;
			if (!room) return;
			busy = true;
			render();
			const res = await room.move(move);
			busy = false;
			if (!res || !res.ok) api.sfx('wrong');
			if (room.view) renderOnline(room.view);
			return;
		}
		localMove(s, s.turn, move);
		afterLocalMove();
	};
	const toggle = (i) => {
		const st = state();
		if (!canAct() || st.rolls[st.turn] < 1 || st.rolls[st.turn] >= ROLLS) return;
		hold[i] = hold[i] ? 0 : 1;
		api.sfx('click');
		render();
	};

	L.on(wrap, 'click', (e) => {
		const d = e.target.closest('.dp-die');
		if (d && rows.me.contains(d)) return toggle(Number(d.dataset.i));
		const b = e.target.closest('[data-act]');
		if (b) act(b.dataset.act);
	});
	L.on(window, 'keydown', (e) => {
		if (!api.running || !mode || ui.layerOpen) return;
		if (e.target.closest && e.target.closest('input, textarea')) return;
		const n = '12345'.indexOf(e.key) >= 0 ? Number(e.key) - 1 : '۱۲۳۴۵'.indexOf(e.key);
		if (n >= 0) { e.preventDefault(); toggle(n); return; }
		if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); act('roll'); }
		else if (e.key === 's' || e.key === 'S' || e.key === 'س') { e.preventDefault(); act('stand'); }
	});

	render();
	ui.players(defaultPlayers());

	const inst = {
		noAutoPause: true,
		serialize() {
			if (!mode || mode.type === 'online' || !s || s.over) return null;
			return { s, b: bonus, l: lostHand };
		},
		restore(d) {
			if (!d || !mode || mode.type === 'online' || !d.s || !Array.isArray(d.s.dice) || d.s.dice.length !== 2) return;
			clearTimeout(aiTimer);
			s = d.s;
			bonus = Number(d.b) || 0;
			lostHand = !!d.l;
			lastHandShown = s.last ? s.last.hand : 0;
			hold = [0, 0, 0, 0, 0];
			render();
			if (mode.type === 'ai' && s.turn === 1 && !s.over) queueAi();
		},
		start(opts = {}) {
			clearTimeout(aiTimer);
			ui.start(opts);
		},
		pause() {},
		resume() {},
		destroy() {
			clearTimeout(aiTimer);
			L.off();
			ui.destroy();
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
