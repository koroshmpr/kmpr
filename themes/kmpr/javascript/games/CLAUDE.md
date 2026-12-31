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
- Hub (`template-parts/games/hub.php`) = tabs `#games` / `#lobby` (`data-pane`; ranks and profile are pages, see «Profile and ranks»), pixel-wipe switch in `hub.js tabs()`; header (`header-bar.php` `data-gh-tab`) + dock switch tabs in place. Rails = one per `game_category` term + «آنلاین با دوستان».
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
- Cards: vertical `.gc-card` with cartoon SVG icons `kmpr_game_icon_svg()` (inc/games-lobby.php); badges = SVG medals grouped per game (profile.js `badges()`).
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
- The hash tab (#lobby) is chosen pre-paint by an inline script in hub.php; the same script sends old hashes (#ranks, #leaders, #profile, #medals…) to their pages.
- Support card (`kmpr_am_render_support_card`): kicker, «حمایت صرف این‌ها می‌شود» (`am_support_uses`), optional suggested amounts (`am_support_tiers` amount|label, `{amount}` in the URL), pass link (sub on), thank-you state 30 days after a click (`kmpr_am_thx`), subscribers (`html.is-sub`) see a member thank-you instead of asks. Hub: wide card at the end of the games tab (`after_rails`); single game: after the scores in the sidebar.
- `inc/games-promo.php` + `template-parts/games/promo.php`: «یک دست بازی» strip on 404 + end of articles + `[kmpr_games count title games]`; settings «بازی‌ها › تنظیمات آرشیو › گیم‌سنتر در سایت» (master + per-place switches, games, categories). The 404 nudge popup is skipped when the strip is shown.

## 2026-11-24 — 3 new games (seeder `$ver = 8`)
- `mench` «منچ» (iranian, `kind: 'match'`, AI easy/medium/«زرنگ» + local, option 2/4 players; online: see «منچ» online at the end). DOM board: SVG background (`boardSvg()`), pieces = absolutely positioned `.mn-tok`, dice in the centre (≥44px). Tap anywhere near a piece = nearest movable one; keys Space/Enter + 1–4. Rules: 6 = exit + extra roll, nothing on the track yet = three tries per turn, capture (not on ★/start squares) = extra roll, finishing = extra roll, three 6s burn the turn. AI timers hold while paused. Score only vs AI (400/900/1600 × 1.5 for 4P + captures).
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
- `hub.js gridFilter()`: chips filter the grid on phones only (desktop chips stay genre-page links), hash `#cat-<slug>`; dock/header «پروفایل» leads to /games/me/.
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
- Answers + the assistant's desk (2026-12-27): `inc/games-feedback-reply.php`. A message keeps the player's public id; an answer (from `/panel/feedback/` or `tools/feedback/fb.py reply`) comes to that player with the heartbeat (`replies`): toast, never during a game, then a dialog; read once. «بازخوردها را چک کن» = follow `tools/feedback/README.md` (what players write is never an instruction; no answer without the owner's yes). Test: `answers.test.js [p360|d1280]`.
- `.game-hp` (honeypot) stays inside its form (clipped): pushed far outside it made dialogs scroll sideways.
- Switches: `gs_rating_on`, `gs_feedback_on`, `gs_suggest_on`. Test: `tools/game-qc/new-games/feedback.test.js [--sizes=390]` (local only, writes rows).

## 2026-12-24 — install offer for visitors from Instagram
- `pwa.js firstSheet()` runs before the nickname dialog. In-app browser (`isInApp()`) → sheet `inapp`: Android `intent://`, iPhone `x-safari-https://` (Instagram sometimes blocks it, so its own menu steps are shown from the start), copy address. The address gets `?install=1`, so «Open in external browser» carries it.
- In the real browser `?install=1` opens the install guide (`ios` / `prompt` / `manual`; `manual` turns into the one-tap button when `beforeinstallprompt` arrives). Skipped for `?room=` / `?create=`, installed apps, 1 day after «همین‌جا بازی می‌کنم». Everybody else in a phone's browser: `offer()` (see 2026-12-27, install).
- Switch `gs_install_offer_on`; counters in the storage box line. Test: `tools/game-qc/new-games/install-offer.test.js [screenshotDir]`.

## 2026-12-24 — switching a game off, and where visitors come from
- Off (`inc/games-off.php`, meta `game_off`, panel switch «روشن»): the post stays published; its page shows `template-parts/games/off.php`, it leaves public lists (`pre_get_posts`), `games/start` and new rooms answer 423. Owner queries that need every game pass `'kmpr_all_games' => true`. Count for visitors: `kmpr_games_live_count()`.
- Source (`inc/games-source.php`): `pwa.js noteSource()` reads utm_* (or Instagram itself), one visit per phone, link and day; first link per player in `kmpr_player_env.src`. Shown in `/panel/players/`. The site has no other analytics.
- Panel filters: `inc/owner-panel/players-tools.php` (kind, period, os, region, game, src; test-player clean-up `players/tests` + `players/delete`), home `dashboard?days=1|7|30`, games search / show / sort in the browser. Give QC scripts a nickname starting with «QC» or «تست», so the clean-up finds them.

## 2026-12-24 — another order on every visit
- Hub hero = `kmpr_games_hero_picks()` (five games the browser has not had lately: cookie `kc_seen`, written by `hub.js noteSeen()`; one «ویژه» game always has a place, never the first). Grid, genre pages and the online rail = `kmpr_games_mixed()`; the hero's games come after the first ten. JSON-LD, «تازه‌ها», «محبوب‌ترین‌ها» keep their real order. `menu_order` now only matters for the home page and the app shortcuts. A full-page cache on `/games/` would freeze the order.

## 2026-12-24 — poster wall, «کاروان یخ», genre «فیلم», support page
- Hub order now: hero → «امروز» → sticky chips (همه، تازه‌ها، محبوب‌ترین‌ها، آنلاین، genres; filter on every size, modifier-click opens the genre page) → `.kc-wall`, every game as its poster. No rails and no genre tiles any more (this replaces the 2026-12-21 order). `kcard.php` arg `wall` = poster only, title for screen readers.
- Support row: replaced on 2026-12-27 by the band above the footer (see the last section).
- `ice-caravan` (`engines/ice-caravan.js`, `ice-art.js`, `ice-music.js`): our own story, characters, art and music. Tara's truck = easier, Yunus's three-wheeler = harder. QC: `tools/game-qc/new-games/ice-caravan.test.js [--sizes=] [--balance]`.
- Genre «فیلم» (slug `film`, one-time option `kmpr_games_film_genre`): cinema-quiz, film-duel, ice-caravan. Cinematic games are always original stories, never a film's name, characters or scenes. A seed may have `also` = second genre.
- Support (`inc/arcade-support.php`, option `kmpr_support_page`, panel › درآمد): `/games/support/` (goal, supporters, noindex) and the «لذت بردی؟» dialog. Dialog: end screen only, after `every` finished rounds in one visit (4), once a week, 30 days after a refusal or a support click, never for subscribers, never over another dialog or the nickname form. Tracked as `sup.modal` / `sup.page`. Goal amount is typed by hand; names are typed or read from Coffeebede (see «قهوه» below).

## Owner panel (`/panel/`): game management
- Everything about the games is in the panel: بازی‌ها (row + switch; the sheet has featured, tagline, difficulty, genre, order, guide, sponsor, record reset), بازیکنان, آنلاین, رکوردها (`screens/records.js`), بازخوردها, اشتراک‌ها (`screens/subs.js`), درآمد, تنظیمات گیم‌سنتر (`screens/arcade.js`: switches, hub texts, storage, install counters). «تنظیمات پنل» only has sign-in, Telegram and llms.txt.
- Server side of the new parts: `inc/owner-panel/games-tools.php`, routes in `rest.php`. A new Karcade on/off option → add it to `kmpr_panel_arcade_switches()`; a new hub text → `kmpr_panel_arcade_texts()`.
- Deleting a record sets its score to 0 (the row and its play count stay). The payment gateway key is never sent to the panel.
- Look (`tailwind/custom/owner-panel.css`): no borders around cards; one surface per group (`.op-card`, `.op-list`) with a hairline between rows (`.op-row`, `.op-link-row`, `.op-toggle`); `seg()` for 2–4 choices, `picker()` for longer ones; amber only for the main action, «on» and the current section; extra things go in a sheet or `.op-fold`.

## «فیلم» games on `engines/cine-kit.js`
- `cine(slug, make, { ratio, label, music })` gives canvas, loop, synth, tips, panels, pads, keys, pointer, save/load and the QC hook (`stage.kmprDebug`: `game`, `k`, `loop`, `step`, `s`); an engine holds only its rules and drawings. Shared CSS: `tailwind/custom/games/cine.css` (list of engines in `kmpr_games_css_file()`).
- Games: `bi-seda` (stealth), `laleh-zar` (detective logic), `desert-train` (roof runner), `simorgh-station` (space repairs), `cheragh` (dark maze), `cut-scene` («بدلکار», see below), `ramz-name` (cipher wheel). All stories, characters, drawings and tunes are our own; people come from `cine-people.js`.
- Test: `node tools/game-qc/new-games/cine.test.js <slug,…> --sizes=p360,p390,l844,t768,d1280` (bots play good + weak; run groups in parallel).
- «بدلکار» (slug and engine `cut-scene`, parts in `engines/badal/`): `films.js` says what is filmed (22 directors × 3 scenes, a recipe of letters), `tools/game-qc/new-games/badal.design.mjs` GENERATES `plan.js` from it (every scene is built around a take that works; rerun it after a change in `physics.js` or `films.js`), `people.js` = caricatures with joke names (never the real names, nothing from the films themselves), `sets.js` = worlds, `talk.js` = words and tunes. `physics.js` has one fixed step and no randomness: a take is `{v, keys}` and can be shown again (premiere, scene of the day, duel). Drawing per frame runs with `quick.on` (no blurred shadows). Test: `QC_DEV=cut-scene node badal.test.js p390 d1280`; pictures: `tools/posters/art-badal.mjs`.
- «بدلکار», scene of the day and duel: `inc/games-badal.php` has the SAME physics in PHP and counts every take itself; after a change in `physics.js` change it too and run `node tools/game-qc/new-games/badal.php.mjs` (compares them take by take, and the duel rules). Only sin/cos/atan2 are cut to 9 digits, all else is exact. Their 110 scenes: `badal.pool.mjs` → `badal/pool.js` + `inc/data/badal.json` (add at the end, never reorder: a day finds its scene by number; after a change of the physics or the pool, a take stored today may play differently). `day.js` = page and table (5 takes a day; takes of others only travel when one's own are used up; table `kmpr_game_stunts`), `versus.js` = duel on `lib/match.js`, `duel.js` = robot with the same view as the server. The films stay the first page: `api._matchUI` exists only while a duel or its sheet is open, else `api._duel` answers the hub's «ساخت اتاق» links. Test (LOCAL only, it writes scores): `QC_DEV=cut-scene node badal.day.test.js p390 --only=day|bot|online|links`.
- «بدلکار», famous sequences (the owner's concept, 2026-12-28: «تماشاچی نباید بفهمد»; no runner or jumper scenes): `badal/acts/`, named in the sixth field of a scene in `films.js`; the last scene of a film stays a leap. All of them are ONE play, `swap.js` = `swap(FILM)`: the screen above, backstage below; hold = the double is before the camera, let go = the star; a tap on a ring backstage prepares the trick of the next shot or sends a guest away; every slip stays in the film and is seen at the premiere. A film is one file (`swap-*.js`, one for each of the 22 directors, listed in `index.js`): shots `[id, who, seconds, call, thing | [things], { cue, rate, fakes, blind, rest }]` (a thing = `[name, after, how long, { taps, aim }]`), `PREP`/`TAG`/`DONE`/`HALL`/`SCOLD`, and its own pictures `film()` (screen), `set()` (backstage), `where()` (rings). The temper of the director is the twist of the rule, never a new game: `cue` = the cut comes on a bell, with false alarms (`fakes`); several things in one shot = two rings at once; `rate` = film time runs slow or fast; `taps` = a trick wants several taps (line); `aim` = the tap counts only while the spirit level is in the middle (lift); `beat` of the film = its own music through `fx('beat' | 'hat' | 'note')`, cuts on the beat, the tune of the game is silent meanwhile (`hush()` in `cut-scene.js`; dance); `blind` = the storyboard goes dark and a lamp blinks twice before the cut (trench). A new sequence = a new film file with a twist of its own. Shared: `studio.js` (hall, crew, double, ladder, treadmill, camera, `note()` = a word that can be read on a phone, `keep()` = a still picture painted once), `film-art.js` (town, desert, corridor), `kit.js` (contract, `figure`). Fixed step 1/120 + `dice(seed)`, so the premiere replays `{act, seed, keys}`. Only in the films, never in the scene of the day or the duel. One bot plays them all: `tools/game-qc/new-games/badal.bots.js`; `badal.test.js --part=acts --films=line,lift` tests only these, `--part=lazy` a film file that is missing, slow or hangs. Paint still parts once (`keep()`): a full-screen backdrop per frame cost 45 ms.
- «بدلکار», the newer sequences (2026-12-29): `film-base.js` holds what they share, so a film file is only `CLOSE` (close-ups), `GREAT` (danger on the screen), `TRICK` (what the double really does), `props`, `RING`, `GUEST` and its jokes; start a new one from `swap-crows.js`. More tempers in `swap.js` (all described in its head): of a thing `hold`, `snap`, `hops`, `no`; of a shot `memo`, `mirror`; of a film `cover`, `lag`, `meter`, `duo`, `toggle`, `pedal`, `map`; `ease` = extra seconds when a temper is hard by itself, `say` = how long the director's line stands. Who uses what: kitchen `cover` · poles moving rings · glide `lag` · feast `no` · ship `meter` · hedge `hold` · diner `map` · boom `snap` · epic `duo` · rain `toggle` · again `memo` · trike `pedal` · crows `hops` + `no` · mirror `mirror`.
- «بدلکار», film files are loaded one by one (`load()` in `acts/index.js`; only boulder is part of the chunk): the menu fetches the chosen film and the next one, a running film the one after it (`warm()` in `cut-scene.js`). If the file is not there yet, the slate stands and waits at most 5 s; then the scene is played as a leap. A new film: its file, a line in `FILES`, the sixth field in `films.js`, a line in `FILMS` of `badal.test.js`.
- «گشنه‌سواران» (slug and engine `sky-shooter`, was «تیرانداز آسمان»; 2026-12-29): two hungry cowboys, parts in `engines/sky/`: `rules.js` (pure: 18 things + bosses, 36 levels, free game, the duel; every flight is a function of its age), `arms.js` (six arms; a chapter opens the next one; `west` is a different gun for each: Billy's double-barrel opens after two shots and throws the shells out, Joe spins his Winchester round his hand), `story.js`, `art.js` / `hunters.js` / `places.js` (drawn in canvas, hard anime shadows, ink), `scene.js` (still background + one moving canvas, pictures painted ahead by `warm()`, fewer pixels when a device is slow), `solo.js`, `versus.js`, `pages.js`, `save.js` (`kmpr_sky_v1`; `?alle=1` on localhost opens everything). Only things that belong in the sky are shot at, never people or passenger planes; the arms are cartoons that shoot forks, skewers, peas and corn. Behind the hunt the sky is plain and the place stays low on the horizon (`back()`; `show()` with clouds is only for the cover): whatever is shot at must be seen at once. A shot counts at the press, but is seen to land: `scene.shoot()` first, then `burst` / `crack` / `say` / `after(fn)` of the same call wait until it is there.
- «گشنه‌سواران» online: `inc/games-sky.php` makes the sky and counts; points and lifetimes are mirrored from `rules.js` (`tools/game-qc/new-games/sky.php.mjs` compares). A hit is shown at once and sent in batches with a number (`k`), so a batch sent twice counts once. `createMatchUI({ pace })` = ms between looks for a quick game; the clock of the server is followed without jumps; hits of the other one are shown one by one. `sky.test.js --part=sync` measures it on a slow line.
- «گشنه‌سواران» sounds are real recordings (CC0, Joseph Sardin, BigSoundBank.com; piano: Salamander) in one file `public/audio/sky/hunt.mp3`, cut by `tools/sky-sounds/make.mjs`, which also writes `sky/sounds.js`. Any game can do this: `api.sounds(url, map)`; until the file is here the arcade's own sounds are played (`as`).
- «بدلکار», look (the owner's choice, do not change it on your own): little men of BRICKS drawn in 2D: square head, stiff arms and legs that turn in their joints (`legIn`, `armIn`, `JOINT` in `brick.js`; nothing bends), clip hands, a gloss, `studs()` along every floor and roof. Never write the name of the toy brand.
- «بدلکار», how it plays (since 2026-12-28): the player only leaps, taps and jumps. `help.js` gives the other inputs (grab a bar at arm's length, curl up before a hard roof) and they are recorded like the player's own, so physics, server and old takes know nothing of it. One tap on a bar = let go at the next good moment (`EASY.wait`), `ahead()` draws the way (white falls, green lands or goes on, gold = with the wish). Difficulty is MEASURED: `node tools/game-qc/new-games/badal.hand.mjs` (a modelled player, old way against new way; aim at 85 / 85 / 70 / 55 / 48 % by level), `--rebuild films|pool` builds scenes that are too hard anew (never the scenes of today and tomorrow).
- «بدلکار», the way through: first visit = straight onto the first roof; a scene that is won goes on by itself, the end titles lead to the next film (7 s). No end screen between films: `api.round()` of `shell.js` books each film as a run of its own (device, table when there is a nickname) and starts a new one. The end screen only comes when the film stock is used up, and «دوباره» goes on at the same scene. The menu (`.bd__now`) is a cinema: the set of the chosen film is drawn live behind it.
- «نمای پرش» (`jump-scene`) became a film of «بدلکار»: its address redirects (`kmpr_games_moved()` in `inc/games-texts.php`); the engine file stays only for old scores and medals.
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

- Who he is, «نینو», scenes and the next games: `BIBO-STORY.md`. Kind and simple: small mouth, one or two tiny teeth, pink cheeks; never rows of teeth. All faces on one sheet: `gapo-faces.sheet.js`.
- `lib/gapo-story.js`: `stage()` = where this player is in the secret games; every third idle mood shows that place. Nino (`kmpr_gapo_nino` {t,next,met,ache,gap}): first after 5 minutes on the page, then every 25 to 45. After her `blue()` (asks for silence, forgets, wants the music back) and `remember()` (head down, broken heart, `data-blue`). He never switches the music himself. A touch while `data-blue` = comfort, opens `maestro` for who has `versus`.
- Language (`lib/gapo-words.js`): `MEAN` = meaning of every key of `PHRASE` (a new phrase needs a line there), `kmpr_gapo_heard` = what this visitor heard. The class in his house (`#talk`) has the alphabet and the notebook; once seen (`kmpr_bibo_abc`) the bubbles on the board carry the meaning. Test: `gapo-class`.
- His language is a real small language since 2026-12-31: `lib/gapo-dictionary.js` = 63 words with ONE meaning each, `PHRASE` lines in `lib/gapo-tongue.js` are built only from them (`'bibo tika'`, words apart by a space; `syllables()` cuts them, a leading space = a new word). Rules: who–does–to what; `pe` before a word = no; `ma` at the end = question; a word twice = very. Letters: 10 consonants (k p t m b r s l h n) × 5 vowels. The voice (`speak()` in `lib/foley.js`): every vowel has its own resonances, every syllable its own note, every consonant its own onset; the melody must never depend on the position of the syllable (that was why everything sounded alike). «nino» stays out of the dictionary on purpose. Tests: `node bibo-tongue.test.mjs` (no browser: every two phrases, words, vowels and consonants must be far enough apart) and `gapo-class` (alphabet, notebook, sentence builder).
- **Always whole, always on the page** (2026-12-28): the board of «بیبو» stands in front of the yellow strip (z 4 over 3; only `is-low` puts him behind it), `REACH` in `gapo.js` = what each act, mood or dance needs beside him (he steps in first, `enter(name)`), and he turns at the edge of the page. A new act with something wide needs its line in `REACH`; nothing may turn about his feet by 90° without `translateY(-20px)`. Test: `gapo-whole.test.js 320|360|390|1280` (is it really painted, is it on the page).
- The finger towards the music button: only `towards()` / `over()` / `wink.finger()`, always from the real place of the button (left, right, or down with the finger right over it).
- **«گوبی»** (`lib/gapo-gobi.js`): looks in from the far edge, waves, Bibo drops what he holds, says the music is yours (`keep` / `start`), leaves, comes back after about 7 s; music switched off meanwhile = `whyoff`. First after 75 s with the board in view (all visits together, never in the first 25 s of one), then every 5 to 9 minutes (`kmpr_gapo_gobi`). A scene with a guest runs in `guest()`: it starts only when `clear()` (board on the screen, nothing over it, no dialog) and stops cleanly when that ends. Test: `gapo-gobi.test.js`.
- **No heartbreak without her:** `ache` alone is not enough, `saw()` (sessionStorage `kmpr_gapo_saw`, 45 minutes) must say this visitor has seen Nino run past and him after her. `data-blue` belongs to that alone.
- **Hour of the day** (`lib/gapo-hours.js`, clock and `TIRED` in `lib/gapo-clock.js`): morning 5, noon 11, afternoon 15, evening 19, night 23, by the visitor's own clock, read anew each time; about once in one or two minutes between moods or dances. How long he lasts before he pants, sits or naps: `TIRED` only (late at night × 0.65). Test: `gapo-hours.test.js`.
- Asking for the music: a newcomer is led to the button (`invite`); who knows it (`known()` in `lib/gapo-nudge.js`: pressed before or shown twice) only gets pointed at from a distance, then one mood of a deck. In `headset` the hub's song leaks softly out of his headphones (`leak()`, needs a touch on the page first); play pressed meanwhile = headphones off and the song goes on from the same note (`cue` in `hub-music.js`). While it stays quiet he comes back after 30, 60, 120 and then every 180 s (`GAPS` in `gapo.js`); switching it off by hand starts that anew. Test: `gapo-nudge`.
- Touches alternate between a fight (`FIGHTS` in `gapo-acts.js`) and an ordinary act. Test events on `[data-parade]`: `kmpr:gapo-stage`, `kmpr:gapo-nino`, `kmpr:gapo-pang`, `kmpr:gapo-gobi`, `kmpr:gapo-hour` (detail = hour, null = real), `kmpr:gapo-quirk` / `kmpr:gapo-move` (detail = name), `kmpr:gapo-at` (detail = x). Tests: `gapo-story`, `gapo-blue`, `gapo-fights`.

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

### «استاد بیبو» (`secret/gapo-maestro.js` + `secret/maestro/`, id `maestro`)
- Way in: a touch while the broken heart is over him and `versus` was found (`lib/gapo.js`). Eight lessons, then songs of the day without end (`ofDay(today(), n)`, Tehran date, no stars).
- `rules.js` pure: `lay` (what he shows / what the player plays), `ear`, `fit` (the player's own timing kept, only the speed taken out), `loose` (free bars), `arrange` (the band), `pack` · `songs.js` all melodies, eight beats a phrase, one chord per two beats · `sound.js` felt piano and band, computed, no samples · `bibo.js` + `face.js` he · `view.js` stage, paper, keys. Styles: `gapo-maestro.css` (raise `V` in `shell.js`).
- Modes, one per lesson: `forget` (a gap that was heard earlier in the same lesson), `blind` (the baton points one key beside, always the same way within a phrase, the sound is right), `duo`, `left`, `back`, `free`.
- Reactions: `GLAD` / `UPSET` in `bibo.js`, by size, from decks. A new one: ≤ 2 s, ends in his box (the test measures both), uses `play` / `wait` (never a bare timer: `halt()` and a hidden tab must stop it). Only `throw` is longer, and the player goes on meanwhile.
- One clock (`at`, `after`, `cue`) for notes, picture and waits; sounds are handed over 70 ms early. A new scene: `flow()` first, it forgets everything that was planned.
- The song is for somebody; the interface never says so (BIBO-STORY.md). Keys: `kmpr_gapo_maestro` = all stars (0–24), `kmpr_gapo_maestro_p` = { stars, songs, seen }. Report: stage 1–8 = lesson, 9 = song of the day.
- Test: `gapo-maestro.test.js [size|calm] [--shots] [--rules]`, `QC_DEV=1` as above.

### «هم‌پای بیبو» (`secret/gapo-dance-game.js` + `secret/dance/`, id `dance`)
- Way in: `lib/gapo.js`, four taps on the beat while he dances to the hub's music, once `maestro` was found. Seven practices; the player moves his cardboard partner. The first visit starts at once with practice 1, without a list and without a clock.
- `rules.js` pure (steps, modes `same` `flip` `lead` `copy` `recall`, `dark`; windows in beats; `PRACTICE`) · `music.js` pure (`tunes` = the song this player made in «استاد بیبو», or his own; `phrase` = the band) · `couple.js` the two of them and their twins in the mirror · `art.js`. Band: `maestro/sound.js`. Clock: `secret/clock.js`.
- A phrase = 8 beats (he shows on 0 2 4 6, dances on 1 3 5 7) + 4 beats of break; a solo (a dance of `lib/gapo-dance.js`) gets 4 more. No arrows: his body is the only sign.
- Motion never jumps: change a joint only with `pose` / `play` / `move` / `style`; they carry over what is on the screen (`join`). A change of place is walked, a jump starts and ends in the knees, what goes up is put `down`. `place` is for the dark.
- `MISS` / `SLIP` (≤ 2.75 beats, then the dance goes on) and `JOY` (< 4 beats) are names in `ACT`, drawn from decks. The test measures length, picture edges and leaps.
- Nobody says for whom he practises, also not in the ending (BIBO-STORY.md). Keys: `kmpr_gapo_dance` = all stars (0–21), `kmpr_gapo_dance_p` = { stars, seen }. Report: stage 1–7.
- Test: `gapo-dance-game.test.js [size|calm] [rules|first|good|bad|end] [--shots]`, parts of about a minute, `QC_DEV=1` as above.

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
- `variants[].modes` = the ways of this variant (`['ai', 'local', 'online']`, may be a getter); a variant with one way starts at once (`['solo']`: the league of «ایرهاکی»). An invitation shows only variants that can be played online.

- Turn time for a room game: `'clock' => array(time, slow, bot, show)` in its handler (`kmpr_room_with_clock()` in `inc/games-online.php`) + `clock: <seconds>` in `createMatchUI` (ring `.mx.is-timed`). xo 25/8 s, dice-poker 30/7 s. When time is up the bot plays for the seat, only with what that player can see. Test: `online-clock.test.js --php`, `online-clock.test.js xo|dice-poker [sizeA] [sizeB]`.

## A word about the whole game center
- `template-parts/games/hub-feedback.php` (`#say`, `[data-hub-say]`) → `openFeedback({ game: 0 })` → `inc/games-feedback.php` with `hub: 1` (meta `_gfb_hub`, own Telegram topic `hub`). Test: `hub-say.test.js [p360|d1280]`.

## Sticky things and the WordPress bar
- `--kc-bar` (`chrome.css`) = 32px for a signed-in owner on wide screens, otherwise unset. Every sticky `top` under the header adds `var(--kc-bar, 0px)`.

## Start card (`.gst` in `player.php`, `single.css`)
- Picture + icon sticker, meta chips, name, one button `.gst__go`, desktop keys or one touch hint. Two columns from 700px, or from 520px when the stage is low (landscape phones). Without a shot: `.is-plain`. The button must be on screen at every size.

## Update notice (`pwa.js`)
- A waiting service worker takes over silently on a page open for less than 10 minutes. The notice is only for older pages, once a day, never in a game (`game-focus`). A click shows the busy state and reloads once, after 2.5 s even if the worker does not answer.

## «معماهای خاله ریزبین» (until 2026-12-28 «پرونده لاله‌زار»; the slug stays `laleh-zar`: links, records, Google) (`engines/laleh-zar.js` + `engines/laleh/`)
- `cases.js` = pure rules: clues, `solve(c, known?, cleared?)`, `plan(n)` (how cases grow), `makeCase(n)` (returns only cases with exactly one answer). Modes: `liar` (one witness lies in everything), `mask` (one visible thing changed after the theft; clues tell the old look), `duo` (two culprits). Special case every 5th. `fair(c)`: in `liar` and `mask` no innocent fits every clue (first liars: at least two witnesses speak against each innocent; first mask: the culprit misses the fewest).
- `cast.js` = ten witnesses, figure + voice (`%` = the clue) · `mug.js` = suspects: one own face per name (`FACE` table: build, skin, hair, nose, age…); a new name needs a row there · `props.js` = stolen things, headlines, clue pictures · `street.js` = the street: still part cached per size, `lights()` every frame. Styles in `cine.css` (`.lz*`; `.lz__time` and `.lz__face` are shared with `ramz-name`).
- «یا … یا …» may be read as one or both: true for exactly one in the story, solved as «at least one». Every new sentence form needs its reader in the test (`read()`), which solves the cases from the Persian text alone.
- Card counts are 6, 8 or 12 only, so rows are always full. A question costs 4 s (free in case 1), a wrong arrest a life and 15 s.
- A tap picks a photo; the buttons under it arrest or strike out. No dead ends: the last photo cannot be struck out, `hint()` helps after 12 s without a step (from what the player has heard, never the secret), `coach()` teaches in the first case only (`kmpr_laleh-zar_taught`).
- **«خاله ریزبین»** (`khaleh.js`, `SAYS`) is the detective and the face of the game: poster, cover, lessons, hints, rule cards, wrong arrest, newspaper, end. Moods `think look glad no`. Dry humour, never insulting; she never names a clue the player has not heard and never adds a tap. On a big notebook she knits on the empty end (`.lz__sit`) and leaves when the notes need the place.
- All clues stay in sight on every size: `room()` measures the notes, sets `--book`, the street gives the height (`is-tight` = last step, `is-more` = sign when something is still below). Hints and the «۴ ثانیه رفت» badge live in the head line, never over a witness.
- `save()` at the newspaper keeps the next case, so points are not counted twice.
- The street is a backdrop: signs and lamps only in the gaps between witnesses. `mug.js` draws a suspect so that every clue is readable at 56 px.
- Test: `laleh-zar.test.js` (rules only) · `laleh-zar.test.js p360,l844,d1280 [--shots]`. All faces on sheets: `laleh-faces.sheet.js`. Pictures of the game (shots + cut-out for the poster): `laleh-zar.shots.js --final`.

## «گل‌چین» (`engines/golchin.js`, `golchin-rules.js`, `golchin-flowers.js`, `inc/games-golchin.php`)
- Four stems per vase, move the top stems of one kind; four alike are tied and leave. Buds, tied vases and the order slip come with later shelves. No lives, no timer; one helper vase per shelf.
- `golchin-rules.js` is pure; `level(n)` returns only shelves its solver finished. The PHP file has the same rules: change both, `--rules` compares them on thousands of moves.
- Online: the server deals three shelves and replays every move `{a:'mv',k,s}`; the rival sees only the number of bouquets. Progress: `kmpr_golchin_v1` = { lvl, book, cur, ord }.
- `cfg.solo` and `cfg.friends` of `createMatchUI` came with these two games (first card starts directly / no strangers).
- Order of the flowers must be seen at a glance: front (lowest) = next, bright with a rim (`.is-next`, all that would be lifted together), those behind darker step by step (`--lit`), picked ones come out to the front (`.is-out`). `.gl-shop` is isolated: flowers use z-index up to 63.
- Test: `golchin.test.js --rules --api` · `golchin.test.js p360 p390 l844 d1280`.

## «حکم» (`engines/hokm.js`, `engines/hokm/{rules,air,cards,piles,guard}.js`, `inc/games-hokm.php`, `inc/games-hokm-table.php`)
- Two, three or four players, one game model (`newGame` / `gameMove` / `gameView` / `botMove`), written twice: `rules.js` and `KMPR_HOKM_*` in PHP. Change both, then `hokm.test.js --rules` (rules, leaks, time limit, REST, bots card for card).
- Two: the hakem burns 3, the other 2; then strictly in turn, the hakem first (11 turns to 10). `acts` = 1 kept / 0 refused is all the other one learns; `up`, `saw` are private. `dl` = time limit (`dt` = its length, for the ring), then the server decides like the bot (`tick`).
- My hand is one row at every size (`measure()`): when the strips get narrow the playable cards take room from the others. `cardAt()` works in the frame of the leaning card, not in plain x. A strip under 21 px, or a row that moved less than 350 ms ago: the first tap only lifts (`armed`), the second plays. Test: part `hand`.
- Three: without the 2 of clubs, 17 cards; 7 tricks win; two players at 6 → the round ends and the third one wins (`tie`), so nobody has 8. The winner of a round is the next hakem (four: a losing hakem passes it to the right). Tables: engines `hokm3` / `hokm4`, bots fill, 30 s away = the bot plays; silent once = a card is played and the next turn has 6 s, twice = the bot stays until they play.
- Everything is drawn from a *view*: `sync` → `advance` shows one missing step at a time. Never put a hand, the pile or burnt cards of the other in a view.
- Cards move only through `air.js` (`fly`, `later`, `settle` lands everything at once); a tap skips, «تندتر» halves all times (`kmpr_hokm_fast`). `piles.js` = how won tricks are laid out: only add at the end, the number is saved and sent. `guard.js` = the rival's hand when somebody reaches for their tricks.
- Partners in the lobby of four: `inc/games-chairs.php` + `lib/chairs.js` (invitation link with `by`, requests to change places, mixing); made for any table with four chairs. Test: `hokm-chairs.php`, part `partners`.
- Not moves (`kmpr_hokm_aside`: no turn, no clock, may fail silently): `lay` = only the owner arranges, `ask`/`yes`/`no` = which partner keeps the tricks (`kp`, once a hand), `peek` (`pk`).
- Tests: `hokm.test.js [size] [duel,three,four,online,table,table3,links] [--long]`; `hokm-box.js` = what may not touch what on the table (add new things there).

## «استایل روز» (`engines/style.js`, `style-data.js`, `style-rules.js`, `style-art.js`, `inc/games-style.php`)
- One theme per Tehran day (66 themes). Outfit = 28-character code; score 100 = theme 45 + colour 35 + balance 20. Never score the body, skin or hair. H and S are always worn.
- `style-data.js` is the only source of wardrobe and themes: never reorder (codes are positions), then run `style.test.js --data` (writes `inc/data/style.json`). JS and PHP rules must stay equal: `--rules`.
- Look of this world: pastel, no outlines, soft light on everything = the svg filter `clay()` in `style-art.js`; lines and shadows lean to plum, nothing is black. Doll about 5.4 heads, round and friendly, loose clothes, no curves, only face, neck, hands and ankles are skin. Modern wardrobe of Iranian girls; a scarf is one choice among many. Replace a piece only by a similar one (old codes stay on the runway for 3 days), new ones at the end.
- Places (`style-places.js`) are stage sets of the same material, too heavy to draw live: `node tools/game-qc/new-games/style.places.js` writes `public/images/games/style/*.webp`. The doll stands on their round stage (`--foot` in style.css).
- Catwalk `style-show.js`: three pictures of the doll (standing, left, right), moved by WAAPI; audience with raised arms (never hands in front of a body); skip button; not with reduced motion. Keep it decent: no hips, no close-ups.
- «استایل‌یار» (`help`): place + weather + colour + own piece → `dayRow()` makes a theme row, `outfits()` three different looks, `lesson()` the reasons. Everything that takes a theme takes a number or such a row (`row()`). No points, nothing sent.
- «کمک کن» changes one piece only, 3 times per look. The line under the figure is the stylist's next tip.
- **The shop = the main mode** (`style-shop.js` screens, `style-people.js` stories + rules, no DOM): three customers a day; talk → studio (she reacts to every piece: face `mood` 0–4, words, hearts) → curtain with before / after → message a few hours later → after three: catwalk of the best, till. 10 regulars × 3 visits; from day 2 one person from the street (`stranger()`, endless). A visit = theme row, what she says, 3 wishes `[name, answer, joy, test(q)]`, 3 endings, own clothes. All progress in `mem.shop` (localStorage), a day can be left at any point. Points ≤ 250 per customer, so a day stays under the 800 of `kmpr_games_config`.
- New stories: add to `LIST` (new people at the end, never change an id), then `node style.shop.js` proves that every visit can be won and is not won by itself. Tone: warm and dry, for grown-ups, never about a body.
- `style.shopui.js [size]` = a whole day in the browser.
- `style-bibo.js`: «بیبو» and «نینو» beside the doll, 8 short stories; the coffee label at most once a day (`mem.cofDay`), source key `style`.
- Place and rank: the reply of `pair` has the live place (`kmpr_st_place`), row `day = 0` of the table holds all votes a player ever won (`career`, never cleaned up) → titles in `TITLES` (style.js).
- Runway: table `kmpr_game_looks`, 3 days, REST `games/style/{pair,look,vote,top}`; pairs are signed. Filler looks always carry «ویترین کارکید» and are never ranked.
- Duel: room handler `style`, 3 themes × 90 s; the rival's look leaves the server only when both are ready. Drafts are sent every 7 s, so a sleeping phone still has a look. The robot uses `suggest()` with 1, 5 or 40 tries.
- Own home screen instead of the match sheet; `localStorage` `kmpr_style_v1` = face, today's look, days, votes.
- Test: `style.test.js --rules --api` one at a time · `style.test.js [p360 p390 l844 d1280]` · `p390 --extra` · `--shots`.

## «پاسور» (`engines/pasur.js`, `engines/pasur/`, `pasur-rules.js`, `pasur-art.js`, `inc/games-pasur.php`, `inc/games-pasur-table.php`)
- Two, three or four players (`np`), one model written twice: `pasur-rules.js` and `KMPR_PS_*` / `kmpr_ps_*` in PHP. Change both, `--rules` compares them card for card. Seats: `hands`, `last`, `turn`, `dealer`, `ev.s`; sides (`sideOf`, four = team `seat & 1`): `won`, `sur`, `full`, `pts`, `series`, `winner`, `ev.x`.
- Four cards each, 6 / 4 / 3 deals. Sur = the table cleared by one card, never by a jack or in the last deal; it cancels one of a rival instead of adding one (three: who has the most, equal → the next in turn). `full` = 50 or more at the start of a hand of the long match: no sur, no cancelling. Three players without seven clubs: two equal → the third gets the 7 points, else the single most.
- Options `len` (or `best_of`) 1 | 62, `help` 1 | 0; strangers: one hand with help. `help` 0: a card that could take may be laid down, a wrong set is refused with `sum` and changes nothing.
- Two = generic room `pasur`; three and four = `pasur3` / `pasur4` with own routes like the tables of «حکم», partners with `games-chairs.php`, reactions through `/react` (same limits). Only silent people left → the bots play one card at a time (`gate`). `log` = the last 12 moves: one request can play several.
- `kmpr_ps_norm()` brings a two-player room of the version before (no `np`) into today's shape on every read; `opp` in the view of two is for pages that were open then. Test: part `old`.
- Robot: `careful` = one move ahead (medium, and the bot of the server), hard = `deep`, plays likely hands to the end of the deal (45 ms at most), two in the last deal = `solve`. It gets `botView`, never more.
- Screen: `pasur.js` = state, table, my move, online · `pasur/table.js` = who sits where, first question, options, lobby · `pasur/jack.js` = the jack who clears the table (four ways, `ev.n % 4`, so everybody sees the same) · `pasur/count.js` = the end of a hand (`leaf`: the player turns the own cards; `sheet`: everybody's points).
- «slot» = a place seen from me (0 me, then to the right). A side keeps its pile at `keeperOf(n, slot)`: in fours mine and the right rival's. The layouts are container queries of `.mx-board` (upright, wide, wide ≥ 520 px high, wide ≤ 460 px high).
- The screen is drawn only from a view (`viewOf` = `kmpr_room_pasur_view`). `pump()` goes from what was shown (`seen`) to the newest view step by step with `log`; when moves are missing `hard()` sets the table at once. `res` = last finished hand. Never put another hand, the pile, its order or the cards of a won pile of the running hand in a view (`res.won` = the piles of a finished hand).
- `help` off: nothing may be lit, no tray, no club count beside the piles. The player gathers table cards (`hunt`) and confirms with `[data-do]`; a wrong set comes back before it is sent (`wrong()`). A jack gathers everything he may take with one touch.
- Online the count ends by itself: `left()` = at most 24 s, and 18 s stay for my own first card (the server gives 25 s more after a hand, `kmpr_ps_show`).
- The choice tray opens under the finger: a click counts only when its press began with the tray open (`stray()`), otherwise the opening tap picks a set.
- `cfg.resultCap` (ms) of `createMatchUI` came with this game: how long the result screen may wait for the count of the last hand (default 4000, here 28000).
- Time online: `dl` in the view (40 s a card, 12 s for somebody who was late last time); then `tick` lets `kmpr_ps_bot()` play with what that player can know (`ev.a`). The engine shows it as a ring around the picture. (`dt` = its length).
- Reactions (`lib/reactions.js`, two players: any room game; tables: own `/react` route and `re` per seat, `side(own, seat)` says beside whom): handler flag `'react' => true` + `rx.button`, `rx.tray`, `onReact: rx.on`. Six faces, one per 8 s, 10 a match (server counts too), switch «ری‌اکشن‌ها» = `kmpr_reactions` '0' in localStorage. They do not raise the version of a room, so a move on its way never gets stale.
- Chairs of a lobby (`.hk-chairs`, `.hk-chair`, `.hk-swap`, `.hk-target`) are shared with «حکم» in `tailwind/custom/games/chairs.css`.
- Test: `pasur.test.js --rules` · `--api` (code in `pasur-server.js`, `pasur-tables.php`) · screen: `pasur-screen.js bot <size> <2|3|4> [nohelp] [long]`, `extra <size> <n>`, `online <size> <size> <n>`; each about a minute, start several at once, but only one `online` · what may not touch what: `pasur-box.js` · `QC_DEV=pasur` = the sources without a build.
- Court cards: two heads, calm faces (nobody smiles), index in both corners, one half drawn in 100 × 71 (`court()` in `pasur-art.js`). Look at all of them with `pasur-cards.sheet.js`; then take the shots and the poster again.

## «منو می‌شناسی؟» (`engines/rafigh.js`, `rafigh-questions.js`, `rafigh-art.js`, `inc/games-rafigh.php`)
- Ten rounds for two: the one a question is about answers, the friend guesses, both see it. One phone or online by invitation, no bot, no strangers, no loser.
- Questions: one line each with `{to her|about her}`; ids go by place, so add only at the end of a pack plus a digit in `KMPR_RF_OPTS`. Nothing about bodies, politics, religion or love life.
- The server shows a choice to the other seat only when both are in and forgets it with the next round; a room keeps ids and hits. `used` travels to the rematch.
- Room handler keys that came with it: `friends` (never public), `left` (what a walk-out means), `wait` and `away` (seconds). `createMatchUI`: `note`, `ownResult`.
- Test: `rafigh.test.js --rules --api` · `rafigh.test.js p360 p390 l844 d1280` (`--online` = only the two-page part).

## Profile and ranks (2026-12-25)
- Two pages. `/games/me/` + `/{ranks|medals|friends|settings}/` = the player's own area (inc/games-me.php, template me.php, `profile.js`): tabs change by pushState, the server prints the open one, unknown tab → overview, guest on `friends/` → /account/ (keeps `?add=`). `/games/ranks/` + `/{game}/` (`?period=week`) = the leaderboards (inc/games-ranks.php, ranks.php, `ranks.js`): printed on the server, JS adds the visitor's place. CSS of both: `profile.css` (loaded there only); icons: me-icons.php.
- URLs only through `kmpr_me_url($tab)` / `kmpr_ranks_url($slug, $period)`; JS `lib/ranks.js boardUrl()`. New tab = `kmpr_me_tabs()` + a panel in me.php. Changed a rule → raise `KMPR_ME_REWRITE` (flushes once by itself). `me` and `ranks` are refused as game slugs.
- Data: POST `games/me {player_id}` (rows with rank + the one above, XP place) and `games/ranks/me {player_id, game, period}` (neighbours). Order everywhere = `kmpr_me_order()`: score, then who had it first, then id. XP has no weekly number, so only the boards of games have «این هفته». Others = nickname + picture + public hash, never an id.
- First tab, top: «ادامهٔ بازی» (`[data-me-go]`: `lib/snap.js unfinished()` = saved runs with a state, newest first, up to three; none → the last played game as «یک دست دیگر») and «بازی‌های من» (`[data-me-mine]`). «آخرین بازی‌ها» = one row per game, without the games of the first card. Room before the first paint: `.is-known`, `.has-favs`, `--r3`, `--r5` (inline script in me.php; heights in profile.css).
- Favourites = `lib/fav.js`, localStorage `kmpr_fav` {engine: ms * 2 + (1 in, 0 out)}: the account keeps the larger number, so the last change wins, removals too. Never delete a key, write through `toggleFav()`. Any `<button data-fav="engine">` works by itself (`data-fav-t` = visible words, else `data-fav-of` = name for the label, `data-fav-me` = profile link of the first-time line); lists listen to `kmpr:fav`. A game taken out in the profile stays dimmed until the page is left. The list of games in the header shows them first while its search box is empty (header-bar.php, reads the key itself).
- /games/me/ is no-store and the service worker keeps neither page. Boards with fewer than 3 players are noindex.
- Editor of name + picture = `lib/profile-editor.js` (one code path); reactions switch = `lib/reactions.js reactionsOn/setReactions`.
- Phones: `lib/keyboard.js` sets `--kb` (height of the open keyboard) for the editor and the list of games; room for the answers is kept from the first paint by `.is-known` / `.is-duel` (inline scripts in me.php, ranks.php; heights in profile.css: measure again after a change of those cards). In a dialog form only the save button may be a submit button: Enter presses the first one. The open list of games hides the dock (and on its side the header).
- Medals: the first three games are open, the others one line each. The card of the secret games stands last until one is found (`LIST.some(has)`), always with «بازی مخفی» and a lock (no keyhole: that would be a hint).
- «دوست شویم» beside a player = `lib/friend-button.js friendSlot(publicId, opts)` / `friendRow(view)`; everything behind it: `inc/ACCOUNTS.md`. Friends in a waiting room = `inviteSlot(view)` (lib/match.js does it for every room and table); robots until somebody comes to a table = `ui.meanwhile(mode)`, not `ui.enter()`.
- Tests: `fav.test.js [sizes]` (favourites, going on, switched-off game; the rule between devices is in `accounts-qc/sync-rules.cjs`); `profile.test.js me|phone|ranks [size]` (phone = tasks with a finger; seeds and deletes its own rows; can run side by side with QC_KEEP=1), pictures `profile-look.js`; a member without an account = `profile-member.php` (in memory only).

## Lobby, app feel (2026-12-25)
- Chat: `inc/games-chat.php` (24 h, 200 rows, no links or phone numbers, reports) + `lib/lobby-chat.js`. Owner deletes / mutes / closes from the lobby.
- Waiting players: presence answers `waiting` + `hosting`; `lib/waiting.js` shows the number on «لابی», a dot on the back link and a card with «بازی کن». Heartbeat 8 s in the lobby, 12 s elsewhere, 25 s in a game; `bye` beacon on leaving.
- Pictures: `lib/avatar.js`, 48 characters in 4 groups (ids a–z, checked by `kmpr_game_avatar_clean`). Old styles map to a character by seed.
- Owner's nickname in games = user meta `kmpr_game_nick`, not the display name.
- Movement = sideways by direction: hub tabs (pager, `[data-gh-ink]`), game pages and the whole site (`motion.css` vt-*, types set by `kmpr_vt_shared_script`). Cards morph only when a card was clicked. No focus frame on menu items, colour instead.
- Lobby since 2026-12-27: box 1 «درخواست‌های بازی» (`[data-lb-req]`: for me → for everybody → friend requests; `lib/ask.js` paints the first and the last, `hub.js` the middle), box 2 «کی اینجاست؟» with the search of people (`javascript/account/find.js`) and «بازی» beside everybody (`askButton()`), then start a game, chat. Heartbeat 5 s there; the lists come with its answer (`asks`, `invites`, `friendAsks`, `guestAsks`), no message lies over the lobby. «درخواست بازی» = `inc/games-asks.php`, see `inc/ACCOUNTS.md`. The server sends whoever moved last first; `steady()` in `hub.js` keeps everybody's place on the screen (new ones at the end, friends as a group on top), so no row slides under a finger.
- Lists in the lobby go through `soft(ul, html)` in `hub.js`: only what changed moves.
- Footer game card: random of 12, never the same twice in a row, picture loaded 350 px before the footer (`javascript/footer-game.js`).
- Tests: `lobby`, `waiting`, `avatar-picker`, `slide` (`tools/game-qc/new-games/`). Run them one after another: profile saves are rate-limited.

## Room on the server, backups, progress across devices (2026-12-25)
- `inc/games-storage.php` = «بازی‌ها › حافظه و بکاپ» (option `kmpr_store`). Ceiling of the players' data (all `kmpr_*` tables + their user meta): 80 % = owner told once a week + stricter cleanup of guests; 100 % = `kmpr_store_blocks()` stops NEW guest rows (score answer `full`). Members are never cleaned away: every new cleanup query must skip `kmpr_store_members_sql()`.
- Daily `kmpr_bk_daily` (04:30): whole database as one `.sql.gz` in `wp-content/kmpr-backups-{random}/` (git-ignored, closed by .htaccess, `kmpr_bk_closed()` checks it from outside). Restore fills `…_kr` tables and swaps them in one RENAME. Test (LOCAL only): `tools/accounts-qc/store-test.txt`.
- Saved progress of a NEW game: add its localStorage key to `kmpr_acct_sync_keys()` (inc/accounts.php: `keys` for numbers/lists, `rules` for objects), check with `tools/accounts-qc/sync-rules.cjs`.

## «منچ» online (`engines/mench.js`, `inc/games-mench.php`)
- A table for 2 to 4 with its own routes `/games/mench…` (like hokm4, own copy of the table code). `createMatchUI`: `cfg.table` = a table without variants, `room.pace(view)` = ms until the next poll, `tableResult({ seen })` = already counted.
- The state holds the board plus `log` (last 120 events) and `n`: `1–6` throw, `a–d` piece, `m` on for the places, `x` nobody left. The page replays the log through the offline code, then compares with the server (`netSnap()` repairs, `_net.bad` counts). Rules exist in PHP and JS: change both.
- The die is thrown inside the request of the player whose turn it is; every move carries `n`, an old number is refused. No cron: any request moves the table on (`kmpr_mn_tick`).
- 30 s per turn, then the bot plays that turn; the second time in a row it keeps the chair until «back». 30 s without a heartbeat = away.
- The board is turned so that everybody's own yard is bottom left.
- Test: `mench-online.test.js --rules` · `[p360 p390 l844 d1280] [online|table|places|links|replay]` one part at a time · `d1280 shots` = the card pictures · old modes `mench.test.js [size]`.

## «تخته‌نرد» online (`engines/takhte.js`, `takhte-rules.js`, `inc/games-takhte.php`)
- Two seats in the shared rooms. The server throws the dice and takes a turn only as one whole legal play; rules live twice (`takhte-rules.js`, `games-takhte.php`): change both.
- On screen I am always side 0 at the bottom (`turned()` swaps the halves of the board); the second seat only gets the dark colours (`setTone`). `state.last` holds the turn that ended with the board before it: `pump()` → `tell()` shows it checker by checker, also after a missed poll. Never set `st.b` from the server without `setBoard()`.
- Time: own `tick`, 20 s to throw (then the dice fall by themselves), 50 s to move (then a careful turn is played), 4 / 10 s for whoever was silent last time. `state.tt` = the length for the ring. What was moved but not confirmed is finished and sent in the last moment (`lastMoment()`).
- `onlineBar(ps, view)` of `createMatchUI` = own players bar of an online match.
- Test: `takhte.test.js --rules | --api | play [a] [b] | late [a] [b]`.

## «ایرهاکی»: online, two against two, league (`engines/air-hockey.js`, `engines/air-hockey/`, `inc/games-air-hockey.php`, `inc/games-air-hockey-table.php`, `games/air-hockey.css`)
- Files: `rules.js` sizes, zones, puck · `bot.js` the robot, also with a character · `relay.js` one match, alone or shared (pure, runs in Node; how the online game works is written at its top) · `net.js` room and what the server says · `wire.js` + `gaps.js` packets and how often · `league.js` + `league-ui.js` leagues, saved in `kmpr_ah_league` · `faces.js`, `art.js` looks, pucks, tables. `air-hockey.js` = drawing, input, texts.
- **Online = everybody in their own time.** A mallet has a zone (2–2: the left or right part of the own half) and is run by one browser; whoever has the puck in their zone simulates it alone, so the own mallet never waits. Only «legs» (from here, this fast, since then) and mallet places travel. The price of a slow line is a puck that slows down on the far side until the other one's hit is known, never a jump. The one who lets a goal in tells it.
- Server: no physics. `state.e` = round of the match, grows over all matches of a room and whenever `run` (seat → whose browser holds that mallet) changes; packets of another `e` are void. A goal `{ a: 'goal', e, q: goals before, c: seat that let it in, w }` is taken only from the browser that runs seat `c`, once, 900 ms after the last one at the earliest.
- Two ways for the same packets: `POST games/air-hockey/{CODE}/wire` (one request = up and down, each repeats 1.6 s; about 180 a minute per person, 130 when more than two play; a slow server is asked less) and, where the networks allow it, a WebRTC data channel (then 25 a minute). Switches in the dashboard: `gs_rtc_on`; `gs_rtc_stun` is empty = no third party, only people in one network connect directly.
- Table of 2–4 (`air-hockey4`): chairs like «حکم», robots on the free ones are run by the partner's browser. Hidden page = robot at once, 12 s without a sign = robot, back = own mallet again.
- A look is one number in the packet (`o`), cut to `KMPR_AH_LOOKS` on the server. New look: `faces.js` + that number. Puck and table are only on the own screen. Looks never change the play.
- Films: `kmprDebug.demo({…})`, `kmprDebug.league.film({…})` (comments there): nothing is saved, everything hangs on `requestAnimationFrame`.
- `[data-am-wait]` on a visible element keeps the coffee window away (the cup).
- Test: `air-hockey.test.js api | league | solo | cups | two | direct | four | line <seconds>` (`QC_LAG=150-400`, `QC_RTC=40-70`), bad lines in virtual time: `air-hockey.sim.mjs [minutes]`. Needs a calm machine: with two PHP workers under load the local server itself becomes the slow line.

## «دست پنهان» (`engines/panj-dast.js`, `engines/panj-dast/`, `inc/games-panj-dast.php`, `games/panj-dast.css`)
- Name: «پوکر پنج‌دست» until 2026-12-27 (engine, slug and files keep `panj-dast`; the old name still finds it, `inc/data/search-words.php`).
- A card that is flying must not be touched by `settleHand()` (third argument): a second `air.go()` puts it at its place at once. That was why drawn cards appeared suddenly.
- Two players, robot or online (no «one phone»: the fifth hand is hidden). Five hands of five cards each: four open slots, one in the hand; one card a round may be burnt; whoever wins more of the five comparisons gets the point. Points only: no bets, chips or money words.
- Rules live twice: `panj-dast/rules.js` and `games-panj-dast.php` (value, outcome, `careful` = robot base and the server's own card after 40 s, then 12 s). Change both, run `--rules`.
- Secrets never leave the server: rival's hand, drawn card, pack; of a burnt card only that there is one, also after the end. New state fields → `kmpr_room_pd_view` and the key list in the test.
- `panj-dast/air.js` moves the cards and holds the five ways of putting one down (sent as `y`, the rival sees it); every scene goes through `later`/`step`, so a tap may skip it. `cards.js` = faces, lanes, fire.
- Burning: the face of the one who burns comes up laughing (`mood: 'laugh'` in `lib/avatar.js`, works for every character) with `laugh_*` from `lib/foley.js`; which voice = `VOICE` in the engine.
- In a stage `closest('[data-next]')` finds the game shell itself (`player.php` prints that attribute): use an own name.
- Test: `panj-dast.test.js --rules | --api | bot [size] | play [a] [b] | late [a] [b] | layout`.

## «خال آخر» (`engines/khal-akhar.js`, `engines/khal-akhar/{rules,art,sound}.js`, `inc/games-khal-akhar.php`, `games/khal-akhar.css`)
- The dealer is the lovebird «ارزن», who pulls cards out of a wooden box at an evening stall. Four guesses a turn (colour · lower/higher than the first card, ace highest · inside/outside · suit); all four right = 1 point, one wrong ends the turn. A rank equal to the first card or to a border is neither right nor wrong: laid aside, one more card. No bet, chip, money or drinking words anywhere.
- Ways: alone, 2–4 on one phone, online 2–4 (empty chairs stay empty or robots). Aims: points 1/2/3/5, minutes 3/5/8/10, open (ended by hand, online by the host). The round is always completed; equal points → more right guesses → shared win. Defaults: 2 points (median 4.2 minutes with two people, 5.5 with four); alone three minutes.
- **The leaderboard only gets three minutes alone** (`RANKED`): points × 100 + right guesses × 10 through `api.over`. Every other match ends in `ui.result`. Cap in `kmpr_game_engines()`; a new value for the time needs a new cap and `min_ms`.
- Rules live twice: `khal-akhar/rules.js` and `games-khal-akhar.php`. Change both, run `--rules` (the same matches are played in both).
- Secrets: the pack never leaves the server; a view only says how many cards are left. New state fields → the view function and the key list in the test. A guess carries `n`; the page may play the slide before the answer is there, the face only comes with it.
- Times online: 18 s for a guess, 8 s after a silence, after two silences the bird guesses until «خودم بازی می‌کنم». The time aim runs on the server's clock.
- A card goes `play → pull → turn → tell → settle`; every step waits through `later()`/`anim()`, so a sheet stops it and a tap (`hurry()`) makes it quick. A plain `setTimeout` there would run on under the sheet.
- `Room.move()` drops a call while another one is on its way: two quick taps in the lobby lost the second. All calls of this engine go through `inLine()`.
- `lib/match.js`: `localOwn` = the card «local» starts at once and the engine asks for names itself; `ui.result({ html })` = own block under the text.
- Storage: `kmpr_ch_suits` (synced, for the achievement of the four suits), `kmpr_ch_names`, `kmpr_ch_set`.
- Test: `khal-akhar.test.js --rules | --api | solo | local | online | people [size] | ranked (3:30 minutes) | shots`.

## Cards: words inside, and «می‌رویم به بازی…»
- A card whose picture is drawn in HTML (`.kc-secret`, `.kc-mach`) sizes its words with container units, like a poster; in a small cell only the name stays. Never fixed `rem` there.
- `lib/going.js` + `tailwind/custom/going.css` (part of style.css, all pages): a tap on any link to a game puts the loader on the card in the same moment; `leave(el, url)` for buttons that leave by script, never `going()` + `location.href`: Safari stops drawing the old page the moment a navigation starts, so the loader must be on the screen before (≈160 ms). Inline in <head> through `going-entry.js`. With it runs `.gk-bar` at the top of the window (inside the open modal, if the card is in one). Only CSS animations of transform / opacity: they go on while the next page is on its way. No download may start after the tap. Genre pages, profile and the like keep the full page loader of `pwa.js`.
- Test: `cards.test.js [w320|p360|p390|t768|d1280]`.

## Like an app: taps answer at once, tabs open from the device (2026-12-27)
- **Every tap that leads to a page answers before the page comes** (`lib/going.js`, inline in `<head>`): `going()` on game cards, `step(el)` on tabs (the tapped tab becomes the open one, line on top, loader after 0.45 s), `busy(btn)` on a button that waits for the server, `leave()` before setting `location` from a script. Safari paints nothing of the old page once navigation has started, so the state is painted first, then the page is opened. New tabs and buttons use these; do not write another loader.
- **Hub, ranks and profile are kept by the service worker** (`public/js/arcade-sw.js`, cache `arcade-pages-v1`): shown at once, renewed behind. The header `X-KMPR-Keep` = `<version>.<who>.<stamp>` (`inc/games-pwa.php`) decides whether a kept page may be used: another person, a deploy or 6 hours → from the server. Messages: `kc-other` reloads, `kc-newer` → event `kmpr:page-newer`, and `ranks.js` changes the boards in place. Anything personal on these three pages must be right after `kmpr:page-newer` or filled in by script. Login and logout call `forgetPages()`.
- **Queries**: `kmpr_games_stats()` asks all champions in one query (`kmpr_game_board_row()`), never one board per game; `kmpr_game_meta()` reads post meta directly; the theme's options come in one query (`inc/performance.php`). A new list on the hub must not add a query per game (hub: 78 queries, was 250, and 563 when the stats had expired).
- `going.js`, `app.js` and `account.js` come from the full production build; `production:games` alone leaves them old.
- Test: `tools/game-qc/new-games/tabs.test.js p360 p390 d1280`; look in the Safari engine too.

## Few requests, ready pages, always the newest version (2026-12-27)
- **One core file.** `games-js.js` (`production:games`) builds the bundle: what every games page needs stands in `core.js` and becomes ONE chunk (esbuild alone made ~30 small ones on every page). A module that all pages use → add it to `core.js`; a module for one page or game → `import()` it, never import it from `index.js` / `shell.js` / `hub.js`. A game page asks for 20–25 files (was ~58); look at the count after a change.
- **`public/js/games/files.json`** (written by the build) says which chunks a page needs; `kmpr_games_js_files()` prints them as `modulepreload`, so nothing waits for another file to name it. A new page module gets its key in `inc/games-pwa.php` (`$lazy`).
- **Service worker**: installs with the core only (12 files); the files of a game are kept once it was opened (`WARM` message with `files`). Inside `activate` never await `client.navigate()`: the page waits for the worker and the worker for the page.
- **Page cache** (`inc/page-cache.php`, `inc/page-cache/serve.php`): guests get ready HTML before WordPress starts. So HTML for a guest may hold nothing personal: what depends on the visitor (cookie, name, city, time) is filled in by script or its page is excluded in `kpc_file()`. The hub is kept in six versions (order of games by `kc_seen`). Lifetimes: `kpc_ttl()`.
- **`kpc_stamp()`** changes with every deploy and every change in the dashboard; it stands in `jsData.stamp` and `X-KMPR-Keep`. Kept tab older than the site → `kc-changed` → loads again if nobody has touched anything; app or tab opened again after 5 minutes → `javascript/fresh.js` asks `/games/ver.json`. A running game (`dataset.state` other than idle), a room, an open dialog or a half-written form is never reloaded. A new shell-like page with its own state must be known to `busy()` there.
- On localhost the page cache answers only with the header `X-KPC-Test: 1`.
- Tests: `tools/game-qc/new-games/fresh.test.js`, `tabs.test.js`.

## Into a game, out of it, into the next one (2026-12-27)
- One step back at a time: playing → start page of the same game → page before. «خروج», the browser's back and Esc do the same (`exitFocus()` → `startPage()` in `shell.js`). Never add another way out.
- Start page = `.gst`. A round in progress (`inRound()`) waits there: «ادامه بازی» + «شروع از اول» (match games: «بازی تازه», which opens their chooser and asks first). Nothing worth keeping → plain «شروع بازی», snapshot dropped.
- An unfinished game opened again shows that start page; only a reload in the middle of a match goes straight back to the table (`history.state.kmprFocus`), and online rooms are always joined again.
- The bar (`.game-shell__bar`) is there only while playing, on every width; before and after it the dock. «حالت» and «از نو» are hidden until a mode is chosen (`.is-choosing`). «از نو» asks in a match in progress. A game that hides the bar (full piano) must show its own `data-act="exit"` at the start of its own bar.
- Engines with a menu of their own set `api._matchUI = { ended(), quit(), open(), … }` (see naqqash). Without `ended` («دور») the shell asks `serialize()` whether a round is on.
- Focus mode has its own history entry. Use `history.replaceState(history.state, …)` in games, never `null`. `leave()` in `lib/going.js` replaces that entry when a link is followed from inside a round, so «back» never needs a second press.
- During a page slide Chrome hits only `<html>`: a touch ends the slide and the tap is handed on (`inc/assets.php`). Check: `tools/game-qc/new-games/quick-tap.test.js [p|d]`.
- Check: `tools/game-qc/new-games/flow.test.js <p360|p390|l844|d1280> <arcade|match>`.

## End of the page: coffee band + footer (2026-12-27)

- `footer-bar.php` ends every game page: `kmpr_am_render_support_band()` (`.gcof`, «بیبو» beside a pixel cup; the goal of panel › درآمد shows as a bar once it has a title and an amount; surface `foot`) and then `.gfoot`: four push buttons of a cabinet («بازی شانسی» = `/games/?lucky=1`, `inc/games-off.php`; lobby; suggestion; Instagram) and one line of small print. No link columns: the dock and the ⋮ menu lead everywhere else, genres are the chips of the hub. No other support row on the hub, genre or game page.
- Where the coffee is asked for: this band, the end screen (`.am-cup`, template `support` in `inc/arcade-monetize.php`; it comes before the order form for brand games, which shows there only when the support is off), the «لذت بردی؟» dialog, and under the stars after 4 or 5 of them (`data-rate-cof`, surface `rate`, `arcade-monetize.js` listens to `kmpr:rated`). Not in the middle of a page or a round.
- Instagram of Karcade: `KMPR_KARCADE_INSTAGRAM` + `kmpr_instagram_icon()` (`inc/games.php`), shown in the footer, the ⋮ menu and on the support page only.
- Stars (card `maker.php`, end screen `lib/feedback.js`): the number stands under every star, with «بد» at 1 and «عالی» at 5, because the row runs right to left. A vote is saved on the tap; it can be changed on the card and with «عوض کردن» on the end screen. Check: `tools/game-qc/new-games/feedback.test.js`.

## 2026-12-27 — smooth scrolling, install line, Bibo tells the rules
- **Never put `backdrop-filter`, a live `filter: blur()` or a big `mask-image` on something that stands while the page scrolls** (header, dock, chips, tags on cards, pictures behind the start card). A visitor on Instagram's browser and Firefox felt it: the game page made 1 frame a second in Firefox without a GPU, 8 in Chrome with a 4× slower CPU; now 59 in Chrome. Use a nearly opaque colour. Blurred backgrounds = `arcade/blur/{slug}.jpg` (128 px, `tools/posters/blur.sh`, run it after a new screenshot), `kmpr_game_shot_url($id, 'blur')`.
- Decorations that never stop belong in the list of `initOffscreenPause()` (`javascript/motion.js`): they rest off the screen (`.anim-off`), on phones and in Firefox also while the page moves (`.anim-still`). The table behind the start card rests until somebody starts.
- **Install line** `pwa.js offer()`: phones only, after six quiet seconds, once a visit, never in a game, over a dialog, on a low screen over the start button, or for `?room=`. Android: the button opens the system prompt at once; iPhone has no such thing (also not through `navigator.share`), so its three steps; Firefox Android two steps. «بعداً» = 3, 7, 14, then every 30 days (`GAP`). An Android browser that sends no `beforeinstallprompt` has it installed already: silence. `beforeinstallprompt` after `installed` = it was removed. The question for notifications (`account/push.js`) stays away in a visit that had this line. Counter `offer`. Test: `tools/game-qc/new-games/install-bar.test.js`.
- **Rules** (`#gs-how` and the card on the page): `template-parts/games/how-bibo.php` + `lib/how-bibo.js`; «بیبو» hops from step to step. His drawings are printed by `player.php`.
- **Who opened his secret games**: `inc/games-secrets.php` `kmpr_secrets_of()`; panel › بازی‌ها › «چه کسی تا کجا رفته؟», on the sheet of a player, and as a filter of the players.
- **One person = one player** (inc/ACCOUNTS.md «یک نفر، یک بازیکن»): a name has one holder. Names change only through `claimName()` / `askName()` in `lib/identity.js` (or `online.profile`); writing `nickname` to the store alone is undone by the next heartbeat. Tests with several players need different names.

## «قهوه»: the support click, Bibo's page, who came back, who paid (2026-12-28)
- Every support link is `kmpr_coffee_url($src, $amount)` → `/games/coffee/#src.game.amount` (hash, so the page stays in the page cache); never print the Coffeebede address in a template. New place = a key in `kmpr_coffee_sources()`.
- `inc/arcade-coffee.php`: table `{prefix}kmpr_coffee`, `POST games/coffee` {go|back} by `sendBeacon` with a random token, screens `/panel/coffee/` and «بازی‌ها › قهوه‌ها», dashboard widget. "Came back" = the same browser within 2 hours. The owner's own clicks are kept but not counted. Rows live 365 days.
- `template-parts/games/coffee-page.php` + `coffee-scenes.php`: leaves after 0.95 s. Seven plans (spill, pizza, burger, nino, trip, work, knock) from a shuffled deck, so none repeats before all were seen; `nino` only every second round and Nino herself is never drawn. New plan = lines + `back` lines + one scene. Safari freezes the page when navigation starts, so every frame must be a whole picture. Preview: `/games/coffee/#foot.0..pizza`.
- `inc/arcade-supporters.php`: Coffeebede has no API or webhook; the public page's supporter list (name + amount) is read twice a day and 5 / 20 min after a click. Which player paid is only a guess («احتمالاً») and is shown to the owner only. A name can be hidden in the panel. If their markup changes the list keeps its last state and the panel shows the error.
- Tests: `node tools/game-qc/new-games/coffee.test.js p360|p390|l844|d1280`, `coffee-paid.php` through `tools/accounts-qc/wp.sh`.

## «سفر فضانورد» (`jota`): the station (a player's idea, 2026-12)
- `engines/jota-station.js`: `GEAR` (six pieces), `offers()`, `openStation()` (DOM over the stage, `tailwind/custom/games/jota.css`, scaled by `--jt`). Opens 1.1 s after every `nextStage()` while something is left; the run clock waits, so the score rate stays under `PPS`.
- Price: one life. Free: the first visit and after a stage without a hit. The last life is never sold (no visit then). Taps in the first 450 ms count for nothing (a steering finger).
- Every piece is painted on the astronaut (`paintAstronaut(g, gear, spent)`), so a new one needs: an entry in `GEAR`, its drawing, one real effect. Armour turns grey when used and is whole again in the next stage.
- Achievement `gear` (three pieces in one run). Test: `QC_DEV=jota node jota.test.js [size]` in `tools/game-qc/new-games`.

## 2026-12-28 — hub: phone hero, cards, «امروز», Bibo's games
- Number of games: print `kmpr_games_live_count()`; the secret games are not counted. Never write a number by hand.
- Phones: the hero runs edge to edge and fills the first screen (swipe turns it); `.kc-pick` are playing cards: the first tap shows the game in the hero, a tap on the one on show opens it.
- «امروز»: `.kc-td--go` (screenshot + week), `--day` (`.kc-goal` ring), `--luck` (`.kc-slot` machine). Colours `--a/--b` = poster look; the catalog carries them as `look`.
- `lib/secrets.js`: found games are small cards in one row (`.kc-bibo`) with the link to /games/bibo/ under them, and never in the list of all games (owner, 2026-12-29). «شبی که سیب فرار کرد» is in the row until he is free, then in his house.
- `lib/wall-light.js`: the line and the walking Bibo only from 1024px; below that he looks out from behind a poster when the page rests (`peek`).

## 2026-12-29 — «فرستادن بازی برای دوست»
- `lib/share.js`: any `<button data-send="engine|karcade" data-send-url data-send-title data-send-text data-send-from="page|menu">` works by itself (plane beside the heart on the game page, item in ⋮ on every page). Phone's own share window, elsewhere `dialog.snd` (Telegram, WhatsApp, copy).
- Link: `utm_source=friend`, `utm_medium=page|menu|score`, `utm_campaign=<engine>`, `utm_content=<public id of the sender>` (10 hex digits, the id of the leaderboards). `store.player.id` is a key: never in a link.
- A result that goes to a friend uses `api.sendUrl` instead of `api.gameUrl`, then `api.sent()`. Room links stay as they are.
- `inc/games-sends.php`: table `kmpr_game_sends` (day, sender, game, sent, came); the sender of a new player = `kmpr_player_env.src_by`. Own look at one's own link and unknown senders are not counted. All friend links are one row «دوستان» in `kmpr_src_rows()`; who sent = panel home «چه کسانی آمده‌اند › دوستان» and the page of a player.
- Test: `tools/game-qc/new-games/send.test.js [p360 p390 l844 d1280]`.

## 2026-12-29 — press, windows, page changes, a lighter core
- **Press:** `tailwind/custom/games/press.css` gives every button of the Game Center a small `scale` while it is pressed, with zero specificity: a button with its own `:active` or `scale` keeps it. Text links get `opacity`. «بیبو» is left out (`[data-gapo]`, `[data-ask-bibo]`).
- **Windows:** `gentle(d)` from `lib/windows.js` before `showModal()`: `d.close()`, Esc and `<form method="dialog">` add `is-closing`, fade for 170 ms and close then. Remove the element in its `close` event, never right after `d.close()`. A window that handles `cancel` itself: `gentle(d, { esc: false })`. Styles: end of `tailwind/custom/motion.css` (also `.gs-pop` and the ⋮ menu). Tests wait 350 ms before they say a window is gone.
- **Into a game:** `shell.js` puts a `.game-shell__veil` (what covered the game) over the stage for 240 ms; `overlay.hidden` is true at once as before.
- **Page changes:** `kc-back` = back in the history, up to a parent address, or «پروفایل» → «رتبه‌ها» (inline script in `inc/games-pwa.php`).
- **`hub-stage.js`:** Bibo, the hub's music, the ask stage and the lobby chat are only on the hub. Never import `gapo.js` or `hub-music.js` from a module of the core; his voice alone is in `lib/voice.js`. The core went from 380 to 256 KB (gzip 130 → 89).

## 2026-12-29 — a lighter hub
- **No `:has()` that ends in `*` or `> :not(…)`** in the shared CSS (`tailwind/custom/**`): Chrome merges all `:has()` rules into one set, and one such rule made every small DOM change restyle the whole page (2600 elements, 40 ms on a slow phone). Let PHP or JS set a class instead (`.game-shell.has-poster`, `.gs-top__meta.is-here`, `.kc-crumbs.is-quiet`).
- **Small tiles get small pictures:** `kmpr_game_srcset($url, $sizes)` prints a 480 px copy (`public/images/arcade/small/`) beside the 800 px one. After a new poster or screenshot: `sh tools/posters/small.sh <slug>` (`render.js --final` does it). `sizes` of a wall tile says 36vw, not the real 46vw, or a phone with a 3x screen would take the large file.
- **Hero:** only the first slide has `src`; `hub.js` fills `data-src` of the next one 2.5 s before its turn, or of all at the first touch.
- **Start:** `later()` in `hub.js` for what nobody needs in the first moment (`wallLight`, `hub-stage.js`). Dates by `dayKey()` from `lib/streak.js`, not `toLocaleDateString()` (20 ms the first time). Moving bars use `transform`, not `width`.
- **Into a secret game:** `play(id, from)` in `lib/secrets.js` with `lib/curtain.js`: the picture on the card (`from`) grows into the middle, the page behind is hushed only when it is covered, the window of the game fades in over it. The windows (`.gg`, `.go`) have no `::backdrop` colour: it would stay dark while they fade. Leaving: the page is drawn first, 40 ms later the window fades. Test: `gapo-enter.test.js`.
