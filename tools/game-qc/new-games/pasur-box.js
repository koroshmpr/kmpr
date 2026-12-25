/**
 * «پاسور»: what may not touch what on the table, and a small autoplayer. Used by pasur-screen.js.
 * install(page) puts these into the page: psBox() = list of overlaps right now (ask only while nothing moves),
 * psAuto(wrongFirst) = one sensible tap for me (help on or off, count and sheet too), returns what it did.
 */
module.exports = (page) =>
	page.evaluate(() => {
		const root = () => document.querySelector('.ps');
		const q = (s) => [...root().querySelectorAll(s)];
		const vis = (e) => {
			if (!e || !e.getClientRects().length) return false;
			const c = getComputedStyle(e);
			return c.visibility !== 'hidden' && c.opacity > 0.05;
		};
		const S = () => document.querySelector('[data-stage]').kmprDebug;
		/** Corners: the own size round the centre, turned as on the screen. */
		const poly = (e, flat) => {
			const b = e.getBoundingClientRect();
			if (flat) return [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
			const m = new DOMMatrix(getComputedStyle(e).transform);
			const [cx, cy, w, h] = [(b.left + b.right) / 2, (b.top + b.bottom) / 2, e.offsetWidth / 2, e.offsetHeight / 2];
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
					const s = (k) => k.map((v) => v[0] * n[0] + v[1] * n[1]);
					const [A, B] = [s(a), s(b)];
					best = Math.min(best, Math.min(Math.max(...A), Math.max(...B)) - Math.max(Math.min(...A), Math.min(...B)));
				}
			return Math.max(0, best);
		};
		/** The letters of a line, not its whole box. */
		const ink = (e) => {
			const r = document.createRange();
			r.selectNodeContents(e);
			const b = r.getBoundingClientRect();
			return [[b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom]];
		};
		window.psBox = () => {
			const out = {};
			const note = (k, d) => (out[k] = Math.max(out[k] || 0, Math.round(d * 10) / 10));
			const odd = /undefined|NaN|null|\[object/.exec(root().innerText);
			if (odd) note(`«${odd[0]}» on the screen`, 1);
			const over = q('.ps-over')[0];
			if (vis(over)) {
				if (over.scrollHeight > over.clientHeight + 1) note('count or sheet must be scrolled', over.scrollHeight - over.clientHeight);
				const o = over.getBoundingClientRect();
				q('.ps-over button, .ps-over h3, .ps-over td, .ps-over th').filter(vis).forEach((e) => {
					const b = e.getBoundingClientRect();
					const d = Math.max(o.left - b.left, b.right - o.right, o.top - b.top, b.bottom - o.bottom);
					if (d > 0.5) note(`${e.className || e.tagName} outside the count`, d);
					if (e.scrollWidth > e.clientWidth + 1) note(`text cut in ${e.className || e.tagName}`, e.scrollWidth - e.clientWidth);
				});
				return Object.entries(out).map(([k, v]) => `${k} ${v}px`);
			}
			const it = [];
			const add = (group, els, how) => els.filter(vis).forEach((e, i) => it.push({ group, own: e.closest('[data-seat], [data-got]') ? i : '', seat: e.closest('.ps-seat'), p: how === 'ink' ? ink(e) : poly(e, how) }));
			add('table', q('.ps-card:not(.is-mine)'));
			add('hand', q('.ps-card.is-mine'));
			add('face', q('.ps-av'), 1);
			add('name', q('.ps-nm b, .ps-nm small').filter((e) => e.textContent), 'ink');
			add('backs', q('.ps-backs i'));
			add('pile', q('.ps-stack'), 1);
			add('note', q('.ps-got__t span'), 1);
			add('deck', q('.ps-deck:not([hidden])'), 1);
			add('tea', q('.ps-tea'), 1);
			add('line', q('.ps-msg').filter((e) => e.textContent && !e.hidden), 'ink');
			add('button', q('.ps-do:not([hidden]), .ps-self:not([hidden]), .rx-btn'), 1);
			add('tray', q('.ps-tray:not([hidden])'), 1);
			const free = { hand: 'hand tray', tray: 'hand line face name pile note button', backs: 'backs', note: 'note', name: 'name' };
			it.forEach((a, i) => it.slice(i + 1).forEach((b) => {
				if ((free[a.group] || '').split(' ').includes(b.group) || (free[b.group] || '').split(' ').includes(a.group)) return;
				const d = deep(a.p, b.p);
				if (d > 1.5) note(`${a.group}${a.own}×${b.group}${b.own}`, d);
			}));
			const w = root().getBoundingClientRect();
			const t = q('.ps-table')[0].getBoundingClientRect();
			it.forEach((a) => a.p.forEach(([x, y]) => {
				const k = a.group === 'table' ? t : w;
				const d = Math.max(k.left - x, x - k.right, k.top - y, y - k.bottom);
				if (d > 0.5) note(`${a.group}${a.own} outside`, d);
			}));
			return Object.entries(out).map(([k, v]) => `${k} ${v}px`);
		};
		const tap = (e) => {
			const b = e.getBoundingClientRect();
			const o = { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, button: 0, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2, detail: 1 };
			['pointerdown', 'pointerup'].forEach((k) => e.dispatchEvent(new PointerEvent(k, o)));
			e.dispatchEvent(new MouseEvent('click', o));
		};
		const val = (c) => (c % 13 === 12 ? 1 : c % 13 < 9 ? (c % 13) + 2 : 0);
		/** The sets of a card, written here again on purpose (not the ones of the game). */
		window.psSets = (c, table) => {
			const r = c % 13;
			if (r === 9) return [table.filter((x) => x % 13 !== 10 && x % 13 !== 11)].filter((x) => x.length);
			if (r > 9 && r < 12) return table.filter((x) => x % 13 === r).map((x) => [x]);
			const nums = table.filter(val);
			const all = [];
			for (let m = 1; m < 1 << nums.length; m++) {
				const s = nums.filter((_, i) => m & (1 << i));
				if (s.reduce((a, x) => a + val(x), 0) === 11 - val(c)) all.push(s);
			}
			return all;
		};
		window.psAuto = () => {
			const d = S();
			const s = d && d.qc();
			if (!s) return 'none';
			if (s.count) return tap(q('[data-fast]')[0]), 'count';
			if (s.sheet) return q('[data-next]')[0].click(), 'sheet';
			if (s.tray) return tap(q('[data-set]')[0]), 'tray';
			if (s.hunt) {
				const [c, ...have] = s.hunt;
				const set = psSets(c, s.table).sort((a, b) => b.length - a.length)[0] || [];
				const next = set.find((x) => !have.includes(x));
				if (next !== undefined) return tap(q(`.ps-card[data-c="${next}"]`)[0]), 'gather';
				return tap(q('[data-do]')[0]), 'do';
			}
			if (!s.can) return 'wait';
			const best = s.me.map((c) => [c, Math.max(0, ...psSets(c, s.table).map((x) => x.length))]).sort((a, b) => b[1] - a[1])[0][0];
			tap(q(`.ps-card.is-mine[data-c="${best}"]`)[0]);
			return 'play';
		};
	});
