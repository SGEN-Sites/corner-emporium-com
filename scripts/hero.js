/* hero.js: "Worth finding." The photo's sky drifts slowly left to right and its light warms and cools: a WebGL layer
   drawn only where the sky mask says sky, so the building, the sign and the painted stack never move by a pixel. A few
   small dark birds in loose groups at three depths drift across the open sky, flapping gently; they stay above the roof
   line and climb as they go, so they never come near the sign. Now and then an airliner crosses the top of the sky, its
   lights blinking and its contrail catching the last of the light. Birds and plane are clipped by the same mask, so
   they pass behind the stack. The photo shifts a few pixels with the cursor and on scroll, and the heading's letters
   warm and lift near the cursor. One button pauses all of it, and it all pauses off screen and in a hidden tab.
   Nothing moves under prefers-reduced-motion; there is no WebGL layer without WebGL or with Save-Data on. */
(function () {
  'use strict';
  var W = window, d = document;
  var hero = d.querySelector('[data-hero]'); if (!hero) return;
  var plate = hero.querySelector('[data-hero-plate]'), cv = hero.querySelector('[data-birds]'), img = hero.querySelector('.hero__pic img');
  var btn = hero.querySelector('[data-birds-toggle]'), lab = hero.querySelector('[data-birds-label]'), h1 = hero.querySelector('.hero__h');
  var SCRIPT = d.currentScript && d.currentScript.src;
  var RMQ = W.matchMedia('(prefers-reduced-motion: reduce)'), FINE = W.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var conn = navigator.connection, LITE = !!(conn && conn.saveData);
  if (RMQ.matches || !plate || !cv || !img || !cv.getContext) return;
  var ctx = cv.getContext('2d'); if (!ctx) return;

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
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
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
    var nw = img.naturalWidth || 2688, nh = img.naturalHeight || 1512, ir = img.getBoundingClientRect(), op = getComputedStyle(img).objectPosition;
    var pos = op.split(' ').map(function (v) { return parseFloat(v) / 100; });
    var s = Math.max(ir.width / nw, ir.height / nh), dw = nw * s, dh = nh * s;
    map = { ox: (ir.left - r.left) + (ir.width - dw) * (isNaN(pos[0]) ? 0.5 : pos[0]), oy: (ir.top - r.top) + (ir.height - dh) * (isNaN(pos[1]) ? 0.5 : pos[1]), dw: dw, dh: dh, crop: /worth-finding-sign/.test(img.currentSrc || '') };
    var hdr = d.querySelector('[data-hdr]'); hh = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom - r.top) : 0;
    hero.style.setProperty('--hl-mp', op); /* the mask sits on the canvas exactly as the photo sits in its box */
    if (sky) sky.size();
    if (!live()) paint(0); /* resizing clears the canvases: draw the paused scene again */
  }
  /* photo coordinates to canvas pixels, through the phone crop when that file is showing; and back */
  function px(x, y) { if (map.crop) { x = (x - CROP.x) / CROP.w; y = (y - CROP.y) / CROP.h; } return [map.ox + x * map.dw, map.oy + y * map.dh]; }
  function unpx(x, y) { x = (x - map.ox) / map.dw; y = (y - map.oy) / map.dh; if (map.crop) { x = CROP.x + x * CROP.w; y = CROP.y + y * CROP.h; } return [x, y]; }
  function kpx() { return map.dw / (map.crop ? 1150 : 2688); } /* canvas pixels per pixel of the 2688 x 1512 photo */
  function headerFade(y) { return clamp01((y - hh - 4) / 18); } /* never behind the header */

  /* ---------- birds */
  function bird(x, y, s, wing, a) {
    var w = Math.sin(wing) * s * 0.3;
    ctx.globalAlpha = a; ctx.lineWidth = Math.max(1.1, s * 0.1);
    ctx.beginPath(); ctx.moveTo(x - s / 2, y - w); ctx.quadraticCurveTo(x - s * 0.22, y - w * 0.15 - s * 0.1, x, y); ctx.quadraticCurveTo(x + s * 0.22, y - w * 0.15 - s * 0.1, x + s / 2, y - w); ctx.stroke();
  }
  function birds(dt) {
    ctx.strokeStyle = '#121528'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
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
        var p = px(x, y), fade = headerFade(p[1]);
        if (p[0] < bw + span) all = false;
        if (fade > 0 && p[0] > -span && p[0] < bw + span) bird(p[0], p[1], span, b.ph, L.a * fade);
      });
      if (all) g.wait = rnd(4, 12);
    });
    ctx.globalAlpha = 1;
  }

  /* ---------- now and then an airliner crosses the top quarter of the photo, climbing a little: the first about 8 s
     in, then one every 25 to 45 s. Steady red and green lights at the wingtips, white strobes, a red beacon. A thin
     contrail forms a little way behind it, spreads, drifts and fades, warm against the dusk. Without the mask it keeps
     above the stack's top; with the mask it may pass behind the stack. */
  var plane = null, nextPlane = rnd(6, 9.5), masked = false, clock = 0, LIFE = 11;
  var ASPECT = 1512 / 2688;
  var JET = [ /* seen from below and to one side, nose to +x, in plane lengths: fuselage, near wing, far wing, tailplanes, fin */
    [[0.5, 0.004], [0.47, -0.03], [0.38, -0.036], [-0.36, -0.03], [-0.5, -0.012], [-0.5, 0.008], [-0.36, 0.03], [0.38, 0.036], [0.47, 0.03]],
    [[0.1, 0.02], [-0.11, 0.4], [-0.18, 0.4], [-0.1, 0.03]],
    [[0.06, -0.02], [-0.07, -0.24], [-0.12, -0.24], [-0.09, -0.02]],
    [[-0.36, 0.02], [-0.45, 0.14], [-0.49, 0.14], [-0.46, 0.02]],
    [[-0.37, -0.02], [-0.44, -0.09], [-0.47, -0.09], [-0.46, -0.02]],
    [[-0.33, -0.03], [-0.45, -0.2], [-0.5, -0.2], [-0.49, -0.02]],
  ];
  JET.forEach(function (poly) { /* one winding for every part, so a single nonzero fill unions them */
    var s = 0; for (var i = 0; i < poly.length; i++) { var a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; }
    if (s < 0) poly.reverse();
  });
  function launch(want, climb) {
    var k = kpx(), len = Math.max(11, 30 * k);
    var x0 = unpx(-len * 2, 0)[0], x1 = unpx(bw + len * 2, 0)[0], span = x1 - x0;
    var clear = hh + 26;
    if (btn && !btn.hidden) { /* where the pause button sits over the sky (phones), fly below it */
      var br = btn.getBoundingClientRect(), cr = cv.getBoundingClientRect();
      if (br.width && br.top - cr.top < px(0, 0.25)[1]) clear = Math.max(clear, br.bottom - cr.top + 14);
    }
    var top = Math.max(0.04, unpx(0, clear)[1]), bot = 0.25, slope = climb || rnd(0.05, 0.11), rise = slope * span;
    if (bot - top < 0.03) { nextPlane = clock + 10; return false; }  /* no open sky up there at this size */
    if (rise > (bot - top) * 0.7) { rise = (bot - top) * 0.7; slope = rise / span; }
    var y0 = want ? Math.min(bot, Math.max(top + rise, want)) : rnd(top + rise, bot);
    if (!masked) { /* stay over the stack where it stands */
      var yS = y0 - slope * (STACK_X0 - x0); if (yS > STACK_TOP - 0.025) y0 -= yS - (STACK_TOP - 0.025);
      if (y0 - rise < top) { nextPlane = clock + 10; return false; }
    }
    plane = { x0: x0, x1: x1, x: x0, y0: y0, slope: slope, v: rnd(0.052, 0.066), len: len, ang: Math.atan2(-slope * ASPECT, 1), trail: [], tt: 0, on: true, t: 0 };
    nextPlane = clock + rnd(25, 45);
    return true;
  }
  function yPlane(P, x) { return P.y0 - P.slope * (x - P.x0); }
  /* a point of the plane's outline (in plane lengths) to canvas pixels */
  function at(P, c, lx, ly) { var cs = Math.cos(P.ang), sn = Math.sin(P.ang); return [c[0] + (lx * cs - ly * sn) * P.len, c[1] + (lx * sn + ly * cs) * P.len]; }
  function glow(x, y, r, rgb, a) {
    if (a <= 0.01) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a.toFixed(3) + ')'); g.addColorStop(0.35, 'rgba(' + rgb + ',' + (a * 0.45).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  /* the contrail as one soft band: widening with age, its brightness along it from a gradient (a gap behind the plane,
     strongest a second or two back, gone by LIFE) */
  function contrail(P) {
    var T = P.trail, n = T.length; if (n < 3) return;
    var pts = T.map(function (o) { return px(o.x, o.y); }), a0 = pts[0], a1 = pts[n - 1];
    [[2.6, 0.28, '255,214,165'], [1, 1, '255,241,218']].forEach(function (Ly) {
      var up = [], dn = [], i;
      for (i = 0; i < n; i++) {
        var p = pts[i], pa = pts[Math.max(0, i - 1)], pb = pts[Math.min(n - 1, i + 1)];
        var dx = pb[0] - pa[0], dy = pb[1] - pa[1], dl = Math.sqrt(dx * dx + dy * dy) || 1, w = Math.max(0.45, P.len * (0.024 + 0.016 * T[i].age)) * Ly[0];
        up.push([p[0] - dy / dl * w, p[1] + dx / dl * w]); dn.push([p[0] + dy / dl * w, p[1] - dx / dl * w]);
      }
      ctx.beginPath(); ctx.moveTo(up[0][0], up[0][1]);
      for (i = 1; i < n; i++) ctx.lineTo(up[i][0], up[i][1]);
      for (i = n - 1; i >= 0; i--) ctx.lineTo(dn[i][0], dn[i][1]);
      ctx.closePath();
      var g = ctx.createLinearGradient(a0[0], a0[1], a1[0], a1[1]);
      for (var j = 0; j <= 10; j++) {
        var age = T[Math.round(j / 10 * (n - 1))].age, live = 1 - age / LIFE;
        g.addColorStop(j / 10, 'rgba(' + Ly[2] + ',' + (0.55 * clamp01((age - 0.2) / 0.8) * live * live * Ly[1]).toFixed(3) + ')');
      }
      ctx.fillStyle = g; ctx.fill();
    });
  }
  function planeStep(dt) {
    if (!plane) { if (clock >= nextPlane) launch(); if (!plane) return; }
    var P = plane, k = kpx(), T = P.trail, i;
    if (P.on) {
      P.x += P.v * dt; P.t += dt; P.tt -= dt;
      if (P.tt <= 0) { /* the engines are a little behind the middle of the plane */
        P.tt = 0.1;
        T.push({ x: P.x - 0.3 * P.len * Math.cos(P.ang) / (k * 2688), y: yPlane(P, P.x) - 0.3 * P.len * Math.sin(P.ang) / (k * 1512), age: 0 });
      }
      if (P.x > P.x1) P.on = false;
    }
    for (i = 0; i < T.length; i++) { T[i].age += dt; T[i].x += 0.0009 * dt; T[i].y += 0.00025 * dt; } /* the wind */
    while (T.length && T[0].age > LIFE) T.shift();
    contrail(P);
    if (P.on) {
      var c = px(P.x, yPlane(P, P.x)), fade = headerFade(c[1]);
      if (fade > 0 && c[0] > -P.len * 2 && c[0] < bw + P.len * 2) {
        ctx.globalAlpha = 0.9 * fade; ctx.fillStyle = '#161a31'; ctx.beginPath();
        JET.forEach(function (poly) { poly.forEach(function (pt, j) { var v = at(P, c, pt[0], pt[1]); if (j) ctx.lineTo(v[0], v[1]); else ctx.moveTo(v[0], v[1]); }); ctx.closePath(); });
        ctx.fill(); ctx.globalAlpha = 1;
        /* steady red on the far wingtip and green on the near one, white strobes twice every 1.3 s, a red beacon once a second */
        var near = at(P, c, -0.15, 0.4), far = at(P, c, -0.1, -0.24), tail = at(P, c, -0.5, 0), belly = at(P, c, 0.02, 0.035);
        var r = Math.max(1.3, P.len * 0.09), st = P.t % 1.3, strobe = st < 0.06 || (st > 0.2 && st < 0.26), beacon = (P.t + 0.45) % 1 < 0.12;
        glow(far[0], far[1], r, '255,74,62', 0.85 * fade);
        glow(near[0], near[1], r, '96,255,160', 0.8 * fade);
        if (strobe) { glow(near[0], near[1], r * 2, '255,255,255', fade); glow(far[0], far[1], r * 2, '255,255,255', fade); glow(tail[0], tail[1], r * 1.5, '255,255,255', 0.9 * fade); }
        if (beacon) glow(belly[0], belly[1], r * 1.6, '255,64,52', 0.9 * fade);
      }
    }
    if (!P.on && !T.length) plane = null;
  }

  /* ---------- the sky: a WebGL layer over the photo. It samples the photo again a little upwind, in two phases half a
     cycle apart and crossfaded, so the clouds drift without ever jumping back. How far it samples is scaled by the
     mask's distance channel: full strength out in the open sky, nothing at all near a roof, the sign, the stack, the
     wires or the tree, so no building pixel is ever pulled into the sky. Soft patches of light drift through, and
     about once a minute the light warms a little and cools again. */
  var VS = 'attribute vec2 p;uniform vec2 S;varying vec2 v;void main(){v=vec2((p.x*.5+.5)*S.x,(.5-p.y*.5)*S.y);gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'uniform sampler2D P,M;uniform vec4 R;uniform vec2 I,Y,A;uniform float T,F;varying vec2 v;',
    'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}',
    'void main(){',
    ' vec2 uv=(v-R.xy)/R.zw;',
    ' if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)discard;',
    ' vec4 m=texture2D(M,uv);',
    ' if(m.a<.004||m.r<.002)discard;',
    ' float s=smoothstep(0.,1.,m.r);',
    ' float yn=uv.y*Y.x+Y.y;',
    ' vec2 q=uv*A;',
    ' float spd=9.*mix(1.3,.75,smoothstep(.05,.6,yn));',
    ' float ph=T/6.+.55*n(q*2.6+vec2(T*.013,0.));',
    ' vec2 f=vec2(1.,(n(q*1.7+7.3)-.5)*.16)*spd*6.*s*I;',
    ' float a=fract(ph),b=fract(ph+.5);',
    ' vec3 c=mix(texture2D(P,uv-f*(a-.5)).rgb,texture2D(P,uv-f*(b-.5)).rgb,abs(a-.5)*2.);',
    ' float l=dot(c,vec3(.299,.587,.114));',
    ' c*=1.+(n(q*1.3+vec2(T*.011,T*.003))-.5)*.09*s;',
    ' c*=mix(vec3(1.),vec3(1.05,1.005,.93),(.5+.5*sin(T*.1047))*smoothstep(.18,.75,l)*s*.6);',
    ' float k=m.a*smoothstep(0.,.04,m.r)*F;',
    ' gl_FragColor=vec4(c*k,k);',
    '}',
  ].join('\n');
  /* yn: 0 at the top of the photo, 1 at the bottom. spd: photo pixels a second (7 to 12, about 4 to 7 on screen), the
     upper sky a touch faster. ph: a 6 s cycle whose phase varies across the sky, so it never pulses all at once. A
     sample is at most 36 photo pixels from where it is drawn, scaled down by the distance channel (full strength 96
     pixels from an edge), which keeps it nearer than the nearest thing that is not sky. k: the layer covers only
     where the distance channel has begun to rise, a few pixels inside the sky, so it never draws over an edge pixel
     of the building, the sign or the stack; the mask's alpha reaches a pixel further out, for the birds' canvas. */
  var sky = null, maskImg = null, maskCrop = null;
  function asset(name) { try { return new URL('../assets/img/hero/' + name, SCRIPT || d.baseURI).href; } catch (e) { return ''; } }
  function unmask() { masked = false; maskImg = null; maskCrop = null; hero.classList.remove('hl-mask', 'hl-mask--m'); }
  function loadMask() {
    if (LITE || !map) return;
    var crop = map.crop, im = new Image();
    im.decoding = 'async'; im.crossOrigin = 'anonymous'; /* the same request mode as the CSS mask, so it is fetched once */
    im.onload = function () {
      if (!map || crop !== map.crop) return;
      maskImg = im; maskCrop = crop; masked = true;
      hero.classList.add('hl-mask'); hero.classList.toggle('hl-mask--m', crop);
      if (sky) { sky.textures(); sky.size(); } else skyStart();
    };
    im.src = asset(crop ? 'worth-finding-sign-sky.webp' : 'worth-finding-sky.webp');
  }
  function shader(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  function skyStart() {
    if (sky || LITE || !maskImg || !W.WebGLRenderingContext) return;
    var c = d.createElement('canvas'), gl = null;
    c.className = 'hl-sky'; c.setAttribute('aria-hidden', 'true');
    try { gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) { gl = null; }
    if (!gl) return;
    var hp = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    var vs = shader(gl, gl.VERTEX_SHADER, VS), fs = shader(gl, gl.FRAGMENT_SHADER, 'precision ' + (hp && hp.precision > 0 ? 'highp' : 'mediump') + ' float;\n' + FS);
    if (!vs || !fs) return;
    var pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var u = {}; ['P', 'M', 'R', 'I', 'Y', 'A', 'T', 'F', 'S'].forEach(function (k) { u[k] = gl.getUniformLocation(pr, k); });
    gl.uniform1i(u.P, 0); gl.uniform1i(u.M, 1); gl.clearColor(0, 0, 0, 0);
    var tP = gl.createTexture(), tM = gl.createTexture();
    function up(unit, t, src, fmt) {
      gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src);
    }
    function render() { gl.clear(gl.COLOR_BUFFER_BIT); if (!sky.ok) return; gl.uniform1f(u.T, clock); gl.uniform1f(u.F, sky.fade * sky.fade * (3 - 2 * sky.fade)); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    sky = { c: c, fade: 0, acc: 0, ok: false };
    sky.textures = function () { /* the photo as the page shows it now, and the mask made for that file */
      sky.ok = false; sky.src = img.currentSrc;
      if (maskImg && maskCrop === map.crop) {
        try { up(0, tP, img, gl.RGB); up(1, tM, maskImg, gl.RGBA); sky.ok = gl.getError() === gl.NO_ERROR; } catch (e) { sky.ok = false; }
        var mw = map.crop ? 1150 : 2688, mh = map.crop ? 1438 : 1512;
        gl.uniform2f(u.I, 1 / mw, 1 / mh); gl.uniform2f(u.Y, mh / 1512, map.crop ? 74 / 1512 : 0); gl.uniform2f(u.A, mw / mh, 1);
      }
      if (!sky.ok) { sky.fade = 0; render(); }
    };
    sky.size = function () {
      var w = Math.round(bw * dpr), h = Math.round(bh * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(u.S, bw, bh); gl.uniform4f(u.R, map.ox, map.oy, map.dw, map.dh);
      render(); /* a resize clears the layer: draw it again now, even when paused */
    };
    sky.draw = function (dt) {
      if (!sky.ok) return;
      sky.acc += dt; if (sky.acc < 0.032) return; /* about 30 frames a second is plenty for clouds */
      sky.fade = Math.min(1, sky.fade + Math.min(sky.acc, 0.1) / 2.4); sky.acc = 0;
      render();
    };
    c.addEventListener('webglcontextlost', function (e) { e.preventDefault(); if (c.parentNode) c.parentNode.removeChild(c); sky = null; });
    plate.insertBefore(c, cv);
    sky.textures();
    if (!sky.ok) { plate.removeChild(c); sky = null; return; }
    sky.size(); go();
  }

  /* ---------- one loop for all of it */
  var run = true, inView = true, last = 0, raf = 0;
  function live() { return run && inView && !d.hidden && !!map; }
  function paint(dt) { if (!map) return; ctx.clearRect(0, 0, bw, bh); birds(dt); planeStep(dt); if (sky) sky.draw(dt); }
  function frame(t) {
    raf = 0; if (!live()) return;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; clock += dt;
    paint(dt);
    raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && live()) { last = 0; raf = requestAnimationFrame(frame); } }

  /* the photo moves a few pixels with the cursor (not while paused) and on scroll */
  var tx = 0, ty = 0, cx = 0, cy = 0, sy = 0, moving = 0;
  function shift() { moving = 0; cx += (tx - cx) * 0.08; cy += (ty - cy) * 0.08; plate.style.transform = 'translate3d(' + cx.toFixed(2) + 'px,' + (cy + sy).toFixed(2) + 'px,0)'; if (Math.abs(tx - cx) > 0.05 || Math.abs(ty - cy) > 0.05) moving = requestAnimationFrame(shift); }
  if (FINE) hero.addEventListener('pointermove', function (e) { if (!run) return; var r = hero.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * -12; ty = ((e.clientY - r.top) / r.height - 0.5) * -8; if (!moving) moving = requestAnimationFrame(shift); });
  W.addEventListener('scroll', function () { var y = W.scrollY; if (y > W.innerHeight * 1.2) return; sy = Math.min(14, y * 0.04); if (!moving) moving = requestAnimationFrame(shift); }, { passive: true });

  /* ---------- the heading: letters near the cursor lift a little and warm toward gold, and a soft light crosses the
     words as the cursor arrives. site.js has already split the letters (the words stay whole for screen readers). */
  function heading() {
    if (!h1 || !FINE) return;
    var L = [], op = null, fs = 100, wide = 1, lo = 0, near = false, ex = 0, ey = 0, sweep = -1, cool = 0, hr = 0, tl = 0;
    function measure() {
      var cl = h1.querySelectorAll('.cl'); L = []; if (!cl.length) return;
      op = cl[0].offsetParent; fs = parseFloat(getComputedStyle(h1).fontSize) || 100;
      var a = 1e9, b = -1e9;
      L = Array.prototype.map.call(cl, function (el) {
        if (!el.hasAttribute('data-ch')) el.setAttribute('data-ch', el.textContent);
        var o = { el: el, l: el.offsetLeft, w: el.offsetWidth || 1, x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight * 0.55, p: 0, k: '' };
        a = Math.min(a, o.l); b = Math.max(b, o.l + o.w); return o;
      });
      lo = a; wide = Math.max(1, b - a);
    }
    function tick(t) {
      hr = 0;
      var dt = tl ? Math.min(0.05, (t - tl) / 1000) : 0.016; tl = t;
      var R = fs * 0.62, k = 1 - Math.exp(-dt * 11), busy = false, sx = null, env = 0;
      if (sweep >= 0) {
        sweep += dt / 1.15;
        if (sweep >= 1) sweep = -1;
        else { var e = sweep < 0.5 ? 4 * sweep * sweep * sweep : 1 - Math.pow(-2 * sweep + 2, 3) / 2; sx = lo - fs * 0.6 + e * (wide + fs * 1.2); env = Math.sin(Math.PI * sweep); busy = true; }
      }
      L.forEach(function (o) {
        var tp = 0;
        if (near) { var dx = ex - o.x, dy = (ey - o.y) * 1.15; tp = Math.exp(-(dx * dx + dy * dy) / (2 * R * R)); }
        o.p += (tp - o.p) * k; if (Math.abs(tp - o.p) < 0.001) o.p = tp; else busy = true;
        var c = sx === null ? -1 : Math.max(-1, Math.min(2.5, (sx - o.l) / o.w)), s = sx === null ? 0 : env, g = s * Math.exp(-(c - 0.5) * (c - 0.5) / 0.72);
        var key = o.p.toFixed(3) + '|' + s.toFixed(2) + '|' + c.toFixed(2) + '|' + g.toFixed(2);
        if (key !== o.k) { o.k = key; o.el.style.setProperty('--hl-p', o.p.toFixed(3)); o.el.style.setProperty('--hl-s', s.toFixed(2)); o.el.style.setProperty('--hl-c', c.toFixed(2)); o.el.style.setProperty('--hl-g', g.toFixed(2)); }
      });
      if (busy) hr = requestAnimationFrame(tick); else tl = 0;
    }
    function kick() { if (!hr) { tl = 0; hr = requestAnimationFrame(tick); } }
    hero.addEventListener('pointermove', function (e) {
      if (!run) return;
      if (!L.length) measure(); if (!L.length || !op) return;
      var r = op.getBoundingClientRect(), hb = h1.getBoundingClientRect(), m = fs * 0.9, was = near;
      near = e.clientX > hb.left - m && e.clientX < hb.right + m && e.clientY > hb.top - m && e.clientY < hb.bottom + m;
      ex = e.clientX - r.left - op.clientLeft; ey = e.clientY - r.top - op.clientTop;
      if (near || was) kick();
    });
    hero.addEventListener('pointerleave', function () { if (near) { near = false; kick(); } });
    h1.addEventListener('pointerenter', function (e) {
      if (!run || e.pointerType === 'touch') return;
      if (!L.length) measure();
      var now = Date.now(); if (L.length && sweep < 0 && now > cool) { sweep = 0; cool = now + 2600; kick(); }
    });
    var mt; W.addEventListener('resize', function () { clearTimeout(mt); mt = setTimeout(function () { if (L.length) measure(); }, 150); });
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { if (L.length) measure(); });
    /* paused: the letters settle at once, and until play only the still colour change (hero-life.css) is left */
    return function () {
      if (hr) { cancelAnimationFrame(hr); hr = 0; } tl = 0; near = false; sweep = -1;
      L.forEach(function (o) { o.p = 0; o.k = ''; ['--hl-p', '--hl-s', '--hl-c', '--hl-g'].forEach(function (v) { o.el.style.removeProperty(v); }); });
    };
  }
  var settle = heading();
  /* paused by the button (or reduced motion switched on while the page is open): hl-still on the hero */
  function hush(on) { hero.classList.toggle('hl-still', on); if (on && settle) settle(); }

  /* ---------- pause: the button, off screen, a hidden tab */
  if ('IntersectionObserver' in W) new IntersectionObserver(function (es) { inView = es[0].isIntersecting; go(); }).observe(hero);
  d.addEventListener('visibilitychange', go);
  if (btn) {
    btn.hidden = false; if (lab) lab.textContent = 'Pause motion';
    btn.addEventListener('click', function () { run = !run; hush(!run); btn.setAttribute('aria-pressed', run ? 'false' : 'true'); if (lab) lab.textContent = run ? 'Pause motion' : 'Play motion'; go(); });
  }
  if (RMQ.addEventListener) RMQ.addEventListener('change', function (e) { if (!e.matches) return; run = false; hush(true); ctx.clearRect(0, 0, bw, bh); if (sky && sky.c.parentNode) sky.c.parentNode.removeChild(sky.c); sky = null; });

  /* start: birds and plane once the photo is in; the sky's mask and layer only after the page has loaded and gone
     quiet, so the photo stays the first and largest thing painted. A different file (the phone crop, or back) means
     a different mask. */
  var started = false;
  function later(fn) {
    var idle = function () { (W.requestIdleCallback || function (f) { return setTimeout(f, 300); })(fn, { timeout: 2500 }); };
    if (d.readyState === 'complete') setTimeout(idle, 500); else W.addEventListener('load', function () { setTimeout(idle, 500); });
  }
  function refresh() {
    var was = map && map.crop; size();
    if (!started) return;
    if (was !== map.crop || (maskImg && maskCrop !== map.crop)) { unmask(); if (sky) sky.textures(); loadMask(); }
    else if (sky && sky.src !== img.currentSrc) { sky.textures(); sky.size(); } /* a larger file for a wider window */
  }
  function start() {
    if (!started) { size(); started = true; later(loadMask); go(); return; }
    refresh(); go();
  }
  img.addEventListener('load', start);
  if (img.complete && img.naturalWidth) start();
  var rt; W.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { if (started) refresh(); }, 120); });

  /* for tests: start a plane now; read the state */
  W.__hero = {
    plane: function (y, climb) { if (!map) return false; if (plane && plane.on) return true; plane = null; return launch(y, climb); }, /* y: start height (0..1 of the photo); climb: rise per width */
    state: function () {
      var at = plane && plane.on && map ? px(plane.x, yPlane(plane, plane.x)).map(Math.round) : null;
      return { run: run, live: live(), masked: masked, sky: !!(sky && sky.ok), fade: sky ? +sky.fade.toFixed(3) : 0, plane: !!(plane && plane.on), at: at, clock: +clock.toFixed(2) };
    },
  };
})();
