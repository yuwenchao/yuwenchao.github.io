/* Topic facets for the publications page.
   Progressive enhancement: the facet list is hidden until this runs, and the active
   topic lives in the URL hash (/publications/#temporal) so it can be linked to.
   The paper map dims the squares that do not match. */
(function () {
  var facets = document.querySelector('.facets');
  if (!facets) return;
  var pubs = Array.prototype.slice.call(document.querySelectorAll('.pub'));
  var groups = Array.prototype.slice.call(document.querySelectorAll('.year-group'));
  var buttons = Array.prototype.slice.call(facets.querySelectorAll('.facet'));
  var squares = Array.prototype.slice.call(document.querySelectorAll('.pubmap a'));
  var topics = buttons.map(function (b) { return b.dataset.topic; });

  function matches(el, topic) {
    return topic === 'all' || (el.dataset.topics || '').split(' ').indexOf(topic) >= 0;
  }
  function apply(topic) {
    if (topics.indexOf(topic) < 0) topic = 'all';
    pubs.forEach(function (p) { p.hidden = !matches(p, topic); });
    groups.forEach(function (g) { g.hidden = !g.querySelector('.pub:not([hidden])'); });
    squares.forEach(function (s) { s.classList.toggle('is-dim', !matches(s, topic)); });
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.topic === topic)); });
  }
  function fromHash() { return (location.hash || '#all').slice(1); }

  facets.hidden = false;
  facets.addEventListener('click', function (e) {
    var b = e.target.closest('.facet');
    if (!b) return;
    var t = b.dataset.topic;
    history.replaceState(null, '', t === 'all' ? location.pathname + location.search : '#' + t);
    apply(t);
  });
  window.addEventListener('hashchange', function () { apply(fromHash()); });
  apply(fromHash());
})();
