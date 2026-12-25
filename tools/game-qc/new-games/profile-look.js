/** Pictures of «پروفایل من» and «رتبه‌ها». node profile-look.js <guest0|guest|member|admin> <sizes,comma> [addresses,comma] → out/profile-<view>-<size>-<name>.png (rows: QC_DO=seed, profile-seed.php) */
const { launch } = require('./_lib');
const P = require('./profile-box');
(async () => {
	const [view, sizes, list = 'me/,me/ranks/,me/medals/,me/settings/,ranks/,ranks/jota/'] = process.argv.slice(2);
	const b = await launch();
	for (const s of sizes.split(',')) {
		const p = await P.person(b, view, s), bad = [];
		for (const at of list.split(',')) {
			await P.go(p, '/games/' + at);
			await P.shot(p, `${view}-${s}-${at.replace(/\W+/g, '-').replace(/-$/, '')}`);
			const l = await P.layout(p);
			if (l.wide > 0 || l.small.length || l.out) bad.push(at + ' ' + JSON.stringify(l));
		}
		console.log(view, s, bad.join('\n') || 'layout ok', p.errs.join('|') || 'no errors');
		await p.close();
	}
	b.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.log(e); process.exit(1); });
