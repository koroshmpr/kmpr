/**
 * «حکم»: somebody reaches for a rival's won tricks and the rival's hand is there at once. Only decoration: nothing waits for it, it
 * takes no taps, and the pile is afterwards exactly where it was. The arm comes from the edge its owner sits at.
 */
const line = (d, w) => `<path d="${d}" stroke-width="${w}"/>`;
/** Fingers up, seen from above: [path, width] of each finger; the thumb is on the left. */
const POSE = {
	flat: { tip: [60, 88], fingers: [['M43 92L33 32', 17], ['M57 88L54 18', 18], ['M71 90L75 27', 17], ['M84 98L95 48', 15], ['M40 126Q26 112 13 88', 17]], nails: [[33, 28, -9], [54, 14, -2], [75, 23, 4], [96, 44, 12]] },
	point: { tip: [47, 14], fingers: [['M46 96L47 20', 18], ['M62 96L63 74', 18], ['M75 98L77 79', 17], ['M87 104L90 90', 15], ['M38 126Q36 110 55 104', 16]], nails: [[47, 16, 0]] },
};
const drawing = (pose, len) => {
	const p = POSE[pose];
	const parts = p.fingers.map(([d, w]) => [d, w]);
	const palm = 'M34 92Q60 78 92 96Q95 122 88 144Q83 158 80 182L42 182Q41 160 35 142Q30 118 34 92Z';
	return `<svg viewBox="0 0 120 ${len}" style="overflow:visible">
		<g class="hk-guard__edge">${parts.map(([d, w]) => line(d, w + 5)).join('')}<path d="${palm}" stroke-width="5"/></g>
		<g class="hk-guard__skin">${parts.slice(0, 4).map(([d, w]) => line(d, w)).join('')}<path d="${palm}" stroke="none"/></g>
		<g class="hk-guard__edge">${line(parts[4][0], parts[4][1] + 5)}</g><g class="hk-guard__skin">${line(parts[4][0], parts[4][1])}</g>
		<path class="hk-guard__mark" d="M50 100L51 112M63 98L64 110M76 101L76 112"/>
		${p.nails.map(([x, y, r]) => `<rect class="hk-guard__nail" x="${x - 4.5}" y="${y - 6}" width="9" height="10" rx="4" transform="rotate(${r} ${x} ${y})"/>`).join('')}
		<path class="hk-guard__sleeve" d="M30 196L92 196L106 ${len}L14 ${len}Z"/><path class="hk-guard__fold" d="M42 214Q50 232 46 262M80 222Q72 244 77 276M58 246Q62 268 58 292"/>
		<rect class="hk-guard__cuff" x="29" y="174" width="64" height="26" rx="5"/><circle class="hk-guard__stud" cx="82" cy="187" r="3.5"/>
	</svg>`;
};
const VARIANTS = ['cover', 'pull', 'tap', 'wag'];

