/**
 * QC of «دوئل فیلم» (film-duel).
 *   node film-duel.test.js --bank                 question file validator (no browser)
 *   node film-duel.test.js --api                  room rules over REST: leaks, late / early / double / simultaneous answers, sleeper
 *   QC_DEV=film-duel NODE_PATH=../../korosh-qc/node_modules node film-duel.test.js --bot | --local | --online | --shots
 * FD_OUT = folder for screenshots (default ./out).
 */
const fs = require('fs');
const path = require('path');
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const BANK = JSON.parse(fs.readFileSync(path.join(THEME, 'inc/data/film-duel.json.php'), 'utf8').replace(/^<\?php.*\n/, ''));
const BY = Object.fromEntries(BANK.q.map((q) => [q[0], q]));
const BASE = process.env.BASE || 'http://localhost:10039';
const REST = `${BASE}/wp-json/kmpr/v1/games`;
const OUT = process.env.FD_OUT || path.join(__dirname, 'out');
const want = (k) => process.argv.includes(k);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const ok = (c, label, extra = '') => {
	if (!c) fails++;
	console.log(`${c ? 'PASS' : 'FAIL'} ${label}${extra !== '' ? ' — ' + extra : ''}`);
	return !!c;
};
const uuid = () => require('crypto').randomUUID();

/* ---------- bank ---------- */
async function bank() {
	const topics = Object.keys(BANK.topics);
	const js = fs.readFileSync(path.join(THEME, 'javascript/games/engines/film-duel.js'), 'utf8');
	const block = js.slice(js.indexOf('const TOPICS = {'), js.indexOf('const tName'));
	ok(topics.every((t) => block.includes(`${t}: ['${BANK.topics[t]}'`)), 'topic slugs and titles match the engine');
	const bad = [];
	const seenQ = new Map();
	const seenId = new Set();
	const per = {};
	let longest = 0;
	let shortest = 0;
	for (const [id, d, q, o] of BANK.q) {
		const t = topics[Math.floor(id / 100) - 1];
		const say = (m) => bad.push(`${id}: ${m}`);
		if (!t) say('unknown topic');
		if (seenId.has(id)) say('duplicate id');
		seenId.add(id);
		if (![1, 2, 3].includes(d)) say('difficulty');
		(per[t] = per[t] || [0, 0, 0, 0])[d]++;
		if (seenQ.has(q)) say(`same question as ${seenQ.get(q)}`);
		seenQ.set(q, id);
		if (!Array.isArray(o) || o.length !== 4 || new Set(o.map((x) => x.replace(/[\s‌]/g, ''))).size !== 4) say('needs 4 distinct options');
		if (q.length < 12 || q.length > 95) say(`question length ${q.length}`);
		if (o.some((x) => !x || x.length > 32)) say('option length');
		if (/[كيىة]|\s\s|^\s|\s$|\.\.\.|[<>&]/.test(q + '|' + o.join('|'))) say('characters / spacing');
		if ((q.match(/«/g) || []).length !== (q.match(/»/g) || []).length) say('unbalanced «»');
		if (!/[؟.]$/.test(q)) say('no final ؟ or .');
		if (/آخرین|جدیدترین|تا امروز|تاکنون|بیشترین/.test(q)) say('answer may change with time');
		const L = o.map((x) => x.length);
		const mx = Math.max(...L.slice(1));
		const mn = Math.min(...L.slice(1));
		if (L[0] > mx) longest++;
		if (L[0] < mn) shortest++;
		if (L[0] > mx * 1.6 + 3 || L[0] * 1.6 + 3 < mn) say(`length gives the answer away: ${o.join(' | ')}`);
	}
	ok(!bad.length, `${BANK.q.length} questions valid`, bad.slice(0, 20).join('\n     '));
	for (const t of topics) {
		const p = per[t];
		ok(p[1] + p[2] + p[3] >= 25 && p[1] >= 8 && p[2] >= 10 && p[3] >= 5, `${t}: ${p[1] + p[2] + p[3]} questions`, `آسان ${p[1]} · متوسط ${p[2]} · سخت ${p[3]}`);
	}
	const share = longest / BANK.q.length;
	ok(share < 0.33 && shortest / BANK.q.length < 0.33, 'right answer is not betrayed by its length', `longest ${(share * 100).toFixed(0)}%, shortest ${((shortest / BANK.q.length) * 100).toFixed(0)}% (chance 25%)`);
	// the shuffle: position of the right answer over many decks + decoding + «seen» handling
	const pos = [0, 0, 0, 0];
	let wrong = 0;
	for (let i = 0; i < 40; i++) {
		const t = topics[i % topics.length];
		const j = await (await fetch(`${REST}/film-duel/deck?t=${t}&mix=1122223333`)).json();
		for (const [id, q, o, k] of j.q) {
			const r = (((k - 3 - id * 7) % 4) + 4) % 4;
			if (o[r] !== BY[id][3][0] || q !== BY[id][2]) wrong++;
			pos[r]++;
		}
	}
	ok(!wrong, 'deck route decodes to the right option');
	ok(Math.max(...pos) < 140 && Math.min(...pos) > 65, 'right answer spread over the 4 positions', pos.join(' / '));
	const all = BANK.q.filter((q) => Math.floor(q[0] / 100) === 1 && q[1] === 1).map((q) => q[0]);
	const j = await (await fetch(`${REST}/film-duel/deck?t=${topics[0]}&mix=111&seen=${all.slice(3).join(',')}`)).json();
	ok(j.q.every((q) => all.slice(0, 3).includes(q[0])), 'unseen questions come first');
}

