/**
 * «فرستادن بازی برای دوست» (lib/share.js, inc/games-sends.php): the button, the link, who came, what the owner sees.
 *   node send.test.js [p360 p390 l844 d1280]
 * Local only; cleans its own rows (ids aaaaaaaa-6666-…, names with «QC»).
 */
const { launch, BASE, SIZES, OUT, sleep } = require('./_lib');
const { execFileSync } = require('child_process'), { createHash } = require('crypto'), path = require('path');
const wp = (code) => execFileSync('sh', [path.resolve(__dirname, '../../accounts-qc/wp.sh'), code], { encoding: 'utf8' });
const only = process.argv.slice(2), sizes = SIZES.filter(([n]) => (only.length ? only.includes(n) : n !== 't768'));
let bad = 0;
const check = (v, t, x = '') => { if (!v) bad++; console.log(v ? '  ok ' : 'FAIL ', t, v ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
const ok = check;
const PRE = 'aaaaaaaa-6666-4666-8666-', id = (k) => PRE + String(k).padStart(12, '0'), pub = (k) => createHash('sha256').update(id(k)).digest('hex').slice(0, 10);
const CLEAN = `global $wpdb; $l='${PRE}%'; kmpr_game_delete_players($wpdb->get_col($wpdb->prepare('SELECT player_id FROM '.kmpr_games_players_table().' WHERE player_id LIKE %s',$l))); $wpdb->query($wpdb->prepare('DELETE FROM '.kmpr_env_table().' WHERE player_id LIKE %s',$l));`;
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'; // «headless» is not counted

/** A browser of its own. share: 'ok' | 'no' (cancelled) | 'none' (no share window). */
async function person(b, k, nick, size, share = 'ok') {
	const [, w, h, touch] = SIZES.find((s) => s[0] === size), c = await b.createBrowserContext(), p = await c.newPage();
	p.errs = []; p.posts = []; p.touch = touch; p.box = c;
	p.on('pageerror', (e) => p.errs.push(e.message));
	p.on('request', (r) => /pwa-stat/.test(r.url()) && p.posts.push(JSON.parse(r.postData())));
	await p.setUserAgent(UA);
	await p.setViewport({ width: w, height: h, isMobile: touch, hasTouch: touch, deviceScaleFactor: 1 });
	await p.evaluateOnNewDocument((pid, nick, share) => {
		if (location.protocol === 'about:') return;
		if (!localStorage.kmpr_arcade_v1) localStorage.kmpr_arcade_v1 = JSON.stringify({ id: pid, nickname: nick, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } });
		if (!localStorage.kmpr_pwa) localStorage.kmpr_pwa = JSON.stringify({ snooze: Date.now() + 9e8, installed: 1 });
		window.out = [];
		Object.defineProperty(navigator, 'share', { configurable: true, value: share === 'none' ? undefined : async (d) => { if (share === 'no') throw new DOMException('x', 'AbortError'); window.out.push(d); } });
		Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => void window.out.push(t) } });
	}, id(k), nick, share);
	return p;
}
const go = async (p, url) => {
	await p.goto(url.startsWith('http') ? url : BASE + url, { waitUntil: 'domcontentloaded', timeout: 90000 });
	await p.waitForNetworkIdle({ idleTime: 500, timeout: 20000 }).catch(() => {});
	await sleep(500);
	await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
};
const press = async (p, sel) => {
	const r = await p.$eval(sel, (e) => { const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, free: e.contains(document.elementFromPoint(x, y)) }; });
	if (!r.free) check(false, `${sel}: something lies over it`);
	await (p.touch ? p.touchscreen.tap(r.x, r.y) : p.mouse.click(r.x, r.y));
	await sleep(450);
};
const q = (u) => Object.fromEntries(new URL(u).searchParams);

