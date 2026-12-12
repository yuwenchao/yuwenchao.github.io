/* The home-page hero: a living network laid over a dot map of the world (screens 900px
   and wider; below that, network.js draws the plain random network instead).
   - Land is drawn once as a dot matrix (window.LAND_MASK) and blitted every frame. The map
     is placed so that the name sits over the Pacific: East Asia to its left, the Americas
     to its right.
   - The network's nodes are the conference cities, Mountain View, and about 130 other large
     cities that carry no label. Each node drifts a few pixels around its city, and nearby
     pairs are joined (nearest first, at most DEG per node, so dense Europe does not knot while
     sparse Africa still links up), fading with distance as on the old hero: edges form and
     break as the nodes move, while the dot map underneath keeps the outline still.
   - Nodes are grouped into regional blocks (k-means on their positions). Each block fades out,
     stays away a few seconds and fades back in on its own rhythm, with a little stagger per
     node, so whole regions come and go across the map. Unlabelled towns vanish; conference
     cities only dim; Mountain View, the visitor and the red arcs are not affected.
   - Editions of the same conference are joined, in year order, by arcs in the accent colour.
     An arc is drawn only while a small plane flies it, then fades; one red arc at a time.
   - The visitor is placed by the browser's time zone (no IP, no request) and joined to
     Mountain View by a dashed arc. Hovering a city names its venues, quietly. */
