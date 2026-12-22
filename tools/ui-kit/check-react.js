#!/usr/bin/env node
/**
 * Proves the «React» tab: converts every ui-kit/*.html with the site's own converter, type-checks the TSX (strict) and
 * server-renders it with React, failing on any React warning.
 * REACT_DIR = a folder whose node_modules has react, react-dom, typescript, @types/react, @types/react-dom.
 */
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const T = path.resolve(__dirname, '../../themes/kmpr'); const R = process.env.REACT_DIR; if (!R) throw new Error('set REACT_DIR');
const conv = require(path.join(T, 'template-parts/ui-kit/to-react.js'));
const out = path.join(R, 'uk'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out);
const names = [];
for (const f of fs.readdirSync(path.join(T, 'ui-kit')).filter((x) => x.endsWith('.html'))) {
	const slug = f.slice(0, -5); const code = conv(fs.readFileSync(path.join(T, 'ui-kit', f), 'utf8').replace(/^<!--.*?-->\n/, ''), slug);
	fs.writeFileSync(path.join(out, slug + '.tsx'), code); names.push([slug, code.match(/function (\w+)/)[1]]);
}
fs.writeFileSync(path.join(R, 'tsconfig.json'), JSON.stringify({ compilerOptions: { jsx: 'react-jsx', strict: true, noEmit: true, target: 'es2022', module: 'esnext', moduleResolution: 'bundler', lib: ['es2022', 'dom'], skipLibCheck: true }, include: ['uk'] }));
try { execFileSync(path.join(R, 'node_modules/.bin/tsc'), ['-p', R], { stdio: 'pipe' }); console.log(`tsc strict: ${names.length} ok`); } catch (e) { console.log(String(e.stdout).slice(0, 4000)); process.exitCode = 1; }
fs.writeFileSync(path.join(out, '_all.tsx'), names.map(([s, n]) => `import { ${n} } from './${s}'`).join('\n') + `\nimport { renderToString } from 'react-dom/server'\nexport const r = (S: string) => renderToString(({${names.map(([s, n]) => `'${s}': <${n} />`).join(',')}} as any)[S])\n`);
require(path.join(T, 'node_modules/esbuild')).buildSync({ entryPoints: [path.join(out, '_all.tsx')], bundle: true, platform: 'node', jsx: 'automatic', outfile: path.join(R, 'all.js'), nodePaths: [path.join(R, 'node_modules')], logLevel: 'error' });
let bad = 0, cur = ''; console.error = (...a) => { bad++; console.log('WARN', cur, String(a[0]).slice(0, 160), ...a.slice(1, 3)); };
const { r } = require(path.join(R, 'all.js'));
for (const [s] of names) { cur = s; if (!r(s)) { bad++; console.log('EMPTY', s); } }
console.log(`react render: ${names.length}, warnings: ${bad}`); if (bad) process.exitCode = 1;
