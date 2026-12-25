/**
 * «میز پیدا کن» of «پاسور»: 3 or 4 strangers press it at the same time, meet at one table, it starts by itself and all of
 * them play. NODE_PATH=../../korosh-qc/node_modules [QC_DEV=pasur] node pasur-quick.test.js 3|4 — one at a time.
 */
const { execFileSync } = require('child_process');
const path = require('path');
const T = require('./_lib');
const { sleep, BASE } = T;
const np = Number(process.argv[2]) === 3 ? 3 : 4;
const ROOT = path.resolve(__dirname, '../../..');
const ID = Array.from({ length: np }, (_, n) => `aaaaaaaa-9999-4999-8999-0000000a6${np}0${n}`);
const NICK = ['QC سارا', 'QC مینا', 'QC رضا', 'QC نادر'];
const SIZE = [[390, 844, true], [360, 740, true], [1280, 800, false], [844, 390, true]];
const wp = (code) => execFileSync('sh', [path.join(ROOT, 'tools/accounts-qc/wp.sh'), code], { encoding: 'utf8', cwd: ROOT });
const R = T.reporter(`pasur quick ${np}`);
const until = async (fn, ms, step = 200) => { const end = Date.now() + ms; for (;;) { const x = await fn(); if (x || Date.now() > end) return x; await sleep(step); } };
const click = async (p, q) => { const hit = await until(() => p.page.evaluate((s) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length && !x.disabled); if (e) e.click(); return !!e; }, q), 15000); if (!hit) throw new Error(`missing ${q} (${p.nick})`); };
const state = (p) => p.page.evaluate(() => { const d = document.querySelector('[data-stage]').kmprDebug; return d && d.qc(); });

(async () => {
	const b = await T.launch();
	const D = process.env.QC_DEV ? require('../dev-build') : null;
	const built = D && (await D.build(process.env.QC_DEV));
	const all = [];
	try {
		for (let k = 0; k < np; k++) {
			const page = await (await b.createBrowserContext()).newPage();
			const [width, height, touch] = SIZE[k];
			const p = { page, nick: NICK[k], errors: [], touch };
			page.on('pageerror', (e) => p.errors.push(e.message));
			await page.setViewport({ width, height, isMobile: touch, hasTouch: touch });
			await page.evaluateOnNewDocument((id, nickname) => localStorage.getItem('kmpr_arcade_v1') || localStorage.setItem('kmpr_arcade_v1', JSON.stringify({ id, nickname, hash: '', sound: false, games: {}, avatar: { style: 'bot', hue: 200 } })), ID[k], NICK[k]);
			if (D) await D.attach(page, built);
			await page.goto(`${BASE}/games/pasur/`, { waitUntil: 'domcontentloaded', timeout: 90000 });
			await sleep(900);
			await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach((d) => d.close()));
			await click(p, '[data-act="play"]');
			await click(p, `[data-mx-variant="${np === 3 ? 'three' : 'four'}"]`);
			await click(p, '[data-mx-card="online"]');
			await sleep(300);
			all.push(p);
		}
		await click(all[0], '[data-mx="quick"]');
		await sleep(1200);
		await all[0].page.screenshot({ path: path.join(T.OUT, `pasur-quick-${np}-wait.png`) });
		await Promise.all(all.slice(1).map((p) => click(p, '[data-mx="quick"]')));
		const views = await until(async () => { const s = await Promise.all(all.map(state)); return s.every((x) => x && x.table && x.np === np) && s.some((x) => x.can) && s; }, 40000, 400);
		R.ok(!!views, 'the table starts by itself');
		const s = views || [];
		R.ok(new Set(s.map((x) => x.seat)).size === np, 'everybody has an own chair at the same table', JSON.stringify(s.map((x) => x.seat)));
		R.ok(new Set(s.map((x) => x.table.slice().sort().join())).size === 1, 'all see the same cards on the table');
		const names = await all[0].page.evaluate(() => document.querySelector('[data-stage]').innerText);
		R.ok(NICK.slice(1, np).every((n) => names.includes(n)), 'the names of the others are at the table');
		const start = s[0] ? s[0].n : 0;
		// two rounds: whoever has the turn plays with the robot's head
		const { optionsOf } = await import(path.join(ROOT, 'themes/kmpr/javascript/games/engines/pasur-rules.js')).catch(() => ({}));
		let done = 0;
		const end = Date.now() + 70000;
		while (done < np * 2 && Date.now() < end) {
			for (const p of all) {
				const x = await state(p);
				if (!x || !x.can) continue;
				const c = x.me.find((m) => !optionsOf || !optionsOf(m, x.table).length) ?? x.me[0];
				const rect = (q) => p.page.evaluate((a) => { const e = document.querySelector(a); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q);
				await T.tapAt(p, ...(await rect(`.ps-card[data-c="${c}"]`)));
				await sleep(500);
				const y = await state(p);
				if (y && y.n === x.n && y.can) { // it can take in more than one way (or waits for the choice): touch the cards of one set
					const set = optionsOf ? optionsOf(c, x.table)[0] || [] : [];
					for (const t of set) { const at = await rect(`.ps-card[data-c="${t}"]`); if (at && (await state(p)).n === x.n) await T.tapAt(p, ...at); await sleep(250); }
				}
				done++;
				await sleep(500);
			}
			await sleep(250);
		}
		const now = await Promise.all(all.map(state));
		R.ok(now[0] && now[0].n >= start + np, 'people play in turn', `${start} → ${now.map((x) => x && x.n).join()}`);
		await Promise.all(all.map((p, k) => p.page.screenshot({ path: path.join(T.OUT, `pasur-quick-${np}-${k}.png`) })));
		R.ok(all.every((p) => !p.errors.length), 'no page errors', all.flatMap((p) => p.errors).join(' | '));
	} catch (e) {
		R.ok(false, 'stopped', e.message);
		await Promise.all(all.map((p, k) => p.page.screenshot({ path: path.join(T.OUT, `pasur-quick-${np}-stop${k}.png`) }).catch(() => {})));
	}
	await Promise.all(all.map((p) => p.page.goto('about:blank').catch(() => {})));
	await sleep(300);
	R.note(wp(`global $wpdb; $n = 0; foreach (array('${ID.join("','")}') as $i) { $n += (int) $wpdb->query($wpdb->prepare('DELETE FROM ' . kmpr_games_rooms_table() . " WHERE engine LIKE 'pasur%%' AND players LIKE %s", '%' . $i . '%')); $wpdb->delete(kmpr_games_table(), array('player_id' => $i)); $wpdb->delete(kmpr_games_players_table(), array('player_id' => $i)); } echo "cleaned: $n rooms";`));
	R.done && R.done();
	b.process().kill('SIGKILL');
	process.exit();
})();
