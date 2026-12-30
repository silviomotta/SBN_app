/* oiko: raízes que crescem e se inclinam em direção ao mouse (fundo em canvas e logo em SVG) */
(function (root) {
  'use strict';
  var PI = Math.PI;
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function wrap(a) { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  var cnt = 0;
  function fromSpec(s, d) { // ângulos em graus relativos ao ramo pai; l em unidades
    var n = { r: s.r * PI / 180, l: s.l, d: d, b: s.b || 0, ph: (cnt++) * 1.7, k: [] };
    (s.k || []).forEach(function (c) { n.k.push(fromSpec(c, d + 1)); });
    return n;
  }
  function random(rnd, depth, len, d, rel) {
    var n = { r: rel, l: len, d: d, b: (rnd() - .5) * .34, ph: rnd() * 6.28, k: [] };
    if (depth > 0) {
      var m = rnd() < .82 ? 2 : 3;
      for (var i = 0; i < m; i++) {
        var off = (.3 + rnd() * .55) * (i % 2 ? 1 : -1);
        n.k.push(random(rnd, depth - 1, len * (.62 + rnd() * .18), d + 1, off));
      }
      if (rnd() < .22) n.k.push(random(rnd, depth - 1, len * .66, d + 1, (rnd() - .5) * .4));
    }
    return n;
  }

  // opt: {px,py,str,R,gain,base,scale,t,sw,swa,grow(n)}
  function layout(n, x, y, pa, o, out) {
    var A = pa + n.r;
    if (o.swa) A += Math.sin(o.t * o.sw + n.ph) * o.swa * (1 + n.d * .3);
    if (o.str > 0.001) {
      var dx = o.px - x, dy = o.py - y, dist = Math.sqrt(dx * dx + dy * dy);
      var infl = o.base + (1 - o.base) * Math.exp(-dist / o.R);
      A += clamp(wrap(Math.atan2(dy, dx) - A), -1.05, 1.05) * o.gain * o.str * infl * (.22 + .2 * n.d);
    }
    var g = o.grow ? o.grow(n) : 1;
    if (g <= 0) return;
    var L = n.l * o.scale * g;
    var x1 = x + Math.cos(A) * L, y1 = y + Math.sin(A) * L;
    out.push({ x0: x, y0: y, x1: x1, y1: y1,
      cx: (x + x1) / 2 - Math.sin(A) * L * n.b, cy: (y + y1) / 2 + Math.cos(A) * L * n.b,
      d: n.d, leaf: !n.k.length && g >= 1 });
    if (g < 1) return;
    for (var i = 0; i < n.k.length; i++) layout(n.k[i], x1, y1, A, o, out);
  }

  /* ---------------- logo: anel + semente ---------------- */
  var REST = { x: 37, y: 36 };
  function logoMarkup(color, semente) {
    return '<circle cx="32" cy="32" r="24" fill="none" stroke="' + color + '" stroke-width="3.2"/><circle cx="' + REST.x + '" cy="' + REST.y + '" r="7" fill="' + semente + '"/>';
  }

  /* ---------------- navegador ---------------- */
  function startBrowser() {
    var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var hover = matchMedia('(hover:hover)').matches;
    var ptr = { x: 0, y: 0, tx: 0, ty: 0, str: 0, tstr: 0 };
    var NS = 'http://www.w3.org/2000/svg';

    // logos: a semente acompanha o mouse dentro do anel
    var logos = [].map.call(document.querySelectorAll('svg[data-oiko]'), function (svg) { return { svg: svg, seed: svg.querySelector('.semente') }; });
    function moveSeed(L, px, py, str) { // px,py em unidades do viewBox
      var dx = px - 32, dy = py - 32, d = Math.sqrt(dx * dx + dy * dy) || 1;
      var m = Math.min(1, d / 14) * 12; // distância máxima do centro
      var tx = 32 + dx / d * m, ty = 32 + dy / d * m;
      L.seed.setAttribute('cx', (REST.x + (tx - REST.x) * str).toFixed(2));
      L.seed.setAttribute('cy', (REST.y + (ty - REST.y) * str).toFixed(2));
    }

    // fundo
    var cv = document.getElementById('raizes'), ctx = cv && cv.getContext('2d');
    var trees = [], W = 0, H = 0, S = 1, dpr = 1, t0 = performance.now();
    function build() {
      var rnd = mulberry(23); trees = [];
      function add(fx, fy, ang, len, depth, delay) { trees.push({ fx: fx, fy: fy, ang: ang, node: random(rnd, depth, len, 0, 0), delay: delay }); }
      for (var i = 0; i < 9; i++) add((i + .5) / 9 + (rnd() - .5) * .05, -.03, PI / 2 + (rnd() - .5) * .5, 200 + rnd() * 60, 5, rnd() * .9);
      for (var j = 0; j < 3; j++) { add(-.03, .25 + j * .27, (rnd() - .5) * .6, 190 + rnd() * 50, 5, 1 + rnd() * .6); add(1.03, .3 + j * .25, PI + (rnd() - .5) * .6, 190 + rnd() * 50, 5, 1 + rnd() * .6); }
      for (var k = 0; k < 4; k++) add((k + .6) / 4.2, 1.03, -PI / 2 + (rnd() - .5) * .5, 180 + rnd() * 50, 5, 1.3 + rnd() * .6);
    }
    function size() {
      if (!cv) return; dpr = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; S = Math.min(W, H) / 800 * 1.05;
    }
    function drawBg(now) {
      var t = (now - t0) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      var byD = [], leaves = [];
      trees.forEach(function (tr) {
        var out = [];
        layout(tr.node, tr.fx * W, tr.fy * H, tr.ang, { scale: S, px: ptr.x, py: ptr.y, str: ptr.str, R: 420 * Math.max(.7, S), gain: .75, base: 0, t: t, sw: .55, swa: reduce ? 0 : .012,
          grow: function (n) { return reduce ? 1 : clamp((t - tr.delay - n.d * .28) / .7, 0, 1); } }, out);
        out.forEach(function (s) { (byD[s.d] = byD[s.d] || []).push(s); if (s.leaf) leaves.push(s); });
      });
      byD.forEach(function (arr, d) {
        ctx.beginPath(); ctx.lineWidth = Math.max(.6, 1.9 - d * .28); ctx.strokeStyle = 'rgba(94,234,212,' + Math.max(.16, .3 - d * .035) + ')';
        arr.forEach(function (s) { ctx.moveTo(s.x0, s.y0); ctx.quadraticCurveTo(s.cx, s.cy, s.x1, s.y1); });
        ctx.stroke();
      });
      ctx.fillStyle = 'rgba(94,234,212,.5)'; ctx.beginPath();
      leaves.forEach(function (s) { ctx.moveTo(s.x1 + 1.7, s.y1); ctx.arc(s.x1, s.y1, 1.7, 0, 6.3); });
      ctx.fill();
    }

    if (cv) { build(); size(); addEventListener('resize', function () { size(); }); }

    if (hover && !reduce) {
      addEventListener('pointermove', function (e) { ptr.tx = e.clientX; ptr.ty = e.clientY; if (!ptr.on) { ptr.x = ptr.tx; ptr.y = ptr.ty; ptr.on = 1; } ptr.tstr = 1; });
      document.addEventListener('pointerleave', function () { ptr.tstr = 0; });
      addEventListener('blur', function () { ptr.tstr = 0; });
    }
    var splash = document.querySelector('.splash');
    function frame(now) {
      ptr.x += (ptr.tx - ptr.x) * .1; ptr.y += (ptr.ty - ptr.y) * .1; ptr.str += (ptr.tstr - ptr.str) * .06;
      var visible = !splash || window.scrollY < innerHeight * 1.05;
      if (cv && visible) drawBg(now);
      if (hover && !reduce) logos.forEach(function (L) {
        var r = L.svg.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || !r.width) return;
        var k = 64 / r.width; moveSeed(L, (ptr.x - r.left) * k, (ptr.y - r.top) * k, ptr.str);
      });
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  var api = { logoMarkup: logoMarkup };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startBrowser); else startBrowser();
  }
})(this);

