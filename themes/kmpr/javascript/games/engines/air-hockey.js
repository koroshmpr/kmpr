/**
 * «ایرهاکی» — 2D air hockey: one against one or two against two, against robots, on one device, online, or a league.
 * Keyboard: arrows (also W A S D when only one person plays here), second player W A S D; P = pause. First to N goals.
 *
 * World = table space 300×520 seen from my own end: my team defends y = H. Wide stages show the same table turned 90° (my end on the
 * right), so only sx()/sy() and toTable() know about the orientation. This file is the page of the match: drawing, input, sounds, texts.
 *   air-hockey/rules.js   sizes, zones, the puck
 *   air-hockey/bot.js     the robot
 *   air-hockey/relay.js   one match, alone or shared by several devices (how the online game works is written there)
 *   air-hockey/net.js     the room, the packets (wire.js) and what the server says · server: inc/games-air-hockey*.php
 *   air-hockey/league.js  the league and what can be won (faces.js, art.js), league-ui.js its pages
 */
import { CATALOG } from '../catalog.js';
import { createMatchUI, playerAvatar, BTN_PRIMARY } from '../lib/match.js';
import { chairMove, chairsHtml, mixHtml } from '../lib/chairs.js';
import { createCanvas } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { esc, fa, listeners, clamp, loadFont, FONT } from '../lib/util.js';
import { CX, H, HOLD, MR, PR, STEP, W, geometry, glide, inGoal, seatAt } from './air-hockey/rules.js';
import { createMatch, PAUSE } from './air-hockey/relay.js';
import { createNet } from './air-hockey/net.js';
import { LOOKS, faceSvg, rivalFace } from './air-hockey/faces.js';
import { LEAGUES, PUCKS, TABLES, botOf } from './air-hockey/league.js';
import { createLeague } from './air-hockey/league-ui.js';
import { COL, RAIL, TAU, TRAIL, disc, drawTable, malletSprite, picture, puckSprite, theme } from './air-hockey/art.js';

export const achievements = CATALOG['air-hockey'].achievements;
const KEY_V = 540, ROCKET = 900, HZ = 1 / STEP;
const LEVELS = [
	{ id: 'easy', label: 'آسان', hint: 'کند و کم‌دقت؛ برای گرم کردن' },
	{ id: 'medium', label: 'متوسط', hint: 'چالشی ولی شکست‌پذیر' },
	{ id: 'hard', label: 'حرفه‌ای', hint: 'سریع، دقیق و اهل شوت دیواره‌ای' },
];
const GOALS = [[3, '۳'], [5, '۵'], [7, '۷'], [10, '۱۰']];
const NAMES = ['شما', 'حریف ۱', 'یارت', 'حریف ۲'];
const HUES = [40, 205, 28, 225]; // robots: warm in my team, blue on the other side
const KEYMAP = [{ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }, { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }];
const robotFace = (hue) => playerAvatar({ player: 'ah-bot', avatar: { style: 'bot', hue } }, 36);

/* pictures of the first question: the table from above */
const M = (x, y, f) => `<circle cx="${x}" cy="${y}" r="7.500" fill="${f}" stroke="#0b1324" stroke-width="1.600"/><circle cx="${x}" cy="${y}" r="3" fill="#fff"/>`;
const plan = (inner) => `<rect x="18" y="8" width="84" height="56" rx="8" fill="#dbe8f7"/><rect x="22" y="12" width="76" height="48" rx="5" fill="#17375c"/><path d="M60 12v48" stroke="#7fa3cc" stroke-width="1.600"/><circle cx="60" cy="36" r="8" fill="none" stroke="#7fa3cc" stroke-width="1.600"/><path d="M22 27v18" stroke="#38bdf8" stroke-width="4"/><path d="M98 27v18" stroke="#ffb020" stroke-width="4"/>${inner}`;
const PIC = {
	two: plan(`${M(36, 36, '#38bdf8')}${M(84, 40, '#ffb020')}<circle cx="66" cy="30" r="4" fill="#fff"/>`),
	four: plan(`${M(36, 24, '#38bdf8')}${M(38, 48, '#38bdf8')}${M(84, 23, '#ffb020')}${M(80, 49, '#ffb020')}<circle cx="62" cy="33" r="4" fill="#fff"/>`),
	league: '<path d="M42 10h36v18c0 14-8 21-18 21s-18-7-18-21z" fill="#ffd34d"/><path d="M42 15H30c0 13 5 19 14 20M78 15h12c0 13-5 19-14 20" fill="none" stroke="#ffd34d" stroke-width="5"/><path d="M55 48h10v9H55zM46 57h28v7H46z" fill="#e0a114"/><circle cx="54" cy="25" r="3" fill="#5a3200"/><circle cx="66" cy="25" r="3" fill="#5a3200"/><path d="M52 33q8 7 16 0" fill="none" stroke="#5a3200" stroke-width="3" stroke-linecap="round"/>',
};
const WAYS = {
	title: 'با کی سر میز؟',
	quick: ['همین حالا یک میز پیدا کن', 'کنار کسانی که منتظرند می‌نشینی. اگر کسی نباشد، یک میز باز می‌شود تا بقیه برسند.', 'میز پیدا کن'],
	invite: ['دوستانم را دعوت می‌کنم', 'یک میز می‌سازی و لینکش را می‌فرستی. جای خالی را ربات پر می‌کند.', 'میز بساز'],
};

