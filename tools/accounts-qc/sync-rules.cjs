/**
 * Progress of single games through an account: the browser half (sync.js) and the server half (accounts.php) must give the same
 * result, never lower anything, and keep settings of the device on the device.
 *   node sync-rules.cjs        (needs esbuild of the theme and the local site's database)
 */
const { execFileSync } = require('child_process'), fs = require('fs'), os = require('os'), path = require('path');
const THEME = path.join(__dirname, '../../themes/kmpr'), J = JSON.stringify;
const php = (code) => JSON.parse(execFileSync('sh', [path.join(__dirname, 'wp.sh'), code], { encoding: 'utf8' }).replace(/^[^[{]*/, ''));
const keys = php('echo wp_json_encode(kmpr_acct_sync_keys());');

/* a tiny browser: one localStorage per device */
class Storage { constructor() { Object.defineProperty(this, 'm', { value: new Map() }); } getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } key(i) { return [...this.m.keys()][i] ?? null; } get length() { return this.m.size; } }
const out = path.join(os.tmpdir(), `kmpr-sync-${process.pid}.cjs`);
execFileSync(path.join(THEME, 'node_modules/.bin/esbuild'), [path.join(THEME, 'javascript/account/sync.js'), '--bundle', '--format=cjs', `--outfile=${out}`, '--log-level=error']);
const src = fs.readFileSync(out, 'utf8'); fs.unlinkSync(out);
function device(kv) {
	const ls = new Storage(), win = { kmprAccount: { keys }, localStorage: ls, dispatchEvent() {}, addEventListener() {}, crypto: globalThis.crypto }, module = { exports: {} };
	Object.entries(kv).forEach(([k, v]) => ls.setItem(k, typeof v === 'string' ? v : J(v)));
	new Function('module', 'exports', 'require', 'window', 'Storage', 'CustomEvent', 'document', src)(module, module.exports, require, win, Storage, class {}, { addEventListener() {} });
	return { ls, ...module.exports, val: (k) => { const v = ls.getItem(k); try { return JSON.parse(v); } catch (e) { return v; } } };
}
/** The server: folds blobs into an account one after another, returns the account after each. */
const server = (blobs) => php(`$a = array(); $r = array(); foreach (json_decode(base64_decode("${Buffer.from(J(blobs)).toString('base64')}"), true) as $b) { $a = kmpr_acct_merge($a, $b); $r[] = $a; } echo wp_json_encode($r);`);

let bad = 0;
const ok = (name, yes, more) => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${name}${yes ? '' : ` ${J(more)}`}`); };
const same = (name, a, b) => ok(name, J(a) === J(b), { got: a, want: b });
const sorted = (o) => (Array.isArray(o) ? o.map(sorted) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])])) : o);

const phone = {
	kmpr_secrets: ['guard', 'dream'], kmpr_gapo_guard: '4200', kmpr_gapo_story: { open: 5, done: true, seen: [1, 2], far: 90, walked: false }, kmpr_bibo_abc: '1',
	kmpr_gapo_dream_p: { stars: [3, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], day: 20100, run: 4, met: true },
	kmpr_gapo_versus_p: { open: 3, mem: { r: [1, 2], n: 9 } },
	kmpr_gapo_maestro_p: { stars: [3, 0, 0, 0, 0, 0, 0, 0], songs: ['aa', '', '', '', '', '', '', ''], seen: 1 },
	kmpr_golchin_v1: { lvl: 9, book: [0, 3], cur: { l: 9, mv: [[1, 2]] }, ord: 2 },
	kmpr_vazhe_v1: { day: 700, g: ['کتاب‌ها', 'سلامت'], end: 0, sub: 0, streak: 6, max: 6, last: 699, dist: [0, 1, 2, 0, 0, 0], lost: 1, train: 3, seen: [4, 5], kb: 'abc' },
	kmpr_piano_v1: { map: { KeyA: 1 }, labels: false, vol: 0.35, songs: { a: { done: 1, stars: 2, best: 300 } }, free: 40 },
	kmpr_kashi_v1: { cur: 4, max: 7, st: { 0: 3, 1: 1 }, nh: 2 }, kmpr_fd_v1: { seen: { x: [1] }, won: ['x'], names: ['QC', ''] }, kmpr_gc_days: ['2026-12-01', '2026-12-02'],
	kmpr_style_v1: { days: ['a'], votes: 4, me: { skin: 2 } }, kmpr_gapo_vol: '0.3',
};
const laptop = {
	kmpr_secrets: ['guard', 'origin'], kmpr_gapo_guard: '900', kmpr_gapo_story: { open: 2, done: false, seen: [2, 3], far: 120, walked: true },
	kmpr_gapo_dream_p: { stars: [1, 3, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0], day: 20101, run: 1, met: false },
	kmpr_gapo_versus_p: { open: 1, mem: { r: [5], n: 40 } },
	kmpr_gapo_maestro_p: { stars: [1, 2, 0, 0, 0, 0, 0, 0], songs: ['bb', 'cc', '', '', '', '', '', ''], seen: 2 },
	kmpr_golchin_v1: { lvl: 4, book: [1], cur: null, ord: 1 },
	kmpr_vazhe_v1: { day: 700, g: ['سلامت'], end: 1, sub: 1, streak: 1, max: 3, last: 700, dist: [1, 0, 1, 0, 0, 0], lost: 0, train: 1, seen: [5, 9], kb: 'std' },
	kmpr_piano_v1: { map: null, labels: true, vol: 1, songs: { a: { done: 1, stars: 1, best: 500 }, b: { done: 1, stars: 3, best: 10 } }, free: 5 },
	kmpr_kashi_v1: { cur: 9, max: 9, st: { 1: 2, 8: 3 }, nh: 0 }, kmpr_fd_v1: { seen: {}, won: ['y'] }, kmpr_gc_days: ['2026-12-02', '2026-12-03'], kmpr_style_v1: { days: ['b'], votes: 1 },
};
const A = device(phone), B = device(laptop), a = A.collect(), b = B.collect();
ok('settings and names are not sent', !('kmpr_gapo_vol' in a.kv) && !/vol|labels|names|"kb"|"me"|"seen":\{/.test(a.kv.kmpr_piano_v1 + a.kv.kmpr_fd_v1 + a.kv.kmpr_vazhe_v1 + a.kv.kmpr_style_v1), a.kv);
const [, ab, ab2] = server([a, b, b]);
B.apply(ab);
same('browser and server agree (phone, then laptop)', sorted(Object.fromEntries(Object.entries(B.collect().kv).map(([k, v]) => [k, JSON.parse(v)]))), sorted(Object.fromEntries(Object.entries(ab.kv).map(([k, v]) => [k, JSON.parse(v)]))));
same('a second sync changes nothing', ab2, ab);
A.apply(ab);
const [, , ba] = server([a, b, A.collect()]);
const C2 = device({}); C2.apply(ba); // a new telephone
for (const [name, d] of [['phone', A], ['laptop', B], ['new device', C2]]) {
	const v = (k) => d.val(k);
	same(`${name}: secret games`, [[...v('kmpr_secrets')].sort(), v('kmpr_gapo_guard'), v('kmpr_gapo_story').open, v('kmpr_gapo_story').done, v('kmpr_gapo_story').far], [['dream', 'guard', 'origin'], 4200, 5, true, 120]);
	same(`${name}: stars stay in their places`, [v('kmpr_gapo_dream_p').stars.slice(0, 5), v('kmpr_gapo_maestro_p').stars.slice(0, 3), v('kmpr_gapo_dream_p').stars.length], [[3, 3, 1, 2, 0], [3, 2, 0], 12]);
	same(`${name}: streak of the dream belongs to its day`, [v('kmpr_gapo_dream_p').day, v('kmpr_gapo_dream_p').run], [20101, 1]);
	same(`${name}: what Bibo knows comes from the further side`, v('kmpr_gapo_versus_p'), { open: 3, mem: { r: [1, 2], n: 9 } });
	same(`${name}: no song is lost`, v('kmpr_gapo_maestro_p').songs.slice(0, 2).map(Boolean), [true, true]);
	same(`${name}: گل‌چین`, [v('kmpr_golchin_v1').lvl, [...v('kmpr_golchin_v1').book].sort(), v('kmpr_golchin_v1').cur], [9, [0, 1, 3], { l: 9, mv: [[1, 2]] }]);
	const w = v('kmpr_vazhe_v1');
	same(`${name}: واژه (finished day wins)`, [w.day, w.g, w.end, w.sub, w.streak, w.max, w.last, w.dist], [700, ['سلامت'], 1, 1, 1, 6, 700, [1, 1, 2, 0, 0, 0]]);
	same(`${name}: کاشی, پیانو`, [v('kmpr_kashi_v1').cur, v('kmpr_kashi_v1').st, sorted(v('kmpr_piano_v1').songs)], [9, { 0: 3, 1: 2, 8: 3 }, { a: { best: 500, done: 1, stars: 2 }, b: { best: 10, done: 1, stars: 3 } }]);
	same(`${name}: days, votes`, [v('kmpr_gc_days').length, v('kmpr_style_v1').votes, [...v('kmpr_fd_v1').won].sort()], [3, 4, ['x', 'y']]);
}
same('the phone keeps its own settings', [A.val('kmpr_piano_v1').vol, A.val('kmpr_vazhe_v1').kb, A.val('kmpr_fd_v1').names, A.val('kmpr_gapo_maestro_p').songs[0]], [0.35, 'abc', ['QC', ''], 'aa']);
same('the laptop keeps its own settings', [B.val('kmpr_piano_v1').labels, B.val('kmpr_vazhe_v1').kb, B.val('kmpr_gapo_maestro_p').songs[0]], [true, 'std', 'bb']);
// favourites (javascript/games/lib/fav.js): ms * 2 + (1 = in, 0 = taken out), so the last change wins on every device
const T = 1.79e12, inAt = (t) => (T + t) * 2 + 1, outAt = (t) => (T + t) * 2;
const F1 = device({ kmpr_fav: { chess: inAt(10), xo: inAt(20), merge: inAt(90) } }), F2 = device({ kmpr_fav: { chess: outAt(50), xo: inAt(5), jota: inAt(30), merge: outAt(40) } });
for (const [name, order] of [['phone first', [F1, F2]], ['laptop first', [F2, F1]]]) {
	const acc = server(order.map((d) => d.collect())).pop(), wish = { chess: outAt(50), jota: inAt(30), merge: inAt(90), xo: inAt(20) };
	same(`favourites, ${name}: added here and later taken out there = out; put back later = in`, sorted(JSON.parse(acc.kv.kmpr_fav)), wish);
	for (const d of [F1, F2]) { const c = device({ kmpr_fav: d.val('kmpr_fav') }); c.apply(acc); same('  the device agrees', sorted(c.val('kmpr_fav')), wish); }
}
const D = device({ kmpr_golchin_v1: 'broken{', kmpr_vazhe_v1: [1, 2], kmpr_gapo_dream_p: { stars: 'x' } }); let threw = '';
try { D.apply(ba); server([D.collect(), a]); } catch (e) { threw = e.message; }
ok('broken data does no harm', !threw, threw);
const big = Object.values(ba.kv).join('').length;
ok(`size of this account's progress: ${(big / 1024).toFixed(1)} KB`, big < 8000, big);
// The profile picture: the one chosen last wins, whoever syncs last; one without a stamp (before 2026-12-30) loses to a stamped one.
const face = (avatar) => device({ kmpr_arcade_v1: { id: '11111111-2222-4333-8444-555555555555', games: {}, avatar } }), pic = (d) => d.readProfile().avatar.style;
const at0 = Date.now() - 60000, fresh = face({ style: 'panda', hue: 200, at: at0 }), stale = face({ style: 'pesteh', hue: 85 }), older = face({ style: 'shir', hue: 1, at: at0 - 9000 });
for (const [name, list] of [['new, then old', [fresh, stale, older]], ['old, then new', [older, stale, fresh]]]) same(`picture: ${name}`, server(list.map((d) => d.collect())).pop().avatar.style, 'panda');
stale.apply(fresh.collect()); same('picture: an old device takes the new one', pic(stale), 'panda');
fresh.apply(older.collect()); fresh.apply({ avatar: { style: 'pesteh', hue: 85 } }); same('picture: a page with the old account copy does not bring it back', pic(fresh), 'panda');
same('picture: the same one is no news', fresh.apply(server([fresh.collect()])[0]), false);
// The league of «ایرهاکی»: cups add up, the running league is the one further on, the look that is worn stays on its device.
const cup = (max, n, l, pick) => ({ kmpr_ah_league: { max, clean: 0, n, cups: max, run: { l, res: [[0, 1, 3, n % 3]] }, pick: { m: pick, p: 0, t: 0 } } }), one = device(cup(2, 11, 2, 1)), two = device(cup(1, 6, 1, 2));
const [, lg] = server([one.collect(), two.collect()]);
two.apply(lg); same('league: cups, running league and own look', (({ max, n, run, pick }) => [max, n, run && run.l, pick.m])(two.val('kmpr_ah_league')), [2, 11, 2, 2]);
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
