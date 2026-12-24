/** Drawings of «بیبو علیه تو»: what he strikes with, the three signs of the lanes, and his big face behind the glass. */
export const ARM = {
	slipper: '..KKKK..|.KSSSSK.|KSSSSSSK|KSSnnSSK|KSWWWWSK|KWWWWWWK|KWWnnWWK|KSSnnSSK|KSSSSSSK|.KSSSSK.|.KSSSSK.|KSSSSSSK|KSSSSSSK|.KSSSSK.|..KKKK..',
	swat: '....AA....|....AA....|....AA....|....AA....|....aa....|..KKKKKK..|.KRRRRRRK.|KRKRKRKRKK|KRRRRRRRRK|KRKRKRKRKK|KRRRRRRRRK|KRKRKRKRKK|KRRRRRRRRK|KRKRKRKRKK|.KKKKKKKK.',
	pot: '....KKKK....|...KnnnnK...|.KKKKKKKKKK.|KCWCCCCCCCcK|KCWCCCCCCCcK|KCWCCCCCCCcK|KCWCCCCCCCcK|KCWCCCCCCCcK|KCWCCCCCCCcK|KccccccccccK|KnnnnnnnnnnK|KKKKKKKKKKKK',
	weight: '....KKKK....|...K....K...|...K....K...|..KKKKKKKK..|.KNnNNNNNNK.|.KNnNNNNNNK.|KNnNNWWNNNNK|KNnNWNNWNNNK|KNnNWNNWNNNK|KNnNNWWNNNNK|KNNNNNNNNNNK|KKKKKKKKKKKK',
};
const px = (w, c, d, x = '') => `<svg viewBox="0 0 ${w} ${w}" shape-rendering="crispEdges" aria-hidden="true"><path fill="${c}" d="${d}"/>${x}</svg>`;
/** square, plus, diamond: one shape and one colour a lane (0 left, 1 middle, 2 right) */
export const SHAPE = [px(7, '#38e0c8', 'M0 0h7v7H0z', '<path fill="#05070f" d="M2 2h3v3H2z"/>'), px(7, '#f5a524', 'M2 0h3v2h2v3H5v2H2V5H0V2h2z'), px(7, '#c08cff', 'M3 0h1v1h1v1h1v1h1v1H6v1H5v1H4v1H3V6H2V5H1V4H0V3h1V2h1V1h1z')];
const p = (c, d, k = '') => `<path fill="${c}"${k ? ` class="${k}"` : ''} d="${d}"/>`;
/** All his faces in one drawing (10 × 10); the stylesheet shows the parts of [data-face] and moves the pupils to [data-look]. */
export const head = () => `<svg viewBox="-1 -3 12 13" shape-rendering="crispEdges">
	<g class="is-body">${p('#38e0c8', 'M4 0h2v2H4z')}${p('#ff4d5a', 'M0 2h10v6H0z')}${p('#b3202f', 'M0 8h10v1.2H0z')}</g>
	<g class="is-eyes">${p('#fff', 'M1 3h3v3H1zM6 3h3v3H6z')}<g class="is-pupils">${p('#05070f', 'M1.75 3.75h1.5v1.5h-1.5zM6.75 3.75h1.5v1.5h-1.5z')}</g></g>
	<g class="on-calm">${p('#b3202f', 'M4 7h2v1H4z')}${p('#fff', 'M3 7h1v1H3zM6 7h1v1H6z')}</g>
	<g class="on-lie">${p('#05070f', 'M1 1.9h3v.6H1zM6.4 1h2.9v.6H6.4z')}${p('#ff4d5a', 'M1 3h3v1H1z')}${p('#ff9ea6', 'M.2 6.2h1.4v.7H.2zM8.4 6.2h1.4v.7H8.4z')}${p('#05070f', 'M2.5 7.4h2v.6h-2zM4.5 7h2v1h-2zM6.5 6.4h1.8v1.2H6.5z')}${p('#fff', 'M6.7 6.5h1.2v.6H6.7z')}</g>
	<g class="on-joy">${p('#05070f', 'M1.5 3h2v.6h-2zM1 3.6h.7v1.4H1zM3.3 3.6H4V5h-.7zM6.5 3h2v.6h-2zM6 3.6h.7V5H6zM8.3 3.6H9V5h-.7zM3 6h4v2H3z')}${p('#fff', 'M3.4 6h1v.7h-1zM5.6 6h1v.7h-1z')}</g>
	<g class="on-angry">${p('#05070f', 'M.6 2h1.2v.8H.6zM1.8 2.6H3v.8H1.8zM3 3.2h1.2V4H3zM8.2 2h1.2v.8H8.2zM7 2.6h1.2v.8H7zM5.8 3.2H7V4H5.8zM3 7h4v1H3z')}${p('#fff', 'M3.4 7h.8v1h-.8zM5 7h.8v1H5z')}</g>
	<g class="on-sad">${p('#05070f', 'M1 2.4h1.5v.6H1zM2.5 1.8H4v.6H2.5zM7.5 2.4H9v.6H7.5zM6 1.8h1.5v.6H6zM4 7h2v.6H4zM3.4 7.4H4V8h-.6zM6 7.4h.6V8H6z')}</g>
	<g class="on-mask">${p('#05070f', 'M-1 .2h12v9.3H-1z')}${p('#c9925a', 'M-.6 .6h11.2v8.5H-.6z')}${p('#a8743f', 'M-.6 .6h11.2v1H-.6zM-.6 1.6h.8v7.5h-.8zM8.6 3h.5v4h-.5z')}${p('#05070f', 'M3.6 2.4h2.8v.9H3.6zM6 3.1h.9V5H6zM4.6 4.8H6v.9H4.6zM4.6 6.4h1v1h-1z')}${p('#38e0c8', 'M4-1h2V.6H4z')}</g>
</svg>`;
