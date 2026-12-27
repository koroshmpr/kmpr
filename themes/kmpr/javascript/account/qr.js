/**
 * Small QR code writer: text → SVG. Bytes, error correction M, versions 1–6 (up to 106 bytes: enough for our links).
 * Checked against a real reader: tools/accounts-qc/qr.test.cjs.
 */
const EC = [0, 10, 16, 26, 18, 24, 16]; // error correction words per block
const DATA = [[], [16], [28], [44], [32, 32], [43, 43], [27, 27, 27, 27]]; // data words of each block

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
	EXP[i] = EXP[i + 255] = x;
	LOG[x] = i;
	x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function correction(words, n) {
	let gen = [1];
	for (let i = 0; i < n; i++) {
		const next = new Array(gen.length + 1).fill(0);
		gen.forEach((g, k) => {
			next[k] ^= g;
			next[k + 1] ^= mul(g, EXP[i]);
		});
		gen = next;
	}
	const rest = [...words, ...new Array(n).fill(0)];
	for (let i = 0; i < words.length; i++) {
		const f = rest[i];
		if (f) gen.forEach((g, k) => (rest[i + k] ^= mul(g, f)));
	}
	return rest.slice(words.length);
}

function words(text) {
	const bytes = [...new TextEncoder().encode(text)];
	const v = DATA.findIndex((b, i) => i && b.reduce((a, c) => a + c, 0) - 2 >= bytes.length);
	if (v < 1) throw new Error('too long for a QR code');
	const size = DATA[v].reduce((a, c) => a + c, 0);
	const bits = [0, 1, 0, 0];
	const add = (x, n) => {
		for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1);
	};
	add(bytes.length, 8);
	bytes.forEach((b) => add(b, 8));
	add(0, 4);
	const all = [];
	for (let i = 0; i < bits.length; i += 8) all.push(parseInt(bits.slice(i, i + 8).join('').padEnd(8, '0'), 2));
	all.length = Math.min(all.length, size);
	for (let i = 0; all.length < size; i++) all.push(i % 2 ? 0x11 : 0xec);
	let at = 0;
	const blocks = DATA[v].map((n) => all.slice(at, (at += n))), fix = blocks.map((b) => correction(b, EC[v]));
	const out = [];
	for (let i = 0; i < DATA[v][0]; i++) blocks.forEach((b) => out.push(b[i]));
	for (let i = 0; i < EC[v]; i++) fix.forEach((b) => out.push(b[i]));
	return { v, out };
}

const MASKS = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + ((c / 3) | 0)) % 2, (r, c) => ((r * c) % 2) + ((r * c) % 3), (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2];

/** How hard a pattern is to read: the four rules of the standard. */
function penalty(m) {
	const n = m.length, col = m.map((_, c) => m.map((r) => r[c]));
	let p = 0, dark = 0;
	[...m, ...col].forEach((line) => {
		const s = line.join('');
		(s.match(/0{5,}|1{5,}/g) || []).forEach((x) => (p += x.length - 2));
		for (let i = 0; i + 11 <= n; i++) if (/^(10111010000|00001011101)$/.test(s.slice(i, i + 11))) p += 40;
	});
	for (let r = 0; r < n; r++)
		for (let c = 0; c < n; c++) {
			dark += m[r][c];
			if (r && c && m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) p += 3;
		}
	return p + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10;
}

export function qrMatrix(text) {
	const { v, out } = words(text), n = 17 + 4 * v;
	const base = Array.from({ length: n }, () => new Array(n).fill(null));
	const set = (r, c, x) => r >= 0 && c >= 0 && r < n && c < n && (base[r][c] = x);
	[[0, 0], [0, n - 7], [n - 7, 0]].forEach(([y, x]) => {
		for (let r = -1; r < 8; r++) for (let c = -1; c < 8; c++) {
			const d = Math.max(Math.abs(r - 3), Math.abs(c - 3));
			set(y + r, x + c, d === 2 || d > 3 ? 0 : 1);
		}
	});
	if (v > 1) for (let r = -2; r < 3; r++) for (let c = -2; c < 3; c++) set(n - 7 + r, n - 7 + c, Math.max(Math.abs(r), Math.abs(c)) === 1 ? 0 : 1);
	for (let i = 8; i < n - 8; i++) base[6][i] = base[i][6] = i % 2 ? 0 : 1;
	const format = (m, mask) => {
		let x = mask << 10;
		for (let i = 4; i >= 0; i--) if ((x >> (i + 10)) & 1) x ^= 0x537 << i;
		const f = ((mask << 10) | x) ^ 0x5412, bit = (i) => (f >> i) & 1;
		for (let i = 0; i < 15; i++) {
			m[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = bit(i);
			m[8][i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i] = bit(i);
		}
		m[n - 8][8] = 1;
	};
	format(base, 0); // keeps the places free
	const bits = out.flatMap((w) => [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (w >> i) & 1));
	let best = null;
	for (let k = 0; k < 8; k++) {
		const m = base.map((r) => [...r]);
		let i = 0;
		for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) {
			if (right === 6) right--;
			for (let y = 0; y < n; y++) {
				const r = up ? n - 1 - y : y;
				[right, right - 1].forEach((c) => {
					if (base[r][c] === null) m[r][c] = (bits[i++] || 0) ^ (MASKS[k](r, c) ? 0 : 1);
				});
			}
		}
		format(m, k);
		const p = penalty(m);
		if (!best || p < best.p) best = { p, m };
	}
	return best.m;
}

export function qrSvg(text, label = '') {
	const m = qrMatrix(text), n = m.length + 8;
	let d = '';
	m.forEach((row, r) => row.join('').replace(/1+/g, (s, c) => (d += `M${c + 4} ${r + 4}h${s.length}v1h-${s.length}z`)));
	return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><path fill="#0b1220" d="${d}"/></svg>`;
}
