/** Every QR code of javascript/account/qr.js is read back by the reader of macOS (CIDetector). NODE_PATH=../korosh-qc/node_modules node qr.test.cjs */
const fs = require('fs'), os = require('os'), path = require('path');
const { execFileSync } = require('child_process');
const THEME = path.join(__dirname, '../../themes/kmpr');
const js = require(THEME + '/node_modules/esbuild').buildSync({ entryPoints: [THEME + '/javascript/account/qr.js'], bundle: true, format: 'cjs', write: false }).outputFiles[0].text;
const m = { exports: {} };
new Function('module', 'exports', js)(m, m.exports);
const hex = (n) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('');
const texts = ['a', 'https://kmpr.ir/games/', 'سلام کوروش', 'x'.repeat(60), 'y'.repeat(84), 'z'.repeat(106), ...Array.from({ length: 24 }, () => `https://kmpr.ir/games/#link=${hex(40)}`)];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kmpr-qr-'));
const files = texts.map((t, i) => {
	// 24-bit BMP, eight dots a module, four modules of white around it
	const q = m.exports.qrMatrix(t), n = (q.length + 8) * 8, row = Math.ceil((n * 3) / 4) * 4, b = Buffer.alloc(54 + row * n, 255);
	b.write('BM'); b.writeUInt32LE(b.length, 2); b.writeUInt32LE(0, 6); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14); b.writeInt32LE(n, 18); b.writeInt32LE(-n, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.fill(0, 30, 54);
	for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((q[(y >> 3) - 4] || [])[(x >> 3) - 4]) b.fill(0, 54 + y * row + x * 3, 57 + y * row + x * 3);
	const f = path.join(dir, `${i}.bmp`);
	fs.writeFileSync(f, b);
	return f;
});
const script = `ObjC.import('CoreImage'); ObjC.import('Foundation'); function run(a){ const d=$.CIDetector.detectorOfTypeContextOptions('CIDetectorTypeQRCode', $(), $()); return JSON.stringify(a.map(f=>{ const im=$.CIImage.imageWithContentsOfURL($.NSURL.fileURLWithPath(f)); const r=d.featuresInImage(im); return r.count>0 ? ObjC.unwrap(r.objectAtIndex(0).messageString) : null; })); }`;
const got = JSON.parse(execFileSync('osascript', ['-l', 'JavaScript', '-e', script, ...files], { encoding: 'utf8' }));
fs.rmSync(dir, { recursive: true });
const wrong = texts.filter((t, i) => got[i] !== t);
console.log(wrong.length ? `FAIL ${wrong.length} of ${texts.length}: ${wrong.slice(0, 4).join(' | ')}` : `PASS ${texts.length} codes read back`);
process.exit(wrong.length ? 1 : 0);
