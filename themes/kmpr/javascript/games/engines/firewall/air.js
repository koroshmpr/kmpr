/** «فایروال» — the air of a place, very quiet, made by the browser itself: rain on the street, the far hum of the city, the fans of the server room. */
const MIX = { street: [0.05, 0.05, 420], roofs: [0.042, 0.055, 520], metro: [0, 0.075, 260], harbour: [0.046, 0.06, 360], tower: [0.012, 0.07, 640] };
export function createAir() {
	let ac = null, rain = null, hum = null, tune = null, on = false, place = '';
	const make = () => {
		const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
		ac = new AC(); const n = ac.sampleRate * 4, noise = (f) => { const b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); f(d); const k = Math.floor(ac.sampleRate * 0.2); for (let i = 0; i < k; i++) d[i] = d[i] * (i / k) + d[n - k + i] * (1 - i / k); const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - k) / ac.sampleRate; return s; };
		const line = (src, type, hz, q) => { const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0; src.connect(f).connect(g).connect(ac.destination); src.start(); return [f, g.gain]; };
		// rain: soft noise with single drops in it
		[, rain] = line(noise((d) => { for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.55; for (let k = 0; k < 900; k++) { const a = Math.floor(Math.random() * (n - 400)), v = Math.random() ** 3 * 0.9; for (let i = 0; i < 260; i++) d[a + i] += Math.sin(i * (0.09 + (k % 7) * 0.012)) * Math.exp(-i / 60) * v; } }), 'lowpass', 2300, 0.2);
		let y = 0; [tune, hum] = line(noise((d) => { for (let i = 0; i < n; i++) { y = y * 0.995 + (Math.random() * 2 - 1) * 0.05; d[i] = y * 2.2; } }), 'lowpass', 400, 0.3);
		return true;
	};
	const set = () => { if (!ac) return; const [r, h, hz] = MIX[place] || [0, 0, 400], t = ac.currentTime, v = on ? 1 : 0; rain.setTargetAtTime(r * v, t, 0.5); hum.setTargetAtTime(h * v, t, 0.6); tune.frequency.setTargetAtTime(hz, t, 0.6); };
	return {
		play(p) { if (p) place = p; if (!on || !place) return; try { if (!ac && !make()) return; ac.resume && ac.resume(); set(); } catch (e) { /* sound is a gift, not a duty */ } },
		stop() { if (ac && ac.state === 'running') ac.suspend().catch(() => {}); },
		set enabled(v) { on = !!v; if (!on) this.stop(); }, get state() { return ac ? ac.state : 'none'; },
		destroy() { on = false; ac && ac.close && ac.close().catch(() => {}); ac = null; },
	};
}