async function look(b, size) {
	const ok = (v, t, x) => check(v, `${size}: ${t}`, x);
	const p = await person(b, 9, 'QC نگاه', size, size[0] === 'd' ? 'none' : 'ok');
	for (const slug of ['sky-shooter', 'xo', 'bug-hunter', 'gapo-dream', 'ice-caravan']) {
		const r = await p.goto(`${BASE}/games/${slug}/`, { waitUntil: 'domcontentloaded' });
		if (r.status() !== 200 || !(await p.$('.gs-top__title'))) { console.log('  —  ', slug, 'has no page here'); continue; }
		await sleep(700);
		await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
		const s = await p.evaluate(() => {
			const t = document.querySelector('.gs-top__title'), f = document.querySelector('.gs-top__fav'), n = document.querySelector('.gs-top__send'), a = f.getBoundingClientRect(), r = n.getBoundingClientRect();
			return { cut: t.scrollWidth - t.clientWidth, over: document.documentElement.scrollWidth - innerWidth, w: r.width, h: r.height, l: r.left, apart: a.left - r.right, shown: getComputedStyle(n).display !== 'none' };
		});
		ok(s.over <= 0 && (size === 'l844' ? !s.shown : s.shown && s.w >= 44 && s.h >= 44 && s.l >= 0 && s.apart >= -8 && s.cut <= 0), `${slug}: title whole, button 44 px, no wider page`, s);
	}
	await go(p, '/games/sky-shooter/');
	if (size !== 'l844') {
		await press(p, '.gs-top__send');
		if (p.touch) {
			const [d] = await p.evaluate(() => window.out), u = q(d.url);
			ok(u.utm_source === 'friend' && u.utm_medium === 'page' && u.utm_campaign === 'sky-shooter' && u.utm_content === pub(9), 'the link says who and which game', d);
			ok(!JSON.stringify(d).includes(id(9)) && /گشنه‌سواران/.test(d.text), 'no key in it, the text names the game', d);
		} else {
			await p.screenshot({ path: `${OUT}/send-${size}.png` });
			const s = await p.evaluate(() => { const l = [...document.querySelectorAll('.snd a')].map((a) => a.href), k = [...document.querySelectorAll('.snd :is(a,button)')].map((e) => e.getBoundingClientRect()); return { l, small: k.some((r) => r.height < 44 || r.width < 44) }; });
			ok(s.l.length === 2 && s.l.every((u) => decodeURIComponent(u).includes('utm_content=' + pub(9))) && !s.small, 'Telegram and WhatsApp carry the link', s);
			await press(p, '.snd [data-snd="copy"]');
			ok((await p.evaluate(() => window.out[0])).includes('utm_source=friend') && (await p.$eval('.snd [data-snd="copy"]', (e) => e.textContent.trim())) === 'کپی شد', 'copied, and says so');
			await p.keyboard.press('Escape');
			await sleep(200);
			ok(!(await p.$('.snd')), 'Esc closes it');
		}
		ok(p.posts.filter((x) => x.event === 'send').length === 1, 'counted once', p.posts);
	}
	await press(p, '.gh__more summary');
	await p.screenshot({ path: `${OUT}/send-${size}-menu.png` });
	ok(await p.$eval('.gh__menu [data-send]', (e) => e.dataset.send === 'sky-shooter' && e.offsetHeight >= 44), 'the ⋮ menu has it too');
	await go(p, '/games/');
	await press(p, '.gh__more summary');
	await press(p, '.gh__menu [data-send]');
	if (p.touch) { const d = (await p.evaluate(() => window.out)).pop(), u = q(d.url); ok(u.utm_campaign === 'karcade' && u.utm_medium === 'menu' && new URL(d.url).pathname === '/games/', 'hub: the whole Game Center', d); }
	else ok(await p.$('.snd'), 'hub: the window opens');
	ok(!p.errs.length, 'no errors', p.errs);
	await p.box.close();
}

