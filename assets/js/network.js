/* The living network behind the home-page hero, on screens narrower than 900px
   (wider screens get the world map in hero-map.js, which loads first).
   Nodes drift, edges appear between neighbours and fade with distance, and every
   few seconds one far-apart pair lights up in the accent colour: an "anomalous edge".
   Nothing here is essential; with reduced motion a single frame is drawn. */
(function () {
  var canvas = document.querySelector('canvas[data-network]');
  if (!canvas || !canvas.getContext || canvas.hasAttribute('data-map')) return;   // the world map (hero-map.js) took it
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 0, H = 0, nodes = [], flashes = [], raf = 0, last = 0, nextFlash = 0, visible = true;
  var pointer = { x: -1e9, y: -1e9 };
  var ink = '23,21,15', accent = '201,64,26';
  var LINK = 128;

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ink = (cs.getPropertyValue('--canvas-ink') || ink).trim();
    accent = (cs.getPropertyValue('--canvas-accent') || accent).trim();
  }

  function seed(n) {
    nodes = [];
    for (var i = 0; i < n; i++) {
      nodes.push({
        x: Math.random() * W, y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.22, vy: (Math.random() - 0.5) * 0.22,
        r: 1.2 + Math.random() * 1.9, p: Math.random() * 6.283
      });
    }
  }

  /* Keep the drawing buffer in step with the canvas's CSS box. Anything can change that
     box without a window resize (web fonts arriving, a stylesheet update, the panel being
     resized), and a stale buffer shows up as a blurry, zoomed-in network. So this runs on
     every frame and from a ResizeObserver, and only does work when something changed. */
  function sync(force) {
    var cw = canvas.clientWidth, ch = canvas.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
    if (!force && bw === canvas.width && bh === canvas.height && cw === W && ch === H) return false;
    if (!cw || !ch) return false;
    var widthChanged = Math.abs(cw - W) > 1;
    W = cw; H = ch;
    canvas.width = bw; canvas.height = bh;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (widthChanged || !nodes.length) seed(Math.round(Math.min(110, Math.max(34, (W * H) / 6200))));
    return true;
  }

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    var i, j, a, b;
    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      a.p += dt * 0.0005;
      a.x += a.vx * dt * 0.06 + Math.sin(a.p) * 0.06;
      a.y += a.vy * dt * 0.06 + Math.cos(a.p * 0.9) * 0.06;
      var dx = pointer.x - a.x, dy = pointer.y - a.y, d2 = dx * dx + dy * dy;
      if (d2 < 25600) { var pull = (1 - Math.sqrt(d2) / 160) * 0.012; a.x += dx * pull; a.y += dy * pull; }
      if (a.x < -12) a.x = W + 12; else if (a.x > W + 12) a.x = -12;
      if (a.y < -12) a.y = H + 12; else if (a.y > H + 12) a.y = -12;
    }
    ctx.lineWidth = 0.8;
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        a = nodes[i]; b = nodes[j];
        var ex = a.x - b.x, ey = a.y - b.y, d = Math.sqrt(ex * ex + ey * ey);
        if (d < LINK) {
          ctx.strokeStyle = 'rgba(' + ink + ',' + ((1 - d / LINK) * 0.55).toFixed(3) + ')';
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
    }
    for (i = flashes.length - 1; i >= 0; i--) {
      var f = flashes[i];
      f.t += dt;
      var life = f.t / f.dur;
      if (life >= 1) { flashes.splice(i, 1); continue; }
      var alpha = life < 0.15 ? life / 0.15 : 1 - (life - 0.15) / 0.85;
      a = nodes[f.a]; b = nodes[f.b];
      ctx.strokeStyle = 'rgba(' + accent + ',' + (alpha * 0.5).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.lineWidth = 0.8;
      ctx.fillStyle = 'rgba(' + accent + ',' + (alpha * 0.6).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y, 3, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, 6.283); ctx.fill();
    }
    ctx.fillStyle = 'rgba(' + ink + ',0.85)';
    for (i = 0; i < nodes.length; i++) {
      ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, nodes[i].r, 0, 6.283); ctx.fill();
    }
  }

  function spawnFlash() {
    for (var tries = 0; tries < 24; tries++) {
      var a = Math.floor(Math.random() * nodes.length), b = Math.floor(Math.random() * nodes.length);
      if (a === b) continue;
      var dx = nodes[a].x - nodes[b].x, dy = nodes[a].y - nodes[b].y, d = Math.sqrt(dx * dx + dy * dy);
      if (d > LINK * 1.6 && d < LINK * 4.5) { flashes.push({ a: a, b: b, t: 0, dur: 1700 }); return; }
    }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) { last = 0; return; }
    sync(false);
    var dt = last ? Math.min(now - last, 50) : 16;
    last = now;
    if (now > nextFlash) { spawnFlash(); nextFlash = now + 1600 + Math.random() * 2200; }
    draw(dt);
    raf = window.requestAnimationFrame(frame);
  }
  function start() { if (!raf && !reduce) raf = window.requestAnimationFrame(frame); }

  readColors();
  sync(true);
  draw(0);
  if (!reduce) {
    var hero = canvas.parentNode;
    hero.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top;
    });
    hero.addEventListener('pointerleave', function () { pointer.x = pointer.y = -1e9; });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; if (visible) start(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
    start();
  }
  function resync() { if (sync(false)) { draw(0); start(); } }
  if ('ResizeObserver' in window) new ResizeObserver(resync).observe(canvas);
  window.addEventListener('resize', resync);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(resync);
  new MutationObserver(function () { readColors(); if (reduce) draw(0); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { readColors(); if (reduce) draw(0); });
  window.addEventListener('load', function () { readColors(); if (reduce) draw(0); });   // in case this ran before the stylesheet was in
})();
