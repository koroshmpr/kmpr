/**
 * The chosen profile picture stays: a member saves it and reloads at once; a second device with the old picture does not bring it back.
 *   NODE_PATH=../korosh-qc/node_modules node picture.test.cjs
 * Merge rules: sync-rules.cjs. The member of the test is removed at the end.
 */
const { execFileSync } = require('child_process');
const path = require('path');
const T = require('../game-qc/new-games/_lib');
const BASE = process.env.BASE || 'http://localhost:10039', KEY = 'kmpr_arcade_v1', sleep = T.sleep;
const php = (code) => execFileSync(path.join(__dirname, 'wp.sh'), [code], { encoding: 'utf8' }).trim();
const RUN = 'کیوسی' + Array.from({ length: 5 }, () => 'ابپتجدرسمن'[Math.floor(Math.random() * 10)]).join('');
const MAIL = `qcpic${Date.now().toString(36)}@example.com`, PW = 'Qc-strong-pass-42';
let bad = 0;
const ok = (c, t, x) => (c || bad++, console.log(`${c ? 'PASS' : 'FAIL'} ${t}${c ? '' : ' ' + JSON.stringify(x)}`));
const CLEAN = `global $wpdb; require_once ABSPATH."wp-admin/includes/user.php"; $t=kmpr_games_players_table();
foreach ($wpdb->get_results($wpdb->prepare("SELECT player_id, user_id FROM $t WHERE nickname = %s", "${RUN}")) as $r) { if ($r->user_id) { wp_delete_user((int)$r->user_id); } $wpdb->delete($t, array("player_id"=>$r->player_id)); echo "removed "; }
if ($u=get_user_by("email","${MAIL}")) { wp_delete_user($u->ID); echo "user removed"; }`;

(async () => {
	const was = php('echo (int) get_option("options_acct_on", 0);'); // accounts are on for the test only
	php('update_option("options_acct_on", 1);');
	const b = await T.launch(), errors = [];
	const device = async () => {
		const ctx = await b.createBrowserContext(), p = await ctx.newPage();
		p.on('pageerror', (e) => errors.push(e.message));
		await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
		return p;
	};
	const go = (p, url) => p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 60000 });
	const local = (p) => p.evaluate((k) => JSON.parse(localStorage[k] || '{}').avatar || {}, KEY);
	const signed = (p) => p.waitForFunction(() => window.kmprAccount && window.kmprAccount.user, { timeout: 30000, polling: 300 });
	const server = (id) => JSON.parse(php(`global $wpdb; $r=$wpdb->get_row($wpdb->prepare("SELECT * FROM ".kmpr_games_players_table()." WHERE player_id=%s", "${id}")); echo wp_json_encode(array("player"=>kmpr_game_avatar_clean($r->avatar), "acct"=>kmpr_acct_get_data((int)$r->user_id)["avatar"] ?? null));`));
	const form = async (p, kind, val) => {
		if (kind === 'register') await p.$eval('.ka-dlg [data-tab="register"]', (e) => e.click());
		const f = `${kind === 'register' ? '.ka-dlg ' : ''}[data-form="${kind}"]`;
		await p.waitForSelector(f);
		await p.evaluate((f, val) => Object.entries(val).forEach(([k, v]) => { const i = document.querySelector(`${f} [name="${k}"]`); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }), f, val);
		await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 30000 }), p.$eval(f + ' [type="submit"]', (e) => e.click())]);
	};
	/** Choose and save on /games/me/; returns the moment the server has answered. */
	const choose = async (p, group, style, hue) => {
		await p.waitForSelector('[data-profile="avatar"] svg', { timeout: 30000 });
		await p.waitForFunction(() => { const d = document.querySelector('[data-profile-dialog]'); if (!d.open) document.querySelector('[data-profile-edit]').click(); return d.open; }, { timeout: 20000, polling: 300 });
		await p.evaluate((g, s, h) => ['group', 'style', 'hue'].forEach((k, i) => document.querySelector(`[data-profile-dialog] [data-${k}="${[g, s, h][i]}"]`).click()), group, style, hue);
		await p.evaluate(() => document.querySelector('[data-profile-save]').click());
		await p.waitForFunction(() => document.querySelector('[data-profile-save]').dataset.state === 'done' || document.querySelector('[data-profile-err]').textContent, { timeout: 20000, polling: 30 });
	};
	try {
		const a = await device();
		await go(a, '/games/');
		await a.waitForSelector('.gc-hello[open] input', { timeout: 40000 });
		await a.$eval('.gc-hello input', (i, v) => (i.value = v), RUN);
		await a.$eval('.gc-hello__go', (e) => e.click());
		await a.waitForFunction((n, k) => JSON.parse(localStorage[k] || '{}').nickname === n, { timeout: 20000 }, RUN, KEY);
		await a.waitForFunction(() => window.kmprAccounts, { timeout: 30000, polling: 200 });
		await a.evaluate(() => (document.querySelectorAll('dialog[open]').forEach((d) => d.close()), window.kmprAccounts.open('login')));
		await a.waitForSelector('.ka-dlg[open] [data-tab="register"]');
		await form(a, 'register', { name: RUN, username: MAIL, password: PW });
		await go(a, '/games/me/');
		await signed(a);
		await sleep(5000); // the account has its first copy
		const id = await a.evaluate((k) => JSON.parse(localStorage[k]).id, KEY), old = await local(a);

		const c = await device(); // the same member on a second device, with the old picture
		await go(c, '/account/');
		await form(c, 'login', { username: MAIL, password: PW });
		await go(c, '/games/me/');
		await signed(c);

		await choose(a, 'animals', 'roobah', 200);
		await go(a, '/games/me/'); // at once
		await signed(a);
		await sleep(3000);
		let now = await local(a), srv = server(id);
		ok(now.style === 'roobah' && now.hue === 200 && now.at > 0, 'saved, reloaded at once: still the new picture', { old, now });
		ok(srv.player.style === 'roobah' && srv.acct.style === 'roobah' && srv.acct.at === now.at, 'player and account hold the same picture and stamp', srv);

		// the second device still shows the old one and saves something else
		ok((await local(c)).style === old.style, 'the second device still has the old picture', await local(c));
		await c.evaluate((k) => { const x = JSON.parse(localStorage[k]); x.games = { ...x.games, snake: { best: 7, plays: 1, time: 5, ach: [], last: 7, at: Date.now() } }; localStorage[k] = JSON.stringify(x); }, KEY);
		await go(c, '/games/');
		await signed(c);
		await sleep(7000);
		srv = server(id);
		ok(srv.acct.style === 'roobah', 'it does not bring the old picture back', srv);
		ok((await local(c)).style === 'roobah', 'it takes the new one over', await local(c));
		await go(a, '/games/');
		await signed(a);
		await sleep(5000);
		ok((await local(a)).style === 'roobah', 'the first device keeps it on the next page', await local(a));

		await go(c, '/games/me/');
		await signed(c);
		await choose(c, 'animals', 'roobah', 40); // now the other way round
		await go(a, '/games/me/');
		await signed(a);
		await sleep(5000);
		now = await local(a);
		ok(now.hue === 40, 'a newer choice of the other device arrives here', now);
		ok(!errors.length, 'no script errors', errors);
	} catch (e) {
		ok(false, 'ran to the end', String(e));
	} finally {
		b.process().kill('SIGKILL');
		console.log(php(CLEAN), php(`update_option("options_acct_on", ${Number(was)}); echo "accounts switch: ", get_option("options_acct_on");`));
	}
	console.log(bad ? `${bad} FAILED` : 'all passed');
	process.exit(bad ? 1 : 0);
})();
