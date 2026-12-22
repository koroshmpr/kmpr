/**
 * HTML snippet → React component (TSX). Printed inline by script.php; tools/ui-kit/check-react.js tests the same file.
 * class → className, for → htmlFor, svg/aria/form attributes, checked/value → defaultChecked/defaultValue, style → object.
 */
var ukToReact = (function () {
	var ATTR = { 'class': 'className', 'for': 'htmlFor', tabindex: 'tabIndex', readonly: 'readOnly', maxlength: 'maxLength', minlength: 'minLength', autocomplete: 'autoComplete', autofocus: 'autoFocus', inputmode: 'inputMode', enterkeyhint: 'enterKeyHint', colspan: 'colSpan', rowspan: 'rowSpan', datetime: 'dateTime', srcset: 'srcSet', novalidate: 'noValidate', popovertarget: 'popoverTarget', popovertargetaction: 'popoverTargetAction', pathlength: 'pathLength', viewbox: 'viewBox', allowfullscreen: 'allowFullScreen', referrerpolicy: 'referrerPolicy', fetchpriority: 'fetchPriority', crossorigin: 'crossOrigin' };
	var NUM = /^(tabIndex|maxLength|minLength|colSpan|rowSpan|rows|cols|aria-(valuenow|valuemin|valuemax|level|posinset|setsize|colcount|rowcount))$/;
	var VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr|path|circle|ellipse|rect|line|polyline|polygon|use|stop)$/i;
	var TOKEN = /<!--[\s\S]*?-->|<style\b[\s\S]*?<\/style>|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|[^>"'])*>/g;
	var camel = function (s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); };
	var decode = function (s) { return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); };
	var str = function (v) { return /["\\\n{}]|&\w+;/.test(v) ? '{' + JSON.stringify(decode(v)) + '}' : '"' + v + '"'; };
	var text = function (t) { return t.replace(/[{}]/g, function (c) { return "{'" + c + "'}"; }); };
	function open(t) {
		var m = t.match(/^<([\w-]+)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>$/), name = m[1], out = '<' + name;
		var kind = (m[2].match(/\btype="([^"]*)"/) || [])[1] || '', field = /^(input|textarea|select)$/.test(name);
		m[2].replace(/([^\s=\/]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'>]+))?/g, function (_, k, v) {
			var has = v !== undefined;
			if (has) v = v.replace(/^["']|["']$/g, '');
			var a = ATTR[k.toLowerCase()] || (/^(aria|data)-/.test(k) ? k : /^on/.test(k) ? k : camel(k));
			if (k === 'style') {
				out += ' style={{ ' + v.split(';').filter(function (s) { return s.trim(); }).map(function (s) { var p = s.indexOf(':'), n = s.slice(0, p).trim(); return (n.slice(0, 2) === '--' ? "'" + n + "'" : camel(n)) + ": '" + s.slice(p + 1).trim().replace(/'/g, "\\'") + "'"; }).join(', ') + ' }}';
			} else if (/^on[a-z]+$/.test(k) && has) {
				out += ' on' + k.charAt(2).toUpperCase() + k.slice(3) + '={(e) => { ' + decode(v).replace(/\bthis\.parentElement\b/g, 'e.currentTarget.parentElement!').replace(/\bthis\b/g, 'e.currentTarget') + ' }}';
			} else if (field && k === 'checked') out += ' defaultChecked';
			else if (field && k === 'value' && !/^(radio|checkbox|hidden|submit|button)$/.test(kind)) out += ' defaultValue=' + str(v);
			else if (!has) out += ' ' + a;
			else if (NUM.test(a) && /^-?[\d.]+$/.test(v)) out += ' ' + a + '={' + v + '}';
			else out += ' ' + a + '=' + str(v);
			return '';
		});
		return out + (m[3] || VOID.test(name) ? ' />' : '>');
	}
	return function (html, slug) {
		var name = String(slug || 'Component').split(/[^a-zA-Z0-9]+/).map(function (s) { return s.charAt(0).toUpperCase() + s.slice(1); }).join('') || 'Component';
		if (/^\d/.test(name)) name = 'Ui' + name;
		var out = '', last = 0, depth = 0, roots = 0, m;
		TOKEN.lastIndex = 0;
		while ((m = TOKEN.exec(html))) {
			var t = m[0];
			out += text(html.slice(last, m.index));
			last = TOKEN.lastIndex;
			if (t.slice(0, 4) === '<!--') { out += '{/*' + t.slice(4, -3).replace(/\*\//g, '* /') + '*/}'; if (!depth) roots++; continue; }
			if (/^<style\b/i.test(t)) { if (!depth) roots++; out += t.replace(/^(<style[^>]*>)([\s\S]*)(<\/style>)$/i, function (_, a, b, c) { return a + '{`' + b.replace(/[`\\]|\$\{/g, '\\$&') + '`}' + c; }); continue; }
			if (t.charAt(1) === '/') { depth--; out += t; continue; }
			if (!depth) roots++;
			var o = open(t);
			if (o.slice(-3) !== ' />') depth++;
			out += o;
		}
		out += text(html.slice(last));
		out = out.trim();
		if (roots > 1) out = '<>\n  ' + out.replace(/\n/g, '\n  ') + '\n</>';
		return 'export function ' + name + '() {\n  return (\n    ' + out.replace(/\n(?!$)/g, '\n    ') + '\n  )\n}\n';
	};
})();
if (typeof module !== 'undefined') module.exports = ukToReact;