let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	stage.classList.add('ah-stage');
	const L = listeners(), calm = api.reducedMotion;
	const shake = new Shake(!calm), parts = new Particles(calm ? 60 : 260), floats = new FloatTexts();
	const keys = new Set(), ptr = new Map(), trail = Array.from({ length: calm ? 6 : 16 }, () => ({ x: 0, y: 0 }));
	let trailN = 0, trailT = 0, wallT = 0, running = false, raf = 0, last = 0, dead = false;
	let mode = null, R = null, s = null, P = []; // R = the match (relay.js), s = what the page knows about it, P = the people and robots by seat

	/* ---------------- start window ---------------- */
	const roomy = () => api.touch && Math.min(stage.clientWidth, stage.clientHeight) >= 600; // four hands on one screen
	const pace = (v) => (v.status === 'playing' && !v.state.over && net.fine ? 4000 : 0); // the wire keeps us alive and tells what is new
	const ui = createMatchUI(stage, api, {
		ai: LEVELS,
		local: true,
		online: true,
		solo: { title: 'لیگ', desc: '', color: '#6a3fb5' },
		variantTitle: 'چطور بازی کنیم؟',
		variantDefault: 'two', // saved games from before the variants
		variants: [
			{ id: 'two', title: 'یک به یک', desc: 'تو و یک حریف: ربات، دوست کنارت، یا آنلاین.', go: 'یک به یک بازی می‌کنم', color: '#1b57a6', pic: PIC.two, modes: ['ai', 'local', 'online'] },
			{
				id: 'four',
				title: 'دو به دو',
				desc: 'تو و یارت مقابل دو حریف؛ هر کس گوشه خودش را دارد.',
				go: 'دو به دو بازی می‌کنم',
				color: '#a8480f',
				pic: PIC.four,
				get modes() { return roomy() ? ['ai', 'local', 'online'] : ['ai', 'online']; },
				look: {
					ai: ['با ربات', 'یارت و دو حریف ربات‌اند. سختی‌شان را خودت انتخاب می‌کنی.', 'انتخاب سختی'],
					local: ['چهار نفره روی همین صفحه', 'هر نفر یک گوشه میز؛ همه هم‌زمان.', 'چهار نفره بازی می‌کنیم'],
					online: ['آنلاین با آدم واقعی', 'دو تا چهار نفر سر یک میز؛ جای خالی را ربات پر می‌کند.', 'ساختن یا پیدا کردن میز'],
				},
				ways: WAYS,
				room: { engine: 'air-hockey4', path: '/air-hockey4', lobby: (v, kit) => lobbyHtml(v, kit), pace },
			},
			{ id: 'league', title: 'لیگ', desc: 'شش لیگ با ربات‌های بامزه؛ هر جام یک قیافه تازه برای مهره‌ات باز می‌کند.', go: 'برویم سراغ جام', color: '#6a3fb5', pic: PIC.league, modes: ['solo'] },
		],
		pace,
		localTitle: 'دو نفره روی همین گوشی',
		localDesc: 'هم‌زمان؛ هر نفر نیمه خودش را لمس کند.',
		options: [{ key: 'target', label: 'تا چند گل؟', choices: GOALS, value: 5, online: true }],
		get ownBar() { return four(); },
		onlineBar: (ps) => {
			if (!R || !s) return null;
			ps.forEach((p) => P[p.seat] && (P[p.seat].friend = p.friend));
			return { list: barList(), active: null, score: shownScore() };
		},
		onStart: (m) => {
			mode = m;
			if (m.type === 'online') return void net.start(m.room);
			if (m.type === 'solo') return void league.home();
			startMatch();
		},
		onRoomState: (v) => net.sees(v),
		onLobby: () => clear(),
		resultCap: 7000, // the last goal may still be on its way
		onRoundResolved: () => net.shown(),
		resultText: (v) => {
			const t = v.state;
			if (t.forfeit !== undefined && t.forfeit !== null) return null;
			const a = t.score[v.seat & 1], b = t.score[1 - (v.seat & 1)];
			return { text: a > b ? `${fa(a)} بر ${fa(b)} بردی.` : `${fa(b)} بر ${fa(a)} باختی.` };
		},
		onMenu: () => { mode = null; clear(); },
	});
	/** Everything of the last match away: an empty table. */
	const clear = () => {
		stop();
		net.stop();
		league.close();
		R = s = null;
		P = [];
		ui.status('');
		if (ui.root.querySelector('[data-bar] .ah-bar')) ui.root.querySelector('[data-bar]').innerHTML = '';
		paint();
	};
	const kind = () => (s ? s.kind : '');
	const local = () => kind() === 'local', online = () => kind() === 'online';
	const four = () => !!(s && s.four);
	const mineOf = (team) => !!s && team === s.flip; // my team?
	const col = (seat) => (mineOf(seat & 1) ? 0 : 1);

	/* ---------------- layout ---------------- */
	const host = document.createElement('div');
	host.style.cssText = 'position:absolute;inset:0';
	ui.board.appendChild(host);
	const bar = ui.root.querySelector('[data-bar]'), foot = ui.root.querySelector('[data-status]').parentElement;
	const table = document.createElement('canvas'); // static layer: rails, ice, lines, goals
	let wide = false, short = false, k = 1, ox = 0, oy = 0, cv = null, skin = theme('night');
	const sx = (x, y) => (wide ? y : x), sy = (x, y) => (wide ? W - x : y);

	const dot = (c) => `<i style="display:inline-block;width:.55rem;height:.55rem;border-radius:9px;background:${COL[c]};margin-inline-end:.3rem"></i>`;
	const where = (c) => (wide ? ['راست', 'چپ'] : ['پایین', 'بالا'])[c];
	const shownScore = () => (s.flip ? [R.S.score[1], R.S.score[0]] : [...R.S.score]);
	const barList = () => [s.flip, 1 - s.flip].map((seat) => {
		const p = P[seat];
		return { name: p.name + (p.me && online() ? ' (تو)' : ''), avatar: p.face || p.av, sub: dot(col(seat)) + p.sub, seat, online: p.on, friend: p.friend };
	});
	const face4 = (p) => `<span class="ah-who${p.me ? ' is-me' : ''}${p.on === false ? ' is-off' : ''}">${p.av}<b>${esc(p.name)}</b></span>`;
	const players = () => {
		if (!s) return;
		if (four()) {
			const [a, b] = shownScore(), side = (t) => [t, t + 2].map((seat) => face4(P[seat])).join('');
			bar.innerHTML = `<div class="ah-bar"><div class="ah-side ah-side--0">${side(s.flip)}</div><p class="ah-score" aria-label="${fa(a)} بر ${fa(b)}"><b>${fa(a)}</b><i>:</i><b>${fa(b)}</b></p><div class="ah-side ah-side--1">${side(1 - s.flip)}</div></div>`;
			return;
		}
		ui.players(barList(), null, shownScore());
		[...bar.children].forEach((c) => {
			if (c.tagName === 'SPAN') c.style.fontSize = '1.6rem';
			else if (short) c.style.maxWidth = 'none';
		});
	};
	/** Phones on their side: bar and menu become side columns, the table gets the full height. */
	const arrange = () => {
		const now = stage.clientHeight < 460 && stage.clientWidth > stage.clientHeight * 1.5;
		if (now === short) return;
		short = now;
		ui.root.classList.toggle('is-short', short);
		foot.firstElementChild.style.whiteSpace = short ? 'normal' : '';
	};
	const fit = (view) => {
		arrange();
		const tw = W + RAIL * 2 + 4, th = H + RAIL * 2 + 4;
		const kp = Math.min(view.w / tw, view.h / th), kw = Math.min(view.w / th, view.h / tw);
		const was = wide;
		wide = kw > kp;
		k = wide ? kw : kp;
		ox = (view.w - (wide ? H : W) * k) / 2;
		oy = (view.h - (wide ? W : H) * k) / 2;
		if (cv) paint();
		if (was !== wide) { if (s && kind() === 'local') P.forEach((p, i) => (p.sub = subOf(i))); players(); }
	};
	cv = createCanvas(host, { vh: 500, onResize: fit });
	const { ctx, view, canvas } = cv;
	canvas.style.touchAction = 'none';
	canvas.setAttribute('aria-label', 'میز ایرهاکی');

	/* ---------------- who plays, and with which face ---------------- */
	/** Rebuilds the sprites when their pictures are ready; `svg` null = my profile picture, '' = the plain knob. */
	const dress = () => {
		const z = view.dpr * k;
		P.forEach((p, i) => {
			const svg = p.look ?? p.av, key = `${z.toFixed(3)}|${col(i)}|${p.ring}|${svg}`;
			if (p.key === key) return;
			p.key = key;
			p.spr = malletSprite(z, col(i), null, p.ring);
			if (svg) picture(svg).then((pic) => { const q = P[i]; if (pic && q && q.key === key && !dead) { q.spr = malletSprite(z, col(i), pic, q.ring); running || draw(); } }); // P may be a new list by then
		});
	};
	const myLook = () => LOOKS[league.data.pick.m] || LOOKS[0];
	const subOf = (i) => (s.four ? '' : api.touch ? where(i) : i ? '<bdi dir="ltr">W A S D</bdi>' : 'جهت‌نماها');
	const person = (o) => ({ name: '', sub: '', av: '', look: null, ring: false, me: false, bot: false, on: undefined, ...o });
	const cast = () => {
		const lvl = LEVELS.find((l) => l.id === mode.level), n = s.four ? 4 : 2;
		P = Array.from({ length: n }, (_, i) => {
			if (local()) return person({ name: `بازیکن ${fa(i + 1)}`, av: i ? playerAvatar({ player: `ah-${i}`, avatar: { style: ['', 'fox', 'panda', 'lion'][i], hue: HUES[i] } }) : playerAvatar('me'), look: i ? undefined : myLook().svg, sub: subOf(i) });
			if (!i) return person({ me: true, name: 'شما', av: playerAvatar('me'), look: myLook().svg, sub: where(0), ring: s.four });
			return person({ bot: true, name: s.four ? NAMES[i] : 'ربات', av: robotFace(HUES[i]), sub: lvl ? lvl.label : where(1) });
		});
	};

	/* ---------------- drawing ---------------- */
	const base = (c) => c.setTransform(view.dpr * k, 0, 0, view.dpr * k, ox * view.dpr, oy * view.dpr);
	const turn = (c) => wide && c.transform(0, -1, 1, 0, 0, W); // table space → screen space
	let puck = null;
	const paint = () => {
		const pick = s && s.pick ? s.pick : league.data.pick;
		skin = theme((TABLES[pick.t] || TABLES[0]).id);
		ui.root.style.background = skin.back; // same as the canvas, no seams
		table.width = canvas.width;
		table.height = canvas.height;
		const c = table.getContext('2d');
		c.fillStyle = skin.back;
		c.fillRect(0, 0, table.width, table.height);
		base(c);
		turn(c);
		drawTable(c, s ? R.S.g : geometry(false), (TABLES[pick.t] || TABLES[0]).id);
		puck = puckSprite(view.dpr * k, (PUCKS[pick.p] || PUCKS[0]).id);
		trailCol = TRAIL[(PUCKS[pick.p] || PUCKS[0]).id];
		if (!s) idle = [0, 1].map((i) => malletSprite(view.dpr * k, i, null, false));
		dress();
		draw();
	};
	let idle = [], trailCol = null;
	const put = (p, x, y, z = 1) => { const b = p.box * z; ctx.drawImage(p.c, sx(x, y) - b / 2, sy(x, y) - b / 2, b, b); };
	const write = (t, x, y, size, color, flip) => {
		ctx.save();
		ctx.translate(x, y);
		if (flip) ctx.rotate(Math.PI);
		ctx.font = `900 ${size}px ${FONT}`;
		ctx.lineJoin = 'round';
		ctx.lineWidth = Math.max(3, size * 0.16);
		ctx.strokeStyle = 'rgba(6,11,24,.85)';
		ctx.strokeText(t, 0, 0);
		ctx.fillStyle = color;
		ctx.fillText(t, 0, 0);
		ctx.restore();
	};
	const mid = () => [sx(CX, H / 2), sy(CX, H / 2)];
	/** Message in the middle of my half; face to face on a phone, the other end gets an upside-down copy. */
	const say = (t, size, color, off = 0) => {
		write(t, sx(CX, H * 0.75), sy(CX, H * 0.75) + off, size, color);
		if (local() && api.touch) write(t, sx(CX, H * 0.25), sy(CX, H * 0.25) + (wide ? off : -off), size, color, !wide);
	};
	/** Name under a mallet: at the beginning, and before a serve when several people play. */
	const tag = (i, m) => {
		const p = P[i], x = sx(m.x, m.y), y = sy(m.x, m.y), up = !wide && m.low && m.y > H - 58;
		write(p.me ? 'تو' : p.name.length > 12 ? `${p.name.slice(0, 11)}…` : p.name, clamp(x, 34, (wide ? H : W) - 34), y + (up ? -34 : 35), 13, col(i) ? '#d3efff' : '#ffe6b5');
	};
	const goalText = () => {
		const g = R.S.last, who = g.by >= 0 && !g.own ? P[g.by] : null, my = mineOf(g.team), [x, y] = mid();
		if (g.own) write('گل به خودی!', x, y, 40, COL[my ? 0 : 1]);
		else if (my || local()) write('گل!', x, y, 58, COL[my ? 0 : 1]);
		else write(four() ? 'گل خوردیم' : 'گل خوردی', x, y, 34, COL[1]);
		if (who && (four() || (online() && !who.me))) write(who.me ? 'خودت زدی' : `${who.name} زد`, x, y + 40, 18, '#f1f5f9');
	};
	const draw = () => {
		if (dead || !puck) return;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.drawImage(table, 0, 0);
		base(ctx);
		ctx.textAlign = 'center';
		ctx.textBaseline = 'middle';
		if (!s) { put(idle[1], CX, 70); put(idle[0], CX, H - 70); put(puck, CX, H / 2); return; }
		const S = R.S, p = R.shown(), play = S.phase === 'play' || S.phase === 'wait', held = S.hold / HZ;
		ctx.save();
		shake.apply(ctx);
		ctx.save();
		turn(ctx);
		// goal lamps on the rails, each team's on its own right-hand side
		for (let e = 0; e < 2; e++) {
			const n = shownScore()[e];
			for (let i = 0; i < S.to; i++) {
				const x = e ? -RAIL / 2 : W + RAIL / 2, y = e ? 34 + i * 17 : H - 34 - i * 17, on = i < n;
				if (on) { ctx.globalAlpha = 0.28; disc(ctx, x, y, 6.5, COL[e]); ctx.globalAlpha = 1; }
				disc(ctx, x, y, 3.6, on ? COL[e] : '#0c1630');
			}
		}
		const goalK = play || !S.last ? 0 : clamp(S.wait / HZ / PAUSE, 0, 1), won = S.last && !play ? (mineOf(S.last.team) ? 0 : 1) : 0;
		if (goalK) { // the goal it went into lights up
			ctx.globalAlpha = goalK * 0.32;
			ctx.fillStyle = COL[won];
			ctx.beginPath(); ctx.arc(CX, won ? H : 0, S.g.goal / 2 + 24 + (1 - goalK) * (calm ? 0 : 90), 0, TAU); ctx.save(); ctx.clip(); ctx.fillRect(0, 0, W, H); ctx.restore();
			ctx.globalAlpha = 1;
		}
		const sp = Math.sqrt(S.p.vx * S.p.vx + S.p.vy * S.p.vy) * (R.waiting > 0.3 ? 0.3 : 1);
		if (play && !S.hold && sp > 160) {
			ctx.strokeStyle = trailCol || (S.by < 0 ? '#e2e8f0' : COL[col(S.by)]);
			ctx.lineCap = 'butt';
			let a = p;
			for (let i = 0; i < Math.min(trailN, trail.length); i++) {
				const b = trail[(trailN - 1 - i) % trail.length], q = 1 - i / trail.length;
				ctx.globalAlpha = q * q * Math.min(0.5, sp / 1700);
				ctx.lineWidth = PR * 1.7 * q;
				ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
				a = b;
			}
			ctx.globalAlpha = 1;
		}
		parts.draw(ctx);
		ctx.lineWidth = 3;
		if (S.phase === 'play' && S.hold && !s.count) { // serve: a ring closes on the puck in the server's colour
			ctx.strokeStyle = COL[p.y > H / 2 ? 0 : 1];
			ctx.beginPath(); ctx.arc(p.x, p.y, PR + 6 + held * (calm ? 0 : 26), 0, TAU); ctx.stroke();
		} else if (S.phase === 'play' && S.st / HZ > HOLD - 3) { // possession clock
			ctx.strokeStyle = '#fb7185';
			ctx.beginPath(); ctx.arc(p.x, p.y, PR + 7, -Math.PI / 2, -Math.PI / 2 + (TAU * clamp(HOLD - S.st / HZ, 0, 3)) / 3); ctx.stroke();
		}
		ctx.restore();
		if (play) put(puck, p.x, p.y);
		else if (goalK > 0.55) put(puck, p.x, p.y, (goalK - 0.55) / 0.45);
		for (let i = S.m.length - 1; i >= 0; i--) if (P[i] && P[i].spr) {
			const off = P[i].on === false;
			if (off) ctx.globalAlpha = 0.45;
			put(P[i].spr, S.m[i].x, S.m[i].y);
			ctx.globalAlpha = 1;
		}
		if (s.tags && S.hold && (s.count || held > 0.25)) S.m.forEach((m, i) => tag(i, m));
		ctx.restore();
		const [mx, my] = mid();
		if (S.phase === 'end') {
			write(endText(), mx, my, 40, s.kind === 'league' || !won || local() ? COL[won] : '#e8edf5');
		} else if (S.phase === 'goal') goalText();
		else if (s.count && S.hold && !s.paused) {
			write(fa(Math.max(1, Math.ceil(held / 0.6))), mx, my, 72, '#f8fafc');
			if (s.intro) {
				say(local() ? (four() ? 'هر کس گوشه خودش' : 'از نیمه خودت دفاع کن') : four() ? 'این گوشه مال توست' : api.touch ? 'انگشتت را روی میز بکش' : 'با موس یا جهت‌نماها بازی کن', 17, '#f8fafc', wide ? 62 : -34);
				if (!local()) say('دیسک را به دروازه آبی بزن', 15, '#bae6fd', wide ? 86 : -10);
			}
		} else if (online() && net.note) write(net.note, mx, my - (wide ? 0 : 30), 17, '#e2e8f0');
		if (!s.paused) floats.draw(ctx);
		if (s.paused && !ui.layerOpen) {
			ctx.fillStyle = 'rgba(8,14,28,.72)';
			ctx.fillRect(-ox / k, -oy / k, view.w / k, view.h / k);
			write('مکث', mx, my - 18, 40, '#f8fafc');
			write(api.touch ? 'برای ادامه ضربه بزن' : 'برای ادامه کلیک کن یا Space بزن', mx, my + 24, 17, '#cbd5e1');
		}
	};
	const endText = () => {
		const my = mineOf(R.S.last.team);
		if (local()) return four() ? `تیم ${my ? 'نارنجی' : 'آبی'} برد!` : `بازیکن ${fa(R.S.last.team + 1)} برد!`;
		return my ? (four() ? 'بردیم!' : 'بردی!') : kind() === 'ai' && !four() ? 'این بار ربات برد' : four() ? 'این بار نشد' : `${P[1 - s.flip].name} برد`;
	};

	/* ---------------- match flow ---------------- */
	const stop = () => { running = false; cancelAnimationFrame(raf); };
	const go = () => {
		if (running || dead) return;
		running = true;
		last = 0;
		raf = requestAnimationFrame(loop);
	};
	const live = () => !!s && !s.done;
	const hold = () => {
		keys.clear();
		ptr.clear();
		if (!live() || s.paused || online()) return; // people wait for nobody's pause
		s.paused = true;
		stop();
		draw();
	};
	const unhold = () => {
		if (!live() || !s.paused || ui.layerOpen) return;
		s.paused = false;
		if (R.S.phase === 'play') { R.S.hold = R.S.holdOf = Math.round(1.2 * HZ); s.count = 3; }
		R.S.m.forEach((m) => { m.tx = m.x; m.ty = m.y; m.vx = m.vy = m.hx = m.hy = 0; });
		go();
	};
	/** A new match on this page. o = { kind, four, to, me, flip, pick }, match = more for createMatch. */
	const begin = (o, match = {}) => {
		stop();
		parts.clear(); floats.list.length = 0; keys.clear(); ptr.clear();
		trailN = 0;
		s = { four: false, flip: 0, me: 0, paused: false, intro: true, count: 3, done: false, top: 0, saves: 0, down: 0, shot: false, tags: false, ...o };
		R = createMatch({ four: s.four, flip: s.flip, to: s.to, me: s.me, on: events, ...match });
		s.tags = s.four || online() || kind() === 'league';
	};
	const humans = () => (!s || s.kind === 'demo' ? [] : local() ? (s.four ? [0, 1, 2, 3] : [0, 1]) : [s.me]);
	const human = (seat) => humans().includes(seat);
	const startMatch = (score = null) => {
		const o = mode.options || {};
		begin({ kind: mode.type, four: o.v === 'four', to: GOALS.some(([n]) => n === Number(o.target || o.to)) ? Number(o.target || o.to) : 5 }, { human, level: mode.level || 'medium' });
		cast();
		R.reset(1, local() && Math.random() < 0.5 ? 1 : 0, score || [0, 0], 1.8); // the human opens against the robot
		paint();
		players();
		status();
		go();
	};
	const nameOf = (team) => (local() ? (four() ? `تیم ${team ? 'آبی' : 'نارنجی'}` : `بازیکن ${fa(team + 1)}`) : mineOf(team) ? (four() ? 'ما' : 'تو') : four() ? 'حریف‌ها' : P[team] ? P[team].name : 'حریف');
	const status = (t) => {
		const [a, b] = shownScore(), pt = R.S.to - 1;
		const tail = a === pt && b === pt ? 'گل آخر!' : a === pt || b === pt ? `یک گل تا برد ${nameOf(a === pt ? s.flip : 1 - s.flip)}` : `تا ${fa(R.S.to)} گل`;
		ui.status(t || `${fa(a)} بر ${fa(b)}، ${tail}`, 'turn');
	};
	const kmh = (v) => fa(v / 10);
	const finish = () => {
		if (!s || s.done) return;
		const [a, b] = shownScore(), w = mineOf(R.S.last.team) ? 0 : 1, best = s.top > 300 ? ` تندترین ضربه‌ات ${kmh(s.top)} کیلومتر بر ساعت بود.` : '';
		if (kind() === 'demo') return s.again ? s.again() : undefined;
		if (online()) return net.over(); // the picture goes on until the server knows it too
		s.done = true;
		stop();
		draw();
		if (local()) {
			const [hi, lo] = w ? [b, a] : [a, b];
			return ui.result({ title: endText(), text: `نتیجه: ${fa(hi)} بر ${fa(lo)}.${hi - lo < 3 ? ' چه بازی نزدیکی! یک دست دیگر؟' : ' وقت انتقام است!'}`, tone: 'win', onPrimary: () => ui.enter(mode) });
		}
		if (kind() === 'league') return league.done(a, b, { top: s.top, saves: s.saves });
		const them = four() ? 'ربات‌ها' : 'ربات';
		if (w === 0) {
			api.unlock('first_win');
			if (b === 0) api.unlock('clean');
			if (mode.level === 'hard') api.unlock('pro');
			const pts = Math.min(20000, a * 300 + (a - b) * 200 + { easy: 0, medium: 1500, hard: 3500 }[mode.level]);
			const how = b === 0 ? ' دروازه‌ات بسته ماند!' : s.down > 1 ? ` ${fa(s.down)} گل عقب بودی و برگشتی!` : s.saves > 2 ? ` ${fa(s.saves)} شوت را هم گرفتی.` : '';
			const tip = b > 0 && a - b < 3 ? ' دفعه بعد بعد از هر ضربه زود برگرد جلوی دروازه تا اختلاف بیشتر شود.' : mode.level !== 'hard' ? ' برای امتیاز بیشتر سطح سخت‌تر را امتحان کن.' : '';
			return api.over({ score: pts, meta: { mode: mode.level, result: 'win', summary: `${fa(a)} بر ${fa(b)} ${them} را ${four() ? 'بردید' : 'بردی'}.${how}${best}${tip}` } });
		}
		api.setScore(0); // no points for a loss; also puts the real record back in the HUD
		const tip = b - a <= 2 ? 'خیلی نزدیک بود! شوت را از دیواره بزن تا ربات جا بماند.' : a === 0 ? 'مهره را کمی جلوتر از دروازه نگه دار و فقط وقتی دیسک کند شد حمله کن.' : 'بعد از هر ضربه برگرد جلوی دروازه؛ بیشتر گل‌ها از ضدحمله می‌آیند.';
		const lost = `${them} ${four() ? 'بردند' : 'برد'}`;
		ui.status(lost, 'loss');
		ui.result({ title: lost, text: `نتیجه: ${fa(b)} بر ${fa(a)}.${best} ${tip}`, tone: 'loss', onPrimary: () => ui.enter(mode) });
	};

	/* ---------------- what happens on the table ---------------- */
	const thock = (v) => { const f = 260 + v * 0.45; api.sfx([['triangle', f, f * 0.55, 0.06, clamp(v / 9000, 0.02, 0.1)]]); };
	const goalward = (from) => { const q = { ...from }; for (let i = 0; i < 1.5 * HZ && q.vy > 0; i++) { glide(q, R.S.g); if (inGoal(q)) return true; } return false; };
	const events = {
		hit({ seat, m, speed, nx, ny, real }) {
			thock(speed);
			parts.burst(m.x + nx * MR, m.y + ny * MR, { n: calm ? 3 : 4 + Math.round(speed / 90), color: COL[col(seat)], speed: 90 + speed * 0.25, life: 0.35, size: 3, angle: Math.atan2(ny, nx), spread: 2.6 });
			const me = !local() && seat === s.me && kind() !== 'demo', p = R.S.p;
			if (me || (local() && seat === 0)) {
				if (s.shot) {
					s.saves++;
					if (me) floats.add(sx(m.x, m.y), sy(m.x, m.y) - 42, 'گرفتی!', '#86efac', 18);
				}
				s.top = Math.max(s.top, speed);
			}
			if ((me || local()) && speed > ROCKET && real > 250) { // a real strike, not a rebound
				api.unlock('rocket');
				shake.add(3, 0.14);
				if (!s.shot) floats.add(sx(m.x, m.y), sy(m.x, m.y) - 42, 'موشک!', '#fff', 20);
			}
			// is this shot on my goal? (counts as a save when it is stopped)
			s.shot = !mineOf(seat & 1) && p.vy > 320 && goalward(p);
		},
		wall(v, p) {
			if (wallT > 0) return;
			wallT = 0.07;
			api.sfx([['sine', 190 + v * 0.1, 120, 0.05, clamp(v / 12000, 0.015, 0.06)]]);
			if (v > 260) parts.burst(p.x - p.nx * PR, p.y - p.ny * PR, { n: calm ? 2 : 6, color: '#cbd5e1', speed: 130, life: 0.3, size: 2.5, angle: Math.atan2(p.ny, p.nx), spread: 2 });
		},
		goal(g, end, mine) {
			const w = mineOf(g.team) ? 0 : 1, p = R.S.p, nice = w === 0 || local(), [a, b] = shownScore();
			s.intro = s.count = 0;
			s.down = Math.max(s.down, b - a);
			shake.add(5, 0.25);
			parts.burst(clamp(p.x, R.S.g.g0, R.S.g.g1), w ? H - 6 : 6, { n: calm ? 8 : 34, color: COL[w], speed: 330, life: 0.8, size: 5, angle: w ? -Math.PI / 2 : Math.PI / 2, spread: 2.4 });
			if (kind() === 'league' && !w && !calm) parts.burst(CX, H / 2, { n: 24, color: LEAGUES[s.league].c, speed: 260, life: 0.9, size: 5 });
			api.sfx(end ? (nice ? 'level' : 'over') : nice ? 'coin' : 'hurt');
			if (kind() === 'ai') api.setScore(a * 300);
			players();
			status(end ? endText() : '');
			if (online()) net.goal(g, mine);
			else if (kind() !== 'demo') api.save && api.save();
		},
		swap() {
			api.sfx('wrong');
			trailN = 0;
			floats.add(...mid(), '۷ ثانیه شد؛ دیسک عوض شد', '#fecdd3', 18);
		},
		serve() { trailN = 0; s && (s.shot = false); },
		go() { if (s && s.count) { api.sfx('flip'); s.count = 0; s.intro = false; } },
		done: () => finish(),
		leg: (leg, now) => now && net.kick(),
	};

	/* ---------------- online ---------------- */
	/** Names, pictures and looks of everybody at the table (`net.looks` = what their packets say). */
	function people(v) {
		if (!s || !online()) return;
		const old = P;
		P = Array.from({ length: s.four ? 4 : 2 }, (_, i) => {
			const q = v.players.find((x) => x.seat === i), here = q && !q.left && !q.auto && (q.online || v.state.run[i] === i);
			if (!q || (s.four && !here)) return person({ bot: true, name: q ? `ربات ${q.nick}` : 'ربات', av: robotFace(HUES[(i - s.flip) & 3]) });
			const me = i === v.seat, look = me ? myLook() : LOOKS[net.looks[i]] || LOOKS[0];
			return person({ me, name: q.nick, av: playerAvatar(me ? 'me' : q), look: look.svg, ring: me && s.four, on: !!here, friend: (old[i] || {}).friend || '' });
		});
		P.forEach((p, i) => { const o = old[i]; if (o && o.key) { p.key = o.key; p.spr = o.spr; } });
		dress();
		players();
	}
	const net = createNet({
		api, ui, calm,
		look: () => league.data.pick.m,
		ice: (window.kmprGames || {}).rtc || null,
		/** The room says who sits where; the match begins (or goes on after a reload). */
		open(v, { run, base }) {
			begin({ kind: 'online', four: v.engine === 'air-hockey4', to: v.state.to, me: v.seat, flip: v.seat & 1 }, { runner: (x) => run()[x], human, base, level: 'medium' });
			people(v);
			paint();
			players();
			status();
			go();
			return R;
		},
		people,
		result(v, old) { // a table; a duel gets its window from lib/match.js
			const t = v.state, won = t.winner === (v.seat & 1), a = t.score[v.seat & 1], b = t.score[1 - (v.seat & 1)], g = t.goals[v.seat];
			ui.tableResult({ won, seen: old, title: won ? 'بردید!' : 'باختید', text: `${won ? `${fa(a)} بر ${fa(b)}` : `${fa(b)} بر ${fa(a)}`}.${g ? ` ${fa(g)} گل را خودت زدی.` : won ? ' یارت گل‌ها را زد، تو دروازه را نگه داشتی.' : ' یک بازی دیگر، این بار با حمله.'}`, html: `<button type="button" class="${BTN_PRIMARY}" data-tb="again" data-autofocus>یک بازی دیگر</button>` });
		},
		status: (t) => status(t),
		freeze() { if (s) s.done = true; stop(); draw(); },
	});
	const lobbyHtml = (v, kit) => {
		const n = v.players.length;
		return `${kit.top}
			${kit.heading(v.public && n < 2 ? 'منتظر بازیکن…' : 'میز دو به دو', 'روبه‌رویی‌ها با هم یارند. جای خالی را ربات پر می‌کند.')}
			${chairsHtml(v, '<svg class="ah-lobby" viewBox="18 8 84 56" aria-hidden="true">' + PIC.four + '</svg>')}
			<p class="mxm-err" data-mx-err role="alert"></p>
			${n < 2 ? kit.invite : ''}
			${v.host ? `<div class="mxm-opts"><div class="flex items-center justify-between gap-3 flex-wrap"><span class="text-sm font-bold text-slate-300">تا چند گل؟</span><div class="flex gap-1.5" role="group" aria-label="تا چند گل؟">${GOALS.map(([t, l]) => `<button type="button" class="hk-target" data-tb="target" data-t="${t}" aria-pressed="${v.state.target === t}">${l}</button>`).join('')}</div></div></div>` : `<p class="mxm-sub">بازی تا ${fa(v.state.target)} گل</p>`}
			${v.state.go ? '<p class="mxm-sub" role="status">میز پر شد؛ بازی همین حالا شروع می‌شود…</p>' : v.host ? `<button type="button" class="mxm-go" data-tb="start"${n < 2 ? ' disabled' : ''}>${n < 2 ? 'منتظر نفر دوم…' : n < 4 ? `شروع با ${fa(n)} نفر و ${n === 3 ? 'یک' : fa(4 - n)} ربات` : 'شروع بازی'}</button>` : `<p class="mxm-sub" role="status">هر وقت ${esc(v.players[0].nick)} شروع را بزند، بازی شروع می‌شود.</p>`}
			${mixHtml(v)}
			${n < 2 ? '' : kit.invite}
			${n < 2 ? '<button type="button" class="mxm-small" data-tb="bots">تا بیایند با ربات‌ها بازی می‌کنم</button>' : ''}
			<button type="button" class="mxm-small" data-mx="cancel">از این میز می‌روم</button>`;
	};
	L.on(ui.root, 'click', (e) => {
		const b = e.target.closest('[data-tb]');
		if (!b || !ui.room) return;
		api.sfx('click');
		const a = b.dataset.tb;
		if (a === 'bots') return ui.meanwhile({ type: 'ai', level: 'medium', options: { v: 'four' } });
		b.disabled = a === 'start' || a === 'again';
		const r = ui.room, move = chairMove(b.dataset) || (a === 'target' ? { a: 'opts', target: Number(b.dataset.t) } : { a });
		// the tap before this one may still be on its way
		const send = async (n = 0) => { const res = await r.move(move); if (!res || res.code !== 'busy' || n > 40 || r.dead) return res; await new Promise((ok) => setTimeout(ok, 250)); return send(n + 1); };
		send().then((res) => {
			b.disabled = false;
			const err = ui.root.querySelector('[data-mx-err]');
			if (err && res && !res.ok && res.message) err.textContent = res.message;
		}, () => (b.disabled = false));
	});

	/* ---------------- league ---------------- */
	const league = createLeague({
		root: ui.root, api, calm,
		/** One match of the league; `at` = a saved one that goes on: { score, top, saves, down }. */
		play(l, i, at = null) {
			const G = LEAGUES[l], r = G.rivals[i];
			begin({ kind: 'league', to: G.to, league: l, rival: i }, { human, level: 'medium' });
			R.S.m[1].level = botOf(r);
			P = [person({ me: true, name: 'شما', av: playerAvatar('me'), look: myLook().svg, sub: G.name }), person({ bot: true, name: r.name, av: '', face: faceSvg(rivalFace(r.id), 40, COL[1]), look: rivalFace(r.id), sub: i === 4 ? 'غول آخر' : `بازی ${fa(i + 1)} از ۵` })];
			R.reset(1, 0, at ? at.score : [0, 0], 1.8);
			if (at) Object.assign(s, { top: at.top, saves: at.saves, down: at.down, intro: false });
			paint();
			players();
			status();
			go();
		},
		/** The pages of the league are open: no match behind them. */
		idle() { stop(); s = R = null; P = []; bar.innerHTML = ''; ui.status(''); paint(); },
		picked() { if (s && !online()) { const me = P.find((p) => p.me); if (me) me.look = myLook().svg; } paint(); },
	});

	/* ---------------- the loop ---------------- */
	const steer = (m, i, dt) => {
		let x = 0, y = 0;
		for (const set of local() ? [KEYMAP[i]] : KEYMAP) for (const c in set) if (keys.has(c)) { x += set[c][0]; y += set[c][1]; }
		x = Math.sign(x); y = Math.sign(y);
		m.key = x || y ? Math.min(1, (m.key || 0.35) + dt * 7) : 0; // short ramp: a tap is a small, exact move
		if (!m.key) return;
		const v = (KEY_V * m.key * dt) / Math.sqrt(x * x + y * y);
		m.tx = m.x + (wide ? -y : x) * v; // screen direction → table direction
		m.ty = m.y + (wide ? x : y) * v;
	};
	const costs = []; // ms of work per picture, for the tests
	const loop = (now) => {
		if (!running) return;
		raf = requestAnimationFrame(loop);
		if (!last) return void (last = now);
		const t = now - last, dt = Math.min(1 / 25, t / 1000);
		if (dt < 0.001) return;
		last = now;
		const from = performance.now(), was = s.count;
		wallT -= dt;
		shake.update(dt);
		parts.update(dt);
		floats.update(dt);
		humans().slice(0, 2).forEach((i) => steer(R.S.m[i], local() ? i : 0, dt));
		// online a slow picture must not slow the clock of the match down for the others
		for (let q = online() ? Math.min(0.5, t / 1000) : dt; q > 0.0005 && s && !s.done; q -= 1 / 25) R.frame(Math.min(q, 1 / 25));
		if (!s || !running) return;
		if (s.count) { const n = Math.ceil(R.S.hold / HZ / 0.6); if (n < s.count && n) { api.sfx('type'); s.count = n; } }
		else if (was) trailN = 0;
		if (R.S.phase === 'play' && (trailT += dt) > 1 / 90) { trailT = 0; const q = trail[trailN++ % trail.length]; Object.assign(q, R.shown()); }
		if (online()) net.frame(dt);
		if (running) draw();
		costs.push(performance.now() - from);
		if (costs.length > 1200) costs.shift();
	};

	/* ---------------- input ---------------- */
	const toTable = (e) => {
		const w = cv.toWorld(e.clientX, e.clientY), X = (w.x * view.scale - ox) / k, Y = (w.y * view.scale - oy) / k;
		return wide ? { x: W - Y, y: X } : { x: X, y: Y };
	};
	const aimAt = (e, seat) => {
		const w = toTable(e), m = R.S.m[seat];
		m.tx = w.x;
		m.ty = w.y + (e.pointerType === 'touch' ? (m.low ? -26 : 26) : 0); // keep the mallet visible above the finger
	};
	L.on(canvas, 'pointerdown', (e) => {
		if (!live() || !R) return;
		if (s.paused) return unhold();
		const list = humans();
		if (!list.length) return;
		if (e.pointerType === 'mouse') return aimAt(e, list[0]);
		const w = toTable(e), seat = list.length > 1 ? seatAt(w.x, w.y, s.flip, s.four) : list[0];
		if ([...ptr.values()].includes(seat)) return; // one finger per player
		ptr.set(e.pointerId, seat);
		try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
		aimAt(e, seat);
	});
	L.on(window, 'pointermove', (e) => {
		if (!live() || !R || s.paused || ui.layerOpen) return;
		const list = humans();
		if (e.pointerType === 'mouse') list.length && aimAt(e, list[0]);
		else if (ptr.has(e.pointerId)) aimAt(e, ptr.get(e.pointerId));
	});
	['pointerup', 'pointercancel'].forEach((t) => L.on(window, t, (e) => ptr.delete(e.pointerId)));
	L.on(window, 'keydown', (e) => {
		if (!live() || league.open || ui.layerOpen || e.ctrlKey || e.metaKey || e.altKey || (e.target.closest && e.target.closest('input,textarea,select,button,a,dialog'))) return;
		const c = e.code;
		if (c === 'KeyP' && !e.repeat) return s.paused ? unhold() : hold();
		if (c === 'Space' || c.startsWith('Arrow')) e.preventDefault();
		if (s.paused) { if ((c === 'Space' || c === 'Enter') && !e.repeat) unhold(); return; }
		keys.add(c);
	});
	L.on(window, 'keyup', (e) => keys.delete(e.code));
	// The shell does not auto-pause match engines, so this one looks after itself.
	L.on(window, 'blur', hold);
	L.on(document, 'visibilitychange', () => { document.hidden && hold(); online() && net.away(document.hidden); });
	const menuWatch = new MutationObserver(() => (ui.layerOpen ? hold() : unhold()));
	menuWatch.observe(ui.root.querySelector('[data-layer]'), { attributes: true, attributeFilter: ['hidden'] });

	fit(view);
	loadFont().then(() => !running && !dead && draw());

	const inst = {
		noAutoPause: true,
		/** Read by the QC tests. */
		get state() { return s && { ...s, S: R.S, score: shownScore(), phase: R.S.phase, puck: R.S.p, m: R.S.m, names: P.map((p) => p.name), wide }; },
		get match() { return R; },
		get net() { return net; },
		get league() { return league; },
		costs,
		/** Where a point of the table is on the screen (tests, recorder). */
		at(x, y) { const r = canvas.getBoundingClientRect(); return { x: r.left + ((sx(x, y) * k + ox) / view.w) * r.width, y: r.top + ((sy(x, y) * k + oy) / view.h) * r.height }; },
		/**
		 * For films: robots hold every mallet, nothing is saved, no run is started. Depends only on requestAnimationFrame, so a virtual clock works.
		 * { mode: '2v2' | '1v1', names: […], avatars: [{ style, hue } …], looks: [0…8 or a rival's id …], level or levels: [easy|medium|hard …],
		 *   to, score: [a, b], seed, table: 0…3, puck: 0…3, serve: seat, loop: true, tags: false }  Seats: 0 and 2 amber (lower / right end), 1 and 3 blue.
		 */
		demo(o = {}) {
			const f = o.mode !== '1v1', n = f ? 4 : 2, score = o.score || [0, 0];
			let q = (o.seed || 1) >>> 0;
			const rnd = () => { q = (q + 0x6d2b79f5) >>> 0; let t = Math.imul(q ^ (q >>> 15), 1 | q); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
			ui.hideLayer();
			league.close();
			net.stop();
			mode = null;
			begin({ kind: 'demo', four: f, to: o.to || 5, intro: false, pick: { m: 0, t: o.table || 0, p: o.puck || 0 }, again: o.loop ? () => inst.demo({ ...o, score: [0, 0], seed: (o.seed || 1) + 1 }) : null }, { level: o.level || 'hard', rnd });
			s.tags = o.tags !== false;
			P = Array.from({ length: n }, (_, i) => {
				const l = (o.looks || [])[i], a = (o.avatars || [])[i], av = a ? playerAvatar({ player: `demo-${i}`, avatar: a }) : robotFace(HUES[i]);
				return person({ name: (o.names || [])[i] || `بازیکن ${fa(i + 1)}`, av, look: l === undefined ? null : typeof l === 'string' ? rivalFace(l) : LOOKS[l].svg, sub: where(i & 1) });
			});
			(o.levels || []).forEach((l, i) => R.S.m[i] && (R.S.m[i].level = l));
			R.reset(1, o.serve || 0, score, 1.8);
			paint();
			players();
			status();
			go();
			return Promise.all(P.map((p) => picture((p.look ?? p.av) || '<g/>'))).then(() => true);
		},
		start(opts = {}) { clear(); ui.start(opts); },
		pause: hold,
		resume: unhold,
		serialize: () => (live() && !online() && kind() !== 'demo' && R.S.phase !== 'end' ? { v: 2, score: shownScore(), top: s.top, saves: s.saves, down: s.down, ...(kind() === 'league' ? { league: [s.league, s.rival] } : {}) } : null),
		restore(d) {
			if (!d || ![1, 2].includes(d.v) || !Array.isArray(d.score)) return;
			const at = (to) => ({ score: [0, 1].map((i) => clamp(Math.floor(Number(d.score[i])) || 0, 0, to - 1)), top: Number(d.top) || 0, saves: Number(d.saves) || 0, down: Number(d.down) || 0 });
			if (mode && mode.type === 'solo') return void (Array.isArray(d.league) && league.resume(d.league, at));
			if (!s) return;
			const v = at(R.S.to);
			Object.assign(s, { top: v.top, saves: v.saves, down: v.down, intro: false });
			R.S.score[0] = v.score[0]; R.S.score[1] = v.score[1];
			players();
			status();
			draw();
		},
		destroy() { dead = true; stop(); net.stop(); league.destroy(); L.off(); menuWatch.disconnect(); cv.destroy(); ui.destroy(); },
	};
	stage.kmprDebug = inst;
	current = inst;
	return inst;
}
export function destroy() { current && current.destroy(); current = null; }
