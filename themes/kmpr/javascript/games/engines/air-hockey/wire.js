/**
 * «ایرهاکی» online: carries the packets of relay.js between the browsers of a room, on two ways at once.
 * - The server: one POST (inc/games-air-hockey.php, /wire) brings my newest packet up and those of the others down. Every packet repeats
 *   the last 1.6 seconds, so a lost request does no harm. How often: gaps.js.
 * - A data channel of WebRTC to every other browser, where the two networks allow one: 20 packets a second. The offer goes through
 *   the same POST. While all channels stand, the server only hears every 2.5 seconds that I am here; when one breaks, it takes over at once.
 *   Which helpers (STUN) may be asked for my outer address is a setting of the site; without any, only people in the same network connect.
 *
 * net = (body) → answer of the server · others() → seats of the people who are here now · on.packet(seat, packet) · on.version(v) · on.error(answer)
 */
import { GAPS } from './gaps.js';

const GATHER = 1200, OPEN = 12000, TRIES = 3;

export function createWire({ seat, net, ice, others, pack, busy, on, now = () => performance.now() }) {
	const know = {}, sigs = {}, peers = new Map();
	let n = 0, fly = 0, last = -1e9, dead = false, timer = 0, ping = 0, signal = false, asked = 0, count = 0, fails = 0, lost = 0, took = 0;
	const at = now();
	const direct = () => { const l = others(); return l.length > 0 && l.every((s) => { const p = peers.get(s); return p && p.open; }); };
	// A busy server gets fewer questions: more of them would only wait in its queue.
	const gap = () => (direct() ? GAPS.calm : Math.max(took * GAPS.ease, (busy() ? GAPS.own : GAPS.watch) * (others().length > 1 ? GAPS.crowd : 1))) + Math.min(3000, fails * 400);

	/* ---------- the server ---------- */
	/** The first word: what does the server still have of me (a page that was opened again) and of the others? */
	async function hello() {
		const res = await net({ own: 1, k: {} }).catch(() => null);
		if (!res || !res.ok) return res;
		const mine = (res.r || []).find((x) => x[0] === seat);
		n = Math.max(Date.now(), mine ? mine[1] + 1 : 0);
		return { ok: true, own: mine && mine[2] ? JSON.parse(mine[2]) : null, take: () => hear(res.r) };
	}
	function hear(list) {
		for (const [s, num, text, gn, sig] of list || []) {
			if (s === seat) continue;
			const k = know[s] || [0, 0];
			if (text && num > k[0]) { k[0] = num; try { on.packet(s, JSON.parse(text)); } catch (e) { /* not a packet */ } }
			if (gn > k[1]) { k[1] = gn; if (sig) heard(s, sig); }
			know[s] = k;
		}
	}
	async function send() {
		if (dead) return;
		const t = now();
		if (fly >= 3) { clearTimeout(timer); timer = setTimeout(send, 60); return; } // a very slow line: wait for an answer
		last = t;
		plan();
		fly++;
		count++;
		n = Math.max(n + 1, Date.now());
		const body = { n, p: pack(GAPS.window), k: know };
		if (signal) { body.g = sigs; signal = false; }
		let res = null;
		try { res = await net(body); } catch (e) { /* the next one repeats it */ }
		fly--;
		took += (now() - t - took) * 0.25;
		if (dead) return;
		if (!res || !res.ok) {
			if (body.g) signal = true;
			if (!fails++) lost = now();
			if (res && res.code && res.code !== 'busy') on.error(res);
			return;
		}
		fails = 0;
		hear(res.r);
		on.version(res.v);
	}
	const plan = () => { clearTimeout(timer); if (!dead) timer = setTimeout(send, Math.max(0, last + gap() - now())); };
	/** News that cannot wait: at once, on both ways. */
	function kick() {
		if (dead) return;
		tell();
		if (direct() || (asked && asked > now())) return;
		const t = Math.max(now(), last + GAPS.kick);
		asked = t;
		clearTimeout(timer);
		timer = setTimeout(send, t - now());
	}

	/* ---------- from browser to browser ---------- */
	function tell() {
		let text = '';
		for (const p of peers.values()) if (p.open && p.ch.readyState === 'open' && p.ch.bufferedAmount < 20000) { text = text || JSON.stringify(pack(GAPS.directWindow)); try { p.ch.send(text); } catch (e) { drop(p); } }
	}
	function drop(p) {
		if (peers.get(p.seat) !== p) return;
		p.open = false;
		clearTimeout(p.t);
		try { p.pc.close(); } catch (e) { /* closed already */ }
		p.dead = true;
		p.again = now() + 4000;
		plan();
	}
	const gathered = (pc) => new Promise((ok) => {
		const done = () => { clearTimeout(t); ok(); }, t = setTimeout(done, GATHER);
		if (pc.iceGatheringState === 'complete') done();
		pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && done();
	});
	function make(s, id, tries) {
		const pc = new RTCPeerConnection({ iceServers: ice.stun && ice.stun.length ? [{ urls: ice.stun }] : [] }), p = { seat: s, id, pc, ch: null, open: false, dead: false, tries, again: 0 };
		const old = peers.get(s);
		if (old && !old.dead) { old.dead = true; clearTimeout(old.t); try { old.pc.close(); } catch (e) { /* closed already */ } }
		peers.set(s, p);
		p.t = setTimeout(() => !p.open && drop(p), OPEN + GATHER);
		pc.onconnectionstatechange = () => ['failed', 'closed', 'disconnected'].includes(pc.connectionState) && drop(p);
		p.use = (ch) => {
			p.ch = ch;
			ch.onopen = () => { clearTimeout(p.t); p.open = true; p.tries = 0; tell(); };
			ch.onclose = () => drop(p);
			ch.onmessage = (e) => { if (typeof e.data === 'string' && e.data.length < 9000) try { on.packet(s, JSON.parse(e.data)); } catch (x) { /* not a packet */ } };
		};
		return p;
	}
	const post = (p, y) => { sigs[p.seat] = { i: p.id, y, d: p.pc.localDescription.sdp }; signal = true; kickSignal(); };
	const kickSignal = () => { clearTimeout(timer); timer = setTimeout(send, Math.max(0, last + GAPS.kick - now())); };
	/** The lower seat offers, so two people never call each other at once. */
	async function call(s, tries) {
		const p = make(s, Math.floor(Math.random() * 1e9) + 1, tries);
		p.use(p.pc.createDataChannel('ah', { ordered: false, maxRetransmits: 0 }));
		try {
			await p.pc.setLocalDescription(await p.pc.createOffer());
			await gathered(p.pc);
			if (!p.dead && !dead) post(p, 'o');
		} catch (e) { drop(p); }
	}
	async function heard(s, g) {
		if (!ice || dead || !window.RTCPeerConnection) return;
		const p = peers.get(s);
		try {
			if (g.y === 'a') { if (p && p.id === g.i && p.pc.signalingState === 'have-local-offer') await p.pc.setRemoteDescription({ type: 'answer', sdp: g.d }); return; }
			if (s > seat || (p && p.id === g.i)) return;
			const q = make(s, g.i, 0);
			q.pc.ondatachannel = (e) => q.use(e.channel);
			await q.pc.setRemoteDescription({ type: 'offer', sdp: g.d });
			await q.pc.setLocalDescription(await q.pc.createAnswer());
			await gathered(q.pc);
			if (!q.dead && !dead) post(q, 'a');
		} catch (e) { const q = peers.get(s); if (q) drop(q); }
	}
	function look() {
		if (!ice || !window.RTCPeerConnection) return;
		const here = others();
		for (const [s, p] of peers) if (!here.includes(s) && !p.dead) drop(p);
		for (const s of here) {
			if (s < seat || !know[s]) continue; // they have not spoken yet
			const p = peers.get(s);
			if (!p) call(s, 1);
			else if (p.dead && p.tries < TRIES && now() > p.again) call(s, p.tries + 1);
		}
	}
	let looking = 0;
	return {
		hello,
		start() { send(); ping = setInterval(tell, GAPS.direct); looking = setInterval(look, 1000); },
		kick,
		stop() {
			dead = true;
			clearTimeout(timer);
			clearInterval(ping);
			clearInterval(looking);
			for (const p of peers.values()) { clearTimeout(p.t); p.dead = true; try { p.pc.close(); } catch (e) { /* closed already */ } }
			peers.clear();
		},
		get direct() { return direct(); },
		/** Seconds since the server answered last (0 = all is well). */
		get lost() { return fails > 1 && !direct() ? (now() - lost) / 1000 : 0; },
		/** For the tests: the channels break and stay broken. */
		cut() { for (const p of [...peers.values()]) { p.tries = TRIES; drop(p); } },
		/** For the tests: requests a minute, open channels. */
		get stats() { return { requests: count, minute: Math.round((count * 60000) / Math.max(1, now() - at)), channels: [...peers.values()].filter((p) => p.open).length }; },
	};
}
