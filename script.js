/* ── Phone menu ──
   Under 760px the nav links wrapped onto four or five rows and took a large
   part of the first screen on every page. This adds a Menu button to the bar
   and folds the links behind it. The CSS that hides them only applies once
   nav.has-menu is set here, so without this script the old wrapped nav stays. */
(function () {
  function init() {
    var nav = document.querySelector('nav');
    var links = nav && nav.querySelector('.nav-links');
    var wrap = links && links.parentElement;
    var mark = wrap && wrap.querySelector('.mark');
    if (!links || !mark || nav.querySelector('.nav-toggle')) return;

    if (!links.id) links.id = 'site-nav-links';

    var bar = document.createElement('div');
    bar.className = 'nav-bar-actions';

    /* A copy of the primary button sits in the bar when it fits beside the
       logo and Menu. The original stays in the list for when it does not. */
    var primary = links.querySelector('.nav-primary');
    var barPrimary = null;
    if (primary) {
      barPrimary = primary.cloneNode(true);
      barPrimary.classList.add('nav-primary-bar');
      bar.appendChild(barPrimary);
    }

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'nav-toggle';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', links.id);
    btn.innerHTML = '<span class="nav-toggle-icon" aria-hidden="true"></span>Menu';
    bar.appendChild(btn);

    mark.insertAdjacentElement('afterend', bar);
    nav.classList.add('has-menu');

    var phone = window.matchMedia('(max-width: 760px)');

    function setOpen(open, returnFocus) {
      nav.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open && returnFocus) btn.focus();
    }

    /* Show the bar copy of the primary button only if the row has room. */
    function fit() {
      if (!barPrimary) return;
      nav.classList.remove('nav-tight');
      if (!phone.matches) return;
      if (bar.getBoundingClientRect().top > mark.getBoundingClientRect().top + 4 ||
          wrap.scrollWidth > wrap.clientWidth) {
        nav.classList.add('nav-tight');
      }
    }

    btn.addEventListener('click', function () {
      setOpen(btn.getAttribute('aria-expanded') !== 'true', false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('nav-open')) setOpen(false, true);
    });
    document.addEventListener('click', function (e) {
      if (nav.classList.contains('nav-open') && !nav.contains(e.target)) setOpen(false, false);
    });
    /* Same-page links (/#about) do not reload, so close the list behind them. */
    links.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false, false);
    });
    function onChange() { if (!phone.matches) setOpen(false, false); fit(); }
    if (phone.addEventListener) phone.addEventListener('change', onChange);
    else if (phone.addListener) phone.addListener(onChange);
    window.addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    fit();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* reveal animations (index page) */
const obs = new IntersectionObserver((entries) => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); obs.unobserve(e.target); } });
  }, { threshold: .15 });
  document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
  document.querySelectorAll('header .reveal').forEach((el, i) => { el.style.transitionDelay = (i * .12) + 's'; });

/* ── resource download gating ──
   Set GATE_DOWNLOADS to false to disable email gates on all resource downloads.
   When false, gate forms hide and direct download links show. */
var GATE_DOWNLOADS = true;

(function () {
  if (!GATE_DOWNLOADS) {
    document.querySelectorAll('.gate-form').forEach(function (el) { el.style.display = 'none'; });
    document.querySelectorAll('.gate-download').forEach(function (el) { el.style.display = 'block'; });
  }
})();

/* ── MailerLite Universal: reveal download after form success ── */
(function () {
  var gates = document.querySelectorAll('.gate-section .ml-embedded');
  if (!gates.length) return;

  gates.forEach(function (embed) {
    var section = embed.closest('.gate-section');
    if (!section) return;
    var revealed = false;

    var mo = new MutationObserver(function () {
      if (revealed) return;
      var el = embed.querySelector('[class*="success"]');
      if (el && el.clientHeight > 0) {
        revealed = true;
        var dl = section.querySelector('.gate-download');
        if (dl) dl.style.display = 'block';
        mo.disconnect();
      }
    });

    mo.observe(embed, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
  });
})();

/* copy-to-clipboard for prompt blocks */
function copyPrompt(btn) {
  var text = btn.parentElement.querySelector('.q').innerText.replace(/^\u201c|\u201d$/g, '').replace(/^"|"$/g, '');
  navigator.clipboard.writeText(text).then(function () {
    var t = document.getElementById('toast');
    if (t) { t.classList.add('show'); }
    var old = btn.innerText; btn.innerText = 'Copied';
    setTimeout(function () { if (t) { t.classList.remove('show'); } btn.innerText = old; }, 1600);
  });
}
