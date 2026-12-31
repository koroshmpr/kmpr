/**
 * «فایروال»: every frame of many robot games is really drawn, in plain node, on canvases that only listen. It finds what a browser test meets by luck only:
 * a pose without a drawing (somebody who cannot be seen), a picture that is not there, a ring with a negative size, an error in the middle of a frame.
 *   node firewall.draw.mjs [--seeds=20]
 */
import { register } from 'module';
import { robot } from './firewall.sim.mjs';
const SEEDS = +((process.argv.find((a) => a.startsWith('--seeds=')) || '').split('=')[1] || 20), HERE = new URL('../../../themes/kmpr/javascript/games/engines/firewall/', import.meta.url);
// the sources are written for esbuild (no endings such as .js needed there); the picture gets two small ears: its step, and a cry when a drawing is missing
const hook = `export async function load(u, c, next) { const r = await next(u, { ...c, format: 'module' }); if (!u.endsWith('/firewall/scene.js')) return r; const t = String(r.source).replace('loop: createLoop(step)', 'frame: step, loop: createLoop(step)').replace('const put = (n, x = g) => { const a = AT[n];', 'const put = (n, x = g) => { const a = AT[n]; if (!a) throw new Error("no drawing: " + n);').replace('const tint = (n, col) => {', 'const tint = (n, col) => { if (!AT[n]) throw new Error("no drawing: " + n);'); if (!t.includes('no drawing') || !t.includes('frame: step')) throw new Error('scene.js has changed: mend this hook'); return { ...r, source: t }; }`;
register('data:text/javascript,' + encodeURIComponent(hook));

const context = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { if ((k === 'arc' && a[2] < 0) || (k === 'ellipse' && (a[2] < 0 || a[3] < 0))) throw new Error(`${k} with a negative size`); if (k === 'drawImage' && !(a[0] && a[0].width > 0)) throw new Error('drawImage without a picture'); }), set: (t, k, v) => ((t[k] = v), true) });
const node = (kids = []) => { const c = context(), e = { children: kids, firstChild: kids[0], firstElementChild: kids[0], style: { setProperty() {} }, dataset: {}, width: 300, height: 150, clientWidth: 0, clientHeight: 0, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, appendChild() {}, remove() {}, addEventListener() {} }; e.getContext = () => c; return e; };
Object.assign(globalThis, { window: globalThis, devicePixelRatio: 2, localStorage: { getItem: () => null, setItem() {} }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, ResizeObserver: class { observe() {} disconnect() {} }, Image: class { set src(v) { this.width = 10; queueMicrotask(() => this.onload()); } } });
globalThis.document = { createElement: (n) => { if (n === 'canvas') return node(); const root = node([node([node(), node()])]), t = node([root]); t.content = t; return t; }, documentElement: node() };

const { createScene } = await import(new URL('scene.js', HERE)), { STAGES, createSim, wave } = await import(new URL('rules.js', HERE)), bad = {}; let games = 0, frames = 0;
for (const [w, h, touch] of [[390, 755, 1], [790, 361, 1], [1280, 714, 0]]) for (const calm of [false, true]) {
	let go; const stage = Object.assign(node(), { clientWidth: w, clientHeight: h }), scene = createScene(stage, { touch, reducedMotion: calm }, { colour: 0, size: 1, shape: 0, wear: 'coat' }, { step: (dt) => go(dt) });
	for (let k = 0; k < SEEDS; k++) for (let n = 0; n <= STAGES.length; n++) {
		const free = n === STAGES.length, S = free ? wave(0) : STAGES[n]; games++;
		for (const p of ['street', 'roofs', 'metro', 'harbour', 'tower']) await scene.prepare(p, true);
		const on = {
			fire: ({ f, b }) => { const p = sim.foeAt(f), [x, y] = scene.muzzle(p, f); b.from = { x, y }; scene.flash(x, y, p.s); }, down: ({ f, p }) => scene.drop(f, p), case: ({ f, p }) => scene.drop(f, p), heart: ({ f, p }) => p && scene.drop(f, p), bossdown: ({ f, p, rest }) => { scene.drop(f, p, true); rest.forEach((x) => scene.drop(x.f, x.p)); },
			bosshit: ({ p }) => scene.code(p.x, p.y, 40, 90, 5, 0.8), bombshot: (p) => scene.flash(p.x, p.y, 2.4), boom: ({ x }) => scene.flash(x, 900, 3), move: ({ S, cut }) => cut && scene.setPlace(S.place),
		};
		const sim = createSim(free ? { free: true, wave: k % 12 } : S, scene.v, k * 31 + n, (e, d) => on[e] && on[e](d), { n, free, wave: k % 12 }), bot = robot(k % 3 ? 'plain' : 'weak', k + n);
		scene.clear(); scene.sim = sim; scene.setPlace(sim.g.S.place); go = (dt) => { bot(sim, dt); sim.step(dt); };
		try { for (let t = 0, end = 0; t < 150 && end < 60; t += 1 / 30) { scene.frame(1 / 30, 0); frames++; if (sim.g.phase === 'lost' || sim.g.phase === 'won') end++; } } catch (e) { const m = `${free ? 'endless' : `stage ${n + 1}`}: ${e.message}`; bad[m] = (bad[m] || 0) + 1; }
	}
}
const l = Object.entries(bad); console.log(`${l.length ? 'FAIL' : 'PASS'} every frame can be drawn — ${games} games, ${frames} frames${l.map(([m, c]) => `\n     ${c} × ${m}`).join('')}`); process.exitCode = l.length ? 1 : 0; process.exit();
