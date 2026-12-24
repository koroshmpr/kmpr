/**
 * Records the tracks of «بادیگارد بیبو» (javascript/games/secret/tracks.js) into public/audio/bibo/*.m4a and writes
 * secret/playlist.js. Needs Chrome and ffmpeg.   node render.js [1 2 … 8]   (NODE_PATH=../korosh-qc/node_modules)
 * A file is: 0.2 s of the end of the loop, the loop, 0.4 s of its beginning again, so the seam is never heard.
 * Prints loudness, true peak and the energy above 5 kHz (harshness) of every recording.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const pp = require('puppeteer-core');
const THEME = path.join(__dirname, '../../themes/kmpr'), OUT = path.join(THEME, 'public/audio/bibo'), TMP = path.join(require('os').tmpdir(), 'bibo-music');
const HEAD = 0.2, TAIL = 0.4, LUFS = -16, SOFT = -20, SR = 44100;
const sh = (c) => { const r = spawnSync('sh', ['-c', c], { maxBuffer: 1e8 }); return r.stdout.toString() + r.stderr.toString(); };
(async () => {
	fs.mkdirSync(OUT, { recursive: true });
	fs.mkdirSync(TMP, { recursive: true });
	fs.writeFileSync(path.join(TMP, 'in.js'), `export { band } from '${THEME}/javascript/games/lib/hub-music.js';\nexport { TRACKS } from '${THEME}/javascript/games/secret/tracks.js';`);
	const e = spawnSync('npx', ['esbuild', path.join(TMP, 'in.js'), '--bundle', '--format=iife', '--global-name=M', `--outfile=${TMP}/all.js`, '--log-level=error'], { cwd: THEME });
	if (e.status) throw new Error(e.stderr.toString());
	const b = await pp.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', protocolTimeout: 600000 });
	const page = await b.newPage();
	page.on('pageerror', (x) => console.log(x.message));
	await page.addScriptTag({ path: path.join(TMP, 'all.js') });
	const meta = await page.evaluate(() => M.TRACKS.map((t) => ({ bpm: t.bpm, beats: t.bars * 4, key: t.key, plus: !!t.plus })));
	const want = process.argv.slice(2).map(Number);
	for (let k = 0; k < meta.length; k++) {
		if (want.length && !want.includes(k + 1)) continue;
		let trim = 0;
		for (const plus of meta[k].plus ? [false, true] : [false]) {
			// eight bars at a time (with a bar before and after them), so the browser never holds too many notes
			const b64 = await page.evaluate(async (k, plus, HEAD, TAIL, SR) => {
				let sd = 777 + k; Math.random = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
				const T = M.TRACKS[k], N = T.bars * 16, st = 60 / T.bpm / 4, loop = N * st, out = new Float32Array(Math.round((HEAD + loop + TAIL) * SR) * 2);
				for (let a = -16; a < N + 16; a += 128) {
					const from = a, to = Math.min(N + 16, a + 128), len = (to - from) * st + 2.4, ac = new OfflineAudioContext(2, Math.ceil(len * SR), SR);
					const bus = ac.createDynamicsCompressor(); // glue, and nothing jumps out
					bus.threshold.value = -9; bus.ratio.value = 4; bus.attack.value = 0.004; bus.release.value = 0.12;
					bus.connect(ac.destination);
					const pump = ac.createGain();
					pump.connect(bus);
					const parts = plus ? [M.band(ac, pump, { bpm: T.bpm, play: T.plus })] : [M.band(ac, pump, { bpm: T.bpm, play: T.music }), M.band(ac, bus, { bpm: T.bpm, play: T.drums })];
					parts.forEach((p, i) => { p.master.gain.value = i ? 0.62 : 0.8; });
					for (let s = from; s < to; s++) {
						const n = ((s % N) + N) % N, t = 0.02 + (s - from) * st;
						if (T.pump(Math.floor(n / 16)).includes(n % 16)) { pump.gain.setValueAtTime(plus ? 0.5 : 0.42, t); pump.gain.linearRampToValueAtTime(1, t + st * 2.6); }
						parts.forEach((p) => p.play(n, t));
					}
					const r = await ac.startRendering(), off = Math.round((HEAD + from * st - 0.02) * SR);
					for (let c = 0; c < 2; c++) { const d = r.getChannelData(c); for (let i = 0; i < d.length; i++) { const j = (off + i) * 2 + c; if (off + i >= 0 && j < out.length) out[j] += d[i]; } }
				}
				let s = ''; const u = new Uint8Array(out.buffer);
				for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
				return btoa(s);
			}, k, plus, HEAD, TAIL, SR);
			const raw = path.join(TMP, 'x.raw'), IN = `-f f32le -ar ${SR} -ac 2 -i ${raw}`, name = `${k + 1}${plus ? '-plus' : ''}`, file = path.join(OUT, name + '.m4a');
			fs.writeFileSync(raw, Buffer.from(b64, 'base64'));
			const loud = (i) => { const t = sh(`ffmpeg -hide_banner -nostats ${i} -af ebur128=peak=true -f null -`).split('Summary').pop(); return [+/I:\s+(-?[\d.]+)/.exec(t)[1], +/Peak:\s+(-?[\d.]+)/.exec(t)[1], +/LRA:\s+([\d.]+)/.exec(t)[1]]; };
			if (!plus) trim = (meta[k].plus ? LUFS : SOFT) - loud(IN)[0]; // the extra layer keeps its place beside the track
			sh(`ffmpeg -v error -y ${IN} -af "volume=${trim}dB,alimiter=limit=0.8:level=false" -c:a aac_at -b:a ${plus ? '32k -ac 1' : '72k'} -movflags +faststart "${file}"`);
			const I = `-i "${file}"`, [i, p, r] = loud(I), mean = (f) => +/mean_volume: (-?[\d.]+)/.exec(sh(`ffmpeg -hide_banner -nostats ${I} -af "${f}volumedetect" -f null -`))[1];
			console.log(name.padEnd(7), `${meta[k].bpm} bpm`, meta[k].key.padEnd(9), `LUFS ${i}  true peak ${p} dB  range ${r}  above 5 kHz ${(mean('highpass=f=5000,highpass=f=5000,') - mean('')).toFixed(1)} dB  ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
		}
	}
	const LIST = path.join(THEME, 'javascript/games/secret/playlist.js'), was = fs.existsSync(LIST) && /VER = (\d+)/.exec(fs.readFileSync(LIST, 'utf8'));
	const ver = was && want.length && want.every((k) => k > meta.filter((q) => q.plus).length) ? was[1] : Math.floor(Date.now() / 60000) % 1000000; // a new song leaves the address of the old ones alone
	fs.writeFileSync(LIST, `/** Written by tools/bibo-music/render.js from tracks.js: files are public/audio/bibo/<number>.m4a and <number>-plus.m4a. */\nexport const HEAD = ${HEAD}; // seconds before the first beat\nexport const VER = ${ver};\nexport const SONGS = ${JSON.stringify(meta.map(({ bpm, beats, plus }) => ({ bpm, beats, plus })))};\nexport const ENDLESS = 5;\nexport const DREAM = 6;\nexport const VERSUS = 7;\n`);
	b.process().kill('SIGKILL');
	process.exit();
})().catch((x) => { console.error(x); process.exit(1); });
