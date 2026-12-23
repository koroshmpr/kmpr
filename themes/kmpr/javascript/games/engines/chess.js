/**
 * «شطرنج» — grown from the drag-and-drop board in my showcase repo (which had no rules)
 * into a full game: legal-move generator (castling, en passant, promotion, check / mate /
 * stalemate, 50-move rule, threefold repetition, insufficient material), drag / tap / keyboard
 * moves, SAN move list, captured pieces, take-back and hint, iterative-deepening AI in a Web
 * Worker, local 2P and ONLINE rooms (the server re-validates every move with a PHP mirror of
 * these rules).
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar, BTN_GHOST } from '../lib/match.js';
import { fa, listeners } from '../lib/util.js';

export const achievements = CATALOG.chess.achievements;

/* =====================================================================
 * Rules + AI core — self-contained (it is stringified into a Worker).
 * Board: array[64], index = row*8 + file, row 0 = rank 8. White = uppercase.
 * ================================================================== */
function chessCore() {
	const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
	const colorOf = (p) => (p === '.' ? '' : p === p.toUpperCase() ? 'w' : 'b');
	const opp = (c) => (c === 'w' ? 'b' : 'w');
	const sqIdx = (n) => (8 - Number(n[1])) * 8 + (n.charCodeAt(0) - 97);
	const name = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
	const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
	const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
	const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
	const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];

	function parse(fen) {
		const [pl, t, c, e, h, f] = fen.trim().split(/\s+/);
		const b = [];
		for (const ch of pl) {
			if (ch === '/') continue;
			if (ch >= '1' && ch <= '8') for (let i = 0; i < Number(ch); i++) b.push('.');
			else b.push(ch);
		}
		return { b, turn: t || 'w', castle: !c || c === '-' ? '' : c, ep: !e || e === '-' ? -1 : sqIdx(e), half: Number(h) || 0, full: Number(f) || 1 };
	}
	function toFen(s) {
		let out = '';
		for (let r = 0; r < 8; r++) {
			let n = 0;
			for (let f = 0; f < 8; f++) {
				const p = s.b[r * 8 + f];
				if (p === '.') n++;
				else {
					if (n) out += n;
					n = 0;
					out += p;
				}
			}
			if (n) out += n;
			if (r < 7) out += '/';
		}
		return `${out} ${s.turn} ${s.castle || '-'} ${s.ep >= 0 ? name(s.ep) : '-'} ${s.half} ${s.full}`;
	}
	function attacked(b, sq, by) {
		if (sq < 0) return false;
		const r = sq >> 3;
		const f = sq & 7;
		const at = (rr, ff) => (rr >= 0 && rr < 8 && ff >= 0 && ff < 8 ? b[rr * 8 + ff] : null);
		const W = by === 'w';
		const pr = W ? r + 1 : r - 1;
		if (at(pr, f - 1) === (W ? 'P' : 'p') || at(pr, f + 1) === (W ? 'P' : 'p')) return true;
		for (const [dr, df] of KN) if (at(r + dr, f + df) === (W ? 'N' : 'n')) return true;
		for (const [dr, df] of KG) if (at(r + dr, f + df) === (W ? 'K' : 'k')) return true;
		const slide = (dirs, a, q) => {
			for (const [dr, df] of dirs) {
				let rr = r + dr;
				let ff = f + df;
				while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
					const p = b[rr * 8 + ff];
					if (p !== '.') {
						if (p === a || p === q) return true;
						break;
					}
					rr += dr;
					ff += df;
				}
			}
			return false;
		};
		return slide(DIAG, W ? 'B' : 'b', W ? 'Q' : 'q') || slide(ORTH, W ? 'R' : 'r', W ? 'Q' : 'q');
	}
	const kingSq = (b, c) => b.indexOf(c === 'w' ? 'K' : 'k');
	const inCheck = (s, c = s.turn) => attacked(s.b, kingSq(s.b, c), opp(c));

	function pseudo(s) {
		const { b, turn } = s;
		const W = turn === 'w';
		const out = [];
		const add = (from, to, flag = '', promo = '') => out.push({ from, to, flag, promo });
		for (let sq = 0; sq < 64; sq++) {
			const p = b[sq];
			if (p === '.' || colorOf(p) !== turn) continue;
			const r = sq >> 3;
			const f = sq & 7;
			const P = p.toUpperCase();
			const enemy = (t) => t !== '.' && colorOf(t) !== turn;
			if (P === 'P') {
				const dr = W ? -1 : 1;
				const r1 = r + dr;
				const last = W ? 0 : 7;
				const push = (to, flag) => {
					if (r1 === last) ['q', 'r', 'b', 'n'].forEach((pp) => add(sq, to, flag, pp));
					else add(sq, to, flag);
				};
				if (r1 >= 0 && r1 < 8 && b[r1 * 8 + f] === '.') {
					push(r1 * 8 + f, '');
					const start = W ? 6 : 1;
					if (r === start && b[(r + 2 * dr) * 8 + f] === '.') add(sq, (r + 2 * dr) * 8 + f, 'd');
				}
				for (const df of [-1, 1]) {
					const ff = f + df;
					if (ff < 0 || ff > 7 || r1 < 0 || r1 > 7) continue;
					const to = r1 * 8 + ff;
					if (enemy(b[to])) push(to, 'c');
					else if (to === s.ep) add(sq, to, 'e');
				}
			} else if (P === 'N' || P === 'K') {
				for (const [dr, df] of P === 'N' ? KN : KG) {
					const rr = r + dr;
					const ff = f + df;
					if (rr < 0 || rr > 7 || ff < 0 || ff > 7) continue;
					const t = b[rr * 8 + ff];
					if (t === '.') add(sq, rr * 8 + ff);
					else if (enemy(t)) add(sq, rr * 8 + ff, 'c');
				}
				if (P === 'K') {
					const home = W ? 60 : 4;
					const o = W ? 'b' : 'w';
					if (sq === home && !attacked(b, home, o)) {
						if (s.castle.includes(W ? 'K' : 'k') && b[home + 1] === '.' && b[home + 2] === '.' && b[home + 3] === (W ? 'R' : 'r') && !attacked(b, home + 1, o) && !attacked(b, home + 2, o)) add(sq, home + 2, 'k');
						if (s.castle.includes(W ? 'Q' : 'q') && b[home - 1] === '.' && b[home - 2] === '.' && b[home - 3] === '.' && b[home - 4] === (W ? 'R' : 'r') && !attacked(b, home - 1, o) && !attacked(b, home - 2, o)) add(sq, home - 2, 'q');
					}
				}
			} else {
				const dirs = P === 'B' ? DIAG : P === 'R' ? ORTH : DIAG.concat(ORTH);
				for (const [dr, df] of dirs) {
					let rr = r + dr;
					let ff = f + df;
					while (rr >= 0 && rr < 8 && ff >= 0 && ff < 8) {
						const t = b[rr * 8 + ff];
						if (t === '.') add(sq, rr * 8 + ff);
						else {
							if (enemy(t)) add(sq, rr * 8 + ff, 'c');
							break;
						}
						rr += dr;
						ff += df;
					}
				}
			}
		}
		return out;
	}
	function make(s, m) {
		const b = s.b.slice();
		const p = b[m.from];
		const W = s.turn === 'w';
		const captured = m.flag === 'e' ? b[m.to + (W ? 8 : -8)] : b[m.to];
		b[m.to] = m.promo ? (W ? m.promo.toUpperCase() : m.promo) : p;
		b[m.from] = '.';
		if (m.flag === 'e') b[m.to + (W ? 8 : -8)] = '.';
		if (m.flag === 'k') {
			b[m.from + 1] = b[m.from + 3];
			b[m.from + 3] = '.';
		}
		if (m.flag === 'q') {
			b[m.from - 1] = b[m.from - 4];
			b[m.from - 4] = '.';
		}
		let castle = s.castle;
		if (p === 'K') castle = castle.replace(/[KQ]/g, '');
		if (p === 'k') castle = castle.replace(/[kq]/g, '');
		const rights = { 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
		if (rights[m.from]) castle = castle.replace(rights[m.from], '');
		if (rights[m.to]) castle = castle.replace(rights[m.to], '');
		return {
			b,
			turn: opp(s.turn),
			castle,
			ep: m.flag === 'd' ? (m.from + m.to) / 2 : -1,
			half: p.toUpperCase() === 'P' || captured !== '.' ? 0 : s.half + 1,
			full: s.full + (s.turn === 'b' ? 1 : 0),
			captured,
		};
	}
	function legal(s) {
		return pseudo(s).filter((m) => {
			const n = make(s, m);
			return !attacked(n.b, kingSq(n.b, s.turn), n.turn);
		});
	}
	// The en-passant square only makes a position «different» when a pawn can really take on it (FIDE 9.2).
	const key = (s) => s.b.join('') + s.turn + s.castle + (s.ep >= 0 && legal(s).some((m) => m.flag === 'e') ? s.ep : '');
	function insufficient(b) {
		const rest = b.filter((p) => p !== '.' && p.toUpperCase() !== 'K');
		if (!rest.length) return true;
		if (rest.length === 1 && 'NBnb'.includes(rest[0])) return true;
		if (rest.every((p) => p.toUpperCase() === 'B')) {
			const cols = new Set();
			b.forEach((p, i) => p.toUpperCase() === 'B' && cols.add(((i >> 3) + (i & 7)) % 2));
			return cols.size === 1;
		}
		return false;
	}
	function san(s, m, all) {
		if (m.flag === 'k') return 'O-O' + suffix(s, m);
		if (m.flag === 'q') return 'O-O-O' + suffix(s, m);
		const P = s.b[m.from].toUpperCase();
		const cap = m.flag === 'c' || m.flag === 'e';
		let out = '';
		if (P === 'P') {
			out = (cap ? name(m.from)[0] + 'x' : '') + name(m.to) + (m.promo ? '=' + m.promo.toUpperCase() : '');
		} else {
			const twins = (all || legal(s)).filter((o) => o.to === m.to && o.from !== m.from && s.b[o.from] === s.b[m.from]);
			let dis = '';
			if (twins.length) {
				const sameFile = twins.some((o) => (o.from & 7) === (m.from & 7));
				const sameRank = twins.some((o) => o.from >> 3 === m.from >> 3);
				dis = !sameFile ? name(m.from)[0] : !sameRank ? name(m.from)[1] : name(m.from);
			}
			out = P + dis + (cap ? 'x' : '') + name(m.to);
		}
		return out + suffix(s, m);
	}
	function suffix(s, m) {
		const n = make(s, m);
		if (!inCheck(n)) return '';
		return legal(n).length ? '+' : '#';
	}
	/** '' | mate | stalemate | fifty | repetition | material */
	function status(s, keys = []) {
		const moves = legal(s);
		if (!moves.length) return inCheck(s) ? 'mate' : 'stalemate';
		if (s.half >= 100) return 'fifty';
		if (insufficient(s.b)) return 'material';
		const k = key(s);
		if (keys.filter((x) => x === k).length >= 3) return 'repetition';
		return '';
	}

	/* ---------- AI ---------- */
	const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
	const PST = {
		P: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
		N: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
		B: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
		R: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
		Q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
		K: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
	};
	// King in the endgame: walk to the centre instead of hiding.
	const KE = (i) => 30 - 10 * (Math.abs((i >> 3) - 3.5) + Math.abs((i & 7) - 3.5));
	function evaluate(s) {
		const { b } = s;
		let sc = 0;
		let mw = 0; // material without pawns
		let mb = 0;
		let kw = 0;
		let kb = 0;
		let pawns = 0;
		for (let i = 0; i < 64; i++) {
			const p = b[i];
			if (p === '.') continue;
			if (p === 'K') kw = i;
			else if (p === 'k') kb = i;
			else {
				const P = p.toUpperCase();
				const W = p === P;
				if (P === 'P') {
					pawns += W ? 1 : -1;
					// passed-ish pawn: nothing on the file in front of it
					const step = W ? -8 : 8;
					let j = i + step;
					while (j >= 0 && j < 64 && b[j] === '.') j += step;
					if (j < 0 || j > 63) {
						const run = W ? 6 - (i >> 3) : (i >> 3) - 1;
						sc += (W ? 1 : -1) * run * run * 3;
					}
				} else if (W) mw += VAL[P];
				else mb += VAL[P];
				sc += W ? VAL[P] + PST[P][i] : -VAL[P] - PST[P][i ^ 56];
			}
		}
		const end = mw + mb <= 2600;
		sc += end ? KE(kw) - KE(kb) : PST.K[kw] - PST.K[kb ^ 56];
		// Mop-up: with a decisive edge push the bare king to the rim and bring our own king closer.
		const lead = mw - mb + pawns * 100;
		if (end && Math.abs(lead) >= 400) {
			const weak = lead > 0 ? kb : kw;
			const near = Math.abs((kw >> 3) - (kb >> 3)) + Math.abs((kw & 7) - (kb & 7));
			sc += (lead > 0 ? 1 : -1) * (-3 * KE(weak) + 8 * (14 - near));
		}
		return s.turn === 'w' ? sc : -sc;
	}
	let killers = [];
	let stopAt = 0;
	let nodes = 0;
	let aborted = false;
	const order = (s, moves, ply = -1, first = null) => {
		const kl = killers[ply];
		return moves
			.map((m) => {
				let k = m.promo ? 800 : 0;
				if (m.flag === 'c') k += 1000 + 10 * VAL[s.b[m.to].toUpperCase()] - VAL[s.b[m.from].toUpperCase()];
				else if (kl && kl.from === m.from && kl.to === m.to) k += 900;
				if (first && first.from === m.from && first.to === m.to && first.promo === m.promo) k += 1e6;
				return { m, k };
			})
			.sort((x, y) => y.k - x.k)
			.map((x) => x.m);
	};
	const late = () => {
		if (stopAt && (++nodes & 255) === 0 && Date.now() > stopAt) aborted = true;
		return aborted;
	};
	function quiesce(s, alpha, beta, depth) {
		if (late()) return 0;
		const stand = evaluate(s);
		if (stand >= beta) return beta;
		if (alpha < stand) alpha = stand;
		if (depth <= 0) return alpha;
		for (const m of order(s, pseudo(s).filter((x) => x.flag === 'c' || x.promo === 'q'))) {
			const n = make(s, m);
			if (attacked(n.b, kingSq(n.b, s.turn), n.turn)) continue;
			const sc = -quiesce(n, -beta, -alpha, depth - 1);
			if (sc >= beta) return beta;
			if (sc > alpha) alpha = sc;
		}
		return alpha;
	}
	function search(s, depth, alpha, beta, ply) {
		if (depth <= 0) return quiesce(s, alpha, beta, 5);
		if (late()) return 0;
		if (s.half >= 100 || insufficient(s.b)) return 0;
		let any = false;
		for (const m of order(s, pseudo(s), ply)) {
			const n = make(s, m);
			if (attacked(n.b, kingSq(n.b, s.turn), n.turn)) continue;
			any = true;
			const sc = -search(n, depth - 1, -beta, -alpha, ply + 1);
			if (aborted) return 0;
			if (sc >= beta) {
				if (m.flag !== 'c') killers[ply] = m;
				return beta;
			}
			if (sc > alpha) alpha = sc;
		}
		if (!any) return inCheck(s) ? -100000 + ply : 0;
		return alpha;
	}
	/**
	 * opts: depth, ms (time budget → iterative deepening), noise (centipawns of randomness),
	 * blunder (0–1 chance of a random move), keys (positions so far, to avoid needless repetition).
	 */
	function bestMove(s, { depth = 3, ms = 0, noise = 0, blunder = 0, keys = [] } = {}) {
		const all = legal(s);
		if (all.length < 2) return all[0] || null;
		if (blunder && Math.random() < blunder) return all[Math.floor(Math.random() * all.length)];
		const seen = new Set(keys);
		killers = [];
		nodes = 0;
		aborted = false;
		stopAt = ms ? Date.now() + ms : 0;
		let best = null;
		for (let d = ms ? 1 : depth; d <= depth; d++) {
			let top = null;
			let topSc = -Infinity;
			for (const m of order(s, all, 0, best)) {
				const n = make(s, m);
				const sc = (seen.has(key(n)) ? 0 : -search(n, d - 1, -Infinity, -topSc + noise, 1)) + (noise ? Math.random() * noise : 0);
				if (aborted) break;
				if (sc > topSc) {
					topSc = sc;
					top = m;
				}
			}
			if (top) best = top; // the previous best is searched first, so a partial pass is still valid
			if (aborted || topSc > 90000) break;
		}
		return best || all[0];
	}
	return { START, parse, toFen, legal, make, san, status, key, inCheck, bestMove, name, sqIdx, colorOf, VAL };
}

