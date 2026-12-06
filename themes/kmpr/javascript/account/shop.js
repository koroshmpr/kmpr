/**
 * /account/ — «درخواست‌های خرید من»: the signed-in user's shop purchase requests
 * (GET kmpr/v1/shop/my-requests). The page shell only carries data-shop-requests when the shop is on
 * and the visitor is signed in (template-parts/account/page.php), so nothing renders otherwise.
 */
import { C, refreshNonce } from './sync.js';
import { esc } from './ui.js';

// Status → chip tint (labels come from the server).
const TONE = {
	new: 'background:rgb(245 158 11 / 0.12);color:#fcd34d',
	contacted: 'background:rgb(56 189 248 / 0.12);color:#7dd3fc',
	invoiced: 'background:rgb(167 139 250 / 0.14);color:#c4b5fd',
	won: 'background:rgb(16 185 129 / 0.14);color:#6ee7b7',
	lost: 'background:rgb(148 163 184 / 0.12);color:#cbd5e1',
};

async function fetchRequests(url, retry = true) {
	const res = await fetch(url, {
		headers: { Accept: 'application/json', 'X-WP-Nonce': C.nonce || '' },
		credentials: 'same-origin',
		cache: 'no-store',
	});
	if (res.status === 403 && retry && (await refreshNonce())) return fetchRequests(url, false);
	if (!res.ok) throw new Error(String(res.status));
	const data = await res.json();
	return Array.isArray(data) ? data : [];
}

function row(r) {
	const product = r.product_url ? `<a class="ka-link" href="${esc(r.product_url)}">${esc(r.product)}</a>` : esc(r.product);
	return `<li class="ka-fr">
		<span class="ka-av ka-av--s" aria-hidden="true">🛒</span>
		<div><p class="ka-fr__n">${product}${r.plan ? ` <small>· ${esc(r.plan)}</small>` : ''}</p>
			<p class="ka-fr__s">کد پیگیری <bdi dir="ltr">${esc(r.code)}</bdi> · ${esc(r.date)}</p></div>
		<div class="ka-fr__a"><span class="ka-chip" style="${TONE[r.status] || TONE.new}">${esc(r.status_label || r.status)}</span></div>
	</li>`;
}

export function initShopRequests(page) {
	const url = page?.dataset.shopRequests;
	const col = url && C.user ? page.querySelector('.ka-col') : null;
	if (!col) return;
	const shop = page.dataset.shopUrl || '/shop/';
	const sec = document.createElement('section');
	sec.className = 'ka-card';
	sec.id = 'shop-requests';
	sec.setAttribute('aria-labelledby', 'ka-shop-t');
	sec.innerHTML = '<h2 id="ka-shop-t" class="ka-h2">درخواست‌های خرید من</h2><p class="ka-fine" aria-live="polite">در حال بارگذاری…</p>';
	const me = col.querySelector('.ka-me');
	if (me) me.after(sec);
	else col.prepend(sec);

	fetchRequests(url)
		.then((list) => {
			sec.innerHTML = list.length
				? `<h2 id="ka-shop-t" class="ka-h2">درخواست‌های خرید من</h2>
					<ul class="ka-list">${list.map(row).join('')}</ul>
					<p class="ka-fine">بعد از ثبت درخواست برای مشاوره و پیش‌فاکتور تماس می‌گیرم؛ وضعیت هر درخواست همین‌جا به‌روز می‌شود.</p>`
				: `<h2 id="ka-shop-t" class="ka-h2">درخواست‌های خرید من</h2>
					<p class="ka-fine">هنوز درخواست خریدی ثبت نکرده‌ای. محصولات آماده (سایت و پلاگین) را با دمو ببین و با یک کلیک درخواست بده.</p>
					<a class="ka-btn" href="${esc(shop)}">رفتن به فروشگاه</a>`;
		})
		.catch(() => {
			sec.innerHTML = `<h2 id="ka-shop-t" class="ka-h2">درخواست‌های خرید من</h2>
				<p class="ka-fine">فهرست درخواست‌ها بارگذاری نشد؛ صفحه را تازه کن.</p>
				<a class="ka-btn ka-btn--ghost" href="${esc(shop)}">رفتن به فروشگاه</a>`;
		});
}
