/**
 * «کاروان یخ» — an original road game: Tara or Yunus must bring the ice of the old ice house to the town's summer feast
 * before it melts, while Khan-Salar, who sells overpriced ice, sends his ice-cream vans to slow them down.
 * Seen from above; the car drives by itself. Drag (or arrows) to steer, snowballs fly by themselves, bump rivals sideways
 * off the road, pick up fuel, use the turbo. Four roads, a parade float at the end of each, a workshop in between.
 *
 * World: x is world px, everything that stands on the road has a screen y that moves down with the car's speed;
 * the road's centre and half width are functions of the travelled distance. Art: ice-art.js, sound: ice-music.js.
 */
import { CATALOG } from '../catalog.js';
import { store } from '../lib/store.js';
import { createCanvas, createLoop } from '../lib/canvas.js';
import { Particles, Shake, FloatTexts } from '../lib/fx.js';
import { fa, h, listeners, rand, pick, clamp, lerp, loadFont, FONT } from '../lib/util.js';
import { ART, FACES, rr, oval, poly } from './ice-art.js';
import { createIceSound } from './ice-music.js';

export const achievements = CATALOG['ice-caravan'].achievements;

const VH = 600, PY = 440;
const HEROES = {
	tara: { name: 'تارا', car: 'truck', about: 'مکانیک و راننده کامیون', perk: 'کامیون محکم؛ اگر چند ثانیه ضربه نخورد، سردخانه را تعمیر می‌کند', hw: 18, hh: 45, vmax: 430, ice: 100, soft: 1 },
	yunus: { name: 'یونس', car: 'trike', about: 'پیک شوخ سه‌چرخه', perk: 'کوچک و تیز؛ هر رد شدن از لب خطر کمی توربو می‌دهد', hw: 12, hh: 30, vmax: 600, ice: 78, soft: 1.12 },
};
const STAGES = [
	{ name: 'دشت نمک', len: 11500, v: 300, bend: 42, w: 1, ground: '#f3e3d9', spot: '#e4cdbf', road: '#cfa892', edge: '#fff7ef', props: ['shrub', 'shrub', 'tent', 'house'], boss: 'cone', hp: 48, bossName: 'بستنی غول‌پیکر' },
	{ name: 'دره کلوت‌ها', len: 12500, v: 320, bend: 105, w: 0.84, wall: 1, ground: '#d99a63', spot: '#c4824f', road: '#e6b884', edge: '#8a4f2e', props: ['kalut'], boss: 'pot', hp: 76, bossName: 'قوری داغ' },
	{ name: 'باد و شن', len: 13500, v: 335, bend: 70, w: 0.95, wind: 1, ground: '#e8bf7c', spot: '#d9aa62', road: '#cf9d5b', edge: '#f8e2b4', props: ['palm', 'shrub', 'house'], boss: 'sun', hp: 105, bossName: 'خورشید مقوایی' },
	{ name: 'شب جشن', len: 14500, v: 355, bend: 85, w: 0.92, night: 1, ground: '#3b4a7a', spot: '#33406b', road: '#56659b', edge: '#ffd676', props: ['house', 'palm', 'tent'], boss: 'stand', hp: 150, bossName: 'دکه خان‌سالار' },
];
const FOES = {
	van: { hw: 16, hh: 33, hp: 5, pts: 90, hit: 11 },
	scooter: { hw: 9, hh: 20, hp: 2, pts: 60, hit: 7 },
	samovar: { hw: 16, hh: 30, hp: 5, pts: 110, hit: 10 },
	khan: { hw: 18, hh: 45, hp: 999, pts: 0, hit: 12 },
	boss: { hw: 38, hh: 52, hp: 50, pts: 900, hit: 14 },
};
const SOLID = { rock: { hw: 22, hh: 16, hit: 17 }, crate: { hw: 17, hh: 17, hit: 9 }, camel: { hw: 12, hh: 26, hit: 12 } };
const UPS = [
	{ id: 'snow', name: 'برف‌انداز', text: ['پرتاب تندتر', 'دو گلوله با هم', 'گلوله درشت‌تر'] },
	{ id: 'body', name: 'سردخانه', text: ['ضربه‌ها یخ کمتری آب می‌کنند', 'جای یخ بیشتر', 'بدنه دولایه'] },
	{ id: 'motor', name: 'موتور', text: ['مصرف سوخت کمتر', 'فرمان تیزتر', 'یک جای توربو بیشتر'] },
];
const COST = [35, 70, 110];
const SAY = {
	start: [['tara', 'یخ‌ها بار شد. تا جشن شهر یک کویر راه داریم!'], ['yunus', 'اگر دیر برسیم، شربت آلبالو می‌ماند و آفتاب!']],
	khan: [['khan', 'یخ مجانی؟ پس من به کی یخ بفروشم؟'], ['khan', 'سایه چترم را هم کرایه می‌دهم؛ ساعتی!'], ['khan', 'کارناوال من از راه شما رد می‌شود. ببخشید، نمی‌شود!'], ['khan', 'امشب همه باید از دکه من بخرند!']],
	boss: [['yunus', 'این بستنی چرا اخم کرده؟'], ['tara', 'قوری به این بزرگی؟ از چای داغش دور بمان!'], ['yunus', 'خورشید کم بود، یکی هم خودش آورده!'], ['khan', 'دکه را خودم می‌رانم. حالا ببینیم!']],
	clear: [['tara', 'یک جاده کمتر. یخ‌ها هنوز سفت‌اند.'], ['yunus', 'از دره درآمدیم و هنوز آواز می‌خوانم!'], ['tara', 'شن رفت توی همه‌چیز، جز سردخانه.'], ['khan', 'باشد… یک لیوان شربت با یخ به من هم بدهید.']],
	fuel: ['tara', 'سوخت کم است؛ دبه سبز را از دست نده!'],
	melt: ['yunus', 'یخ دارد آب می‌شود، مواظب باش!'],
};
const TIPS = {
	fuel: 'دبه‌های سبز را بردار و توربو را نگه دار برای وقتی که لازم است.',
	rock: 'سنگ‌ها از دور پیدا هستند؛ زودتر جا عوض کن.', crate: 'جعبه‌ها همیشه یک راه باز می‌گذارند.',
	camel: 'شتر راه خودش را می‌رود؛ از پشت سرش رد شو.', tea: 'جای چای داغ روی جاده دایره قرمز دارد.',
	van: 'وقتی وانت بوق می‌زند، از کنارش برو یا خودت به پهلویش بزن.', wall: 'در دره وسط جاده بمان.',
};
let current = null;