async function count(b) {
	console.log('\nwho came');
	wp(CLEAN + `$n=current_time('mysql',true); foreach([1=>['QC فرستنده','2026-12-01 10:00:00'],3=>['QC قدیمی','2026-12-01 10:00:00']] as $k=>$x) $wpdb->insert(kmpr_games_players_table(),['player_id'=>'${PRE}'.str_pad((string)$k,12,'0',STR_PAD_LEFT),'nickname'=>$x[0],'first_seen'=>$x[1],'last_seen_at'=>$n]);`);
	const a = await person(b, 1, 'QC فرستنده', 'p390');
	await go(a, '/games/sky-shooter/');
	await press(a, '.gs-top__send');
	const url = (await a.evaluate(() => window.out))[0].url;
	a.posts.length = 0;
	await go(a, url);
	ok(!a.posts.some((x) => x.event === 'src'), 'my own look at my link is no visit', a.posts);
	const no = await person(b, 1, 'QC فرستنده', 'p390', 'no');
	await go(no, '/games/sky-shooter/');
	await press(no, '.gs-top__send');
	ok(!no.posts.some((x) => x.event === 'send') && !(await no.$('.snd')), 'cancelled = not sent, no second window', no.posts);
	for (const [k, nick] of [[2, 'QC تازه'], [3, 'QC قدیمی']]) {
		const p = await person(b, k, nick, 'p390');
		await go(p, url);
		await go(p, url);
		ok(p.posts.filter((x) => x.event === 'src' && x.by === pub(1)).length === 1, `${nick}: one visit a day`, p.posts);
		await p.waitForFunction(() => true);
		await p.evaluate((pid, by, nick) => fetch('/wp-json/kmpr/v1/games/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player_id: pid, nickname: nick, env: { src: 'friend/page/sky-shooter', by } }) }), id(k), pub(1), nick);
		ok((await p.evaluate(() => JSON.parse(localStorage.kmpr_pwa).by)) === pub(1), `${nick}: the browser remembers the sender for the heartbeat`);
		await p.box.close();
	}
	const r = JSON.parse(wp(`global $wpdb; $n=current_time('mysql',true); $t=kmpr_games_players_table(); if(!$wpdb->get_var("SELECT 1 FROM $t WHERE player_id='${id(2)}'")) $wpdb->insert($t,['player_id'=>'${id(2)}','nickname'=>'QC تازه','first_seen'=>$n,'last_seen_at'=>$n]); kmpr_send_count('0123456789','sky-shooter','came'); kmpr_send_count('${pub(1)}','nonsense','came');
		$x=fn()=>array_values(array_filter(kmpr_send_rows(7,50),fn($r)=>$r['pid']==='${id(1)}'))[0]??null;
		$o=['row'=>$x(),'of'=>kmpr_send_of('${id(1)}'),'new'=>kmpr_send_of('${id(2)}',(string)(kmpr_env_rows(['${id(2)}'])['${id(2)}']->src_by??'')),'label'=>kmpr_src_label('friend/page/sky-shooter'),'src'=>array_values(array_filter(kmpr_src_rows(7),fn($r)=>strpos($r['src'],'friend')===0)),'junk'=>(int)$wpdb->get_var('SELECT COUNT(*) FROM '.kmpr_sends_table()." WHERE sender='0123456789' OR game='nonsense'")];
		do_action('kmpr_player_moved','${id(1)}','${id(3)}'); $o['moved']=kmpr_send_of('${id(3)}'); $o['left']=kmpr_send_of('${id(1)}'); echo json_encode($o);`));
	ok(r.row && r.row.name === 'QC فرستنده' && r.row.sent === 1 && r.row.came === 2 && r.row.fresh === 1, 'panel row: 1 sent, 2 visits, 1 new player', r.row);
	ok(r.of.fresh.length === 1 && r.of.fresh[0].name === 'QC تازه' && r.new.by && r.new.by.name === 'QC فرستنده', 'both players point at each other', [r.of, r.new]);
	ok(r.label === 'دوستان (گشنه‌سواران)' && r.src.length === 1 && r.src[0].src === 'friend', 'one line for friends among the sources', [r.label, r.src]);
	ok(r.junk === 0, 'unknown sender or game: nothing written', r.junk);
	ok(r.moved.sent === 1 && r.moved.came === 2 && r.left.sent === 0, 'two players become one: numbers move along', [r.moved, r.left]);
	await a.box.close();
	await no.box.close();
}

async function panel(b) {
	console.log('\nowner panel');
	wp(CLEAN + `$n=current_time('mysql',true); $c='${pub(1)}'; foreach([1=>['QC فرستنده','2026-12-01 10:00:00'],2=>['QC تازه',$n],4=>['QC مهسا',$n]] as $k=>$x){$i='${PRE}'.str_pad((string)$k,12,'0',STR_PAD_LEFT); $wpdb->insert(kmpr_games_players_table(),['player_id'=>$i,'nickname'=>$x[0],'first_seen'=>$x[1],'last_seen_at'=>$n]); if($k>1) $wpdb->insert(kmpr_env_table(),['player_id'=>$i,'src'=>'friend/page/xo','src_at'=>$n,'src_by'=>$c,'seen'=>$n,'os'=>'android','device'=>'mobile']);} foreach([['sent','xo'],['sent','xo'],['sent','sky-shooter'],['came','xo'],['came','xo'],['came','sky-shooter']] as $x) kmpr_send_count($c,$x[1],$x[0]);`);
	const c = JSON.parse(wp('$u=get_users(["role"=>"administrator","number"=>1,"fields"=>"ids"])[0];$e=time()+900;$t=WP_Session_Tokens::get_instance($u)->create($e);echo json_encode([LOGGED_IN_COOKIE,wp_generate_auth_cookie($u,$e,"logged_in",$t),SECURE_AUTH_COOKIE,AUTH_COOKIE,wp_generate_auth_cookie($u,$e,"auth",$t)]);'));
	for (const [n, w, h] of [['p390', 390, 844], ['d1280', 1280, 900]]) {
		const x = await b.createBrowserContext(), p = await x.newPage(), errs = [];
		p.on('pageerror', (e) => errs.push(e.message));
		await p.setViewport({ width: w, height: h, isMobile: w < 500, hasTouch: w < 500 });
		await p.setCookie({ name: c[0], value: c[1], url: BASE }, { name: c[3], value: c[4], url: BASE });
		await p.goto(BASE + '/panel/', { waitUntil: 'networkidle2', timeout: 60000 });
		const there = await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((e) => e.textContent.trim() === 'دوستان'); if (!b) return ''; const x = b.closest('section'); b.click(); x.scrollIntoView({ block: 'center' }); return x.innerText; });
		await sleep(400);
		const t = await p.evaluate(() => [...document.querySelectorAll('.op-link-row')].map((e) => e.textContent).find((t) => t.includes('QC فرستنده')) || '');
		ok(/۳ ارسال · ۳ بازدید · ۲ بازیکن تازه/.test(t), `${n}: home shows the sender`, t || there);
		await p.screenshot({ path: `${OUT}/send-panel-${n}.png` });
		await p.goto(`${BASE}/panel/players/${id(1)}/`, { waitUntil: 'networkidle2', timeout: 60000 });
		await sleep(700);
		const d = await p.evaluate(() => ({ t: document.querySelector('.op-dl')?.innerText || '', over: document.documentElement.scrollWidth - innerWidth }));
		ok(/بازی برای دوستان فرستاده/.test(d.t) && /QC مهسا/.test(d.t) && d.over <= 0, `${n}: the player's page names whom they brought`, d);
		await p.screenshot({ path: `${OUT}/send-player-${n}.png` });
		await p.evaluate(() => [...document.querySelectorAll('.op-dl .op-linkish')].find((e) => /QC تازه/.test(e.textContent)).click());
		await sleep(900);
		ok(/فرستندهٔ لینک: QC فرستنده/.test(await p.$eval('.op-dl', (e) => e.innerText)), `${n}: and the new one who sent the link`);
		ok(!errs.length, `${n}: no errors`, errs);
		await x.close();
	}
}

(async () => {
	const b = await launch();
	try {
		// the looks use a player of their own, so both halves can run side by side
		await Promise.all([...sizes.map(([n]) => look(b, n)), count(b).then(() => panel(b))]);
	} catch (e) {
		bad++;
		console.log('FAIL ', e.stack);
	}
	await b.close();
	console.log(wp(CLEAN + "echo 'cleaned';"), bad ? `\n${bad} FAILED` : '\nALL PASS');
	process.exit(bad ? 1 : 0);
})();
