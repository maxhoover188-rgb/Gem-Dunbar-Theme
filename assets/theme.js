/* The Gem Dunbar theme script: drop timing, filters, the GIA add-on and small page helpers. */
(function () {
  var G = window.GemDunbar || {};
  var opens = Date.parse(G.dropOpens || '');
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  /* ---- Drop timing: before, live, ended. Buttons on drop stones stay locked until it opens. ---- */
  function phaseNow() {
    if (isNaN(opens)) return 'live';
    var now = Date.now();
    var page = document.querySelector('[data-drop-page]');
    var days = page ? Number(page.getAttribute('data-leftover-days') || 2) : 2;
    if (now < opens) return 'before';
    if (now > opens + days * 86400000) return 'ended';
    return 'live';
  }
  function applyPhase() {
    var phase = phaseNow();
    $$('[data-phase]').forEach(function (el) {
      el.hidden = el.getAttribute('data-phase').split(' ').indexOf(phase) === -1;
    });
    $$('[data-drop-lock]').forEach(function (btn) {
      var locked = phase === 'before';
      btn.disabled = locked;
      btn.classList.toggle('is-locked', locked);
      if (!locked) btn.textContent = btn.getAttribute('data-open-label') || 'Add to bag';
    });
    var cd = document.querySelector('[data-countdown]');
    if (cd && phase === 'before') {
      var mins = Math.max(0, Math.floor((opens - Date.now()) / 60000));
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      cd.querySelector('[data-cd="d"]').textContent = pad(Math.floor(mins / 1440));
      cd.querySelector('[data-cd="h"]').textContent = pad(Math.floor(mins % 1440 / 60));
      cd.querySelector('[data-cd="m"]').textContent = pad(mins % 60);
    }
    return phase;
  }
  var lastPhase = applyPhase();
  setInterval(function () { var p = applyPhase(); if (p !== lastPhase) lastPhase = p; }, 15000);

  /* ---- Notify me toggle on the drop hero ---- */
  $$('[data-notify-toggle]').forEach(function (btn) {
    var panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (panel && panel.querySelector('[role="status"], [role="alert"]')) { panel.hidden = false; btn.setAttribute('aria-expanded', 'true'); }
    btn.addEventListener('click', function () {
      var open = panel.hidden;
      panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (open) { var input = panel.querySelector('input[type="email"]'); if (input) input.focus(); }
    });
  });

  /* ---- Filters: budget, stone type, lowest price first. Each filter bar works on the grid after it. ---- */
  var KNOWN = ['Alexandrite', 'Amethyst', 'Ametrine', 'Aquamarine', 'Beryl', 'Chrysoberyl', 'Citrine', 'Diamond', 'Emerald', 'Garnet', 'Iolite', 'Kunzite', 'Moonstone', 'Morganite', 'Opal', 'Peridot', 'Quartz', 'Ruby', 'Sapphire', 'Spinel', 'Sunstone', 'Tanzanite', 'Topaz', 'Tourmaline', 'Turquoise', 'Zircon'];
  $$('[data-filters]').forEach(function (bar) {
    var section = bar.closest('section') || document;
    var grid = section.querySelector('[data-grid]');
    if (!grid) return;
    var cards = $$('[data-card]', grid);
    var order = cards.slice();
    var range = bar.querySelector('[data-budget]'), out = bar.querySelector('[data-budget-out]'), own = bar.querySelector('[data-budget-own]');
    var countEl = bar.querySelector('[data-count]'), sortBtn = bar.querySelector('[data-sort]');
    var pickBtn = bar.querySelector('[data-picker-btn]'), panel = bar.querySelector('[data-picker-panel]');
    var tags = bar.nextElementSibling && bar.nextElementSibling.matches('[data-tags]') ? bar.nextElementSibling : null;
    var empty = section.querySelector('[data-empty]'), wish = section.querySelector('[data-wish]');
    var max = Number(range.max), cap = Infinity, picked = [], lowFirst = false;

    var counts = {};
    cards.forEach(function (c) { var t = c.getAttribute('data-type'); counts[t] = (counts[t] || 0) + 1; });
    var here = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
    var away = KNOWN.filter(function (k) { return !counts[k]; });

    function chip(name, n) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip' + (n ? '' : ' chip--off'); b.setAttribute('aria-pressed', 'false');
      b.setAttribute('data-name', name); b.textContent = n ? name + ' (' + n + ')' : name;
      b.addEventListener('click', function () { toggle(name); });
      return b;
    }
    var hereBox = bar.querySelector('[data-here]'), awayBox = bar.querySelector('[data-away]');
    here.forEach(function (k) { hereBox.appendChild(chip(k, counts[k])); });
    away.forEach(function (k) { awayBox.appendChild(chip(k, 0)); });

    function toggle(name) {
      var i = picked.indexOf(name);
      if (i > -1) picked.splice(i, 1); else picked.push(name);
      render();
    }
    function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
    function render() {
      $$('.chip', panel).forEach(function (b) { b.setAttribute('aria-pressed', String(picked.indexOf(b.getAttribute('data-name')) > -1)); });
      var shown = 0;
      var list = lowFirst ? order.slice().sort(function (a, b) { return a.getAttribute('data-price') - b.getAttribute('data-price'); }) : order;
      list.forEach(function (c) {
        var okPrice = Number(c.getAttribute('data-price')) <= cap;
        var okType = !picked.length || picked.indexOf(c.getAttribute('data-type')) > -1;
        c.hidden = !(okPrice && okType);
        if (!c.hidden) shown++;
        grid.appendChild(c);
      });
      countEl.textContent = shown + (shown === 1 ? ' stone' : ' stones');
      pickBtn.textContent = picked.length ? 'Filter by stone (' + picked.length + ') ▾' : 'Filter by stone ▾';
      if (tags) {
        tags.innerHTML = '';
        picked.forEach(function (name) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.setAttribute('aria-pressed', 'true');
          b.textContent = name + ' ×'; b.setAttribute('aria-label', 'Remove ' + name);
          b.addEventListener('click', function () { toggle(name); }); tags.appendChild(b);
        });
      }
      if (empty) empty.hidden = shown > 0;
      if (wish) {
        var missing = picked.filter(function (p) { return !counts[p]; }).map(function (p) { return p.toLowerCase(); });
        var want = shown === 0 ? (picked.length ? picked.map(function (p) { return p.toLowerCase(); }) : []) : missing;
        var names = want.length > 1 ? want.slice(0, -1).join(', ') + ' or ' + want[want.length - 1] : want[0] || '';
        wish.hidden = !(shown === 0 || missing.length);
        wish.querySelector('[data-wish-title]').textContent = 'Tell me when you find ' + (names || 'one');
        wish.querySelector('[data-wish-body]').textContent = (shown ? "We don't have " + names + ' right now.' : 'Nothing here matches yet.') +
          (cap < Infinity ? ' Leave your email and we\'ll write when we find one under ' + money(cap) + '.' : " Leave your email and we'll write when we find one.");
        var tagInput = wish.querySelector('input[name="contact[tags]"]');
        if (tagInput) tagInput.value = 'wish, wish: ' + (names || 'any') + (cap < Infinity ? ' under ' + money(cap) : '');
      }
    }
    range.addEventListener('input', function () {
      var v = Number(range.value);
      cap = v >= max ? Infinity : v; own.value = '';
      out.textContent = cap === Infinity ? 'Any budget' : 'Up to ' + money(cap);
      render();
    });
    own.addEventListener('change', function () {
      var v = Number(own.value);
      if (!v || v <= 0) { cap = Infinity; range.value = max; out.textContent = 'Any budget'; }
      else { cap = v; range.value = Math.min(max - 1, v); out.textContent = 'Up to ' + money(v); }
      render();
    });
    sortBtn.addEventListener('click', function () { lowFirst = !lowFirst; sortBtn.setAttribute('aria-pressed', String(lowFirst)); sortBtn.textContent = lowFirst ? 'Show in stone order' : 'Show lowest price first'; render(); });
    function openPanel(open) { panel.hidden = !open; pickBtn.setAttribute('aria-expanded', String(open)); }
    pickBtn.addEventListener('click', function () { openPanel(panel.hidden); });
    bar.querySelector('[data-picker-done]').addEventListener('click', function () { openPanel(false); pickBtn.focus(); });
    $$('[data-clear]', section).forEach(function (b) {
      b.addEventListener('click', function () { picked = []; cap = Infinity; range.value = max; own.value = ''; out.textContent = 'Any budget'; render(); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { openPanel(false); pickBtn.focus(); } });
    document.addEventListener('click', function (e) { if (!panel.hidden && !bar.querySelector('[data-picker]').contains(e.target)) openPanel(false); });

    var want = new URLSearchParams(location.search).get('type');
    if (want) picked = [want];
    if (wish && wish.querySelector('[role="status"]')) wish.hidden = false;
    render();
    if (wish && wish.querySelector('[role="status"]')) wish.hidden = false;
  });

  /* ---- Stone page: photo thumbnails ---- */
  $$('[data-gallery]').forEach(function (g) {
    var main = g.querySelector('.paper__img img');
    $$('[data-thumb]', g).forEach(function (t) {
      t.addEventListener('click', function () {
        if (main) { main.src = t.getAttribute('data-thumb'); main.removeAttribute('srcset'); }
        $$('[data-thumb]', g).forEach(function (o) { o.setAttribute('aria-current', String(o === t)); });
      });
    });
  });

  /* ---- Stone page: add the stone plus its GIA report in one go ---- */
  $$('[data-product-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      var box = form.querySelector('[data-report]');
      if (!box || !box.checked) return;
      e.preventDefault();
      var items = [
        { id: Number(form.elements.id.value), quantity: 1 },
        { id: Number(box.getAttribute('data-report-id')), quantity: Number(box.getAttribute('data-report-qty') || 1), properties: { 'For stone': box.getAttribute('data-stone') } }
      ];
      fetch((G.cartAddUrl || '/cart/add') + '.js', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items: items }) })
        .then(function (r) { if (!r.ok) throw new Error('add failed'); location.href = G.cartUrl || '/cart'; })
        .catch(function () { form.submit(); });
    });
  });
})();

