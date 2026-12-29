# Card posters for the game center

Every game card shows a poster (`themes/kmpr/public/images/arcade/posters/<slug>.webp`, 800×500) instead of a bare
screenshot. A poster = colour field + pattern + the gameplay screenshot (tilted frame or full bleed) + icon sticker +
big title. Screenshots stay in `arcade/shots/` (game page, hub hero).

```
POSTER_OUT=/some/tmp node render.js <slug>…      # preview PNGs, prints NOTE lines
node render.js --final --all                       # previews + the .webp files in the theme
```

`games.json` / `icons.json` are dumped from WordPress (slug, title, engine, accent, tagline; icon SVG per engine).
A new game: add it to both, write `cfg/<slug>.json`, render with `--final`.

## cfg/<slug>.json (all keys optional)

| key | default | meaning |
| --- | --- | --- |
| `layout` | `tilt` | `tilt` = screenshot in a tilted frame on a colour field; `bleed` = screenshot fills the poster, dark side behind the text |
| `a`, `b` | game accent, darker `a` | background gradient, top-left `a` → bottom-right `b` (in `bleed`: `b` is the shade colour behind the text) |
| `ink` | `#16120f` | title and tagline colour |
| `shadow` | none | hard 4px title shadow colour (use with light ink) |
| `hl` | `#ffffff` | small bar under the title |
| `pattern`, `patA` | `dots`, 10 | `dots` `rays` `grid` `rings` `stripes` `none`; strength in % |
| `title`, `size`, `tw` | game title, 84, 47 | title text (`\n` = line break), font size px, text column width in % |
| `tag`, `tagSize` | none, 25 | short tagline under the title |
| `align` | `right` | `right` (bottom right) or `center` (bottom centre) |
| `icon`, `ghost` | true, false | icon sticker above the title; huge faint icon in the background |
| `shot` | `auto` | `auto` (wide when it exists) `card` `wide` |
| `picture` | none | a picture from `figures/` in place of the screenshot (`figures/style.webp` is drawn by `art-style.mjs`) |
| `focus`, `zoom` | `[50,50]`, 1 | part of the screenshot that shows: object-position in %, scale |
| `art` | `{x:-8,y:24,w:56,rot:-7,ar:1.6}` | tilt frame: left, top, width in % of the poster, rotation in deg, aspect ratio |
| `figure` | none | a cut-out (transparent PNG in `figures/`) in front of the frame: `{src,x,w,y,rot}`, left and width in %, `y` = distance from the bottom in % |
| `shade` | 100 | `bleed`: strength of the dark side, % |

The site puts one badge on the card (top left: «آنلاین», «جدید» or the play count): keep text out of the top 100px.

In the `tilt` layout the renderer keeps the title off the frame by itself: letters down to 80% of `size`, then the frame moves
left. A NOTE line says what it changed; «STILL OVER» means the cfg needs work.

After a new or changed screenshot in `arcade/shots/`: `sh tools/posters/blur.sh [slug]` makes the small blurred copy that stands behind the start card,
and `sh tools/posters/small.sh [slug]` the 480 px copy for small tiles (posters too; `render.js --final` does that by itself).
