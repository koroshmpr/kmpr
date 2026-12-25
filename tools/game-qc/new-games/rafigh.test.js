/**
 * QC of «منو می‌شناسی؟» (rafigh). NODE_PATH=../../korosh-qc/node_modules node rafigh.test.js [size|--rules|--api] …   (no argument = everything)
 *   --rules  the bank (both readings, counts = PHP), deals of JS and PHP, thousands of simulated rooms with a leak check
 *   --api    a real room over REST: nothing of the other seat before both are in, wrong moves refused, no strangers, nothing kept
 *   --online with sizes: only the online part
 *   p390 …   browser: ten questions on one phone (reload in the middle), then two pages online with a rematch
 * QC_DEV=rafigh tests the sources without a production build.
 */
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const T = require('./_lib');
const { sleep } = T;
const THEME = path.resolve(__dirname, '../../../themes/kmpr');
const PHP = `${os.homedir()}/Library/Application Support/Local/lightning-services/php-8.2.30+1/bin/darwin-arm64/bin/php`;
const args = process.argv.slice(2), all = !args.length, R = T.reporter('rafigh');
const REST = `${T.BASE}/wp-json/kmpr/v1/games`;
const ID = { a: 'aaaaaaaa-9999-4999-8999-aaaaaaaa7001', b: 'aaaaaaaa-9999-4999-8999-aaaaaaaa7002' };
let Q;

const SIM = `
define('ABSPATH','/'); function add_filter(){} class WP_Error{public $c;function __construct($c,$m=''){$this->c=$c;}} function is_wp_error($x){return $x instanceof WP_Error;}
require $argv[1]; $bad=array(); $no=function($w) use(&$bad){$bad[$w]=($bad[$w]??0)+1;}; $moves=0; $left=0;
for($g=0;$g<400;$g++){ $s=null; $all=array();
 for($m=0;$m<3;$m++){ $s=kmpr_room_rf_init(array(),$s); $steps=0;
  while(!$s['over']&&$steps++<400){ $seat=random_int(0,1); $kind=random_int(0,9);
   $mv=$kind===0?array('a'=>'x','n'=>$s['r']):($kind===1?array('a'=>'ans','n'=>$s['r'],'c'=>9):($kind===2?array('a'=>'ans','n'=>$s['r']+1,'c'=>0):($s['ph']==='pick'?array('a'=>'pick','p'=>random_int(0,4),'s'=>array(3,'x',999,-4,array(1),150)):($s['ph']==='ask'?array('a'=>'ans','n'=>$s['r'],'c'=>random_int(0,1)):array('a'=>random_int(0,2)?'next':'re','n'=>$s['r'],'k'=>random_int(1,4))))));
   $was=$s; $n=kmpr_room_rf_move($s,$seat,$mv); $moves++;
   if(is_wp_error($n)){ if($kind>2&&!($was['ph']==='pick'&&$was['p'][$seat]!==null)&&!($was['ph']==='ask'&&$was['a'][$seat]!==null))$no('refused a good move '.$n->c); continue; }
   if($kind<3)$no('took a wrong move'); $s=$n;
   foreach(array(0,1) as $x){ $v=kmpr_room_rf_view($s,$x); if($s['ph']!=='show'&&!is_bool($v['a'][1-$x]))$no('leak answer'); if($s['ph']==='pick'&&!is_bool($v['p'][1-$x]))$no('leak pack'); if(count($v['q'])>$s['r']+1)$no('leak next question'); if(isset($v['used']))$no('leak used'); }
   if($s['ph']!=='show'&&$s['ph']!=='ask'&&array_filter($s['a'],fn($q)=>$q!==null))$no('answer kept');
   if($g%40===7&&$s['r']===4){ $l=kmpr_room_rf_left($s,0); if(!$l['over']||$l['winner']!==null||$l['a']!==array(null,null))$no('left'); $left++; }
  }
  if(!$s['over']||strlen($s['h'])!==10||count(array_unique($s['q']))!==10)$no('unfinished'); if($s['a']!==array(null,null))$no('answers kept at the end');
  $all=array_merge($all,$s['q']);
 }
 if(count(array_unique($all))!==30)$no('repeat in a rematch'); if(strlen(json_encode($s))>1500)$no('state too big');
}
$two=0; foreach(range(0,3) as $p){ $d=kmpr_rf_deal(array($p),array()); if(array_filter($d,fn($i)=>intdiv($i,100)!==$p))$no('wrong pack'); $two+=count(array_filter($d,fn($i)=>$i%100>29)); }
$old=range(0,43); $d=kmpr_rf_deal(array(0),$old); if(max($d)>43||count(array_unique($d))!==10)$no('used up pack');
echo json_encode(array('bad'=>$bad,'moves'=>$moves,'left'=>$left,'two'=>$two,'opts'=>KMPR_RF_OPTS));`;
function rules() {
	const bad = [], seen = new Set();
	let n = 0;
	Q.COUNTS.forEach((c, p) => {
		for (let i = 0; i < c; i++) {
			const m = Q.question(p * 100 + i, true), t = Q.question(p * 100 + i, false), txt = m.q + t.q + m.o + t.o;
			n++;
			if (![2, 4].includes(m.o.length) || t.o.length !== m.o.length || new Set(m.o).size !== m.o.length || /[{}|—]|[0-9۰-۹]\s*[-/]\s*[0-9۰-۹]/.test(txt) || m.o.some((o) => !o.trim() || o.length > 34) || seen.has(m.q)) bad.push(p * 100 + i);
			seen.add(m.q);
		}
	});
	R.ok(n >= 160 && !bad.length, `${n} questions read well in both persons, none twice`, bad.join());
	const used = [], rep = [];
	for (let g = 0; g < 12; g++) {
		const d = Q.deal([0, 1, 2, 3], used);
		if (new Set(d).size !== 10 || d.some((x) => used.includes(x))) rep.push(g);
		used.push(...d);
	}
	R.ok(!rep.length, 'twelve games in a row on one phone without a repeat', rep.join());
	const out = JSON.parse(execFileSync(PHP, ['-r', SIM, path.join(THEME, 'inc/games-rafigh.php')]).toString());
	R.ok(!Object.keys(out.bad).length && out.left > 0, `1200 simulated rooms, ${out.moves} moves: no leak, no repeat, nothing kept`, JSON.stringify(out.bad));
	R.ok(out.two === 12, 'three two-choice questions in ten', String(out.two));
	const js = Q.COUNTS.map((c, p) => Array.from({ length: c }, (_, i) => Q.question(p * 100 + i, true).o.length).join(''));
	R.ok(js.join() === out.opts.join(), 'PHP knows the right number of options for every question');
}