/* The square switches (Studio / Try it on, This month's drop / The Tray): the dark block slides to the side you tap,
   then the page changes. The other page starts loading as soon as a finger touches it. */
(function(){
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.switch').forEach(function(sw){
    var place = function(a){ if (!a) return; sw.style.setProperty('--sw-x', a.offsetLeft + 'px'); sw.style.setProperty('--sw-w', a.offsetWidth + 'px'); };
    var on = sw.querySelector('a[aria-current="page"]');
    if (!on) return;
    sw.style.setProperty('--sw-x', on.offsetLeft + 'px'); sw.style.setProperty('--sw-w', on.offsetWidth + 'px');
    requestAnimationFrame(function(){ sw.classList.add('is-ready'); });
    addEventListener('resize', function(){ place(sw.querySelector('a[aria-current="page"]')); });
    sw.querySelectorAll('a').forEach(function(a){
      var warm = function(){ if (a.dataset.warm) return; a.dataset.warm = 1; var l = document.createElement('link'); l.rel = 'prefetch'; l.href = a.href; document.head.appendChild(l); };
      a.addEventListener('touchstart', warm, {passive:true}); a.addEventListener('mouseenter', warm);
      a.addEventListener('click', function(e){
        if (a.getAttribute('aria-current') === 'page' || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        sw.querySelectorAll('a').forEach(function(x){ x.removeAttribute('aria-current'); });
        a.setAttribute('aria-current', 'page'); place(a);
        setTimeout(function(){ location.href = a.href; }, still ? 0 : 240);
      });
    });
  });
  // coming back with the Back button shows the old page from memory, block on the wrong side: load it fresh
  addEventListener('pageshow', function(e){ if (e.persisted && document.querySelector('.switch')) location.reload(); });
})();
