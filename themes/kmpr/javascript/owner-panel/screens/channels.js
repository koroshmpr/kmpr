/**
 * کانال‌ها — Telegram + Bale channel publishing (engine: inc/channels/*, REST: inc/channels/rest.php).
 * Head: pause/resume switch + bot readiness chips · KPIs · channel cards · «در صف» with ETA ·
 * «ارسال‌های اخیر» (ok/fail, error, message link, retry) · «ارسال دستی» sheet (search → pick → channels → send).
 *
 * REST: GET panel/channels → {enabled, paused, ready:{telegram,bale}, channels, upcoming, recent, counts}
 *       POST panel/channels/pause {paused} → same payload
 *       POST panel/channels/send {post_id, channels?:[ids]} → {ok, message}
 *       POST panel/channels/retry {post_id, channel_id} → {ok, message}
 *       GET  panel/channels/search?q= → [{post_id, title, source, source_label, date_label}]
 * Everything degrades: missing route (404) → friendly empty state, missing fields → sane defaults.
 */
import { h, fill, icon, num, fa, ago, sheet, toast, skeleton, errorBox, empty, sw, debounce, linkBtn } from '../ui.js';
import { api } from '../api.js';

const NET = {
	telegram: { label: 'تلگرام', icon: 'send' },
	bale: { label: 'بله', icon: 'chat' },
};
const netOf = (n) => NET[n] || { label: n || '—', icon: 'megaphone' };
const RECENT_MAX = 8;
const arr = (v) => (Array.isArray(v) ? v : []);

/** Server labels first (already Persian); fall back to a relative time from the unix timestamp. */
const timeLabel = (o) => (o?.time_label ? fa(o.time_label) : o?.time ? ago(o.time) : '');
function etaLabel(u) {
	if (u.eta_label) return fa(u.eta_label);
	const d = Number(u.eta || 0) - Date.now() / 1000;
	if (!u.eta || d < 90) return 'به‌زودی';
	if (d < 3600) return num(Math.round(d / 60)) + ' دقیقه دیگر';
	return num(Math.round(d / 3600)) + ' ساعت دیگر';
}