const C = chessCore();

/* ---------- AI runner: Worker from a Blob (falls back to the main thread) ---------- */
let worker = null;
let workerFailed = false;
let reqId = 0;
const waiting = new Map(); // request id → { fen, opts, resolve }

const thinkHere = ({ fen, opts, resolve }) => setTimeout(() => resolve(C.bestMove(C.parse(fen), { ...opts, depth: Math.min(opts.depth, 4), ms: opts.ms ? 250 : 0 })), 30);
function dropWorker(failed) {
	if (worker) worker.terminate();
	worker = null;
	if (failed) {
		workerFailed = true;
		waiting.forEach(thinkHere); // answer what the broken worker never will
	}
	waiting.clear();
}
function think(fen, opts) {
	return new Promise((resolve) => {
		if (!workerFailed && !worker && typeof Worker !== 'undefined') {
			try {
				const src = `const C=(${chessCore.toString()})();onmessage=(e)=>{const d=e.data;postMessage({id:d.id,m:C.bestMove(C.parse(d.fen),d.opts)});};`;
				const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
				worker = new Worker(url);
				worker.onmessage = (e) => {
					URL.revokeObjectURL(url);
					const w = waiting.get(e.data.id);
					waiting.delete(e.data.id);
					if (w) w.resolve(e.data.m);
				};
				worker.onerror = () => dropWorker(true);
			} catch (e) {
				workerFailed = true;
			}
		}
		if (!worker) return thinkHere({ fen, opts, resolve });
		const id = ++reqId;
		waiting.set(id, { fen, opts, resolve });
		worker.postMessage({ id, fen, opts });
	});
}