async function call(p, body, token) {
	const go = () => fetch(REST + p, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Connection: 'close', ...(token ? { 'X-Room-Token': token } : {}) }, body: body ? JSON.stringify(body) : undefined });
	const r = await go().catch(go);
	return r.json().catch(() => ({ ok: false, code: 'html' }));
}
async function api() {
	const id = Number((await (await fetch(`${T.BASE}/games/rafigh/`)).text()).match(/data-game-id="(\d+)"/)[1]);
	const q = await call('/rooms/quick', { game: id, player_id: ID.a, nickname: 'QC یک' });
	R.ok(!q.ok && q.code === 'friends', 'no search for strangers', q.code);
	const c = await call('/rooms', { game: id, public: true, player_id: ID.a, nickname: 'QC یک' });
	R.ok(c.ok && c.public === false, 'a room is never public');
	const j = await call(`/rooms/${c.code}/join`, { player_id: ID.b, nickname: 'QC دو' }), tk = [c.token, j.token];
	const mv = (x, m) => call(`/rooms/${c.code}/move`, { v: 1, move: m }, tk[x]), get = (x) => call(`/rooms/${c.code}?v=0`, null, tk[x]);
	R.ok(!(await mv(0, { a: 'ans', n: 0, c: 0 })).ok, 'no answer before the packs are chosen');
	await mv(0, { a: 'pick', p: 0, s: [1, 2, 3] });
	await mv(1, { a: 'pick', p: 2, s: [] });
	let s = (await get(0)).state;
	R.ok(s.ph === 'ask' && s.q.length === 1, 'only the running question is sent');
	const third = await call('/rooms/' + c.code + '/join', { player_id: 'aaaaaaaa-9999-4999-8999-aaaaaaaa7003', nickname: 'QC سه' });
	R.ok(!third.ok, 'a third person cannot enter');
	for (let r = 0; r < 10; r++) {
		await mv(0, { a: 'ans', n: r, c: 1 });
		if (r === 0) {
			const o = await get(1), none = await call(`/rooms/${c.code}?v=0`);
			R.ok(o.state.a[0] === true && o.state.a[1] === null, 'the other seat only learns that the choice is made', JSON.stringify(o.state.a));
			R.ok(!none.state.a && !none.state.q && !none.state.h, 'nothing for people without a seat', Object.keys(none.state).join());
			R.ok(!(await mv(0, { a: 'ans', n: 0, c: 0 })).ok, 'a choice cannot be changed');
			for (const [m, t] of [[{ a: 'ans', n: 0, c: 4 }, 'option 5'], [{ a: 'ans', n: 1, c: 0 }, 'next round'], [{ a: 'next', n: 0 }, 'next before both'], [{ a: 're', n: 0, k: 1 }, 'reaction before both'], [{ a: 'pick', p: 1 }, 'new pack']]) R.ok(!(await mv(1, m)).ok, `refused: ${t}`);
		}
		const v = await mv(1, { a: 'ans', n: r, c: r % 2 });
		if (r === 1) R.ok(v.state.ph === 'show' && v.state.a.join() === '1,1' && v.state.h === '01', 'both in: both see it');
		await mv(0, { a: 'next', n: r });
		s = await mv(1, { a: 'next', n: r });
	}
	R.ok(s.state.over && s.state.winner === 'draw' && s.state.h === '0101010101' && s.state.a.every((x) => typeof x !== 'number'), 'ten rounds, no loser, no answers left', JSON.stringify([s.state.h, s.state.a]));
	await call(`/rooms/${c.code}/rematch`, {}, tk[0]);
	const again = await call(`/rooms/${c.code}/rematch`, {}, tk[1]);
	R.ok(again.state.ph === 'pick' && again.state.m === 2 && again.state.first === 1 - s.state.first, 'rematch: packs again, the other one starts');
	await mv(0, { a: 'pick', p: 4, s: [] });
	await mv(1, { a: 'pick', p: 1, s: [] });
	await mv(0, { a: 'ans', n: 0, c: 1 });
	const bye = await call(`/rooms/${c.code}/leave`, {}, tk[1]), e = (await get(0)).state;
	R.ok(bye.ok && e.over && e.winner === null && e.forfeit === 1 && e.a.every((x) => typeof x !== 'number'), 'somebody leaves: nobody wins, answers are gone', JSON.stringify(e));
}

