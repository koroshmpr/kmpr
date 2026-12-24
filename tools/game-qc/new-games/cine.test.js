/**
 * QC of the «فیلم» games on engines/cine-kit.js: a small bot plays each one (fast-forwarded with the engine's own step()),
 * then checks win / loss / «دوباره» / pause / layout / page errors.
 *   node cine.test.js <slug>[,<slug>] [--sizes=p390,d1280]
 */
const T = require('./_lib');
const args = process.argv.slice(2);
const only = (args.find((a) => a.startsWith('--sizes=')) || '--sizes=p390,d1280').slice(8).split(',');
const slugs = (args.find((a) => !a.startsWith('--')) || '').split(',').filter(Boolean);
const dbg = `const d = document.querySelector('[data-stage]').kmprDebug, s = d.s, k = d.k, G = d.game;`;

/* Each bot runs in the page: plays on until the game ends or `max` game seconds pass; returns what happened. */
const BOTS = {
	'bi-seda': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		const log = [], checks = G.HALLS.map((h, i) => { const m = G.build(i), c = (p) => [Math.floor(p.x / 48), Math.floor(p.y / 48)]; return m.start && m.exit && m.pieces.length === 3 && m.pieces.every((p) => G.bfs(m, m.start, c(p)) && G.bfs(m, c(p), m.exit)) && m.guards.every((g) => g.path.length > 3) && G.HALLS[i].map.every((r) => r.length === m.w); });
		let t = 0, hall = 0, t0 = 0, c0 = 0; if (skill) G.s.lives = 99;
		const keys = (x, y) => { for (const [a, b] of [['left', x < -4], ['right', x > 4], ['up', y < -4], ['down', y > 4]]) b ? k.keys.add(a) : k.keys.delete(a); };
		while (t < max && !k.ended) {
			const s = G.s;
			if (k.open) { log.push(`h${s.hall + 1}:${Math.round(t - t0)}s/${s.caught - c0}x`); document.querySelector('.cn__panel [data-do]').click(); t0 = t; c0 = G.s.caught; continue; }
			const m = s.m, me = [Math.floor(s.x / 48), Math.floor(s.y / 48)], left = m.pieces.filter((p) => !p.got);
			const goal = left.map((p) => G.bfs(m, me, [Math.floor(p.x / 48), Math.floor(p.y / 48)])).sort((a, b) => a.length - b.length)[0] || G.bfs(m, me, m.exit);
			const danger = (x, y) => m.guards.some((g) => { const r = Math.hypot(g.x - x, g.y - y), a = Math.abs(((Math.atan2(y - g.y, x - g.x) - g.a + 9 * Math.PI) % (2 * Math.PI)) - Math.PI); return r < 60 || (r < 225 && a < 0.72); }) || m.cams.some((c) => { const r = Math.hypot(c.x - x, c.y - y); return r < 230 && Math.abs(((Math.atan2(y - c.y, x - c.x) - c.a + 9 * Math.PI) % (2 * Math.PI)) - Math.PI) < 0.42; });
			const laser = (x, y) => m.beams.some((b) => Math.abs(b.x - x) < 34 && Math.abs(b.y - y) < 34);
			const n = goal[1] || goal[0]; let nx = (n[0] + 0.5) * 48, ny = (n[1] + 0.5) * 48;
			if (goal.length === 1) { const q = left.find((p) => Math.hypot(p.x - s.x, p.y - s.y) < 48); if (q) { nx = q.x; ny = q.y; } }
			if (skill && s.inv <= 0) {
				const lz = laser(nx, ny) && !laser(s.x, s.y) && m.beams.some((b) => Math.hypot(b.x - nx, b.y - ny) < 34 && !((k.t + b.ph) % 4 > 2.35 && (k.t + b.ph) % 4 < 2.9));
				if (danger(s.x, s.y)) { const o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [s.x + a * 44, s.y + b * 44]).filter(([x, y]) => !['#', 'B'].includes(m.rows[Math.floor(y / 48)][Math.floor(x / 48)]) && !danger(x, y)); if (o[0]) [nx, ny] = o[0]; } else if (danger(nx, ny) || lz) { nx = s.x; ny = s.y; }
			}
			// centre on the cell first so corners never catch
			keys(nx - s.x, ny - s.y);
			d.step(1 / 30); t += 1 / 30;
		}
		k.keys.clear();
		return { t: Math.round(t), ended: k.ended, score: Math.round(k.score), lives: G.s.lives, caught: G.s.caught, hall: G.s.hall + 1, checks, log };
	},
	'jump-scene': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let t = 0, zones = [];
		while (t < max && !k.ended) {
			const s = G.s, aim = (s.vmin + s.vmax) / 2 + (1 - skill) * (Math.sin(s.n * 7.7 + s.lives) * 130);
			if (s.mode === 'ready') { zones[s.n] = [Math.round(s.vmin), Math.round(s.vmax)]; G.down(); }
			if (s.mode === 'run') s.hold = s.v < aim;
			if (s.mode === 'air') s.hold = skill > 0.9 && s.v > 600 && s.flips < 1 && -s.spun < 5.35;
			d.step(1 / 60); t += 1 / 60;
			if (skill && s.landed > 22) break;
		}
		return { t: Math.round(t), ended: k.ended, score: Math.round(k.score), landed: G.s.landed, flips: G.s.flipsAll, zones: zones.join(' '), maxOk: zones.every((z) => z[0] < z[1] && z[0] < 740) };
	},
	'laleh-zar': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let t = 0, bad = 0, n = 0;
		for (let i = 0; i < 60; i++) { const c = G.makeCase(i % 14); if (!c) { bad++; continue; } const need = c.liar ? c.clues.length - 1 : c.clues.length; if (c.people.filter((p) => c.clues.filter((q) => q.f(p)).length >= need).length !== 1) bad++; }
		while (!k.ended && n < max) {
			const s = G.s;
			document.querySelectorAll('[data-ask]').forEach((b, i) => document.querySelector(`[data-ask="${i}"]`).click());
			d.step(1); for (let i = 0; i < 20; i++) d.step(1);
			const who = skill ? s.c.guilty : (s.c.guilty + 1 + n) % s.c.people.length;
			document.querySelector(`[data-face="${who}"]`).click();
			document.querySelector('[data-act2="catch"]').click();
			t += 21; n++;
			if (k.open) document.querySelector('.cn__panel [data-do]').click();
		}
		return { t, ended: k.ended, badCases: bad, solved: G.s.solved, score: Math.round(k.score) };
	},
	'desert-train': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let t = 0; const log = [];
		while (t < max && !k.ended) {
			const s = G.s;
			if (k.open) { log.push(`leg${s.leg + 1} ${Math.round(t)}s lives${s.lives}`); document.querySelector('.cn__panel [data-do]').click(); continue; }
			const c = G.carAt(s.x), v = s.L.v;
			if (skill && c && s.ground) {
				const edge = c.x + c.w - s.x, th = c.things.find((q) => !q.hit && c.x + q.x - s.x > -24);
				const dt = th ? c.x + th.x - s.x : 1e9;
				if (edge < v * 0.09 && c.n < s.L.cars) G.jump();
				else if (th && ['box', 'stack'].includes(th.kind) && dt < v * 0.3 && dt > 0) G.jump();
				else if (th && !['box', 'stack'].includes(th.kind) && dt < v * 0.2 && s.down <= 0) G.duck();
			}
			d.step(1 / 60); t += 1 / 60;
		}
		return { t: Math.round(t), ended: k.ended, score: Math.round(k.score), lives: G.s.lives, mail: G.s.mail, by: G.s.by, log };
	},
	'simorgh-station': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let t = 0, think = 0; const seen = {};
		const solve = (j) => {
			const N = j.n, rot = (c, n) => { let r = c; for (let i = 0; i < n; i++) r = r.slice(-1).concat(r.slice(0, -1)); return r; }, D = [[-1, 0], [0, 1], [1, 0], [0, -1]];
			const go = (x, y, from, used) => { const id = y * N + x; for (let r = 0; r < 4; r++) { const c = rot(j.cells[id], r); if (!c[from]) continue; for (let b = 0; b < 4; b++) { if (b === from || !c[b]) continue; const a = x + D[b][0], q = y + D[b][1]; if (a === N && q === j.out) return [[id, r]]; if (a < 0 || q < 0 || a >= N || q >= N || used.includes(q * N + a)) continue; const z = go(a, q, (b + 2) % 4, [...used, id]); if (z) return [[id, r], ...z]; } } return null; };
			return go(0, j.in, 0, []);
		};
		while (t < max && !k.ended) {
			const s = G.s, j = s.job;
			if (skill && !j && s.to < 0) { const f = Object.entries(s.faults).sort((a, b) => b[1].t - a[1].t)[0]; if (f) { G.go(+f[0]); think = 2.2 / skill; } }
			if (skill && j && !j.won) {
				if (j.kind === 'gauge') j.hold = j.v + j.sp * 0.35 < j.mid;
				else if (!G.showing(j) && (think -= 1 / 30) <= 0) {
					if (j.kind === 'pipe') { const z = solve(j); if (!z) return { unsolved: j }; const q = z.find(([, r]) => r); if (q) G.hit(q[0]); think = 0.5 / skill; }
					if (j.kind === 'wire') { const v = [0, 1, 2, 3].find((c) => !j.on.includes(c)); G.hit(j.l.indexOf(v)); G.hit(4 + j.r.indexOf(v)); think = 1 / skill; }
					if (j.kind === 'code') { G.hit(j.seq[j.i]); think = 0.45 / skill; }
				}
				seen[j.kind] = 1;
			}
			d.step(1 / 30); t += 1 / 30;
		}
		return { t: Math.round(t), ended: k.ended, score: Math.round(k.score), fixed: G.s.fixed, air: Math.round(G.s.air), kinds: Object.keys(seen).join() };
	},
	cheragh: function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let t = 0, t0 = 0; const log = (window.__log ||= []);
		while (t < max && !k.ended) {
			const s = G.s;
			if (k.open) { log.push(`f${s.n + 1}:${Math.round(s.t)}s lives${s.lives} power${Math.round(s.power)}`); document.querySelector('.cn__panel [data-do]').click(); t0 = t; continue; }
			if (!s.lit) {
				const T = 74, me = [Math.floor(s.x / T), Math.floor(s.y / T)], left = s.fuses.filter((f) => !f.got);
				const from = G.dist(...me);
				let to = left.length ? left.slice().sort((a, b) => from[a.y * s.m.w + a.x] - from[b.y * s.m.w + b.x])[0] : s.box;
				const cell = s.cells.filter((c) => !c.got).sort((a, b) => from[a.y * s.m.w + a.x] - from[b.y * s.m.w + b.x])[0];
				if (cell && s.power < 45) to = cell;
				const D = G.dist(to.x, to.y), w = s.m.w, o = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [me[0] + a, me[1] + b]).filter(([a, b]) => D[b * w + a] >= 0).sort((p, q) => D[p[1] * w + p[0]] - D[q[1] * w + q[0]])[0];
				const goal = me[0] === to.x && me[1] === to.y ? me : o;
				let dx = G.mid(goal[0]) - s.x, dy = G.mid(goal[1]) - s.y;
				const cat = skill && s.cats.find((c) => c.fear <= 0 && Math.hypot(c.x - s.x, c.y - s.y) < 200 && s.power > 0 && G.clear(s.x, s.y, c.x, c.y));
				if (cat) { const a = Math.atan2(cat.y - s.y, cat.x - s.x), df = Math.abs(((a - s.a + 9 * Math.PI) % (2 * Math.PI)) - Math.PI); if (df > 0.4) { dx = Math.cos(a) * 9; dy = Math.sin(a) * 9; if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; } else dx = dy = 0; }
				for (const [n, b] of [['left', dx < -4], ['right', dx > 4], ['up', dy < -4], ['down', dy > 4]]) b ? k.keys.add(n) : k.keys.delete(n);
			}
			d.step(1 / 30); t += 1 / 30;
			if (s.lit >= 1 && s.kq !== s.n) { s.kq = s.n; d.loop.start(); return { wait: true }; }
		}
		k.keys.clear();
		return { t: Math.round(t), ended: k.ended, score: Math.round(k.score), lives: G.s.lives, floor: G.s.n + 1, log };
	},
	'cut-scene': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let t = 0, same = 0; const ways = {};
		while (t < max && !k.ended) {
			const s = G.s;
			if (s.mode === 'roll' && s.full - s.t > 1.5 && Math.sin(s.n * 5.3) < skill * 2 - 1) { const p = G.place(s.bad), a = s.bad, b = a.was; if (a.v === b.v && a.c === b.c && a.tilt === b.tilt && a.off === b.off) same++; ways[s.way] = (ways[s.way] || 0) + 1; G.guess(p.x, p.y); }
			d.step(1 / 30); t += 1 / 30;
		}
		return { t: Math.round(t), ended: k.ended, score: Math.round(k.score), lives: G.s.lives, found: G.s.found, same, ways };
	},
	'ramz-name': function (max, skill) {
		const d = document.querySelector('[data-stage]').kmprDebug, G = d.game, k = d.k; d.loop.stop();
		let n = 0, bad = 0;
		for (let i = 0; i < 80; i++) { const q = G.makeNote(i % 14); if (G.unlock(q.code, q.by, q.mir) !== q.note || q.code === q.note) bad++; }
		while (!k.ended && n < max) {
			const q = G.s.q;
			for (let i = 0; i < 25; i++) d.step(1);
			if (q.mir) document.querySelector('[data-mir]').click();
			G.set(q.by);
			if (document.querySelector('.rz__plain').textContent !== q.note) bad++;
			document.querySelector(`[data-man="${skill ? q.who : (q.who + 1 + (n % 5)) % 6}"]`).click();
			n++;
			if (k.open) document.querySelector('.cn__panel [data-do]').click();
		}
		return { ended: k.ended, badNotes: bad, read: G.s.read, lives: G.s.lives, score: Math.round(k.score) };
	},
};
const MAX = { 'bi-seda': 2400, 'jump-scene': 600, 'laleh-zar': 11, 'desert-train': 400, 'simorgh-station': 500, cheragh: 900, 'cut-scene': 500, 'ramz-name': 11 };
const endless = ['laleh-zar', 'ramz-name', 'jump-scene'];

