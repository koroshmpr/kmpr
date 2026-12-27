/**
 * Per-game input adapters for run-all.js. Any engine without an entry uses `default`
 * (random taps on the stage / its buttons, swipes and the usual keys), so new games are
 * tested automatically. Override only what a game needs:
 *   seed        localStorage keys set before the page loads
 *   play(H, ms) send inputs for ~ms while the game runs
 *   toOver(H, ms) inputs used while waiting for game-over (default: same as play)
 *   overMs / over:false / overRequired
 *   afterStart(H) extra clicks after «شروع» (intro screens, level pickers)
 *   matchStart(H) choose a mode in the match menu (default: AI, else local)
 * H = { page, size, tap, tapSel, sleep, rnd, pick, center, state, res }
 */
const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Enter'];

// Visible interactive things inside the stage (buttons, role=button, data-qc-target).
async function targets(page) {
	return page.evaluate(() => {
		const st = document.querySelector('[data-stage]');
		if (!st) return [];
		const sr = st.getBoundingClientRect();
		return [...st.querySelectorAll('button:not([disabled]), [role=button], [data-qc-target], [tabindex="0"]')]
			.filter((e) => !e.closest('[hidden],[inert]'))
			.map((e) => e.getBoundingClientRect())
			.filter((r) => r.width > 4 && r.height > 4 && r.top >= sr.top - 1 && r.bottom <= sr.bottom + 1 && r.top < innerHeight && r.left < innerWidth)
			.map((r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 }));
	});
}
async function stageRect(page) {
	return page.evaluate(() => {
		const r = document.querySelector('[data-stage]').getBoundingClientRect();
		return { x: Math.max(0, r.left), y: Math.max(0, r.top), w: Math.min(r.width, innerWidth - Math.max(0, r.left)), h: Math.min(r.height, innerHeight - Math.max(0, r.top)) };
	});
}

async function swipe(H, r) {
	const { page, rnd } = H;
	const x = r.x + r.w / 2;
	const y = r.y + r.h / 2;
	const d = Math.min(r.w, r.h) * 0.3;
	const dir = H.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]);
	if (H.size.touch) {
		await page.touchscreen.touchStart(x, y);
		for (let i = 1; i <= 5; i++) await page.touchscreen.touchMove(x + (dir[0] * d * i) / 5, y + (dir[1] * d * i) / 5);
		await page.touchscreen.touchEnd();
	} else {
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x + dir[0] * d, y + dir[1] * d, { steps: 5 });
		await page.mouse.up();
	}
	void rnd;
}

async function fuzz(H, ms, keys = KEYS) {
	const { page, size, tap, sleep, rnd, pick } = H;
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		const s = await H.state();
		if (s.s === 'over' || s.result || s.s === 'paused') break;
		const r = await stageRect(page);
		const roll = Math.random();
		if (!size.touch && roll < 0.45) {
			const k = pick(keys);
			await page.keyboard.down(k);
			await sleep(rnd(30, 160));
			await page.keyboard.up(k);
		} else if (roll < 0.75) {
			const t = await targets(page);
			if (t.length) {
				const p = pick(t);
				await tap(p.x, p.y);
			} else await tap(r.x + rnd(0.1, 0.9) * r.w, r.y + rnd(0.15, 0.95) * r.h);
		} else if (roll < 0.9) {
			await tap(r.x + rnd(0.1, 0.9) * r.w, r.y + rnd(0.15, 0.95) * r.h);
		} else await swipe(H, r);
		await sleep(rnd(60, 220));
	}
}

const idle = async (H, ms) => H.sleep(ms);

// merge: the four arrows in turn, then the «finish» button when the board is stuck
const swipeKeys = async (H, ms) => {
	const t0 = Date.now();
	for (let i = 0; Date.now() - t0 < ms; i++) {
		if ((await H.state()).s !== 'running') return;
		if (await H.center(H.page, '[data-mg-finish]')) await H.tapSel('[data-mg-finish]');
		await H.page.keyboard.press(['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowUp'][i % 5]);
		await H.sleep(70);
	}
};

