/**
 * Sound that comes back after the phone was locked or another app was in front. iOS leaves an AudioContext «interrupted»
 * (not «suspended»), or says «running» while its clock stands still, and lets it go on only after a touch. Every context of
 * the games is watched here, whoever made it: on return it is resumed, and when that did not help, again inside the next tap.
 * A context the game itself suspended (music off, pause) stays silent; so does one that has never sounded.
 * Import this before anything that makes an AudioContext.
 */
const KEY = window.AudioContext ? 'AudioContext' : 'webkitAudioContext';
const Native = window[KEY];
/** { ref, want: the game wants it on, ran: has sounded, frozen: «running» with a clock that stands still } */
const list = new Set();
let away = false, timer = 0;

const live = () => {
	const out = [];
	for (const e of list) {
		const ac = e.ref.deref();
		if (!ac || ac.state === 'closed') list.delete(e);
		else if (e.want && e.ran) out.push([ac, e]);
	}
	return out;
};
const quiet = (p) => p && p.catch && p.catch(() => {});
const resume = (ac) => quiet(Native.prototype.resume.call(ac));
const restart = (ac) => { quiet(Native.prototype.suspend.call(ac)); resume(ac); };

function wake(tapped = false) {
	if (document.hidden) return;
	for (const [ac, e] of live()) {
		if (ac.state !== 'running') resume(ac);
		else if (e.frozen && tapped) { e.frozen = false; restart(ac); }
	}
	clearTimeout(timer);
	// does its clock really move?
	timer = setTimeout(() => {
		const was = live().map(([ac, e]) => [ac, e, ac.currentTime]);
		timer = setTimeout(() => {
			let bad = false;
			for (const [ac, e, t] of was) {
				if (!e.want || ac.state === 'closed') continue;
				if (ac.state !== 'running') bad = true;
				else if (ac.currentTime === t) { bad = true; if (!e.frozen) restart(ac); e.frozen = true; } else e.frozen = false;
			}
			away = bad;
		}, 300);
	}, 250);
}

if (Native && window.WeakRef && !Native.kmprWake) {
	try {
		window[KEY] = class extends Native {
			static kmprWake = true;
			#e;
			constructor(...a) {
				super(...a);
				const e = (this.#e = { ref: new WeakRef(this), want: true, ran: this.state === 'running', frozen: false });
				list.add(e);
				this.addEventListener('statechange', () => {
					if (this.state === 'running') e.ran = true;
					else if (e.want && e.ran) away = true; // a phone call, Siri, the lock screen
				});
			}
			resume() { this.#e.want = true; return super.resume(); }
			suspend() { this.#e.want = false; return super.suspend(); }
		};
		const back = () => { if (!document.hidden && away) wake(); };
		document.addEventListener('visibilitychange', () => { if (document.hidden) away = true; else back(); });
		addEventListener('pageshow', (e) => { if (e.persisted) { away = true; back(); } });
		addEventListener('focus', back);
		['touchend', 'pointerup', 'click', 'keydown'].forEach((t) => addEventListener(t, () => away && wake(true), { capture: true, passive: true }));
	} catch (e) { /* the browser's own class stays */ }
}
