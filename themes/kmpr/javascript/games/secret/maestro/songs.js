/**
 * The songs, all written for this game. Quietly they are the parts of one song: the last lesson plays a piece of each.
 * P: n (notes, see parse in rules.js) · ch (chord per two beats) · mode · m (his melody over a left hand) · gap (notes he forgets, they were
 * heard in an earlier phrase) · off (how far he points beside the key) · bpm (own speed).
 */
import { TONE } from './rules.js';

const FIVE = [0, 1, 2, 4, 5], ALL = [0, 1, 2, 3, 4, 5, 6, 7];
export const LESSONS = [
	{
		title: 'سلام', rule: 'گوش بده و ببین چوبش کدام کلید را نشان می‌دهد. بعد نوبت توست.',
		keys: FIVE, bpm: 84, style: 'stroll',
		parts: [
			{ n: 'e1 g1 a4 -2', ch: 'C Am F F' },
			{ n: 'a1 g1 e2 g4', ch: 'F C Am Am' },
			{ n: 'e1 g1 a2 d4', ch: 'C Am G G' },
			{ mode: 'free', ch: 'F G Am Am' },
			{ n: 'a1 g1 e1 d1 e4', ch: 'Am G F F' },
			{ n: 'g1 e1 d2 c4', ch: 'C G C C' },
		],
	},
	{
		title: 'یادش رفت', rule: 'حافظه‌اش کوتاه است. نتی را که یادش می‌رود، تو یادت بماند.',
		keys: FIVE, bpm: 88, style: 'stroll',
		parts: [
			{ n: 'c1 e1 g2 a2 g2', ch: 'C Am F C' },
			{ n: 'e1 d1 c2 d4', ch: 'C Am G G' },
			{ n: 'c1 e1 g2 a2 g2', ch: 'C Am F C', mode: 'forget', gap: [3] },
			{ mode: 'free', ch: 'Am F G G' },
			{ n: 'e1 d1 c2 d4', ch: 'C Am G G', mode: 'forget', gap: [2] },
			{ n: 'c1 e1 g2 a1 e1 c2', ch: 'C Am F C', mode: 'forget', gap: [1, 2] },
		],
	},
	{
		title: 'عینکش کو؟', rule: 'بی‌عینک یک کلید این‌ورتر یا آن‌ورتر را نشان می‌دهد. صدا درست است؛ به گوشت اعتماد کن.',
		keys: FIVE, bpm: 80, style: 'arp',
		parts: [
			{ n: 'd2 e2 g4', ch: 'G C Am Am', mode: 'blind', off: 1 },
			{ n: 'e1 d1 c2 e4', ch: 'C Am F C', mode: 'blind', off: 1 },
			{ n: 'g1 a1 g2 e4', ch: 'C F C C', mode: 'blind', off: -1 },
			{ mode: 'free', ch: 'F F G G' },
			{ n: 'd1 e1 g1 e1 d4', ch: 'G C G G', mode: 'blind', off: 1 },
			{ n: 'e2 d2 c4', ch: 'C G C C', mode: 'blind', off: 1 },
		],
	},
	{
		title: 'سؤال و جواب', rule: 'اول همه‌اش را نشان می‌دهد. بعد او می‌پرسد و تو جواب می‌دهی.',
		keys: FIVE, bpm: 92, style: 'stroll',
		parts: [
			{ n: 'c1 e1 g2 a1 g1 e2', ch: 'C Am F C', mode: 'duo' },
			{ n: 'c1 e1 g2 e1 e1 d2', ch: 'C Am C G', mode: 'duo' },
			{ n: 'a1 a1 g2 e1 d1 c2', ch: 'F C G C', mode: 'duo' },
			{ n: 'a1 a1 g2', ch: 'F C Dm G', mode: 'duo', open: true },
			{ n: 'e.5 g.5 a1 g2 e.5 d.5 c1 d2', ch: 'C C Am G', mode: 'duo' },
			{ n: 'g1 e1 d2 e1 d1 c2', ch: 'C G G C', mode: 'duo' },
		],
	},
	{
		title: 'دست چپ', rule: 'این بار نت‌های بم با توست. آرام برو، او با دست راستش همراهت می‌آید.',
		keys: ALL, bpm: 84, style: 'arp',
		parts: [
			{ n: 'c2 a2 f2 g2', m: 'g1 e1 C1 b.5 a.5 a1 C1 b2', ch: 'C Am F G', mode: 'left', low: true },
			{ n: 'a2 e2 f2 c2', m: 'C1 a1 b1 g1 a1 f1 g2', ch: 'Am Em F C', mode: 'left', low: true },
			{ n: 'd2 g2 c2 a2', m: 'f1 a1 b1 a.5 g.5 g1 e1 C2', ch: 'Dm G C Am', mode: 'left', low: true },
			{ mode: 'free', ch: 'F G Am G', low: true },
			{ n: 'f2 g2 e2 a2', m: 'a1 C1 b1 g1 g1 b1 C2', ch: 'F G Em Am', mode: 'left', low: true },
			{ n: 'd2 g2 c4', m: 'f1 a1 g1 b1 C4', ch: 'Dm G C C', mode: 'left', low: true },
		],
	},
	{
		title: 'تند، تندتر', rule: 'کیفش کوک شده و هی تندتر می‌زند. تو با حوصلهٔ خودت بزن.',
		keys: ALL, bpm: 100, style: 'hop',
		parts: [
			{ n: 'c1 e1 g1 e1 f1 a1 g2', ch: 'C C F C' },
			{ n: 'a.5 g.5 f1 e1 g1 d2 -2', ch: 'F C G G', bpm: 106 },
			{ n: 'e.5 f.5 g1 C1 g1 a2 g2', ch: 'C C F C', bpm: 112 },
			{ mode: 'free', ch: 'F G Am Am', bpm: 116 },
			{ n: 'C.5 b.5 a1 g1 e1 f1 d1 e2', ch: 'Am C Dm C', bpm: 120 },
			{ n: 'g.5 a.5 g.5 f.5 e1 d1 c2 -2', ch: 'C G C C', bpm: 126 },
		],
	},
	{
		title: 'کاغذ سروته', rule: 'کاغذ را سروته گرفته. هر چه زد، تو از آخر به اول بزن.',
		keys: ALL, bpm: 88, style: 'arp',
		parts: [
			{ n: 'C1 a1 g4 -2', ch: 'F F C C', mode: 'back' },
			{ n: 'a1 f1 g2 e4', ch: 'F C Am Am', mode: 'back' },
			{ n: 'f1 a1 C2 b4', ch: 'F F G G', mode: 'back' },
			{ mode: 'free', ch: 'Dm Dm G G' },
			{ n: 'e1 g1 f2 d4', ch: 'C Dm G G', mode: 'back' },
			{ n: 'a1 f1 e1 d1 c4', ch: 'F G C C', mode: 'back' },
		],
	},
	{
		title: 'تمام آهنگ', rule: 'هر چه یاد گرفتی را کنار هم می‌گذارد. آخرش را هیچ‌وقت یادش نمی‌ماند.',
		keys: ALL, bpm: 80, style: 'arp', last: true,
		parts: [
			{ n: 'e1 g1 a1 g1 C4', ch: 'C Am F F' },
			{ n: 'a1 g1 e2 f1 e1 d2', ch: 'F C Dm G', mode: 'duo' },
			{ n: 'e1 f1 g2 e4', ch: 'C G C C', mode: 'blind', off: 1 },
			{ mode: 'free', ch: 'F G Am Am' },
			{ n: 'f1 e1 d2 g2 e2', ch: 'Dm G C C' },
			{ n: 'f1 e1 d2 g2 e2', ch: 'Dm G C C', mode: 'forget', gap: [3, 4] },
		],
	},
];
export const DAY = LESSONS.length;
/** Before the last song: a piece of every lesson, as [lesson, part]. */
export const MEMORY = [[0, 0], [1, 3], [2, 1], [3, 3], [4, 0], [5, 3], [6, 2]];

