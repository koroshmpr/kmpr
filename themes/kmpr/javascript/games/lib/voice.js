/** The voice of «بیبو» and the little sounds around him: one AudioContext for him, wherever he is. Small, so that the guide of a game can use it without the rest of him (gapo.js). */
import { foley } from './foley.js';
import { store } from './store.js';

export let ac = null;
let fol = null;
/** Runs fn with the instruments, if the site's sound is on. */
export const voice = (fn, force = false) => { // force: the visitor asked to hear him
	if (!force && !store.player.sound) return null;
	try {
		if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); fol = foley(ac, ac.destination); }
		if (ac.state !== 'running') ac.resume();
		return fn(fol);
	} catch (e) { return null; }
};
