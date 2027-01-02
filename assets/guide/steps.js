/* Build guide: one step at a time (markup from tools/guides/steps.mjs). The step is in the address (#feet), so a link
   opens it; old stage links (#e3) open the first step of the stage, and an anchor inside a folded part opens that part.
   The finished steps stay in this browser only (localStorage, guarded). */
(function () {
  var gs = document.getElementById('gs');
  if (!gs) return;
  var en = document.documentElement.lang === 'en', KEY = 'pr-guide-' + gs.dataset.robot;
  var steps = [].slice.call(gs.querySelectorAll('.gs-step')), nav = document.getElementById('gs-nav'), now = document.getElementById('gs-now');
  var phone = window.matchMedia('(max-width:860px)'), cur = 0, st = { at: '', done: [] };
  try { var s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (s && Array.isArray(s.done)) st = { at: String(s.at || ''), done: s.done }; } catch (e) { /* storage unavailable */ }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* the guide works without it */ } }

  var bar = document.createElement('div'); bar.className = 'gs-bar'; bar.innerHTML = '<i></i>'; bar.setAttribute('aria-hidden', 'true');
  gs.insertBefore(bar, gs.firstChild);
  var go = document.createElement('div'); go.className = 'gs-go';
  go.innerHTML = '<button type="button" class="gs-prev">' + (en ? 'Back' : 'Zpět') + '</button><button type="button" class="gs-next"></button>';
  var prev = go.firstChild, next = go.lastChild;

  function show(i, how) {   // how: '' first paint, 'nav' the reader moved
    cur = i;
    var el = steps[i], sec = el.closest('.section'), n = 0;
    steps.forEach(function (x) { x.classList.toggle('cur', x === el); });
    gs.querySelectorAll('.gs-main>.section').forEach(function (x) { x.classList.toggle('cur', x === sec); });
    nav.querySelectorAll('li[data-stage]').forEach(function (x) { x.classList.toggle('cur', x.dataset.stage === sec.id); });
    nav.querySelectorAll('ol ol a').forEach(function (a) {
      var id = a.hash.slice(1), done = st.done.indexOf(id) >= 0;
      if (id === el.id) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current');
      a.classList.toggle('done', done); if (done) n++;
    });
    now.textContent = nav.querySelector('li.cur .gs-st span').textContent;
    // Both translations share step ids. The banner may still point to the step opened from the plan.
    document.querySelectorAll('.lang-sw a[data-lang], .lang-banner a[data-lang]').forEach(function (a) { a.hash = el.id; });
    bar.firstChild.style.width = n / steps.length * 100 + '%';
    prev.disabled = i === 0;
    var last = i === steps.length - 1;
    next.textContent = !last ? (en ? 'Next step' : 'Další krok') : st.done.indexOf(el.id) >= 0 ? (en ? 'Done ✓' : 'Hotovo ✓') : (en ? 'Finish' : 'Dokončit');
    el.querySelector('.gs-txt').insertBefore(go, el.querySelector('.gs-xs'));
    st.at = el.id;
    finish('');
    askAbout();
    if (phone.matches) nav.open = false;
    if (how) {
      save();
      var y = gs.getBoundingClientRect().top + window.pageYOffset;
      window.scrollTo(0, phone.matches ? y : Math.min(window.pageYOffset, y));
      el.querySelector('h3').focus({ preventScroll: true });
    }
  }
  // after the last step: the "built it" form, where the guide has one
  // (app.js sends the forms, so without it they stay hidden; it runs first, this script is deferred)
  var sends = document.documentElement.hasAttribute('data-forms');
  var fin = sends && document.getElementById('gs-fin');
  function finish(how) {
    if (!fin) return;
    fin.hidden = !(cur === steps.length - 1 && st.done.indexOf(steps[cur].id) >= 0);
    if (how && !fin.hidden) { fin.scrollIntoView({ block: 'start' }); var h = fin.querySelector('h2'); if (h) h.focus({ preventScroll: true }); }
  }
  // the question form names the step it is about; once the reader has started to write, the step stays
  var at = sends && document.querySelector('#gs-help .gs-at'), q = at && at.closest('form').querySelector('textarea');
  function askAbout() {
    if (!at || (at.dataset.step && q.value.trim())) return;
    at.textContent = at.dataset.label + ' ' + (cur + 1) + ' – ' + steps[cur].querySelector('h3').textContent;
    at.dataset.step = steps[cur].id;
    at.closest('details').hidden = false;
  }
  if (at) { at.closest('form').addEventListener('gs-sent', askAbout); q.addEventListener('input', askAbout); }
  function move(i) {
    if (i < 0 || i >= steps.length) return;
    history.pushState(null, '', '#' + steps[i].id);
    show(i, 'nav');
  }
  function index(id) {
    var el = id && document.getElementById(id), step = el && (el.closest('.gs-step') || (el.closest('.gs-main>.section') || el).querySelector('.gs-step'));
    return step ? steps.indexOf(step) : -1;
  }
  function reveal(id) {   // an anchor inside a step or in the folded notes below the steps
    var el = id && document.getElementById(id), d = el && el.closest('details.gs-x');
    if (!d) return;
    d.open = true; el.scrollIntoView({ block: 'center' });
  }
  function route(how) {
    var id = decodeURIComponent(location.hash.slice(1)), i = index(id);
    if (i < 0) i = how ? cur : Math.max(0, index(st.at));
    show(i, how);
    if (index(id) >= 0) save();   // a step opened by a link is remembered too
    if (id) reveal(id); else history.replaceState(null, '', '#' + steps[i].id);   // so Back can return to this step
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest('a[href^="#"]');
    if (!a || !(gs.contains(a) || a.closest('.gs-end'))) return;
    var id = a.getAttribute('href').slice(1), i = index(id);
    if (i < 0 && !(document.getElementById(id) || a).closest('.gs-end')) return;
    e.preventDefault();
    if (i >= 0) { history.pushState(null, '', '#' + id); show(i, 'nav'); }
    reveal(id);
  });
  prev.addEventListener('click', function () { move(cur - 1); });
  next.addEventListener('click', function () {
    var id = steps[cur].id;
    if (st.done.indexOf(id) < 0) st.done.push(id);
    if (cur < steps.length - 1) move(cur + 1); else { save(); show(cur, ''); finish('nav'); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || /^(input|textarea|select)$/i.test(e.target.tagName) || e.target.closest('.doc-t-wrap,form')) return;
    if (e.key === 'ArrowRight') move(cur + 1); else if (e.key === 'ArrowLeft') move(cur - 1);
  });
  window.addEventListener('popstate', function () { route('nav'); });
  phone.addEventListener('change', function () { nav.open = !phone.matches; });
  // print the whole guide with its folded parts open
  var opened = [];
  window.addEventListener('beforeprint', function () { opened = [].filter.call(document.querySelectorAll('details.gs-x:not([open])'), function (d) { d.open = true; return true; }); });
  window.addEventListener('afterprint', function () { opened.forEach(function (d) { d.open = false; }); });
  route('');
})();
