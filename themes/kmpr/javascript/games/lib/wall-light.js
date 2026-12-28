/**
 * Wide screens: the line in the gutters of the poster wall. It grows down between the cards as the page scrolls. At its head runs «بیبو»,
 * the arcade's own 10×10 pixel character (a box with teeth and a joystick antenna), sized to the gutter so he never covers
 * a poster; he goes into the machine in the last cell. The
 * poster beside him gets a frame.
 *
 * Cheap on purpose: the line is a row of plain blocks, so a scroll frame only changes the transform of one block and of
 * «بیبو» (both own layers). No SVG dash, no filter, nothing that repaints the page. Still for reduced motion.
 */

// two pixel frames, symbols in template-parts/games/hub.php
const GAPO = '<svg class="is-a" viewBox="0 0 10 10"><use href="#kc-gapo-a"/></svg><svg class="is-b" viewBox="0 0 10 10"><use href="#kc-gapo-b"/></svg><svg class="is-f" viewBox="0 0 10 10"><use href="#kc-gapo-h"/><path d="M1 9h2v1H1z"/><path d="M6 9h2v1H6z"/></svg>';

/**
 * Phones: no line and no walk (the gutters are too narrow, and wide posters cut them). When the page comes to rest he looks
 * out from behind the top edge of a poster, looks about and ducks again; the first move of the page sends him down.
 */
function peek(wall, host, cards) {
	const li = host('', `<div class="kc-peek"><i class="kc-px"><svg viewBox="0 0 10 10"><use href="#kc-gapo-c"/></svg></i></div>`), him = li.firstChild, SIZE = 38;
	let timer = 0, last = null, turns = 0, seen = false;
	const down = () => { clearTimeout(timer); him.classList.remove('is-up'); };
	const up = () => {
		if (!seen || !phone.matches || document.hidden || turns >= 3) return;
		const y0 = wall.getBoundingClientRect().top;
		const near = cards().filter((q) => q.el !== last && y0 + q.y > innerHeight * 0.24 && y0 + q.y < innerHeight * 0.78);
		if (!near.length) return;
		const q = near[Math.floor(Math.random() * near.length)];
		last = q.el;
		turns++;
		li.hidden = false;
		him.style.left = `${q.x + 14 + Math.random() * Math.max(0, q.w - SIZE - 28)}px`;
		him.style.top = `${q.y}px`;
		void him.offsetWidth;
		him.classList.add('is-up');
		timer = setTimeout(() => { down(); timer = setTimeout(up, 1500); }, 2400);
	};
	const rest = () => { down(); turns = 0; timer = setTimeout(up, 650); };
	addEventListener('scroll', rest, { passive: true });
	new IntersectionObserver((e) => { seen = e[0].isIntersecting; seen ? rest() : down(); }).observe(wall);
	phone.addEventListener('change', down);
}