(function () {
  var canvas = document.querySelector('canvas[data-network]');
  if (!canvas || !canvas.getContext || !window.LAND_MASK || window.innerWidth < 900) return;
  canvas.setAttribute('data-map', '');   // tells network.js to stand down
  var hero = canvas.parentNode, tip = hero.querySelector('.map-tip');
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ink = '23,21,15', accent = '201,64,26', paper = '#f6f2ea';
  var W = 0, H = 0, dpr = 1;
  var base = document.createElement('canvas'), bctx = base.getContext('2d');

  /* ---- land mask --------------------------------------------------------- */
  var M = window.LAND_MASK;
  var mask = M.rows.map(function (r) {
    var s = [], cur = 0;
    r.split('.').forEach(function (k) { var n = parseInt(k, 16); for (var i = 0; i < n; i++) s.push(cur); cur = 1 - cur; });
    return s;
  });
  function isLand(lon, lat) {
    var row = Math.floor(M.top - lat);
    if (row < 0 || row >= mask.length) return false;
    var col = Math.floor((((lon + 180) % 360) + 360) % 360);
    return mask[row][col] === 1;
  }

  /* ---- data -------------------------------------------------------------- */
  // Conference cities: in-person editions of venues in _data/publications.yml (virtual
  // 2020–21 meetings and journals are left out). Add a city here when a paper is presented.
  var CITIES = {
    'San Diego': [32.72, -117.16, ['NeurIPS 2025 ×3', 'SDM 2018']],
    'Long Beach': [33.77, -118.19, ['KDD 2023 ×2']],
    'Anchorage': [61.22, -149.9, ['KDD 2019']],
    'Honolulu': [21.31, -157.86, ['ICML 2023']],
    'Albuquerque': [35.08, -106.65, ['NAACL 2025 ×2']],
    'Calgary': [51.05, -114.07, ['SDM 2019']],
    'Toronto': [43.65, -79.38, ['KDD 2025']],
    'New York': [40.71, -74.01, ['AAAI 2020']],
    'Philadelphia': [39.95, -75.17, ['AAAI 2025']],
    'Baltimore': [39.29, -76.61, ['CISS 2023']],
    'Washington': [38.91, -77.04, ['AAAI 2023', 'ICDM 2025']],
    'Atlantic City': [39.36, -74.42, ['ICDM 2015']],
    'Orlando': [28.54, -81.38, ['ICDM 2022']],
    'Miami': [25.76, -80.19, ['EMNLP 2024 ×2']],
    'Mérida': [20.97, -89.62, ['WSDM 2024']],
    'London': [51.51, -0.13, ['KDD 2018 ×2']],
    'Cambridge': [52.21, 0.12, ['WSDM 2017']],
    'Prague': [50.08, 14.44, ['ECML PKDD 2013']],
    'Nancy': [48.69, 6.18, ['ECML PKDD 2014']],
    'Skopje': [41.99, 21.43, ['ECML PKDD 2017']],
    'Barcelona': [41.39, 2.17, ['KDD 2024']],
    'Budapest': [47.5, 19.04, ['EMNLP 2026']],
    'Rabat': [34.02, -6.84, ['EACL 2026 ×2']],
    'Beijing': [39.9, 116.4, ['ICDM 2019 ×2']],
    'Seoul': [37.57, 126.98, ['ICML 2026']],
    'Jeju': [33.5, 126.53, ['KDD 2026']],
    'Singapore': [1.35, 103.82, ['ICLR 2025']],
    'Hyderabad': [17.39, 78.49, ['ICASSP 2025']],
    'Melbourne': [-37.81, 144.96, ['IJCAI 2017']]
  };
  var SERIES = [   // editions of one conference, in year order
    ['London', 'Anchorage', 'Long Beach', 'Barcelona', 'Toronto', 'Jeju'],   // KDD
    ['Atlantic City', 'Beijing', 'Orlando', 'Washington'],                    // ICDM
    ['New York', 'Washington', 'Philadelphia'],                               // AAAI
    ['Honolulu', 'Seoul'],                                                    // ICML
    ['Prague', 'Nancy', 'Skopje'],                                            // ECML PKDD
    ['San Diego', 'Calgary'],                                                 // SDM
    ['Cambridge', 'Mérida'],                                                  // WSDM
    ['Miami', 'Budapest']                                                     // EMNLP
  ];
  var TOWNS = [   // large cities without a conference: nodes only, no label
    [47.61, -122.33], [45.52, -122.68], [36.17, -115.14], [33.45, -112.07], [40.76, -111.89], [39.74, -104.99],
    [32.78, -96.8], [29.76, -95.37], [30.27, -97.74], [39.1, -94.58], [44.98, -93.27], [41.88, -87.63],
    [42.33, -83.05], [33.75, -84.39], [36.16, -86.78], [42.36, -71.06], [45.5, -73.57], [49.28, -123.12],
    [53.55, -113.49], [49.9, -97.14], [19.43, -99.13], [20.67, -103.35], [25.69, -100.32], [23.11, -82.37],
    [8.98, -79.52], [14.63, -90.51], [4.71, -74.07], [10.48, -66.9], [-0.18, -78.47], [-12.05, -77.04],
    [-16.5, -68.15], [-33.45, -70.67], [-34.6, -58.38], [-34.9, -56.16], [-23.55, -46.63], [-22.91, -43.17],
    [-15.79, -47.88], [-12.97, -38.5], [-8.05, -34.88], [-3.12, -60.02], [-25.26, -57.58],
    [53.35, -6.26], [55.95, -3.19], [48.86, 2.35], [52.37, 4.9], [50.85, 4.35], [52.52, 13.4], [48.14, 11.58],
    [47.38, 8.54], [48.21, 16.37], [52.23, 21.01], [55.68, 12.57], [59.33, 18.07], [59.91, 10.75], [60.17, 24.94],
    [40.42, -3.7], [38.72, -9.14], [41.9, 12.5], [45.46, 9.19], [37.98, 23.73], [41.01, 28.98], [50.45, 30.52],
    [55.76, 37.62], [59.93, 30.36], [44.43, 26.1],
    [36.75, 3.06], [36.81, 10.18], [30.04, 31.24], [15.5, 32.56], [9.03, 38.74], [-1.29, 36.82], [-6.79, 39.21],
    [-4.44, 15.27], [-8.84, 13.23], [6.52, 3.38], [5.6, -0.19], [14.72, -17.47], [5.36, -4.01], [-26.2, 28.05],
    [-33.92, 18.42], [0.35, 32.58],
    [35.69, 51.39], [24.71, 46.68], [25.2, 55.27], [25.29, 51.53], [32.08, 34.78], [33.31, 44.36], [24.86, 67.0],
    [31.55, 74.34], [28.61, 77.21], [19.08, 72.88], [12.97, 77.59], [13.08, 80.27], [22.57, 88.36], [23.81, 90.41],
    [27.72, 85.32], [6.93, 79.86], [41.3, 69.24], [43.24, 76.89], [55.01, 82.93], [56.84, 60.61],
    [31.23, 121.47], [22.32, 114.17], [30.57, 104.07], [34.34, 108.94], [29.56, 106.55], [45.8, 126.53],
    [41.81, 123.43], [25.03, 121.57], [35.68, 139.69], [34.69, 135.5], [43.06, 141.35], [35.18, 129.08],
    [14.6, 120.98], [13.76, 100.5], [21.03, 105.85], [10.82, 106.63], [3.14, 101.69], [-6.21, 106.85],
    [47.89, 106.91], [43.12, 131.89], [16.84, 96.17],
    [-33.87, 151.21], [-27.47, 153.03], [-31.95, 115.86], [-34.93, 138.6], [-36.85, 174.76], [-12.46, 130.84]
  ];
  var HOME = { name: 'Mountain View', lat: 37.39, lon: -122.08 };
  var TZ = {   // time zone -> a representative city; approximate on purpose
    'America/Los_Angeles': [34.05, -118.24], 'America/Vancouver': [49.28, -123.12], 'America/Denver': [39.74, -104.99],
    'America/Phoenix': [33.45, -112.07], 'America/Chicago': [41.88, -87.63], 'America/New_York': [40.71, -74.01],
    'America/Toronto': [43.65, -79.38], 'America/Halifax': [44.65, -63.57], 'America/Anchorage': [61.22, -149.9],
    'Pacific/Honolulu': [21.31, -157.86], 'America/Mexico_City': [19.43, -99.13], 'America/Bogota': [4.71, -74.07],
    'America/Lima': [-12.05, -77.04], 'America/Santiago': [-33.45, -70.67], 'America/Sao_Paulo': [-23.55, -46.63],
    'America/Argentina/Buenos_Aires': [-34.6, -58.38], 'Europe/London': [51.51, -0.13], 'Europe/Dublin': [53.35, -6.26],
    'Europe/Lisbon': [38.72, -9.14], 'Europe/Madrid': [40.42, -3.7], 'Europe/Paris': [48.86, 2.35], 'Europe/Brussels': [50.85, 4.35],
    'Europe/Amsterdam': [52.37, 4.9], 'Europe/Berlin': [52.52, 13.4], 'Europe/Zurich': [47.38, 8.54], 'Europe/Rome': [41.9, 12.5],
    'Europe/Vienna': [48.21, 16.37], 'Europe/Prague': [50.08, 14.44], 'Europe/Warsaw': [52.23, 21.01], 'Europe/Stockholm': [59.33, 18.07],
    'Europe/Oslo': [59.91, 10.75], 'Europe/Copenhagen': [55.68, 12.57], 'Europe/Helsinki': [60.17, 24.94], 'Europe/Athens': [37.98, 23.73],
    'Europe/Istanbul': [41.01, 28.98], 'Europe/Kiev': [50.45, 30.52], 'Europe/Kyiv': [50.45, 30.52], 'Europe/Moscow': [55.76, 37.62],
    'Africa/Casablanca': [33.57, -7.59], 'Africa/Lagos': [6.52, 3.38], 'Africa/Cairo': [30.04, 31.24], 'Africa/Nairobi': [-1.29, 36.82],
    'Africa/Johannesburg': [-26.2, 28.05], 'Asia/Jerusalem': [31.77, 35.21], 'Asia/Riyadh': [24.71, 46.68], 'Asia/Dubai': [25.2, 55.27],
    'Asia/Tehran': [35.69, 51.39], 'Asia/Karachi': [24.86, 67.0], 'Asia/Kolkata': [22.57, 88.36], 'Asia/Calcutta': [22.57, 88.36],
    'Asia/Dhaka': [23.81, 90.41], 'Asia/Bangkok': [13.76, 100.5], 'Asia/Ho_Chi_Minh': [10.82, 106.63], 'Asia/Jakarta': [-6.21, 106.85],
    'Asia/Kuala_Lumpur': [3.14, 101.69], 'Asia/Singapore': [1.35, 103.82], 'Asia/Manila': [14.6, 120.98], 'Asia/Hong_Kong': [22.32, 114.17],
    'Asia/Shanghai': [31.23, 121.47], 'Asia/Taipei': [25.03, 121.57], 'Asia/Seoul': [37.57, 126.98], 'Asia/Tokyo': [35.68, 139.69],
    'Australia/Perth': [-31.95, 115.86], 'Australia/Brisbane': [-27.47, 153.03], 'Australia/Sydney': [-33.87, 151.21],
    'Australia/Melbourne': [-37.81, 144.96], 'Pacific/Auckland': [-36.85, 174.76]
  };
  var visitor = null;
  try {
    var zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TZ[zone]) visitor = { zone: zone, lat: TZ[zone][0], lon: TZ[zone][1] };
  } catch (e) { /* no Intl: no visitor node */ }

  /* ---- projection: equirectangular, latitudes fill the height ------------ */
  var LAT_T = 70, LAT_B = -44, NAME_LON = 192, SEAM_MAX = 100, sx = 1, sy = 1, lonLeft = 0;
  var nameEl = hero.querySelector('.hero-name');
  function fit() {   // the name sits over the Pacific; the seam stays west of Beijing and Seoul
    sy = H / (LAT_T - LAT_B); sx = Math.min(W / 360, sy * 1.25);
    var cx = W * 0.25;
    if (nameEl) {   // the text itself, not the block-level heading
      var range = document.createRange(); range.selectNodeContents(nameEl);
      var r = range.getBoundingClientRect(), c = canvas.getBoundingClientRect();
      if (r.width) cx = r.left - c.left + r.width / 2;
    }
    lonLeft = Math.min(SEAM_MAX, NAME_LON - cx / sx);
  }
  function proj(lat, lon) {
    while (lon < lonLeft) lon += 360;
    while (lon >= lonLeft + 360) lon -= 360;
    return { x: (lon - lonLeft) * sx, y: (LAT_T - lat) * sy };
  }

  // on screens wider than one world, the map repeats; every copy gets its own nodes and arcs
  var dots = [], cities = [], towns = [], net = [], arcs = [], homes = [], yous = [], youArcs = [], copies = 1, hover = null;
  var pointer = { x: -1e9, y: -1e9 }, clock = 0;
  var pulses = [], nextPulse = 0, nextYou = 0;
  var G = 8, LINK = 85, DEG = 4;   // edge length limit; at most DEG edges per node, nearest first

  var uid = 0;
  function node(x, y, extra) {   // anchored at its city, drifting a few pixels around it
    var n = { id: ++uid, ax: x, ay: y, x: x, y: y, amp: 3.5 + Math.random() * 4.5,
      p1: Math.random() * 6.283, p2: Math.random() * 6.283, p3: Math.random() * 6.283, p4: Math.random() * 6.283,
      w1: 0.00025 + Math.random() * 0.00025, w2: 0.0006 + Math.random() * 0.0004 };
    for (var k in extra) n[k] = extra[k];
    return n;
  }
  function move(n, t) {
    n.x = n.ax + n.amp * (0.75 * Math.sin(n.w1 * t + n.p1) + 0.25 * Math.sin(n.w2 * t + n.p2));
    n.y = n.ay + n.amp * (0.75 * Math.cos(n.w1 * 0.9 * t + n.p3) + 0.25 * Math.sin(n.w2 * 1.1 * t + n.p4));
    var dx = pointer.x - n.x, dy = pointer.y - n.y, d2 = dx * dx + dy * dy;
    if (d2 < 14400) { var pull = (1 - Math.sqrt(d2) / 120) * 0.12; n.x += dx * pull; n.y += dy * pull; }
  }
  function arcFrom(a, b) { return { a: a, b: b }; }
  var PLANE_SPEED = 100, FADE = 1200;   // px per second along the arc; ms to fade after landing
  function arcTable(arc) {   // cumulative length at 32 steps, so position can follow real distance
    var lut = [0], prev = at(arc, 0), total = 0;
    for (var k = 1; k <= 32; k++) { var q = at(arc, k / 32); total += Math.hypot(q.x - prev.x, q.y - prev.y); lut.push(total); prev = q; }
    return lut;
  }
  function arcLength(arc) { var lut = arcTable(arc); return lut[lut.length - 1]; }
  function tAtLength(lut, frac) {   // curve parameter at a fraction of the arc's length
    var target = frac * lut[lut.length - 1], k = 1;
    while (k < lut.length - 1 && lut[k] < target) k++;
    var seg = lut[k] - lut[k - 1] || 1;
    return Math.min(1, (k - 1 + (target - lut[k - 1]) / seg) / (lut.length - 1));
  }
  // top view of a plane pointing along +x, about 10 px nose to tail
  var PLANE = [[5, 0], [1.5, -0.8], [-0.5, -4.5], [-1.8, -4.5], [-0.8, -0.9], [-3.6, -0.9], [-4.6, -2.4], [-5.2, -2.4], [-4.6, 0],
               [-5.2, 2.4], [-4.6, 2.4], [-3.6, 0.9], [-0.8, 0.9], [-1.8, 4.5], [-0.5, 4.5], [1.5, 0.8]];
  function plane(x, y, angle, fill) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.scale(0.95, 0.95);
    ctx.fillStyle = fill; ctx.beginPath();
    PLANE.forEach(function (pt, i) { if (i) ctx.lineTo(pt[0], pt[1]); else ctx.moveTo(pt[0], pt[1]); });
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function at(arc, t) {   // the control point follows the moving ends
    var a = arc.a, b = arc.b, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    var lift = Math.min(0.22 * d, 70), nx = dy / d, ny = -dx / d;
    if (ny > 0) { nx = -nx; ny = -ny; }                       // always bow upwards
    var cx = mx + nx * lift, cy = my + ny * lift, u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * cx + t * t * b.x, y: u * u * a.y + 2 * u * t * cy + t * t * b.y };
  }

  function build() {
    fit();
    dots = [];
    for (var gy = G / 2; gy < H; gy += G) {
      for (var gx = G / 2; gx < W; gx += G) {
        var lon = lonLeft + gx / sx, lat = LAT_T - gy / sy;
        if (isLand(lon, lat)) dots.push({ x: gx, y: gy });
      }
    }
    var span = 360 * sx;
    copies = Math.max(1, Math.ceil(W / span));
    cities = []; towns = []; arcs = []; homes = []; yous = []; youArcs = [];
    // one copy of the world per span, plus one just off each side so arcs can take the short way round
    var copyCities = [], copyHomes = [], copyYous = [];
    for (var k = -1; k <= copies; k++) {
      var off = k * span, byName = {};
      Object.keys(CITIES).forEach(function (name) {
        var c = CITIES[name], p = proj(c[0], c[1]);
        var papers = c[2].reduce(function (s, v) { var m = v.match(/×(\d)/); return s + (m ? +m[1] : 1); }, 0);
        var o = node(p.x + off, p.y, { name: name, label: name + ' · ' + c[2].join(', '), r: 1.7 + 0.45 * Math.sqrt(papers) });
        cities.push(o); byName[name] = o;
      });
      copyCities.push(byName);
      var hp = proj(HOME.lat, HOME.lon), home = node(hp.x + off, hp.y, { label: 'Mountain View', r: 4, amp: 1.5 });
      homes.push(home); copyHomes.push(home);
      TOWNS.forEach(function (t) { var q = proj(t[0], t[1]); towns.push(node(q.x + off, q.y, { r: 1.25 })); });
      if (visitor) {
        var vp = proj(visitor.lat, visitor.lon);
        var you = node(vp.x + off, vp.y, { label: visitor.zone.replace(/_/g, ' '), r: 3, amp: 1.5 });
        yous.push(you); copyYous.push(you);
      }
    }
    // an arc joins the nearest pair of copies (Europe to America over the Atlantic, America to
    // Asia over the Pacific), both ends must be on screen, and none is longer than about the
    // US-China distance
    var MAXARC = 175 * sx, joined = {};
    function inView(n) { return n.ax > -20 && n.ax < W + 20; }
    function join(as, bs, visitorArc) {
      as.forEach(function (a) {
        var best = null, bd = Infinity;
        bs.forEach(function (b) { var d = Math.abs(b.ax - a.ax); if (d < bd) { bd = d; best = b; } });
        if (!best || !inView(a) || !inView(best)) return;
        var len = Math.sqrt((best.ax - a.ax) * (best.ax - a.ax) + (best.ay - a.ay) * (best.ay - a.ay));
        var key = Math.min(a.id, best.id) + '-' + Math.max(a.id, best.id);
        if (len > MAXARC || (visitorArc && len < 24) || joined[key]) return;
        joined[key] = 1;
        var arc = arcFrom(a, best);
        if (visitorArc) { arc.visitor = true; youArcs.push(arc); } else arcs.push(arc);
      });
    }
    SERIES.forEach(function (s) {
      for (var i = 1; i < s.length; i++) {
        join(copyCities.map(function (m) { return m[s[i - 1]]; }), copyCities.map(function (m) { return m[s[i]]; }), false);
      }
    });
    if (visitor) join(copyYous, copyHomes, true);
    // nodes that start well off the canvas never show; leave them out of the network
    function onScreen(n) { return n.ax > -LINK && n.ax < W + LINK; }
    cities = cities.filter(onScreen); towns = towns.filter(onScreen); homes = homes.filter(onScreen); yous = yous.filter(onScreen);
    net = cities.concat(towns, homes);
    makeBlocks();
    drawBase();
  }

  var blocks = [];
  function makeBlocks() {   // k-means on anchor positions: organic regional blocks
    var pts = cities.concat(towns), k = Math.max(4, Math.round(pts.length / 12)), cs = [], it, i;
    for (i = 0; i < k; i++) { var q = pts[Math.floor((i + 0.5) * pts.length / k)]; cs.push({ x: q.ax, y: q.ay }); }
    for (it = 0; it < 12; it++) {
      var sum = cs.map(function () { return { x: 0, y: 0, n: 0 }; });
      pts.forEach(function (n) {
        var best = 0, bd = Infinity;
        cs.forEach(function (c, j) { var d = (c.x - n.ax) * (c.x - n.ax) + (c.y - n.ay) * (c.y - n.ay); if (d < bd) { bd = d; best = j; } });
        n.block = best; sum[best].x += n.ax; sum[best].y += n.ay; sum[best].n++;
      });
      cs = cs.map(function (c, j) { return sum[j].n ? { x: sum[j].x / sum[j].n, y: sum[j].y / sum[j].n } : c; });
    }
    blocks = cs.map(function () { return { p: Math.random() * 6.283, w: (2 * Math.PI) / (9000 + Math.random() * 9000) }; });
    pts.forEach(function (n) { n.lag = Math.random() * 900; });
    homes.forEach(function (h) { h.block = -1; });
  }
  function shown(n, t) {   // 1 = fully there, 0 = gone; smooth in and out
    if (n.block == null || n.block < 0) return 1;
    var b = blocks[n.block], s = Math.sin(b.w * (t + n.lag) + b.p);
    var v = (s + 0.65) / 0.55;   // gone below -0.65 (about a quarter of the time), full above -0.1
    v = Math.max(0, Math.min(1, v));
    return v * v * (3 - 2 * v);
  }

  function drawBase() {
    base.width = canvas.width; base.height = canvas.height;
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bctx.clearRect(0, 0, W, H);
    bctx.fillStyle = 'rgba(' + ink + ',0.5)';
    dots.forEach(function (d) { bctx.beginPath(); bctx.arc(d.x, d.y, 0.95, 0, 6.283); bctx.fill(); });
  }

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    ink = (cs.getPropertyValue('--canvas-ink') || ink).trim();
    accent = (cs.getPropertyValue('--canvas-accent') || accent).trim();
    paper = (cs.getPropertyValue('--paper') || paper).trim();
  }

  function sync() {
    var cw = canvas.clientWidth, ch = canvas.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    var bw = Math.round(cw * dpr), bh = Math.round(ch * dpr);
    if (!cw || !ch || (bw === canvas.width && bh === canvas.height && cw === W && ch === H)) return false;
    W = cw; H = ch; canvas.width = bw; canvas.height = bh;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
    return true;
  }

  /* ---- drawing ----------------------------------------------------------- */

  function draw(dt, now) {
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(base, 0, 0, W, H);
    var i;
    // the network: nodes drift around their cities; nearby pairs are joined, fading with distance
    clock += dt;
    var i, j, na, nb;
    for (i = 0; i < net.length; i++) { move(net[i], clock); net[i].lit = 0; net[i].vis = shown(net[i], clock); }
    yous.forEach(function (y) { move(y, clock); });
    var pairs = [];
    for (i = 0; i < net.length; i++) {
      net[i].deg = 0;
      for (j = i + 1; j < net.length; j++) {
        var ex = net[i].x - net[j].x, ey = net[i].y - net[j].y, d2 = ex * ex + ey * ey;
        if (d2 < LINK * LINK && net[i].vis > 0.03 && net[j].vis > 0.03) pairs.push([d2, i, j]);
      }
    }
    pairs.sort(function (u, w) { return u[0] - w[0]; });
    ctx.lineWidth = 0.8;
    pairs.forEach(function (pr) {
      na = net[pr[1]]; nb = net[pr[2]];
      var isHover = hover && (na === hover || nb === hover);
      if (!isHover && (na.deg >= DEG || nb.deg >= DEG)) return;
      na.deg++; nb.deg++;
      var v = 1 - Math.sqrt(pr[0]) / LINK;
      if (isHover) v = Math.max(v, 0.9);
      var vis = Math.min(na.vis, nb.vis);
      na.lit = Math.max(na.lit, v * vis); nb.lit = Math.max(nb.lit, v * vis);
      ctx.strokeStyle = 'rgba(' + ink + ',' + (v * vis * 0.45).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(na.x, na.y); ctx.lineTo(nb.x, nb.y); ctx.stroke();
    });

    // arcs exist only while a plane flies them: the curve traces itself behind it, then fades.
    // The plane moves at a steady speed along the arc's real length, easing in and out at the ends.
    for (i = pulses.length - 1; i >= 0; i--) {
      var pl = pulses[i]; pl.age += dt;
      if (!pl.dur) pl.dur = Math.max(1600, Math.min(6500, arcLength(pl.arc) / PLANE_SPEED * 1000));
      if (pl.age >= pl.dur + FADE) {
        pulses.splice(i, 1);
        if (!pl.arc.visitor) nextPulse = now + 600 + Math.random() * 1000;   // a short pause before the next red arc
        continue;
      }
      var prog = Math.min(1, pl.age / pl.dur), fade = pl.age <= pl.dur ? 1 : 1 - (pl.age - pl.dur) / FADE;
      prog = 0.5 - 0.5 * Math.cos(Math.PI * prog);                         // ease in and out
      var lut = arcTable(pl.arc), head = tAtLength(lut, prog);
      var col = pl.arc.visitor ? ink : accent;
      ctx.strokeStyle = 'rgba(' + col + ',' + (0.75 * fade).toFixed(3) + ')'; ctx.lineWidth = 1.1;
      if (pl.arc.visitor) ctx.setLineDash([3, 4]);
      pl.arc.a.lit = Math.max(pl.arc.a.lit || 0, fade); pl.arc.b.lit = Math.max(pl.arc.b.lit || 0, pl.age >= pl.dur ? fade : 0);
      ctx.beginPath();
      for (var k = 0; k <= 40; k++) { var q = at(pl.arc, (k / 40) * head); if (k) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
      ctx.stroke(); ctx.setLineDash([]);
      if (pl.age < pl.dur) {   // a small plane, nose along the arc
        var hp = at(pl.arc, head), ahead = at(pl.arc, Math.min(1, head + 0.02)), behind = at(pl.arc, Math.max(0, head - 0.02));
        plane(hp.x, hp.y, Math.atan2(ahead.y - behind.y, ahead.x - behind.x), 'rgba(' + col + ',0.95)');
      }
    }

    // unlabelled towns, then conference cities, home, visitor
    towns.forEach(function (c) {
      if (c.vis < 0.02) return;
      ctx.fillStyle = 'rgba(' + ink + ',' + ((0.3 + 0.45 * Math.min(1, c.lit || 0)) * c.vis).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill();
    });
    cities.forEach(function (c) {
      ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(c.x, c.y, c.r + 1.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(' + ink + ',' + ((0.5 + 0.45 * Math.min(1, c.lit || 0)) * (0.35 + 0.65 * c.vis)).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 6.283); ctx.fill();
    });
    homes.concat(yous).forEach(function (p) {
      if (!p) return;
      ctx.fillStyle = paper; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 2, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(' + ink + ',0.95)'; ctx.lineWidth = 1.3;
      if (yous.indexOf(p) >= 0) ctx.setLineDash([2, 2]);
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(' + ink + ',0.95)'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.3, 0, 6.283); ctx.fill();
    });
  }

  var raf = 0, last = 0, visible = true;
  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) { last = 0; return; }
    sync();
    var dt = last ? Math.min(now - last, 50) : 16; last = now;
    // one red arc at a time: the next starts only after the last has faded and a short pause
    var redOn = pulses.some(function (pl) { return !pl.arc.visitor; });
    if (!redOn && now > nextPulse && arcs.length) pulses.push({ arc: arcs[Math.floor(Math.random() * arcs.length)], age: 0 });
    if (youArcs.length && now > nextYou) { youArcs.forEach(function (ya) { pulses.push({ arc: ya, age: 0 }); }); nextYou = now + 9000; }
    draw(dt, now);
    raf = window.requestAnimationFrame(frame);
  }
  function start() { if (!raf && !reduce) raf = window.requestAnimationFrame(frame); }

  /* ---- pointer: name the city under the cursor and light its edges ------ */
  hero.addEventListener('pointermove', function (e) {
    var r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    pointer.x = px; pointer.y = py;
    var best = null, bd = 144;
    cities.concat(towns, homes, yous).forEach(function (c) {   // nearest of all nodes; towns have no label
      if (!c) return;
      var dx = c.x - px, dy = c.y - py, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = c; }
    });
    if (best && !best.label) best = null;
    hover = best;
    if (best && tip) { tip.textContent = best.label; tip.style.left = best.x + 'px'; tip.style.top = best.y + 'px'; tip.hidden = false; }
    else if (tip) tip.hidden = true;
  });
  hero.addEventListener('pointerleave', function () { hover = null; pointer.x = pointer.y = -1e9; if (tip) tip.hidden = true; });

  readColors(); sync(); draw(0, 0);
  if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(canvas);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  if ('ResizeObserver' in window) new ResizeObserver(function () { if (sync()) draw(0, 0); start(); }).observe(canvas);
  function recolor() { readColors(); drawBase(); draw(0, 0); }
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', recolor);
  window.addEventListener('load', recolor);   // in case this ran before the stylesheet was in
  start();
})();