/* ---------- the songs of a day: no end, the same for everybody ---------- */
/** The day in Tehran (UTC+3:30 all year) as a whole number, counted from 1970. */
export const today = (now = Date.now()) => Math.floor((now + 126e5) / 864e5);
export const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ROOT = { C: 0, Dm: 1, Em: 2, F: 3, G: 4, Am: 5 };
const WAY = ['C Am F G', 'Am F C G', 'C F Am G', 'F G Am Am', 'Dm G C Am', 'C Em F G', 'F C Dm G'];
const EASY = ['1 1 2 1 1 2', '1 1 2 4', '2 1 1 4', '1 1 1 1 4'], HARD = ['1 .5 .5 2 1 1 2', '.5 .5 1 2 1 1 2', '1 1 1 1 1 1 2', '1.5 .5 1 1 2 2'], SHORT = ['1 1 2 4', '2 2 4', '1 1 1 1 4'];
export function ofDay(day, no) {
	const r = dice(day * 977 + no * 31 + 5), any = (a) => a[Math.floor(r() * a.length)], mix = (a) => { const b = [...a]; for (let i = b.length - 1; i; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
	const tune = (ch, form, home, lo = 0, hi = 7) => {
		const c = ch.split(' '), d = form.split(' ');
		let t = 0, at = lo + 2 + Math.floor(r() * 2), was = -1;
		return d.map((q, i) => {
			const tones = TONE[c[Math.min(3, Math.floor(t / 2))]].filter((k) => k >= lo && k <= hi && k !== was), last = i === d.length - 1;
			if (last && home) at = 0;
			else if (t % 2 === 0) at = [...tones].sort((x, y) => Math.abs(x - at) - Math.abs(y - at) + (r() - 0.5) * 3)[0];
			else { const s = r() < 0.5 ? 1 : -1; at = at + s > hi || at + s < lo ? at - s : at + s; }
			was = at;
			t += parseFloat(q);
			return 'cdefgabC'[at] + q;
		}).join(' ');
	};
	const forms = no < 1 ? EASY : no < 3 ? [...EASY, ...HARD] : HARD, first = { ch: any(WAY) };
	first.n = tune(first.ch, any(forms));
	const make = (mode) => {
		if (mode === 'free') return { mode, ch: any(['F G Am Am', 'Am F G G', 'Dm F G G']) };
		if (mode === 'forget') { const n = first.n.split(' ').length, g = 1 + Math.floor(r() * (n - 1)); return { ...first, mode, gap: no > 1 && g < n - 1 ? [g, g + 1] : [g] }; }
		const ch = any(WAY);
		if (mode === 'left') return { mode, ch, low: true, n: ch.split(' ').map((c) => 'cdefgabC'[ROOT[c]] + '2').join(' '), m: tune(ch, any(EASY), false, 2) };
		if (mode === 'blind') { const off = r() < 0.5 ? 1 : -1; return { mode, ch, off, n: tune(ch, any(SHORT), false, off < 0 ? 1 : 0, off < 0 ? 7 : 6) }; }
		if (mode === 'back') return { mode, ch, n: tune(ch, any(SHORT)) };
		return { mode, ch, n: tune(ch, any(mode === 'duo' ? EASY.slice(0, 1) : forms)) };
	};
	const mid = mix(['forget', 'blind', 'duo', 'back', 'left']).slice(0, 3);
	mid.splice(Math.floor(r() * 3) + 1, 0, 'free');
	const end = { ch: 'Dm G C C' };
	end.n = tune(end.ch, any(['1 1 2 4', '1 1 1 1 4']), true);
	return { title: 'آهنگ امروز', rule: 'یک آهنگ تازه، فقط برای امروز. هر چه بلدی به کارت می‌آید.', keys: ALL, bpm: 84 + Math.min(6, no) * 5, style: any(['stroll', 'arp', 'hop']), day: true, parts: [first, ...mid.map(make), end] };
}
