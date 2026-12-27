# Owner panel (`/panel/`) — speed and movement

- `api.js` remembers the answers of GET requests for 10 minutes; any write empties the memory. A screen opened again is drawn from memory at once, then the server is asked and the screen is redrawn only when its answer changed and the owner has not started working on it.
- Every screen in `screens/` exports `first()` = the requests it starts with (same path and query as `render` uses). The main tabs are fetched ahead when the panel stands still, the others when a finger or the mouse goes to their link. The numbers of «خانه» come with the page (`boot.pre`, `inc/owner-panel/router.php`).
- Every screen gets its own `<main id="op-view">`; never keep a reference to an older one.
- Moving: phones slide both screens side by side (300 ms), from 1024px on a short step (220 ms), nothing with reduced motion. `.op-main` needs `overflow-x: clip`; without it the screen coming from the left widens the page and lands on top of the old one.
- Server (`inc/owner-panel/rest.php`): lists load posts, meta and pictures in one go; no query per row.
- Check (one size after the other, both sign in): `tools/site-qc/panel.test.js <p390|d1280>`.
