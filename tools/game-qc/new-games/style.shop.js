/** «استایل روز», the shop, without a browser: every visit can be won, no wish is a gift, nobody repeats herself. node style.shop.js */
const path = require('path');
const ENG = path.resolve(__dirname, '../../../themes/kmpr/javascript/games/engines');
(async () => {
	const P = await import(`${ENG}/style-people.js`), R = await import(`${ENG}/style-rules.js`);
	let fails = 0;
	const ok = (c, l, x = '') => { if (!c) fails++; console.log(`${c ? 'PASS' : 'FAIL'} ${l}${x !== '' ? ` — ${x}` : ''}`); };
	/** Best outfit by hill climbing from many random ones. */
	const solve = (visit, face, tries = 14) => {
		const val = (l) => { const v = P.verdict(l, visit); return v.n * 100 + v.s; };
		let top = null, best = -1;
		for (let r = 0; r < tries && best < 385; r++) {
			let l = R.randomLook(Math.random, face, visit.theme), b = val(l);
			for (let k = 0; k < 900; k++) {
				const x = R.randomLook(Math.random, face, visit.theme), y = JSON.parse(JSON.stringify(l)), s = [...R.SLOTS, 'A', 'A', 'c', 'c'][k % 11];
				if (s === 'A') y.A = x.A;
				else if (s === 'c') { const t = R.SLOTS[Math.floor(Math.random() * 7)]; if (!y[t]) continue; y[t].c = Math.floor(Math.random() * 24); if (y[t].p !== undefined && Math.random() < 0.4) y[t].p = Math.floor(Math.random() * 6); }
				else { y[s] = x[s]; if (s === 'D') ['T', 'B', 'O'].forEach((z) => (y[z] = x[z])); }
				if (!R.parse(R.encode(y))) continue;
				const v = val(y);
				if (v > b) [l, b] = [y, v];
			}
			if (b > best) [top, best] = [l, b];
		}
		return [top, P.verdict(top, visit)];
	};
	const hard = [], gifts = [], free = [], weak = [];
	let n = 0;
	for (const p of P.PEOPLE) {
		for (const [k, v] of p.visits.entries()) {
			n++;
			if (!R.parse(R.encode(v.look()))) ok(false, `${p.id} ${k + 1}: own clothes are allowed`);
			const [, r] = solve(v, p.face);
			if (r.n < 3 || r.s < 70) hard.push(`${p.id} ${k + 1}: ${r.n}♥ ${r.s}`);
			const s0 = P.verdict(v.look(), v);
			if (s0.n > 1 || s0.end < 2) gifts.push(`${p.id} ${k + 1}: comes in with ${s0.n}♥ ${s0.s}`);
			// a good outfit for the theme alone must not open everything
			let all = 0; const each = [0, 0, 0];
			for (let j = 0; j < 150; j++) { const x = P.verdict(R.suggest(v.theme, 40, p.face), v); if (x.n === 3) all++; x.got.forEach((g, i) => g && each[i]++); }
			if (all > 57) free.push(`${p.id} ${k + 1}: ${Math.round(all / 1.5)}%`);
			each.forEach((e, i) => e > 142 && weak.push(`${p.id} ${k + 1} «${v.wishes[i].n}» ${Math.round(e / 1.5)}%`));
			if (v.say.length < 3 || v.after.length !== 3 || v.wishes.length !== 3 || [...v.say, ...v.after].some((t) => t.length > 120)) ok(false, `${p.id} ${k + 1}: texts`);
		}
	}
	ok(!hard.length, `all ${n} visits can end with three hearts and a good outfit`, hard.join(' | '));
	ok(!gifts.length, 'nobody comes in already dressed', gifts.join(' | '));
	ok(!free.length, 'a good outfit alone rarely opens all three', free.join(' | '));
	console.log('nearly always true:', weak.join(' | ') || 'none');
	let bad = 0, own = 0, off = [0, 0, 0];
	for (let k = 0; k < 250; k++) {
		const s = P.stranger(), v = P.strangerVisit(s);
		if (new Set(s.w).size !== 3) bad++;
		if (k < 40 && solve(v, s.face)[1].n < 3) { bad++; console.log('  not met:', v.theme[0], v.wishes.map((w) => w.n).join('، ')); }
		if (P.verdict(s.look, v).n > 1) own++;
		const o = P.offer(s.look, v);
		off[o ? (o.good ? 0 : 1) : 2]++;
		if (o && !R.parse(R.encode({ ...s.look, [o.s]: o.x }))) { bad++; console.log('  cannot be worn:', o.s, JSON.stringify(o.x)); }
	}
	ok(!bad, 'strangers: three different wishes, all can be met; what Bibo brings can be worn', `${own} of 250 come in with two or more, Bibo good/odd/none ${off}`);
	// a whole career
	const done = {}; let days = 0, last = [], dup = 0, order = [];
	while (Object.values(done).reduce((a, b) => a + b, 0) < n && days < 60) {
		const q = P.dayOfShop(done, days, last);
		const ids = q.filter((x) => x.id).map((x) => x.id);
		if (q.length !== 3 || new Set(ids).size !== ids.length) dup++;
		if (ids.some((i) => last.includes(i))) order.push(days);
		ids.forEach((i) => (done[i] = (done[i] || 0) + 1));
		last = ids; days++;
	}
	ok(!dup && days < 25, 'all stories are told', `${days} days, same face on two days in a row: ${order.length}`);
	ok(P.dayOfShop(done, days, last).every((x) => x.s), 'afterwards only new people');
	console.log(fails ? `\n${fails} FAILED` : '\nall passed');
	process.exit(fails ? 1 : 0);
})();
