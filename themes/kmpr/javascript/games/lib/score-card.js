/**
 * Shareable score picture (1080×1080 PNG) drawn on a canvas from the game's own screenshot. Lazy chunk.
 */
import { fa, loadFont, FONT } from './util.js';

const img = (src) =>
	new Promise((ok) => {
		if (!src) return ok(null);
		const i = new Image();
		i.onload = () => ok(i);
		i.onerror = () => ok(null);
		i.src = src;
	});

export async function scoreCard({ title, score, nickname, isBest, accent, shot, host }) {
	const [pic] = await Promise.all([img(shot), loadFont()]);
	const S = 1080;
	const c = document.createElement('canvas');
	c.width = c.height = S;
	const x = c.getContext('2d');
	x.fillStyle = '#0a1120';
	x.fillRect(0, 0, S, S);
	const H = 600;
	if (pic) {
		const k = Math.max(S / pic.width, H / pic.height);
		x.drawImage(pic, (S - pic.width * k) / 2, (H - pic.height * k) / 2, pic.width * k, pic.height * k);
	}
	const g = x.createLinearGradient(0, 180, 0, H + 2);
	g.addColorStop(0, 'rgba(10,17,32,0)');
	g.addColorStop(1, '#0a1120');
	x.fillStyle = g;
	x.fillRect(0, 0, S, H + 2);
	x.direction = 'rtl';
	x.textAlign = 'center';
	const line = (t, y, size, w, col, max = S - 140) => {
		x.fillStyle = col;
		x.font = `${w} ${size}px ${FONT}`;
		x.fillText(t, S / 2, y, max);
	};
	line(title, 590, 58, 900, '#e2e8f0');
	line(fa(score), 770, 170, 900, '#ffffff');
	line(isBest ? 'رکورد تازه' : 'امتیاز', 840, 40, 700, accent);
	line(nickname ? `${nickname} تو را به مبارزه دعوت می‌کند` : 'می‌توانی رکوردم را بزنی؟', 930, 42, 700, '#cbd5e1');
	x.direction = 'ltr';
	line(host, 1015, 32, 700, '#94a3b8');
	return new Promise((ok) => c.toBlob(ok, 'image/png'));
}
