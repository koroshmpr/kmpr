#!/bin/sh
# Small copies (480 px wide) of the posters and screenshots for the small tiles: `srcset` of kmpr_game_srcset() in inc/games.php.
# A tile is 160 px wide on a phone, the full picture 800. Run it again after a poster or screenshot changed (render.js --final does it).
#   sh tools/posters/small.sh [slug]
D="$(cd "$(dirname "$0")/../../themes/kmpr/public/images/arcade" && pwd)"
for k in posters shots; do
	mkdir -p "$D/small/$k"
	for f in "$D/$k"/${1:-*}.webp; do
		[ -f "$f" ] || continue
		n=$(basename "$f" .webp)
		case "$n" in *-wide) continue ;; esac
		cwebp -quiet -q 80 -m 6 -sharp_yuv -resize 480 0 "$f" -o "$D/small/$k/$n.webp" || echo "failed: $n"
	done
done
du -sh "$D/posters" "$D/shots" "$D/small"