// basket: pull the ball back and let go
const pull = async (H, ms) => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		if ((await H.state()).s !== 'running') return;
		const r = await H.center(H.page, '.game-canvas');
		if (!r) return;
		const [x, y] = [r.x, r.y - r.h * 0.15];
		const [dx, dy] = [-r.h * H.rnd(0.02, 0.14), r.h * H.rnd(0.27, 0.34)];
		if (H.size.touch) {
			const t = H.page.touchscreen;
			await t.touchStart(x, y);
			await t.touchMove(x + dx, y + dy);
			await t.touchEnd();
		} else {
			const m = H.page.mouse;
			await m.move(x, y);
			await m.down();
			await m.move(x + dx, y + dy);
			await m.up();
		}
		await H.sleep(H.rnd(200, 500));
	}
};

// naqqash solo: type the robot's word
const nqGuess = async (H, ms) => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		if ((await H.state()).s === 'over') return;
		await H.page.evaluate(() => {
			const d = document.querySelector('[data-stage]').kmprDebug;
			const i = document.querySelector('.nq [data-input]');
			if (!d || !d.solo || !i) return;
			i.value = d.st.ph === 'draw' ? d.solo.word : '';
			i.form.requestSubmit();
		});
		await H.sleep(700);
	}
};

// hokm: call trump / next round when asked, otherwise play the first legal card
const hokmPlay = async (H, ms) => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		const s = await H.state();
		if (s.s !== 'running' || s.result) return;
		for (const q of ['[data-trump]', '[data-next]']) {
			if (await H.center(H.page, q)) {
				await H.tapSel(q);
				await H.sleep(150);
			}
		}
		const c = await H.page.evaluate(() => {
			const e = document.querySelector('.hk-hand .is-ok');
			if (!e) return null;
			const r = e.getBoundingClientRect();
			return { x: r.left + r.width * 0.2, y: r.top + r.height / 2 };
		});
		if (c) await H.tap(c.x, c.y);
		else await H.page.evaluate(() => document.querySelector('[data-table]')?.click());
		await H.sleep(90);
	}
};

// five-hand poker: my first card to the first place that is free, taps skip the comparison
/** «خال آخر»: any allowed button, as soon as it can be pressed; a tap on the card in between makes it quick. */
const chPlay = async (H, ms) => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		const s = await H.state();
		if (s.s !== 'running' || s.result) return;
		await H.page.evaluate(() => { const b = document.querySelectorAll('.ch-btns.is-on .ch-btn'); b[Math.floor(Math.random() * b.length)]?.click(); });
		await H.sleep(120);
	}
};
const pdPlay = async (H, ms) => {
	const t0 = Date.now();
	while (Date.now() - t0 < ms) {
		const s = await H.state();
		if (s.s !== 'running' || s.result) return;
		const p = await H.page.evaluate(() => {
			const d = document.querySelector('[data-stage]')?.kmprDebug, r = d?._s?.r;
			if (!r || d._busy()) return null;
			const k = r.s[0].findIndex((a) => a.length < 5);
			return [d._card(r.h[0][0]), d._place(k < 0 ? 4 : k)];
		});
		if (p) for (const [x, y] of p) { await H.tap(x, y); await H.sleep(60); }
		else if (await H.center(H.page, '.pd.is-show')) await H.tapSel('.pd.is-show');
		await H.sleep(120);
	}
};