export default {
	first: () => [['channels']], // what render() asks for first (fetched ahead by index.js)
	async render(el, ctx) {
		const st = { data: null, seq: 0, showAll: false };
		let disposed = false;
		let sendSheet = null;
		const adminUrl = () => st.data?.admin_url || ctx.boot.admin + 'admin.php?page=kmpr-channels';

		/* ---------------- persistent head (switch keeps focus across redraws) ---------------- */
		const toggle = sw(true, 'انتشار خودکار در کانال‌ها', (next, set) => setPaused(!next, set));
		const statusEl = h('span', { class: 'op-ch__status' });
		const readyEl = h('div', { class: 'op-ch__readies', role: 'list', 'aria-label': 'وضعیت ربات‌ها' });
		const warnEl = h('div', { class: 'op-ch__warn' });
		const head = h(
			'section',
			{ class: 'op-card op-ch__head', 'aria-label': 'وضعیت انتشار' },
			h('div', { class: 'op-ch__top' }, h('div', { class: 'op-ch__state' }, h('strong', { class: 'op-ch__state-title' }, 'انتشار خودکار'), statusEl), toggle),
			readyEl,
			warnEl,
		);
		const root = h('div', { class: 'op-ch' });

		function syncHead() {
			const d = st.data;
			const running = d.enabled && !d.paused;
			toggle.setAttribute('aria-checked', d.paused ? 'false' : 'true');
			toggle.disabled = !d.enabled;
			statusEl.className = 'op-ch__status is-' + (running ? 'on' : 'off');
			fill(statusEl, h('span', { class: 'op-ch__dot', 'aria-hidden': 'true' }), !d.enabled ? 'ماژول در وردپرس خاموش است' : d.paused ? 'متوقف — چیزی خودکار ارسال نمی‌شود' : 'روشن — طبق زمان‌بندی ارسال می‌شود');

			fill(readyEl, ['telegram', 'bale'].map((k) => {
				const ok = !!d.ready[k];
				return h('span', { class: 'op-ch__ready is-' + k + (ok ? ' is-ok' : ' is-off'), role: 'listitem' }, icon(netOf(k).icon, 16), h('span', null, netOf(k).label), h('span', { class: 'op-ch__ready-state' }, ok ? 'آماده' : 'ربات وصل نیست'));
			}));

			const missing = ['telegram', 'bale'].filter((k) => !d.ready[k]);
			let msg = '';
			if (!d.enabled) msg = 'ماژول کانال‌ها خاموش است؛ هیچ پستی ارسال نمی‌شود.';
			else if (missing.length === 2) msg = 'هیچ رباتی وصل نیست. توکن ربات تلگرام یا بله را در وردپرس وارد کنید.';
			else if (missing.length === 1) msg = 'ربات ' + netOf(missing[0]).label + ' وصل نیست؛ کانال‌های ' + netOf(missing[0]).label + ' ارسال نمی‌شوند.';
			fill(warnEl, msg ? h('div', { class: 'op-notice op-ch__notice' }, icon('alert', 18), h('span', { class: 'op-ch__notice-text' }, msg), linkBtn(adminUrl(), 'تنظیمات در وردپرس', 'wp', 'op-btn is-ghost is-sm', false)) : null);
		}

		async function setPaused(paused, set) {
			const prev = st.data.paused;
			st.data.paused = paused;
			syncHead(); // optimistic
			toggle.disabled = true;
			try {
				const r = await api('channels/pause', { method: 'POST', body: { paused } });
				if (disposed) return;
				if (r && typeof r === 'object' && 'channels' in r) draw(r);
				else {
					st.data.paused = r?.paused ?? paused;
					syncHead();
				}
				toast(paused ? 'انتشار خودکار متوقف شد' : 'انتشار خودکار از سر گرفته شد', { tone: paused ? 'warn' : 'ok' });
			} catch (e) {
				st.data.paused = prev;
				set(!prev);
				syncHead();
				toast(e.message, { tone: 'err' });
			} finally {
				toggle.disabled = !st.data.enabled;
			}
		}

		/* ---------------- data ---------------- */
		function normalize(d) {
			d = d || {};
			return {
				...d,
				enabled: d.enabled !== false,
				paused: !!d.paused,
				ready: { telegram: !!d.ready?.telegram, bale: !!d.ready?.bale },
				channels: arr(d.channels),
				upcoming: arr(d.upcoming),
				recent: arr(d.recent),
				counts: { queued: 0, failed_24h: 0, sent_7d: 0, ...(d.counts || {}) },
			};
		}

		async function load({ quiet = false, silent = false } = {}) {
			const seq = ++st.seq;
			if (!quiet && !st.data) fill(root, skeleton(5));
			try {
				const d = await api('channels');
				if (seq !== st.seq || disposed) return;
				draw(d);
			} catch (e) {
				if (seq !== st.seq || disposed) return;
				if (quiet && st.data) {
					if (!silent) toast(e.message, { tone: 'err' });
					return;
				}
				fill(root, e.status === 404 ? empty('بخش کانال‌ها هنوز روی سایت فعال نشده.', 'بعد از به‌روزرسانی قالب دوباره سر بزنید.') : errorBox(e, () => load()));
			}
		}

		function draw(d) {
			st.data = normalize(d);
			ctx.setBadges({ channels: Number(st.data.counts.failed_24h || 0) });
			syncHead();
			fill(root, head, kpis(), channelsSection(), h('div', { class: 'op-grid2 op-ch__cols' }, queueSection(), recentSection()));
		}

		/* ---------------- KPIs ---------------- */
		function kpis() {
			const c = st.data.counts;
			const k = (label, ic, v, cls = '') => h('div', { class: 'op-kpi op-ch__kpi' + cls }, h('span', { class: 'op-kpi__label' }, icon(ic, 16), label), h('strong', { class: 'op-kpi__value' }, num(v)));
			return h(
				'div',
				{ class: 'op-ch__kpis' },
				k('در صف', 'clock', c.queued),
				k('خطای ۲۴ ساعت', 'alert', c.failed_24h, Number(c.failed_24h) > 0 ? ' has-alert' : ''),
				k('ارسال ۷ روز', 'send', c.sent_7d),
			);
		}

		/* ---------------- channel cards ---------------- */
		function sectionHead(title, count, extra = null) {
			return h('div', { class: 'op-ch__bar' }, h('h2', { class: 'op-section-title op-ch__h' }, title, count ? h('span', { class: 'op-chip__n' }, ' (' + num(count) + ')') : null), extra);
		}

		function channelsSection() {
			const d = st.data;
			const sendBtn = h('button', { type: 'button', class: 'op-btn is-sm is-primary op-ch__send-btn', 'aria-label': 'ارسال دستی', onClick: () => openSend() }, icon('send', 18), h('span', null, 'ارسال دستی'));
			const wrap = h('section', { class: 'op-ch__sec', 'aria-label': 'کانال‌ها' }, sectionHead('کانال‌ها', d.channels.length, d.channels.length ? sendBtn : null));
			if (!d.channels.length) {
				wrap.append(h('div', { class: 'op-ch__empty' }, empty('هنوز کانالی تعریف نشده.', 'در وردپرس ← «کانال‌ها» کانال تلگرام یا بله را اضافه کنید و ربات را مدیر کانال کنید.'), linkBtn(adminUrl(), 'افزودن کانال در وردپرس', 'wp', 'op-btn is-ghost is-sm', false)));
				return wrap;
			}
			const active = d.channels.filter((c) => c.active).length;
			if (!active) wrap.append(h('p', { class: 'op-ch__hint' }, 'همه کانال‌ها غیرفعال‌اند؛ در وردپرس شناسه کانال را وارد و فعالش کنید.'));
			// Active first, then by network.
			const list = [...d.channels].sort((a, b) => Number(!!b.active) - Number(!!a.active) || String(a.network).localeCompare(String(b.network)));
			wrap.append(h('ul', { class: 'op-ch__cards' }, list.map(chCard)));
			return wrap;
		}

		function chCard(c) {
			const n = netOf(c.network);
			const labels = arr(c.source_labels).length ? arr(c.source_labels) : arr(c.sources);
			const last = c.last;
			const fails = Number(c.fails || 0);
			const notReady = c.active && !st.data.ready[c.network];
			return h(
				'li',
				{ class: 'op-ch__card is-' + c.network + (c.active ? '' : ' is-inactive') },
				h(
					'div',
					{ class: 'op-ch__card-head' },
					h('span', { class: 'op-ch__net is-' + c.network }, icon(n.icon, 14), n.label),
					h('h3', { class: 'op-ch__name' }, c.name || 'بدون نام'),
					!c.active ? h('span', { class: 'op-tag is-muted' }, 'غیرفعال') : null,
					notReady ? h('span', { class: 'op-tag is-amber' }, 'ربات وصل نیست') : null,
					fails > 0 ? h('span', { class: 'op-tag is-bad', title: 'خطاهای پیاپی' }, num(fails) + ' خطا') : null,
				),
				labels.length ? h('ul', { class: 'op-tags op-ch__srcs', 'aria-label': 'محتوای این کانال' }, labels.map((l) => h('li', { class: 'op-tag is-muted' }, l))) : h('p', { class: 'op-ch__hint' }, 'هیچ نوع محتوایی انتخاب نشده'),
				h(
					'dl',
					{ class: 'op-ch__stats' },
					h('div', null, h('dt', null, 'امروز'), h('dd', null, num(c.sent_today))),
					h('div', null, h('dt', null, '۷ روز'), h('dd', null, num(c.sent_7d))),
				),
				last
					? h(
							'p',
							{ class: 'op-ch__last' },
							h('span', { class: 'op-ch__okdot is-' + (last.ok ? 'ok' : 'fail'), role: 'img', 'aria-label': last.ok ? 'موفق' : 'ناموفق' }),
							h('span', { class: 'op-ch__last-title' }, last.title || '—'),
							h('small', { class: 'op-ch__time' }, timeLabel(last)),
						)
					: h('p', { class: 'op-ch__last is-none' }, 'هنوز پستی نرفته'),
				c.url ? linkBtn(c.url, 'باز کردن کانال', 'external', 'op-btn is-ghost is-sm op-ch__open') : null,
			);
		}

		/* ---------------- queue ---------------- */
		function queueSection() {
			const items = st.data.upcoming;
			const wrap = h('section', { class: 'op-ch__sec', 'aria-label': 'در صف' }, sectionHead('در صف', items.length));
			if (!items.length) {
				wrap.append(empty('صف خالی است.', st.data.paused ? 'انتشار خودکار متوقف است.' : 'پست‌های تازه چند دقیقه بعد از انتشار این‌جا می‌آیند.'));
				return wrap;
			}
			wrap.append(
				h('ul', { class: 'op-list' }, items.map((u) =>
					h(
						'li',
						{ class: 'op-ch__row' },
						h(
							'span',
							{ class: 'op-ch__row-main' },
							h('strong', { class: 'op-ch__row-title' }, u.title || '—'),
							h('span', { class: 'op-ch__row-sub' }, [u.source_label, arr(u.channel_names).join('، ')].filter(Boolean).join(' · ')),
						),
						h('span', { class: 'op-ch__eta' }, icon('clock', 14), etaLabel(u)),
					),
				)),
			);
			return wrap;
		}

		/* ---------------- recent sends ---------------- */
		function recentSection() {
			const items = st.data.recent;
			const wrap = h('section', { class: 'op-ch__sec', 'aria-label': 'ارسال‌های اخیر' }, sectionHead('ارسال‌های اخیر'));
			if (!items.length) {
				wrap.append(empty('هنوز ارسالی ثبت نشده.', 'بعد از اولین ارسال، نتیجه‌اش این‌جا دیده می‌شود.'));
				return wrap;
			}
			const shown = st.showAll ? items : items.slice(0, RECENT_MAX);
			wrap.append(h('ul', { class: 'op-list' }, shown.map(recentRow)));
			if (items.length > RECENT_MAX) {
				wrap.append(
					h('button', {
						type: 'button',
						class: 'op-btn is-ghost is-sm op-ch__all',
						onClick: () => {
							st.showAll = !st.showAll;
							draw(st.data);
						},
					}, st.showAll ? 'نمایش کمتر' : 'نمایش همه (' + num(items.length) + ')'),
				);
			}
			return wrap;
		}

		const channelIdOf = (r) => r.channel_id ?? st.data.channels.find((c) => c.name === r.channel_name && c.network === r.network)?.id ?? null;

		function recentRow(r) {
			const li = h('li', { class: 'op-ch__sent' + (r.ok ? '' : ' is-fail') });
			const n = netOf(r.network);
			const err = String(r.error || '').trim();
			const long = err.length > 90;
			const errEl = !r.ok && err ? h('p', { class: 'op-ch__err' + (long ? ' is-clamped' : ''), dir: 'auto' }, err) : null;
			const pill = h('span', { class: 'op-ch__pill is-' + (r.ok ? 'ok' : 'fail') }, icon(r.ok ? 'check' : 'alert', 14), r.ok ? 'ارسال شد' : 'ناموفق');
			const acts = h('div', { class: 'op-ch__acts' });
			if (r.message_url) acts.append(linkBtn(r.message_url, 'مشاهده پیام', 'external', 'op-btn is-ghost is-sm'));
			const cid = channelIdOf(r);
			if (!r.ok && r.post_id && cid !== null) {
				const retry = h('button', { type: 'button', class: 'op-btn is-sm is-primary' }, icon('refresh', 16), h('span', null, 'ارسال دوباره'));
				retry.addEventListener('click', () => doRetry(li, r, cid, retry, pill));
				acts.append(retry);
			}
			fill(
				li,
				h('div', { class: 'op-ch__sent-meta' }, pill, h('span', { class: 'op-ch__net is-' + r.network }, icon(n.icon, 12), n.label), h('span', { class: 'op-ch__chname' }, r.channel_name || ''), h('small', { class: 'op-ch__time' }, timeLabel(r))),
				r.url ? h('a', { class: 'op-ch__sent-title', href: r.url, target: '_blank', rel: 'noopener' }, r.title || '—') : h('strong', { class: 'op-ch__sent-title' }, r.title || '—'),
				errEl,
				long
					? h('button', {
							type: 'button',
							class: 'op-linkish op-ch__more',
							'aria-expanded': 'false',
							onClick: (e) => {
								const open = errEl.classList.toggle('is-clamped') === false;
								e.currentTarget.setAttribute('aria-expanded', open ? 'true' : 'false');
								e.currentTarget.textContent = open ? 'کمتر' : 'متن کامل خطا';
							},
						}, 'متن کامل خطا')
					: null,
				acts.childNodes.length ? acts : null,
			);
			return li;
		}

		async function doRetry(li, r, cid, btn, pill) {
			btn.disabled = true;
			li.classList.add('is-busy');
			// Optimistic: show it as queued right away.
			const prevPill = pill.cloneNode(true);
			pill.className = 'op-ch__pill is-queued';
			fill(pill, icon('clock', 14), 'در صف');
			try {
				const res = await api('channels/retry', { method: 'POST', body: { post_id: r.post_id, channel_id: cid } });
				if (res && res.ok === false) throw new Error(res.message || 'ارسال دوباره انجام نشد.');
				toast(res?.message || 'دوباره در صف ارسال قرار گرفت');
				if (!disposed) load({ quiet: true });
			} catch (e) {
				pill.replaceWith(prevPill);
				li.classList.remove('is-busy');
				btn.disabled = false;
				toast(e.message, { tone: 'err' });
			}
		}

		/* ---------------- manual send sheet ---------------- */
		function openSend() {
			if (sendSheet || !st.data) return;
			const input = h('input', { class: 'op-input op-search__input', type: 'search', placeholder: 'عنوان مقاله، محصول، بازی…', 'aria-label': 'جستجوی محتوا', autocomplete: 'off', enterkeyhint: 'search' });
			const results = h('ul', { class: 'op-list op-ch__results', 'aria-live': 'polite' });
			const step1 = h('div', { class: 'op-ch__step' }, h('div', { class: 'op-search' }, icon('search', 18), input), results);
			const step2 = h('div', { class: 'op-ch__step', hidden: true });
			sendSheet = sheet('ارسال دستی', h('div', { class: 'op-ch__send' }, step1, step2), { onClose: () => (sendSheet = null) });
			let seq = 0;

			async function search() {
				const my = ++seq;
				const q = input.value.trim();
				fill(results, h('li', null, skeleton(3, 'is-list')));
				try {
					const r = await api('channels/search', { query: { q } });
					if (my !== seq || !sendSheet) return;
					const items = Array.isArray(r) ? r : arr(r?.items);
					fill(results);
					if (!items.length) results.append(h('li', null, empty(q ? 'چیزی پیدا نشد.' : 'محتوایی برای ارسال نیست.', q ? 'عبارت دیگری را امتحان کنید.' : '')));
					items.forEach((it) =>
						results.append(
							h('li', null, h(
								'button',
								{ type: 'button', class: 'op-ch__pick', onClick: () => pick(it) },
								h('span', { class: 'op-ch__row-main' }, h('strong', { class: 'op-ch__row-title' }, it.title || '—'), h('span', { class: 'op-ch__row-sub' }, [it.source_label, it.date_label ? fa(it.date_label) : ''].filter(Boolean).join(' · '))),
								icon('chevron', 18),
							)),
						),
					);
				} catch (e) {
					if (my === seq && sendSheet) fill(results, h('li', null, errorBox(e, search)));
				}
			}
			input.addEventListener('input', debounce(search, 350));
			input.addEventListener('keydown', (e) => {
				if (e.key === 'Enter') {
					e.preventDefault();
					search();
				}
			});
			search();
			setTimeout(() => input.focus({ preventScroll: true }), 40);

			function pick(it) {
				const d = st.data;
				const can = (c) => c.active && d.ready[c.network];
				const picked = new Set(d.channels.filter((c) => can(c) && arr(c.sources).includes(it.source)).map((c) => c.id));
				const sendBtn = h('button', { type: 'button', class: 'op-btn is-primary op-ch__go' });
				const syncBtn = () => {
					sendBtn.disabled = !picked.size;
					fill(sendBtn, icon('send', 18), h('span', null, picked.size ? 'ارسال به ' + num(picked.size) + ' کانال' : 'یک کانال انتخاب کنید'));
				};
				const opts = d.channels.map((c) => {
					const ok = can(c);
					const fits = arr(c.sources).includes(it.source);
					const box = h('input', { type: 'checkbox', checked: ok && picked.has(c.id), disabled: !ok });
					box.addEventListener('change', () => {
						box.checked ? picked.add(c.id) : picked.delete(c.id);
						syncBtn();
					});
					return h(
						'label',
						{ class: 'op-check op-ch__opt' + (ok ? '' : ' is-off') },
						box,
						h('span', { class: 'op-ch__net is-' + c.network }, icon(netOf(c.network).icon, 12), netOf(c.network).label),
						h('span', { class: 'op-ch__opt-name' }, c.name || 'بدون نام'),
						h('small', { class: 'op-ch__opt-note' }, !c.active ? 'غیرفعال' : !d.ready[c.network] ? 'ربات وصل نیست' : fits ? '' : 'معمولاً این نوع را نمی‌گیرد'),
					);
				});
				const anyOk = d.channels.some(can);
				sendBtn.addEventListener('click', async () => {
					if (!picked.size) return;
					sendBtn.disabled = true;
					sendBtn.classList.add('is-busy');
					try {
						const r = await api('channels/send', { method: 'POST', body: { post_id: it.post_id, channels: [...picked] } });
						if (r && r.ok === false) throw new Error(r.message || 'ارسال انجام نشد.');
						toast(r?.message || 'در صف ارسال قرار گرفت');
						sendSheet?.close();
						if (!disposed) load({ quiet: true });
					} catch (e) {
						sendBtn.classList.remove('is-busy');
						syncBtn();
						toast(e.message, { tone: 'err' });
					}
				});
				syncBtn();
				fill(
					step2,
					h(
						'div',
						{ class: 'op-ch__picked' },
						h('span', { class: 'op-ch__row-main' }, h('strong', { class: 'op-ch__row-title' }, it.title || '—'), h('span', { class: 'op-ch__row-sub' }, [it.source_label, it.date_label ? fa(it.date_label) : ''].filter(Boolean).join(' · '))),
						h('button', {
							type: 'button',
							class: 'op-btn is-ghost is-sm',
							onClick: () => {
								step2.hidden = true;
								step1.hidden = false;
								input.focus({ preventScroll: true });
							},
						}, 'تغییر'),
					),
					h('p', { class: 'op-field__label' }, 'ارسال به کانال‌های'),
					anyOk
						? h('div', { class: 'op-ch__opts' }, opts)
						: h('div', { class: 'op-notice op-ch__notice' }, icon('alert', 18), h('span', { class: 'op-ch__notice-text' }, 'هیچ کانال فعالی با ربات آماده نیست.'), linkBtn(adminUrl(), 'تنظیمات در وردپرس', 'wp', 'op-btn is-ghost is-sm', false)),
					h('p', { class: 'op-field__hint' }, 'بدون رعایت فاصله زمانی، در اولین فرصت ارسال می‌شود.'),
					anyOk ? h('div', { class: 'op-actions' }, sendBtn) : null,
				);
				step1.hidden = true;
				step2.hidden = false;
				setTimeout(() => (anyOk ? sendBtn : step2.querySelector('button'))?.focus({ preventScroll: true }), 30);
			}
		}

		/* ---------------- boot + light auto-refresh (ETAs / results move) ---------------- */
		fill(el, root);
		await load();
		const timer = setInterval(() => {
			if (!document.hidden && !sendSheet && !disposed && st.data) load({ quiet: true, silent: true });
		}, 60000);
		return {
			params: () => {},
			dispose: () => {
				disposed = true;
				clearInterval(timer);
				sendSheet?.close();
			},
		};
	},
};