let build = null;
async function open(b, k, size, url = '/games/rafigh/') {
	const [name, w, hh, touch] = T.SIZES.find((s) => s[0] === size), page = await (await b.createBrowserContext()).newPage(), errors = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()));
	await page.setViewport({ width: w, height: hh, isMobile: touch, hasTouch: touch, deviceScaleFactor: touch ? 2 : 1 });
	await page.evaluateOnNewDocument((id, nickname) => {
		navigator.share = undefined;
		if (!localStorage.getItem('kmpr_arcade_v1')) localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } }));
	}, ID[k], k === 'a' ? 'QC سارا' : 'QC نگار');
	if (process.env.QC_DEV) {
		const D = require('../dev-build');
		build = build || (await D.build('rafigh'));
		await D.attach(page, build);
	}
	const p = { page, errors, name, w, h: hh, touch };
	p.go = async (u) => {
		await page.goto(T.BASE + u, { waitUntil: 'domcontentloaded', timeout: 90000 });
		await page.waitForFunction(() => document.querySelector('[data-stage]')?.kmprDebug, { timeout: 60000 });
		if (build) await page.evaluate((c) => document.querySelector('link[href*="games/rafigh.css"]') || document.head.insertAdjacentHTML('afterbegin', `<style>${c}</style>`), fs.readFileSync(path.join(build.dir, 'css/games/rafigh.css'), 'utf8'));
		await sleep(500);
	};
	await p.go(url);
	p.click = (s) => page.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, s);
	p.until = async (s, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await p.click(s)) return true; throw new Error(`missing ${s} (${name}, ${JSON.stringify((await p.dbg()).key)})`); };
	p.dbg = () => page.evaluate(() => document.querySelector('[data-stage]').kmprDebug.dbg);
	p.wait = async (f, ms = 15000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (f(await p.dbg())) return true; return false; };
	/** Everything of the screen is reachable without scrolling. */
	p.fits = () => page.evaluate(() => { const m = document.querySelector('.rf-main'); return m.scrollHeight - m.clientHeight; });
	p.ach = () => page.evaluate(() => JSON.parse(localStorage.getItem('kmpr_arcade_v1')).games.rafigh?.ach || []);
	return p;
}
const lay = async (p, t, fit = true) => {
	const l = await T.layout(p, '.rf'), f = await p.fits();
	R.ok(!l.length && (!fit || f < 2), t, `${l.join('; ')} scroll ${f}`);
};

