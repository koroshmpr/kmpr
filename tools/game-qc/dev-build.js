/**
 * Private per-game build for QC while other people/agents edit the theme: bundles ONE engine (others are stubs)
 * + the current CSS into a scratch folder and serves it to a puppeteer page instead of public/js/games + style.css.
 * Nothing in public/ is touched.
 *
 *   const { build, attach } = require('./dev-build');
 *   const b = await build('snake');      // { js, css }
 *   await attach(page, b);               // before page.goto()
 *
 * Shell/lib/catalog come from the frozen copy in $QC_BASE when set (so a half-edited shell never breaks an
 * engine test); QC_LIVE=1 forces the live files.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const THEME = path.resolve(__dirname, '../../themes/kmpr');
const LIVE = path.join(THEME, 'javascript/games');
const esbuild = require(path.join(THEME, 'node_modules/esbuild'));

async function build(engine) {
	const dir = fs.mkdtempSync(path.join(process.env.QC_TMP || os.tmpdir(), `qc-${engine}-`));
	const base = !process.env.QC_LIVE && process.env.QC_BASE ? process.env.QC_BASE : LIVE;
	const src = path.join(dir, 'src');
	fs.cpSync(base, src, { recursive: true });
	for (const f of fs.readdirSync(path.join(LIVE, '..')).filter((x) => x.endsWith('.js'))) fs.copyFileSync(path.join(LIVE, '..', f), path.join(dir, f)); // pwa.js imports ../fresh.js
	fs.rmSync(path.join(src, 'engines'), { recursive: true, force: true });
	fs.cpSync(path.join(LIVE, 'engines'), path.join(src, 'engines'), { recursive: true });
	const catalogOnly = {
		name: 'one-engine',
		setup(b) {
			b.onResolve({ filter: /^\.\/engines\/[a-z0-9-]+\.js$/ }, (a) => {
				if (!a.importer.endsWith('catalog.js') || a.path === `./engines/${engine}.js`) return null;
				return { path: a.path, namespace: 'stub' };
			});
			b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export function mount(){return{start(){},pause(){},resume(){},destroy(){}}}' }));
		},
	};
	const js = path.join(dir, 'js');
	const r = await esbuild.build({ entryPoints: [path.join(src, 'index.js')], target: 'es2020', bundle: true, format: 'esm', charset: 'utf8', splitting: true, minify: true, loader: { '.webp': 'dataurl' }, chunkNames: 'chunks/[name]-[hash]', outdir: js, plugins: [catalogOnly], metafile: true, logLevel: 'silent' });
	const chunk = Object.entries(r.metafile.outputs).find(([f, o]) => o.entryPoint && o.entryPoint.endsWith(`engines/${engine}.js`));
	const css = path.join(dir, 'style.css');
	await require(path.join(THEME, 'games-css.js')).build(path.join(dir, 'css'), false);
	const done = await require('./slots')('css', 1, 45000);
	for (let i = 0; ; i++) {
		const err = await new Promise((ok) => execFile('npx', ['postcss', './tailwind.css', '-o', css], { cwd: THEME, env: { ...process.env, NODE_ENV: 'production' } }, (e, so, se) => ok(e ? se || e.message : null)));
		if (!err) break;
		if (i >= 4) throw new Error('CSS build failed: ' + String(err).slice(0, 600));
		await new Promise((ok) => setTimeout(ok, 3000)); // someone else may be mid-edit
	}
	done();
	return { dir, js, css, bytes: chunk ? chunk[1].bytes : 0 };
}

async function attach(page, b) {
	await page.setBypassServiceWorker(true).catch(() => {});
	await page.setCacheEnabled(false);
	await page.setRequestInterception(true);
	page.on('request', (rq) => {
		const u = rq.url().split('?')[0];
		const m = u.match(/\/public\/js\/games\/(.+)$/);
		const send = (f, type) => rq.respond({ status: 200, contentType: type, headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) });
		if (m) {
			const f = path.join(b.js, m[1]);
			return fs.existsSync(f) ? send(f, 'text/javascript') : rq.respond({ status: 200, contentType: 'text/javascript', body: '' });
		}
		if (/\/public\/css\/style\.css$/.test(u)) return send(b.css, 'text/css');
		const g = u.match(/\/public\/css\/(games(?:\/[\w-]+)?\.css)$/);
		if (g && fs.existsSync(path.join(b.dir, 'css', g[1]))) return send(path.join(b.dir, 'css', g[1]), 'text/css');
		return rq.continue();
	});
}
module.exports = { build, attach, THEME };
