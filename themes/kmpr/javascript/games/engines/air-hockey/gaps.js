/** «ایرهاکی» online: how often, in milliseconds (wire.js and the simulation in tools/game-qc/new-games/air-hockey.sim.mjs). */
export const GAPS = {
	watch: 320, // over the server, while the puck is with somebody else: look often
	own: 420, // … while it is with me: I only tell where my mallet is
	kick: 110, // a hit goes out at once, but not closer to the last request than this
	crowd: 1.5, // three or four people: each a little less often
	ease: 0.6, // … and never more often than this part of the time an answer takes
	calm: 2500, // everybody is connected directly: the server only hears that I am still here
	window: 1600, // a request repeats this much of the past, so a lost one does not matter
	direct: 50, // packets of the data channel …
	directWindow: 320, // … and what each of them repeats
};