async function phone(b, size) {
	const p = await open(b, 'a', size), tag = (t) => `${size} ${t}`;
	await p.until('[data-act="play"]');
	await p.page.waitForSelector('[data-mx-card="local"]');
	const menu = await p.page.$eval('[data-layer]', (e) => e.innerText.replace(/\s+/g, ' '));
	R.ok(/دو نفر لازم است/.test(menu) && !/ربات|حریف/.test(menu), tag('the menu explains it, no robot, no strangers'), menu.slice(0, 160));
	await T.shot(p, 'rafigh', 'menu');
	await p.until('[data-mx-card="local"]');
	await p.until('[data-mx="local"]');
	await p.page.waitForSelector('[data-setup]');
	await sleep(350);
	await lay(p, tag('names and packs fit'));
	await T.shot(p, 'rafigh', 'setup');
	await p.page.evaluate(() => { const f = document.querySelector('[data-setup]'); f.n0.value = 'سارا'; f.n1.value = '<b>نگار'; });
	await p.click('[data-setup] [type="submit"]');
	const lays = [];
	for (let r = 0; r < 10; r++) {
		if (r === 0) await sleep(300), await T.shot(p, 'rafigh', 'cover');
		await p.until('[data-do="open"]');
		const d = await p.dbg();
		if (r === 0) R.ok((await p.page.$eval('.rf-q', (e) => e.innerText)).includes('درباره خودت'), tag('first the one it is about'));
		await p.until('.rf-opt[data-c="1"]');
		await p.wait((x) => x.D.ph === 'cover' && /cover:\d+:1/.test(x.key));
		if (r === 0) R.ok(!(await p.page.$('.rf-opt')), tag('the answer is off the screen before the phone moves'));
		if (r === 4) {
			await sleep(300);
			await p.page.reload({ waitUntil: 'domcontentloaded' });
			await p.go('/games/rafigh/');
			await p.click('[data-act="play"]');
			R.ok(await p.wait((x) => x.D && x.D.r === 4 && x.D.turn === 1, 6000), tag('a reload continues where they were'));
		}
		await p.until('[data-do="open"]');
		if (r === 0 || d.D.q[r] % 100 > 29) lays.push((await T.layout(p, '.rf')).join() + ((await p.fits()) > 1 ? `scroll at ${r}` : ''));
		if (r === 2) await sleep(300), await T.shot(p, 'rafigh', 'two');
		await p.until(`.rf-opt[data-c="${r === 1 || r === 2 ? 0 : 1}"]`);
		await p.wait((x) => /^show/.test(x.key));
		if (r < 3) {
			await sleep(900);
			lays.push((await T.layout(p, '.rf')).join() + ((await p.fits()) > 1 ? `scroll at show ${r}` : ''));
			await T.shot(p, 'rafigh', `show${r}`);
		}
		await p.until('[data-do="next"]');
	}
	R.ok(!lays.some(Boolean), tag('questions and reveals fit'), lays.filter(Boolean).join(' | '));
	await p.page.waitForSelector('[data-card]');
	await sleep(1500);
	const ink = await p.page.$eval('[data-card]', (c) => [c.width, new Set(c.getContext('2d').getImageData(0, 380, 1080, 4).data).size]);
	R.ok(ink[0] === 1080 && ink[1] > 20, tag('the card is drawn'), ink.join());
	await T.shot(p, 'rafigh', 'end');
	const end = await p.page.$eval('.rf-end', (e) => [e.querySelector('h2').textContent, e.querySelectorAll('.rf-rec li').length, !!e.querySelector('.rf-end__b b b')]);
	R.ok(end[0] === 'با یه نگاه می‌فهمید' && end[1] === 10 && !end[2], tag('verdict for eight of ten, ten answers to look back, names escaped'), end.join());
	await p.click('[data-do="keep"]');
	await p.click('.rf-rec summary');
	await sleep(500);
	await lay(p, tag('end layout'), false);
	const got = await p.ach();
	R.ok(['first_hit', 'row3', 'packs4', 'card'].every((x) => got.includes(x)), tag('achievements unlock'), got.join());
	const old = (await p.dbg()).D.q;
	await p.click('[data-do="again"]');
	const now = (await p.dbg()).D.q;
	R.ok(now.length === 10 && !now.some((x) => old.includes(x)), tag('again: new questions'));
	const kept = await p.page.evaluate(() => localStorage.getItem('kmpr_rafigh_v1'));
	R.ok(!/"a"|"rec"/.test(kept), tag('no answers saved on the device'), kept.slice(0, 80));
	R.ok(!p.errors.length, tag('no errors'), p.errors.slice(0, 2).join(' | '));
	await p.page.close();
}

