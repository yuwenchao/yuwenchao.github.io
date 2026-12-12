/* Light/dark toggle. The choice is stored in localStorage and applied before paint
   by the inline script in _includes/head.html; without JavaScript the site simply
   follows the system preference. */
(function () {
  var btn = document.querySelector('.theme-toggle');
  if (!btn) return;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function current() {
    return document.documentElement.getAttribute('data-theme') || (mq.matches ? 'dark' : 'light');
  }
  function render() {
    var dark = current() === 'dark';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
  btn.addEventListener('click', function () {
    var next = current() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) { /* private mode */ }
    render();
  });
  mq.addEventListener('change', render);
  render();
  btn.hidden = false;
})();

/* Footer: "last commit" as a relative time, like git log, and the plane that flies back to the top. */
(function () {
  var ago = document.querySelector('time[data-ago]');
  if (ago && window.Intl && Intl.RelativeTimeFormat) {
    var secs = (Date.parse(ago.getAttribute('datetime')) - Date.now()) / 1000;
    var units = [['year', 31536000], ['month', 2592000], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60]];
    var rtf = new Intl.RelativeTimeFormat('en', { numeric: 'always' });
    if (secs <= 0) {
      for (var i = 0; i < units.length; i++) {
        var n = Math.trunc(secs / units[i][1]);   // whole units, as git log does
        if (n <= -1 || i === units.length - 1) { ago.textContent = n > -1 ? 'just now' : rtf.format(n, units[i][0]); break; }
      }
    }
  }

  var fly = document.querySelector('.fly');
  if (!fly) return;
  fly.addEventListener('click', function (e) {
    e.preventDefault();
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    if (still) return;
    fly.classList.add('away');
    setTimeout(function () { fly.classList.remove('away'); fly.blur(); }, 1600);
  });
})();
