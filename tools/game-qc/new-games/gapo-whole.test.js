/**
 * Is all of him seen? Every act, mood and dance on the running board, at the left and at the right edge of the page:
 *  - nothing of him, his things or his bubble leaves the visible page;
 *  - nothing lies behind the yellow strip: the picture is the same when he is lifted above everything (what is really painted).
 * node gapo-whole.test.js [320|360|390|1280] [names,…]   Sheet of the lowest moments: out/whole-<width>.png. About a minute and a half a width.
 */
const { launch, sleep, OUT } = require('./_lib');
const { hub, center, fire, strip, sheet, eye, eyeEnd } = require('./_gapo');
const w = +(process.argv[2] || 390), only = process.argv[3] && process.argv[3].split(','), K = 4;
const ACT = 'boxer,karate,crane,ninja,sumo,mime,chain,sword,gun,dodge,box,cry,punch,charge,ghost,bow,mega,glare,bite,faint,bribe,spin,turn'.split(',');
const QUIRK = 'mime,nap,stare,tiptoe,trip,snack,balloon,jog,hum,stretch,back'.split(',');
const MOVE = 'strut,slide,step,shoulders,roll,robot,kick,wave,spin,bandari,karam,gher,cossack,headspin,worm,disco,guitar,dj,flip,pant,sit'.split(',');
const NUDGE = 'headset,sing,beg,plead,tap,alone'.split(',');
const HOUR = [8, 12, 13, 17, 21, 2];
const LOW = ['hide', 'hole']; // goes behind the strip on purpose
const S = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.stringify(v)])), done = { open: 5, done: 1 };
const STAGE = { poke: {}, ...Object.fromEntries(['hole', 'melon', 'rain', 'bat', 'crab'].map((k, i) => [k, S({ kmpr_secrets: ['guard'], kmpr_gapo_story: { open: i + 1 } })])), dream: S({ kmpr_secrets: ['guard', 'dream'], kmpr_gapo_story: done }), snake: S({ kmpr_secrets: ['guard', 'dream'], kmpr_gapo_story: done, kmpr_gapo_dream_p: { stars: [3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0] } }), origin: S({ kmpr_secrets: ['guard', 'dream', 'origin'], kmpr_gapo_story: done }), knock: S({ kmpr_secrets: ['guard', 'dream', 'origin'], kmpr_gapo_story: done, kmpr_bibo_free: 1 }), versus: S({ kmpr_secrets: ['guard', 'dream', 'origin', 'versus'], kmpr_gapo_story: done, kmpr_bibo_free: 1 }) };
const ALL = [...ACT.map((k) => ['act', k, 'kmpr:gapo-do', k]), ...QUIRK.map((k) => ['mood', k, 'kmpr:gapo-quirk', k]), ...MOVE.map((k) => ['dance', k, 'kmpr:gapo-move', k]), ...NUDGE.map((k) => ['ask', k, 'kmpr:gapo-nudge', k]), ...HOUR.map((k) => ['hour', String(k), 'kmpr:gapo-hour', k]), ...Object.keys(STAGE).map((k) => ['stage', k, 'kmpr:gapo-stage'])].filter(([a, k]) => !only || only.includes(k) || only.includes(a));
let bad = 0; const ok = (v, t) => { if (!v) bad++; if (!v || process.env.V) console.log(v ? '  ok ' : 'FAIL ', t); };
(async () => {
	const b = await launch(), t0 = Date.now(), shots = [];
	let { p, errs } = await hub(b, w, { speed: K, dsf: 1 });
	/** The strip as it is, and with him above everything; animations stand still meanwhile. Different = something was behind it. */
	const covered = async () => {
		await p.evaluate(() => { window.__hold = document.getAnimations().filter((a) => a.playState === 'running'); window.__hold.forEach((a) => a.pause()); });
		const a = await strip(p, 100, 40);
		await p.evaluate(() => { document.querySelector('.kc-parade').style.zIndex = 99; }); const c = await strip(p, 100, 40);
		await p.evaluate(() => { document.querySelector('.kc-parade').style.zIndex = ''; }); const a2 = await strip(p, 100, 40);
		await p.evaluate(() => window.__hold.forEach((x) => x.play()));
		return [a === a2 && a !== c, a];
	};
	for (const [kind, k, ev, detail] of ALL) {
		if (kind === 'stage') { await p.close(); ({ p, errs } = await hub(b, w, { speed: K, dsf: 1, store: STAGE[k] })); }
		const edges = kind === 'stage' ? 1 : 2; let l = 0, r = 0, low = 0, what = '', hid = 0, looks = 0, pic = null, begun = false, shot = false, lowest = 0;
		for (let e = 0; e < edges; e++) {
			// let him stand right at an edge first: the worst place to begin
			await p.waitForFunction(() => { const g = document.querySelector('[data-gapo]'); return g.querySelector('.kc-arm').hidden && g.querySelector('.kc-px').dataset.face === 'walk'; }, { timeout: 20000, polling: 30 }).catch(() => {});
			await fire(p, 'kmpr:gapo-at', e === 1 ? 5000 : -50);
			await eye(p); await fire(p, ev, detail);
			const s0 = Date.now(); let quiet = 0;
			while (Date.now() - s0 < 9000) {
				await sleep(kind === 'ask' ? 260 : 70);
				const st = await p.evaluate(() => { const g = document.querySelector('[data-gapo]'); return g.querySelector('.kc-px').dataset.face === 'walk' && g.querySelector('.kc-arm').hidden && !g.querySelector('.kc-prop'); });
				if (st && Date.now() - s0 > 350) { if (++quiet > 2) break; continue; } quiet = 0; begun = true;
				const now = await p.evaluate(() => window.__eye.low()), deep = now > 1; // something of him is below the edge of the strip: is it painted?
				if (looks < 5 ? deep : !shot && Date.now() - s0 > 600) { const [c, a] = await covered(); looks++; shot = true; if (c) { hid++; if (hid === 1) pic = a; } if (!pic || now > lowest) { if (!hid) pic = a; lowest = now; } }
			}
			const o = await eyeEnd(p); l = Math.max(l, o.l); r = Math.max(r, o.r); low = Math.max(low, o.low); what = o.what || what;
		}
		const out = l > 1 || r > 1;
		ok(begun && !out && (!hid || LOW.includes(k)), `${w} ${kind} ${k}: ${out ? `OUTSIDE left ${l} right ${r} (${what}) ` : ''}${hid ? `BEHIND THE STRIP in ${hid} of ${looks} looks, ` : ''}${low}px over the strip${begun ? '' : ' never began'}`);
		shots.push([`${kind} ${k}${hid ? ' HIDDEN' : ''}${out ? ' OUT' : ''}`, pic]);
	}
	ok(!errs.length, 'no script errors ' + errs.join('|'));
	const cw = Math.min(w, 390); await sheet(b, `${OUT}/whole-${w}${only ? '-some' : ''}.png`, shots.filter((s) => s[1]), w > 400 ? 640 : cw, w > 400 ? 70 : 140, w > 400 ? 2 : 4);
	console.log(`${w}: ${ALL.length} things in ${((Date.now() - t0) / 1000).toFixed(0)} s, ${bad ? `${bad} FAILED` : 'all whole'}`); b.process().kill('SIGKILL'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