/* ---------- original SVG piece set (48×48; class pc-l = inner detail line) ---------- */
const BASE = '<path d="M10.5 43.5v-2c0-1.7 1.3-3 3-3h21c1.7 0 3 1.3 3 3v2Z"/>';
const SKIRT = '<path d="M16.5 34h15l2.5 4.5H14Z"/><rect x="13.5" y="30" width="21" height="4.2" rx="2.1"/>';
const PIECE_PATHS = {
	P: `<path d="M18.2 22h11.6c.2 6.3 2.2 11 5.2 16.5H13c3-5.5 5-10.2 5.2-16.5Z"/><rect x="16" y="19" width="16" height="4.2" rx="2.1"/><circle cx="24" cy="13" r="6.6"/>${BASE}`,
	R: `<path d="M17 19.5h14l2.3 19H14.7Z"/><path d="M12.5 8h5.5v4.2h3.5V8h5v4.2H30V8h5.5v9l-3.5 3.5H16L12.5 17Z"/><path class="pc-l" d="M17 20.5h14"/>${BASE}`,
	N: `<path d="M14.5 38.5c0-8.5 7.5-10.5 8.2-16.7-2.3 1.9-4.7 1.8-6.5 3.8-1.3 1.5-2.9 2.2-4.5 1.1-1.7-1.1-2-3-.9-4.7 2.4-3.8 3.4-8.6 7.3-11.7l-.7-5.8 5.7 3.6c8.7.4 13.4 7.7 13.4 16.7 0 5.4-1 9.5-.6 13.7Z"/><path class="pc-l" d="M26.5 13c4.2 2.4 5.9 7 5.3 13.5"/><circle class="pc-e" cx="19.6" cy="16.2" r="1.5"/>${BASE}`,
	B: `<path d="M24 9.5c5.6 4.3 9.2 8.9 9.2 14 0 3-1.3 5.3-3.3 7H18.1c-2-1.7-3.3-4-3.3-7 0-5.1 3.6-9.7 9.2-14Z"/><circle cx="24" cy="7.4" r="2.8"/><path class="pc-l" d="M27.6 15.5 22.5 22"/>${SKIRT}${BASE}`,
	Q: `<path d="M9.8 15.5 14.7 31h18.6l4.9-15.5-6 6.8-1.4-10.8-4.3 9.7L24 9.5l-2.5 11.7-4.3-9.7-1.4 10.8Z"/><circle cx="9.5" cy="13.8" r="2.3"/><circle cx="17" cy="9.8" r="2.3"/><circle cx="24" cy="7.8" r="2.3"/><circle cx="31" cy="9.8" r="2.3"/><circle cx="38.5" cy="13.8" r="2.3"/>${SKIRT}${BASE}`,
	K: `<path d="M22.2 3h3.6v3.2H29v3.5h-3.2V14h-3.6V9.7H19V6.2h3.2Z"/><path d="M24 12.5c2.7 0 4.5 1.5 5 3.5 4.9-1.6 9.5 1 9.5 5.7 0 4-2.7 6.5-5 9.3h-19c-2.3-2.8-5-5.3-5-9.3 0-4.7 4.6-7.3 9.5-5.7.5-2 2.3-3.5 5-3.5Z"/><path class="pc-l" d="M24 17.5V27M14.5 21.8c0 2 1 3.3 2.3 5M33.5 21.8c0 2-1 3.3-2.3 5"/>${SKIRT}${BASE}`,
};
const pieceSvg = (p) => {
	const P = p.toUpperCase();
	return `<svg width="48" height="48" class="chess-pc chess-pc--${p === P ? 'w' : 'b'}" viewBox="0 0 48 48" aria-hidden="true">${PIECE_PATHS[P]}</svg>`;
};
const PIECE_FA = { P: 'پیاده', N: 'اسب', B: 'فیل', R: 'رخ', Q: 'وزیر', K: 'شاه' };
const REASON_FA = { mate: 'کیش و مات', stalemate: 'پات؛ حرکتی نمانده بود', fifty: 'قانون ۵۰ حرکت', repetition: 'تکرار سه‌باره', material: 'مهره کافی برای مات نمانده' };
const ICON = {
	undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
	hint: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.7c.8.7 1.3 1.5 1.3 2.3h5c0-.8.5-1.6 1.3-2.3A6 6 0 0 0 12 3Z"/>',
	flip: '<path d="M7 4v14M3.5 7.5 7 4l3.5 3.5M17 20V6M13.5 16.5 17 20l3.5-3.5"/>',
};
const tool = (id, label) => `<button type="button" class="chess__tool" data-tool="${id}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id]}</svg><span>${label}</span></button>`;

