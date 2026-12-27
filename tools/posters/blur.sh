#!/bin/sh
# Tiny ready-blurred copies (128 px, about 1 KB) of the game screenshots, for the background behind the start card and the page banner.
# A live CSS blur() on those pictures made scrolling slow in Firefox and inside Instagram. Run it again after a screenshot changed.
#   sh tools/posters/blur.sh [slug]
D="$(cd "$(dirname "$0")/../../themes/kmpr/public/images/arcade" && pwd)"; mkdir -p "$D/blur"
for f in "$D"/shots/${1:-*}.webp; do
	n=$(basename "$f" .webp)
	case "$n" in *-wide) continue ;; esac
	ffmpeg -v error -y -i "$f" -vf "scale=128:-2:flags=area,gblur=sigma=2.4,eq=saturation=1.3" -frames:v 1 -q:v 6 "$D/blur/$n.jpg" </dev/null || echo "failed: $n"
done
ls "$D/blur" | wc -l; du -sh "$D/blur"
