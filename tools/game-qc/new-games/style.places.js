/** Pictures of the places of «استایل روز»: node tools/game-qc/new-games/style.places.js → public/images/games/style/<kind>.webp */
const path = require('path');
const fs = require('fs');
const T = require('./_lib');
const ENG = path.resolve(__dirname, '../../../themes/kmpr/javascript/games/engines');
const OUT = path.resolve(__dirname, '../../../themes/kmpr/public/images/games/style');
(async () => {
	const { KINDS, drawPlace } = await import(path.join(ENG, 'style-places.js'));
	const { clay } = await import(path.join(ENG, 'style-art.js'));
	fs.mkdirSync(OUT, { recursive: true });
	const b = await T.launch();
	try {
		const p = await b.newPage();
		await p.setViewport({ width: 600, height: 760, deviceScaleFactor: 2 });
		for (const k of KINDS) {
			await p.setContent(`<style>body{margin:0}svg{display:block;width:600px;height:760px;filter:saturate(1.28) contrast(1.1)}</style>${drawPlace(k, clay)}`);
			const f = path.join(OUT, `${k}.webp`);
			await p.screenshot({ path: f, type: 'webp', quality: 80 });
			console.log(k, Math.round(fs.statSync(f).size / 1024), 'KB');
		}
	} finally {
		await b.close();
	}
})();
