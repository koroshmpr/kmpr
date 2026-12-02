<?php
/** Behaviour of template-parts/ui-kit/item.php cards: tabs, device widths, iframe auto-height, copy. */
?>
<script>
(function () {
    var fit = function (f) {
        try { var d = f.contentDocument; if (d && d.body) f.style.height = Math.max(80, Math.ceil(d.body.getBoundingClientRect().height)) + 'px'; } catch (e) {}
    };
    document.querySelectorAll('[data-uk]').forEach(function (el) {
        var tools = el.querySelector('[data-uk-tools]'), frame = el.querySelector('iframe'), box = el.querySelector('[data-uk-frame]');
        var panes = el.querySelectorAll('[data-uk-pane]'), code = el.querySelector('[data-uk-src]'), label = el.querySelector('[data-uk-copy-label]');
        tools.hidden = false;
        var show = function (name) {
            panes.forEach(function (p) { p.hidden = p.getAttribute('data-uk-pane') !== name; });
            el.querySelectorAll('[data-uk-tab]').forEach(function (t) { t.setAttribute('aria-selected', String(t.getAttribute('data-uk-tab') === name)); });
            el.querySelector('[data-uk-devices]').hidden = name !== 'preview';
        };
        show('preview');
        frame.addEventListener('load', function () {
            fit(frame);
            try { new ResizeObserver(function () { fit(frame); }).observe(frame.contentDocument.body); } catch (e) {}
        });
        el.addEventListener('click', function (e) {
            var t = e.target.closest('[data-uk-tab]');
            if (t) return show(t.getAttribute('data-uk-tab'));
            var d = e.target.closest('[data-uk-w]');
            if (d) {
                var w = +d.getAttribute('data-uk-w');
                box.style.maxWidth = w ? w + 'px' : '';
                el.querySelectorAll('[data-uk-w]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === d)); });
                setTimeout(function () { fit(frame); }, 320);
                return;
            }
            if (e.target.closest('[data-uk-copy]')) {
                var txt = code.textContent, done = function () { label.textContent = 'کپی شد ✓'; setTimeout(function () { label.textContent = 'کپی کد'; }, 1800); };
                var legacy = function () {
                    var a = document.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
                    var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove();
                    if (ok) done(); else { show('code'); var r = document.createRange(); r.selectNodeContents(code); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); label.textContent = 'Ctrl+C بزن'; }
                };
                if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
            }
        });
    });
})();
</script>
