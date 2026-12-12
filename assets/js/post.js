/* Post enhancements: heading anchors, table of contents, active-section highlight.
   Everything here is optional; the post reads fine without JavaScript. */
(function () {
  var body = document.querySelector('.post-body');
  if (!body) return;
  var heads = Array.prototype.filter.call(body.querySelectorAll('h2, h3'), function (h) { return h.id; });
  var titles = heads.map(function (h) { return h.textContent.trim(); });

  heads.forEach(function (h) {
    var a = document.createElement('a');
    a.className = 'anchor';
    a.href = '#' + h.id;
    a.textContent = '#';
    a.setAttribute('aria-label', 'Link to this section');
    h.appendChild(a);
  });

  var toc = document.querySelector('.toc');
  if (!toc || toc.dataset.toc === 'false' || heads.length < 2) return;

  var root = document.createElement('ol'), lastTop = null, links = [];
  heads.forEach(function (h, i) {
    var li = document.createElement('li'), a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = titles[i];
    li.appendChild(a);
    links.push(a);
    if (h.tagName === 'H2' || !lastTop) {
      root.appendChild(li);
      lastTop = li;
    } else {
      var sub = lastTop.querySelector('ol');
      if (!sub) { sub = document.createElement('ol'); lastTop.appendChild(sub); }
      sub.appendChild(li);
    }
  });
  toc.querySelector('.toc-list').appendChild(root);
  toc.hidden = false;

  var ticking = false;
  function update() {
    ticking = false;
    var line = window.scrollY + 96, current = 0;
    for (var i = 0; i < heads.length; i++) {
      if (heads[i].getBoundingClientRect().top + window.scrollY <= line) current = i; else break;
    }
    links.forEach(function (a, i) { a.classList.toggle('is-active', i === current); });
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
  }, { passive: true });
  update();
})();

/* Citations. kramdown emits one <sup> per footnote marker, so "[^a][^b][^c]" renders as 212223.
   Join adjacent markers with commas and collapse three or more consecutive numbers into a range
   (21–23). Hidden middle markers stay in the DOM so the return links in the footnote list still
   have a target. */
(function () {
  var body = document.querySelector('.post-body');
  if (!body) return;
  var sups = Array.prototype.filter.call(body.querySelectorAll('sup'), function (s) {
    return s.id.indexOf('fnref:') === 0;
  });
  var runs = [], run = [];
  sups.forEach(function (s) {
    if (run.length && run[run.length - 1].nextSibling === s) { run.push(s); return; }
    if (run.length > 1) runs.push(run);
    run = [s];
  });
  if (run.length > 1) runs.push(run);

  function sep(text) {
    var s = document.createElement('sup');
    s.className = 'cite-sep';
    s.textContent = text;
    return s;
  }

  runs.forEach(function (run) {
    var wrap = document.createElement('span');
    wrap.className = 'cites';
    run[0].parentNode.insertBefore(wrap, run[0]);
    var nums = run.map(function (s) { return parseInt(s.textContent, 10); });
    for (var i = 0; i < run.length;) {
      var j = i;
      while (j + 1 < run.length && nums[j + 1] === nums[j] + 1) j++;
      if (i > 0) wrap.appendChild(sep(','));
      wrap.appendChild(run[i]);
      if (j - i >= 2) {
        for (var k = i + 1; k < j; k++) { run[k].classList.add('cite-hidden'); wrap.appendChild(run[k]); }
        wrap.appendChild(sep('\u2013'));
        wrap.appendChild(run[j]);
      } else if (j === i + 1) {
        wrap.appendChild(sep(','));
        wrap.appendChild(run[j]);
      }
      i = j + 1;
    }
  });
})();

/* Wide tables. Below the two-column breakpoint a table wider than the column would widen the whole page,
   so each one is wrapped in a box that scrolls sideways; on wide screens the wrapper lets it overflow
   into the empty space to the right (see .table-scroll in main.css). */
(function () {
  var body = document.querySelector('.post-body');
  if (!body) return;
  Array.prototype.forEach.call(body.querySelectorAll('table'), function (t) {
    var box = document.createElement('div');
    box.className = 'table-scroll';
    t.parentNode.insertBefore(box, t);
    box.appendChild(t);
  });
})();
