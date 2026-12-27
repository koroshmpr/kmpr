# Visitor accounts + friends

Files: `inc/accounts.php` (accounts, sync, linking, REST, /account/ route, header button, assets),
`inc/accounts-friends.php` (friends), `inc/accounts-invites.php` (invitations), `inc/accounts-push.php` (Web Push), `template-parts/account/page.php`, `javascript/account/{index,sync,ui,friends,doors,invites,push,toast}.js`
→ `public/js/account.js` (`npm run production:account`); styles `tailwind/custom/account.css`, part of `style.css`.
Hooks into shared code (small edits): `do_action('kmpr_account_button', 'site'|'games')` in the two headers (button rendered only for 'games' — owner's choice),
`kmpr:profile-reload` listener in `games/lib/store.js`, «ورود / ثبت‌نام» line in the `pwa.js` nickname dialog.
QC: `tools/accounts-qc/test.cjs`.

## Switches (تنظیمات سایت › حساب کاربران)
- `acct_on` master (default off). Off → no button/script, `/account/` 404, `kmpr/v1/account/*` not registered (404), games stay anonymous.
- `acct_notify_signup` Telegram to the owner on sign-up · `acct_session_days` "remember me" length (60) · `friends_on`.

## Data model
- WP user, role `subscriber`, meta `kmpr_acct` (marks a visitor account; only these get the visitor policies).
  Sign-up (2026-12-03) = name + e-mail + password only; random internal `user_login` (`p…`), login by e-mail
  (old accounts: mobile/username still work). E-mail never changes (can only be ADDED to an old account without one);
  name and password are editable. Passwords: 6–128 chars, not in a short common list; Persian/Arabic digits are
  normalised to Latin before hashing/checking (`kmpr_acct_pw_norm`, old hashes upgraded on first login).
- One site user = one player, **owner/editors included**: any WP user may sign in through the account form, all
  account endpoints accept any logged-in user (visitor-only policies — session length, wp-admin lock-out — unchanged),
  and the first logged-in game request links the device uuid as `kmpr_pid` (`rest_request_before_callbacks`).
- Duplicates: `kmpr_players_unify_users()` folds every user's player ids into one (runs once on admin_init, option
  `kmpr_players_unified`; button «یکی کردن بازیکن‌های هر حساب» re-runs it). Players screen bulk «ادغام» =
  `kmpr_players_merge()` (refuses ids of different users). Anonymous merges go to option `kmpr_player_merged`
  {old→new}; anonymous requests with an old/aliased id are rewritten to the merged player. Players screen views:
  played (default) · members · guests · idle (0 plays) · all.
