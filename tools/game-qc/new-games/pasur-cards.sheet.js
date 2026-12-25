/** All cards of «پاسور» on one sheet, large and as small as on a phone → out/pasur-cards.png. Usage: node pasur-cards.sheet.js */
const T = require('./_lib'), fs = require('fs'), path = require('path');
const theme = path.join(__dirname, '../../../themes/kmpr');
const es = require(path.join(theme, 'node_modules/esbuild'));
(async () => {
	const js = es.buildSync({ entryPoints: [path.join(theme, 'javascript/games/engines/pasur-art.js')], bundle: true, write: false, format: 'iife', globalName: 'P' }).outputFiles[0].text;
	const css = fs.readFileSync(path.join(theme, 'tailwind/custom/games/pasur.css'), 'utf8');
	const b = await T.launch();
	const p = await b.newPage();
	await p.setViewport({ width: 1200, height: 1040, deviceScaleFactor: 2 });
	await p.setContent(`<style>*{box-sizing:border-box;margin:0}svg{display:block}body{background:#94202f;padding:16px}.r{display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap}${css} .r .ps-card{position:relative;left:0;top:0;flex:none}.ps-card.hid{display:none}</style><div class="ps"></div>`);
	await p.addScriptTag({ content: js });
	await p.evaluate(() => {
		const row = (l, w) => `<div class="r" style="--cw:${w}px">${l.map((c) => `<div class="ps-card ps-x${(c / 13) | 0}">${P.cardFace(c)}</div>`).join('')}</div>`;
		const court = [1, 0, 3, 2].flatMap((s) => [9, 10, 11].map((r) => s * 13 + r));
		document.body.innerHTML = P.SPRITE + row(court.slice(0, 6), 180) + row(court.slice(6), 180) + row(court.concat([12, 25, 21, 47, 26]), 60) + row(court, 44) + `<div class="r">${court.map((c) => `<i class="ps-mini ps-x${(c / 13) | 0}">${P.cardFace(c)}</i>`).join('')}</div>`;
	});
	await p.screenshot({ path: path.join(__dirname, 'out/pasur-cards.png') });
	b.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.log(e.message); process.exit(1); });
