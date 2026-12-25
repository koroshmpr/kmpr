/**
 * invites-rules.php with a fake push service on this computer: what it received is opened here like a browser would do it.
 * Run: NODE_PATH=../../korosh-qc/node_modules node invites-rules.test.js   (not together with friends/invites.test.js: same accounts)
 */
const fs = require('fs'), path = require('path'), http = require('http'), c = require('crypto');
const { execFile, execFileSync } = require('child_process');
const { open } = require('./push-crypto.test.js');
const WP = path.join(__dirname, '../../accounts-qc/wp.sh');
const src = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const seed = (d) => JSON.parse(execFileSync(WP, [src('friends-seed.php')], { encoding: 'utf8', env: { ...process.env, QC_DO: d } }));
const got = [];
const srv = http.createServer((q, r) => {
	const b = [];
	q.on('data', (x) => b.push(x)).on('end', () => {
		got.push({ url: q.url, head: q.headers, body: Buffer.concat(b) });
		r.writeHead(q.url === '/gone' ? 410 : q.url === '/bad' ? 400 : 201).end();
	});
});
srv.listen(0, '127.0.0.1', () => {
	const port = srv.address().port;
	const dev = ['one', 'gone', 'two', 'bad'].map((n) => { const ua = c.createECDH('prime256v1'); return { n, ua, pub: ua.generateKeys(), auth: c.randomBytes(16) }; });
	const subs = dev.map((d) => ({ endpoint: `http://127.0.0.1:${port}/${d.n}`, keys: { p256dh: d.pub.toString('base64url'), auth: d.auth.toString('base64url') } }));
	seed('seed');
	execFile(WP, [src('invites-rules.php')], { encoding: 'utf8', env: { ...process.env, QC_PORT: String(port), QC_SUBS: JSON.stringify(subs) } }, (e, out, err) => {
		console.log(out.trim(), e ? `\nFAIL ran to the end ${e.message.slice(0, 200)} ${err}` : '');
		let bad = 0;
		const ok = (v, t, x = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', t, v ? '' : x); };
		const one = got.filter((g) => g.url === '/one'), two = got.filter((g) => g.url === '/two');
		ok(one.length === 1 && two.length === 1 && got.filter((g) => g.url === '/gone').length === 1, 'each device got it once', got.map((g) => g.url).join());
		const read = [[one[0], dev[0]], [two[0], dev[2]]].map(([g, d]) => { try { return JSON.parse(open(g.body, d.ua, d.auth).text); } catch (x) { return String(x); } });
		ok(read.every((d) => d.n === 'QC آرش' && d.u === `/games/xo/?room=ABC234&inv=${'a'.repeat(32)}` && Object.keys(d).join() === 'n,g,u'), 'opened with the keys of the device', JSON.stringify(read));
		const h = (one[0] || { head: {} }).head;
		ok(h['content-encoding'] === 'aes128gcm' && +h.ttl <= 900 && +h.ttl > 890 && h.urgency === 'high' && h.topic === 'a'.repeat(32) && /^vapid t=/.test(h.authorization), 'headers', JSON.stringify(h));
		ok(seed('clean').left === 0, 'cleaned up');
		process.exit(bad || /FAIL/.test(out) || e ? 1 : 0);
	});
});