/* ---------- REST room helpers ---------- */
let gameId = 0;
async function game() {
	if (!gameId) gameId = Number((await (await fetch(`${BASE}/games/film-duel/`)).text()).match(/data-game-id="(\d+)"/)[1]);
	return gameId;
}
const raw = [];
async function call(p, body, token) {
	// (nginx drops idle keep-alive sockets: «connection: close» + one retry)
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	const text = await r.text();
	raw.push(text);
	try {
		return { http: r.status, ...JSON.parse(text) };
	} catch (e) {
		return { http: r.status, ok: false, code: 'html', text: text.slice(0, 200) };
	}
}
/** Nothing about the right option of an open question may be in a response. Returns a list of problems. */
function leaks(text) {
	let j;
	try {
		j = JSON.parse(text);
	} catch (e) {
		return ['not json'];
	}
	const s = j.state;
	if (!s || !s.phase || s.over) return [];
	const out = [];
	if (/"(qs|ans|perm|half2|at0)"/.test(text)) out.push('raw state key');
	if (s.phase === 'play') {
		if (s.me.q && Object.keys(s.me.q).sort().join() !== 'id,o,q') out.push(`question keys ${Object.keys(s.me.q)}`);
		if (s.me.res.length !== s.me.n) out.push('results for unanswered questions');
		if ((s.hist || []).some((h) => h.q || h.a)) out.push('round detail during play');
		if (typeof s.opp !== 'number') out.push('opponent detail');
	}
	return out;
}

