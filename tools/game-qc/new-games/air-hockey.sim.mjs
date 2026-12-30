#!/usr/bin/env node
/**
 * «ایرهاکی» online without a browser: several devices play against each other in virtual time over a bad line, robots hold the mallets.
 *   node --no-warnings air-hockey.sim.mjs [minutes]
 * Lines: direct (data channel, 20 packets a second) and the server (requests like wire.js sends them). Checks: every device counts the same
 * goals, sees the same story, corrections stay small; prints how long a puck «waits» over there and how many requests it takes.
 */
import path from 'path';
import { fileURLToPath } from 'url';
const E = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../themes/kmpr/javascript/games/engines/air-hockey/');
const { createMatch, HIT_ } = await import(E + 'relay.js'), { GAPS } = await import(E + 'gaps.js');
const mins = Number(process.argv[2]) || 6;
let seed = 7, bad = 0;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const ok = (c, t) => { console.log(c ? 'ok  ' : 'FAIL', t); bad += c ? 0 : 1; };
const pct = (l, q) => (l.length ? [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * q))] : 0);

function play({ name, four, people, line, level = 'medium', fps = 60, limit = {}, events = [] }) {
	const team = (s) => s & 1, runner = (s) => (people.includes(s) ? s : people.includes(s ^ 2) ? s ^ 2 : people[0]);
	let T = 0;
	const q = [], at = (t, fn) => q.push([t, fn]), rows = {}, ends = {};
	const make = (me, i, late = false, e = 1, score = [0, 0]) => {
		const d = { me, req: 0, next: 0, goals: [], wire: -1, last: 0, fly: 0 };
		d.M = createMatch({ four, flip: team(me), to: 999, me, runner, level, rnd, base: 1e6 + i * 77777 + T * 0.24, on: {
			goal: (g) => d.goals.push(`${g.team}`),
			leg: (l, now) => { if (now) d.next = Math.min(d.next, Math.max(T, d.last + GAPS.kick)); },
		} });
		d.M.reset(e, 0, score, 1.8, late);
		return d;
	};
	let round = 1;
	const D = people.map((me, i) => make(me, i));
	const dead = (d) => (T % 47000 > 46100 && line.holes ? true : false); // now and then the line is gone for a second
	const send = (d) => {
		d.last = T;
		if (line.kind === 'direct') {
			d.next = T + GAPS.direct;
			const s = JSON.stringify(d.M.pack(GAPS.directWindow));
			for (const o of D) if (o !== d && !dead() && rnd() > line.loss) at(T + line.ms + rnd() * line.jit, () => o.M.hear(d.me, JSON.parse(s)));
			return;
		}
		const wait = !d.M.S.live;
		d.next = T + (wait ? GAPS.watch : GAPS.own) * (people.length > 2 ? GAPS.crowd : 1);
		if (d.fly >= 3 || dead()) return;
		d.req++;
		d.fly++;
		const s = JSON.stringify(d.M.pack(GAPS.window)), up = (line.ms + rnd() * line.jit) * 0.6 + line.php, down = (line.ms + rnd() * line.jit) * 0.4;
		at(T + up, () => { rows[d.me] = s; const r = Object.entries(rows).filter(([k]) => +k !== d.me); at(T + down, () => { d.fly--; for (const [k, v] of r) d.M.hear(+k, JSON.parse(v)); }); });
	};
	let jump = [], prev = D.map(() => null), bytes = 0;
	for (; T < mins * 60000; T += 1000 / fps) {
		for (const x of events) if (x.at && T >= x.at * 1000) {
			x.at = 0;
			if (x.reload !== undefined) { // the page is opened again: the server knows the score, everybody's last packet is still there
				const i = x.reload, was = D[i];
				D[i] = make(was.me, i, true, round, [...D[(i + 1) % D.length].M.S.score]);
				D[i].goals = was.goals; D[i].req = was.req; prev[i] = null;
				for (const [k, v] of Object.entries(rows)) D[i].M.hear(+k, JSON.parse(v));
			} else { round++; D.forEach((d) => d.M.reset(round, x.reset, [...D[0].M.S.score])); }
		}
		for (let i = q.length - 1; i >= 0; i--) if (q[i][0] <= T) { const f = q[i][1]; q.splice(i, 1); f(); }
		D.forEach((d, i) => {
			d.M.frame(1 / fps);
			if (T >= d.next) send(d);
			const S = d.M.S, p = d.M.shown(), v = Math.hypot(S.p.vx, S.p.vy);
			if (prev[i] && S.phase === 'play' && !S.hold && prev[i].h === 0) { const step = Math.hypot(p.x - prev[i].x, p.y - prev[i].y), can = Math.max(v, prev[i].v) / fps * 1.4 + 3 + (S.live ? 6 : 2.5); if (step > can) jump.push(step - can); }
			prev[i] = { ...p, v, h: S.phase === 'play' ? S.hold : 1 };
		});
	}
	const all = (k) => D.flatMap((d) => d.M.S.stats[k]), corr = all('corr'), aw = all('lags'), sum = (k) => D.reduce((n, d) => n + d.M.S.stats[k], 0);
	const n = Math.min(...D.map((d) => d.goals.length)), same = D.every((d) => d.goals.slice(0, n - 1).join('') === D[0].goals.slice(0, n - 1).join('')), spread = Math.max(...D.map((d) => d.goals.length)) - n;
	console.log(`\n${name}`);
	console.log(`     goals ${n}, puck waits over there ${pct(aw, 0.5).toFixed(2)} s (90 %: ${pct(aw, 0.9).toFixed(2)}), corrections 50/90/99 %: ${pct(corr, 0.5).toFixed(1)} / ${pct(corr, 0.9).toFixed(1)} / ${pct(corr, 0.99).toFixed(1)} units (table 300×520), sudden steps ${(jump.length / mins / D.length).toFixed(1)} a minute (largest ${Math.max(0, ...jump).toFixed(0)})`);
	console.log(`     taken back ${sum('rollback')}, holes ${sum('jumps')}, requests per person and minute ${(D.reduce((s, d) => s + d.req, 0) / D.length / mins).toFixed(0)}, packet ${JSON.stringify(D[0].M.pack(line.kind === 'direct' ? GAPS.directWindow : GAPS.window)).length} B`);
	ok(n > mins * (limit.goals ?? 1), `${name}: goals fall (${(n / mins).toFixed(1)} a minute)`);
	ok(same && spread <= 1, `${name}: everybody counts the same goals (${n}, ±${spread})`);
	ok(pct(corr, 0.5) < (line.kind === 'direct' ? 16 : 34) && pct(corr, 0.9) < (line.kind === 'direct' ? 45 : 80), `${name}: corrections`);
	return D;
}
const direct = (ms, jit, loss = 0.02) => ({ kind: 'direct', ms, jit, loss }), rest = (ms, jit, holes = false) => ({ kind: 'rest', ms, jit, php: 60, holes });
play({ name: '1–1, one device', four: false, people: [0], line: rest(0, 0) });
play({ name: '1–1, direct, 40–70 ms', four: false, people: [0, 1], line: direct(40, 30) });
play({ name: '1–1, direct, 150–250 ms', four: false, people: [0, 1], line: direct(150, 100) });
play({ name: '1–1, server, 60–120 ms', four: false, people: [0, 1], line: rest(60, 60) });
play({ name: '1–1, server, 150–400 ms', four: false, people: [0, 1], line: rest(150, 250) });
play({ name: '1–1, server, 150–400 ms, line lost for a second', four: false, people: [0, 1], line: rest(150, 250, true) });
play({ name: '2–2, four people, direct, 40–70 ms', four: true, people: [0, 1, 2, 3], line: direct(40, 30) });
play({ name: '2–2, four people, server, 150–400 ms', four: true, people: [0, 1, 2, 3], line: rest(150, 250), limit: { goals: 0.5 } });
play({ name: '2–2, two people with robots, server, 150–400 ms', four: true, people: [0, 1], line: rest(150, 250) });
play({ name: '2–2, three people, server, 150–400 ms', four: true, people: [0, 1, 2], line: rest(150, 250), limit: { goals: 0.5 } });
play({ name: '1–1, server, pages opened again and new rounds', four: false, people: [0, 1], line: rest(60, 60), events: [{ at: 20, reload: 1 }, { at: 41, reload: 0 }, { at: 63.3, reset: 1 }, { at: 80, reload: 1 }, { at: 100, reset: 0 }, { at: 121, reload: 0 }] });
console.log(bad ? `\n${bad} FAILED` : '\nall passed');
process.exit(bad ? 1 : 0);
