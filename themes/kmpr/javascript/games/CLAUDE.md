# Game Center (گیم‌سنتر) — context for agents

**Before creating or changing any game, read and follow [GAME-RULES.md](GAME-RULES.md) (theme/identity, categories, characters, controls, sound, stability, performance, 6-place registration, mandatory browser test). For «کوروش دیباگر» also read [KOROSH-DEBUGGER.md](KOROSH-DEBUGGER.md).**

## Map
- PHP: `inc/games.php` (CPT `game`, engine registry `kmpr_game_engines()`, scores REST `kmpr/v1`, anti-cheat caps, one-time post seeder `kmpr_games_seed`), `games-online.php`/`games-rooms-extra.php` (online rooms), `games-pwa.php`, `games-admin-players.php`, `play-nudge.php`.
- Monetisation: `inc/arcade-monetize.php` (pass card, support, sponsor, advergame CTA, A/B demand-test stats page) + `inc/arcade-subscription.php` (real subscription). JS: `javascript/arcade-monetize.js`, `javascript/arcade-sub.js`. CSS: `tailwind/custom/arcade-monetize.css`.
- Templates: `template-parts/games/*` (`player.php` = shell markup with `data-game-shell data-engine data-url data-hub`).
- JS: `index.js` (boot) → `shell.js` (lifecycle, focus/fullscreen, pause, snapshots, game-over screen, leaderboard) + `catalog.js` (CATALOG metadata, achievements, ENGINE_LOADERS) + `engines/*.js` + `lib/` (`canvas.js`, `match.js` = AI/local/online chooser for duel games, `store.js` = localStorage profile `kmpr_arcade_v1` {id uuid, nickname,…}).
- CSS: `tailwind/custom/games/*.css`, built by `games-css.js` **apart from style.css**: shared files → `public/css/games.css` (all games pages), one file per engine → `public/css/games/<engine>.css` (only on that game's page; `kmpr_games_css_file()`), and the generated `tailwind/custom/games-teaser.css` (card styles for home / posts / 404, part of style.css — never edit it). Load order: games.css → engine → style.css. A games class used on a non-games page must match `TEASER` in `games-css.js`, otherwise it is unstyled there.

## Engine contract
`export function mount(stage, api)` → returns `{ start(opts), pause(), resume(), destroy(), serialize?, restore?, noAutoPause?, orientation? }`.
api: `setRatio(desk, mobile)`, `setScore`, `hud({level,lives,extra})`, `sfx(name)` (click shoot hit boom coin jump hurt level over type wrong flip ach), `toast(html)`, `unlock(achId)`, `over({score, meta:{summary, result}})`, `running`, `touch`, `reducedMotion`, `begin()` (match engines).

## Add a new game (4 places + seed)
1. `engines/<slug>.js` 2. `catalog.js` CATALOG entry (+ `landscape: true` if wide) and ENGINE_LOADERS 3. `inc/games.php` `kmpr_game_engines()` caps (max, pps, min_ms) 4. CSS file `tailwind/custom/games/<slug>.css` (picked up automatically, no import) 5. add to the seeder array in `inc/games.php` and bump `$ver` (creates the post on prod at next admin visit).

## Shell features (current)
- Game-over: «دوباره با همین حالت/سختی» (act `again`), «سخت‌تر» (next AI level from `api._matchUI.levels`), «تغییر حالت» (M key), «اشتراک امتیاز» (Web Share / clipboard), «بازی‌های دیگر», gap-to-record line.
- Forced landscape: `CATALOG[x].landscape` → orientation lock on fullscreen; fallback CSS rotation `html.game-rotate` (portrait phone in focus mode); `canvas.toWorld()` maps pointer for the rotation and `fit()` uses clientWidth/Height. Only canvas engines are safe for this (jota, pixel-runner).

## Subscription («پاس آرکید») — inc/arcade-subscription.php
- Master switch ACF `sub_on` (بازی‌ها › تنظیمات آرشیو › تب اشتراک). Off → `kmpr_am_pass_on()` false, no modal/REST/JS.
- Plans textarea `months|price_toman|label|bonus_days`. Identity = arcade player uuid (no login). Members in option `kmpr_sub_members` {pid: until, since, nick}. Requests = private CPT `arcade_sub_req` (meta `_s_*`, code `KM-####`).
- Pay: manual (Telegram/WhatsApp deep link + card; owner approves in بازی‌ها › اشتراک‌ها, extends months*30+bonus days) and Zarinpal v4 (`sub_zp_merchant`, sandbox flag; callback `kmpr/v1/arcade/sub/back` → `/games/?sub=ok|fail`).
- Perks implemented: «مشترک ویژه» leaderboard badge, no game-over upsells (`html.is-sub`), gift days, renew dialog. Games stay free for everyone.

## Hub v2 / lobby (2026-11-09)
- Hub (`template-parts/games/hub.php`) = tabs `#games` / `#lobby` / `#ranks` (`data-pane`), pixel-wipe switch in `hub.js tabs()`; header (`header-bar.php` `data-gh-tab`) + dock switch tabs in place. Rails = one per `game_category` term + «آنلاین با دوستان».
- Device nickname: `pwa.js devicePlayer()` asks once (dialog `.gc-hello`), stores in `kmpr_arcade_v1`, then presence heartbeat every 25s → `POST kmpr/v1/games/presence` (`inc/games-lobby.php`, transient, 70s TTL) → event `kmpr:presence`.
- Lobby «ساخت اتاق» → `game-url?create=1` → shell calls `api._matchUI.create()`.
- No cover image → `kmpr_game_art_html()` generated 2D art (glyph per engine in `kmpr_game_glyph()`).
- Single game header = one text line `.gs-top` (title, genre, «الان اینجا»); how-to popover `#gs-how`. See «2026-12-23 — chrome».
- Speed: `games-pwa.php` speculation rules (prerender moderate) + view transitions + modulepreload; `index.js` loads engine chunk in parallel; 2D loaders `lib/loader.js` (only after 150ms).
- New games: sport `air-hockey` `penalty` (match.js, AI/local) `basket` (1–4 players); puzzle `slide-puzzle` `sudoku` `hanoi`. Seeder `$ver = 2`.

## 2026-11-10 (later)
- 30 games. New topics/categories: music (`rhythm-code`), education (`math-sprint`), racing (`tehran-taxi`), casual (`caspian-fishing`). Seeder `$ver = 6`.
- Hero (lib/hero.js) final look: long black curly hair with a faint grey streak, rectangular black sunglasses, light stubble with a faint chin streak, open BLUE overshirt (flaps sway: frames stand/stand2/run*) over a dark-blue tee with yellow «{}», navy trousers. Forms: blue / dev cyan / jet indigo. drawHero(..., sx, sy) supports squash & stretch.
- korosh-run: safe respawn (2 s invincible, no enemy within 6 tiles of the checkpoint); styled canvas HUD (pixel heart, coin, world badge, clock).
- Hub order: (SEO-only h1) → spotlight (animated pixel Korosh when no cover) → category chips → continue → 🆕 new → 🔥 popular → online → pass card → one horizontal snap-scroll row per category (online-only category row skipped as duplicate).

## 2026-11-10
- 26 games. New: `tehran-metro` (runner), `qahvechi` (coffee bar), `debugger` (rotate code-flow), `foosball` (match AI/local), `esm-famil` (Iranian word game). `korosh-run` renamed «کوروش و ارتش باگ‌ها» (slug kept).
- Hero = hand-made pixel art in `lib/hero.js` (`drawHero(ctx, cx, top, size, form, frame, face)`): aviators, beard, open overshirt (colour = form) over black tee with yellow «{}». Used by korosh-run + tehran-metro.
- korosh-run: 6 enemy types (bug, clock, hopper, spam, virus=don't stomp, turret), moving + crumbling platforms, 1 hidden 1UP per stage (block over a pit or cracked-wall alcove `F`), ▼ server → bonus room with ▼ exit server → you pop out of an exit tower; DEPLOY button goal; jetpack = 1 extra jump + 0.7 s glide; shots at knee height. Walls ≤ 3 tiles (jump apex ≈ 3.9).
- Cards: vertical `.gc-card` with cartoon SVG icons `kmpr_game_icon_svg()` (inc/games-lobby.php); badges = SVG medals grouped per game (hub.js `badges()`).
- Archive query shows up to 100 games (no pagination).

## Later the same day
- `korosh-run` «کوروش ران»: featured first game, original platformer (owner as pixel hero, coffee power-up, 3 worlds × 2 stages, seeded levels, WebAudio chiptune in a Hijaz-like scale; only plays when the arcade sound is on). Camera crops the top 3 rows (`CAM_TOP`).
- Hub cards = compact `.gc-card` (icon glyph from `kmpr_game_glyph()`); single page shows the cover/art as `.gs-banner` backdrop.
- Navigation (dock rule replaced by «Bottom dock» at the end of this file): on the hub, header menu (≥1024px) or bottom dock (<1024px) switch tabs; the in-page `.gc-tabs` bar is hidden (kept for a11y). Tab switch = View Transitions (`::view-transition-*(gc-pane)`).
- Subscription automation: provider `zarinpal` (built-in) or `woocommerce` (bridge: hidden virtual product per plan, order-pay link, auto-activate on payment_complete/processing/completed, auto-revoke on refund/cancel, guest e-mail verification skipped). Hourly cron `kmpr_sub_reconcile` re-verifies Zarinpal payments whose buyer closed the tab. Admin page shows revenue. Recovery code (= player uuid) in the subscription dialog; renewal nudge ≤3 days / after expiry.
- Tested: Zarinpal sandbox end-to-end (real redirect + verify + activation), WooCommerce bridge with WC temporarily installed locally (order, payment_complete, duplicate trigger, refund).

## Status (2026-11-09)
Done, tested on local (`http://localhost:10039`, headless Chrome via puppeteer-core in scratchpad), NOT committed yet:
subscription (order → approve → 97 days for 3m+7d, badge, double-approve guard, master switch off → no UI + REST 404),
game-over quick actions (arcade shell + match result screen «بازی دوباره (سطح)» / «سخت‌تر»), jota/pixel-runner landscape
(lock refused → exits fullscreen → CSS rotation; fullscreen elements ignore transforms), iran-quiz + haft-sin (posts seeded: /games/iran-gard/, /games/haft-sin/).
Match engines (xo, chess, rps15, color-race) end via `ui.result()` in lib/match.js, not shell.finish().
Local testing: WP CLI-less — run PHP with Local's binary `~/Library/Application Support/Local/lightning-services/php-8.2.30+1/bin/darwin-arm64/bin/php -d mysqli.default_socket=~/Library/Application Support/Local/run/sooecj4yr/mysql/mysqld.sock script.php` (script requires wp-load.php).

## Backlog ideas
- Subscriber-only cosmetic: gold nickname/avatar frame in leaderboard & arcade bar chip; monthly tournament page.
- Restore subscription on another device (show player id/«کد بازیابی» in profile + import).
- More Iranian games: «اسم‌فامیل» (needs word lists), «منچ» (match engine), «حافظ‌خوان» daily, «پرسپولیس/استقلال پنالتی».
- Optional WooCommerce bridge only if WooCommerce ever gets installed.

## «کوروش دیباگر» (korosh-run)
**Single source of truth: [KOROSH-DEBUGGER.md](KOROSH-DEBUGGER.md)** — real-life chronology of chapters/stages, cast (from the owner's photos), systems & code map, the «add a chapter» checklist and the QC bots in `tools/korosh-qc/`. Read it before touching the game; update it with every new chapter.

## 2026-11-24 — hub «الان چی بازی کنم؟», support card v2, games across the site
- Hub games tab: `.gc-now` strip under the spotlight (daily challenge card · «یک بازی شانسی» prefers unplayed games · «پیشرفت من» play-streak from localStorage `kmpr_gc_days` + tried/records meter). JS: `hub.js daily()/quickPlay()/streak()`; CSS `tailwind/custom/games/page.css`.
- Hash tabs (#lobby/#ranks) are chosen pre-paint by an inline script in hub.php; online list + top players are fixed-height scroll boxes (no CLS).
- Support card (`kmpr_am_render_support_card`): kicker, «حمایت صرف این‌ها می‌شود» (`am_support_uses`), optional suggested amounts (`am_support_tiers` amount|label, `{amount}` in the URL), pass link (sub on), thank-you state 30 days after a click (`kmpr_am_thx`), subscribers (`html.is-sub`) see a member thank-you instead of asks. Hub: wide card at the end of the games tab (`after_rails`); single game: after the scores in the sidebar.
- `inc/games-promo.php` + `template-parts/games/promo.php`: «یک دست بازی» strip on 404 + end of articles + `[kmpr_games count title games]`; settings «بازی‌ها › تنظیمات آرشیو › گیم‌سنتر در سایت» (master + per-place switches, games, categories). The 404 nudge popup is skipped when the strip is shown.

## 2026-11-24 — 3 new games (seeder `$ver = 8`)
- `mench` «منچ» (iranian, `kind: 'match'`, AI easy/medium/«زرنگ» + local, option 2/4 players; no online — the server has no move validator for it). DOM board: SVG background (`boardSvg()`), pieces = absolutely positioned `.mn-tok`, dice in the centre (≥44px). Tap anywhere near a piece = nearest movable one; keys Space/Enter + 1–4. Rules: 6 = exit + extra roll, nothing on the track yet = three tries per turn, capture (not on ★/start squares) = extra roll, finishing = extra roll, three 6s burn the turn. AI timers hold while paused. Score only vs AI (400/900/1600 × 1.5 for 4P + captures).
- `server-ping` «پینگ سرور» (arcade, canvas): one-thumb timing ring — tap while the packet is in the port; perfect = centre third; ports shrink, golden ports, drift from level 4.
- `bits` «صفر و یک» (puzzle): binary logic grid (Takuzu-style), generator + unique-solution solver in the engine, 8 boards 6×6 → 8×8, per-board clock, hint (−20 s).
- Each engine sets `stage.kmprDebug = inst` (read-only QC hook). Tests: `tools/game-qc/new-games/<slug>.test.js` (`NODE_PATH=../../korosh-qc/node_modules node mench.test.js`), screenshots in `new-games/out/`.

## 2026-11-24 — «نقاش‌باشی» `naqqash` (online draw & guess, 2–8 players, seeder `$ver = 9`)
- Files: `engines/naqqash.js` (DOM + one canvas, own lobby/podium; `kind: 'match'`, `online: true`, `noAutoPause`, `api._matchUI.create/open` for `?create=1` + mode button, `?room=CODE` joins), `tailwind/custom/games/naqqash.css` (container queries: portrait stack vs wide board|tools|side), `inc/games-draw.php` (REST + rules), `inc/data/naqqash-words.json` (280 words, 4 categories × easy/medium/hard, `a|b` = accepted variants). Category `casual`.
- Storage: room meta/state in the shared `kmpr_game_rooms` table (engine `naqqash`, so the hub lobby lists public rooms and the hourly cleanup deletes them) but NOT in `kmpr_game_room_handlers` (generic join/move refuse it). Own tables `kmpr_draw_ev` (strokes/chat/system events, since-id cursor) + `kmpr_draw_seen` (per-seat heartbeat); old rows removed on the `kmpr_games_cleanup` cron, strokes deleted at game end.
- REST `kmpr/v1/games/draw/{create|quick}`, `/{CODE}/join`, `GET|POST /{CODE}` (poll + every action `a=draw|guess|pick|start|opts|again|leave`; header `X-Room-Token`; params `since`, `v`). Reply `{v, now, cur, ev:[[id,k,seat,d,vis?]], on, st?}` — `st` only when the version changed. Timers, hints (45/65/82 %), drawer-left skip, host hand-over are lazy "ticks" on any request.
- Anti-cheat: words chosen + checked server-side; view has `word` only for the drawer / players who guessed / after the turn, `mask` (`_` hidden, `|` half-space) otherwise; near misses answered privately (`hit:'near'`), never broadcast; guessed players' chat is private (vis=1) and can't contain the word; drawer can't chat while drawing. Normalisation: ي/ك/ة/آ, diacritics, half-space, spaces, punctuation, Persian digits.
- Settings: «بازی‌ها › تنظیمات آرشیو» group «نقاش‌باشی»: `nq_on` (DEFAULT OFF until the full 3-browser test passes; off → REST 503 + in-game message), `nq_public` (quick match), `nq_time`, `nq_rounds`, `nq_max`. Friends picker: filter `kmpr_friends_invite_engines`; in-game «دعوت دوستان» when `window.kmprFriends.available`.
- Test: `tools/game-qc/new-games/naqqash.test.js` (3 browser contexts, full 2-round game, leak check, req/bytes per minute).

## 2026-11-25 — hub on phones = game app (< 1024px; desktop unchanged)
- `tailwind/custom/games/hub-mobile.css`: short spotlight, «الان چی بازی کنم؟» as one swipe row, sticky glass genre chips (`.gc-chipbar[data-gc-chips]`), only «ادامه بازی» + «تازه‌ها» rails (app-icon size; rails get `.gc-rail--{new|hot|online|genre|term}`), then ONE app-icon grid `.gc-all` (all game links in HTML; `li[data-cats="slugs [online]"]`). HUD shows only in «رتبه‌ها»; one money block (`after_hero` pass hidden when `after_rails` exists); B2B CTA = one line `.gc-cta__line`.
- `hub.js gridFilter()`: chips filter the grid on phones only (desktop chips stay genre-page links), hash `#cat-<slug>`; dock/header «پروفایل» on phones opens the profile editor.
- Dock (`template-parts/games/dock.php`): glass pill بازی‌ها/لابی/رتبه‌ها/پروفایل, auto-hide on scroll down (inline script, `.is-away` = transform only). `.gc-pane` gets its view-transition-name only during a tab switch (`html.gc-vt`) — a permanent name kills the chips' backdrop blur.

## 2026-12-02 — «باگ‌شکن» + «پوکر تاس» (seeder `$ver = 10`)
- `bug-breaker` (arcade, canvas): dev-themed brick breaker. Fixed 1/120 s physics step + ball sub-steps ≤ 0.7×radius (no tunnelling — described in the «بازی‌سازی وب» course, lesson 5; keep the engine and the lesson in sync). World units: the field is always `W` wide; layout() only changes the scale and the free height, so a rotation never moves a brick.
- `dice-poker` (casual, `kind: 'match'`, online): 5 dice, 3 rolls, hold between rolls, best of 3/5/7 hands. Server handler `inc/games-dice.php` (rolls with `random_int`, client only sends holds) — rules mirrored in the engine for AI/local; keep RANKS/order identical.
- Header switcher (`header-bar.php`) falls back to the generated art when a game has no featured image; covers are no longer zoomed into their left half (hub.css).
- Headless engine harness used for the test: mount the engine with a stub `api` (incl. `begin()`) served next to the theme root.

## 2026-12-02 — «فیلم‌باز» `cinema-quiz` (puzzle, seeder `$ver = 11`)
- 71 films. DOM quiz: guess the film from emoji; «سرنخ» reveals a one-line plot, then the director (100/60/30 + time bonus, streak ×). 12 questions easy→hard, 3 lives, 20 s, groups ir/w/a. Facts limited to title + director (no years) — add films only when both are certain.

## 2026-12-03 — player city + device (`inc/games-player-env.php`)
- Recorded on the presence heartbeat (`kmpr_env_touch`), table `kmpr_player_env` (one row per player; written on change or hourly). Location = local IP lookup in `inc/data/geo/{ip4.bin,ip6.bin,labels.json}` (+ `cities-fa.json`), built from DB-IP Lite (CC BY, attribution under the players table) by `tools/geo/build.py` — refresh every few months. IP is never stored. Iran → province (fa) + city; elsewhere country only.
- Device from the UA (+ `env:{tz, app, touch}` sent by `pwa.js envInfo()`); VPN hint = Asia/Tehran time zone + foreign IP → last real place kept. Merges/deletes follow via actions `kmpr_player_moved` / `kmpr_players_deleted`.
- Switch `geo_on` (حساب کاربران, default on). Shown in بازی‌ها › بازیکنان (columns + detail) and the dashboard widget (30-day split).

## 2026-12-21 — player QC fixes (no engine changes)
- Nickname: `pwa.js devicePlayer()` dialog is one row (input + «بزن بریم») + 3 tap-to-go suggestions from `lib/nicknames.js` (~7.5k combinations) + optional avatar; still required once. Logged-in players never see it (account.js sets the account name first). Hidden extras in landscape (max-height 500px).
- After a finished game: `shell.js acctNudge()` — guests get «ساخت حساب» (data-acct-open="register"), old accounts without e-mail get «تکمیل حساب»; at most once a day, «بعداً» = 7 days (localStorage `kmpr_acct_nudge`). While it shows, the game-over money slot is hidden (one ask per screen).
- «بازی بعدی»: single-game.php builds same-genre list → `data-next` on the shell → first unplayed game replaces «بازی‌های دیگر». Related games = same genre, shown under the stage on phones (`order-*`).
- Start screen slot (`game-intro`) only shows a REAL sponsor (`template[data-am-tpl="sponsor"]`), never the «sponsor this game» ask.
- Social proof (plays/players) hidden below 50 plays (marquee + start screen). Pause button hidden until a game runs.
- Hub tabs: lobby/ranks use pushState (back returns to the previous tab), «بازی‌ها» goes back; chip filter keeps replaceState.
- Mobile header (<1024): hub shows a compact «سایت» button, single games hide the app back (marquee has one), install + account entry moved into ⋮, 44px icons. Genre pages: dock «بازی‌ها» active, one money card only.
- Landscape phones: single-game hides the app bar, top padding, marquee art/stats, start-screen cover/text → start button on screen.
- Genres v2 (option `kmpr_games_genres_v` = 2): music→skill, education→puzzle, racing→adventure («ماجراجویی و سرعت»), board renamed «دونفره / رومیزی»; old genre URLs 301. No genre has fewer than 3 games.

## 2026-12-21 — «پیانو» `piano` (skill, seeder `$ver = 12`)
- DOM engine `engines/piano.js` + `tailwind/custom/games/piano.css`. Tabs «نواختن آزاد» / «یادگیری». Keyboard = flex white keys + absolutely placed black keys; portrait phones (<560px wide) get two stacked one-octave rows (keys ≥ 52px), wider screens one row (`floor(w/50..54)` white keys). `inst.orientation = 'landscape'` (lock only when fullscreen allows; no CSS rotation — CATALOG has no `landscape`).
- Sound: own WebAudio synth (PeriodicWave × 2 detuned oscs, decaying low-pass, hammer noise, two-stage decay, damper release, generated IR reverb, compressor, 30-voice cap). Plays only while the arcade sound is on; otherwise a «روشن کردن صدا» card (sets `store.sound`, fires `kmpr:sound` + `kmpr:sound-changed`). AudioContext is created in `start()` (inside the «شروع» click).
- Computer keyboard: `KeyboardEvent.code` → semitone offset from the lowest C on screen; user mapping in «⌨️ کلیدها» (fine pointers only), saved with other prefs/progress in localStorage `kmpr_piano_v1`. Keydown listener is capture-phase on window and stops propagation for mapped keys (so `P` doesn't pause the shell). Space = sustain (hold), ← → = octave.
- Learn: 8 songs (PD/traditional + 2 originals «بهار آمد», «لالایی ماه»), modes wait / rhythm (±70 ms perfect, ±160 ms good) / demo, tempo 60/80/100 %. Score only from learn runs via `api.over()`; caps `max 30000, pps 1500`.
- QC: scratch `qc.cjs` (portrait/landscape/desktop + binding persistence); hook `stage.kmprDebug._dbg`.

## 2026-12-21 — Karcade redesign (hub chrome)
- Brand: **Karcade** (Persian «کارکید»), amber tile with a bold «K» (header, footer, PWA icons in `public/images/arcade/*.png`, manifest name/short_name in `inc/games-pwa.php`). "گیم‌سنتر" stays as the descriptive word.
- Hub = `template-parts/games/hub.php` (root `.kc`, styles `tailwind/custom/games/karcade.css`, imported last). Order: hero (featured + «انتخاب‌های این هفته», hover previews, 7 s rotation via `spotlight()`), sticky genre chips (phones / genre pages), «امروز» (daily · continue (`streak()` fills the last game) · random), rails «تازه‌ها» / «محبوب‌ترین‌ها» (only with ≥5 played games) / online, genre tiles, all games grid (phone filter `gridFilter()`), one support row (`kmpr_am_render_support_line()` in the after_rails slot). Lobby/ranks panes unchanged in behaviour; the player HUD moved into «رتبه‌ها». `[data-gc-tabs]` is hidden — the header nav and the dock are the visible tabs.
- Cards: `template-parts/games/kcard.php`. Pictures = real gameplay screenshots `public/images/arcade/shots/{post-slug}.webp` (800×500, `-wide` 1600×1000 for the hero) via `kmpr_game_shot_url()` / `kmpr_game_data()['shot']`, falling back to the featured image, then the engine icon. Also used by `card.php` (related games) and the header switcher. A new game needs a screenshot file (capture the game viewport mid-play, crop 16:10).
- SVG only on the hub: sprite symbols `#kc-i-*` in hub.php; no emoji anywhere in hub markup/JS (rank medals are numbered `.kc-rank`).

- Achievement icons: the catalog keeps a short emoji as the *key* only; `lib/ach-icons.js` (`achIcon(key)`, `ACH_LOCK`) maps it to an inline SVG stroke glyph (star fallback). A new achievement emoji needs an entry in its `MAP`, otherwise it shows the star.
- Piano on phones: `landscape: true` (shell rotates with CSS where the orientation lock is refused — key geometry/velocity in piano.js are rotation-aware). «تمام‌صفحه» (`.pn.is-full` + frame `.pn-full`) hides the toolbar and the focused shell bar; on by default for touch (pref `full`). Keyboard cancels touchstart/move/end so a long press never zooms or selects.
- Piano sound = Salamander Grand Piano samples (CC-BY 3.0, credit line in the learn menu) in `public/audio/piano/` (30 mp3, every 3 semitones, trimmed 3.5–9 s, 64 kbps); `syn.prefetch()` loads only the anchors for the keys on screen, the oscillator synth covers notes whose file is not decoded yet. Key width pref `ksize` (s/m/l/xl) scales the number of keys per row.

## 2026-12-22 — QC of every game, 8 new games, page + files (seeder `$ver = 14`)
- New: `hokm` (4-hand, AI partner + two AI rivals), `takhte` (backgammon; the AI is a small self-trained network inside the engine), `vazhe` (one word a day, Tehran date; day 1 = `FIRST_DAY` in the engine), `merge`, `haft-sang`, `kashi`, `dor` (one phone, 4/6/8 people, opposite seats = a team, least time wins; never calls `api.over`), `film-duel` (online / bot / pass the phone; server `inc/games-film-duel.php`). Rules are in each engine's file header.
- Film-duel bank = `inc/data/film-duel.json.php`: JSON behind a `<?php exit; … ?>` guard line, so the answers are not served over HTTP. Keep that line. Check edits with `tools/game-qc/new-games/film-duel*.test.js --bank`.
- `rps15`: real hand signs, drawn at run time from parts in `engines/rps15-hands.js` (15 poses, skin tones, learn sheet).
- `naqqash` has a solo mode (robot draws from `DOODLES`), so the game works with `nq_on` off.
- Guide / controls / tagline of existing posts follow the code through `inc/games-texts.php`: change the entry, raise `KMPR_GAMES_TEXTS_VERSION`; it OVERWRITES the listed fields once, on the next admin visit.
- Player ↔ maker: `inc/games-feedback.php` + `lib/feedback.js` (see 2026-12-24). Shareable score picture: `lib/score-card.js`.
- `shell.js` shows one toast at a time (queue, cleared at the end screen); `backToMenu()` serves «تغییر حالت» / M. `lib/match.js` accepts `cfg.localTitle/localDesc/localGo`.
- Online rooms: a view without a seat token hides hidden state; per-engine `away` time (default 45 s, chess 180 s).
- QC: `node tools/game-qc/run-all.js [--jobs=3]` (every game × 5 sizes; per-game steps in `adapters.js`; result `tools/game-qc/out/results.json`), plus `tools/game-qc/new-games/*.test.js`. Browsers share the slots of `slots.js`; keep to 3 on an 8 GB machine.

## 2026-12-23 — chrome (header, dock, bottom bar, picker): minimal, one place per job
- All of it lives in `tailwind/custom/games/chrome.css`, last in the SHARED list of `games-css.js`. Engine CSS still loads after it: overrides of in-game controls need `.game-shell` in front.
- Rule: a border or box never decorates; surfaces only group things, colour marks the one thing to press now. Hub overrides are at the end of chrome.css.
- Phones: header = back · logo (centre, goes to the hub) · ⋮. The round avatar is in the dock only. While playing, the dock is replaced by `.game-shell__bar` (`.gnav`: exit, pause, mode, restart, games, guide, sound, fullscreen on desktop); landscape phones and `html.game-rotate` get it as a side rail.
- Game picker (`#gh-switcher`, every `[data-gh-switch]`): 3 posters a row (right square of `images/arcade/posters/*.webp`, name included), stands on the bottom navigation (`--nav` set by the script in header-bar.php); a tap on another tab closes it and does that tab's job. Not in ⋮ and not linked twice.
- Safe areas: header `env(safe-area-inset-top)`; focus mode pads the frame; in `game-rotate` the frame's left edge is the physical top, so left = inset-top.
- Logo: `kmpr_karcade_mark()` (joystick K); the PWA icons are the same mark on navy.
- Face to face (`lib/match.js`, local 2-player on touch): `cfg.face` true | 'sides' (portrait backgammon) | 'plain', `cfg.faceActs` = engine buttons cloned into each player's strip, `cfg.onFace`. Players choose «روبه‌روی هم / کنار هم». New two-player engines should set it.
- Piano: all 88 keys on one track, `P.pos` = first visible white key (12..63, any key), mini keyboard `[data-map]` is the slider.

## 2026-12-23 — «دور»: speed mode + word bank
- `cfg.mode` calm | speed. Speed = rounds (`sr`, default 3) of `sm` minutes (default 3; 4 with 8 players); bank per team = playing time / teams × `sf`. A right answer stops nothing: hand-over screen `spass`, 3 s grace, then the receiver's bank runs. Foul −10 s, skip −5 s (3 per round). Round clock 0 = `bell` (−10 s for the team in turn). Bank 0 = `burn`: round pauses, names the next living neighbour, their tap resumes it. Ranking: alive by time left, then last burned first.
- Words: `dor-words.js`, 22 topics × easy / medium / hard, about 6000. `st.drawn` = no word twice in a game; `cfg.seen` (6000, localStorage) = unseen words first across games.
- Tests: `tools/game-qc/new-games/dor.test.js` (`--words` for the bank), `dor-speed.test.js`.

## 2026-12-24 — stars, criticism / suggestions, «بازی بعدی را تو بگو»
- `inc/games-feedback.php` (header = full map): stars 1–5, one changeable vote per player (`kmpr_game_ratings`, voter = hashed player id, 6 new votes / game / address / day; public average + `aggregateRating` from 3 votes on), messages (`game_feedback`, kinds idea · crit · bug · love · game, statuses new → seen → plan / done / no).
- UI: `template-parts/games/maker.php` (`#feedback`, first card under the game on phones), pause screen + end screen (stars from the 2nd finished round, `api.endExtras`), hub form `suggest.php` (`#suggest`; links in ⋮, footer, under the grid). JS `lib/feedback.js`; it stops its own key events at window capture, so typing never plays a game.
- Owner: `/panel/feedback/`, wp-admin «بازی‌ها › بازخوردها» (messages, ratings, bots), dashboard widget. `-notify.php` sends after the response to the owner's private chat on Telegram + Bale (site bots by default, own bot / chat optional), retries 5 min / 30 min / 3 h.
- Switches: `gs_rating_on`, `gs_feedback_on`, `gs_suggest_on`. Test: `tools/game-qc/new-games/feedback.test.js [--sizes=390]` (local only, writes rows).

## 2026-12-24 — install offer for visitors from Instagram
- `pwa.js firstSheet()` runs before the nickname dialog. In-app browser (`isInApp()`) → sheet `inapp`: Android `intent://`, iPhone `x-safari-https://` (Instagram sometimes blocks it, so its own menu steps are shown from the start), copy address. The address gets `?install=1`, so «Open in external browser» carries it.
- In the real browser `?install=1` opens the install guide (`ios` / `prompt` / `manual`; `manual` turns into the one-tap button when `beforeinstallprompt` arrives). Skipped for `?room=` / `?create=`, installed apps, 1 day after «همین‌جا بازی می‌کنم».
- Switch `gs_install_offer_on`; counters in the storage box line. Test: `tools/game-qc/new-games/install-offer.test.js [screenshotDir]`.

## 2026-12-24 — switching a game off, and where visitors come from
- Off (`inc/games-off.php`, meta `game_off`, panel switch «روشن»): the post stays published; its page shows `template-parts/games/off.php`, it leaves public lists (`pre_get_posts`), `games/start` and new rooms answer 423. Owner queries that need every game pass `'kmpr_all_games' => true`. Count for visitors: `kmpr_games_live_count()`.
- Source (`inc/games-source.php`): `pwa.js noteSource()` reads utm_* (or Instagram itself), one visit per phone, link and day; first link per player in `kmpr_player_env.src`. Shown in `/panel/players/`. The site has no other analytics.
- Panel filters: `inc/owner-panel/players-tools.php` (kind, period, os, region, game, src; test-player clean-up `players/tests` + `players/delete`), home `dashboard?days=1|7|30`, games search / show / sort in the browser. Give QC scripts a nickname starting with «QC» or «تست», so the clean-up finds them.

## 2026-12-24 — another order on every visit
- Hub hero = `kmpr_games_hero_picks()` (five games the browser has not had lately: cookie `kc_seen`, written by `hub.js noteSeen()`; one «ویژه» game always has a place, never the first). Grid, genre pages and the online rail = `kmpr_games_mixed()`; the hero's games come after the first ten. JSON-LD, «تازه‌ها», «محبوب‌ترین‌ها» keep their real order. `menu_order` now only matters for the home page and the app shortcuts. A full-page cache on `/games/` would freeze the order.

## 2026-12-24 — poster wall, «کاروان یخ», genre «فیلم», support page
- Hub order now: hero → «امروز» → sticky chips (همه، تازه‌ها، محبوب‌ترین‌ها، آنلاین، genres; filter on every size, modifier-click opens the genre page) → `.kc-wall`, every game as its poster. No rails and no genre tiles any more (this replaces the 2026-12-21 order). `kcard.php` arg `wall` = poster only, title for screen readers.
- Single game: the support row is `.gs-support`, full width between the details and «بازی‌های دیگر» (not in the sidebar).
- `ice-caravan` (`engines/ice-caravan.js`, `ice-art.js`, `ice-music.js`): our own story, characters, art and music. Tara's truck = easier, Yunus's three-wheeler = harder. QC: `tools/game-qc/new-games/ice-caravan.test.js [--sizes=] [--balance]`.
- Genre «فیلم» (slug `film`, one-time option `kmpr_games_film_genre`): cinema-quiz, film-duel, ice-caravan. Cinematic games are always original stories, never a film's name, characters or scenes. A seed may have `also` = second genre.
- Support (`inc/arcade-support.php`, option `kmpr_support_page`, panel › درآمد): `/games/support/` (goal, supporters, noindex) and the «لذت بردی؟» dialog. Dialog: end screen only, after `every` finished rounds in one visit (4), once a week, 30 days after a refusal or a support click, never for subscribers, never over another dialog or the nickname form. Tracked as `sup.modal` / `sup.page`. Goal amount and names are typed by hand (nothing is read from Coffeebede).

## Owner panel (`/panel/`): game management
- Everything about the games is in the panel: بازی‌ها (row + switch; the sheet has featured, tagline, difficulty, genre, order, guide, sponsor, record reset), بازیکنان, آنلاین, رکوردها (`screens/records.js`), بازخوردها, اشتراک‌ها (`screens/subs.js`), درآمد, تنظیمات گیم‌سنتر (`screens/arcade.js`: switches, hub texts, storage, install counters). «تنظیمات پنل» only has sign-in, Telegram and llms.txt.
- Server side of the new parts: `inc/owner-panel/games-tools.php`, routes in `rest.php`. A new Karcade on/off option → add it to `kmpr_panel_arcade_switches()`; a new hub text → `kmpr_panel_arcade_texts()`.
- Deleting a record sets its score to 0 (the row and its play count stay). The payment gateway key is never sent to the panel.
- Look (`tailwind/custom/owner-panel.css`): no borders around cards; one surface per group (`.op-card`, `.op-list`) with a hairline between rows (`.op-row`, `.op-link-row`, `.op-toggle`); `seg()` for 2–4 choices, `picker()` for longer ones; amber only for the main action, «on» and the current section; extra things go in a sheet or `.op-fold`.

## «فیلم» games on `engines/cine-kit.js`
- `cine(slug, make, { ratio, label, music })` gives canvas, loop, synth, tips, panels, pads, keys, pointer, save/load and the QC hook (`stage.kmprDebug`: `game`, `k`, `loop`, `step`, `s`); an engine holds only its rules and drawings. Shared CSS: `tailwind/custom/games/cine.css` (list of engines in `kmpr_games_css_file()`).
- Games: `bi-seda` (stealth), `jump-scene` (bike stunts), `laleh-zar` (detective logic), `desert-train` (roof runner), `simorgh-station` (space repairs), `cheragh` (dark maze), `cut-scene` (spot the change), `ramz-name` (cipher wheel). All stories, characters, drawings and tunes are our own; people come from `cine-people.js`.
- Test: `node tools/game-qc/new-games/cine.test.js <slug,…> --sizes=p360,p390,l844,t768,d1280` (bots play good + weak; run groups in parallel).
- `bi-seda`: a guard's round must not end on the only door of a room.

## Bottom dock (`template-parts/games/dock.php`)
- Hub: phones/tablets only (desktop has the tabs in the header). Single game: every width; «بازی‌ها» opens `#gh-switcher`. Hidden while playing (`game-lock` / `game-focus`).

## Sound: the arcade's own instruments (`lib/foley.js`, `lib/sound.js`)
- No oscillator beeps for effects and no sample files: `foley.js` computes every sound from small physical models (santur, tea glass, tombak, wood, hits, kittens), three random variants each. `render(name, sampleRate)` also runs in Node, to write a WAV or a spectrogram.
- `api.sfx('coin')` or `api.sfx([[type, f1, f2, dur, vol, delay]])`: triangle/sawtooth = santur, sine = glass, square = wood, noise = filtered.
- `hurt` depends on the engine (`KIND` in foley.js): `body`, `metal`, `spark`, `hit`; every other game gets `wood`. A new game with damage → add its engine there.
- Film games: `k.fx(name, { vol, pan, rate })`; `hurt` = a person is hit, `bad` = a mistake. Kittens: `meow`, `mew`, `hiss`, `yowl`, `purr`.

## Typing game (`engines/type-code.js` + `engines/typing/`)
- First screen (modes horde / balloon / race / speed test, four levels, word packs, four looks; saved in `kmpr_tc_cfg`), then `battle.js` (horde + balloon), `race.js` or `classic.js`. `typer.js` = hidden input + wrong-layout translation, `words.js` = packs, `art.js` = looks and creatures, `sound.js` = its own band.
- Test: `node tools/game-qc/new-games/type-code.test.js --sizes=p390,d1280 [--looks]`.

## Hub: hero, «امروز», poster wall
- Live hero (`.kc-feat`): colour, moving pattern, the game's screen on a tilted device, icon as a sticker. Looks come from `inc/games-posters.php`, GENERATED: run `node tools/posters/palette.js` after a poster cfg changed or a game was added.
- «امروز» (`.kc-today`): `.kc-td--go` continue (last game, streak days), `.kc-td--day` challenge with progress, `.kc-td--luck` random game.
- `lib/wall-light.js`: white line on a dark casing in the gutters, follows the scroll; «بیبو» runs at its head (no tokens or counters: the owner dropped them, they had no use) and ends at the machine `.kc-wall__end`, which opens a random unplayed game. Still for reduced motion; the machine is hidden while a filter is on.
- Corners are sharp: game cards 0.125rem, start card and stage 0.25rem, buttons at most 0.5rem.

## «بیبو» — the Karcade signature character (files and keys say `gapo`)
- Pixel art, 2D, never scaled up. Symbols `kc-gapo-*` in `hub.php`. He lives on the running board, in the gutters of the poster wall, on the suggestion card and in his own game.
- `lib/gapo.js` behaviour on the board; `lib/gapo-acts.js` reactions to a touch (shared with his game); `lib/gapo-dance.js` dances on the beat; `lib/gapo-tongue.js` + `voice` in `lib/foley.js` his own language; `lib/ask-stage.js` the suggestion box.
- Acts and idle quirks come from shuffled decks, so nothing repeats before all were shown. A new act goes in the deck, on `c.btn` / `c.px`.
- Never use `fill: 'forwards'` on his moves: a finished animation kept holding him and he jumped to a corner. `halt()` cancels everything before a new act; bubble and props follow him.
- `lib/hub-music.js`: starts softly when the visitor reaches the games (after the first tap or key, a browser rule), stays off once switched off. Events `kmpr:hub-music`, `kmpr:hub-hush`; hushed while a game is open, so two songs never play together.

## Secret games (`lib/secrets.js`)
- `LIST`: one entry per game (achievement, why it opened, card art, loader), key `kmpr_secrets`. `unlock(key)` shows the achievement; the card joins the wall (tag «مخفی») and the box under the running board. First one: `guard`, 12 taps on Bibo. The next ones open one after another by achievements.

### «بادیگارد بیبو» (`secret/`, id `guard`)
- `gapo-guard.js` shell (start screen, cards, saving, `open({ onClose, report })`) · `run.js` rules · `story.js` levels, order of hazards, every line of text · `props.js` hazards · `sprites.js` pixel art · `world.js` 5 places · `view.js` layers · `bibo.js` he himself (hub symbols, dances and acts) · `sound.js`. Styles: `tailwind/custom/games/gapo-guard.css` (raise `V` in `shell.js` after a change).
- Time is counted in beats of the song: `s.W` = beats walked, a hazard belongs to beat `n`. While he reacts to a touch or stumbles, `s.hold` stops `W` for whole beats, so nothing can hurt him and the walk stays on the music.
- Smoothness: places are painted once and only moved by `transform`, in steps of one screen pixel. Never scroll by whole art pixels on a canvas (that was the lag), never paint a place during a walk.
- Keys: `kmpr_gapo_guard` = one number, best score of all modes (metres + saves; the hub shows it), `kmpr_gapo_story` = { open, done, seen, far, walked }, `kmpr_gapo_mute`.
- Music: composed in `secret/tracks.js`, recorded by `tools/bibo-music/render.js [1…7]` (needs macOS ffmpeg with `aac_at`) into `public/audio/bibo/` + `secret/playlist.js`. `<n>-plus` is the layer of a streak of 5. Only the song in use is loaded, the next one near a change; never precache them. `sound.js` holds one song: `silence()` ends it, `begin()` starts it, nothing else may.
- Test: `gapo-guard.test.js [size] [--shots]`; `QC_DEV=1` tests the sources without a build.

- Second one: `dream` («خواب بیبو»). `tired()` = guard's five levels done and dream not found: he then naps on the board (`doze()` in `gapo.js`, also while the music plays); the first tap wakes him; a 650 ms press (touch, mouse, Enter/Space) or a second tap on his next nap unlocks it. The guard box tells how. Next clue: the look at the end of the dream.
- Who found / played one: `note()` → `POST games/secret` → `inc/games-secrets.php` (table `kmpr_game_secrets`, one row per player and game), shown on top of `/panel/games/`. A new secret game needs a line in `kmpr_secret_games()` too, and calls `report({ stage, score })`.

### His past and his house
- `WORLD` in `lib/secrets.js` switches both on or off; `false` = nobody is led to them (the address itself still answers, dark, noindex).
- `origin` («شبی که سیب فرار کرد», `secret/gapo-origin.js`, `story: true` = no box, no door): opens after the 12th dream was seen (`kmpr_gapo_dreamt`). Seen to the end = he is free (`kmpr_bibo_free` = ms): on the hub the boxes of his games give way to one box, his house.
- «دنیای بیبو» `/games/bibo/`: `inc/games-bibo.php` (route, `kmpr_bw_art()` pixel drawing) · `template-parts/games/bibo-page.php` (rooms) · `bibo-world.js` · `bibo-world.css`. No site header or footer, no nickname dialog. Before he is free the house is dark and shows the three secrets.
- A new game of his: one entry in `LIST`; it gets its own door in the house by itself, in place of a locked one (always ≥ 3 locked).
- A new room: a `<section class="bw-room is-x" id="x" data-room>` plus a link in `[data-lift]`, same order; he walks there by himself. Every room has its own layout and colours: do not copy the one above.
- A new act in `gapo.js` also needs its name in `FACES` (`bibo-world.js`), the museum.

### «بیبو علیه تو» (`secret/gapo-versus.js` + `secret/versus/`, id `versus`)
- Found in his house: one locked door has an eye in its keyhole (`data-peep`, `bibo-world.js`); the third knock opens it. Taps only, no hover.
- Three lanes, one strike every 4 beats (3 later) of its own song (track 8, `VERSUS`). `look` = he strikes where he looks · `lie` = he smirks, the lane he looks at is the safe one · `mask` = face hidden, he strikes where he expects the player. Never break these three: the whole game is reading them.
- `versus/mind.js` is pure: habits in small fading tables, `guess` / `learn` / `tell` (the sentence on the card), decks and hands. He keeps what he knows between visits (`kmpr_gapo_versus_p`.mem). He must stay at chance (1 in 3) against a random player; the test checks it.
- Tricks: `swap` crosses the wires (lane = 2 − pad), `run` lets the pads change places. Lanes can be tapped too, except while pads run.
- Report: stage 1–5 = hands won, 6 = endless played; score = most turns in the endless hand (`kmpr_gapo_versus`).
- Test: `gapo-versus.test.js [size] [--shots]`.

### «خواب بیبو» (`secret/gapo-dream.js` + `secret/dream/`, id `dream`)
- `gapo-dream.js` = screens, input, waking, ending · `dream/rules.js` = the rules, pure and deterministic (`load`, `turn`, `solve`) · `dream/levels.js` = 12 levels · `dream/make.js` = level of the day · `dream/view.js` = drawing. Styles: `gapo-dream.css` (raise `V` in `shell.js`). `shell.js` = parts every secret game shares (page, base styles, storage, mute): use it, do not copy it.
- A turn = the world turns 90°, everything loose falls. One more turn is remembered while he moves. The snake makes one step per turn. Waking starts the level again.
- `par` in `levels.js` is the shortest answer. After any change to rules or maps run the test: it solves all levels and 400 days again. A changed rule or generator also changes today's dream for everybody.
- Day = Tehran date, no server. It gives no stars and sends no report. Stars: `kmpr_gapo_dream` = one number (0–36), the rest in `kmpr_gapo_dream_p` = { stars, day, run, met }.
- `report({ stage, score })` is sent when a level is solved, for level 12 before the ending.
- Music: song 7 (`DREAM` in `playlist.js`, no `plus` layer); `bend(dir)` in `sound.js` = the bend on each turn.
- The snake is after him and he shivers when its head is within two squares; the ending shows an old snake screen for a second. The game never explains either: keep it so.
- Test: `gapo-dream.test.js [size] [--shots]`, `QC_DEV=1` as above.

## Online flow (`lib/match.js`, `shell.js`)
- Three cards `[data-mx-card]`: robot, friend (link or code), random rival. `?find=1` goes straight to the search. A robot game can run while waiting and switches when a person arrives. `naqqash` has its own menu.
- Tests: `online-flow.test.js [size] [slugs]` (all states of the sheet and the lobby), `online-play.test.js [slug] [sizeA] [sizeB]` (a whole match for two). Do not build while they run: the chunks change under them.

## Start card (`.gst` in `player.php`, `single.css`)
- Picture + icon sticker, meta chips, name, one button `.gst__go`, desktop keys or one touch hint. Two columns from 700px, or from 520px when the stage is low (landscape phones). Without a shot: `.is-plain`. The button must be on screen at every size.

## Update notice (`pwa.js`)
- A waiting service worker takes over silently on a page open for less than 10 minutes. The notice is only for older pages, once a day, never in a game (`game-focus`). A click shows the busy state and reloads once, after 2.5 s even if the worker does not answer.