module.exports = {
	default: {
		playMs: 7000,
		overMs: 30000,
		play: (H, ms) => fuzz(H, ms),
		toOver: (H, ms) => fuzz(H, ms),
	},
	// games that end on their own when the player does nothing (timers / collisions)
	'math-sprint': { toOver: idle, overRequired: true, overMs: 75000 },
	'esm-famil': { toOver: idle, overRequired: true, overMs: 75000 },
	'type-code': {
		// first screen: mode, level, words → «بزن بریم»
		afterStart: async (H) => {
			await H.tapSel('.tw-go');
			await H.sleep(1200);
		},
		play: async (H, ms) => {
			const t0 = Date.now();
			while (Date.now() - t0 < ms) {
				await H.page.evaluate(() => {
					const r = document.querySelector('[data-stage]')?.kmprDebug?.run;
					const f = r?.s?.target || [...(r?.s?.foes || [])].filter((x) => !x.trap && x.p > 0.02).sort((x, y) => y.p - x.p)[0];
					if (f) r.type(f.w.slice(0, f.n + 1));
				});
				await H.sleep(90);
			}
		},
		toOver: idle,
		overMs: 75000,
	},
	snake: {
		// walls mode, then straight into the wall
		toOver: async (H, ms) => {
			await H.page.keyboard.press('Digit2');
			await H.page.keyboard.press('ArrowRight');
			await H.sleep(ms);
		},
	},
	basket: {
		afterStart: async (H) => {
			await H.tapSel('.bk-pick [data-n="1"]');
			await H.sleep(300);
		},
		play: pull,
		toOver: pull,
		overMs: 75000,
		overRequired: true,
	},
	'color-race': { overMs: 45000 },
	'tehran-taxi': { toOver: idle, overRequired: true },
	'tehran-metro': { toOver: idle, overRequired: true },
	'pixel-runner': { toOver: idle, overRequired: true },
	'sky-shooter': { toOver: idle, overMs: 60000 },
	jota: { toOver: idle, overMs: 60000 },
	'rhythm-code': { toOver: idle, overMs: 60000 },
	'caspian-fishing': { toOver: idle, overMs: 110000, overRequired: true },
	qahvechi: { toOver: idle, overMs: 70000 },
	'iran-quiz': { overRequired: true, overMs: 75000, toOver: idle },
	// puzzles have no fail state: a meaningful state (moves) is enough
	sudoku: { over: false },
	hanoi: { over: false },
	'slide-puzzle': { over: false },
	debugger: { over: false }, // a run lasts at least 120 s
	chess: { over: false },
	kashi: { over: false },
	'dice-poker': { over: false }, // a full match is longer than the harness wait
	'khal-akhar': {
		matchStart: async (H) => {
			if (!(await H.tapSel('[data-mx-card="solo"]')) || !(await H.sleep(400), await H.tapSel('[data-begin]'))) H.res.fail.push('START solo sheet not found');
			await H.sleep(700);
		},
		play: chPlay,
		toOver: chPlay,
		overMs: 230000, // three minutes and the last turn
		overRequired: true,
	},
	'panj-dast': { play: pdPlay, toOver: pdPlay, overMs: 150000, overRequired: true },
	naqqash: {
		matchStart: async (H) => {
			if (!(await H.tapSel('[data-l="solo"]'))) H.res.fail.push('START solo button not found');
			await H.sleep(700);
		},
		toOver: nqGuess,
		overMs: 30000,
		overRequired: true,
	},
	piano: {
		toOver: async (H, ms) => {
			for (const q of ['[data-soundskip]', '[data-tab="learn"]', '[data-lmode="rhythm"]', '[data-tempo="1"]', '[data-song="scale"]']) {
				await H.page.evaluate((s) => {
					const e = [...document.querySelectorAll(s)].find((x) => x.offsetParent);
					if (e) e.click();
				}, q);
				await H.sleep(300);
			}
			await H.sleep(ms);
		},
		overMs: 40000,
	},
	'stack-memory': { overMs: 60000 },
	style: { over: false }, // new-games/style.test.js
	'film-duel': { over: false }, // full matches: new-games/film-duel.test.js
	// party game with its own setup and result screens; full games are covered by new-games/dor.test.js
	dor: { over: false, matchStart: async (H) => { await H.tapSel('.dr [data-do="start"]'); await H.sleep(700); } },
	merge: { play: swipeKeys, toOver: swipeKeys, overMs: 60000 },
	hokm: {
		playMs: 6000,
		overMs: 120000,
		overRequired: true,
		play: hokmPlay,
		toOver: hokmPlay,
		matchStart: async (H) => {
			if (await H.page.$('[data-mx-variant="four"]')) {
				await H.tapSel('[data-mx-variant="four"]');
				await H.sleep(450);
			}
			if (await H.page.$('.mxm-card[data-card="ai"][data-open="false"], [data-mx-card="ai"]')) {
				await H.tapSel('[data-mx-card="ai"]');
				await H.sleep(450);
			}
			await H.tapSel('[data-opt="target"][data-val="1"]');
			await H.sleep(150);
			await H.tapSel('[data-mx="ai"]');
			await H.sleep(700);
		},
	},
	'korosh-run': {
		seed: { kmpr_kr_intro: '1' },
		over: false,
	},
	KEYS,
	fuzz,
	idle,
};
