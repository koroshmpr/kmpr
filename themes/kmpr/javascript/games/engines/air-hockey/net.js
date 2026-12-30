/**
 * «ایرهاکی» online: between the room (lib/rooms.js), the packets (wire.js) and the match (relay.js).
 * The server's `e` is the round of the match: when it grows (somebody left, came back, came late) the puck starts anew with the server's
 * score. A goal is told by the page that let it in, again and again until it is known.
 */
import { online } from '../../lib/api.js';
import { SERVE_WAIT } from './relay.js';
import { createWire } from './wire.js';

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** Clock of a page: whole steps, larger every time a page is opened. */
const clock = () => Math.floor((Date.now() % 1e9) * 0.24);

export function createNet({ api, ui, look, ice, open, people, result, status, freeze }) {
	let room = null, wire = null, view = null, R = null, run = [], m = 0, my = -1, legAt = 0, head = null, votes = 0, note = '', asked = 0, shown = [], ended = 0, seen = false, turnNo = 0;
	const looks = {}, self = { open, people, result, status, freeze };
	const st = () => view.state;
	const four = () => view.engine === 'air-hockey4';
	const others = () => (view && Array.isArray(st().run) ? [...new Set(st().run)].filter((s) => s !== my && !(view.players.find((p) => p.seat === s) || {}).left) : []);
	const nick = (seat) => ((view.players.find((p) => p.seat === seat) || {}).nick || '').slice(0, 14);

	/** A move that must arrive: repeated until the server has said yes, or that it does not matter any more. */
	async function tell(move) {
		const r = room, no = turnNo;
		for (let i = 0; i < 12 && r === room && no === turnNo && !r.dead; i++) {
			let res = null;
			try { res = await r.net.move(r.code, r.token, r.v, move, 5000); } catch (e) { /* again */ }
			if (r !== room || r.dead) return;
			if (res && res.ok) return void r._apply(res);
			if (res && ['stale', 'over', 'auth', 'no_room', 'move'].includes(res.code)) return void r.poll(true);
			await sleep(Math.min(2000, 250 + i * 200));
		}
	}

	async function start(r) {
		stop();
		room = r;
		view = r.view;
		my = view.seat;
		const no = ++turnNo;
		if (st().over) { seen = true; return void (four() && result(view, true)); } // opened again after the end: only the result
		wire = createWire({
			seat: my, ice, others, busy: () => !!R && R.S.live, pack: (ms) => ({ ...R.pack(ms), o: look() }),
			net: (body) => online.wire(r.code, r.token, body),
			on: {
				packet(seat, k) {
					if (!R) return;
					const o = Number(k.o) || 0;
					if (looks[seat] !== o) { looks[seat] = o; people(view); }
					R.hear(seat, k);
				},
				version(v) { if (v > r.v && performance.now() - asked > 250) { asked = performance.now(); r.poll(true); } },
				error(res) { if (['auth', 'no_room'].includes(res.code) && performance.now() - asked > 1500) { asked = performance.now(); r.poll(true); } },
			},
		});
		const w = wire;
		ui.status('داریم وصل می‌شویم…');
		let hi = null;
		for (let i = 0; !(hi && hi.ok); i++) {
			if (i) await sleep(Math.min(2500, 300 * i));
			if (no !== turnNo) return;
			hi = await w.hello();
			if (no !== turnNo) return;
		}
		begin(hi.own ? Math.max(clock(), (Number(hi.own.c) || 0) + 240) : clock(), hi.own);
		hi.take();
		w.start();
	}
	function begin(base, own) {
		run = [...st().run];
		m = st().m;
		R = self.open(view, { run: () => run, base });
		const late = st().now - st().at > 3500 || st().score[0] + st().score[1] > 0;
		R.reset(st().e, st().sv, st().score, 1.8, late);
		if (own && own.e === st().e) R.hear(my, own);
		legAt = performance.now();
		head = null;
		ended = 0;
	}
	/** Every news of the room. */
	function sees(v) {
		const was = view;
		view = v;
		if (!R) return;
		if (st().m !== m) { // the next match in the same room
			seen = false;
			if (st().over) return;
			return void start(room);
		}
		if (st().e !== R.S.e && !st().over) {
			const who = run.findIndex((x, i) => x !== st().run[i]);
			run = [...st().run];
			people(v);
			R.reset(st().e, st().sv, st().score, SERVE_WAIT + 0.4);
			legAt = performance.now();
			head = null;
			status(who >= 0 && four() ? (st().run[who] === who ? `${nick(who)} برگشت` : `${nick(who) || 'یک نفر'} رفت؛ ربات به جایش بازی می‌کند`) : '');
			return;
		}
		if (JSON.stringify(was && was.players) !== JSON.stringify(v.players)) people(v);
		if (st().over && !seen) {
			if (st().forfeit !== undefined && st().forfeit !== null) return over(true);
			if (!ended) ended = performance.now(); // my picture has not shown the last goal yet
		}
	}
	/** The last goal has been seen (or will not come). */
	function over(now = false) {
		if (seen || !view) return;
		if (!st().over && !now) return void (ended = -performance.now()); // the server does not know it yet
		seen = true;
		note = '';
		freeze();
		if (wire) wire.stop();
		wire = null;
		shown.splice(0).forEach((f) => f());
		if (four()) result(view);
	}
	function stop() {
		turnNo++;
		if (wire) wire.stop();
		wire = R = room = view = null;
		note = '';
		seen = false;
		ended = 0;
		Object.keys(looks).forEach((k) => delete looks[k]);
		shown.splice(0).forEach((f) => f());
	}
	/** Once per picture: is somebody missing, is the line slow, has everything stopped? */
	function frame() {
		if (!R || !view || !wire) return;
		const now = performance.now();
		if (R.head !== head) { head = R.head; legAt = now; votes = 0; }
		if (st().over && !seen && now - Math.abs(ended || now) > 4500) return over(true);
		if (ended < 0 && st().over) return over();
		if (ended < 0 && now + ended > 6000) { ended = 0; room.poll(true); }
		const still = (now - legAt) / 1000, far = others().find((s) => R.quiet(s) > 2.5), nap = !four() && st().nap && st().nap[1 - my];
		const text = wire.lost > 2.5 ? 'اینترنتت قطع و وصل می‌شود…' : nap ? `${nick(1 - my)} چند لحظه رفت بیرون` : far !== undefined && (R.waiting > 1.8 || still > 5) ? `منتظر ${nick(far)}…` : '';
		if (text !== note) note = text;
		if (still > 11 + votes * 4 && !st().over && !nap && !wire.lost && R.S.phase !== 'end' && !document.hidden) { votes++; tell({ a: 'stuck', e: R.S.e }); }
	}
	return {
		looks,
		start, stop, sees, frame,
		kick: () => wire && wire.kick(),
		/** A goal on my page; `mine` = I let it in. */
		goal(g, mine) { if (mine) tell({ a: 'goal', e: R.S.e, q: R.S.score[0] + R.S.score[1] - 1, c: R.S.z, w: g.by }); },
		over: () => over(),
		/** The page is hidden or back: at a table a robot takes over, a rival waits a little. */
		away(hidden) { if (room && view && !st().over && view.status === 'playing') tell({ a: hidden ? 'nap' : 'back' }); },
		shown: () => (seen || !R ? Promise.resolve() : new Promise((ok) => shown.push(ok))),
		get note() { return note; },
		get fine() { return !!wire && !!R && !wire.lost; },
		get wire() { return wire; },
	};
}