async function apiTest() {
	const g = await game();
	const a = { player_id: uuid(), nickname: 'آرش' };
	const b = { player_id: uuid(), nickname: 'نگار <b>' };
	const c = await call('/rooms', { game: g, public: false, ...a });
	ok(c.ok && c.status === 'waiting', 'room created');
	const jn = await call(`/rooms/${c.code}/join`, b);
	const tk = [c.token, jn.token];
	const mv = (x, m) => call(`/rooms/${c.code}/move`, { v: 1, move: m }, tk[x]);
	const get = (x) => call(`/rooms/${c.code}?v=0`, null, tk[x]);
	let skew = -Infinity; // server clock − ours, measured low by the response time
	const till = async (x) => {
		const v = await get(x);
		skew = Math.max(skew, v.state.now - Date.now());
		await sleep(Math.max(0, v.state.me.at - v.state.now) + 30);
		return v.state;
	};
	const right = (q) => q.o.indexOf(BY[q.id][3][0]);
	let v = await get(1);
	ok(v.state.phase === 'pick' && v.state.offer.length === 3, 'match opens with 3 topics');
	ok((await mv(1, { a: 'pick', t: v.state.offer[0] })).code === 'stale', 'the other seat cannot choose the topic');
	ok((await mv(0, { a: 'pick', t: 'nope' })).code === 'stale', 'unknown topic refused');
	v = await mv(0, { a: 'pick', t: v.state.offer[1] });
	ok(v.ok && v.state.phase === 'play', 'topic chosen');
	const vb = await get(1);
	ok(JSON.stringify(vb.state.me.q) === JSON.stringify(v.state.me.q), 'both seats get the same question and option order');
	ok((await mv(0, { a: 'ans', n: 0, c: right(v.state.me.q) })).code === 'stale', 'an answer before the issue time is refused');
	// simultaneous answers from both seats: neither is lost
	let races = 0;
	const bad = [];
	for (let i = 0; i < 3; i++) {
		const [s0, s1] = [await till(0), await till(1)];
		const shoot = async (x, s) => {
			for (let k = 0; k < 6; k++) {
				const from = Date.now() + skew - s.me.at;
				const r = await mv(x, { a: 'ans', n: i, c: right(s.me.q) });
				const to = Date.now() + skew - s.me.at;
				if (r.ok) {
					const ms = r.state.me.res[i].ms;
					if (ms < from - 50 || ms > to + 1500) bad.push(`${ms} not in ${from}–${to}`);
					return r;
				}
				races++;
				await sleep(60);
			}
			return { ok: false };
		};
		const [r0, r1] = await Promise.all([shoot(0, s0), shoot(1, s1)]);
		if (!(r0.ok && r1.ok && r0.state.me.n === i + 1 && r1.state.me.n === i + 1 && r0.state.me.res[i].s === 1 && r1.state.me.res[i].s === 1)) ok(false, `simultaneous answer ${i + 1}`, JSON.stringify([r0, r1]).slice(0, 300));
	}
	v = await get(0);
	ok(v.state.me.n === 3 && v.state.opp === 3, 'three simultaneous answers: none lost', `version races retried: ${races}`);
	ok(!bad.length, 'server-side answer times match the moment of the request', bad.join('; ') || v.state.me.res.map((r) => r.ms).join(', ') + ' ms');
	// lifeline
	let s = await till(0);
	const hv = await mv(0, { a: 'half', n: 3 });
	ok(hv.ok && hv.state.me.half && hv.state.me.half[0] === 3 && !hv.state.me.half.slice(1).includes(right(s.me.q)) && hv.state.me.half.length === 3, 'lifeline removes two wrong options');
	ok((await mv(0, { a: 'half', n: 3 })).code === 'stale', 'lifeline only once per round');
	// late: 15 s + slack passed, but nobody has ticked yet
	const wait = s.me.at + 15000 + 1600 - (await get(0)).state.now;
	await sleep(wait);
	const late = await mv(0, { a: 'ans', n: 3, c: right(s.me.q) });
	ok(late.ok && late.state.me.n === 4 && late.state.me.res[3].s === 2 && late.state.me.res[3].ms === 15000, 'late right answer counts as wrong, 15 s', JSON.stringify(late.state && late.state.me.res[3]));
	const dup = await mv(0, { a: 'ans', n: 3, c: 0 });
	// (it may still carry the opponent's overdue timeout, but never a second answer of mine)
	ok(dup.code === 'stale' || (dup.ok && dup.state.me && dup.state.me.n === 4), 'a repeated request changes nothing', dup.code || '');
	// seat 1 sleeps: seat 0 finishes, ticks move the match on
	await till(0);
	v = await mv(0, { a: 'ans', n: 4, c: -1 });
	ok(v.ok && (v.state.phase === 'sum' || v.state.me.n === 5), 'seat 0 finished the round', v.state.phase);
	const t0 = Date.now();
	while (v.state.phase === 'play' && Date.now() - t0 < 45000) {
		await sleep(1200);
		const r = await mv(0, { a: 'tick' });
		v = r.ok ? r : await get(0);
	}
	ok(v.state.phase === 'sum', 'a sleeping opponent does not block the round', `${((Date.now() - t0) / 1000).toFixed(0)} s after I finished`);
	const h = v.state.hist && v.state.hist[0];
	ok(h && h.q.length === 5 && h.s[0] === 3 && h.s[1] === 3, 'round summary', JSON.stringify(h && { s: h.s, ms: h.ms }));
	// both ready → next topic, other chooser; then the chooser sleeps
	await mv(0, { a: 'ready' });
	v = await mv(1, { a: 'ready' });
	ok(v.ok && v.state.phase === 'pick' && v.state.round === 1 && v.state.chooser === 1, 'both ready → round 2, the other seat chooses');
	await sleep(12400);
	v = await mv(0, { a: 'tick' });
	ok(v.ok && v.state.phase === 'play', 'topic chosen automatically after 12 s');
	const lv = await call(`/rooms/${c.code}/leave`, {}, tk[1]);
	ok(lv.ok, 'seat 1 leaves');
	v = await get(0);
	ok(v.state.over && v.state.winner === 0 && v.state.forfeit === 1, 'leaving = loss');
	const L = raw.flatMap(leaks);
	ok(!L.length, `no answer leak in ${raw.length} raw responses`, [...new Set(L)].join('; '));
	ok(Math.max(...raw.map((x) => Buffer.byteLength(x))) < 16000, 'response size', `max ${(Math.max(...raw.map((x) => Buffer.byteLength(x))) / 1024).toFixed(1)} KB`);
}

