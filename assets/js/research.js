/* Research page.
   1. The keyword graph in the sidebar: a small 3D force-directed graph built from the
      papers. A node is a keyword used by at least two papers, an edge joins two keywords
      that share a paper, and a node takes the colour of the line of work its papers belong
      to most. A keyword whose papers sit in several lines (counting each paper's primary
      line only) is drawn as a ring split into those lines' colours.
      It turns slowly, can be turned by dragging, nodes can be dragged, names show on hover.
   2. Hovering a line of work in the index lights up all its tags, and hovering a tag
      lights up every line it belongs to; the cluster of the section being read is marked.
   3. The rail index follows the section being read.
   4. Sections below the fold rise into view the first time they are scrolled to. */
(function () {
  var areas = Array.prototype.slice.call(document.querySelectorAll('.area'));
  var index = {};
  Array.prototype.forEach.call(document.querySelectorAll('.index a[href^="#"]'), function (a) {
    index[a.getAttribute('href').slice(1)] = a;
  });
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var graph = null;

  /* 1 + 2: tag graph ------------------------------------------------------- */
  var box = document.querySelector('[data-graph]');
  var dataEl = document.getElementById('graph-data');
  if (box && dataEl) graph = (function () {
    var data = JSON.parse(dataEl.textContent);
    var canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d'), tip = box.querySelector('.graph-tip');
    var topicIds = data.topics.map(function (t) { return t.id; }), topicNum = {};
    data.topics.forEach(function (t) { topicNum[t.id] = t.num; });

    /* nodes are keywords used by at least two papers; an edge joins two keywords that share a paper */
    var byLabel = {}, nodes = [], links = [], linkKey = {};
    data.papers.forEach(function (paper) {
      (paper.k || []).forEach(function (k) {
        var n = byLabel[k];
        if (!n) { n = byLabel[k] = { label: k, count: 0, dist: {}, prim: {}, nb: [] }; }
        n.count += 1;
        n.prim[paper.t] = (n.prim[paper.t] || 0) + 1;
        n.dist[paper.t] = (n.dist[paper.t] || 0) + 1;
        (paper.a || []).forEach(function (t) { n.dist[t] = (n.dist[t] || 0) + 0.5; });
      });
    });
    Object.keys(byLabel).forEach(function (k) {
      var n = byLabel[k];
      if (n.count < 2) { delete byLabel[k]; return; }
      function order(w) { return function (a, b) { return w[b] - w[a] || topicIds.indexOf(a) - topicIds.indexOf(b); }; }
      n.topics = Object.keys(n.dist).sort(order(n.dist));   // every line it touches, `also` included: used for highlighting
      var prim = Object.keys(n.prim).sort(order(n.prim)), top = n.prim[prim[0]];
      n.main = prim[0];
      // a keyword is "shared" when a second primary line has at least half the papers of the first;
      // a project's `also` lines do not count here, or every tag of such a project would be a ring
      n.ring = prim.filter(function (t) { return n.prim[t] >= Math.max(1, 0.5 * top); });
      n.shared = n.ring.length > 1;
      nodes.push(n);
    });
    data.papers.forEach(function (paper) {
      var ks = (paper.k || []).filter(function (k) { return byLabel[k]; });
      for (var i = 0; i < ks.length; i++) {
        for (var j = i + 1; j < ks.length; j++) {
          var key = ks[i] < ks[j] ? ks[i] + '|' + ks[j] : ks[j] + '|' + ks[i];
          var l = linkKey[key];
          if (!l) { l = linkKey[key] = { a: byLabel[ks[i]], b: byLabel[ks[j]], w: 0, topic: paper.t }; links.push(l); }
          l.w += 1;
        }
      }
    });
    links.forEach(function (l) {
      l.L = Math.max(22, 34 - 4 * l.w);
      if (l.a.nb.indexOf(l.b) < 0) l.a.nb.push(l.b);
      if (l.b.nb.indexOf(l.a) < 0) l.b.nb.push(l.a);
    });
    var centre = {};
    topicIds.forEach(function (id, i) {
      var t = (i / topicIds.length) * Math.PI * 2;
      centre[id] = { x: Math.cos(t) * 50, y: Math.sin(t) * 50, z: (i % 2 ? 1 : -1) * 24 };
    });
    nodes.forEach(function (n) {
      var cx = 0, cy = 0, cz = 0, w = 0;
      n.topics.forEach(function (id) { var d = n.dist[id]; cx += centre[id].x * d; cy += centre[id].y * d; cz += centre[id].z * d; w += d; });
      n.x = cx / w + (Math.random() - 0.5) * 28; n.y = cy / w + (Math.random() - 0.5) * 28; n.z = cz / w + (Math.random() - 0.5) * 28;
      n.vx = n.vy = n.vz = 0; n.fx = null;
    });

    /* the force simulation, in layout space */
    var alpha = 1;
    function tick() {
      var i, j, a, b, dx, dy, dz, d2, d, f;
      for (i = 0; i < nodes.length; i++) {
        for (j = i + 1; j < nodes.length; j++) {
          a = nodes[i]; b = nodes[j];
          dx = b.x - a.x; dy = b.y - a.y; dz = b.z - a.z; d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < 1) { d2 = 1; dx = Math.random() - 0.5; dy = Math.random() - 0.5; dz = Math.random() - 0.5; }
          f = Math.min(4, (alpha * 560) / (d2 * Math.sqrt(d2)));
          a.vx -= dx * f; a.vy -= dy * f; a.vz -= dz * f;
          b.vx += dx * f; b.vy += dy * f; b.vz += dz * f;
        }
      }
      links.forEach(function (l) {
        dx = l.b.x - l.a.x; dy = l.b.y - l.a.y; dz = l.b.z - l.a.z;
        d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        f = ((d - l.L) / d) * 0.04 * alpha;
        l.a.vx += dx * f; l.a.vy += dy * f; l.a.vz += dz * f;
        l.b.vx -= dx * f; l.b.vy -= dy * f; l.b.vz -= dz * f;
      });
      nodes.forEach(function (n) {
        n.vx -= n.x * 0.004 * alpha; n.vy -= n.y * 0.004 * alpha; n.vz -= n.z * 0.004 * alpha;
        n.vx *= 0.55; n.vy *= 0.55; n.vz *= 0.55;
        if (n.fx !== null) { n.x = n.fx; n.y = n.fy; n.z = n.fz; n.vx = n.vy = n.vz = 0; }
        else { n.x += n.vx; n.y += n.vy; n.z += n.vz; }
      });
      alpha += (0 - alpha) * 0.025;
    }
    for (var warm = 0; warm < 150; warm++) tick();   // settle before the first paint
    alpha = 0.05;

    /* view: rotation, projection, drawing */
    var yaw = 0.6, pitch = -0.35, yawV = 0, pitchV = 0, AUTO = reduce ? 0 : 0.05;
    var W = 0, H = 0, scale = 1;
    var ink = '23,21,15', paper = '#f6f2ea', col = {};
    var hover = null, focus = null, current = null, down = null, dragNode = null, moved = 0;

    function hexToRgb(h) {
      h = h.replace('#', '');
      if (h.length === 3) h = h.replace(/(.)/g, '$1$1');
      var v = parseInt(h, 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255].join(',');
    }
    var colorsOk = false;   // false until the stylesheet's colours have been read
    function readColors() {
      var cs = getComputedStyle(document.documentElement);
      ink = (cs.getPropertyValue('--canvas-ink') || ink).trim();
      paper = (cs.getPropertyValue('--paper') || paper).trim();
      colorsOk = true;
      topicIds.forEach(function (id) {
        var v = cs.getPropertyValue('--t-' + id).trim();
        if (v.charAt(0) === '#') col[id] = hexToRgb(v);
        else { col[id] = ink; colorsOk = false; }
      });
    }
    function sync() {
      var cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      var bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
      if (!cw || !ch) return;
      if (bw !== canvas.width || bh !== canvas.height || cw !== W || ch !== H) {
        W = cw; H = ch; canvas.width = bw; canvas.height = bh;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        scale = 0;                                        // refitted on the next frame
      }
    }
    function fit() {   // keep the whole graph inside the box, with room for the perspective
      var maxR = 1;
      nodes.forEach(function (n) { var r = Math.sqrt(n.x * n.x + n.y * n.y + n.z * n.z); if (r > maxR) maxR = r; });
      var target = (Math.min(W, H) / 2 - 8) / (maxR * 1.08);
      scale = scale ? scale + (target - scale) * 0.08 : target;
    }
    function project() {
      fit();
      var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cx = W / 2, ch = H / 2;
      nodes.forEach(function (n) {
        var x = n.x * cy + n.z * sy, z = -n.x * sy + n.z * cy;
        var y = n.y * cp - z * sp; z = n.y * sp + z * cp;
        n.pz = z;
        var p = 1 + z / 420;
        n.sx = cx + x * scale * p; n.sy = ch + y * scale * p;
        n.sr = (n.shared ? 2.9 : 2.3 + Math.min(n.count, 6) * 0.12) * p;
        n.depth = Math.max(0, Math.min(1, (z + 95) / 190));
      });
    }
    function unproject(sx, sy, z) {   // screen point at depth z -> layout coordinates
      var p = 1 + z / 420, x = (sx - W / 2) / (scale * p), y = (sy - H / 2) / (scale * p);
      var cy = Math.cos(yaw), sy2 = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      var ly = y * cp + z * sp, lz = -y * sp + z * cp;
      var lx = x * cy - lz * sy2; lz = x * sy2 + lz * cy;
      return { x: lx, y: ly, z: lz };
    }
    function inTopic(n, id) { return !!id && n.topics.indexOf(id) >= 0; }
    function nodeState(n) {
      if (hover) return n === hover ? 'hot' : (hover.nb.indexOf(n) >= 0 ? 'near' : 'dim');
      if (focus) return inTopic(n, focus) ? 'hot' : 'dim';
      return 'normal';
    }
    function linkState(l) {
      if (hover) return (l.a === hover || l.b === hover) ? 'hot' : 'dim';
      if (focus) return (inTopic(l.a, focus) && inTopic(l.b, focus)) ? 'hot' : 'dim';
      return (inTopic(l.a, current) && inTopic(l.b, current)) ? 'near' : 'normal';
    }
    function render() {
      ctx.clearRect(0, 0, W, H);
      project();
      links.forEach(function (l) {
        var st = linkState(l), d = Math.min(l.a.depth, l.b.depth), a;
        if (st === 'dim') a = 0.03; else if (st === 'hot') a = 0.45 + 0.45 * d; else if (st === 'near') a = 0.2 + 0.35 * d; else a = 0.08 + 0.22 * d;
        ctx.strokeStyle = 'rgba(' + col[l.topic] + ',' + a.toFixed(3) + ')';
        ctx.lineWidth = st === 'hot' ? 1.1 : 0.8;
        ctx.beginPath(); ctx.moveTo(l.a.sx, l.a.sy); ctx.lineTo(l.b.sx, l.b.sy); ctx.stroke();
      });
      nodes.slice().sort(function (a, b) { return a.pz - b.pz; }).forEach(function (n) {
        var st = nodeState(n), r = n.sr, a, shared = n.shared;
        if (n === hover) r *= 1.6; else if (inTopic(n, current) && !focus && !hover) r *= 1.15;
        if (st === 'dim') a = 0.12; else if (st === 'hot') a = 1; else if (st === 'near') a = 0.75 + 0.25 * n.depth; else a = 0.5 + 0.5 * n.depth;
        var rgb = col[n.main];
        if (shared || n === hover) { ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 1.6, 0, 6.283); ctx.fill(); }
        if (shared) {   // a ring in the colours of the lines it bridges, each arc sized by its papers
          var tot = 0, from = -Math.PI / 2;
          n.ring.forEach(function (t) { tot += n.prim[t]; });
          ctx.lineWidth = 1.6;
          n.ring.forEach(function (t) {
            var sweep = (Math.PI * 2 * n.prim[t]) / tot;
            ctx.strokeStyle = 'rgba(' + col[t] + ',' + a.toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(n.sx, n.sy, r, from, from + sweep); ctx.stroke();
            from += sweep;
          });
        } else {
          ctx.fillStyle = 'rgba(' + rgb + ',' + a.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(n.sx, n.sy, r, 0, 6.283); ctx.fill();
        }
        if (n === hover) {
          ctx.strokeStyle = 'rgba(' + ink + ',0.55)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(n.sx, n.sy, r + 2.6, 0, 6.283); ctx.stroke();
        }
      });
    }

    /* animation loop, about 30 frames per second */
    var raf = 0, last = 0, visible = true, lastDraw = 0;
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) { last = 0; return; }
      var dt = last ? Math.min(now - last, 50) / 1000 : 0.016;
      last = now;
      if (!down) {
        yaw += (AUTO + yawV) * dt; pitch += pitchV * dt;
        pitch = Math.max(-1.1, Math.min(1.1, pitch));
        yawV *= 0.92; pitchV *= 0.92;
      }
      if (alpha > 0.003) tick();
      if (now - lastDraw > 30) { if (!colorsOk) readColors(); sync(); render(); lastDraw = now; }
      var idle = alpha <= 0.003 && !AUTO && Math.abs(yawV) < 0.001 && Math.abs(pitchV) < 0.001 && !down;
      if (!idle) raf = window.requestAnimationFrame(frame);
    }
    function start() { if (!raf) raf = window.requestAnimationFrame(frame); }

    /* pointer: hover, turning, dragging a tag, clicking */
    function local(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
    function pick(p) {
      var best = null;
      nodes.forEach(function (n) {
        var dx = n.sx - p.x, dy = n.sy - p.y;
        if (dx * dx + dy * dy < 110 && (!best || n.pz > best.pz)) best = n;
      });
      return best;
    }
    function markIndex(n, on) {
      if (!n) return;
      n.topics.forEach(function (id) { if (index[id]) index[id].classList.toggle('is-hot', on); });
    }
    function setHover(n) {
      if (n === hover) return;
      markIndex(hover, false);
      hover = n;
      canvas.classList.toggle('is-over', !!n);
      if (n) {
        tip.textContent = n.label + ' · ' + n.topics.map(function (id) { return topicNum[id]; }).join(' ');
        tip.style.left = n.sx + 'px'; tip.style.top = n.sy + 'px'; tip.hidden = false;
        markIndex(n, true);
      } else { tip.hidden = true; }
      start();
    }
    canvas.addEventListener('pointerdown', function (e) {
      e.preventDefault();                                   // no text selection while turning the graph
      var p = local(e);
      down = { x: p.x, y: p.y }; moved = 0; yawV = pitchV = 0;
      dragNode = pick(p);
      if (dragNode) { dragNode.fx = dragNode.x; dragNode.fy = dragNode.y; dragNode.fz = dragNode.z; }
      canvas.classList.add('is-dragging');
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      start();
    });
    canvas.addEventListener('pointermove', function (e) {
      var p = local(e);
      if (down) {
        var dx = p.x - down.x, dy = p.y - down.y;
        moved += Math.abs(dx) + Math.abs(dy);
        if (dragNode) {
          var l = unproject(p.x, p.y, dragNode.pz);
          dragNode.fx = l.x; dragNode.fy = l.y; dragNode.fz = l.z;
          alpha = Math.max(alpha, 0.25);
          tip.style.left = p.x + 'px'; tip.style.top = p.y + 'px';
        } else {
          yaw += dx * 0.006; pitch = Math.max(-1.1, Math.min(1.1, pitch + dy * 0.006));
          yawV = dx * 0.25; pitchV = dy * 0.25;
        }
        down = { x: p.x, y: p.y };
        start();
      } else {
        setHover(pick(p));
      }
    });
    function release() {
      if (!down) return;
      canvas.classList.remove('is-dragging');
      if (dragNode) { dragNode.fx = dragNode.fy = dragNode.fz = null; alpha = Math.max(alpha, 0.25); }
      if (moved < 6 && hover) {
        var id = hover.topics.indexOf(current) >= 0 && hover.topics.length > 1
          ? hover.topics[(hover.topics.indexOf(current) + 1) % hover.topics.length]   // a shared keyword cycles through its lines
          : hover.main;
        var target = document.getElementById(id);
        if (target) { target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); history.replaceState(null, '', '#' + id); }
        else if (box.getAttribute('data-href')) { window.location.href = box.getAttribute('data-href') + '#' + id; }   // on the home page, go to the research page
      }
      down = null; dragNode = null;
      start();
    }
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', function () { if (!down) setHover(null); });

    /* index <-> graph coupling */
    Object.keys(index).forEach(function (id) {
      var a = index[id];
      function on() { setHover(null); focus = id; start(); }
      function off() { focus = null; start(); }
      a.addEventListener('mouseenter', on); a.addEventListener('mouseleave', off);
      a.addEventListener('focus', on); a.addEventListener('blur', off);
    });

    readColors(); sync(); render();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
    if ('ResizeObserver' in window) new ResizeObserver(function () { sync(); render(); }).observe(canvas);
    new MutationObserver(function () { readColors(); start(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { readColors(); start(); });
    // the script can run before the stylesheet is in (a fresh load right after a rebuild), which left
    // the graph grey for good; read again once everything has loaded
    window.addEventListener('load', function () { readColors(); start(); });
    start();
    return {
      setCurrent: function (id) { current = id; start(); },
      positions: function () { return nodes.map(function (n) { return { label: n.label, x: n.sx, y: n.sy, topics: n.topics, main: n.main, ring: n.shared ? n.ring : null, count: n.count }; }); }
    };
  })();
  if (graph) window.researchGraph = graph;   // handy for debugging in the console

  if (!areas.length || !('IntersectionObserver' in window)) return;

  /* 3: scroll-spy ---------------------------------------------------------- */
  var spy = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      Object.keys(index).forEach(function (id) { index[id].classList.toggle('is-active', id === e.target.id); });
      if (graph) graph.setCurrent(e.target.id);
    });
  }, { rootMargin: '-20% 0px -65% 0px', threshold: 0 });
  areas.forEach(function (a) { spy.observe(a); });

  /* 4: reveal -------------------------------------------------------------- */
  if (reduce) return;
  areas.forEach(function (a) { if (a.getBoundingClientRect().top < window.innerHeight) a.classList.add('in-view'); });
  document.documentElement.classList.add('js-reveal');
  var reveal = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in-view'); reveal.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
  areas.forEach(function (a) { if (!a.classList.contains('in-view')) reveal.observe(a); });
})();
