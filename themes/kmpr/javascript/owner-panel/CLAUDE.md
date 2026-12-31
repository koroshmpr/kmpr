# Owner panel (`/panel/`) — speed and movement

- `api.js` remembers the answers of GET requests for 10 minutes; any write empties the memory. A screen opened again is drawn from memory at once, then the server is asked and the screen is redrawn only when its answer changed and the owner has not started working on it.
- Every screen in `screens/` exports `first()` = the requests it starts with (same path and query as `render` uses). The main tabs are fetched ahead when the panel stands still, the others when a finger or the mouse goes to their link. The numbers of «خانه» come with the page (`boot.pre`, `inc/owner-panel/router.php`).
- Every screen gets its own `<main id="op-view">`; never keep a reference to an older one.
- Moving: phones slide both screens side by side (300 ms), from 1024px on a short step (220 ms), nothing with reduced motion. `.op-main` needs `overflow-x: clip`; without it the screen coming from the left widens the page and lands on top of the old one.
- Server (`inc/owner-panel/rest.php`): lists load posts, meta and pictures in one go; no query per row.
- Check (one size after the other, both sign in): `tools/site-qc/panel.test.js <p390|d1280>`.

# News on the owner's devices
- `kmpr_owner_news($kind, $title, $text, $path, $about)` (`inc/owner-panel/notices.php`) is the one place that tells the owner something. Whoever adds a new message for the owner calls it before looking for a Telegram token; it works without a bot. `$path` opens the very item (`requests/12/`).
- Kinds and their switches: `kmpr_news_kinds()`, option `kmpr_panel_news`, card «اعلان‌های پنل» in the settings (`screens/news-card.js`). Feedback, comments and accounts are gathered into one line that rings once in 10 minutes. A report comes every morning at 9.
- Devices are rows of the players' push table with `place = 'panel'`; players' invitations never go there and the other way round. A device counts while its trusted device or session exists (`kmpr_news_alive`).
- `sw.js` shows the notice and tells an open panel (`news()` in `index.js`): the numbers and the screen it is about are refreshed in place, unless the owner is working there. With news on, the numbers are asked every 5 minutes instead of every minute.
- «تلگرام هم بیاید» off: `kmpr_tg_send()` and the feedback bots stay silent, but only while a device is really reached.
- Checks: `tools/site-qc/panel-news.test.js <p390|d1280>`; the numbers against the database: `sh tools/accounts-qc/wp.sh "$(cat tools/site-qc/panel-numbers.test.php)"`.
