/**
 * «بدلکار» — players for the famous sequences (engines/badal/acts/), run INSIDE the page or in node: BOTS[name](act, n) gives a function
 * that is called before every step with the number of the step and presses act.down(side) / act.up() when it is time.
 * All films are «تماشاچی نباید بفهمد» (acts/swap.js), so one player serves them: the double when the storyboard wants him, let go for the
 * star, tap what waits backstage (a.ripe(e): a tap would count now), and the finger that a film with a temper of its own (a.F) asks for.
 */
module.exports = `(() => { const play = (a) => {
	const F = a.F || {}; let work = 0;
	return (i) => {
		const s = a.s;
		if (s.part !== 'film') return;
		if (work) { if (s.t >= work) { a.up(); work = 0; } return; }
		const q = a.shots[s.i], nx = a.shots[s.i + 1], early = F.lag || 0.05, want = a.wish(nx && !q.cue && (nx.at - s.ft) / q.rate < early ? nx : q);
		if (!want && !s.g && (!s.f || F.lag)) {
			const j = a.live().findIndex((e) => !e.no && a.ripe(e) && (e.pump || s.ft > e.t0 + 0.3) && (!(e.taps || e.hops || e.pump) || i % 16 === 0));
			if (j >= 0) { const e = a.live()[j]; a.down(2 + j); if (e.hold) work = s.t + e.hold; else a.up(); return; }
		}
		if (F.pedal) { if (want && s.t - s.push > 0.25) { a.down(1); a.up(); } return; }
		if (F.toggle) { if (+!!s.f !== want) { a.down(1); a.up(); } return; }
		const now = F.lag ? s.g || 0 : s.f;
		if (now === want) return;
		if (now) a.up();
		if (want) a.down(want === 2 ? -1 : 1);
	};
}; return new Proxy({}, { get: () => play }); })()`;
