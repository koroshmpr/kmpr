<?php
/** Prompts: search, category filter (list page only) and copy buttons ([data-pr] cards). */
?>
<script>
(function () {
    var cards = [].slice.call(document.querySelectorAll('[data-pr]')), q = document.querySelector('[data-pr-q]'), empty = document.querySelector('[data-pr-empty]');
    var tools = document.querySelector('[data-pr-tools]'); if (tools) tools.hidden = false;
    var cat = '';
    var norm = function (s) { return (s || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').toLowerCase(); };
    var apply = function () {
        var term = q ? norm(q.value.trim()) : '', n = 0;
        cards.forEach(function (c) {
            var ok = (!cat || c.getAttribute('data-cat') === cat) && (!term || norm(c.textContent).indexOf(term) >= 0);
            c.hidden = !ok; if (ok) n++;
        });
        if (empty) empty.classList.toggle('hidden', n > 0);
    };
    if (q) q.addEventListener('input', apply);
    document.querySelectorAll('[data-pr-cat]').forEach(function (b) {
        b.addEventListener('click', function () {
            cat = b.getAttribute('data-pr-cat');
            document.querySelectorAll('[data-pr-cat]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
            apply();
        });
    });
    cards.forEach(function (c) {
        var btn = c.querySelector('[data-pr-copy]'), label = c.querySelector('[data-pr-label]'), box = c.querySelector('[data-pr-text]');
        btn.hidden = false;
        btn.addEventListener('click', function () {
            var txt = box.textContent, done = function () { label.textContent = 'کپی شد ✓'; setTimeout(function () { label.textContent = 'کپی پرامپت'; }, 1800); };
            var legacy = function () {
                var a = document.createElement('textarea'); a.value = txt; a.setAttribute('readonly', ''); a.style.position = 'fixed'; a.style.opacity = '0'; document.body.appendChild(a); a.select();
                var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove();
                if (ok) done(); else { var r = document.createRange(); r.selectNodeContents(box); var s = getSelection(); s.removeAllRanges(); s.addRange(r); label.textContent = 'Ctrl+C بزن'; }
            };
            if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, legacy); else legacy();
        });
    });
})();
</script>
