/**
 * «بدلکار» — players for the famous sequences (engines/badal/acts/), run INSIDE the page or in node: BOTS[name](act, n) gives a function
 * that is called before every step with the number of the step and presses act.down(side) / act.up() when it is time.
 * All films are «تماشاچی نباید بفهمد» (acts/swap.js), so one player serves them: hold while the double is before the camera,
 * let go for the star, tap the first thing that waits backstage (a.ripe(e): a tap would count now).
 */
module.exports = `(() => { const BOTS = {
	boulder: (a) => (i) => { const s = a.s; if (s.part !== 'film') return; const e = a.evs.find((e) => e.off == null && !e.bad && s.ft > e.t0 + 0.3 && s.ft < e.t0 + e.dur); if (e && !s.on) { if (a.ripe(e) && (!e.taps || i % 14 === 0)) { a.down(2); a.up(); } return; } const nx = a.shots[s.i + 1], need = nx && nx.at - s.ft < 0.05 ? nx.who : a.shots[s.i].who; if (need && !s.on) a.down(1); if (!need && s.on) a.up(); },
}; for (const k of ['line', 'lift', 'dance', 'trench', 'lemon', 'sand', 'hallway']) BOTS[k] = BOTS.boulder; return BOTS; })()`;
