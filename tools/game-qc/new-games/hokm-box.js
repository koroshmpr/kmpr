/**
 * «حکم»: what may not touch what on the table, and a small autoplayer. Used by hokm.test.js.
 * install(page) puts these into the page: hkBox() = list of overlaps right now, hkAuto() = one sensible click for me.
 */
module.exports = (page) =>
	page.evaluate(() => {
		const q = (s) => [...document.querySelectorAll('.hk ' + s)];
		const vis = (e) => {
			if (!e || !e.getClientRects().length) return false;
			const c = getComputedStyle(e);
			return c.visibility !== 'hidden' && c.display !== 'none' && c.opacity > 0.05;
		};
		/** Corners of an element: its own size around its centre, turned the way the table turned it. */
		const poly = (e, flat) => {
			const b = e.getBoundingClientRect();
			if (flat) return [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
			let m = new DOMMatrix();
			let z = 1;
			for (let x = e; x && !x.classList.contains('hk'); x = x.parentElement) {
				const c = getComputedStyle(x);
				let own = new DOMMatrix();
				if (c.rotate !== 'none') own = own.rotate(parseFloat(c.rotate));
				if (c.scale !== 'none') own = own.scale(parseFloat(c.scale));
				if (c.transform !== 'none') {
					const t = new DOMMatrix(c.transform);
					t.e = t.f = 0;
					own = own.multiply(t);
				}
				m = own.multiply(m);
			}
			const [cx, cy, w, h] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2, (e.offsetWidth / 2) * z, (e.offsetHeight / 2) * z];
			return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [cx + m.a * x + m.c * y, cy + m.b * x + m.d * y]);
		};
		/** How deep two convex shapes are in each other (0 = apart). */
		const deep = (a, b) => {
			let best = Infinity;
			for (const p of [a, b])
				for (let i = 0; i < p.length; i++) {
					const [x1, y1] = p[i];
					const [x2, y2] = p[(i + 1) % p.length];
					const l = Math.hypot(x2 - x1, y2 - y1) || 1;
					const n = [(y2 - y1) / l, (x1 - x2) / l];
					const s = (q) => q.map((v) => v[0] * n[0] + v[1] * n[1]);
					const [A, B] = [s(a), s(b)];
					best = Math.min(best, Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)));
				}
			return Math.max(0, best);
		};
		window.hkBox = () => {
			const it = [];
			const add = (group, els, flat) => els.filter(vis).forEach((e) => it.push({ group, own: e.closest('[data-seat]')?.dataset.seat || e.closest('[data-won]')?.dataset.won, p: poly(e, flat) }));
			add('slot', q('.hk-slot:not(.is-air)'));
			add('held', q('.hk-held:not(.hk-held--top):not(.is-air)'));
			add('rival', q('.hk-held--top:not(.is-air)'));
			add('pile', q('.hk-pile:not(.is-empty)'), 1);
			add('burnt', q('.hk-burnt').filter((e) => !e.getAnimations().length), 1); // it leaves the table after the drawing
			add('ask', q('.hk-ask button, .hk-ask p'), 1);
			add('fan', q('.hk-fan .hk-bk:not(.is-air)'));
			add('face', q('.hk-seat__av, .hk-seat__n, .hk-seat__s'), 1);
			add('won', q('.hk-won .hk-bk:not(.is-air)'));
			add('hand', q('.hk-hand .hk-card:not(.is-air)'));
			add('line', q('.hk-line'), 1);
			add('keep', q('.hk-keep.is-on'), 1);
			const no = { slot: 'fan face won hand line', held: 'fan face won hand line pile burnt rival ask', rival: 'fan face hand line pile burnt ask', pile: 'fan face won hand line burnt ask', burnt: 'fan face won hand line ask', ask: 'fan face won hand', won: 'fan face hand line', fan: 'face', keep: 'fan face won hand line slot' };
			const out = {};
			const note = (k, d) => (out[k] = Math.max(out[k] || 0, Math.round(d * 10) / 10));
			for (const a of it) for (const b of it) {
				if (a === b || !(no[a.group] || '').split(' ').includes(b.group)) continue;
				const d = deep(a.p, b.p);
				if (d > 1) note(`${a.group}${a.own || ''}×${b.group}${b.own || ''}`, d);
			}
			const won = it.filter((x) => x.group === 'won');
			for (const a of won) for (const b of won) if (a.own < b.own && deep(a.p, b.p) > 1) note(`won${a.own}×won${b.own}`, deep(a.p, b.p));
			const t = document.querySelector('.hk-table').getBoundingClientRect();
			for (const a of it) if (!['hand', 'line'].includes(a.group)) for (const [x, y] of a.p) {
				const d = Math.max(t.left - x, x - t.right, t.top - y, y - t.bottom);
				if (d > 0.5) note(`${a.group}${a.own || ''} outside the table`, d);
			}
			const odd = /undefined|NaN|null/.exec(document.querySelector('.hk').innerText);
			if (odd) note(`«${odd[0]}» on the screen`, 1);
			return Object.entries(out).map(([k, v]) => `${k} ${v}px`);
		};
		/** One click for me: the first sensible thing. */
		window.hkAuto = () => {
			const on = (s) => q(s).find((e) => e.getClientRects().length && !e.disabled);
			if (!document.querySelector('[data-layer]')?.hidden) return;
			const d = on('[data-next]') || on('[data-trump]') || on('[data-burn]') || on('[data-draw]');
			if (d) return d.click();
			if (on('.hk-ask--burn')) return on('.hk-hand .is-ok:not(.is-pick)')?.click();
			on('.hk-hand .is-ok')?.click();
		};
	});