export function createGuard(table, { calm, speed, sfx }) {
	let now = null; // { box, arm, anims, out }
	let last = '';
	let free = 0; // no new reaction before this moment
	let taps = [];
	const end = (g) => {
		g.box.remove();
		if (now === g) now = null;
		free = performance.now() + 420;
	};
	/** The hand goes home from wherever it is; the pile is back in its place at once. `cut` = away without a picture (the table is cleared). */
	const release = (cut = false) => {
		const g = now;
		if (!g) return;
		g.pile.forEach((a) => a.cancel());
		clearTimeout(g.id);
		if (cut) return end(g);
		if (g.leaving) return;
		g.leaving = true;
		const at = getComputedStyle(g.arm).transform;
		g.arm.getAnimations().forEach((a) => a.cancel());
		g.arm.animate({ transform: [at, `translateY(${g.far}px)`] }, { duration: 300, easing: 'cubic-bezier(.5,0,.8,.5)', fill: 'forwards' });
		g.id = setTimeout(() => end(g), 310);
	};
	/**
	 * pile = the element of the tricks · side = me | right | top | left · color = of the player's sleeve · bot = a robot's hand ·
	 * face = where a word may appear. false = not now.
	 */
	const play = (pile, side, { color, bot, face }) => {
		const t = performance.now();
		taps = [...taps.filter((x) => t - x < 5000), t];
		if (now || t < free) return false;
		if (calm || !pile.animate) {
			free = t + 700;
			pile.animate && pile.animate({ translate: ['0 0', '4px 0', '0 0'] }, { duration: 180 });
			sfx('card_turn');
			return true;
		}
		const root = table.getBoundingClientRect();
		const cards = [...pile.children].map((k) => k.getBoundingClientRect());
		const [x1, y1, x2, y2] = [Math.min(...cards.map((r) => r.left)), Math.min(...cards.map((r) => r.top)), Math.max(...cards.map((r) => r.right)), Math.max(...cards.map((r) => r.bottom))];
		const x = (x1 + x2) / 2 - root.left;
		const y = (y1 + y2) / 2 - root.top;
		const sulk = taps.length >= 3;
		const kind = sulk ? 'sulk' : VARIANTS.filter((v) => v !== last)[Math.floor(Math.random() * (last && last !== 'sulk' ? 3 : 4))];
		last = kind;
		if (sulk) taps = [];
		const open = kind === 'cover' || kind === 'pull' || sulk;
		const pose = open ? 'flat' : 'point';
		const s = Math.min(1.05, Math.max(0.52, root.width / 900)); // the size of a hand beside these cards
		// the arm points to the edge of its owner; from the far side it leans to the middle, clear of the face
		const deg = side === 'right' ? -90 : side === 'left' ? 90 : 180 + (x > root.width / 2 ? -24 : 24);
		const a = ((deg + 90) * Math.PI) / 180;
		const [ux, uy] = [Math.cos(a), Math.sin(a)];
		const edge = Math.min(ux > 0.01 ? (root.width - x) / ux : ux < -0.01 ? -x / ux : 1e9, uy > 0.01 ? (root.height - y) / uy : uy < -0.01 ? -y / uy : 1e9);
		const far = edge + 125 * s;
		const len = Math.ceil(260 + edge / s);
		const [tx, ty] = POSE[pose].tip;
		const box = document.createElement('div');
		box.className = `hk-guard${bot ? ' is-bot' : ''}`;
		box.dataset.kind = kind;
		box.setAttribute('aria-hidden', 'true');
		box.style.cssText = `left:${x}px;top:${y}px;rotate:${deg}deg;--c:${color}`;
		box.innerHTML = `<div class="hk-guard__arm" style="width:${120 * s}px;height:${len * s}px;left:${-tx * s}px;top:${-ty * s}px;transform-origin:${60 * s}px ${190 * s}px">${drawing(pose, len)}</div>`;
		table.appendChild(box);
		const arm = box.firstChild;
		const g = (now = { box, arm, far, pile: [], id: 0, leaving: false });
		const k = speed();
		const px = 11 * s + 5; // how far he pulls them to himself
		// [ms, distance from the pile (0 = on it), degrees]
		const way = {
			cover: [[190, -9, 0], [110, 0, 0], [720, 0, 0]],
			pull: [[190, -7, 0], [100, 0, 0], [170, px, 0], [420, px, 0], [230, 0, 0], [140, 0, 0]],
			tap: [[210, -4, 0], [80, 15, 0], [80, -4, 0], [90, 15, 0], [80, -4, 0], [220, 4, 0]],
			wag: [[230, 6, 0], [120, 12, 13], [150, 12, -13], [150, 12, 13], [150, 12, -13], [130, 12, 0]],
			sulk: [[170, -11, 0], [100, 0, 0], [420, 0, 0], [70, 0, 2.5], [90, 0, -2.5], [70, 0, 0], [1150, 0, 0]],
		}[kind];
		const out = 400;
		const total = way.reduce((n, w) => n + w[0], 0) + out;
		let at = 0;
		const f = (d, r) => `translateY(${d}px) rotate(${r}deg)`;
		const frames = [{ offset: 0, transform: f(far, 0), easing: 'cubic-bezier(.2,.7,.4,1)' }];
		way.forEach(([ms, d, r], i) => frames.push({ offset: (at += ms) / total, transform: f(d, r), easing: i === way.length - 1 ? 'cubic-bezier(.55,0,.85,.5)' : 'ease-in-out' }));
		frames.push({ offset: 1, transform: f(far, 0) });
		arm.animate(frames, { duration: total * k, fill: 'both' });
		const on = (ms, fn) => setTimeout(() => now === g && !g.leaving && fn(), ms * k);
		if (open) {
			on(170, () => {
				sfx('card_lay');
				g.pile.push(pile.animate({ scale: [1, 0.94, 1.015, 1] }, { duration: 260 * k, easing: 'ease-out' }));
			});
		}
		if (kind === 'pull') {
			const p = `${(ux * px).toFixed(1)}px ${(uy * px).toFixed(1)}px`;
			on(300, () => {
				sfx('card_turn');
				g.pile.push(pile.animate([{ offset: 0, translate: '0 0', easing: 'ease-in-out' }, { offset: 0.21, translate: p, easing: 'ease-in-out' }, { offset: 0.72, translate: p, easing: 'ease-in-out' }, { offset: 1, translate: '0 0' }], { duration: 820 * k }));
			});
		}
		if (kind === 'tap') for (const ms of [205, 365, 540]) on(ms, () => {
			sfx('type');
			g.pile.push(pile.animate({ scale: [1, 0.975, 1] }, { duration: 110 }));
		});
		if (sulk && face) {
			const tag = document.createElement('b');
			tag.className = 'hk-cutter';
			tag.textContent = 'دست نزن!';
			face.appendChild(tag);
			tag.animate({ opacity: [0, 1, 1, 0] }, { duration: total * k, fill: 'both' }).onfinish = () => tag.remove();
		}
		g.id = setTimeout(() => end(g), total * k + 20);
		return true;
	};
	return {
		play,
		release,
		get busy() {
			return !!now;
		},
	};
}