- `kmpr_pid` = the account's canonical arcade player uuid (the first device's uuid → its leaderboard rows stay).
- `kmpr_acct_data` = ONE JSON per user (≤ 64 KB): `{v, games:{engine:{best,plays,time,ach[],last,at}}, kv:{localStorage key: string}, avatar}`.
  User meta (not a table): read once per page for the logged-in user only, written at most every few seconds,
  no cross-user queries → a custom table buys nothing. Synced kv keys: `kmpr_lessons_done` + prefix `kmpr_kr_`
  + the progress of single games and the secret games (list and rules: `kmpr_acct_sync_keys()`; add a new game's key there).
  A plain number or a list goes to `keys`; a saved object goes to `rules` (`only`, `pos`, `groups`): star rows, today's
  state and settings must not run through max/union. Test: `tools/accounts-qc/sync-rules.cjs`.
- Option `kmpr_acct_alias` {old device uuid → user id} (non-autoload).

## Merge rules (same in PHP `kmpr_acct_merge` and JS `sync.js`)
Numbers = max, lists = union, maps = per key, booleans = or, opaque strings = server wins. Best/plays/time = max,
achievements = union, story progress/stars = furthest, nickname = account display name. Commutative → any order of
syncs on any device converges; nothing is ever lowered.

## Linking a device (login / sign-up / changed device id)
`kmpr_acct_link()`: device uuid ≠ account uuid and not owned by another account → scores rows re-keyed
(best = GREATEST, plays summed), players row (XP/W/L/D summed), `_s_player` of subscription requests re-pointed,
alias recorded. Subscription: filter `pre_update_option_kmpr_sub_members` re-keys any aliased uuid on every write,
adding the remaining time of both (also catches a Zarinpal payment that completes after linking). A uuid owned by
another account is never moved.

## Sync flow (local first)
Logged-in page → inline `window.kmprAccount.data` (server copy) is merged into localStorage by account.js (in `<head>`,
defer → runs before the games module), profile id/nickname set to the account's. Changes: `Storage.setItem` hook on
synced keys → debounced POST `/account/sync` (4 s), `kmpr:game-over` (1.2 s), keepalive flush on hide/pagehide, pull on
return to tab. Server merges and returns the merged copy. Offline → nothing breaks, next sync catches up.
Logged-in game REST calls (`/games/*`, `/arcade/*`) get `player_id`/`nickname` forced to the account's → one account =
one leaderboard player. Log-out wipes the synced keys on the device. Expired session → device keeps its copy as a new
anonymous uuid.

## «یک نفر، یک بازیکن» (2026-12-28)
Owner's decision: no forced sign-in, no automatic merging by name (two people can both be «علی»). Instead a name has one holder, and joining devices is easy.
- **Names** (`inc/player-names.php`): column `name_key` of the players table (normalised spelling, UNIQUE, NULL = holds none) + `name_base` (without the number at its end, for the panel). Only `games/profile`, `account/profile` and sign-up change a name; a taken one → 409 `name_taken` + `suggest[3]`. Every other call of `/games/*`, `/arcade/*` acts under the held name (filter, priority 11 after accounts.php); without one the browser's name is claimed, a taken one becomes «علی ۲». The heartbeat answers `name: {now, taken}` when the browser believes something else → `javascript/games/lib/identity.js` (`claimName`, `askName`, `nameNews`). Guests let go of a name after 60 days, members never. A form that changes a name must call `claimName()`/`online.profile()`; `store.set('nickname')` alone is undone by the next heartbeat.
- **Connect by code** (`inc/player-link.php`, `javascript/account/link.js`, `qr.js`): `link/new` → 8 digits + token (10 min, once), `link/look` (who is it), `link/join`, `link/state`. Whoever shows gives, whoever types receives, never the other way (a link sent by somebody must not open your account). A guest who shows becomes a *light* account (`kmpr_acct_light`: no e-mail, no password, session 400 days); a light account that types a code goes into the other one (`kmpr_link_fold`); one with e-mail is refused with «برعکس». Accounts with rights on the site: never. `account/secure` gives a light account e-mail + password (sign-up and sign-in from a light account do the same / fold it in).
- **Hand-over**: `?carry=TOKEN` (7 days, once) in the address that leaves Instagram's browser and in the start address of the iPhone app (`/games/manifest.webmanifest?carry=`). Always a question first. The last one is untested on a real iPhone; the way out there is «کد دارم» in the name dialog.
- **Cookie `kmpr_dev`** (HttpOnly, path of the REST API, signed player id): Safari deletes localStorage after seven days without a visit. `account/device` gives a guest their player back and opens a light account's session. The player id is a guest's only key and stays one for light accounts; with an e-mail address it opens nothing.
- **Sessions** of visitors begin again after a quarter of their time (same token), so whoever keeps coming is never thrown out.
- **Panel**: players › broom › «اسم‌های تکراری» (`players/twins`, `players/merge`). The plain list leaves out guests who never played (kinds «فقط سر زده», «همه»).
- Tests in tools/accounts-qc: `sh wp.sh "$(cat identity-rules.php)"`, `identity.test.cjs [size] [code,carry,back]`, `qr.test.cjs`, `safari.swift`.

## Security
- Passwords: WP core hashing (bcrypt in WP ≥ 6.8), policy 8–128 chars + weak list; rehash on login when needed.
- CSRF: every account call needs header `X-KMPR-Acct: 1` (forces CORS preflight) + same-host Origin/Referer;
  logged-in calls additionally need the `wp_rest` nonce (stale nonce → refreshed via core `admin-ajax.php?action=rest-nonce`).
- Brute force: login 6 fails / 15 min per account and 20 / 15 min per IP (checked BEFORE the password), register 5/h/IP,
  reset 5/h/IP + 3/h/account, reset-confirm 20/h/IP, password change 6/15 min. IP = REMOTE_ADDR only (behind a CDN set
  the real IP at the web-server level).
- No enumeration: same message + same hashing cost for unknown users; reset always answers the same. Registration with a
  taken identifier returns a neutral message (rate-limited) — full protection would need e-mail/SMS verification.
- Honeypot `website`; visitor accounts can't log in as/with privileged users (owner/editors get the generic error and
  keep wp-login); visitors are redirected out of wp-admin (admin-ajax allowed), admin bar hidden;
  `auth_cookie_expiration` changed only for visitor accounts (remember → N days, else 2 days). Cookies = WP core (HttpOnly, Secure on https).