export function mount(stage, api) {
	api.setRatio('16/10', '3/4');
	const calm = api.reducedMotion;
	const L = listeners(), parts = new Particles(calm ? 90 : 240), floats = new FloatTexts(), shake = new Shake(!calm);
	const sound = createIceSound();
	sound.enabled = !!store.player.sound;
	let s = null, dead = false, sprites = {}, dark = null, camX = 0, RW = 150, ready = false, talkT = 0, later = 0;
	const keys = new Set();
	let drag = null;

	/* ---------- DOM: talk strip, turbo button, choice panels ---------- */
	const ui = h(`<div class="ic"><div class="ic__talk" aria-live="polite" hidden><canvas width="112" height="112"></canvas><p><b></b><span></span></p></div>
		<button type="button" class="ic__turbo" aria-label="توربو" hidden><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5Z" fill="currentColor"/></svg><i></i></button>
		<div class="ic__panel" hidden></div></div>`);
	const talkEl = ui.querySelector('.ic__talk'), turboEl = ui.querySelector('.ic__turbo'), panel = ui.querySelector('.ic__panel');
	const face = (cv, who) => {
		const g = cv.getContext('2d');
		g.setTransform(cv.width / 100, 0, 0, cv.height / 100, 0, 0);
		g.clearRect(0, 0, 100, 100);
		FACES[who](g);
	};
	const talk = (line, time = 3.4) => {
		if (!line) return;
		face(talkEl.querySelector('canvas'), line[0]);
		talkEl.querySelector('b').textContent = line[0] === 'khan' ? 'خان‌سالار' : HEROES[line[0]].name;
		talkEl.querySelector('span').textContent = line[1];
		talkEl.hidden = false;
		talkT = time;
	};
	const paintTurbo = () => {
		turboEl.hidden = !s || s.mode !== 'play';
		turboEl.disabled = !s || !s.turbos;
		turboEl.querySelector('i').textContent = s ? fa(s.turbos) : '';
	};

	/* ---------- canvas ---------- */
	const mk = (w, hh, k, paint) => {
		const c = document.createElement('canvas');
		c.width = Math.max(1, Math.ceil(w * k));
		c.height = Math.max(1, Math.ceil(hh * k));
		const g = c.getContext('2d');
		g.scale(k, k);
		paint(g);
		return c;
	};
	const cv = createCanvas(stage, { vh: VH, onResize: () => { if (ready) { build(); if (!loop.running) draw(); } } });
	const { ctx, view } = cv;
	cv.canvas.classList.add('ic-canvas');
	cv.canvas.setAttribute('aria-label', 'جاده کویر از بالا؛ ماشین یخ وسط جاده');
	stage.appendChild(ui);
	const build = () => {
		sprites = {};
		RW = Math.min(165, view.vw * 0.42);
		// night: a dark sheet with a hole around the car and a headlight cone
		dark = mk(view.vw * 2, VH * 2, 0.4, (g) => {
			g.fillStyle = 'rgba(9,13,38,.8)';
			g.fillRect(0, 0, view.vw * 2, VH * 2);
			g.globalCompositeOperation = 'destination-out';
			let c = g.createRadialGradient(view.vw, VH, 20, view.vw, VH, 170);
			c.addColorStop(0, 'rgba(0,0,0,.95)');
			c.addColorStop(1, 'rgba(0,0,0,0)');
			g.fillStyle = c;
			g.fillRect(0, 0, view.vw * 2, VH * 2);
			c = g.createLinearGradient(0, VH, 0, VH - 430);
			c.addColorStop(0, 'rgba(0,0,0,.95)');
			c.addColorStop(1, 'rgba(0,0,0,0)');
			poly(g, [view.vw - 14, VH - 20, view.vw + 14, VH - 20, view.vw + 150, VH - 430, view.vw - 150, VH - 430], c);
		});
	};
	const sprite = (name) => {
		if (sprites[name]) return sprites[name];
		const [w, hh, paint] = ART[name];
		return (sprites[name] = { w, h: hh, img: mk(w, hh, view.scale * view.dpr, (g) => { g.translate(w / 2, hh / 2); paint(g); }) });
	};
	const put = (name, x, y, rot = 0, k = 1) => {
		const p = sprite(name);
		ctx.save();
		ctx.translate(x, y);
		if (rot) ctx.rotate(rot);
		if (k !== 1) ctx.scale(k, k);
		ctx.drawImage(p.img, -p.w / 2, -p.h / 2, p.w, p.h);
		ctx.restore();
	};

	/* ---------- road ---------- */
	const S = () => STAGES[s.stage];
	const centre = (d) => S().bend * (Math.sin(d / 880) + 0.45 * Math.sin(d / 390 + 1.3)) * clamp(d / 900, 0, 1);
	const half = (d) => RW * S().w * (1 + 0.1 * Math.sin(d / 640));
	const at = (y) => s.dist + PY - y; // distance of a screen row
	const seeded = (n) => { const v = Math.sin(n * 127.1 + s.stage * 311.7) * 43758.5453; return v - Math.floor(v); };

	/* ---------- run state ---------- */
	const H = () => HEROES[s.who];
	const iceMax = () => H().ice + (s.up.body >= 2 ? 25 : 0);
	const turboMax = () => 3 + (s.up.motor >= 3 ? 1 : 0);
	const fresh = (who) => ({ who, stage: 0, dist: 0, mode: 'play', t: 0, x: 0, y: PY, vx: 0, vy: 0, tx: null, ty: PY, v: 0, ice: HEROES[who].ice, fuel: 100, turbos: 1, turbo: 0, inv: 0, calmT: 0, scrap: 0, score: 0, up: { snow: 0, body: 0, motor: 0 },
		foes: [], solids: [], items: [], balls: [], teas: [], fire: 0, nextRow: 900, nextFoe: 1500, nextFuel: 2100, nextGoodie: 700, khanAt: 0, khanSaid: 0, boss: null, bossT: 0, downs: 0, rams: 0, lures: 0, near: 0, wind: 0, windT: 4, windDir: 1, clearT: 0, dry: 0, by: '', warnFuel: 0, warnIce: 0, dying: 0 });
	const hud = () => {
		api.hud({ level: `${fa(s.stage + 1)} از ${fa(STAGES.length)}`, levelLabel: 'جاده', extra: fa(s.scrap), extraLabel: 'قراضه' });
		paintTurbo();
	};
	const addScore = (n) => { s.score += n; };
	const float = (x, y, t, c = '#fff', px = 17) => floats.add(x, y, t, c, px);
	const puff = (x, y, color, n = 12, speed = 150, size = 5) => parts.burst(x, y, { n: calm ? Math.ceil(n / 2) : n, color, speed, size, life: 0.6 });

	const enterStage = (i) => {
		Object.assign(s, { stage: i, dist: 0, mode: 'play', x: 0, vx: 0, tx: null, ty: PY, y: PY, v: 120, fuel: 100, turbo: 0, inv: 2, foes: [], solids: [], items: [], balls: [], teas: [], nextRow: 900, nextFoe: 1500, nextFuel: 2100, nextGoodie: 600, khanSaid: 0, boss: null, clearT: 0, dry: 0, warnFuel: 0, warnIce: 0, wind: 0, windT: 4 });
		camX = 0;
		drag = null;
		parts.clear();
		floats.list.length = 0;
		panel.hidden = true;
		hud();
		sound.play(i, 1);
		talk(i ? null : pick(SAY.start));
		if (i === 2) api.unlock('sand');
	};
	const finish = (won) => {
		const m = fa(Math.round(s.meters || 0));
		sound.stop();
		talkEl.hidden = true;
		paintTurbo();
		const road = won ? `یخ به جشن رسید! ${H().name} خان‌سالار را جا گذاشت و ${fa(Math.round((s.ice / iceMax()) * 100))} درصد بار سالم ماند.` : `در «${S().name}» ${s.by === 'fuel' ? 'سوخت تمام شد' : 'همه یخ‌ها آب شد'}؛ ${m} متر رفتی.`;
		const best = s.rams ? ` ${fa(s.rams)} رقیب را با تنه از جاده بیرون کردی.` : s.downs ? ` ${fa(s.downs)} رقیب را با برف جا گذاشتی.` : '';
		api.over({ score: Math.round(s.score), meta: { result: won ? 'win' : 'loss', level: s.stage + 1, summary: `${road}${best}${won ? '' : ' ' + (TIPS[s.by] || TIPS.van)}` } });
	};
	const melt = (n, by, x = s.x, y = s.y) => {
		if (s.inv > 0 || s.mode !== 'play') return;
		n *= H().soft * (1 - 0.14 * Math.min(1, s.up.body) - (s.up.body >= 3 ? 0.16 : 0));
		s.ice -= n;
		s.inv = 0.75;
		s.calmT = 0;
		s.by = by;
		s.hurt = 1;
		shake.add(5, 0.25);
		puff(x, y, '#bff0ff', 12);
		float(s.x, s.y - 62, `−${fa(Math.ceil(n))} یخ`, '#ff5a5a');
		sound.fx('melt');
		api.sfx('hit');
		if (s.ice < 35 && !s.warnIce) { s.warnIce = 1; talk(SAY.melt); }
		if (s.ice <= 0) { s.ice = 0; s.mode = 'dying'; s.dying = 1.3; sound.stop(); api.sfx('over'); paintTurbo(); }
	};
	const turbo = () => {
		if (!s || s.mode !== 'play' || !s.turbos || s.turbo > 0 || !api.running) return;
		s.turbos--;
		s.turbo = 1.5;
		sound.fx('turbo');
		shake.add(3, 0.2);
		paintTurbo();
	};

	/* ---------- making the road busy ---------- */
	const roadX = (y, f, m = 0) => centre(at(y)) + f * (half(at(y)) - m);
	const free = (x, y, r) => s.solids.every((o) => Math.abs(o.x - x) > r + 20 || Math.abs(o.y - y) > 80);
	const spawnRow = () => {
		const p = s.dist / S().len, y = -90;
		const kinds = s.stage === 0 ? ['rock', 'crate', 'crate'] : ['rock', 'rock', 'crate'];
		if (s.stage !== 1 && s.stage !== 3 && Math.random() < 0.16) {
			const dir = pick([-1, 1]);
			s.solids.push({ kind: 'camel', x: roadX(y, -dir, 0), y, vx: dir * 42, rot: dir * 1.57 });
		} else {
			const gap = rand(-0.75, 0.75); // this part of the road stays open
			const n = Math.random() < 0.3 + 0.35 * p + 0.08 * s.stage ? 2 : 1;
			for (let i = 0; i < n; i++) {
				let f = rand(-0.95, 0.95);
				if (Math.abs(f - gap) < 0.55) f = gap + (f < gap ? -0.6 : 0.6);
				if (Math.abs(f) > 1) continue;
				s.solids.push({ kind: pick(kinds), x: roadX(y, f, 18), y: y - i * rand(0, 60), vx: 0, rot: rand(-0.25, 0.25) });
			}
		}
		s.nextRow = s.dist + rand(430, 700) - 90 * p - 25 * s.stage;
	};
	const spawnFoe = (kind, extra = {}) => {
		const F = FOES[kind], front = kind === 'samovar' || kind === 'khan' || kind === 'boss';
		const y = front ? -110 : VH + 60;
		const e = { kind, x: roadX(clamp(y, 0, VH), rand(-0.6, 0.6), 20), y, vx: 0, vy: 0, hp: F.hp + (kind === 'boss' || kind === 'khan' ? 0 : s.stage * 1.2), side: pick([-1, 1]), plan: 'flank', t: rand(0.8, 1.6), seed: rand(0, 6), kick: 0, flash: 0, bumpT: 0, ...extra };
		e.max = e.hp;
		s.foes.push(e);
		return e;
	};
	const spawnTea = (e, x, y, t = 0.95) => s.teas.push({ x0: e.x, y0: e.y + 20, x: clamp(x, roadX(y, -1), roadX(y, 1)), y, t, max: t });
	const drop = (kind, x, y) => s.items.push({ kind, x, y });
	const plan = () => {
		const st = S();
		if (!s.boss) {
			if (s.dist > s.nextRow) spawnRow();
			if (s.dist > s.nextFoe) {
				const cap = 1 + Math.min(3, Math.floor(s.stage * 0.7 + (s.dist / st.len) * 2));
				if (s.foes.filter((e) => e.kind !== 'khan').length < cap) spawnFoe(pick(s.stage === 0 && s.dist < 5000 ? ['scooter', 'van'] : ['scooter', 'scooter', 'van', 'van', 'samovar']));
				s.nextFoe = s.dist + rand(650, 1150) - s.stage * 90;
			}
			if (!s.khanSaid && s.dist > st.len * 0.52) {
				s.khanSaid = 1;
				spawnFoe('khan', { t: 7, toss: 1.2 });
				talk(SAY.khan[s.stage], 4);
				sound.fx('horn');
			}
			if (s.dist > st.len && !s.foes.some((e) => e.kind === 'khan')) {
				s.boss = spawnFoe('boss', { art: st.boss, x: centre(at(0)), hp: st.hp, t: 2.2, step: 0 });
				s.boss.max = st.hp;
				talk(SAY.boss[s.stage], 3.6);
				sound.speed(1.14);
				sound.fx('horn');
			}
		}
		if (s.dist > s.nextFuel) {
			const f = rand(-0.6, 0.6);
			drop('fuel', roadX(-60, f, 20), -60);
			s.nextFuel = s.dist + (s.boss ? 2500 : 3000);
		} else if (s.fuel < 24 && s.nextFuel > s.dist + 1000) s.nextFuel = s.dist + 900;
		if (s.dist > s.nextGoodie) {
			const f = rand(-0.7, 0.7), r = Math.random();
			if (r < 0.14) drop('turbo', roadX(-60, f, 20), -60);
			else if (r < 0.14 + (s.ice < iceMax() * 0.55 ? 0.24 : 0.1)) drop('block', roadX(-60, f, 20), -60);
			else for (let i = 0; i < 4; i++) drop('scrap', roadX(-60, clamp(f + Math.sin(i * 0.9) * 0.12, -0.85, 0.85), 16), -60 - i * 44);
			s.nextGoodie = s.dist + rand(620, 1000);
		}
	};

	/* ---------- rules ---------- */
	const down = (e, how) => {
		if (e.gone) return;
		e.gone = 1;
		if (e.kind === 'boss') return bossDown(e);
		const F = FOES[e.kind], pts = Math.round(F.pts * (how === 'ram' || how === 'lure' ? 1.6 : 1) * (1 + s.stage * 0.2));
		addScore(pts);
		s.downs++;
		if (how === 'ram') s.rams++;
		if (how === 'lure') { s.lures++; api.unlock('lure'); }
		if (s.downs === 1) api.unlock('first');
		if (s.rams === 10) api.unlock('ram10');
		float(e.x, e.y - 30, how === 'ram' ? `بیرون! +${fa(pts)}` : how === 'lure' ? `خورد به سنگ! +${fa(pts)}` : `+${fa(pts)}`, '#ffe27a', how ? 19 : 16);
		puff(e.x, e.y, '#fff', 14, 170, 7);
		puff(e.x, e.y, '#ff8fb1', 8, 120, 5);
		for (let i = 0; i < (e.kind === 'scooter' ? 1 : 2); i++) drop('scrap', e.x + rand(-16, 16), e.y + rand(-16, 16));
		sound.fx('bump');
		api.sfx('coin');
		// the rival spins out and stays behind
		s.solids.push({ kind: 'wreck', art: e.kind, x: e.x, y: e.y, vx: (e.kick || 0) * 0.4, rot: 0, spin: rand(4, 7) * (e.kick < 0 ? -1 : 1), soft: 1 });
	};
	const bossDown = (e) => {
		addScore(FOES.boss.pts * (s.stage + 1));
		shake.add(9, 0.6);
		for (let i = 0; i < 5; i++) puff(e.x + rand(-30, 30), e.y + rand(-40, 40), pick(['#fff', '#ffd23f', '#ff6f91', '#7ce0ff']), 16, 260, 7);
		sound.fx('bump');
		api.sfx('level');
		float(e.x, e.y, 'جا ماند!', '#fff', 26);
		s.solids.push({ kind: 'wreck', art: e.art, x: e.x, y: e.y, vx: 0, rot: 0, spin: 1.2, soft: 1 });
		s.boss = null;
		s.teas.length = 0;
		s.mode = 'clear';
		s.clearT = 2.4;
		s.inv = 9;
		const bonus = Math.round(300 * (s.stage + 1) + s.ice * 5);
		addScore(bonus);
		float(s.x, s.y - 80, `یخ سالم: +${fa(bonus)}`, '#bff0ff', 20);
		if (s.ice >= iceMax() * 0.8) api.unlock('cool');
		if (s.stage === 1) api.unlock('valley');
		if (s.stage === STAGES.length - 1) api.unlock('feast');
		talk(SAY.clear[s.stage], 3.2);
		paintTurbo();
	};
	const hurtFoe = (e, n) => {
		e.flash = 0.12;
		if (e.kind === 'khan') { // cannot be stopped, but he loses coins
			e.pay = (e.pay || 0) + n;
			if (e.pay >= 6) { e.pay = 0; drop('scrap', e.x + rand(-14, 14), e.y + 40); }
			return;
		}
		e.hp -= n;
		if (e.hp <= 0) down(e, '');
	};
	const pushOff = (e, dir, power) => { e.kick = dir * power; e.kickT = 0.45; };

	const steer = (dt) => {
		const top = H().vmax * (s.up.motor >= 2 ? 1.22 : 1);
		const kx = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), ky = (keys.has('d') ? 1 : 0) - (keys.has('u') ? 1 : 0);
		let want = 0, wy = 0;
		if (kx || ky) {
			s.tx = null;
			want = kx * top * 0.72;
			wy = ky * 230;
			s.ty = s.y;
		} else if (s.tx !== null) {
			want = clamp((s.tx - s.x) * 13, -top, top);
			wy = clamp((s.ty - s.y) * 9, -330, 330);
		}
		s.vx += (want - s.vx) * (1 - Math.exp(-16 * dt));
		s.vy += (wy - s.vy) * (1 - Math.exp(-14 * dt));
		s.x += (s.vx + s.wind) * dt;
		s.y = clamp(s.y + s.vy * dt, 250, VH - 62);
		if (s.tx !== null) s.tx += s.wind * dt;
		// edges
		const c = centre(at(s.y)), w = half(at(s.y)) - H().hw * 0.6, off = Math.abs(s.x - c) - w;
		s.off = 0;
		if (off > 0) {
			const side = Math.sign(s.x - c);
			if (S().wall) {
				s.x = c + side * w;
				if (s.tx !== null) s.tx = c + side * (w - 6);
				if (s.inv <= 0 && side * s.vx > 60) { melt(8, 'wall', s.x + side * 16); s.vx = -side * 220; }
			} else {
				s.x = c + side * Math.min(w + 26, w + off);
				if (s.tx !== null && side * (s.tx - s.x) > 12) s.tx = s.x + side * 12;
				s.off = 1;
			}
		}
	};
	const think = (e, dt) => {
		const F = FOES[e.kind], c = centre(at(clamp(e.y, 0, VH))), w = half(at(clamp(e.y, 0, VH))) - F.hw;
		e.t -= dt;
		let tx = e.x, ty = e.y, sx = 190, sy = 190;
		if (e.kind === 'boss') {
			tx = c + Math.sin(s.t * 0.9 + e.seed) * w * 0.75;
			ty = 108;
			sx = 120 + s.stage * 20;
			sy = 150;
			if (e.t <= 0 && e.y > 60) {
				const mode = e.step++ % (s.stage ? 3 : 2);
				if (mode === 0) { // a fan of tea with a way through
					const n = 2 + Math.min(2, s.stage), open = Math.floor(rand(0, n + 1));
					for (let i = 0; i <= n; i++) if (i !== open) spawnTea(e, roadX(PY, lerp(-0.85, 0.85, i / n)), clamp(s.y + rand(-20, 10), 300, 520), 1.15);
				} else if (mode === 1) {
					const f = clamp((s.x - c) / w, -0.6, 0.6);
					for (let i = 0; i < 2 + (s.stage > 1 ? 1 : 0); i++) s.solids.push({ kind: 'crate', x: clamp(roadX(e.y, f + (i - 0.5) * 0.7, 18), roadX(e.y, -0.95, 18), roadX(e.y, 0.95, 18)), y: e.y + 60 + i * 26, vx: 0, rot: rand(-0.3, 0.3) });
				} else if (s.foes.length < 3) spawnFoe(s.stage > 1 && Math.random() < 0.5 ? 'van' : 'scooter');
				e.t = Math.max(1.35, 2.5 - s.stage * 0.22 - (1 - e.hp / e.max) * 0.5);
			}
		} else if (e.kind === 'khan') {
			tx = c + Math.sin(s.t * 1.4) * w * 0.7;
			ty = e.t > 0 ? 120 : -200;
			sy = e.t > 0 ? 170 : 330;
			e.toss -= dt;
			if (e.toss <= 0 && e.t > 0.6 && e.y > 40) { spawnTea(e, s.x + rand(-26, 26), clamp(s.y - 10, 300, 520)); e.toss = 1.25 - s.stage * 0.08; }
		} else if (e.kind === 'samovar') {
			tx = clamp(s.x + Math.sin(s.t + e.seed) * 70, c - w, c + w);
			ty = 120 + Math.sin(e.seed) * 25;
			sx = 110;
			if (e.t <= 0 && e.y > 30) { spawnTea(e, s.x + clamp(s.vx * 0.25, -50, 50), clamp(s.y, 300, 520)); e.t = 2.5 - s.stage * 0.2; }
		} else {
			// vans and scooters come alongside, honk, then swing in
			const beside = (e.kind === 'van' ? 88 : 70) * e.side;
			if (Math.abs(s.x + beside - c) > w + 6) e.side *= -1;
			if (e.plan === 'flank') {
				tx = s.x + beside + (e.kind === 'scooter' ? Math.sin(s.t * 3 + e.seed) * 16 : 0);
				ty = s.y + (e.kind === 'van' ? 0 : -14);
				sx = e.kind === 'van' ? 200 : 270;
				if (e.t <= 0 && Math.abs(e.y - s.y) < 46) { e.plan = 'honk'; e.t = 0.55; e.side = e.x > s.x ? 1 : -1; sound.fx('horn'); }
			} else if (e.plan === 'honk') {
				tx = e.x + e.side * 14;
				ty = s.y;
				if (e.t <= 0) { e.plan = 'ram'; e.t = 0.6; }
			} else {
				tx = e.x - e.side * 120;
				ty = s.y;
				sx = e.kind === 'van' ? 330 : 380;
				if (e.t <= 0) { e.plan = 'flank'; e.t = rand(1.5, 2.6) - s.stage * 0.12; }
			}
		}
		if (e.kickT > 0) {
			e.kickT -= dt;
			e.vx = e.kick;
		} else e.vx += (clamp((tx - e.x) * 5, -sx, sx) - e.vx) * (1 - Math.exp(-8 * dt));
		e.vy += (clamp((ty - e.y) * 3, -sy, sy) - e.vy) * (1 - Math.exp(-6 * dt));
		e.x += e.vx * dt;
		e.y += e.vy * dt;
		if (e.flash > 0) e.flash -= dt;
		const over = Math.abs(e.x - c) - w;
		if (over > 0) {
			if (e.kickT > 0 && e.kind !== 'boss' && e.kind !== 'khan' && over > 8) return down(e, 'ram');
			if (!(e.kickT > 0)) e.x = c + Math.sign(e.x - c) * w;
		}
		if (e.kind === 'boss' || e.kind === 'khan') return;
		for (const o of s.solids) {
			const k = SOLID[o.kind];
			if (k && o.y > 0 && Math.abs(o.x - e.x) < (k.hw + F.hw) * 0.8 && Math.abs(o.y - e.y) < (k.hh + F.hh) * 0.75) {
				if (o.kind !== 'camel') { o.gone = 1; puff(o.x, o.y, '#c79a6a', 10); return down(e, Math.abs(e.y - s.y) < 130 ? 'lure' : ''); }
			}
		}
	};
	const touch = (e) => {
		const F = FOES[e.kind], hh = H(), dx = e.x - s.x, dy = e.y - s.y;
		const ox = F.hw + hh.hw - Math.abs(dx), oy = F.hh + hh.hh - Math.abs(dy);
		if (ox <= 0 || oy <= 0 || e.bumpT > s.t) return;
		const dir = Math.sign(dx) || 1;
		e.bumpT = s.t + 0.35;
		sound.fx('bump');
		shake.add(3, 0.15);
		puff(s.x + dx / 2, s.y + dy / 2, '#ffe27a', 7, 160, 3.5);
		if (e.kind === 'boss' || e.kind === 'khan') {
			if (s.turbo > 0) { hurtFoe(e, 11); s.turbo = 0; s.ty = s.y = Math.min(VH - 62, s.y + 60); float(e.x, e.y + 40, 'تنه!', '#fff', 22); s.inv = 0.8; }
			else { melt(F.hit, 'van'); s.ty = Math.min(VH - 62, s.y + 70); s.vy = 300; }
			return;
		}
		// whoever moves in harder wins the bump; the turbo always does
		const mine = dir * s.vx, theirs = -dir * e.vx;
		if (s.turbo > 0 || (mine > 95 && mine > theirs * 0.6)) {
			pushOff(e, dir, s.turbo > 0 ? 560 : 430);
			hurtFoe(e, s.turbo > 0 ? 5 : 2);
			if (!e.gone) float(e.x, e.y - 30, 'تنه!', '#fff', 16);
		} else {
			pushOff(e, dir, 190);
			if (e.plan === 'ram') { e.plan = 'flank'; e.t = rand(1.4, 2.2); }
			s.vx -= dir * 260;
			if (s.tx !== null) s.tx -= dir * 34;
			melt(F.hit, 'van', s.x + dir * hh.hw);
		}
	};

	const update = (dt) => {
		parts.update(dt);
		floats.update(dt);
		shake.update(dt);
		if (talkT > 0 && (talkT -= dt) <= 0) talkEl.hidden = true;
		s.t += dt;
		if (s.hurt > 0) s.hurt = Math.max(0, s.hurt - dt * 2.5);
		const st = S(), playing = s.mode === 'play';
		let target = st.v * (1 + 0.12 * clamp(s.dist / st.len, 0, 1)) * (s.off ? 0.68 : 1) * (s.turbo > 0 ? 1.75 : 1);
		if (s.mode === 'dying') target = 0;
		if (playing && s.fuel <= 0) {
			target = 0;
			s.dry += dt;
			if (s.dry > 3.2 || s.v < 26) { s.by = 'fuel'; s.mode = 'dying'; s.dying = 0.9; sound.stop(); api.sfx('over'); paintTurbo(); }
		} else s.dry = 0;
		s.v += (target - s.v) * (1 - Math.exp(-(target ? 2.6 : 1.1) * dt));
		const dy = s.v * dt;
		s.dist += dy;
		s.meters = (s.meters || 0) + dy / 12;
		sound.engine(s.v / 400);
		if (s.mode === 'dying') {
			s.dying -= dt;
			if (Math.random() < dt * 26) puff(s.x + rand(-12, 12), s.y, s.by === 'fuel' ? '#c9c2bb' : '#bff0ff', 1, 60, 9);
			moveRest(dy, dt);
			if (s.dying <= 0) { s.mode = 'over'; loop.stop(); finish(false); }
			return;
		}
		if (playing) {
			addScore(dy / 14);
			s.fuel -= (dy / 118) * (s.turbo > 0 ? 1.25 : 1) * (s.up.motor >= 1 ? 0.84 : 1);
			if (s.fuel < 25 && !s.warnFuel) { s.warnFuel = 1; talk(SAY.fuel); }
			if (s.fuel > 45) s.warnFuel = 0;
			if (s.fuel < 0) s.fuel = 0;
			if (s.inv > 0) s.inv -= dt;
			if (s.turbo > 0) s.turbo -= dt;
			s.calmT += dt;
			if (s.who === 'tara' && s.calmT > 4 && s.ice < iceMax() * 0.7) s.ice += dt * 1.7;
			if (st.wind) {
				s.windT -= dt;
				if (s.windT <= 0) {
					if (s.wind) { s.wind = 0; s.windT = rand(3, 5.5); }
					else { s.windDir = pick([-1, 1]); s.wind = s.windDir * 85; s.windT = rand(1.6, 2.6); talkWind(); }
				}
			}
			plan();
		}
		steer(dt);
		camX += (lerp(centre(at(s.y - 90)), s.x, 0.3) - camX) * (1 - Math.exp(-5 * dt));
		if (playing) {
			for (const e of s.foes) if (!e.gone) { think(e, dt); if (!e.gone) touch(e); }
			shoot(dt);
			if (s.score >= 15000) api.unlock('s15k');
		} else for (const e of s.foes) { e.y += dy * 0.7; }
		moveRest(dy, dt);
		s.foes = s.foes.filter((e) => !e.gone && e.y < VH + 170 && !(e.kind === 'khan' && e.t < 0 && e.y < -120));
		if (s.mode === 'clear' && (s.clearT -= dt) <= 0) {
			loop.stop();
			sound.stop();
			if (s.stage === STAGES.length - 1) { s.mode = 'over'; addScore(3000 + s.ice * 20); api.setScore(Math.round(s.score)); finish(true); }
			else shop();
			return;
		}
		api.setScore(Math.round(s.score));
	};
	const talkWind = () => float(s.x, s.y - 100, s.windDir > 0 ? 'باد به راست!' : 'باد به چپ!', '#fff', 19);
	const shoot = (dt) => {
		s.fire -= dt;
		if (s.fire > 0) return;
		let best = null, bd = 1e9;
		for (const e of s.foes) {
			if (e.gone || e.y < -20 || e.y > s.y + 90) continue;
			const d = Math.hypot(e.x - s.x, e.y - s.y) + (e.kind === 'boss' ? 60 : 0) + (e.kind === 'khan' ? 90 : 0);
			if (d < 560 && d < bd) { bd = d; best = e; }
		}
		if (!best) return;
		s.fire = s.up.snow >= 1 ? 0.19 : 0.26;
		const a = Math.atan2(best.y + best.vy * 0.1 - s.y, best.x + best.vx * 0.15 - s.x), twin = s.up.snow >= 2 ? [-0.07, 0.07] : [0];
		for (const o of twin) s.balls.push({ x: s.x + Math.cos(a) * 18, y: s.y + Math.sin(a) * 26, vx: Math.cos(a + o) * 680, vy: Math.sin(a + o) * 680, t: 0.75, r: s.up.snow >= 3 ? 6 : 4.4, n: (s.up.snow >= 3 ? 1.35 : 1) * (twin.length > 1 ? 0.72 : 1) });
		sound.fx('throw');
	};
	const moveRest = (dy, dt) => {
		const hh = H(), live = s.mode === 'play';
		for (const b of s.balls) {
			b.x += b.vx * dt;
			b.y += b.vy * dt;
			b.t -= dt;
			for (const e of s.foes) {
				const F = FOES[e.kind];
				if (!e.gone && Math.abs(b.x - e.x) < F.hw + b.r && Math.abs(b.y - e.y) < F.hh + b.r) { b.t = 0; hurtFoe(e, b.n); puff(b.x, b.y, '#fff', 4, 90, 4); sound.fx('splat'); break; }
			}
		}
		s.balls = s.balls.filter((b) => b.t > 0);
		for (const o of s.solids) {
			o.y += dy;
			o.x += (o.vx || 0) * dt;
			if (o.spin) { o.rot += o.spin * dt; o.spin *= 1 - 1.4 * dt; }
			const k = SOLID[o.kind];
			if (!k || !live || o.gone) continue;
			const ax = Math.abs(o.x - s.x), ay = Math.abs(o.y - s.y), rx = (k.hw + hh.hw) * 0.86, ry = (k.hh + hh.hh) * 0.86;
			if (ax < rx && ay < ry) {
				o.gone = o.kind !== 'camel';
				if (s.turbo > 0 && o.kind === 'crate') { addScore(20); float(o.x, o.y, `+${fa(20)}`, '#ffe27a'); puff(o.x, o.y, '#d79a55', 12); sound.fx('bump'); continue; }
				puff(o.x, o.y, o.kind === 'crate' ? '#d79a55' : '#b98a63', 12);
				if (s.inv <= 0) { s.v *= 0.55; melt(k.hit, o.kind, o.x, o.y); }
			} else if (!o.near && ax < rx + 15 && ay < ry * 0.5 && s.inv <= 0) {
				o.near = 1;
				s.near++;
				addScore(15);
				float(s.x, s.y - 58, 'از لب خطر!', '#fff', 14);
				if (s.who === 'yunus' && s.near % 4 === 0 && s.turbos < turboMax()) { s.turbos++; paintTurbo(); }
			}
		}
		s.solids = s.solids.filter((o) => !o.gone && o.y < VH + 120);
		for (const it of s.items) {
			it.y += dy;
			const dx = s.x - it.x, d = s.y - it.y, r = Math.hypot(dx, d);
			if (live && it.kind === 'scrap' && r < 85) { it.x += dx * 7 * dt; it.y += d * 7 * dt; }
			if (!live || Math.abs(dx) > hh.hw + 17 || Math.abs(d) > hh.hh + 14) continue;
			it.gone = 1;
			if (it.kind === 'scrap') { s.scrap++; addScore(8); hud(); api.sfx('coin'); }
			else if (it.kind === 'fuel') { s.fuel = Math.min(100, s.fuel + 36); float(s.x, s.y - 60, '+ سوخت', '#7dffb2'); api.sfx('jump'); }
			else if (it.kind === 'turbo') { if (s.turbos < turboMax()) s.turbos++; else addScore(50); float(s.x, s.y - 60, '+ توربو', '#ffb09f'); paintTurbo(); api.sfx('jump'); }
			else { s.ice = Math.min(iceMax(), s.ice + 16); float(s.x, s.y - 60, '+ یخ', '#bff0ff'); api.sfx('jump'); }
		}
		s.items = s.items.filter((i) => !i.gone && i.y < VH + 60);
		for (const c of s.teas) {
			c.t -= dt;
			if (c.t > 0) continue;
			puff(c.x, c.y, '#c8662b', 12, 150, 5);
			puff(c.x, c.y, '#fff3e0', 6, 80, 8);
			if (live && Math.abs(c.x - s.x) < 21 + hh.hw && Math.abs(c.y - s.y) < 21 + hh.hh * 0.8) melt(12, 'tea', c.x, c.y);
		}
		s.teas = s.teas.filter((c) => c.t > 0);
	};

	/* ---------- drawing ---------- */
	const drawGround = () => {
		const st = S(), vw = view.vw, ox = vw / 2 - camX;
		ctx.fillStyle = st.ground;
		ctx.fillRect(-10, -10, vw + 20, VH + 20);
		// soft spots
		ctx.fillStyle = st.spot;
		const cell = 150, first = Math.floor((s.dist - (VH - PY)) / cell) - 1;
		for (let i = first; i < first + 7; i++) for (let k = -4; k <= 4; k++) {
			const q = seeded(i * 13 + k * 7), x = ox + k * 190 + q * 150, y = PY - (i * cell - s.dist) - q * 90;
			if (x > -60 && x < vw + 60) oval(ctx, x, y, 26 + q * 34, 9 + q * 10, st.spot);
		}
		// road
		const step = 24, rows = [];
		for (let y = -step; y <= VH + step; y += step) { const d = at(y); rows.push([ox + centre(d), half(d), y]); }
		const band = (k, extra, fill) => {
			ctx.fillStyle = fill;
			ctx.beginPath();
			rows.forEach(([c, w, y]) => ctx.lineTo(c - w * k - extra, y));
			for (let i = rows.length - 1; i >= 0; i--) ctx.lineTo(rows[i][0] + rows[i][1] * k + extra, rows[i][2]);
			ctx.fill();
		};
		if (st.wall) band(1, 34, '#a8663f');
		band(1, 7, st.edge);
		band(1, 0, st.road);
		ctx.strokeStyle = 'rgba(0,0,0,.09)';
		ctx.lineWidth = 9;
		for (const f of [-0.42, -0.24, 0.24, 0.42]) { ctx.beginPath(); rows.forEach(([c, w, y]) => ctx.lineTo(c + w * f, y)); ctx.stroke(); }
		ctx.strokeStyle = st.night ? 'rgba(255,230,160,.5)' : 'rgba(255,255,255,.6)';
		ctx.lineWidth = 4;
		ctx.setLineDash([26, 30]);
		ctx.lineDashOffset = -(s.dist % 56);
		ctx.beginPath();
		rows.forEach(([c, , y]) => ctx.lineTo(c, y));
		ctx.stroke();
		ctx.setLineDash([]);
		// things beside the road
		const gap = st.wall ? 105 : 175, a = Math.floor((s.dist - (VH - PY) - 120) / gap);
		for (let i = a; i < a + Math.ceil((VH + 300) / gap) + 1; i++) for (const side of [-1, 1]) {
			const q = seeded(i * 3 + side);
			if (!st.wall && q < 0.25) continue;
			const d = i * gap + (side > 0 ? gap / 2 : 0), y = PY - (d - s.dist), name = st.props[Math.floor(seeded(i * 7 + side * 3 + 0.5) * st.props.length)];
			const x = ox + centre(d) + side * (half(d) + (st.wall ? 58 : 66 + q * 90));
			if (x > -90 && x < vw + 90 && y > -90 && y < VH + 90) put(name, x, y, name === 'kalut' ? (q - 0.5) * 0.5 : 0, name === 'kalut' ? 0.9 + q * 0.35 : 1);
		}
	};
	const shadow = (x, y, w, hh) => oval(ctx, x + 5, y + 6, w, hh, 'rgba(30,18,10,.2)');
	const bar = (x, y, w, v, col, name, blink) => {
		rr(ctx, x, y, w, 15, 7.5, 'rgba(16,14,20,.72)');
		if (v > 0.02) rr(ctx, x + 2.5, y + 2.5, Math.max(10, (w - 5) * clamp(v, 0, 1)), 10, 5, blink && Math.sin(s.t * 12) > 0 ? '#ff5a5a' : col);
		ctx.font = `800 11px ${FONT}`;
		ctx.textBaseline = 'middle';
		ctx.textAlign = 'right';
		ctx.fillStyle = 'rgba(16,14,20,.72)';
		const tw = ctx.measureText(name).width;
		rr(ctx, x + w - tw - 12, y + 18, tw + 12, 17, 8, 'rgba(16,14,20,.72)');
		ctx.fillStyle = '#fff';
		ctx.fillText(name, x + w - 6, y + 27);
	};
	const draw = () => {
		cv.reset();
		ctx.direction = 'rtl';
		if (!s) { s = fresh('tara'); s.mode = 'idle'; }
		const vw = view.vw, ox = vw / 2 - camX, st = S();
		ctx.save();
		shake.apply(ctx);
		drawGround();
		ctx.translate(ox, 0);
		for (const c of s.teas) {
			const k = 1 - c.t / c.max;
			oval(ctx, c.x, c.y, 21, 21, 'rgba(230,57,86,.28)');
			ctx.strokeStyle = '#e63956';
			ctx.lineWidth = 2.5;
			ctx.beginPath();
			ctx.arc(c.x, c.y, 21 * k + 1, 0, 7);
			ctx.stroke();
		}
		for (const i of s.items) { shadow(i.x, i.y, 11, 9); put(i.kind, i.x, i.y, 0, 1 + (calm ? 0 : Math.sin(s.t * 6 + i.x) * 0.07)); }
		for (const o of s.solids) { if (o.kind !== 'wreck') shadow(o.x, o.y, 20, 16); put(o.kind === 'wreck' ? o.art : o.kind, o.x, o.y, o.rot || 0); }
		for (const e of s.foes) {
			const F = FOES[e.kind];
			shadow(e.x, e.y, F.hw + 2, F.hh);
			put(e.kind === 'boss' ? e.art : e.kind, e.x, e.y, clamp(e.vx / 900, -0.3, 0.3), e.flash > 0 ? 1.06 : 1);
			if (e.plan === 'honk') { // warning mark
				oval(ctx, e.x, e.y - F.hh - 14, 10, 10, '#e63956');
				rr(ctx, e.x - 1.6, e.y - F.hh - 20, 3.2, 8, 1.4, '#fff');
				oval(ctx, e.x, e.y - F.hh - 9, 1.8, 1.8, '#fff');
			}
		}
		const blocks = clamp(Math.ceil((s.ice / iceMax()) * 6), 0, 6);
		if (s.v > 60 && !calm && s.mode !== 'over' && Math.random() < 0.5) parts.burst(s.x + rand(-14, 14), s.y + H().hh, { n: 1, color: s.turbo > 0 ? '#ffb14a' : 'rgba(255,248,235,.8)', speed: 50, size: s.turbo > 0 ? 9 : 7, life: 0.45, angle: 1.57, spread: 1 });
		if (!(s.inv > 0 && s.inv < 5 && s.mode === 'play' && Math.sin(s.t * 34) > 0.35)) {
			shadow(s.x, s.y, H().hw + 4, H().hh);
			if (s.turbo > 0) poly(ctx, [s.x - 9, s.y + H().hh, s.x + 9, s.y + H().hh, s.x, s.y + H().hh + 26 + Math.sin(s.t * 50) * 7], '#ffb14a');
			put(H().car + blocks, s.x, s.y, clamp(s.vx / 1500, -0.28, 0.28));
		}
		for (const b of s.balls) { oval(ctx, b.x, b.y, b.r + 1.2, b.r + 1.2, '#7fb6d6'); oval(ctx, b.x, b.y, b.r, b.r, '#fff'); }
		for (const c of s.teas) { // the flying glass
			const k = 1 - c.t / c.max, x = lerp(c.x0, c.x, k), y = lerp(c.y0, c.y, k) - Math.sin(k * 3.14) * 46;
			oval(ctx, x, y, 8, 8, '#fff3e0', 1.4);
			oval(ctx, x, y, 5.4, 5.4, '#c8662b');
		}
		parts.draw(ctx);
		ctx.translate(-ox, 0);
		if (st.night && dark) {
			ctx.drawImage(dark, ox + s.x - vw, s.y - VH, vw * 2, VH * 2);
			ctx.translate(ox, 0);
			for (const e of s.foes) for (const k of [-1, 1]) oval(ctx, e.x + k * FOES[e.kind].hw * 0.6, e.y + FOES[e.kind].hh - 3, 3.6, 3, '#ff6b5a');
			for (const i of s.items) oval(ctx, i.x, i.y, 15, 15, 'rgba(255,226,122,.2)');
			for (const c of s.teas) { ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y, 21, 0, 7); ctx.stroke(); }
			ctx.translate(-ox, 0);
		}
		if (st.wind) {
			const strong = s.wind ? 1 : 0.45;
			ctx.fillStyle = `rgba(232,191,124,${0.12 + 0.2 * strong})`;
			ctx.fillRect(-10, -10, vw + 20, VH + 20);
			if (!calm) {
				ctx.strokeStyle = 'rgba(255,240,205,.6)';
				ctx.lineWidth = 2;
				for (let i = 0; i < 26 * strong; i++) {
					const y = (i * 97 + s.t * 210) % VH, x = (((i * 173 + s.t * 620 * s.windDir) % (vw + 120)) + vw + 120) % (vw + 120) - 60;
					ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - s.windDir * 46, y - 12); ctx.stroke();
				}
			}
			const g = ctx.createRadialGradient(vw / 2, s.y - 80, 150, vw / 2, s.y - 80, 470);
			g.addColorStop(0, 'rgba(214,164,88,0)');
			g.addColorStop(1, 'rgba(214,164,88,.92)');
			ctx.fillStyle = g;
			ctx.fillRect(-10, -10, vw + 20, VH + 20);
		}
		ctx.translate(ox, 0);
		floats.draw(ctx);
		ctx.restore();
		if (s.hurt > 0 && !calm) { ctx.fillStyle = `rgba(230,57,86,${s.hurt * 0.2})`; ctx.fillRect(0, 0, vw, VH); }
		if (s.mode === 'idle' || s.mode === 'pick') return;
		// gauges
		const w = Math.min(150, vw * 0.36);
		bar(vw - w - 12, 12, w, s.ice / iceMax(), '#7ce0ff', 'یخ', s.ice < 30);
		bar(12, 12, w, s.fuel / 100, '#49d98a', 'سوخت', s.fuel < 25);
		const b = s.boss, mid = vw - 2 * w - 48;
		if (b) {
			const bw = Math.min(260, vw - 60), x = (vw - bw) / 2;
			rr(ctx, x, 56, bw, 13, 6.5, 'rgba(16,14,20,.75)');
			rr(ctx, x + 2, 58, Math.max(9, (bw - 4) * clamp(b.hp / b.max, 0, 1)), 9, 4.5, '#ff6f91');
			ctx.font = `800 12px ${FONT}`;
			ctx.textAlign = 'center';
			ctx.fillStyle = '#fff';
			ctx.strokeStyle = 'rgba(16,14,20,.75)';
			ctx.lineWidth = 3;
			ctx.strokeText(st.bossName, vw / 2, 81);
			ctx.fillText(st.bossName, vw / 2, 81);
		} else if (mid > 40) { // the way to the town
			const x = 12 + w + 24, k = clamp(s.dist / st.len, 0, 1);
			rr(ctx, x, 17, mid, 5, 2.5, 'rgba(16,14,20,.45)');
			oval(ctx, x + 3, 19.5, 5, 5, '#ffd23f', 1.2);
			oval(ctx, x + mid - 3 - (mid - 6) * k, 19.5, 6, 6, '#17c3b2', 1.6);
		}
		if (s.stage === 0 && s.dist < 1500 && s.mode === 'play') {
			ctx.globalAlpha = clamp((1500 - s.dist) / 400, 0, 1);
			ctx.font = `800 16px ${FONT}`;
			ctx.textAlign = 'center';
			const t = api.touch ? 'انگشتت را بکش تا ماشین برود' : 'با جهت‌ها یا موس بران؛ Space توربو';
			const tw = ctx.measureText(t).width;
			rr(ctx, vw / 2 - tw / 2 - 14, VH - 50, tw + 28, 32, 16, 'rgba(16,14,20,.75)');
			ctx.fillStyle = '#fff';
			ctx.fillText(t, vw / 2, VH - 33);
			ctx.globalAlpha = 1;
		}
	};

	/* ---------- panels ---------- */
	const chooseDriver = () => {
		if (!s) s = fresh('tara');
		s.mode = 'pick';
		talkEl.hidden = true;
		paintTurbo();
		panel.innerHTML = `<div class="ic__in"><h3>چه کسی یخ را می‌برد؟</h3><div class="ic__who">${Object.entries(HEROES).map(([k, p]) => `<button type="button" data-who="${k}"><canvas width="180" height="180" aria-hidden="true"></canvas><b>${p.name}</b><small>${p.about}</small><span>${p.perk}</span></button>`).join('')}</div></div>`;
		panel.querySelectorAll('[data-who]').forEach((b) => face(b.querySelector('canvas'), b.dataset.who));
		panel.hidden = false;
		draw();
		focusFirst('[data-who]');
	};
	const focusFirst = (sel) => { if (!api.touch) { const b = panel.querySelector(sel); b && b.focus({ preventScroll: true }); } };
	const shop = () => {
		s.mode = 'shop';
		talkEl.hidden = true;
		paintTurbo();
		s.ice = Math.min(iceMax(), s.ice + iceMax() * 0.3);
		paintShop();
		panel.hidden = false;
	};
	const paintShop = () => {
		panel.innerHTML = `<div class="ic__in"><h3>تعمیرگاه سر راه</h3><p class="ic__note">«${S().name}» تمام شد. <b>${fa(s.scrap)}</b> قراضه داری؛ جاده بعدی: ${STAGES[s.stage + 1].name}</p>
			<div class="ic__ups">${UPS.map((u) => { const n = s.up[u.id], full = n >= 3, c = COST[n]; return `<button type="button" data-up="${u.id}"${full || s.scrap < c ? ' disabled' : ''}><b>${u.name}</b><i>${[0, 1, 2].map((i) => `<em${i < n ? ' class="on"' : ''}></em>`).join('')}</i><span>${full ? 'کامل شد' : u.text[n]}</span><small>${full ? '' : `${fa(c)} قراضه`}</small></button>`; }).join('')}</div>
			<button type="button" class="ic__go" data-go>ادامه راه</button></div>`;
		focusFirst('[data-go]');
	};
	L.on(panel, 'click', (e) => {
		const b = e.target.closest('button');
		if (!b || b.disabled || !api.running) return;
		if (b.dataset.who && s.mode === 'pick') {
			s = fresh(b.dataset.who);
			api.sfx('click');
			api.setScore(0);
			enterStage(0);
			loop.start();
		} else if (b.dataset.up && s.mode === 'shop') {
			const id = b.dataset.up, c = COST[s.up[id]];
			if (s.scrap < c) return;
			s.scrap -= c;
			s.up[id]++;
			if (id === 'body' && s.up.body === 2) s.ice += 25;
			api.sfx('level');
			hud();
			paintShop();
		} else if ('go' in b.dataset && s.mode === 'shop') {
			enterStage(s.stage + 1);
			loop.start();
		}
	});
	// the panel's keys belong to its buttons, not to the car
	L.on(panel, 'keydown', (e) => {
		const list = [...panel.querySelectorAll('button:not(:disabled)')], i = list.indexOf(document.activeElement);
		const d = { ArrowLeft: 1, ArrowDown: 1, ArrowRight: -1, ArrowUp: -1 }[e.code];
		if (d && list.length) { e.preventDefault(); e.stopPropagation(); list[(i + d + list.length) % list.length].focus(); }
		else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); if (i >= 0 && !e.repeat) list[i].click(); }
	});

	/* ---------- input ---------- */
	const KEY = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
	L.on(window, 'keydown', (e) => {
		if (!s || s.mode !== 'play' || !api.running || e.ctrlKey || e.metaKey || e.altKey) return;
		if (KEY[e.code]) { e.preventDefault(); keys.add(KEY[e.code]); }
		else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) turbo(); }
	});
	L.on(window, 'keyup', (e) => KEY[e.code] && keys.delete(KEY[e.code]));
	L.on(window, 'blur', () => keys.clear());
	L.on(cv.canvas, 'pointerdown', (e) => {
		if (e.button || !s || s.mode !== 'play' || drag) return;
		const p = cv.toWorld(e.clientX, e.clientY);
		drag = { id: e.pointerId, x: p.x, y: p.y };
		s.tx = s.x;
		s.ty = s.y;
		try { cv.canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
	});
	L.on(cv.canvas, 'pointermove', (e) => {
		if (!drag || e.pointerId !== drag.id || !s || s.mode !== 'play') return;
		const p = cv.toWorld(e.clientX, e.clientY), c = centre(at(s.y)), w = half(at(s.y)) + 26;
		if (s.tx === null) { s.tx = s.x; s.ty = s.y; }
		s.tx = clamp(s.tx + (p.x - drag.x) * 1.35, c - w, c + w);
		s.ty = clamp(s.ty + (p.y - drag.y) * 1.1, 250, VH - 62);
		drag.x = p.x;
		drag.y = p.y;
	});
	const lift = (e) => { if (drag && e.pointerId === drag.id) { drag = null; if (s) s.tx = null; } };
	L.on(cv.canvas, 'pointerup', lift);
	L.on(cv.canvas, 'pointercancel', lift);
	L.on(turboEl, 'pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); turbo(); });
	L.on(window, 'kmpr:sound-changed', () => {
		sound.enabled = !!store.player.sound;
		if (sound.enabled && loop.running && s && s.mode === 'play') sound.play(s.stage, s.boss ? 1.14 : 1);
	});

	const loop = createLoop((dt) => {
		update(dt);
		draw();
	});
	ready = true;
	build();
	draw();
	loadFont().then(() => !dead && !loop.running && draw());

	const inst = {
		start() {
			loop.stop();
			sound.stop();
			clearTimeout(later);
			s = fresh('tara');
			camX = 0;
			keys.clear();
			drag = null;
			parts.clear();
			floats.list.length = 0;
			api.setScore(0);
			hud();
			chooseDriver();
		},
		pause() {
			loop.stop();
			sound.stop();
			keys.clear();
			drag = null;
			if (s) s.tx = null;
		},
		resume() {
			if (!s || !['play', 'clear', 'dying'].includes(s.mode)) return;
			s.inv = Math.max(s.inv, 1);
			if (s.mode === 'play') sound.play(s.stage, s.boss ? 1.14 : 1);
			loop.start();
		},
		destroy() {
			dead = true;
			loop.stop();
			sound.destroy();
			L.off();
			cv.destroy();
			ui.remove();
			sprites = {};
			if (stage.kmprDebug === inst) delete stage.kmprDebug;
		},
		/** The start of the current road is the checkpoint. */
		serialize() {
			if (!s || !s.stage || !['play', 'shop'].includes(s.mode)) return null;
			const { who, stage: road, ice, turbos, scrap, score, up, downs, rams, lures, near, meters, mode } = s;
			return { who, road: mode === 'shop' ? road + 1 : road, ice: Math.max(40, ice), turbos, scrap, score, up, downs, rams, lures, near, meters };
		},
		restore(d) {
			if (!d || !HEROES[d.who] || !(d.road > 0) || !STAGES[d.road]) throw new Error('bad snapshot');
			const { road, ...rest } = d;
			s = { ...fresh(d.who), ...rest, up: { snow: 0, body: 0, motor: 0, ...d.up } };
			enterStage(road);
			sound.stop(); // resume() starts it
			api.setScore(Math.round(s.score));
			draw();
		},
		// hooks for the QC script
		get s() { return s; },
		STAGES, update, view: draw, loop, turbo, enterStage, centre, half, at,
	};
	current = inst;
	stage.kmprDebug = inst;
	return inst;
}
export function destroy() {
	current && current.destroy();
	current = null;
}