async function run(browser, slug, size, R) {
	const ctx = await T.open(browser, slug, size), { page } = ctx, tag = `[${slug} ${ctx.name}]`;
	const bot = async (max, skill) => { let r; const log = []; for (let i = 0; i < 12; i++) { r = await page.evaluate(`(${BOTS[slug]})(${max}, ${skill})`); if (!r.wait) break; await T.sleep(2800); } return r; };
	try {
		await T.shot(ctx, slug, '0-cover');
		await T.play(ctx);
		await T.sleep(slug === 'cut-scene' ? 900 : 1500);
		await T.shot(ctx, slug, '1-start');
		const lay = await T.layout(ctx);
		R.ok(!lay.length, `${tag} layout`, lay.join('; '));
		R.ok((await T.pauseResume(ctx)) === 'ok', `${tag} pause / resume`);
		const won = await bot(MAX[slug], 1);
		R.note(`${tag} good player: ${JSON.stringify(won)}`);
		await T.sleep(1300);
		await T.shot(ctx, slug, '2-end');
		if (endless.includes(slug)) {
			await page.evaluate(`{${dbg} d.loop.start()}`);
			const lost = await bot(slug === 'jump-scene' ? 200 : 11, 0);
			R.note(`${tag} weak player: ${JSON.stringify(lost)}`);
			R.ok(lost.ended, `${tag} can be lost`);
			await T.sleep(1500);
		} else R.ok(won.ended, `${tag} ends`);
		R.ok(await T.overShown(page), `${tag} end screen`);
		await T.again(page);
		await T.sleep(700);
		R.ok(await page.evaluate(`{${dbg} !k.ended && k.score < 50}`), `${tag} «دوباره»`);
		if (!endless.includes(slug)) {
			const lost = await bot(MAX[slug], 0);
			R.note(`${tag} idle player: ${JSON.stringify(lost)}`);
			await T.sleep(1500);
			await T.shot(ctx, slug, '3-lost');
		}
	} catch (e) {
		R.ok(false, `${tag} aborted`, e.message.split('\n')[0]);
		await T.shot(ctx, slug, 'ABORT').catch(() => {});
	}
	R.ok(!ctx.errors.length, `${tag} no page errors`, ctx.errors.slice(0, 3).join(' | '));
	await page.close().catch(() => {});
}
(async () => {
	const R = T.reporter(slugs.join(', ')), browser = await T.launch();
	for (const slug of slugs) for (const z of T.SIZES.filter((x) => only.includes(x[0]))) { const bc = await browser.createBrowserContext(); await run(bc, slug, z, R); await bc.close().catch(() => {}); }
	R.done();
	browser.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
