#!/usr/bin/env node
/**
 * node tools/ui-kit/build.js → writes themes/kmpr/ui-kit/{slug}.html from src/*.js (re-indents the markup).
 * Then: npm run production:tailwind:uikit, bump KMPR_UIKIT_CODE_REV (changed code) and seed_ver (new files) in inc/ui-kit.php.
 */
const fs = require('fs');
const path = require('path');
const OUT = path.resolve(__dirname, '../../themes/kmpr/ui-kit');
const VOID = /^(img|input|br|hr|source|path|circle|rect|meta|link|col)$/;

/** one element per line, two-space indent; short leaf elements and svg icons stay on one line */
function pretty(html) {
	const toks = html.replace(/>\s*\n\s*/g, '>\n').replace(/\s*\n\s*</g, '\n<').trim().match(/<!--[\s\S]*?-->|<style[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>|<(?:"[^"]*"|[^>"])+>|[^<]+/g);
	const root = { kids: [] }; const st = [root];
	for (const t of toks) {
		const top = st[st.length - 1];
		if (/^<\//.test(t)) { const n = st.pop(); if (n.tag !== t.slice(2, -1).trim()) throw new Error(`unbalanced ${n.tag} / ${t}`); } else if (/^<[a-z]/i.test(t) && !/^<(svg|style)/.test(t)) {
			const n = { tag: t.match(/^<([\w-]+)/)[1], open: t, kids: [] }; top.kids.push(n); if (!VOID.test(n.tag)) st.push(n);
		} else top.kids.push(t);
	}
	if (st.length !== 1) throw new Error('unclosed ' + st[st.length - 1].open);
	const flat = (n) => typeof n === 'string' ? (/^\s*\n\s*$/.test(n) ? '' : n.replace(/\s+/g, ' ')) : n.open + n.kids.map(flat).join('') + (VOID.test(n.tag) ? '' : `</${n.tag}>`);
	const inline = /^(span|a|b|bdi|strong|del|small|time|code|kbd|label|button|em|option|br|input|i|sup|dt|dd|abbr)$/;
	const out = [];
	const walk = (n, d) => {
		const pad = '  '.repeat(d);
		if (typeof n === 'string') { const t = /^<(style|!--)/.test(n) ? n : n.replace(/\s+/g, ' ').trim(); if (t) out.push(pad + t.replace(/\n/g, '\n' + pad)); return; }
		const kids = n.kids.filter((k) => typeof k !== 'string' || k.trim());
		const text = n.kids.some((k) => typeof k === 'string' && k.trim() && !/^</.test(k));
		const one = flat(n);
		const leaf = kids.every((k) => typeof k === 'string' || inline.test(k.tag));
		if (VOID.test(n.tag) || !kids.length || (leaf && (text || one.length < 260))) { out.push(pad + one.replace(/\s+(<\/)/g, '$1').replace(/^(<[^>]+>)\s+/, '$1')); return; }
		out.push(pad + n.open); kids.forEach((k) => walk(k, d + 1)); out.push(`${pad}</${n.tag}>`);
	};
	root.kids.forEach((k) => walk(k, 0));
	return out.join('\n');
}

const all = [];
for (const f of fs.readdirSync(path.join(__dirname, 'src')).sort()) all.push(...require(path.join(__dirname, 'src', f)));
const seen = new Set();
for (const it of all) {
	if (seen.has(it.slug)) throw new Error('duplicate ' + it.slug);
	seen.add(it.slug);
	let html;
	try { html = pretty(it.html); } catch (e) { throw new Error(it.slug + ': ' + e.message); }
	const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
	if (new Set(ids).size !== ids.length) throw new Error(it.slug + ': duplicate id');
	for (const m of html.matchAll(/ (?:for|popovertarget|aria-labelledby)="([^"]+)"/g)) if (!ids.includes(m[1])) throw new Error(`${it.slug}: ${m[0]} has no target`);
	const meta = { title: it.title, cat: it.cat, desc: it.desc, order: it.order };
	if (it.center) meta.frame = 'center';
	fs.writeFileSync(path.join(OUT, it.slug + '.html'), `<!-- ${JSON.stringify(meta)} -->\n${html}\n`);
}
const old = fs.readdirSync(OUT).filter((f) => f.endsWith('.html') && !seen.has(f.slice(0, -5)));
console.log(`${all.length} components${old.length ? '; not in src: ' + old.join(' ') : ''}`);