- «پروفایل من» (`/games/me/settings/`, inc/games-me.php) shows the e-mail, links to the password form (`/account/#ka-sec-t`) and signs out through `window.kmprAccounts.logout(to)`; the friends panel (`[data-friends-root]`) stands on `/games/me/friends/` too and loads when it is seen: online friends first, eight of them until «همهٔ دوستان», «دوباره» when it could not load. A `data-*` attribute without a value is `''` in `dataset`: test it with `!== undefined`.
- Password change/reset destroys all sessions. `/account/` is noindex + no-cache.

## REST (`kmpr/v1/account/…`)
`POST register {name, login, email?, password, pid, data}` · `POST login {login, password, remember, pid, data}` ·
`POST logout` · `GET me` · `POST sync {pid, data}` · `POST profile {name} | {email, password}` · `POST password {current, password}` ·
`POST device {pid?}` · `POST link/new {pid, data, carry?}` · `POST link/look | link/join {code | token, pid, data}` · `POST link/state {token}` · `POST secure {email, password}` ·
`POST reset/request {login}` (e-mail via `wp_mail`; action `kmpr_acct_reset_sent($uid, $url)` for a future SMS) · `POST reset/confirm {u, key, password}`.
Friends: `GET friends` · `POST friends/request {handle|code|player}` · `POST friends/who {players[]}` (guests too) · `friends/seen {players[]}` · `friends/respond {id, accept}` · `friends/remove {id}` ·
`friends/block {id, unblock?}` · `friends/settings {handle?, findable?, new_link?}` · `friends/invite {to[], game, code?}` · `friends/invite/dismiss {code}` ·
`friends/invite/ack {inv, s: got|coming|no}` (public: the number is the key) · `GET friends/invite/about?inv=&code=` · `GET friends/push` · `friends/push/device {sub}` · `friends/push/forget {endpoint}` · `friends/push/settings {on?, quiet?, tz?, mute?, muted?}`.

Name in games: `kmpr_acct_game_name($uid)`; users who can manage the site keep a separate nickname in user meta `kmpr_game_nick`, so changing it never touches their display name.