async function online(b, sa, sb, same) {
	const A = await open(b, 'a', sa), tag = (t) => `online ${sa}/${sb}: ${t}`;
	await A.until('[data-act="play"]');
	await A.until('[data-mx-card="online"]');
	await A.until('[data-mx="create"]');
	await A.page.waitForSelector('[data-mx="copy"]', { timeout: 15000 }).catch(async () => { throw new Error(`no room: ${await A.page.$eval('[data-layer]', (e) => e.innerText.replace(/\s+/g, ' ').slice(0, 300))}`); });
	await T.shot(A, 'rafigh', 'wait');
	const link = await A.page.$eval('[data-mx="copy"]', (e) => e.dataset.url), B = await open(b, 'b', sb, link.replace(/^https?:\/\/[^/]+/, ''));
	R.ok((await A.wait((d) => d.mode === 'online' && d.V)) && (await B.wait((d) => d.mode === 'online' && d.V)), tag('both in'));
	await sleep(400);
	await lay(A, tag(`packs fit ${sa}`));
	await lay(B, tag(`packs fit ${sb}`));
	await T.shot(A, 'rafigh', 'pick');
	await A.until('[data-pack="0"]');
	await B.until('[data-pack="3"]');
	const lays = [];
	for (let r = 0; r < 10; r++) {
		await A.wait((d) => d.V.ph === 'ask' && d.V.r === r);
		await B.wait((d) => d.V.ph === 'ask' && d.V.r === r);
		await A.until('.rf-opt[data-c="1"]');
		if (r === 0) {
			await B.wait((d) => d.V.a[0] === true);
			await sleep(300);
			R.ok((await B.page.$$eval('.rf-opt', (x) => x.every((o) => o.className === 'rf-opt' && !o.querySelector('em')))) && !/"a":\[1/.test(JSON.stringify((await B.dbg()).V)), tag('B cannot see the choice of A'));
			R.ok(/خودت/.test(await A.page.$eval('.rf-about', (e) => e.textContent)) !== /خودت/.test(await B.page.$eval('.rf-about', (e) => e.textContent)), tag('one reads «about you», the other the name'));
			await Promise.all([T.shot(A, 'rafigh', 'locked'), T.shot(B, 'rafigh', 'ask')]);
		}
		await B.until(`.rf-opt[data-c="${same || r % 3 ? 1 : 0}"]`);
		await A.wait((d) => d.V.ph === 'show' && d.V.r === r);
		await B.wait((d) => d.V.ph === 'show' && d.V.r === r);
		if (r < 2) {
			await B.until('[data-re="2"]');
			const ok = await A.page.waitForFunction(() => document.querySelector('[data-p="1"] [data-bub]:not([hidden])')?.textContent === 'جدی؟', { timeout: 5000 }).then(() => true, () => false);
			if (r === 0) R.ok(ok, tag('A sees the reaction of B'));
			await sleep(700);
			for (const p of [A, B]) lays.push((await T.layout(p, '.rf')).join() + ((await p.fits()) > 1 ? `${p.name} scrolls at show` : ''));
			await Promise.all([T.shot(A, 'rafigh', `on${r}`), T.shot(B, 'rafigh', `on${r}`)]);
		}
		await A.until('[data-do="next"]');
		if (r === 9 || r) await B.until('[data-do="next"]');
		else if (r === 0) R.ok(await A.wait((d) => d.V.r === 1, 24000), tag('one «next» is enough after a while'));
	}
	R.ok(!lays.some(Boolean), tag('reveals fit'), lays.filter(Boolean).join(' | '));
	await A.page.waitForSelector('[data-card]', { timeout: 8000 });
	await B.page.waitForSelector('[data-card]', { timeout: 8000 });
	await sleep(1200);
	await Promise.all([T.shot(A, 'rafigh', 'onend'), T.shot(B, 'rafigh', 'onend')]);
	const [ha, hb] = [await A.page.$eval('.rf-end__b h2', (e) => e.textContent), await B.page.$eval('.rf-end__b h2', (e) => e.textContent)];
	R.ok(ha === hb && ha === (same ? 'دو تا فنجون از یه قوری' : 'نصف رازها لو رفته'), tag('same result on both'), `${ha} | ${hb}`);
	const got = await A.ach();
	R.ok(got.includes('online') && (!same || (got.includes('ten') && got.includes('know5'))), tag('achievements'), got.join());
	const old = (await A.dbg()).V.q;
	await A.click('[data-do="rematch"]');
	await B.page.waitForFunction(() => /دیگه می‌خواد/.test(document.querySelector('[data-do="rematch"]')?.textContent), { timeout: 8000 });
	await B.click('[data-do="rematch"]');
	R.ok(await A.wait((d) => d.V.ph === 'pick' && d.V.m === 2), tag('rematch'));
	await A.until('[data-pack="0"]');
	await B.until('[data-pack="0"]');
	await A.wait((d) => d.V.ph === 'ask');
	R.ok(!old.includes((await A.dbg()).V.q[0]), tag('a new question in the rematch'));
	await B.page.evaluate(() => window.kmprQcLeave || document.querySelector('[data-stage]').kmprDebug.destroy());
	R.ok(await A.page.waitForFunction(() => /رفت/.test(document.querySelector('.rf-cover h2')?.textContent), { timeout: 9000 }).then(() => true, () => false), tag('B leaves: a kind goodbye'));
	await sleep(300);
	await T.shot(A, 'rafigh', 'gone');
	R.ok(!A.errors.length && !B.errors.length, tag('no errors'), [...A.errors, ...B.errors].slice(0, 2).join(' | '));
	await B.page.close();
	await A.page.goto('about:blank').catch(() => {});
}

(async () => {
	Q = await import(pathToFileURL(path.join(THEME, 'javascript/games/engines/rafigh-questions.js')).href);
	let b = null;
	try {
		if (all || args.includes('--rules')) rules();
		if (all || args.includes('--api')) await api();
		const sizes = all ? ['p360', 'p390', 'l844', 'd1280'] : args.filter((a) => !a.startsWith('--'));
		if (sizes.length) b = await T.launch();
		if (!args.includes('--online')) for (const s of sizes) await phone(b, s);
		if (sizes.length) await online(b, sizes[0], sizes[sizes.length - 1], false);
		if (sizes.length > 2) await online(b, sizes[1], sizes[2], true);
	} catch (e) {
		R.ok(false, 'stopped', e.stack);
	}
	R.done();
	if (b) b.process().kill('SIGKILL');
	process.exit();
})();
