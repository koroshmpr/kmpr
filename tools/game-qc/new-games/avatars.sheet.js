/** Contact sheet of all profile pictures (big, and at list size). Output: out/avatars.png. */
const { launch, OUT } = require('./_lib');
(async () => {
	const { AVATARS, AVATAR_HUES, avatarSvg } = await import('data:text/javascript,' + encodeURIComponent(require('fs').readFileSync(__dirname + '/../../../themes/kmpr/javascript/games/lib/avatar.js', 'utf8')));
	const bad = AVATARS.filter((a) => !/^[a-z]{2,12}$/.test(a.id) || /NaN|undefined/.test(avatarSvg('x', { style: a.id, hue: 40 })));
	const n = {}; AVATARS.forEach((a) => (n[a.group] = (n[a.group] || 0) + 1));
	console.log(AVATARS.length, JSON.stringify(n), bad.length ? 'BAD ' + bad.map((a) => a.id) : 'ok', 'longest', Math.max(...AVATARS.map((a) => a.id.length)));
	const b = await launch(), p = await b.newPage();
	await p.setViewport({ width: 1240, height: 760, deviceScaleFactor: 1.5 });
	await p.setContent(`<body dir=rtl style="margin:10px;background:#0b1020;color:#fff;font:13px Tahoma;display:grid;grid-template-columns:repeat(12,1fr);gap:8px;text-align:center">${AVATARS.map((a, i) => `<div>${avatarSvg('x', { style: a.id, hue: AVATAR_HUES[(i * 3) % 10].h }, 92)}<br>${avatarSvg('x', { style: a.id, hue: AVATAR_HUES[(i * 3) % 10].h }, 36)} ${a.label}</div>`).join('')}`);
	await p.screenshot({ path: OUT + '/avatars.png' });
	b.process().kill('SIGKILL'); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.log(e); process.exit(1); });