## Friends
User meta: `kmpr_friends` [ids], `kmpr_freq_in`/`kmpr_freq_out` {id: time}, `kmpr_blocked` [ids] (caps: 200 friends,
50 pending), public `kmpr_handle` (auto `player123456`, changeable), private share code `kmpr_fcode`
(`/games/me/friends/?add=CODE`; a guest is sent on to `/account/?add=CODE`, which also stays valid; works when not findable; «لینک تازه» revokes). `kmpr_findable=0` hides from handle search.
Emails/phones/logins never leave the server. A block is never revealed (request looks "sent").
Online status = presence transient of `inc/games-lobby.php` (friend's account pid hash). Invites: transient
`kmpr_finv_{uid}` (15 min, ≤ 10) delivered on the presence heartbeat response (`friends`, `invites`, `friendReqs` added by
`rest_post_dispatch`) and polled every 30 s on /account/. «دعوت به بازی» without a room = intent transient
(10 min) fulfilled when the inviter's next `POST /games/rooms` for that game succeeds.

People in answers: `id` / `player` / `from` = the public id of the lists (`kmpr_acct_public_id()`, 10 hex), never the number of the user;
the calls take the same (`kmpr_fr_who()`; `kmpr_fr_by_public()` finds the member). The owner's account is a member like any other.
A full list is never cut: my own full list (200 friends, 50 unanswered) is said plainly, the other side's only as «الان نمی‌شود».
Whoever is blocked gets the answer and the «در انتظار قبول» row of a normal request; unblocking clears it. `kmpr_findable=0` = no button and 404, except for somebody they asked themselves.

### «دوست شویم» wherever players meet (2026-12-25)
A page leaves a place: `friendSlot(publicId, { name, mini, named, member })` from `javascript/games/lib/friend-button.js` returns HTML that stays
empty until `friends/who` answers (`add` → «دوست شویم», `sent`, `asked` → «قبول دوستی», `friends`; missing = no account, not findable, myself). Accounts or friends off → ''.
Logic, states and taps: `javascript/account/doors.js`; styles `.ka-fs/.ka-fb` in account.css. Nothing to wire: draw the slot again as often as you like.
- In use: ranks.js (boards), hub.js (online list), lib/lobby-chat.js (menu of a message), lib/match.js (bar of a match for members, end of a match and `tableResult()` = every table, through `friendRow(view)`), engines/rafigh.js (own end screen).
- Guest: the sign-up window with one line why; the wish waits in sessionStorage `ka_want_friend` (20 min) and goes out after signing in; closing the window drops it.
- News on the heartbeat: `friendReqs` (number → badge `.ka-freq` on the profile button, the dock and the friends tab), `friendAsks` (newest five → one toast each, once per device, localStorage `ka_asked`), `friendNews` (who accepted, meta `kmpr_fr_news`, until `friends/seen`). No toast while a game is running.
- «دیروز اینجا بود» = `last_seen_at` of the players table, friends only.
- Tests: `tools/game-qc/new-games/friends.test.js [p360|d1280]` (three members, a guest; accounts on only for its own cookie through a temporary mu-plugin), rules `friends-rules.php` after `friends-seed.php`.

### «دعوت به بازی» and its notification (2026-12-25)
- Places: friends tab (`data-inv` → which game?), online list of the lobby (`friendSlot(…, { play: true })`), waiting room of every room game and table (`inviteSlot(view)` in lib/friend-button.js, drawn by `inviteBox()` of lib/match.js: a new game gets it for nothing), end of a match when the friend has left (`again`, through `friendRow(view)`). Friends only. The share link always stays beside it.
- One invitation = transient `kmpr_fi_{32 hex}` (12 h), the number stands in the link: `?room=CODE&by=N&inv=…` (`by` = whose partner, inc/games-chairs.php). States `sent → got → coming | no`; the inviter's poll of the room carries them with `?inv=1` (asked only while somebody is invited) → event `kmpr:invite-state`.
- One sound per friend in 3 minutes (`KMPR_INVITE_GAP`): a new room within that time moves the same invitation there; whoever came to the last one can be invited again at once. Muted, switched off, quiet hours, no device: the inviter always sees «فرستاده شد», never the reason.
- «یک دست دیگر», «تو دعوتش کن», «کدام بازی؟» = `kmprFriends.start(friendId, gameId)`: the server keeps the wish, then the event `kmpr:room-wanted` (cancelable; lib/match.js opens a room in place) or the page of the game with `?create=1`.
- Tapped too late: the join fails → `kmprFriends.missed(code)` → the room where the friend waits now, else the page «تو دعوتش کن».
- Robot meanwhile: `robotMeanwhile()` in lib/match.js; a table calls `ui.meanwhile({ type: 'ai', … })` and comes back as soon as a second person sits there. The strip says «دارد می‌آید» / «الان نمی‌تواند».
- Question for the permission: `offerPush()` after the first friend or invitation, one own line (localStorage `ka_push`), never on arrival. Whoever leaves it off is asked again by `remind()`: from the second day on, then after 7, 14 and every 30 days, once a day at most, after ten quiet seconds, never during a game; not at all when invitations are switched off. A request from the lobby (`kmpr_ask_push`) also goes out as a notification when its member left the tab more than 30 s ago. iPhone outside of the installed app → the guide (`kmpr:install-guide`, pwa.js). Settings: `[data-inv-set]` in me.php, user meta `kmpr_inv_set` { off, quiet, tz, mute }.
- Web Push: VAPID pair in option `kmpr_push_keys` (made on first use, not autoloaded, never print or commit it; deleting it makes every device subscribe again on its next visit), devices in `{prefix}kmpr_push_subs` (6 per member; gone on 404/410, five refusals, signing out there, a new password, 180 days). Only https addresses of the browsers' own services (`kmpr_push_endpoint_ok`). Sent after the answer (`fastcgi_finish_request` / LiteSpeed, else a cron event). Payload `{ n, g, u }` = nickname, game, way in: nothing else belongs there. Counters for the owner: «حساب کاربران» in the settings (does the host reach Google / Mozilla / Apple?).
- Worker: `public/js/arcade-sw.js` (`push`, `notificationclick`). A page in front of the player says it itself (`kmpr-invite`), an idle tab is used again (`kmpr-free`). The owner's panel has its own worker.
- Tests (tools/game-qc/new-games): `push-crypto.test.js` (vector of RFC 8291, decryption in Node), `invites-rules.test.js` (server, with a fake push service), `invites.test.js [p360|p390|d1280] [me,play,table,ios]`. The fake address needs the constant `KMPR_PUSH_TEST` and localhost. Not together with friends.test.js: same accounts.

### Search, guests, «درخواست بازی» in the lobby (2026-12-27)
- `friends/find {q}`: nickname or @handle (Persian / Arabic letters alike), members who are findable and everybody who is here now; public, rate limited, never e-mail or login. Field: any `[data-friend-find]` (`javascript/account/find.js`; lobby, friends tab).
- A friend request to a guest (`kmpr_gfr_{pub}`, 14 days) is told on the heartbeat (`guestAsks`); accepting = sign-up, and `kmpr_acct_linked` turns it into friendship.
- «درخواست بازی» to anybody who is here, no account needed (`inc/games-asks.php`, `javascript/games/lib/ask.js`): `games/ask {player_id, to, game}` → the asker's next room for that game becomes the request (5 min) → `games/ask/answer` «coming | no»; `games/ask/open` = «هر کسی بیاید», the room goes public. After a «no» ten minutes of peace, 45 s between two requests to the same person. Blocked, muted, away: the asker only sees «فرستاده شد». Between friends the same button sends an invitation (above).
- Presence is read and written under `GET_LOCK('kmpr_presence')`: without it people who beat at the same moment lost each other.
- Tests: `asks.test.js [p360|p390|d1280] [play,open,search,guest,rules]`. Not together with friends / invites tests: same accounts.

### JS API for games (e.g. the draw-and-guess game)
```js
window.kmprFriends.available            // logged-in visitor + friends on
await window.kmprFriends.invite(game, roomCode)   // game = post id or engine slug; opens the list of friends with their states
window.dispatchEvent(new CustomEvent('kmpr:friends-invite', { detail: { game, code } })) // same, fire-and-forget
window.kmprFriends.open()               // /games/me/friends/ (or login sheet when anonymous)
window.kmprAccounts.open('login'|'register') // auth sheet; any element with [data-acct-open] does the same
```
Built-in rooms (6-char code in the rooms table) are validated (inviter must be a player of the room); other codes
(4–12 chars) are accepted from friends only, rate-limited. Invite URL = game permalink `?room=CODE`.
Online-capable games for the picker = engines in `kmpr_game_room_handlers()` (filter `kmpr_friends_invite_engines`).
