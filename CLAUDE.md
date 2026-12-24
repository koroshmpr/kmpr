# KMPR — personal site + Game Center (WordPress, wp-content repo)

@AGENTS.md

## Fast orientation (read this instead of exploring)
- Repo root = `wp-content/`. Everything custom lives in the theme `themes/kmpr/` (Tailwind v4 + esbuild, no page builder). Plugins: ACF Pro, ACF Extended, Gravity Forms, Yoast, Perfmatters, Classic Editor. **WooCommerce is NOT installed** — don't add it.
- Language/UI: Persian, RTL. Talk to the owner in Persian; code comments in English.
- PHP entry: `themes/kmpr/functions.php` → `require_once KMPR_INC . '*.php'` (one file per feature in `inc/`).
- Settings are ACF options pages; helpers `kmpr_field()`, `kmpr_acf()`, `kmpr_acf_tab()`, `kmpr_lines()`, `kmpr_fa_num()`, `kmpr_latin_digits()`, `shamsi_date()`.
- Owner Telegram notifications: `kmpr_tg_send($html)` (guard with `function_exists('kmpr_tg_token') && kmpr_tg_token()`).
- Owner mobile panel: `inc/owner-panel*` + `javascript/owner-panel/`.
- Tool sections = post types with their own archive/single/category pages: `ui_component` (/tailwind-components/, code in ACF `uk_code`, previews use `public/css/ui-kit.css` built only from `ui-kit/*.html`) and `ai_prompt` (/ai-prompts/, text in `pr_text`). Shared code `inc/tool-pages.php`; starter content (`ui-kit/*.html`, `inc/data/prompts.json`) is imported once per `seed_ver`, missing slugs only — wp-admin edits are never overwritten. Components: `ui-kit/*.html` is GENERATED from `tools/ui-kit/src` (`node tools/ui-kit/build.js`; React version checked by `check-react.js`) — edit the source, then bump `KMPR_UIKIT_CODE_REV` in `inc/ui-kit.php` (pushes new code/title/desc into components never edited in wp-admin); file header `"frame":"center"` = small part centred on a canvas (meta `uk_frame`); bare preview `?uk-preview=1` (`=thumb` for gallery thumbnails). Page = sticky sidebar + sticky search/chips bar (`template-parts/ui-kit/{sidebar,toolbar,card,item}.php`, behaviour inline in `script.php`).

- Online tools hub `/tools/` (`inc/web-tools.php`, 3rd `kmpr_tool_register` section, CPT `web_tool`, switch `webtools_on`): one post per tool (guide `wt_body`, FAQ `wt_faq` → FAQPage, `wt_widget` picks the interactive part). Widget = `template-parts/webtools/widgets/{key}.php` + `javascript/webtools/{key}.js` → `public/js/webtools/` (own esbuild script `*:webtools`, loaded only on that page). The hub also links the components + prompts; their breadcrumbs gain «ابزارها». Tools: `date-converter`, `age-calculator`, `persian-text`, `number-words`, `loan-calculator`, `percent-calculator`, `id-check`, `invoice-maker`, `qr-maker`, `image-resizer`, `length-converter`, `size-guide` (tabs open by hash: `#shoe|women|men|kid|ring`; both share `lib-measure.js` + `template-parts/webtools/measure-figure.php`); own-service offer under each tool (`kmpr_webtools_cta()`, `wt_cta_on`), no third-party ads; cards use `kmpr_webtools_tile()` (amber icon tile) + `kmpr_webtools_sample()` (example line); coffee card `template-parts/webtools/support.php` (tool copy, Game Center's donation link/QR). Text changes to existing tools: edit the JSON and bump its `rev` (refresh skips fields edited in the dashboard, hash in `wt_seed_hash`). Calendar engine shared in `javascript/webtools/lib-calendar.js`. Audience = ordinary non-technical people: one input, one big answer + copy, extras in closed rows, plain words. Starter content `inc/data/web-tools.json`.
- Visual system (v2): page ink `slate-950` = `#0a1120`, `slate-900` = `#101a2c`, `slate-800` = `#1a2740` (overridden in `tailwind/tailwind-theme.css`, so every page shares them). Section rhythm on home via `tailwind/custom/sections.css`: `.band-sheet` (raised navy sheet: services, home tools) and `.band-light` (soft grey-blue, process) — inset rounded sheets that open as they scroll in; one accent (amber) only; no hairlines between sections; numbers only for real sequences. Shared-element page transitions: `kmpr_vt_shared_script()` in `inc/assets.php` + `[data-vt-card]` / `[data-vt-title]` / `[data-vt-media]` on cards (title grows into the next page H1).
- Shop (no WooCommerce, no gateway — buying = purchase request): CPT `shop_product` (/shop/, /shop/<slug>/), tax `shop_cat` (/shop-category/), fields `sp_*`, settings «تنظیمات سایت › فروشگاه» (`shop_on` switch). Code `inc/shop.php` (+`shop-admin.php`, `shop-schema.php`), templates `*-shop_product.php` + `template-parts/shop/`, JS `javascript/shop/`. Requests = `project_request` with `_kmpr_type=shop` (REST `kmpr/v1/shop-request`, Telegram, owner panel, account «درخواست‌های خرید من»). Starter products: `inc/data/shop-products.json` (missing slugs only), images in `public/images/shop/`.
- Product roadmap (`inc/shop-roadmap.php`): each product has `sp_rm_key`; product repos call the reusable `.github/workflows/product-roadmap.yml` (script `tools/product-roadmap/report.mjs`, HMAC secret `KMPR_ROADMAP_SECRET`, optional Claude summaries) → `kmpr/v1/roadmap/hook` → `shop_change` inbox → decided in owner panel «نقشه راه» (publish to `sp_changelog` + version bump, paid add-on in `sp_addons`, backlog). Weekly Telegram digest cron `kmpr_rm_digest`. Setup page: فروشگاه › نقشه راه و اتصال.
- Telegram settings/transport helpers (relay, delivery log, e-mail copy mode): `inc/requests-settings.php`; `kmpr_tg_send()` stays in `inc/project-requests.php`.

## Client services playbooks
- `docs/services/` = one playbook per service sold on kmpr.ir/services/ (intake, reusable code, steps, traps, acceptance tests). When the owner brings a client job, read `docs/services/README.md` + that service's file first; work happens in the client's own project, not here.
- This repo is PUBLIC: never write client names, filled briefs, tokens or agreed prices in it. Update the playbook when a job teaches something new or the service page changes.

## Build / deploy
- `cd themes/kmpr && npm run production` → `public/css/style.css`, `public/js/*` (games bundle: `public/js/games/`, hashed chunks are rebuilt — commit deletions too), `public/css/games.css` + `public/css/games/*.css` (Game Center CSS, `games-css.js`).
- Separate IIFE bundles: `arcade-monetize.js`, `arcade-sub.js`, `owner-panel.js` (scripts `*:monetize`, `*:panel` in package.json).
- Deploy = push to `main` → `.github/workflows/deploy.yml` (FTP). Commit only when asked; follow the QC gate in AGENTS.md.
- Local site: Local by Flywheel `kmpr.local` (often not running; then verify with `php -l` + build).

## Game Center
See `themes/kmpr/javascript/games/CLAUDE.md` (architecture, engine contract, subscription, status, backlog).

## Working preferences (owner)
- Token budget is tight: read targeted line ranges, don't re-explore; batch edits; verify with build + `php -l`.
- Everything new must be switchable from the dashboard and degrade gracefully.
