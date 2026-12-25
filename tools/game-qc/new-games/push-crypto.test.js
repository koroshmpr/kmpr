/**
 * The encryption of the notifications (inc/accounts-push.php), without a browser and without sending anything: the vector of
 * RFC 8291 section 5, own messages opened with the crypto module of Node, the VAPID signature, which addresses are allowed.
 * Run: node push-crypto.test.js   (keys made here live in memory only; the key pair of the site is used, never printed)
 */
const c = require('crypto');
const path = require('path');
const { execFileSync } = require('child_process');
const wp = (code) => execFileSync(path.join(__dirname, '../../accounts-qc/wp.sh'), [code], { encoding: 'utf8' }).trim();
const T = require('./_lib');
const R = T.reporter('push crypto');
const b = (s) => Buffer.from(s, 'base64url');

/** What a browser does with the body it gets (RFC 8291 + 8188). */
function open(body, ua, auth) {
	const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), as = body.subarray(21, 21 + body[20]), enc = body.subarray(21 + body[20]);
	const uaPub = ua.getPublicKey();
	const ikm = c.hkdfSync('sha256', ua.computeSecret(as), auth, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, as]), 32);
	const cek = Buffer.from(c.hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
	const nonce = Buffer.from(c.hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
	const d = c.createDecipheriv('aes-128-gcm', cek, nonce);
	d.setAuthTag(enc.subarray(-16));
	const out = Buffer.concat([d.update(enc.subarray(0, -16)), d.final()]);
	return { text: out.subarray(0, -1).toString('utf8'), end: out[out.length - 1], rs, as: as.length };
}
module.exports = { open };
if (require.main !== module) return;

/* the vector */
const V = {
	text: 'When I grow up, I want to be a watermelon',
	auth: 'BTBZMqHH6r4Tts7J_aSIgg',
	uaPriv: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
	ua: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
	asPriv: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
	as: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
	salt: 'DGv6ra1nlYgDCS1FRnbzlw',
	body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};
const point = b(V.as);
const pem = c.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: V.asPriv, x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url') } }).export({ type: 'pkcs8', format: 'pem' });

/* twenty devices of my own (leading zeros in a shared secret show up only now and then) */
const mine = Array.from({ length: 20 }, () => {
	const ua = c.createECDH('prime256v1');
	return { ua, auth: c.randomBytes(16), pub: ua.generateKeys() };
});
const TEXT = JSON.stringify({ n: 'QC بهار', g: 'دوز', u: '/games/xo/?room=ABC123&inv=' + 'a'.repeat(32) });
const URLS = {
	yes: ['https://fcm.googleapis.com/fcm/send/abc:DEF', 'https://fcm.googleapis.com/wp/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://wns2-par02p.notify.windows.com/w/?token=abc%3d', 'https://web.push.apple.com/QGuQ'],
	no: ['http://fcm.googleapis.com/fcm/send/a', 'https://fcm.googleapis.com.evil.com/a', 'https://evil.com/fcm.googleapis.com/', 'https://fcm.googleapis.com@evil.com/a', 'https://fcm.googleapis.com:8080/a', 'https://evilfcm.googleapis.com/a', 'https://notify.windows.com.evil.com/a', 'https://evilpush.apple.com/a', 'https://127.0.0.1/a', 'http://127.0.0.1:9/a', 'https://localhost/a', 'http://169.254.169.254/latest', 'file:///etc/passwd', 'gopher://fcm.googleapis.com/a', 'https://web.push.apple.com/a b', "https://web.push.apple.com/a\r\nX: 1", 'https://web.push.apple.com\\@evil.com/', '', null, ['https://web.push.apple.com/a'], 'https://web.push.apple.com/' + 'a'.repeat(1100)],
};
const q = (v) => `json_decode(base64_decode('${Buffer.from(JSON.stringify(v)).toString('base64')}'), true)`;
const out = JSON.parse(wp(`
$v = ${q({ ...V, pem })};
$pair = array('key' => openssl_pkey_get_private($v['pem']), 'pub' => kmpr_b64u_in($v['as'], 65));
$o = array('rfc' => kmpr_b64u(kmpr_push_encrypt($v['text'], kmpr_b64u_in($v['ua'], 65), kmpr_b64u_in($v['auth'], 16), $pair, kmpr_b64u_in($v['salt'], 16))));
foreach (${q(mine.map((m) => [m.pub.toString('base64url'), m.auth.toString('base64url')]))} as $m) $o['own'][] = kmpr_b64u(kmpr_push_encrypt(base64_decode('${Buffer.from(TEXT).toString('base64')}'), kmpr_b64u_in($m[0], 65), kmpr_b64u_in($m[1], 16)));
$o['point'] = kmpr_push_encrypt('x', "\\x04" . str_repeat("\\x01", 64), str_repeat('a', 16));
$o['long'] = kmpr_push_encrypt(str_repeat('x', 3001), kmpr_b64u_in($v['ua'], 65), kmpr_b64u_in($v['auth'], 16));
$o['vapid'] = kmpr_push_vapid('https://fcm.googleapis.com/fcm/send/abc');
$o['sig'] = array(); for ($i = 0; $i < 60; $i++) { openssl_sign('x' . $i, $der, $v['pem'], OPENSSL_ALGO_SHA256); $o['sig'][] = kmpr_b64u(kmpr_push_sig($der)); }
foreach (${q(URLS)} as $k => $l) foreach ($l as $u) $o[$k][] = kmpr_push_endpoint_ok($u);
global $wpdb; $o['auto'] = $wpdb->get_var("SELECT autoload FROM {$wpdb->options} WHERE option_name = 'kmpr_push_keys'");
$o['same'] = kmpr_push_keys()['pub'] === get_option('kmpr_push_keys')['pub'];
$o['base0'] = kmpr_push_test_base();
define('KMPR_PUSH_TEST', 4567);
$o['base1'] = kmpr_push_test_base();
add_filter('home_url', fn() => 'https://kmpr.ir/');
$o['base2'] = kmpr_push_test_base();
$o['hook'] = kmpr_push_endpoint_ok('http://127.0.0.1:4567/a');
echo wp_json_encode($o);`));

R.ok(out.rfc === V.body, 'RFC 8291 section 5: the same bytes', out.rfc === V.body ? '' : out.rfc);
const rfcUa = c.createECDH('prime256v1');
rfcUa.setPrivateKey(b(V.uaPriv));
R.ok(open(b(V.body), rfcUa, b(V.auth)).text === V.text, 'the reader of this test opens the vector too');
const got = out.own.map((x, i) => open(b(x), mine[i].ua, mine[i].auth));
R.ok(got.every((g) => g.text === TEXT && g.end === 2 && g.rs === 4096 && g.as === 65), 'twenty own messages opened in Node, Persian whole');
R.ok(new Set(out.own.map((x) => b(x).subarray(0, 86).toString('hex'))).size === 20, 'a new key and salt for every message');
R.ok(out.point === null, 'a point that is not on the curve is refused');
R.ok(out.long === null, 'longer than one record is refused');
const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(out.vapid);
const k = m && b(m[4]), claims = m && JSON.parse(b(m[2]));
const pub = m && c.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: k.subarray(1, 33).toString('base64url'), y: k.subarray(33).toString('base64url') } });
R.ok(m && c.verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key: pub, dsaEncoding: 'ieee-p1363' }, b(m[3])), 'VAPID: signature verified in Node');
R.ok(m && JSON.parse(b(m[1])).alg === 'ES256' && claims.aud === 'https://fcm.googleapis.com' && claims.exp - Date.now() / 1000 < 86400 && claims.exp > Date.now() / 1000 && /^https:/.test(claims.sub), 'VAPID: aud, exp under a day, sub', JSON.stringify(claims));
const asPub = c.createPublicKey(pem);
R.ok(out.sig.every((s, i) => b(s).length === 64 && c.verify('sha256', Buffer.from('x' + i), { key: asPub, dsaEncoding: 'ieee-p1363' }, b(s))), 'sixty signatures from DER to 64 bytes');
R.ok(/^(off|no)$/.test(out.auto) && out.same, 'the key pair: not autoloaded, stays the same', out.auto);
R.ok(out.yes.every(Boolean), 'addresses of the four services', JSON.stringify(out.yes));
R.ok(out.no.every((x) => x === false), 'nothing else', JSON.stringify(out.no.map((x, i) => x && URLS.no[i]).filter(Boolean)));
R.ok(out.base0 === '' && out.base1 === 'http://127.0.0.1:4567/' && out.base2 === '' && out.hook === false, 'the test address: needs the constant and localhost; never on kmpr.ir', JSON.stringify([out.base0, out.base1, out.base2, out.hook]));
R.done();
