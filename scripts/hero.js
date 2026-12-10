/* hero.js: "Worth finding." A few small dark birds in loose groups at three depths drift left to right across the open
   sky of the photo, flapping gently. They stay in the sky above the roof line and climb as they go, so they are above the
   top of the stack before they reach it and never come near the sign. The photo shifts a few pixels with the cursor and
   on scroll. Paused off screen and by the button; nothing at all under prefers-reduced-motion. */
(function () {
  'use strict';
  var W = window, d = document;
  var hero = d.querySelector('[data-hero]'); if (!hero) return;
  var plate = hero.querySelector('[data-hero-plate]'), cv = hero.querySelector('[data-birds]'), img = hero.querySelector('.hero__pic img');
  var btn = hero.querySelector('[data-birds-toggle]'), lab = hero.querySelector('[data-birds-label]');
  if (W.matchMedia('(prefers-reduced-motion: reduce)').matches || !cv || !img || !cv.getContext) return;
  var ctx = cv.getContext('2d');

  /* the photo's open sky, in its own coordinates (0..1 of the 2688 x 1512 file). Roof line is at about 0.36,
     the stack's top at 0.175 between x 0.86 and 0.93, the sign from y 0.40 down. */
  var CROP = { x: 1470 / 2688, y: 74 / 1512, w: 1150 / 2688, h: 1438 / 1512 }; /* the phone file: sign and stack */
  var CLIMB = 0.2;       /* how far a bird rises (in photo heights) while crossing the photo's width */
  var STACK_X0 = 0.8;    /* from here on (left edge of the stack, with room for the wingspan)... */
  var STACK_TOP = 0.155; /* ...every bird is above this */
  var LAYERS = [         /* far, middle, near */
    { n: 5, span: 0.0042, min: 4, speed: 0.0065, flap: 3.1, a: 0.5, y: [0.09, 0.2] },
    { n: 4, span: 0.0068, min: 6, speed: 0.0105, flap: 2.6, a: 0.72, y: [0.12, 0.27] },
    { n: 2, span: 0.0105, min: 9, speed: 0.016, flap: 2.1, a: 0.88, y: [0.15, 0.3] },
  ];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function yAt(g, x) { return g.y0 - CLIMB * (x - g.x0); }
  /* a group's start height, chosen so it is over the stack's top by the time it reaches the stack */
  function spawn(L, x) {
    var x0 = x, yMax = Math.min(L.y[1], STACK_TOP + CLIMB * (STACK_X0 - x0) - 0.01), y0 = rnd(L.y[0], Math.max(L.y[0] + 0.005, yMax));
    var birds = []; for (var i = 0; i < L.n; i++) birds.push({ dx: i ? rnd(-0.045, 0.045) : 0, dy: i ? rnd(-0.022, 0.022) : 0, ph: rnd(0, 6.28), f: L.flap * rnd(0.85, 1.15), bob: rnd(0, 6.28), glide: 0, gt: rnd(2, 7) });
    return { L: L, x: x0, x0: x0, y0: y0, birds: birds, wait: 0 };
  }
  var groups = LAYERS.map(function (L, i) { return spawn(L, [0.12, 0.38, 0.62][i] + rnd(-0.08, 0.08)); });

  var dpr = 1, bw = 0, bh = 0, map = null, hh = 0;
  function size() {
    var r = cv.getBoundingClientRect(); dpr = Math.min(2, W.devicePixelRatio || 1); bw = r.width; bh = r.height;
    cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var nw = img.naturalWidth || 2688, nh = img.naturalHeight || 1512, ir = img.getBoundingClientRect();
    var pos = getComputedStyle(img).objectPosition.split(' ').map(function (v) { return parseFloat(v) / 100; });
    var s = Math.max(ir.width / nw, ir.height / nh), dw = nw * s, dh = nh * s;
    map = { ox: (ir.left - r.left) + (ir.width - dw) * (isNaN(pos[0]) ? 0.5 : pos[0]), oy: (ir.top - r.top) + (ir.height - dh) * (isNaN(pos[1]) ? 0.5 : pos[1]), dw: dw, dh: dh, crop: /worth-finding-sign/.test(img.currentSrc || '') };
    var hdr = d.querySelector('[data-hdr]'); hh = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom - r.top) : 0;
  }
  /* photo coordinates to canvas pixels, through the phone crop when that file is showing */
  function px(x, y) { if (map.crop) { x = (x - CROP.x) / CROP.w; y = (y - CROP.y) / CROP.h; } return [map.ox + x * map.dw, map.oy + y * map.dh]; }

  function bird(x, y, s, wing, a) {
    var w = Math.sin(wing) * s * 0.3;
    ctx.globalAlpha = a; ctx.lineWidth = Math.max(1.1, s * 0.1);
    ctx.beginPath(); ctx.moveTo(x - s / 2, y - w); ctx.quadraticCurveTo(x - s * 0.22, y - w * 0.15 - s * 0.1, x, y); ctx.quadraticCurveTo(x + s * 0.22, y - w * 0.15 - s * 0.1, x + s / 2, y - w); ctx.stroke();
  }
  var run = true, onScreen = true, last = 0, raf = 0;
  function frame(t) {
    raf = 0; if (!run || !onScreen) return;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
    ctx.clearRect(0, 0, bw, bh); ctx.strokeStyle = '#121528'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    groups.forEach(function (g, gi) {
      var L = g.L;
      if (g.wait > 0) { g.wait -= dt; if (g.wait <= 0) groups[gi] = spawn(L, -0.06); return; }
      g.x += L.speed * dt;
      var span = Math.max(L.min, L.span * map.dw), all = true;
      g.birds.forEach(function (b) {
        b.gt -= dt; if (b.gt <= 0) { b.glide = b.glide ? 0 : rnd(0.8, 1.8); b.gt = b.glide || rnd(3, 8); }
        if (!b.glide) b.ph += b.f * 6.283 * dt; else b.ph += (0.35 - Math.sin(b.ph)) * dt * 2;
        b.bob += dt * 0.6;
        var x = g.x + b.dx, y = yAt(g, x) + b.dy + Math.sin(b.bob) * 0.003;
        if (x > STACK_X0 - 0.02 && y > STACK_TOP) y = STACK_TOP;           /* belt and braces: over the stack's top */
        var p = px(x, y), fade = Math.min(1, Math.max(0, (p[1] - hh - 4) / 18)); /* never behind the header */
        if (p[0] < bw + span) all = false;
        if (fade > 0 && p[0] > -span && p[0] < bw + span) bird(p[0], p[1], span, b.ph, L.a * fade);
      });
      if (all) g.wait = rnd(4, 12);
    });
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && run && onScreen) { last = 0; raf = requestAnimationFrame(frame); } }

  /* the photo moves a few pixels with the cursor and on scroll */
  var tx = 0, ty = 0, cx = 0, cy = 0, sy = 0, moving = 0;
  function shift() { moving = 0; cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08; plate.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + (cy + sy).toFixed(2) + 'px,0)'; if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) moving = requestAnimationFrame(shift); }
  if (W.matchMedia('(hover: hover) and (pointer: fine)').matches) hero.addEventListener('pointermove', function (e) { var r = hero.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * -12; ty = ((e.clientY - r.top) / r.height - 0.5) * -8; if (!moving) moving = requestAnimationFrame(shift); });
  W.addEventListener('scroll', function () { var y = W.scrollY; if (y > W.innerHeight * 1.2) return; sy = Math.min(14, y * 0.04); if (!moving) moving = requestAnimationFrame(shift); }, { passive: true });

  if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; go(); }).observe(hero);
  d.addEventListener('visibilitychange', function () { onScreen = !d.hidden; go(); });
  if (btn) { btn.hidden = false; btn.addEventListener('click', function () { run = !run; btn.setAttribute('aria-pressed', run ? 'false' : 'true'); lab.textContent = run ? 'Pause birds' : 'Play birds'; go(); }); }
  function start() { size(); go(); }
  if (img.complete && img.naturalWidth) start(); else img.addEventListener('load', start);
  var rt; W.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 120); });
})();
