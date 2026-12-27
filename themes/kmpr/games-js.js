/**
 * Builds the Game Center scripts with few requests.
 *
 *   public/js/games/index.js            entry (tiny), imports the core
 *   public/js/games/chunks/core-*.js    everything every games page needs (javascript/games/core.js), in ONE file
 *   public/js/games/chunks/<engine>-*   one game and what it shares with others
 *   public/js/games/files.json          which files a page needs, for <link rel="modulepreload"> and the service worker
 *                                       (inc/games-pwa.php): the browser asks for all of them at once, not one after another
 *
 * esbuild makes one chunk per group of entries that share a module: 30 small files on every page. Each lazily loaded
 * module therefore gets `import core.js` in front, so all core modules belong to the same group, which is one file.
 *
 *   node games-js.js [--dev] [outDir=public/js/games]
 */
const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const SRC = path.join(__dirname, 'javascript/games');
const CORE = path.join(SRC, 'core.js');
const rel = (f) => path.relative(SRC, path.resolve(__dirname, f)).split(path.sep).join('/');

async function build({ out = path.join(__dirname, 'public/js/games'), minify = true } = {}) {
	const opts = {
		absWorkingDir: __dirname, entryPoints: [path.join(SRC, 'index.js')], target: 'es2020', bundle: true, format: 'esm', charset: 'utf8',
		splitting: true, minify, loader: { '.webp': 'dataurl' }, chunkNames: 'chunks/[name]-[hash]', outdir: out, write: false, metafile: true, logLevel: 'error',
	};
	// First pass: which modules are loaded lazily, and which are the core's own.
	const { inputs } = (await esbuild.build(opts)).metafile;
	const core = new Set();
	const walk = (f) => {
		if (core.has(f) || !inputs[f]) return; // esbuild's own <runtime> has no entry
		core.add(f);
		inputs[f].imports.filter((i) => i.kind === 'import-statement').forEach((i) => walk(i.path));
	};
	walk(path.relative(__dirname, CORE).split(path.sep).join('/'));
	const lazy = new Set(Object.values(inputs).flatMap((i) => i.imports.filter((x) => x.kind === 'dynamic-import').map((x) => x.path)));
	const withCore = {
		name: 'with-core',
		setup(b) {
			b.onLoad({ filter: /\.js$/ }, (a) => {
				const f = path.relative(__dirname, a.path).split(path.sep).join('/');
				if (!lazy.has(f) || core.has(f)) return null;
				return { contents: `import ${JSON.stringify(CORE)};${fs.readFileSync(a.path, 'utf8')}`, loader: 'js' }; // same line: the line numbers stay
			});
		},
	};
	const r = await esbuild.build({ ...opts, plugins: [withCore] });
	const outputs = r.metafile.outputs;
	const need = (f, seen = new Set()) => {
		if (!seen.has(f)) {
			seen.add(f);
			outputs[f].imports.filter((i) => i.kind === 'import-statement').forEach((i) => need(i.path, seen));
		}
		return seen;
	};
	const name = (f) => path.relative(out, path.resolve(__dirname, f)).split(path.sep).join('/');
	const entries = Object.keys(outputs).filter((f) => outputs[f].entryPoint);
	const index = entries.find((f) => rel(outputs[f].entryPoint) === 'index.js');
	const shared = [...need(index)].filter((f) => f !== index);
	const files = { core: shared.map(name), lazy: {} };
	entries.filter((f) => f !== index).forEach((f) => {
		files.lazy[rel(outputs[f].entryPoint).replace(/\.js$/, '')] = [...need(f)].filter((x) => x !== index && !shared.includes(x)).map(name);
	});
	fs.rmSync(out, { recursive: true, force: true });
	r.outputFiles.forEach((o) => {
		fs.mkdirSync(path.dirname(o.path), { recursive: true });
		fs.writeFileSync(o.path, o.contents);
	});
	fs.writeFileSync(path.join(out, 'files.json'), JSON.stringify(files));
	return files;
}
module.exports = { build };
if (require.main === module) {
	const args = process.argv.slice(2), dir = args.find((a) => !a.startsWith('--'));
	build({ minify: !args.includes('--dev'), ...(dir ? { out: path.resolve(dir) } : {}) }).then(
		(f) => console.log('games js:', f.core.length, 'core file(s),', Object.keys(f.lazy).length, 'lazy modules'),
		(e) => {
			console.error(e.stack || e);
			process.exit(1);
		}
	);
}
