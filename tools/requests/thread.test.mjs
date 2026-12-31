/**
 * Following a request: customer API, limits, Telegram webhook, the assistant's tool. Local site only; removes what it made.
 * The local PHP server must run with auto_prepend_file=tools/requests/test-guard.php (nothing leaves the computer).
 * Run: KMPR_QC_BASE=http://localhost:10039 KMPR_QC_OUT=<guard's out.log> node tools/requests/thread.test.mjs
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const here = import.meta.dirname, BASE = process.env.KMPR_QC_BASE || 'http://localhost:10039', OUT = process.env.KMPR_QC_OUT || '/tmp/kmpr-out.log';
if (!/localhost|\.local/.test(BASE)) throw new Error('local site only');
const wp = (code) => execFileSync(path.join(here, '../accounts-qc/wp.sh'), [code], { encoding: 'utf8' }).trim();
let bad = 0;
const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? '✓' : '✗', n, c ? '' : typeof x === 'string' ? x : JSON.stringify(x)); };
const post = async (p, body, headers = {}) => {
	const r = await fetch(BASE + '/wp-json/kmpr/v1/' + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
	const t = await r.text();
	let j = null;
	try { j = JSON.parse(t); } catch { j = { raw: t.slice(0, 200) }; }
	return { s: r.status, j, h: r.headers, t };
};
const clean = () => wp(`global $wpdb; foreach (array('kmpr_tr','kmpr_rq_','kmpr_gfbd_','kmpr_tgu_') as $k) { $wpdb->query("DELETE FROM {$wpdb->options} WHERE option_name LIKE '%transient%" . $wpdb->esc_like($k) . "%'"); }`);
const out = () => (fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '');
const was = wp(`echo base64_encode(serialize(array(get_option('kmpr_gfb_desk', ''), get_option('kmpr_tg_hook', ''))));`);
const file = path.join(os.tmpdir(), `kmpr-rq-key-${process.pid}`), made = [];
const desk = (...a) => { const r = spawnSync('python3', ['-I', path.join(here, 'rq.py'), ...a], { encoding: 'utf8', env: { ...process.env, KMPR_FB_BASE: BASE, KMPR_FB_KEY_FILE: file } }); return (r.stdout + r.stderr).trim(); };
try {
	clean();
	fs.writeFileSync(file, wp('echo kmpr_gfb_desk_new();'), { mode: 0o600 });
	const secret = 'S'.repeat(40);
	wp(`update_option('kmpr_tg_hook', array('on' => 1, 'secret' => '${secret}', 'bot' => '${createHash('md5').update(process.env.KMPR_QC_TOKEN || 'test:token').digest('hex')}'), false);`);
	const send = (n, extra = {}) => post('project-request', { name: n, phone: '۰۹۱۲۱۱۱۲۲۳۳', type: 'website', channel: 'phone', message: 'یک متن آزمایشی KM-999999-ZZZZ', elapsed: 9000, rid: crypto.randomUUID(), ...extra });

	const a = await send('QC پیگیری');
	made.push(a.j.code);
	const [code, key] = a.j.track.split('#')[1].split('.');
	ok('request stored, private link given', a.s === 201 && code === a.j.code && key.length === 32, a);
	ok('notification carries the answer button', /rq:\d+:a/.test(out().slice(-3000)), out().slice(-600));

	// Customer
	const by = await post('request-track', { code: code.toLowerCase(), phone: '+98 912 111 2233' });
	ok('opens with code + phone (any spelling)', by.s === 200 && by.j.key === key, by);
	ok('no phone, note or id in the answer', !/2233|"note"|"id"|"phone"/.test(by.t), by.t);
	ok('never cached', by.h.get('cache-control') === 'no-store');
	ok('opens with the link', (await post('request-track', { code, key })).s === 200);
	const no1 = await post('request-track', { code, phone: '09120000000' }), no2 = await post('request-track', { code: 'KM-260101-AAAA', phone: '09120000000' });
	ok('wrong phone and unknown code look the same', no1.s === 404 && no1.t === no2.t, [no1, no2]);
	ok('wrong key refused', (await post('request-track', { code, key: '0'.repeat(32) })).s === 404);
	ok('odd input refused, no error page', (await post('request-track', { code: ['x'], key: { a: 1 }, phone: [1] })).s === 404);
	const m1 = await post('request-track/message', { code, key, text: 'سلام <b>من</b>\nخط دوم' });
	ok('customer writes', m1.s === 201 && m1.j.items.length === 1 && m1.j.items[0].me && m1.j.items[0].text === 'سلام من\nخط دوم', m1);
	ok('same text twice is one message', (await post('request-track/message', { code, key, text: 'سلام <b>من</b>\nخط دوم' })).j.items.length === 1);
	ok('empty message refused', (await post('request-track/message', { code, key, text: '  ' })).s === 422);
	ok('owner told', out().includes('پیام مشتری'));

	// Telegram
	let n = Date.now();
	const hook = (u, s = secret) => post('tg-hook', { update_id: ++n, ...u }, { 'X-Telegram-Bot-Api-Secret-Token': s });
	const msg = (text, re, chat = 1) => ({ message: { chat: { id: chat }, text, ...(re ? { reply_to_message: { text: re } } : {}) } });
	const head = `📥 درخواست پروژه جدید  ${code}\n\nQC\nKM-999999-ZZZZ`;
	ok('webhook without the secret refused', (await hook(msg('نه', head), 'x')).s === 401);
	ok('another chat is ignored', (await hook(msg('نه', head, 2))).t === '');
	const r1 = await hook(msg('سلام؛ فردا نمونه را می‌فرستم.\nhttps://kmpr.ir/portfolios/', head));
	ok('«Reply» stores the answer and confirms', r1.j?.method === 'sendMessage' && r1.j.text.includes('ثبت شد') && r1.j.text.includes(code), r1);
	ok('buttons: WhatsApp with the link, take back', /wa\.me\/98912/.test(JSON.stringify(r1.j)) && /:undo/.test(r1.t), r1.t);
	n--;
	ok('a repeated update does nothing', (await hook(msg('سلام؛ فردا نمونه را می‌فرستم.', head))).t === '');
	let v = (await post('request-track', { code, key })).j;
	ok('customer sees it, status moved', v.items.length === 2 && !v.items[1].me && v.status.key === 'contacted', v);
	ok('photo without text: told that only text goes', (await hook({ message: { chat: { id: 1 }, photo: [], reply_to_message: { text: head } } })).j.text.includes('فقط متن'));
	const id = /rq:(\d+):/.exec(r1.t)[1];
	const cb = (data) => hook({ callback_query: { id: '7', data, message: { chat: { id: 1 } } } });
	const pr = await cb(`rq:${id}:a`);
	ok('«جواب» asks for the text', pr.j.reply_markup.force_reply === true && pr.j.text.includes(code), pr);
	const plain = pr.j.text.replace(/<[^>]+>/g, '');
	ok('an answer to that question lands too', (await hook(msg('جواب دوم', plain))).j.text.includes('ثبت شد'));
	ok('take back', (await cb(`rq:${id}:undo`)).j.text.includes('پاک شد') && (await post('request-track', { code, key })).j.items.length === 2);
	ok('status by button', (await cb(`rq:${id}:proposal`)).j.text.includes('پیشنهاد') && (await post('request-track', { code, key })).j.status.step === 3);
	ok('strange buttons do nothing', (await cb('rq:1:a')).j.method === 'answerCallbackQuery' && (await cb(`rq:${id}:zzz`)).j.text.includes('نمی‌شناسم'));
	ok('/requests when all are answered or a list', (await hook(msg('/requests'))).j.method === 'sendMessage');
	ok('a reply to something else explains itself', (await hook(msg('x', 'سلام'))).j.text.includes('وصل نیست'));
	ok('«CODE text» works without reply', (await hook(msg(`${code} جواب با کد`))).j.text.includes('ثبت شد'));

	// Assistant
	await post('request-track/message', { code, key, text: 'باشه، منتظرم' });
	const l = desk();
	ok('tool: who waits, without the phone', l.includes(code) && l.includes('باشه، منتظرم') && !l.includes('09121112233'), l);
	ok('tool: contact only when asked', desk('show', code, '--contact').includes('09121112233') && !desk('show', code).includes('09121112233'));
	ok('tool: reply', desk('reply', code, 'جواب از دستیار').includes('جواب از دستیار') && !desk().includes(code));
	ok('tool: note stays private', desk('note', code, 'رازدار').includes('رازدار') && !(await post('request-track', { code, key })).t.includes('رازدار'));
	ok('tool: read by the customer', /last answer read/.test(desk('show', code)));
	ok('tool: status, unknown one refused', desk('status', code, 'won').includes('| won |') && desk('status', code, 'xx').startsWith('HTTP 422'));
	fs.writeFileSync(file, 'wrong');
	ok('tool: wrong key refused', desk().startsWith('HTTP 401'));

	// E-mail
	const e = await send('QC ایمیل', { channel: 'email', email: 'qc@example.com' });
	made.push(e.j.code);
	await hook(msg('جواب ایمیلی', `📥 ${e.j.code}`));
	await new Promise((r) => setTimeout(r, 1500));
	ok('answer is announced by e-mail with the link', /MAIL .*qc@example\.com.*track/.test(out().slice(-4000)), out().slice(-500));

	// Limits
	let s = 0;
	for (let i = 0; i < 9; i++) s = (await post('request-track/message', { code, key, text: 'پیام ' + i })).s;
	ok('too many messages in a row: 429', s === 429, String(s));
	for (let i = 0; i < 14; i++) s = (await post('request-track', { code: 'KM-260101-AAAA', phone: '09120000000' })).s;
	ok('guessing stops: 429', s === 429, String(s));
	wp(`update_option('kmpr_tg_hook', array('on' => 1, 'secret' => '${secret}', 'bot' => 'other'), false);`);
	ok('another bot token closes the webhook', (await hook(msg('x', head))).s === 401);
} finally {
	clean();
	wp(`$w = unserialize(base64_decode('${was}')); update_option('kmpr_gfb_desk', $w[0], false); update_option('kmpr_tg_hook', $w[1] ?: array('on' => 0), false); foreach (array('${made.filter(Boolean).join("','")}') as $c) { $id = kmpr_request_by_code($c); if ($id) wp_delete_post($id, true); }`);
	fs.rmSync(file, { force: true });
}
console.log(bad ? `${bad} FAILED` : 'all ok');
process.exit(bad ? 1 : 0);