const phone = matchMedia('(max-width: 1023.98px)');
export function wallLight(wall) {
	if (!wall || wall.dataset.light) return;
	wall.dataset.light = '1';
	const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const host = (cls, html) => {
		const li = document.createElement('li');
		li.className = `kc-beam__host ${cls}`;
		li.setAttribute('role', 'presentation');
		li.setAttribute('aria-hidden', 'true');
		li.innerHTML = html;
		wall.appendChild(li);
		return li;
	};
	const under = host('', ''), over = host('is-top', `<div class="kc-gapo" style="opacity:0"><i class="kc-px">${GAPO}</i></div>`);
	const head = over.firstChild, face = head.firstChild;
	const end = wall.querySelector('.kc-wall__end');
	let segs = [], len = 0, tiles = [], at = 0, way = 1, raf = 0, near = null, seen = false, shape = '', wallTop = 0, look = '';

	/** A walk down the gutters: along a row, down one gutter, never through a double tile. */
	const build = () => {
		if (end) {
			const off = !!wall.closest('.is-filtered');
			end.style.gridColumn = 'auto';
			if (end.hidden !== off) end.hidden = off;
		}
		const W = wall.clientWidth;
		tiles = [...wall.querySelectorAll('.kc-wall__item')].filter((el) => !el.hidden).map((el) => ({ el, x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }));
		under.hidden = over.hidden = tiles.length < 4;
		if (tiles.length < 4) { len = 0; return; }
		const gap = parseFloat(getComputedStyle(wall).columnGap) || 10, small = tiles.reduce((a, b) => (b.w < a.w ? b : a));
		const cols = Math.round((W + gap) / (small.w + gap)), sx = small.w + gap, sy = small.h + gap;
		// the machine takes the cells that are left in the last row (or a row of its own)
		const last = tiles.reduce((a, b) => (b.y > a.y || (b.y === a.y && b.x < a.x) ? b : a)), left = Math.round(last.x / sx), machine = end && !end.hidden;
		if (machine) { end.style.gridColumn = `span ${left || cols}`; end.classList.toggle('is-row', !left); }
		wallTop = wall.getBoundingClientRect().top + scrollY;
		if (phone.matches) { // no walk on phones
			under.hidden = over.hidden = true;
			near && near.el.classList.remove('is-lit');
			near = null;
			len = 0;
			shape = '';
			return;
		}
		// he stops where the machine begins
		const H = machine ? end.offsetTop : wall.clientHeight, rows = Math.max(1, Math.round((H + (machine ? 0 : gap)) / sy));
		const key = [W, H, cols, tiles.length].join();
		if (key === shape) return;
		shape = key;
		const X = (c) => c * sx - gap / 2, Y = (r) => r * sy - gap / 2;
		const inside = (x, y) => tiles.some((t) => x > t.x + 1 && x < t.x + t.w - 1 && y > t.y + 1 && y < t.y + t.h - 1);
		const open = (c, r) => !inside(X(c), Y(r) + sy / 2);
		const flat = (a, b, r) => { for (let c = Math.min(a, b); c < Math.max(a, b); c++) if (inside(X(c) + sx / 2, Y(r))) return false; return true; };
		let c = Math.max(1, Math.floor(cols / 2)), turn = 1, cur = [X(c), 0];
		segs = [];
		const to = (x, y) => {
			const p = segs[segs.length - 1], v = x === cur[0];
			if (v && y === cur[1]) return;
			if (p && v && p.v) p.y2 = y;
			else segs.push({ v, x1: cur[0], y1: cur[1], x2: x, y2: y });
			cur = [x, y];
		};
		for (let r = 0; r < rows; r++) {
			// a different gutter for every row; the farthest reachable one in the direction of travel
			const options = [];
			for (let q = 1; q < cols; q++) if (q !== c && open(q, r) && (r === 0 || flat(c, q, r))) options.push(q);
			const go = options.filter((q) => (q - c) * turn > 0).sort((a, b) => Math.abs(a - c) - Math.abs(b - c));
			const pick = r && (go[Math.min(go.length - 1, r % 2)] ?? options[0]);
			if (pick) { to(X(c), Y(r)); to(X(pick), Y(r)); c = pick; if (c <= 1 || c >= cols - 1) turn = -turn; }
			to(X(c), r === rows - 1 ? H : Y(r + 1));
		}
		len = 0;
		let html = '';
		for (const s of segs) {
			s.dir = Math.sign(s.v ? s.y2 - s.y1 : s.x2 - s.x1);
			s.l = Math.abs(s.v ? s.y2 - s.y1 : s.x2 - s.x1);
			s.from = len;
			len += s.l;
			const x = Math.min(s.x1, s.x2), y = Math.min(s.y1, s.y2), box = `left:${x - 4}px;top:${y - 4}px;width:${s.v ? 8 : s.l + 8}px;height:${s.v ? s.l + 8 : 8}px`;
			html += `<i class="kc-rail${s.v ? ' is-v' : ''}" style="${box}"></i><i class="kc-seg" style="${box};transform-origin:${s.v ? '50% 0' : s.dir > 0 ? '0 50%' : '100% 50%'}"></i>`;
		}
		under.innerHTML = html;
		[...under.querySelectorAll('.kc-seg')].forEach((el, i) => { segs[i].el = el; segs[i].k = -1; });
		at = Math.min(at, len);
		show(true);
	};
	/** Under a poster that fills the row: he walks behind it. */
	const behind = ({ x, y }) => tiles.some((q) => x > q.x + 2 && x < q.x + q.w - 2 && y > q.y + 2 && y < q.y + q.h - 2);
	const point = (q) => {
		const s = segs.find((e) => q <= e.from + e.l) || segs[segs.length - 1], d = Math.min(s.l, Math.max(0, q - s.from)) * s.dir;
		return { s, x: s.v ? s.x1 : s.x1 + d, y: s.v ? s.y1 + d : s.y1 };
	};
	/** Where he should be: the point of the walk that stands a little under the middle of the screen. */
	const target = () => {
		const y = scrollY + innerHeight * 0.58 - wallTop;
		if (y <= 0) return 0;
		for (const s of segs) if (s.v && y <= s.y2) return s.from + Math.max(0, y - s.y1);
		return len;
	};
	const show = (force) => {
		if (!len) return;
		for (const s of segs) {
			const k = Math.max(0, Math.min(1, (at - s.from) / s.l));
			if (k !== s.k) { s.k = k; s.el.style.transform = `scale${s.v ? 'Y' : 'X'}(${k})`; }
		}
		const { s, x, y } = point(at);
		if (!calm) {
			head.style.opacity = at > 8 && at < len - 14 && !behind({ x, y }) ? 1 : 0;
			head.style.transform = `translate3d(${x}px,${y}px,0)`;
			// he looks where he goes: mirrored to the left, turned when he runs up or down
			const d = s.dir * way, l = s.v ? `rotate(${d * 90}deg)` : `scaleX(${d})`;
			if (l !== look) face.style.transform = look = l;
		}
		const t = at > 2 && tiles.find((q) => x > q.x - 16 && x < q.x + q.w + 16 && y > q.y - 16 && y < q.y + q.h + 16);
		if (t !== near || force) { near && near.el.classList.remove('is-lit'); near = t || null; near && near.el.classList.add('is-lit'); }
	};
	let prev = 0;
	const step = (now) => {
		raf = 0;
		const to = target(), d = to - at, dt = Math.min(50, now - prev || 16);
		prev = now;
		if (Math.abs(d) > 1) way = Math.sign(d);
		at = Math.abs(d) < 0.6 ? to : at + d * (1 - Math.exp(-dt / 170));
		show();
		const go = at !== to && seen;
		if (go !== head.go) head.classList.toggle('is-run', (head.go = go));
		if (go) raf = requestAnimationFrame(step);
	};
	const wake = () => { if (!raf && seen && len) { prev = performance.now(); raf = requestAnimationFrame(step); } };
	const fit = () => { build(); if (calm) { at = len; show(); } else wake(); };
	new ResizeObserver(fit).observe(wall);
	new MutationObserver((m) => { if (m.some((e) => e.target.classList.contains('kc-wall__item'))) { shape = ''; fit(); } }).observe(wall, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
	if (calm) return;
	peek(wall, host, () => tiles);
	new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (seen && len) wallTop = wall.getBoundingClientRect().top + scrollY; wake(); }, { rootMargin: '80px' }).observe(wall);
	addEventListener('scroll', wake, { passive: true });

	// cards below the fold rise in as they come
	const io = new IntersectionObserver((es) => {
		let n = 0;
		es.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.style.setProperty('--d', `${Math.min(n++, 6) * 45}ms`); e.target.classList.remove('is-low'); });
	}, { rootMargin: '0px 0px -6% 0px' });
	build();
	const low = tiles.filter((t) => t.y + wallTop - scrollY > innerHeight);
	low.forEach((t) => { t.el.classList.add('is-low'); io.observe(t.el); });
}
