#!/usr/bin/env node
// Screenshots of «فایروال» for the game page, taken from the running game (local site), without buttons:
//   NODE_PATH=tools/korosh-qc/node_modules QC_DEV=firewall node tools/posters/shot-firewall.cjs [stage 0–9] [seed]
// → public/images/arcade/shots/firewall-wide.webp (1600×1000) and firewall.webp (800×500). Afterwards: blur.sh firewall, small.sh firewall.
const T = require('../game-qc/new-games/_lib'), fs = require('fs'), path = require('path');
const stage = +(process.argv[2] || 1), seed = +(process.argv[3] || 3), OUT = process.env.SHOT_OUT || path.join(__dirname, '../../themes/kmpr/public/images/arcade/shots');
(async () => {
	const b = await T.launch();
	try {
		const p = await T.open(b, 'firewall', ['shot', 1760, 1130, false]); await T.play(p); await T.sleep(600);
		let urls = null; for (let k = seed; k < seed + 6 && !urls; k++) {
		await p.page.evaluate((n) => { const d = document.querySelector('[data-stage]').kmprDebug; for (let i = 0; i < 9; i++) d.save.st[i] = 1; d.act('stage', n); }, stage); await T.sleep(1500);
		urls = await p.page.evaluate(async (seed) => {
			const d = document.querySelector('[data-stage]').kmprDebug, S = d.scene; d.run.shoot(0, 0, 0); S.loop.stop(); let r = seed * 7919; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
			const good = () => { const g = d.sim.g, l = g.foes.filter((f) => f.spot && f.in >= 1 && !f.run).map((f) => [f, d.sim.foeAt(f)]).filter(([, p]) => p.x > 160 && p.x < S.v.W - 160); return g.phase === 'play' && l.length > 1 && l.filter(([f]) => f.st === 'aim' && f.t > 0.15 * f.need).length > 1 && new Set(l.map(([f]) => f.kind)).size > 1 && l.some(([, p]) => p.y < 620) && l.some(([, p]) => p.y > 700) ? l : null; };
			let l = null; for (let i = 0; i < 20000 && !(l = good()); i++) { const g = d.sim.g; g.lives = 3; g.score = 0; const f = g.foes.find((x) => x.spot && x.in >= 1 && x.t > 1 && rnd() < 0.02); d.run.duck(g.shots.length > 0 || g.ammo < 2); if (f && g.ammo) { const p = d.sim.foeAt(f); d.run.shoot(p.x, p.y - 200 * p.s, 5); } d.run.step(1 / 60); if (d.pages.name) return null; }
			if (!l) return null; S.clear(); Object.assign(d.sim.g, { safe: 0, duck: 0, down: false, shots: [] }); const [, q] = l.sort((a, b) => b[1].y - a[1].y)[0]; Object.assign(S.aim, { x: q.x + 10, y: q.y - 235 * q.s, mouse: true }); S.draw();
			const [B, C] = ['.fw__back', '.fw__play'].map((x) => document.querySelector(x)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1600; c.height = 1000;
			for (const i of [B, C]) { const k = Math.max(1600 / i.width, 1000 / i.height), w = i.width * k, h = i.height * k; x.drawImage(i, (1600 - w) / 2, 1000 - h, w, h); }
			const s = document.createElement('canvas'); s.width = 800; s.height = 500; const y = s.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 800, 500); return [c.toDataURL('image/webp', 0.88), s.toDataURL('image/webp', 0.86)];
		}, k);
		}
		if (!urls) throw new Error('no good moment: another stage or seed');
		['firewall-wide', 'firewall'].forEach((n, i) => fs.writeFileSync(path.join(OUT, `${n}.webp`), Buffer.from(urls[i].split(',')[1], 'base64'))); console.log('shots written', p.errors.join(' '));
	} finally { await b.close(); }
})();