/* ---------- browser helpers ---------- */
const SIZES = { 360: [360, 740, true], 390: [390, 844, true], 844: [844, 390, true], 768: [768, 1024, true], 1280: [1280, 800, false] };
let build = null;
async function open(browser, size, { nick = 'آرش', url = '', init } = {}) {
	const [w, h, touch] = SIZES[size];
	const ctx = await browser.createBrowserContext();
	const page = await ctx.newPage();
	const P = { page, ctx, errors: [], raw: [], http: [] };
	page.on('pageerror', (e) => P.errors.push('pageerror ' + e.message));
	page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|favicon|ERR_INTERNET/.test(m.text()) && P.errors.push('console ' + m.text()));
	page.on('response', async (r) => {
		if (/\/games\/start/.test(r.url())) P.start = r.status();
		if (!/\/games\/rooms\//.test(r.url())) return;
		const t = await r.text().catch(() => '');
		P.http.push(r.status() + (r.status() === 400 ? (/"code":"(\w+)"/.exec(t) || ['', ''])[1] : ''));
		if (t) P.raw.push(t);
	});
	await page.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
	await page.evaluateOnNewDocument((id, n) => {
		if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname: n, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
		navigator.share = undefined;
	}, uuid(), nick);
	if (init) await page.evaluateOnNewDocument(init);
	if (process.env.QC_DEV) {
		const D = require('../dev-build');
		build = build || (await D.build(process.env.QC_DEV));
		await D.attach(page, build);
	}
	await page.goto(url || `${BASE}/games/film-duel/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
	await page.waitForSelector('[data-game-shell][data-state="idle"] [data-act="play"], [data-game-shell][data-state="running"]', { timeout: 45000 });
	await sleep(500);
	return P;
}
const click = (P, sel) => P.page.evaluate((s) => { const e = document.querySelector(s); if (!e || e.disabled) return false; e.click(); return true; }, sel);
const dbg = (P) => P.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; if (!d) return null; const x = d._dbg; const c = x.cur; return { mode: x.mode, scr: x.scr, cur: c && { id: c.q.id, o: c.q.o, lock: c.lock, done: c.done, i: c.i }, phase: x.V ? x.V.phase : x.D && x.D.phase, over: !!(x.V && x.V.over), match: x.V && x.V.m, round: x.V ? x.V.round : x.D && x.D.round, total: x.V && x.V.total, winner: x.V && x.V.winner, forfeit: x.V && x.V.forfeit }; });
const shot = (P, n) => P.page.screenshot({ path: path.join(OUT, `${n}.png`) });
async function enter(P, m) {
	await click(P, '[data-act="play"]');
	await sleep(700);
	await click(P, `[data-mx-card="${m}"][aria-expanded="false"]`);
	await sleep(350);
	if (!(await click(P, `[data-mx="${m === 'online' ? 'create' : m}"]`))) throw new Error('mode button missing');
}
/** One UI step of a duel player. skill: 0..1 chance to answer right; returns the state. */
async function step(P, skill, log = {}, fake = false) {
	const d = await dbg(P);
	if (!d) return d;
	if (d.scr === 'vs') await click(P, '[data-do="skip"]');
	else if (d.scr.startsWith('pick')) await click(P, '.fd-topic:not([disabled])');
	else if (d.scr.startsWith('sum')) await click(P, '[data-do="ready"]');
	else if (d.scr.startsWith('q') && d.cur && d.cur.lock === null) {
		const r = d.cur.o.indexOf(BY[d.cur.id][3][0]);
		if (r < 0 && !fake) throw new Error(`question ${d.cur.id} has no right option on screen`);
		const k = Math.random() < skill ? r : (r + 1) % 4;
		if (await click(P, `.fd-opt[data-k="${k}"]`)) log.n = (log.n || 0) + 1;
		(log.ids = log.ids || []).push(d.cur.id);
	}
	return d;
}
/** Layout problems on the current screen. */
const layout = (P) =>
	P.page.evaluate(() => {
		const out = [];
		const st = document.querySelector('[data-stage]').getBoundingClientRect();
		if (document.documentElement.scrollWidth > innerWidth + 1) out.push('page h-scroll');
		if (st.bottom > innerHeight + 1 || st.right > innerWidth + 1) out.push('stage outside viewport');
		const main = document.querySelector('.fd-main');
		if (main.scrollWidth > main.clientWidth + 1) out.push('main h-overflow');
		if (!main.querySelector('.fd-end') && main.scrollHeight > main.clientHeight + 1) out.push(`main needs scroll ${main.scrollHeight}>${main.clientHeight}`);
		const els = [...document.querySelectorAll('.fd button, .fd p, .fd b, .fd span, .fd td, .fd input')].filter((e) => e.getClientRects().length && !e.closest('.fd-end__scroll'));
		els.forEach((e) => {
			const r = e.getBoundingClientRect();
			if (r.left < st.left - 1 || r.right > st.right + 1 || r.bottom > st.bottom + 1 || r.top < st.top - 1) out.push(`outside: ${e.textContent.trim().slice(0, 20)}`);
			if (e.tagName === 'BUTTON' && (e.offsetHeight < 43.5 || e.offsetWidth < 43.5)) out.push(`small: ${e.textContent.trim().slice(0, 14)} ${e.offsetWidth}x${e.offsetHeight}`);
			if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) out.push(`text cut: ${e.textContent.trim().slice(0, 20)}`);
		});
		const boxes = [...main.querySelectorAll('.fd-opt, .fd-card, .fd-time, .fd-duo, .fd-row, .fd-btn, .fd-topic')].filter((e) => e.getClientRects().length && !e.closest('.fd-end')).map((e) => e.getBoundingClientRect());
		boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2 && out.push('overlap')));
		const card = main.querySelector('.fd-card');
		if (card && card.scrollHeight > card.clientHeight + 1) out.push('question cut');
		return [...new Set(out)];
	});
const ach = (P) => P.page.evaluate(() => (JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games['film-duel'] || { ach: [] }).ach);

/* ---------- bot match ---------- */
async function botTest(browser) {
	const P = await open(browser, 390);
	await enter(P, 'ai');
	const log = {};
	const t0 = Date.now();
	let d;
	let reload = false;
	do {
		d = await step(P, 1, log);
		if (!reload && d && d.round === 1 && d.scr.startsWith('q') && d.cur.i === 2) {
			// refresh in the middle of round 2 → the match continues
			await sleep(1700);
			await P.page.reload({ waitUntil: 'domcontentloaded' });
			await P.page.waitForFunction(() => (document.querySelector('[data-stage]').kmprDebug || {})._dbg?.mode === 'ai', { timeout: 30000 }).catch(() => {});
			await sleep(400);
			const e = await dbg(P);
			ok(e && e.round === 1 && e.mode === 'ai', 'bot: refresh continues the same match', e && `${e.scr}`);
			reload = true;
		}
		await sleep(140);
	} while (!(d && d.over && d.scr.startsWith('end')) && Date.now() - t0 < 150000);
	ok(d.over && log.ids && new Set(log.ids).size >= 14, 'bot: full match through the UI', `${((Date.now() - t0) / 1000).toFixed(0)} s, ${JSON.stringify(d.total)}, winner ${d.winner}, ${new Set(log.ids).size} questions`);
	await sleep(400);
	const miss = await P.page.evaluate(() => document.querySelector('[data-stage]').kmprDebug._dbg.V.hist.flatMap((h, r) => h.q.map((q, i) => (q.a[0][2] === 1 || (r === 1 && i === 3 && q.a[0][2] === 2) ? '' /* the open question may time out while a slow page reloads */ : `round ${r} q ${i}: ${JSON.stringify(q.a[0])}`)).filter(Boolean)));
	ok(!miss.length, 'bot: every right click was counted', miss.join(' | '));
	await shot(P, 'bot-end');
	ok(d.winner === 0, 'bot: 15 right answers win');
	const got = await P.page.waitForFunction(() => { const a = (JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games['film-duel'] || { ach: [] }).ach; return a.length >= 4 && a; }, { timeout: 20000, polling: 200 }).then((h) => h.jsonValue()).catch(() => ach(P));
	ok(['first_win', 'perfect_round', 'speed', 'cinephile'].every((x) => got.includes(x)), 'bot: achievements', got.join(', '));
	const lay = await layout(P);
	ok(!lay.length, 'bot: end screen layout', lay.join('; '));
	const sc = P.page.waitForResponse((r) => /\/games\/score/.test(r.url()), { timeout: 15000 }).then((r) => r.json()).catch(() => null);
	await click(P, '[data-do="submit"]');
	const j = await sc;
	if (j && j.code === 'rate') console.log('SKIP bot: score not checked, the per-IP score limit is used up (many test runs); try again in 10 minutes');
	else ok(j && j.ok, 'bot: score accepted by the server caps', `${JSON.stringify(j).slice(0, 120)} (run token: HTTP ${P.start || 'no answer'})`);
	await sleep(500);
	await shot(P, 'bot-shell-over');
	await click(P, '[data-overlay]:not([hidden]) [data-act="again"]');
	await sleep(800);
	d = await dbg(P);
	ok(d.mode === 'ai' && d.round === 0 && !d.over, 'bot: «دوباره» starts a new match', d.scr);
	// menu freezes the clock; destroy leaves nothing behind
	await P.page.evaluate(() => { const s = document.querySelector('[data-stage]'); s.kmprDebug._dbg; });
	const left = await P.page.evaluate(async () => {
		const s = document.querySelector('[data-stage]');
		const live = new Set();
		const si = window.setInterval, ci = window.clearInterval, stt = window.setTimeout, ct = window.clearTimeout;
		s.kmprDebug.destroy();
		window.setInterval = (...a) => { const i = si(...a); live.add('i' + i); return i; };
		window.setTimeout = (f, ms, ...a) => { const e = new Error().stack || ''; if (/film|match|rooms/.test(e)) live.add('t'); return stt(f, ms, ...a); };
		let mut = 0;
		const mo = new MutationObserver((l) => (mut += l.length));
		mo.observe(s, { childList: true, subtree: true, attributes: true, characterData: true });
		await new Promise((r) => stt(r, 2500));
		mo.disconnect();
		window.setInterval = si; window.clearInterval = ci; window.setTimeout = stt; window.clearTimeout = ct;
		return { live: live.size, mut, dom: s.querySelectorAll('.fd, .mx').length };
	});
	ok(!left.live && !left.mut && !left.dom, 'destroy: no timers, DOM or updates left', JSON.stringify(left));
	ok(!P.errors.length, 'bot: no page errors', P.errors.join('; '));
	await P.ctx.close();
}

/** Lose round 1, win the match → «comeback». */
async function comebackTest(browser) {
	const P = await open(browser, 390);
	await enter(P, 'ai');
	const t0 = Date.now();
	let d;
	do {
		d = await dbg(P);
		await step(P, d && d.round > 0 ? 1 : 0);
		await sleep(140);
	} while (!(d && d.over && d.scr.startsWith('end')) && Date.now() - t0 < 110000);
	await sleep(14000);
	const got = await ach(P);
	ok(d.winner === 0 && got.includes('comeback'), 'bot: comeback', `${JSON.stringify(d.total)} ${got.join(', ')}`);
	ok(!P.errors.length, 'comeback: no page errors', P.errors.join('; '));
	await P.ctx.close();
}

/* ---------- side by side ---------- */
async function localTest(browser) {
	const P = await open(browser, 390);
	await enter(P, 'local');
	await sleep(300);
	await shot(P, 'local-names');
	await P.page.evaluate(() => { const f = document.querySelector('[data-names]'); f.elements.p0.value = 'آرش'; f.elements.p1.value = 'نگار <i>'; f.requestSubmit(); });
	const n = [0, 0];
	const t0 = Date.now();
	let d;
	let cover = 0;
	let hidden = true;
	const shots = {};
	do {
		d = await dbg(P);
		const k = d.scr.split(':')[0];
		if (!shots[k] && k !== 'vs' && k !== 'names') {
			await sleep(k === 'rev' ? 1700 : 350);
			await shot(P, `local-${k}`);
			const l = await layout(P);
			ok(!l.length, `local: layout of «${k}»`, l.join('; '));
			shots[k] = 1;
			d = await dbg(P);
		}
		if (k === 'vs') await click(P, '[data-do="skip"]');
		else if (k === 'pick') await click(P, '.fd-topic:not([disabled])');
		else if (k === 'cover') {
			if (await P.page.$('.fd-opt, .fd-card')) hidden = false;
			if (await P.page.evaluate(() => !!document.querySelector('.fd-title i'))) ok(false, 'names are escaped');
			cover++;
			await click(P, '[data-do="go"]');
		} else if (k === 'q' && d.cur.lock === null) {
			const x = Number(d.scr.split(':')[2]);
			const r = d.cur.o.indexOf(BY[d.cur.id][3][0]);
			await P.page.keyboard.press(String((x === 0 || n[x] % 2 ? r : (r + 1) % 4) + 1)); // keys 1–4
			n[x]++;
		} else if (k === 'rev' || k === 'sum') await P.page.keyboard.press('Enter');
		await sleep(90);
	} while (d.scr !== 'end' && Date.now() - t0 < 150000);
	ok(d.scr === 'end' && n[0] === 12 && n[1] === 12, 'local: full match, 12 questions each', `${((Date.now() - t0) / 1000).toFixed(0)} s, answers ${n}`);
	ok(cover === 24 && hidden, 'local: the phone is passed after every question, nothing visible on the cover', `${cover} covers`);
	await sleep(300);
	await shot(P, 'local-end');
	const txt = await P.page.$eval('.fd-end', (e) => e.innerText.slice(0, 160).replace(/\n+/g, ' | '));
	ok(/آرش برد/.test(txt), 'local: right winner', txt);
	const same = await P.page.evaluate(() => { const h = document.querySelector('[data-stage]').kmprDebug._dbg.D.hist; return h.every((r) => { for (let i = 0; i < r.q.length; i += 2) if (r.q[i].d !== r.q[i + 1].d || r.q[i].id === r.q[i + 1].id) return false; return r.q.length === 8; }); });
	ok(same, 'local: each pair has equal difficulty and different questions');
	await click(P, '[data-do="again"]');
	await sleep(300);
	ok((await dbg(P)).scr === 'vs', 'local: rematch keeps the names');
	// offline
	await click(P, '[data-do="skip"]');
	await sleep(200);
	await P.page.setOfflineMode(true);
	await click(P, '.fd-topic');
	await sleep(700);
	await shot(P, 'local-offline');
	ok(await P.page.evaluate(() => /سؤال‌ها نرسید/.test(document.querySelector('.fd-main').innerText)), 'local: friendly message when offline');
	await P.page.setOfflineMode(false);
	await click(P, '[data-do="retry"]');
	await sleep(1500);
	ok((await dbg(P)).phase === 'cover', 'local: retry works after reconnecting');
	ok(!P.errors.length, 'local: no page errors', P.errors.join('; '));
	await P.ctx.close();
}

/* ---------- online ---------- */
async function onlineTest(browser) {
	const A = await open(browser, 390, { nick: 'آرش' });
	await enter(A, 'online');
	const code = await A.page.waitForSelector('[data-code]', { timeout: 15000 }).then((e) => e.evaluate((x) => x.textContent.trim()));
	ok(/^[A-Z0-9]{6}$/.test(code), 'online: room code', code);
	const B = await open(browser, 1280, { nick: 'نگار', url: `${BASE}/games/film-duel/?room=${code}` });
	if ((await B.page.$eval('[data-game-shell]', (e) => e.dataset.state)) === 'idle') await click(B, '[data-act="play"]');
	const run = async (skA, skB, until, max = 150000) => {
		const t0 = Date.now();
		let a, b;
		do {
			[a, b] = await Promise.all([step(A, skA, run.a), step(B, skB, run.b)]); // both click in the same instant
			await sleep(120);
		} while (!until(a, b) && Date.now() - t0 < max);
		return [a, b, ((Date.now() - t0) / 1000).toFixed(0)];
	};
	run.a = {};
	run.b = {};
	await A.page.waitForFunction(() => (document.querySelector('[data-stage]').kmprDebug || {})._dbg?.V, { timeout: 20000 });
	await sleep(700);
	await shot(A, 'online-vs-a');
	await shot(B, 'online-vs-b');
	let snap = 0;
	const poll = setInterval(async () => { if (snap < 6) { snap++; await Promise.all([shot(A, `online-${snap}-a`), shot(B, `online-${snap}-b`)]).catch(() => {}); } }, 5000);
	let [a, b, t] = await run(1, 0.5, (x, y) => x && y && x.over && y.over && x.scr.startsWith('end') && y.scr.startsWith('end'));
	clearInterval(poll);
	ok(a.over && b.over, 'online: full match in two browsers', `${t} s`);
	ok(run.a.ids.length === 15 && run.b.ids.length === 15 && run.a.ids.join() === run.b.ids.join(), 'online: the same 15 questions in the same order', new Set(run.a.ids).size + ' different');
	ok(a.winner === 0 && b.winner === 1 && a.total[0][0] === b.total[1][0] && a.total[1][0] === b.total[0][0], 'online: both sides agree on the result', JSON.stringify(a.total));
	ok(a.total[0][0] === 15, 'online: every right answer was counted (none lost to version races)');
	await sleep(1500);
	await shot(A, 'online-end-a');
	await shot(B, 'online-end-b');
	const la = [...(await layout(A)), ...(await layout(B))];
	ok(!la.length, 'online: end screen layout', la.join('; '));
	await sleep(6000);
	ok((await ach(A)).includes('online_win'), 'online: online_win unlocked', (await ach(A)).join(', '));
	ok(!(await A.page.evaluate(() => !!document.querySelector('[data-layer]:not([hidden])'))), 'online: only the game\'s own end screen is shown');
	// rematch
	const first = new Set(run.a.ids);
	await click(A, '[data-do="rematch"]');
	await sleep(1600);
	await shot(B, 'online-rematch-ask');
	ok(await B.page.evaluate(() => /دوباره بازی می‌خواهد/.test(document.querySelector('.fd-acts').innerText)), 'online: the opponent sees the rematch request');
	await click(B, '[data-do="rematch"]');
	run.a = {};
	run.b = {};
	[a, b, t] = await run(0.9, 0.9, (x, y) => x && y && x.match === 2 && x.round === 1 && x.scr.startsWith('q') && y.scr.startsWith('q'));
	ok(a.match === 2 && a.round === 1, 'online: rematch started and played one round', `${t} s`);
	ok(run.a.ids.every((i) => !first.has(i)), 'online: no question repeated in the rematch');
	// B goes silent for 30 s (no network, no input): A must reach the next round
	await B.page.setOfflineMode(true);
	const t1 = Date.now();
	let off = 0;
	do {
		a = await step(A, 1, run.a);
		if (Date.now() - t1 > 9000 && !off++) await shot(B, 'online-offline-b');
		if (a.scr.startsWith('wait') && off === 1 && ++off) await shot(A, 'online-wait-a');
		await sleep(150);
	} while (!(a.phase === 'sum' && a.round === 1) && Date.now() - t1 < 43000);
	ok(a.phase === 'sum', 'online: the round ends although the opponent is silent', `${((Date.now() - t1) / 1000).toFixed(0)} s`);
	await sleep(600);
	await shot(A, 'online-sum-a');
	await B.page.setOfflineMode(false);
	const t3 = Date.now();
	do {
		await sleep(400);
		[a, b] = [await dbg(A), await dbg(B)];
	} while (!(b.phase === a.phase && b.round === a.round) && Date.now() - t3 < 15000);
	ok(b.phase === a.phase && b.round === a.round && !b.over, 'online: the silent player is back in the same state', `${b.scr} / ${a.scr}, ${((Date.now() - t3) / 1000).toFixed(1)} s after reconnecting`);
	// reload in the middle of the match
	await B.page.reload({ waitUntil: 'domcontentloaded' });
	await B.page.waitForFunction(() => (document.querySelector('[data-stage]').kmprDebug || {})._dbg?.V, { timeout: 20000 }).catch(() => {});
	b = await dbg(B);
	ok(b && b.match === 2 && !b.over, 'online: refresh returns to the running match', b && b.scr);
	// B disappears for good → forfeit after 45 s
	await B.page.setOfflineMode(true);
	const t2 = Date.now();
	do {
		a = await step(A, 1, run.a);
		await sleep(250);
	} while (!a.over && Date.now() - t2 < 90000);
	ok(a.over && a.winner === 0, 'online: a vanished opponent loses', `${((Date.now() - t2) / 1000).toFixed(0)} s, ${a.forfeit === 1 ? 'forfeit' : 'played out'}`);
	await sleep(1200);
	await shot(A, 'online-forfeit-a');
	const R = [...A.raw, ...B.raw];
	const L = R.flatMap(leaks);
	ok(R.length > 60 && !L.length, `online: no answer leak in ${R.length} raw room responses`, [...new Set(L)].join('; '));
	const st = {};
	[...A.http, ...B.http].forEach((x) => (st[x] = (st[x] || 0) + 1));
	ok(!st[500] && !st[403], 'online: HTTP codes', JSON.stringify(st));
	ok(!A.errors.length && !B.errors.length, 'online: no page errors', [...A.errors, ...B.errors].join('; '));
	await A.ctx.close();
	await B.ctx.close();
}

/* ---------- every screen × five sizes with the longest texts ---------- */
async function shotsTest(browser) {
	const lq = BANK.q.reduce((m, q) => (q[2].length > m.length ? q[2] : m), '');
	const lo = BANK.q.flatMap((q) => q[3]).sort((a, b) => b.length - a.length).slice(0, 4);
	const init = `(() => { const f = window.fetch; window.fetch = async (u, o) => { const r = await f(u, o); if (!String(u).includes('film-duel/deck')) return r; const j = await r.json(); j.q = j.q.map((x, i) => i % 2 ? x : [x[0], ${JSON.stringify(lq)}, ${JSON.stringify(lo)}, x[0] * 7 + 3, x[4]]); return new Response(JSON.stringify(j), { status: 200 }); }; })()`;
	for (const size of (process.env.FD_SIZES || '360,390,844,768,1280').split(',')) {
		const P = await open(browser, size, { nick: 'محمدرضا سینمادوست پرحرف', init });
		const check = async (label) => {
			const l = await layout(P);
			ok(!l.length, `${size}: ${label}`, l.join('; '));
			await shot(P, `s${size}-${label}`);
		};
		const until = (re, ms = 30000) => P.page.waitForFunction((s) => new RegExp(s).test(document.querySelector('[data-stage]').kmprDebug._dbg.scr), { timeout: ms, polling: 60 }, re);
		await enter(P, 'local');
		await sleep(400);
		await check('names');
		await P.page.evaluate(() => { const f = document.querySelector('[data-names]'); f.elements.p0.value = 'محمدرضا سینمادو'; f.elements.p1.value = 'WWWWWWWWWWWWWWWW'; f.requestSubmit(); });
		await sleep(500);
		await check('vs');
		await click(P, '[data-do="skip"]');
		await sleep(500);
		await check('pick');
		await click(P, '.fd-topic');
		await until('^cover');
		await sleep(400);
		await check('cover');
		await click(P, '[data-do="go"]');
		await sleep(400);
		await check('question');
		await click(P, '[data-do="half"]');
		await sleep(300);
		await click(P, '.fd-opt:not([disabled])');
		await until('^cover');
		await click(P, '[data-do="go"]');
		await sleep(200);
		await click(P, '.fd-opt[data-k="0"]');
		await until('^rev');
		await sleep(1800);
		await check('pair');
		// bot: leader, wrong answer, wait / sum, end
		await P.page.evaluate(() => { document.querySelector('[data-act="mode"]').click(); });
		await sleep(400);
		await click(P, '[data-mx-card="ai"][aria-expanded="false"]');
		await sleep(300);
		await click(P, '[data-mx="ai"]');
		await sleep(200);
		await click(P, '[data-mx="confirm-yes"]');
		await sleep(300);
		await click(P, '[data-do="skip"]');
		let d;
		const seen = {};
		const t0 = Date.now();
		do {
			d = await dbg(P);
			const k = d.scr.split(':')[0];
			if (['lead', 'q', 'wait', 'sum'].includes(k) && !seen[k]) {
				seen[k] = 1;
				await sleep(k === 'sum' ? 900 : 450);
				if (k === 'q') {
					await click(P, '.fd-opt[data-k="2"]');
					await sleep(450);
				}
				await check(`bot-${k}`);
			}
			await step(P, 0.6, {}, true);
			await sleep(110);
			if (size !== '360' && size !== '844' && size !== '1280' && seen.sum) break;
		} while (!d.scr.startsWith('end') && Date.now() - t0 < 110000);
		if (d.scr.startsWith('end')) {
			await sleep(500);
			await check('end');
			await click(P, '[data-do="review"]');
			await sleep(700);
			await check('review');
		}
		ok(!P.errors.length, `${size}: no page errors`, P.errors.join('; '));
		await P.ctx.close();
	}
}

(async () => {
	fs.mkdirSync(OUT, { recursive: true });
	const any = ['--bank', '--api', '--bot', '--comeback', '--local', '--online', '--shots'].some(want);
	if (!any || want('--bank')) await bank();
	if (!any || want('--api')) await apiTest();
	const ui = [['--bot', botTest], ['--comeback', comebackTest], ['--local', localTest], ['--online', onlineTest], ['--shots', shotsTest]].filter(([k]) => !any || want(k));
	if (ui.length) {
		const browser = await require('./_lib').launch();
		try {
			for (const [, f] of ui) await f(browser);
		} finally {
			await browser.close();
		}
	}
	console.log(fails ? `\n${fails} FAILED` : '\nall passed');
	process.exit(fails ? 1 : 0);
})().catch((e) => {
	console.error('ERROR', e);
	process.exit(2);
});
