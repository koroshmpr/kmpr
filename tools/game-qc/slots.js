/**
 * Machine-wide queue for QC browsers and CSS builds (8 GB laptop, several test runs at once):
 *   await slot('browser', 3)   // at most 3 test browsers; waits up to 75 s for a free one, then goes on anyway
 * Released when the process exits (or by the returned function); slots of dead processes are taken over.
 */
const fs = require('fs'); const os = require('os'); const path = require('path');
const mine = new Set();
process.on('exit', () => mine.forEach((f) => { try { fs.unlinkSync(f); } catch (e) { /* gone */ } }));
['SIGINT', 'SIGTERM'].forEach((s) => process.on(s, () => process.exit(1)));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
module.exports = async function slot(name, max, wait = 75000) {
	const t0 = Date.now();
	for (;;) {
		for (let i = 0; i < max; i++) {
			const f = path.join(os.tmpdir(), `kmpr-qc-${name}-${i}`);
			try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); mine.add(f); return () => { mine.delete(f); try { fs.unlinkSync(f); } catch (e) { /* gone */ } }; } catch (e) {
				let pid = 0; try { pid = +fs.readFileSync(f, 'utf8'); } catch (x) { /* gone */ }
				if (pid && !alive(pid)) { try { fs.unlinkSync(f); } catch (x) { /* gone */ } }
			}
		}
		if (Date.now() - t0 > wait) return () => {};
		await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
	}
};
