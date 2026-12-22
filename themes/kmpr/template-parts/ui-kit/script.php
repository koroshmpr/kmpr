<?php
/**
 * Behaviour of the components section (printed once per page, no bundle):
 * - [data-uk] blocks (item.php): preview / HTML / React switch, dark preview, device widths, iframe auto-height, code colouring, copy.
 * - [data-uk-thumb] (card.php): scale the desktop-width iframe down to the card.
 * - [data-uk-search][data-live]: filter cards/blocks in place by [data-q]; ?q= is read on load and kept in the URL.
 * - Category chips: the current one is scrolled into view.
 */
?>
<script>
<?php readfile(__DIR__ . '/to-react.js'); // phpcs:ignore -- theme file: HTML → TSX ?>
(function () {
    var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
    var esc = function (s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    var tag = function (t) {
        if (t.slice(0, 4) === '<!--') return '<span class="text-slate-500">' + esc(t) + '</span>';
        var m = t.match(/^<(\/?)([\w-]+)([\s\S]*?)(\/?)>$/);
        if (!m) return esc(t);
        var at = m[3].replace(/([^\s=]+)(?:(=)("[^"]*"|'[^']*'|\{[^{}]*\}|[^\s"'>]+))?/g, function (_, n, eq, v) {
            return '<span class="text-violet-300">' + esc(n) + '</span>' + (eq ? '<span class="text-slate-500">=</span><span class="text-emerald-300">' + esc(v) + '</span>' : '');
        });
        return '<span class="text-slate-500">&lt;' + m[1] + '</span><span class="text-sky-300">' + m[2] + '</span>' + at + '<span class="text-slate-500">' + m[4] + '&gt;</span>';
    };
    var paint = function (code) {
        var src = code.textContent, out = '', last = 0, re = /<!--[\s\S]*?-->|<\/?[a-zA-Z](?:"[^"]*"|'[^']*'|\{[^{}]*\}|[^>"'{])*>/g, m;
        while ((m = re.exec(src))) { out += esc(src.slice(last, m.index)) + tag(m[0]); last = re.lastIndex; }
        code.innerHTML = out + esc(src.slice(last));
    };
    var fit = function (f) {
        try { var d = f.contentDocument; if (d && d.body) f.style.height = Math.max(d.querySelector('[popover],details.relative') ? 480 : 120, Math.ceil(d.body.getBoundingClientRect().height)) + 'px'; } catch (e) {}
    };

    var LANG = 'code';
    try { LANG = localStorage.getItem('kmpr_uk_lang') === 'react' ? 'react' : 'code'; } catch (e) {}

    /* «کپی تم» (install.php) */
    document.querySelectorAll('[data-uk-copytext]').forEach(function (b) {
        b.addEventListener('click', function (e) {
            e.preventDefault();
            var src = document.getElementById(b.getAttribute('data-uk-copytext')), was = b.textContent;
            var sel = function () { b.closest('details').open = true; var r = document.createRange(); r.selectNodeContents(src); var s = getSelection(); s.removeAllRanges(); s.addRange(r); return document.execCommand('copy'); };
            var ok = function (y) { b.textContent = y === false ? 'Ctrl+C بزن' : 'کپی شد'; setTimeout(function () { b.textContent = was; }, 2000); };
            if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(src.textContent).then(ok, function () { ok(sel()); }); else ok(sel());
        });
    });

    /* full blocks */
    document.querySelectorAll('[data-uk]').forEach(function (el) {
        var frame = el.querySelector('iframe'), box = el.querySelector('[data-uk-frame]'), code = el.querySelector('[data-uk-src]');
        var label = el.querySelector('[data-uk-copy-label]'), copyBtn = el.querySelector('[data-uk-copy]'), live = el.querySelector('[data-uk-live]');
        var wl = el.querySelector('[data-uk-wlabel]'), timer;
        el.querySelector('[data-uk-tools]').hidden = false;
        var html = code.textContent, slug = el.getAttribute('data-slug'), lang = LANG;
        var src = function () { return lang === 'react' ? ukToReact(html, slug) : html; };
        var word = function () { return lang === 'react' ? 'کپی React' : 'کپی HTML'; };
        label.textContent = word();
        var show = function (name) {
            var pane = name === 'preview' ? 'preview' : 'code';
            if (pane === 'code') {
                lang = LANG = name === 'react' ? 'react' : 'code';
                try { localStorage.setItem('kmpr_uk_lang', lang); } catch (e) {}
                label.textContent = word();
                var t = src();
                code.textContent = t;
                el.querySelector('[data-uk-file]').textContent = lang === 'react' ? slug + '.tsx' : slug + '.html';
                el.querySelector('[data-uk-lines]').textContent = fa(t.trim().split('\n').length);
            }
            el.querySelectorAll('[data-uk-pane]').forEach(function (p) { p.hidden = p.getAttribute('data-uk-pane') !== pane; });
            el.querySelectorAll('[data-uk-tab]').forEach(function (t) { t.setAttribute('aria-pressed', String(t.getAttribute('data-uk-tab') === name)); });
            el.querySelector('[data-uk-devices]').style.visibility = pane === 'preview' ? '' : 'hidden';
            if (pane === 'code') paint(code);
        };
        show('preview');
        var hook = function () {
            fit(frame);
            try { new ResizeObserver(function () { fit(frame); }).observe(frame.contentDocument.body); } catch (e) {}
        };
        frame.addEventListener('load', hook);
        try { if (frame.contentDocument && frame.contentDocument.readyState === 'complete' && frame.contentDocument.body.childElementCount) hook(); } catch (e) {}
        var done = function () {
            copyBtn.setAttribute('data-done', '');
            el.querySelector('[data-uk-ic-copy]').classList.add('hidden');
            el.querySelector('[data-uk-ic-done]').classList.remove('hidden');
            label.textContent = 'کپی شد';
            live.textContent = 'کد کپی شد';
            clearTimeout(timer);
            timer = setTimeout(function () {
                copyBtn.removeAttribute('data-done');
                el.querySelector('[data-uk-ic-copy]').classList.remove('hidden');
                el.querySelector('[data-uk-ic-done]').classList.add('hidden');
                label.textContent = word();
                live.textContent = '';
            }, 2000);
        };
        el.addEventListener('click', function (e) {
            var t = e.target.closest('[data-uk-tab]');
            if (t) return show(t.getAttribute('data-uk-tab'));
            var dk = e.target.closest('[data-uk-dark]');
            if (dk) {
                var on = dk.getAttribute('aria-pressed') !== 'true';
                dk.setAttribute('aria-pressed', String(on));
                box.classList.toggle('bg-white', !on);
                try { frame.contentDocument.documentElement.classList.toggle('dark', on); } catch (x) {}
                return;
            }
            var d = e.target.closest('[data-uk-w]');
            if (d) {
                var w = +d.getAttribute('data-uk-w');
                box.style.maxWidth = w ? w + 'px' : '';
                if (wl) wl.textContent = w ? 'عرض ' + fa(w) + ' پیکسل' : '';
                el.querySelectorAll('[data-uk-w]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === d)); });
                setTimeout(function () { fit(frame); }, 340);
                return;
            }
            if (e.target.closest('[data-uk-copy]')) {
                var txt = src();
                var legacy = function () {
                    var a = document.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
                    var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove();
                    if (ok) return done();
                    show(lang); var r = document.createRange(); r.selectNodeContents(code); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); label.textContent = 'Ctrl+C بزن';
                };
                if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
            }
        });
    });

    /* thumbnails */
    var thumbs = document.querySelectorAll('[data-uk-thumb]');
    if (thumbs.length) {
        var scale = function (box) {
            var f = box.firstElementChild, w = +box.getAttribute('data-w');
            if (!f) return;
            if (innerWidth < 640) w = Math.min(w, 640); // phones: render narrower → readable thumbnail
            f.style.width = w + 'px';
            f.style.height = Math.round(w * (box.clientHeight / box.clientWidth || 0.625)) + 'px';
            f.style.transform = 'scale(' + (box.clientWidth / w) + ')';
        };
        var ro = 'ResizeObserver' in window ? new ResizeObserver(function (es) { es.forEach(function (e) { scale(e.target); }); }) : null;
        thumbs.forEach(function (b) { scale(b); if (ro) ro.observe(b); });
    }

    /* search */
    var form = document.querySelector('[data-uk-search]');
    if (form) {
        var input = form.querySelector('[data-uk-q]');
        var norm = function (s) { return String(s || '').toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[‌‏ً-ٟ]/g, '').replace(/\s+/g, ' ').trim(); };
        var params = new URLSearchParams(location.search);
        if (params.get('q')) input.value = params.get('q');
        if (form.hasAttribute('data-live')) {
            var nodes = Array.prototype.slice.call(document.querySelectorAll('[data-uk-card],[data-uk]'));
            nodes.forEach(function (n) { n._q = norm(n.getAttribute('data-q')); });
            var count = document.querySelector('[data-uk-count]'), empty = document.querySelector('[data-uk-empty]');
            var run = function () {
                var words = norm(input.value).split(' ').filter(Boolean), shown = 0;
                nodes.forEach(function (n) {
                    var ok = words.every(function (w) { return n._q.indexOf(w) !== -1; });
                    n.hidden = !ok;
                    if (ok) shown++;
                });
                document.querySelectorAll('[data-uk-group]').forEach(function (g) { g.hidden = !g.querySelector('[data-uk-card]:not([hidden])'); });
                document.querySelectorAll('[data-uk-aside]').forEach(function (a) { a.hidden = words.length > 0; });
                if (count) count.textContent = fa(shown);
                if (empty) empty.classList.toggle('hidden', shown > 0);
                var u = new URL(location.href);
                if (words.length) u.searchParams.set('q', input.value.trim()); else u.searchParams.delete('q');
                history.replaceState(history.state, '', u);
            };
            input.addEventListener('input', run);
            form.addEventListener('submit', function (e) { e.preventDefault(); input.blur(); });
            if (input.value) run();
        }
    }

    /* current chip into view (horizontal only) */
    var on = document.querySelector('[data-uk-chip-on]');
    if (on) {
        var nav = on.closest('nav');
        if (nav && nav.scrollWidth > nav.clientWidth) {
            var nr = nav.getBoundingClientRect(), cr = on.getBoundingClientRect();
            nav.scrollLeft += (cr.left + cr.width / 2) - (nr.left + nr.width / 2);
        }
    }
})();
</script>