const LEVELS = {
	easy: { base: 800, hue: 200, name: 'ربات آسان', ai: { depth: 2, noise: 90, blunder: 0.15 } },
	medium: { base: 2500, hue: 340, name: 'ربات متوسط', ai: { depth: 3, noise: 12 } },
	hard: { base: 4500, hue: 265, name: 'ربات سخت', ai: { depth: 9, ms: 1100, noise: 4 } },
};
const UNDO_COST = 100;
const HINT_COST = 150;

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('chess-stage');
	const L = listeners();
	let mode = null;
	let s = C.parse(C.START);
	let past = []; // one entry per played move: { s (before), san, uci, piece, cap }
	let keys = [C.key(s)];
	let last = null;
	let sel = -1;
	let targets = [];
	let hint = null;
	let cursor = -1; // keyboard cursor (display index)
	let flipped = false;
	let thinking = false;
	let over = false;
	let shown = false; // the result of this game is already on screen
	let myColor = 'w';
	let seatColor = ''; // colour of my online seat (the board turns only when it changes)
	let series = [0, 0, 0];
	let undos = 0;
	let hints = 0;
	let pendingOnline = false;
	let drag = null;
	let token = 0; // bumps on every new game / undo: late AI answers are dropped
	let timers = [];
	const later = (fn, ms) => timers.push(setTimeout(fn, ms));
	const stopTimers = () => {
		timers.forEach(clearTimeout);
		timers = [];
	};
	const level = () => LEVELS[mode && mode.level] || LEVELS.easy;
	const vsAi = () => !!mode && mode.type === 'ai';

	const ui = createMatchUI(stage, api, {
		ai: [
			{ id: 'easy', label: 'آسان', hint: 'گاهی اشتباه می‌کند؛ برای یاد گرفتن' },
			{ id: 'medium', label: 'متوسط', hint: 'مهره مفت نمی‌دهد، ولی می‌شود بردش' },
			{ id: 'hard', label: 'سخت', hint: 'چند حرکت جلوتر را می‌بیند' },
		],
		options: [
			{
				key: 'color',
				label: 'مهره تو مقابل ربات',
				choices: [
					['w', 'سفید'],
					['b', 'سیاه'],
					['r', 'شانسی'],
				],
				value: 'w',
			},
		],
		local: true,
		face: true,
		faceActs: [['[data-tool="undo"]'], ['[data-tool="hint"]']],
		onFace: () => fit(),
		online: true,
		resultDelay: 1300,
		seatLabel: (seat) => {
			const v = ui && ui.room && ui.room.view;
			const white = v && v.state && v.state.white !== undefined ? v.state.white : 0;
			return seat === white ? 'سفید' : 'سیاه';
		},
		activeSeat: (view) => {
			const st = view.state;
			if (!st || st.over || !st.turn) return null;
			return st.turn === 'w' ? st.white : 1 - st.white;
		},
		resultText: (view) => {
			const st = view.state;
			if (!st || !st.reason) return null; // forfeit: the kit has its own text
			const text = `${REASON_FA[st.reason] || ''} در حرکت ${fa(Math.ceil((st.uci || []).length / 2))}`;
			return { title: st.winner === 'draw' ? 'مساوی!' : st.winner === view.seat ? 'بردی!' : 'باختی', text };
		},
		onStart: (m) => {
			// «دوباره» after a win comes back here: keep the running score of the same rivalry.
			if (!mode || mode.type !== m.type || mode.level !== m.level) series = [0, 0, 0];
			mode = m;
			seatColor = '';
			if (m.type === 'online') {
				newGame();
				onlineState(m.view);
			} else begin();
		},
		onRoomState: (view) => onlineState(view),
		onMenu: () => {
			mode = null;
			myColor = 'w';
			flipped = false;
			newGame();
			ui.players(defaultPlayers());
		},
	});
	const defaultPlayers = () => [
		{ name: 'شما', avatar: playerAvatar('me'), sub: 'سفید', seat: 0 },
		{ name: 'حریف', avatar: playerAvatar({ player: 'chess-bot', avatar: { style: 'gem', hue: 265 } }), sub: 'سیاه', seat: 1 },
	];

	/* ---------- DOM ---------- */
	const uid = 'chess-' + api.gameId;
	const wrap = document.createElement('div');
	wrap.className = 'chess';
	wrap.innerHTML = `
		<div class="chess__cap chess__cap--top" data-cap="top"></div>
		<div class="chess__board" data-board data-qc-small-ok role="application" aria-label="صفحه شطرنج؛ با کلیدهای جهت حرکت کن و با Enter انتخاب کن" tabindex="0">
			${Array.from({ length: 64 }, (_, d) => `<div class="chess__sq ${((d >> 3) + (d & 7)) % 2 ? 'is-dark' : 'is-light'}" id="${uid}-${d}" role="img"><span class="chess__pc"></span></div>`).join('')}
			<div class="chess__promo" data-promo hidden></div>
		</div>
		<div class="chess__cap chess__cap--bottom" data-cap="bottom"></div>
		<div class="chess__tools">${tool('undo', 'برگشت')}${tool('hint', 'راهنمایی')}${tool('flip', 'چرخاندن')}</div>
		<div class="chess__log">
			<p class="chess__tip">مهره را بزن، بعد خانه مقصد را. کشیدن و رها کردن هم کار می‌کند.${api.touch ? '' : ' با کیبورد: کلیدهای جهت و Enter.'}</p>
			<ol class="chess__moves" dir="ltr" data-moves aria-label="حرکت‌ها"></ol>
		</div>`;
	ui.board.appendChild(wrap);
	const $ = (q) => wrap.querySelector(q);
	const boardEl = $('[data-board]');
	const sqEls = [...boardEl.querySelectorAll('.chess__sq')];
	const pcEls = sqEls.map((el) => el.firstElementChild);
	const promoEl = $('[data-promo]');
	const movesEl = $('[data-moves]');
	const capTop = $('[data-cap="top"]');
	const capBottom = $('[data-cap="bottom"]');
	const toolEl = { undo: $('[data-tool="undo"]'), hint: $('[data-tool="hint"]') };

	const coords = () => {
		boardEl.querySelectorAll('.chess__coord').forEach((c) => c.remove());
		sqEls.forEach((el, d) => {
			const sq = sqOf(d);
			if ((d & 7) === 0) el.insertAdjacentHTML('beforeend', `<span class="chess__coord chess__coord--r" aria-hidden="true">${8 - (sq >> 3)}</span>`);
			if (d >> 3 === 7) el.insertAdjacentHTML('beforeend', `<span class="chess__coord chess__coord--f" aria-hidden="true">${'abcdefgh'[sq & 7]}</span>`);
		});
	};
	const setFlip = (on) => {
		if (flipped === on) return;
		flipped = on;
		dropDrag();
		coords();
		render();
		renderSide();
	};

	/* ---------- sizing: the biggest square board that fits, side panel when there is width to spare ---------- */
	let cell = 40;
	const fit = () => {
		const w = ui.board.clientWidth - 12;
		const hh = ui.board.clientHeight - 12;
		if (w < 60 || hh < 60) return;
		const side = w > hh * 1.25 && w > 460;
		wrap.classList.toggle('is-side', side);
		const size = Math.max(176, Math.floor(Math.min(side ? w - 210 : w, side ? hh : hh - (ui.face ? 60 : 156)) / 8) * 8);
		cell = size / 8;
		wrap.style.setProperty('--board', size + 'px');
		dropDrag();
	};
	const ro = new ResizeObserver(fit);
	ro.observe(ui.board);

	/* ---------- render ---------- */
	const sqOf = (d) => (flipped ? 63 - d : d);
	const dOf = sqOf; // the mapping is its own inverse
	const render = () => {
		const checkSq = C.inCheck(s) ? s.b.indexOf(s.turn === 'w' ? 'K' : 'k') : -1;
		const mated = over && checkSq >= 0;
		sqEls.forEach((el, d) => {
			const sq = sqOf(d);
			const p = s.b[sq];
			const pc = pcEls[d];
			if (pc.dataset.p !== p) {
				pc.dataset.p = p;
				pc.innerHTML = p === '.' ? '' : pieceSvg(p);
			}
			if (el.dataset.k !== sq + p) {
				el.dataset.k = sq + p;
				el.setAttribute('aria-label', `${C.name(sq)} ${p === '.' ? 'خالی' : PIECE_FA[p.toUpperCase()] + (p === p.toUpperCase() ? ' سفید' : ' سیاه')}`);
			}
			const t = targets.find((m) => m.to === sq);
			const cl = el.classList;
			cl.toggle('is-last', !!last && (last.from === sq || last.to === sq));
			cl.toggle('is-sel', sq === sel);
			cl.toggle('is-hint', !!hint && (hint.from === sq || hint.to === sq));
			cl.toggle('is-check', sq === checkSq);
			cl.toggle('is-mated', mated && sq === checkSq);
			cl.toggle('is-cursor', d === cursor);
			cl.toggle('has-dot', !!t && p === '.' && t.flag !== 'e');
			cl.toggle('has-ring', !!t && (p !== '.' || t.flag === 'e'));
		});
		if (cursor >= 0) boardEl.setAttribute('aria-activedescendant', `${uid}-${cursor}`);
		else boardEl.removeAttribute('aria-activedescendant');
	};
	/** Captured pieces, move list, tool buttons (only when a move was played or taken back). */
	const renderSide = () => {
		const taken = { w: [], b: [] }; // pieces lost by each colour
		let diff = 0; // material balance on the board, promotions included
		s.b.forEach((p) => p !== '.' && (diff += (p === p.toUpperCase() ? 1 : -1) * C.VAL[p.toUpperCase()]));
		past.forEach((h) => h.cap && taken[C.colorOf(h.cap)].push(h.cap));
		diff = Math.round(diff / 100);
		const strip = (c, adv) =>
			taken[c]
				.sort((a, b) => C.VAL[b.toUpperCase()] - C.VAL[a.toUpperCase()])
				.map((p, i, arr) => `<i class="${i && arr[i - 1] !== p ? 'is-new' : ''}">${pieceSvg(p)}</i>`)
				.join('') + (adv > 0 ? `<b class="chess__adv">+${fa(adv)}</b>` : '');
		capBottom.innerHTML = strip(flipped ? 'w' : 'b', flipped ? -diff : diff);
		capTop.innerHTML = strip(flipped ? 'b' : 'w', flipped ? diff : -diff);
		let html = '';
		const cur = (i) => `<span${i === past.length - 1 ? ' class="is-cur"' : ''}>${past[i] ? past[i].san : ''}</span>`;
		for (let i = 0; i < past.length; i += 2) html += `<li><span class="chess__mn">${i / 2 + 1}.</span>${cur(i)}${cur(i + 1)}</li>`;
		movesEl.innerHTML = html;
		wrap.classList.toggle('is-fresh', !past.length);
		movesEl.scrollTop = movesEl.scrollHeight;
		movesEl.scrollLeft = movesEl.scrollWidth;
		const on = !!mode && mode.type !== 'online';
		wrap.classList.toggle('is-online', !!mode && !on);
		toolEl.undo.disabled = !on || over || !past.some((h) => !vsAi() || h.s.turn === myColor);
		toolEl.hint.disabled = !on || over || (vsAi() && s.turn !== myColor);
	};

	/** Slide a piece that already sits on `to` in from `from`; a taken piece fades out under it. */
	const slide = (from, to, cap, capSq = to) => {
		const d = dOf(to);
		const f = dOf(from);
		const el = pcEls[d];
		if (api.reducedMotion || !el.animate) return;
		if (cap) {
			const g = document.createElement('span');
			g.className = 'chess__pc chess__pc--gone';
			g.innerHTML = pieceSvg(cap);
			sqEls[dOf(capSq)].appendChild(g);
			g.animate([{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'none', offset: 0.45 }, { opacity: 0, transform: 'scale(0.4)' }], { duration: 260, easing: 'ease-in' }).onfinish = () => g.remove();
		}
		const dx = ((f & 7) - (d & 7)) * cell;
		const dy = ((f >> 3) - (d >> 3)) * cell;
		if (!dx && !dy) return;
		el.classList.add('is-moving');
		const a = el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(0.3, 0.7, 0.3, 1)' });
		a.onfinish = a.oncancel = () => el.classList.remove('is-moving');
	};

	const dropDrag = () => {
		if (!drag) return;
		if (drag.ghost) drag.ghost.remove();
		pcEls.forEach((el) => el.classList.remove('is-dragging'));
		drag = null;
	};
	const clearPick = () => {
		sel = -1;
		targets = [];
		hint = null;
		promoEl.hidden = true;
		dropDrag();
	};
	/** Empty board state (no mode logic). */
	const newGame = () => {
		stopTimers();
		token++;
		s = C.parse(C.START);
		past = [];
		keys = [C.key(s)];
		last = null;
		cursor = -1;
		over = shown = thinking = pendingOnline = false;
		undos = hints = 0;
		clearPick();
		coords();
		render();
		renderSide();
	};
	/** New AI / local game in the current mode. */
	const begin = () => {
		myColor = 'w';
		if (vsAi()) {
			const c = mode.options && mode.options.color;
			myColor = c === 'b' || (c === 'r' && Math.random() < 0.5) ? 'b' : 'w';
		}
		flipped = myColor === 'b';
		newGame();
		turnUi();
		if (vsAi() && myColor === 'b') aiTurn();
	};
	const again = () => {
		api.begin(); // fresh run token and clock for the next game
		begin();
	};

	const colorFa = (c) => (c === 'w' ? 'سفید' : 'سیاه');
	const turnUi = () => {
		if (!mode) return;
		if (mode.type === 'online') ui.refreshPlayers();
		else {
			const ai = vsAi();
			const act = over ? null : ai ? (s.turn === myColor ? 0 : 1) : s.turn === 'w' ? 0 : 1;
			const gem = (hue, id) => playerAvatar({ player: id, avatar: { style: 'gem', hue } });
			ui.players(
				ai
					? [
							{ name: 'شما', avatar: playerAvatar('me'), sub: colorFa(myColor), seat: 0 },
							{ name: level().name, avatar: playerAvatar({ player: 'chess-bot-' + mode.level, avatar: { style: 'bot', hue: level().hue } }), sub: colorFa(myColor === 'w' ? 'b' : 'w'), seat: 1 },
						]
					: [
							{ name: 'سفید', avatar: gem(40, 'local-w'), sub: 'بازیکن ۱', seat: 0 },
							{ name: 'سیاه', avatar: gem(220, 'local-b'), sub: 'بازیکن ۲', seat: 1 },
						],
				act,
				series
			);
		}
		if (over) return;
		const check = C.inCheck(s);
		if (mode.type === 'local') return ui.status(`${check ? 'کیش! ' : ''}نوبت ${colorFa(s.turn)}`, check ? 'loss' : 'turn');
		if (s.turn === myColor) return ui.status(check ? 'کیش! شاهت را نجات بده' : `نوبت توست (${colorFa(myColor)})`, check ? 'loss' : 'turn');
		ui.status(`${check ? 'کیش دادی! ' : ''}${vsAi() ? 'ربات فکر می‌کند…' : 'نوبت حریف…'}`);
	};

	const canMove = () => {
		if (!mode || over || !api.running || ui.layerOpen) return false;
		if (vsAi()) return s.turn === myColor && !thinking;
		if (mode.type === 'local') return true;
		return s.turn === myColor && !pendingOnline;
	};

	/* ---------- applying moves ---------- */
	const applyMove = (m, { human = false, quiet = false, dropped = false } = {}) => {
		const n = C.make(s, m);
		const cap = n.captured !== '.' ? n.captured : '';
		if (human) {
			if (m.flag === 'k' || m.flag === 'q') api.unlock('castle');
			if (m.promo) api.unlock('promote');
			if (m.flag === 'e') api.unlock('en_passant');
			if (navigator.vibrate && api.touch) navigator.vibrate(cap ? 18 : 10);
		}
		past.push({ s, last, san: C.san(s, m), uci: C.name(m.from) + C.name(m.to) + m.promo, cap });
		s = n;
		keys.push(C.key(s));
		last = { from: m.from, to: m.to };
		clearPick();
		if (quiet) return;
		render();
		renderSide();
		api.sfx(C.inCheck(s) ? 'jump' : m.promo ? 'coin' : cap ? 'hit' : m.flag === 'k' || m.flag === 'q' ? 'flip' : 'click');
		slide(dropped ? m.to : m.from, m.to, cap, m.flag === 'e' ? m.to + (n.turn === 'b' ? 8 : -8) : m.to);
		if (m.flag === 'k') slide(m.to + 1, m.to - 1);
		if (m.flag === 'q') slide(m.to - 2, m.to + 1);
	};
	const findUci = (u) => C.legal(s).find((x) => C.name(x.from) + C.name(x.to) + x.promo === u);
	/** Play a list of moves silently; stops at the first one that is not legal. */
	const replay = (list) => {
		for (const u of list) {
			const m = findUci(u);
			if (!m) break;
			applyMove(m, { quiet: true });
		}
	};

	/* ---------- end of an AI / local game ---------- */
	const noOf = (i) => fa(Math.floor(i / 2) + 1);
	/** Biggest piece taken by (mine = true) or from me: « گرفتن وزیر در حرکت ۱۲». */
	const bigCap = (mine) => {
		let at = -1;
		past.forEach((h, i) => {
			if (!h.cap || (h.s.turn === myColor) !== mine || h.cap.toUpperCase() === 'P') return;
			if (at < 0 || C.VAL[h.cap.toUpperCase()] > C.VAL[past[at].cap.toUpperCase()]) at = i;
		});
		return at < 0 ? null : { piece: PIECE_FA[past[at].cap.toUpperCase()], no: noOf(at) };
	};
	const winPoints = () => {
		const { base } = level();
		const pts = base + Math.max(0, 40 - Math.ceil(past.length / 2)) * 25 - undos * UNDO_COST - hints * HINT_COST;
		return Math.max(Math.round(base * 0.4), pts);
	};
	const story = (res, st) => {
		const n = noOf(past.length - 1);
		const castled = past.some((h) => h.s.turn === myColor && h.san.startsWith('O-O'));
		if (res === 'win') {
			const b = bigCap(true);
			const tip =
				undos + hints > 0
					? 'دفعه بعد بدون برگشت و راهنمایی بازی کن تا امتیاز کامل بگیری.'
					: past.length > 70
						? 'هر چه زودتر مات کنی، امتیاز بیشتری می‌گیری.'
						: mode.level === 'hard'
							? 'بردن ربات سخت کار هر کسی نیست!'
							: 'آماده سطح سخت‌تر هستی.';
			return `${level().name} را در ${n} حرکت مات کردی.${b ? ` بهترین لحظه: گرفتن ${b.piece} در حرکت ${b.no}.` : ''} ${tip}`;
		}
		if (res === 'loss') {
			const b = bigCap(false);
			return `در حرکت ${n} مات شدی.${b ? ` ${b.piece}ت را در حرکت ${b.no} از دست دادی.` : ''} ${castled ? 'قبل از هر حرکت ببین حریف کدام مهره‌ات را می‌تواند بزند.' : 'دفعه بعد زودتر قلعه برو تا شاهت امن بماند.'}`;
		}
		return `${REASON_FA[st]}. ${st === 'stalemate' ? 'وقتی جلو هستی، همیشه یک خانه فرار برای شاه حریف بگذار و بعد مات کن.' : 'وقتی جلو هستی مهره‌ها را عوض کن و یک پیاده را به آخر صفحه برسان.'}`;
	};
	const checkEnd = () => {
		const st = C.status(s, keys);
		if (!st) return false;
		over = true;
		clearPick();
		render();
		renderSide();
		const winner = st === 'mate' ? (s.turn === 'b' ? 'w' : 'b') : '';
		const show = (o) =>
			later(() => {
				shown = true;
				ui.result({ onPrimary: again, ...o });
			}, 1300);
		if (vsAi()) {
			const res = !winner ? 'draw' : winner === myColor ? 'win' : 'loss';
			series[res === 'win' ? 0 : res === 'loss' ? 1 : 2]++;
			const text = story(res, st);
			if (res === 'win') {
				api.unlock('first_win');
				if (mode.level !== 'easy') api.unlock('win_medium');
				ui.status('کیش و مات! بردی', 'win');
				api.sfx('level');
				const score = winPoints();
				later(() => {
					shown = true;
					api.over({ score, meta: { mode: mode.level, result: 'win', moves: past.length, summary: text } });
				}, 1300);
			} else {
				ui.status(res === 'loss' ? 'کیش و مات! این بار ربات برد' : 'مساوی؛ ' + REASON_FA[st], res === 'loss' ? 'loss' : '');
				api.sfx(res === 'loss' ? 'over' : 'coin');
				show({ title: res === 'loss' ? 'مات شدی' : 'مساوی!', text, tone: res === 'loss' ? 'loss' : 'accent' });
			}
		} else {
			series[winner === 'w' ? 0 : winner ? 1 : 2]++;
			const title = winner ? colorFa(winner) + ' برد!' : 'مساوی!';
			ui.status(title, winner ? 'win' : '');
			api.sfx(winner ? 'level' : 'coin');
			show({ title, text: `${REASON_FA[st]} در حرکت ${noOf(past.length - 1)}`, tone: winner ? 'win' : 'accent' });
		}
		turnUi();
		return true;
	};

	const aiTurn = async () => {
		thinking = true;
		const my = ++token;
		const t0 = performance.now();
		const m = await think(C.toFen(s), { ...level().ai, keys });
		if (my !== token) return;
		later(() => {
			if (my !== token || over || !vsAi()) return;
			thinking = false;
			const mine = m && findUci(C.name(m.from) + C.name(m.to) + m.promo);
			if (mine) applyMove(mine);
			if (!checkEnd()) turnUi();
			api.save();
		}, Math.max(0, 480 - (performance.now() - t0)));
	};

	const commit = async (m, dropped) => {
		if (!canMove()) return;
		if (mode.type === 'online') {
			const room = ui.room;
			if (!room || !room.view) return;
			const my = token;
			applyMove(m, { human: true, dropped });
			pendingOnline = true;
			turnUi();
			let res = null;
			try {
				res = await room.move({ from: C.name(m.from), to: C.name(m.to), promo: m.promo });
			} catch (e) {
				/* network: handled below */
			}
			if (my !== token || ui.room !== room) return; // left the room or a rematch began meanwhile
			pendingOnline = false;
			if (!res || !res.ok) {
				api.sfx('wrong');
				api.toast('حرکتت ثبت نشد؛ دوباره بزن.', 'warn');
			}
			onlineState(room.view); // also picks up the end of the game made by this very move
			return;
		}
		applyMove(m, { human: true, dropped });
		api.save();
		if (checkEnd()) return;
		turnUi();
		if (vsAi()) aiTurn();
	};

	const tryMove = (from, to, dropped = false) => {
		const cands = targets.filter((m) => m.from === from && m.to === to);
		if (!cands.length) return false;
		if (!cands[0].promo) {
			commit(cands[0], dropped);
			return true;
		}
		promoEl.innerHTML = `<p>پیاده به چه مهره‌ای تبدیل شود؟</p><div>${['q', 'r', 'b', 'n']
			.map((pp) => `<button type="button" data-pp="${pp}" aria-label="${PIECE_FA[pp.toUpperCase()]}">${pieceSvg(s.turn === 'w' ? pp.toUpperCase() : pp)}</button>`)
			.join('')}</div><button type="button" class="chess__promo-x" data-pp="">انصراف</button>`;
		promoEl.hidden = false;
		const openedAt = performance.now();
		promoEl.onclick = (e) => {
			if (performance.now() - openedAt < 300) return; // the click of the very tap that opened it
			const b = e.target.closest('[data-pp]');
			if (!b && e.target !== promoEl) return;
			const m = b && b.dataset.pp && cands.find((x) => x.promo === b.dataset.pp);
			clearPick();
			render();
			if (!api.touch) boardEl.focus({ preventScroll: true });
			if (m) commit(m, dropped);
		};
		if (!api.touch) promoEl.querySelector('button').focus({ preventScroll: true });
		return true;
	};

	const own = (sq) => s.b[sq] !== '.' && C.colorOf(s.b[sq]) === s.turn;
	const select = (sq) => {
		hint = null;
		sel = sq;
		targets = C.legal(s).filter((m) => m.from === sq);
		render();
		if (targets.length) return turnUi();
		api.sfx('wrong');
		ui.status(C.inCheck(s) ? 'شاه در کیش است؛ این مهره کمکی نمی‌کند' : `این ${PIECE_FA[s.b[sq].toUpperCase()]} الان حرکتی ندارد`);
	};
	const deselect = () => {
		clearPick();
		render();
		turnUi();
	};
	/** One «press» on a square (tap or Enter). */
	const press = (sq) => {
		if (sel >= 0 && targets.some((m) => m.to === sq)) tryMove(sel, sq);
		else if (own(sq) && sq !== sel) select(sq);
		else if (sel >= 0) deselect();
	};

	/* ---------- tools ---------- */
	const undo = () => {
		if (toolEl.undo.disabled || !mode || over) return;
		token++; // drop the AI's running thought
		stopTimers();
		thinking = false;
		let h;
		do {
			h = past.pop();
			keys.pop();
			s = h.s;
			last = h.last;
		} while (vsAi() && s.turn !== myColor);
		if (vsAi() && !undos++) api.toast(`هر برگشت ${fa(UNDO_COST)} امتیاز از بردت کم می‌کند`);
		api.sfx('flip');
		clearPick();
		render();
		renderSide();
		turnUi();
		api.save();
	};
	const askHint = async () => {
		if (toolEl.hint.disabled || !canMove()) return;
		toolEl.hint.disabled = true;
		const my = token;
		const n = past.length;
		ui.status('یک لحظه…');
		const m = await think(C.toFen(s), { depth: 7, ms: 600, keys });
		if (my !== token || n !== past.length || over || !mode) return;
		toolEl.hint.disabled = false;
		if (!m) return;
		if (vsAi() && !hints++) api.toast(`هر راهنمایی ${fa(HINT_COST)} امتیاز از بردت کم می‌کند`);
		clearPick();
		hint = { from: m.from, to: m.to };
		render();
		ui.status(`پیشنهاد: ${PIECE_FA[s.b[m.from].toUpperCase()]} را به خانه سبز ببر`, 'turn');
	};
	const flip = () => {
		promoEl.hidden = true;
		setFlip(!flipped);
	};
	L.on(wrap, 'click', (e) => {
		const b = e.target.closest('[data-tool]');
		if (!b) return;
		({ undo, hint: askHint, flip })[b.dataset.tool]();
	});

	/* ---------- online ---------- */
	const onlineState = (view) => {
		const st = view.state;
		if (!st || !st.fen || pendingOnline) return;
		myColor = view.seat === (st.white ?? 0) ? 'w' : 'b';
		if (seatColor !== myColor) {
			seatColor = myColor;
			setFlip(myColor === 'b');
		}
		const srv = st.uci || [];
		const behind = srv.length - past.length;
		if (behind < 0 || past.some((h, i) => h.uci !== srv[i])) {
			// rematch or a rejected move: rebuild from the server's list
			newGame();
			replay(srv);
			render();
			renderSide();
		} else if (behind > 0) {
			replay(srv.slice(past.length, -1));
			const m = findUci(srv[srv.length - 1]);
			if (m) applyMove(m);
		}
		over = !!st.over;
		if (over) {
			clearPick();
			render();
			const r = REASON_FA[st.reason] || (st.winner === view.seat ? 'حریف بازی را ترک کرد' : 'از بازی خارج شدی');
			const won = st.winner === view.seat;
			ui.status(st.winner === 'draw' ? `مساوی؛ ${r}` : `${won ? 'بردی' : 'باختی'}؛ ${r}`, won ? 'win' : st.winner === 'draw' ? '' : 'loss');
			if (won && st.reason === 'mate') api.unlock('first_win');
		}
		turnUi();
	};

	/* ---------- input: tap + drag ---------- */
	const squareAt = (x, y) => {
		const r = boardEl.getBoundingClientRect();
		if (x < r.left || y < r.top || x >= r.right || y >= r.bottom) return -1;
		return sqOf(Math.floor(((y - r.top) / r.height) * 8) * 8 + Math.floor(((x - r.left) / r.width) * 8));
	};
	L.on(boardEl, 'pointerdown', (e) => {
		if (drag || !promoEl.hidden || !e.isPrimary || e.button > 0 || !canMove()) return;
		const sq = squareAt(e.clientX, e.clientY);
		if (sq < 0) return;
		cursor = -1;
		if (!own(sq)) return press(sq);
		if (sel >= 0 && targets.some((m) => m.to === sq)) return press(sq);
		drag = { sq, x: e.clientX, y: e.clientY, active: false, id: e.pointerId, ghost: null, was: sel === sq };
		if (!drag.was) select(sq);
		try {
			boardEl.setPointerCapture(e.pointerId);
		} catch (err) {
			/* pointer already gone */
		}
	});
	L.on(boardEl, 'pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		if (!drag.active) {
			if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 7) return;
			drag.active = true;
			pcEls[dOf(drag.sq)].classList.add('is-dragging');
			drag.ghost = document.createElement('div');
			drag.ghost.className = 'chess__ghost' + (e.pointerType === 'touch' ? ' is-touch' : '');
			drag.ghost.innerHTML = pieceSvg(s.b[drag.sq]);
			boardEl.appendChild(drag.ghost);
		}
		const r = boardEl.getBoundingClientRect();
		drag.ghost.style.transform = `translate(${e.clientX - r.left - cell / 2}px, ${e.clientY - r.top - cell / 2}px)`;
	});
	L.on(boardEl, 'pointerup', (e) => {
		if (!drag || e.pointerId !== drag.id) return;
		const d = drag;
		dropDrag();
		if (!d.active) {
			if (d.was) deselect(); // second tap on the same piece
			return;
		}
		const to = squareAt(e.clientX, e.clientY);
		if (to >= 0 && to !== d.sq && !(canMove() && tryMove(d.sq, to, true))) api.sfx('wrong');
	});
	// The system took the touch (notification shade, gesture): never play a move from it.
	L.on(boardEl, 'pointercancel', (e) => drag && e.pointerId === drag.id && dropDrag());

	/* ---------- input: keyboard (arrows + Enter, U = undo, H = hint, F = flip) ---------- */
	const STEP = { ArrowUp: -8, ArrowDown: 8, ArrowLeft: -1, ArrowRight: 1 };
	L.on(
		window,
		'keydown',
		(e) => {
			const a = document.activeElement;
			if (!mode || ui.layerOpen || !api.running || e.ctrlKey || e.metaKey || e.altKey || (a && a !== document.body && !stage.contains(a))) return;
			if (e.key === 'Escape') {
				if (promoEl.hidden && sel < 0 && !hint) return; // nothing to cancel: Esc leaves the game (shell)
				e.preventDefault();
				e.stopImmediatePropagation();
				deselect();
				if (!api.touch) boardEl.focus({ preventScroll: true });
				return;
			}
			if (!promoEl.hidden) {
				if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; // Tab / Enter work natively
				e.preventDefault();
				const btns = [...promoEl.querySelectorAll('div button')];
				btns[(btns.indexOf(a) + (e.key === 'ArrowRight') * 2 + btns.length - 1) % btns.length].focus();
				return;
			}
			if (STEP[e.key]) {
				e.preventDefault();
				boardEl.focus({ preventScroll: true });
				if (cursor < 0) cursor = last && s.turn !== myColor ? dOf(last.to) : 52; // the first arrow only shows the cursor
				else {
					const f = (cursor & 7) + (STEP[e.key] === 1) - (STEP[e.key] === -1);
					const r = (cursor >> 3) + (STEP[e.key] === 8) - (STEP[e.key] === -8);
					if (f >= 0 && f < 8 && r >= 0 && r < 8) cursor = r * 8 + f;
				}
				render();
			} else if ((e.key === 'Enter' || e.key === ' ') && cursor >= 0 && !(a && a.closest('button'))) {
				e.preventDefault();
				if (!e.repeat && canMove()) press(sqOf(cursor));
			} else if (!e.repeat && e.code === 'KeyU') undo();
			else if (!e.repeat && e.code === 'KeyH') askHint();
			else if (!e.repeat && e.code === 'KeyF') flip();
		},
		true
	);

	coords();
	render();
	renderSide();
	ui.players(defaultPlayers());
	fit();

	const inst = {
		noAutoPause: true,
		/** Shell hook: AI / local snapshot (online games resume by re-joining the room). */
		serialize() {
			if (!mode || mode.type === 'online') return null;
			return { m: shown ? [] : past.map((h) => h.uci), c: myColor, f: flipped, se: series, od: over && !shown, un: undos, hi: hints };
		},
		restore(d) {
			if (!d || !mode || mode.type === 'online' || !Array.isArray(d.m)) return;
			if (vsAi()) myColor = d.c === 'b' ? 'b' : 'w';
			flipped = !!d.f;
			newGame();
			replay(d.m.slice(0, 1000).map(String));
			undos = Number(d.un) || 0;
			hints = Number(d.hi) || 0;
			series = [0, 1, 2].map((i) => Number((d.se || [])[i]) || 0);
			render();
			renderSide();
			const kept = series.slice();
			if (checkEnd()) {
				if (d.od) series = kept; // this game was already counted before the reload
			} else if (vsAi() && s.turn !== myColor) aiTurn();
			turnUi();
		},
		start(opts = {}) {
			stopTimers();
			token++;
			ui.start(opts);
		},
		pause() {},
		resume() {},
		destroy() {
			token++;
			stopTimers();
			ro.disconnect();
			L.off();
			ui.destroy();
			stage.classList.remove('chess-stage');
			dropWorker(false);
		},
		/** QC only. */
		_core: C,
		get _state() {
			return { fen: C.toFen(s), moves: past.map((h) => h.san), over, thinking, myColor, flipped, series, undos, hints, timers: timers.length };
		},
	};
	stage.kmprDebug = inst; // QC hook (tools/game-qc)
	current = inst;
	return inst;
}

export function destroy() {
	current && current.destroy();
	current = null;
}
export { chessCore };
