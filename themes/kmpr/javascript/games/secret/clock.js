/**
 * The one clock of a musical secret game (so far the dance): notes, picture and waits all hang on it, so nothing drifts apart, and it
 * stands still while the tab is hidden. Jobs planned with cue() are forgotten as soon as the game goes on to something else (flow()).
 */
import { createLoop } from '../lib/canvas.js';

export function clock() {
	let T = 0, rate = 1, stamp = performance.now(), jobs = [], run = 0;
	const loop = createLoop((dt) => {
		T += dt * rate; // rate: only tests are in a hurry
		stamp = performance.now();
		const due = jobs.filter((j) => j.t <= T);
		if (!due.length) return;
		jobs = jobs.filter((j) => j.t > T);
		due.sort((a, b) => a.t - b.t).forEach((j) => j.fn());
	});
	const now = () => T + (loop.running ? Math.min(0.05, (performance.now() - stamp) / 1000) * rate : 0);
	const at = (t, fn) => { jobs.push({ t, fn }); };
	return {
		now, at,
		start: () => loop.start(),
		stop: () => loop.stop(),
		after: (ms, fn) => at(now() + ms / 1000, fn),
		/** Like at(), but only while the same thing is going on. */
		cue: (t, fn) => { const my = run; at(t, () => my === run && fn()); },
		/** Something else begins; returns its number. */
		flow: () => ++run,
		clear() { jobs = []; },
		get run() { return run; },
		get T() { return T; },
		get jobs() { return jobs.length; },
		get rate() { return rate; }, set rate(v) { rate = v; },
	};
}
