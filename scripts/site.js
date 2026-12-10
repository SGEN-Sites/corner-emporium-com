/* site.js: everything shared by every page. Content never depends on it: without this file nothing is hidden. */
(function () {
  'use strict';
  var d = document, W = window, H = d.documentElement, B = d.body;
  H.classList.add('site-ready');
  var RM = W.matchMedia('(prefers-reduced-motion: reduce)');
  var FINE = W.matchMedia('(hover: hover) and (pointer: fine)');
  var $ = function (s, r) { return (r || d).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); };
  var store = { get: function (k, s) { try { return (s ? sessionStorage : localStorage).getItem(k); } catch (e) { return null; } }, set: function (k, v, s) { try { (s ? sessionStorage : localStorage).setItem(k, v); } catch (e) {} } };

  /* ---------- open now: 8 AM to 11 PM, every day, New York time */
  function nyHour() { try { var p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()); var h = 0, m = 0; p.forEach(function (x) { if (x.type === 'hour') h = +x.value; if (x.type === 'minute') m = +x.value; }); return h + m / 60; } catch (e) { return -1; } }
  function status() {
    var h = nyHour(); if (h < 0) return; var open = h >= 8 && h < 23;
    $$('[data-status]').forEach(function (el) { el.classList.toggle('is-open', open); el.classList.toggle('is-closed', !open); });
    $$('[data-status-text]').forEach(function (el) { el.textContent = open ? 'Open now · Closes 11 PM' : 'Closed · Opens 8 AM'; });
    $$('[data-status-mini]').forEach(function (el) { el.textContent = open ? 'Open now' : 'Closed'; });
  }
  status(); setInterval(status, 60000);

  /* ---------- header */
  var hdr = $('[data-hdr]');
  function onScrollHdr() { if (hdr) hdr.classList.toggle('is-scrolled', W.scrollY > 8); }
  onScrollHdr(); W.addEventListener('scroll', onScrollHdr, { passive: true });

  /* mega menus: hover opens them (CSS); the chevron opens them for touch and keyboard */
  var items = $$('[data-mega]');
  function closeMegas(except) { items.forEach(function (it) { if (it === except) return; it.classList.remove('is-open'); var b = $('.nav__more', it); if (b) b.setAttribute('aria-expanded', 'false'); }); }
  items.forEach(function (it) {
    var b = $('.nav__more', it); if (!b) return;
    b.addEventListener('click', function (e) { e.stopPropagation(); var on = !it.classList.contains('is-open'); closeMegas(it); it.classList.toggle('is-open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    it.addEventListener('keydown', function (e) { if (e.key === 'Escape' && it.classList.contains('is-open')) { closeMegas(); b.focus(); } });
    it.addEventListener('focusout', function (e) { if (!it.contains(e.relatedTarget)) { it.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); } });
  });
  d.addEventListener('click', function (e) { if (!e.target.closest || !e.target.closest('[data-mega]')) closeMegas(); });

  /* ---------- modal helpers (drawer and gate): the rest of the page goes inert, Tab stays inside */
  var others = function (keep) { return $$('body > *').filter(function (el) { return el !== keep && el.tagName !== 'SCRIPT'; }); };
  function setInert(keep, on) { others(keep).forEach(function (el) { if (on) { if (!el.inert) { el.inert = true; el.setAttribute('data-was-inert', ''); } } else if (el.hasAttribute('data-was-inert')) { el.inert = false; el.removeAttribute('data-was-inert'); } }); }
  function trap(box, e) { if (e.key !== 'Tab') return; var f = $$('a[href],button:not([disabled]),input,textarea,select,[tabindex]:not([tabindex="-1"])', box).filter(function (x) { return x.offsetParent !== null; }); if (!f.length) return; var a = f[0], z = f[f.length - 1]; if (e.shiftKey && d.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && d.activeElement === z) { e.preventDefault(); a.focus(); } }

  /* ---------- drawer */
  var drawer = $('[data-drawer]'), burger = $('[data-drawer-open]');
  function openDrawer() { if (!drawer) return; drawer.hidden = false; H.classList.add('drawer-open'); setInert(drawer, true); burger.setAttribute('aria-expanded', 'true'); requestAnimationFrame(function () { drawer.classList.add('is-open'); }); var x = $('[data-drawer-close]', drawer); if (x) x.focus(); }
  function closeDrawer() { if (!drawer || drawer.hidden) return; drawer.classList.remove('is-open'); H.classList.remove('drawer-open'); setInert(drawer, false); burger.setAttribute('aria-expanded', 'false'); setTimeout(function () { drawer.hidden = true; }, 220); burger.focus(); }
  if (burger) burger.addEventListener('click', openDrawer);
  if (drawer) { $('[data-drawer-close]', drawer).addEventListener('click', closeDrawer); drawer.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDrawer(); trap(drawer, e); }); $$('a', drawer).forEach(function (a) { a.addEventListener('click', function () { if (a.hash && a.pathname === location.pathname) closeDrawer(); }); }); }
  W.addEventListener('resize', function () { if (W.innerWidth >= 1180 && drawer && !drawer.hidden) closeDrawer(); });

  /* ---------- 21+ gate: the gold medallion on the lattice; remembered for 30 days */
  var gate = $('[data-gate]');
  function step(name) { $$('[data-gate-step]', gate).forEach(function (s) { s.hidden = s.getAttribute('data-gate-step') !== name; }); var h = $('[data-gate-step="' + name + '"] .gate__h', gate); if (h && name !== 'ask') h.focus(); }
  function openGate() { gate.classList.add('is-open'); H.classList.add('gate-open'); setInert(gate, true); step('ask'); var y = $('[data-gate-yes]', gate); if (y) setTimeout(function () { y.focus(); }, 30); }
  function closeGate() { gate.classList.remove('is-open'); H.classList.remove('gate-open', 'gate-pending'); setInert(gate, false); var m = $('#main'); if (m) m.focus({ preventScroll: true }); updateBar(); }
  if (gate) {
    $('[data-gate-yes]', gate).addEventListener('click', function () { store.set('ce.age21', String(Date.now())); if (gate.hasAttribute('data-gate-shop')) closeGate(); else step('route'); });
    $('[data-gate-no]', gate).addEventListener('click', function () { step('no'); });
    $$('[data-gate-close]', gate).forEach(function (b) { b.addEventListener('click', closeGate); });
    $$('[data-gate-go]', gate).forEach(function (a) { a.addEventListener('click', function () { H.classList.remove('gate-pending'); }); });
    gate.addEventListener('keydown', function (e) { trap(gate, e); if (e.key === 'Escape' && !$('[data-gate-step="route"]', gate).hidden) closeGate(); });
    if (H.classList.contains('gate-pending')) openGate();
  }

  /* ---------- sticky bar: after the hero, never over the footer, a form, the drawer, the gate or the cart */
  var bar = $('[data-bar]'), hero = $('[data-hero]'), ftr = $('.ftr'), atFoot = false, typing = false;
  if (bar && store.get('ce.bar', true) === 'off') bar.classList.add('is-off');
  function updateBar() {
    if (!bar) return;
    var past = hero ? hero.getBoundingClientRect().bottom < W.innerHeight * 0.45 : W.scrollY > Math.min(420, W.innerHeight * 0.5);
    var on = past && !atFoot && !typing;
    bar.classList.toggle('is-on', on);
    H.style.setProperty('--bottom-stack', on && !bar.classList.contains('is-off') ? bar.offsetHeight + 'px' : '0px');
  }
  if (bar) {
    W.addEventListener('scroll', updateBar, { passive: true }); W.addEventListener('resize', updateBar);
    if (ftr && 'IntersectionObserver' in W) new IntersectionObserver(function (es) { atFoot = es[0].isIntersecting; updateBar(); }, { rootMargin: '0px 0px -40px 0px' }).observe(ftr);
    d.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('input,textarea,select')) { typing = true; updateBar(); } });
    d.addEventListener('focusout', function (e) { if (e.target.matches && e.target.matches('input,textarea,select')) { typing = false; setTimeout(updateBar, 60); } });
    $('[data-bar-close]', bar).addEventListener('click', function () { bar.classList.add('is-off'); store.set('ce.bar', 'off', true); updateBar(); });
    updateBar();
  }

  /* ---------- headings that cinch in from both ends; the hero's calm letters */
  function split(el, mode) {
    var text = el.textContent.replace(/\s+/g, ' ').trim(); if (!text) return;
    var letters = text.replace(/ /g, '').length, n = 0, half = (letters - 1) / 2, maxK = Math.max(1, Math.floor(half));
    var html = '<span class="sr-only">' + text.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span><span aria-hidden="true">';
    text.split(' ').forEach(function (w, wi) {
      if (wi) html += ' ';
      html += '<span class="cw">';
      Array.prototype.forEach.call(w, function (ch) {
        var k = Math.min(n, letters - 1 - n), safe = ch.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        html += mode === 'calm' ? '<span class="cl" style="--i:' + n + '">' + safe + '</span>' : '<span class="cl" style="--d:' + Math.round(k / maxK * 180) + 'ms;--dx:' + (n < half ? '-.35em' : n > half ? '.35em' : '0') + '">' + safe + '</span>';
        n++;
      });
      html += '</span>';
    });
    el.innerHTML = html + '</span>';
  }
  if (!RM.matches) { $$('[data-calm]').forEach(function (el) { split(el, 'calm'); }); }

  /* ---------- reveal on scroll (400 ms at most), band rules drawing in, counters */
  var rv = $$('[data-rv], .eband'), ci = RM.matches ? [] : $$('[data-cinch]'), counters = RM.matches ? [] : $$('[data-count]');
  ci.forEach(function (el) { if (el.getBoundingClientRect().top > W.innerHeight) { split(el, 'cinch'); el.classList.add('is-wait'); } });
  function count(el) {
    var to = parseFloat(el.getAttribute('data-count')), dec = +(el.getAttribute('data-dec') || 0), suf = el.getAttribute('data-suffix') || '', t0 = null, dur = 1100;
    function f(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = (to * e).toFixed(dec) + suf; if (p < 1) requestAnimationFrame(f); else el.textContent = to.toFixed(dec) + suf; }
    requestAnimationFrame(f);
  }
  if ('IntersectionObserver' in W) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; var el = e.target; io.unobserve(el); if (el.hasAttribute('data-count')) count(el); else { el.classList.add('is-in'); el.classList.remove('is-wait'); } }); }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    rv.concat(ci.filter(function (el) { return el.classList.contains('is-wait'); }), counters).forEach(function (el) { io.observe(el); });
    setTimeout(function () { rv.concat(ci).forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < W.innerHeight && r.bottom > 0) { el.classList.add('is-in'); el.classList.remove('is-wait'); } }); }, 2500);
  } else rv.concat(ci).forEach(function (el) { el.classList.add('is-in'); el.classList.remove('is-wait'); });

  /* ---------- parallax: a few planes move at their own depth */
  var planes = RM.matches ? [] : $$('[data-depth]'), ticking = false;
  function para() { ticking = false; var vh = W.innerHeight; planes.forEach(function (el) { var r = el.getBoundingClientRect(); if (r.bottom < -200 || r.top > vh + 200) return; var off = (r.top + r.height / 2 - vh / 2) * -parseFloat(el.getAttribute('data-depth')); el.style.translate = '0 ' + off.toFixed(1) + 'px'; }); }
  if (planes.length) { W.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(para); } }, { passive: true }); para(); }

  /* ---------- tilt + a pendant-lamp spotlight that follows the cursor (fine pointers only, 6 degrees at most) */
  if (FINE.matches && !RM.matches) $$('[data-tilt]').forEach(function (el) {
    el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; el.style.setProperty('--ry', ((x - 0.5) * 12).toFixed(2) + 'deg'); el.style.setProperty('--rx', ((0.5 - y) * 9).toFixed(2) + 'deg'); el.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--my', (y * 100).toFixed(1) + '%'); });
    el.addEventListener('pointerleave', function () { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });

  /* ---------- marquee stops on touch too */
  $$('[data-marquee]').forEach(function (m) { var t; m.addEventListener('touchstart', function () { clearTimeout(t); m.classList.add('is-paused'); }, { passive: true }); m.addEventListener('touchend', function () { t = setTimeout(function () { m.classList.remove('is-paused'); }, 1600); }); });

  /* ---------- review card stack: swipe, drag or arrows */
  $$('[data-stack]').forEach(function (st) {
    var cards = $$('.scard', st), order = cards.map(function (c, i) { return i; }), live = d.createElement('p'); live.className = 'sr-only'; live.setAttribute('aria-live', 'polite'); st.appendChild(live);
    $('.stack__cards', st).removeAttribute('aria-live');
    function render(say) { order.forEach(function (ci, pos) { var c = cards[ci]; c.setAttribute('data-pos', String(Math.min(pos, 3))); c.style.transform = ''; c.setAttribute('aria-hidden', pos ? 'true' : 'false'); }); if (say) { var f = cards[order[0]]; live.textContent = f.getAttribute('aria-label') + ': ' + $('h3', f).textContent; } }
    function next() { order.push(order.shift()); render(true); } function prev() { order.unshift(order.pop()); render(true); }
    $('[data-stack-next]', st).addEventListener('click', next); $('[data-stack-prev]', st).addEventListener('click', prev);
    st.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { e.preventDefault(); next(); } if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); } });
    var x0 = 0, dx = 0, drag = null;
    st.addEventListener('pointerdown', function (e) { var c = e.target.closest('.scard'); if (!c || c.getAttribute('data-pos') !== '0' || e.button > 0) return; drag = c; x0 = e.clientX; dx = 0; c.classList.add('is-drag'); c.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', function (e) { if (!drag) return; dx = e.clientX - x0; drag.style.transform = 'translateX(' + dx + 'px) rotate(' + (dx / 24).toFixed(2) + 'deg)'; });
    function up() { if (!drag) return; var c = drag; drag = null; c.classList.remove('is-drag'); if (Math.abs(dx) > 70) { dx > 0 ? prev() : next(); } else c.style.transform = ''; }
    st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
    render(false);
  });

  /* ---------- the Room: a short loop, only on screen, never under reduced motion or Save-Data */
  $$('[data-room]').forEach(function (room) {
    var v = $('[data-loop-video]', room), btn = $('[data-video-toggle]', room), lab = $('[data-video-label]', room), user = false;
    var save = navigator.connection && navigator.connection.saveData;
    if (!v || RM.matches || save) return;
    btn.hidden = false;
    v.addEventListener('playing', function () { room.classList.add('is-playing'); });
    function play() { if (user) return; v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
    if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { if (es[0].isIntersecting) play(); else v.pause(); }, { threshold: 0.2 }).observe(room);
    btn.addEventListener('click', function () { user = !user; btn.setAttribute('aria-pressed', user ? 'true' : 'false'); lab.textContent = user ? 'Play motion' : 'Pause motion'; if (user) v.pause(); else { var p = v.play(); if (p && p.catch) p.catch(function () {}); } });
  });

  /* ---------- contact: opens the visitor's own email app; nothing is sent from the page */
  $$('form[data-mailto]').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var n = f.name.value.trim(), m = f.email.value.trim(), t = f.message.value.trim(), err = $('[data-form-err]', f);
      if (!n || !t || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) { err.hidden = false; return; } err.hidden = true;
      location.href = 'mailto:' + f.getAttribute('data-mailto') + '?subject=' + encodeURIComponent('Message from ' + n) + '&body=' + encodeURIComponent(t + '\n\n' + n + '\n' + m);
    });
  });
})();
