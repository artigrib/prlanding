// A build guide as one step per screen, from tools/guides/<robot>.mjs (format documented there). Pure: no fs, no DOM.
// The page is a plain document with every step in order; assets/guide/steps.js then shows one step at a time.
// Without JavaScript, in print and for search engines the whole guide stays readable.
const T = {
  cs: { steps: 'Kroky sestavení', all: 'Všechny kroky', need: 'Potřebujete', fix: 'Když to nejde', check: (s) => `Kontrola etapy: ${s}`, step: (i, n) => `Krok ${i} z ${n}`,
    trouble: 'Další časté problémy', about: 'O tomto návodu', sources: 'Zdroje', time: 'Čas', diff: 'Obtížnost', noTime: 'do součtu nepočítáme', est: 'odhad', optional: 'volitelné', printer: (h) => `≈ ${h} h tiskárna + `, work: 'práce',
    form: { mail: 'E-mail', mailAnswer: 'E-mail pro odpověď', send: 'Odeslat', data: 'E-mail použijeme jen k odpovědi.', how: 'Jak s ním nakládáme', privacy: 'soukromi/',
      helpT: 'Nedaří se? Zeptejte se nás', helpP: 'Napište, co se děje. S dotazem pošleme i níže uvedený krok.', helpQ: 'Co se děje', at: 'Dotaz ke kroku',
      doneT: (r) => `${r} je postavený?`, doneP: 'Gratulujeme! Napište nám, jak stavba šla a kde návod drhl. Fotku robota nám můžete poslat v odpovědi na náš e-mail, jen pokud chcete.', doneQ: 'Jak to šlo, jak dlouho to trvalo' },
    total: (a, b, p) => `≈ ${a}–${b} h práce a ≈ ${p} h tisku`, note: 'Sami jsme ho zatím nestavěli. Podle <a href="{authors}">návodu autorů</a>.' },
  en: { steps: 'Assembly steps', all: 'All steps', need: 'You need', fix: 'When it doesn’t work', check: (s) => `Stage check: ${s}`, step: (i, n) => `Step ${i} of ${n}`,
    trouble: 'More common problems', about: 'About this guide', sources: 'Sources', time: 'Time', diff: 'Difficulty', noTime: 'not counted in the total', est: 'estimate', optional: 'optional', printer: (h) => `≈ ${h} h printer + `, work: 'work',
    form: { mail: 'Email', mailAnswer: 'Email for the answer', send: 'Send', data: 'We use your email only to answer.', how: 'How we handle it', privacy: 'en/privacy/',
      helpT: 'Stuck? Ask us', helpP: 'Tell us what is happening. We’ll include the step shown below.', helpQ: 'What is happening', at: 'Question about step',
      doneT: (r) => `Is ${r} built?`, doneP: 'Congratulations! Tell us how the build went and where the guide fell short. If you’d like to share a photo, attach it to your reply to our email.', doneQ: 'How it went, how long it took' },
    total: (a, b, p) => `≈ ${a}–${b} h of work and ≈ ${p} h of printing`, note: 'We haven’t built it ourselves yet. Based on the <a href="{authors}">authors’ instructions</a>.' }
};
const TABS = { cs: { label: 'Stránky robota', parts: 'Díly', build: 'Sestavení' }, en: { label: 'Robot pages', parts: 'Parts', build: 'Assembly' } };

const escAttr = (s) => String(s).replace(/&(?!\w+;)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const cite = (s) => s.replace(/\[(\d{1,2}(?:,\d{1,2})*)\]/g, (m, n) => `<sup><a href="#sources">${n.replace(/,/g, ', ')}</a></sup>`);

/** The two tabs shared by the parts page and the build guide. on: 'parts' | 'build' */
export const robotTabs = (L, parts, build, on) => `<nav class="rt" aria-label="${TABS[L].label}"><a href="${parts}"${on === 'parts' ? ' aria-current="page"' : ''}>${TABS[L].parts}</a><a href="${build}"${on === 'build' ? ' aria-current="page"' : ''}>${TABS[L].build}</a></nav>`;

/** { component id: [step id, step number, step title] }: the first step that uses a part, for the parts page */
export const partSteps = (g, L) => Object.fromEntries(g.steps.flatMap((s, i) => (s.parts || []).map((c) => [c, [s.id, i + 1, s[L].t]])));

const spans = (g, L, id) => Object.entries((g.alias && g.alias[L]) || {}).filter(([, to]) => to === id).map(([old]) => `<span id="${old}"></span>`).join('');   // old anchors keep working
const fold = (cls, title, html, id) => `<details class="gs-x${cls}"${id ? ` id="${id}"` : ''}><summary>${title}</summary><div class="prose">${cite(html)}</div></details>`;
const fixes = (list) => `<ul>${list.map(([a, b]) => `<li class="fix"><b>${a}</b> ${b}</li>`).join('')}</ul>`;

// sent by assets/app.js (form.soft) to the same sheet as the question form of the kit page; needs JavaScript
const guideForm = (L, kind, name, title) => {
  const f = T[L].form, id = `gf-${kind}`;
  return `<form class="soft gs-form" novalidate onsubmit="return false" data-soft="${kind}" data-robot="${escAttr(name)}">
${title}<span class="muted">${f[kind + 'P']}</span>
${kind === 'help' ? `<b class="gs-at" data-label="${f.at}"></b>\n` : ''}<label class="field" for="${id}-q">${f[kind + 'Q']}<textarea id="${id}-q" name="note" rows="3" maxlength="900"></textarea></label>
<label class="field" for="${id}-m">${kind === 'help' ? f.mailAnswer : f.mail}<input id="${id}-m" type="email" name="email" autocomplete="email" autocapitalize="off" spellcheck="false" inputmode="email"></label>
<button type="submit" class="btn btn-o">${f.send}</button>
<span class="soft-note">${f.data} <a href="{root}${f.privacy}">${f.how}</a></span>
<span class="soft-msg" role="status" aria-live="polite"></span></form>`;
};

/** Page source in the tools/content format. time: build_time of data/components/<robot>.json (or the same shape, optional total: [lo, hi]); paths: { plan, guide } without {root} */
export function stepGuideSource(g, L, time, paths) {
  const t = T[L], G = g[L], n = g.steps.length;
  const num = (x) => String(x).replace('.', L === 'cs' ? ',' : '.');
  const hours = (id) => { const s = time.stages.find((x) => x.id === id); return s && (s.h || s.h_per_unit); };
  const work = (id) => { const h = hours(id); return h ? `${num(h[0])}–${num(h[1])} h` : ''; };
  const printer = (id) => (time.stages.find((x) => x.id === id) || {}).printer;
  const opt = (id) => ((time.stages.find((x) => x.id === id) || {}).optional ? `, ${t.optional}` : '');
  const sum = (i) => time.stages.reduce((a, s) => a + (s.h || s.h_per_unit)[i], 0);
  const total = time.total || [sum(0), sum(1)];
  const more = ([title, html, id]) => fold('', title, spans(g, L, id) + html, id);
  const m = g.meta[L];
  const meta = { ...m, article: true, howto: true, date: g.date, modified: g.modified, image: g.image, imageW: 1200, imageH: 900 };

  const fig = (s, i) => {
    const c = s[L], f = '{root}' + (s.pic || g.figs + s.fig), lazy = i ? ' loading="lazy" decoding="async"' : '';
    const sizes = 'sizes="(min-width: 1000px) 46vw, calc(100vw - 32px)"';
    const img = s.pic || /\.svg$/.test(s.fig) ? `<img src="${f}" alt="${escAttr(c.alt)}" width="1200" height="900"${lazy}>`
      : `<picture><source type="image/webp" srcset="${f}-600.webp 600w, ${f}-1200.webp 1200w" ${sizes}><img src="${f}-1200.jpg" srcset="${f}-600.jpg 600w, ${f}-1200.jpg 1200w" ${sizes} alt="${escAttr(c.alt)}" width="1200" height="900"${lazy}></picture>`;
    const key = c.key ? `<ol class="gs-key">${c.key.map((k) => `<li>${k}</li>`).join('')}</ol>` : '';
    return `<figure class="gs-fig">${img}<figcaption>${key}${c.cap ? `<p>${c.cap}</p>` : ''}</figcaption></figure>`;
  };
  const step = (s, i) => {
    const c = s[L], stage = g.stages.find((x) => x.id === s.stage)[L][0];
    return `<article class="gs-step" id="${s.id}" aria-labelledby="${s.id}-h">
${fig(s, i)}
<div class="gs-txt">${spans(g, L, s.id)}
<p class="gs-n">${t.step(i + 1, n)}</p>
<h3 id="${s.id}-h" tabindex="-1">${c.t}</h3>
${c.need.length ? `<ul class="gs-need" aria-label="${t.need}">${c.need.map(([q, p]) => `<li>${q ? `<b>${q}</b> ` : ''}${p}</li>`).join('')}</ul>\n` : ''}<ul class="gs-do">
${c.do.map((x) => `<li>${cite(x)}</li>`).join('\n')}
</ul>
${c.code ? `<pre class="gs-code" tabindex="0"><code>${c.code}</code></pre>\n` : ''}${c.warn ? `<p class="gs-warn">${cite(c.warn)}</p>\n` : ''}<div class="gs-xs">
${[c.more && more(c.more), c.more2 && more(c.more2), c.fix && fold('', t.fix, fixes(c.fix)), c.check && fold('', t.check(stage), `<ul class="chk">${c.check.map((x) => `<li>${x}</li>`).join('')}</ul>`)].filter(Boolean).join('\n')}
</div>
</div>
</article>`;
  };
  const stage = (st, k) => {
    const [name, diff] = st[L], w = work(st.id), pr = printer(st.id) ? t.printer(num(time.printer_h_per_unit)) : '';
    return `<section class="section" id="${st.id}">
<header class="gs-sh"><div class="a1 mono">${k} — ${name}</div>
<h2>${name}</h2>
<p class="stage-meta"><span>${t.time} <b>${w ? `${pr}${w}${pr ? ' ' + t.work : ''} (${t.est}${opt(st.id)})` : t.noTime}</b></span><span>${t.diff} <b>${diff}</b></span></p></header>
${g.steps.map((s, i) => (s.stage === st.id ? step(s, i) : '')).filter(Boolean).join('\n')}
</section>`;
  };
  const nav = g.stages.map((st) => `<li data-stage="${st.id}"><a class="gs-st" href="#${st.id}"><span>${st[L][0]}</span><small>${work(st.id)}</small></a><ol>${g.steps.filter((s) => s.stage === st.id).map((s) => `<li><a href="#${s.id}">${s[L].t}</a></li>`).join('')}</ol></li>`).join('\n');

  return `<!--meta
${JSON.stringify(meta)}
-->
<link rel="stylesheet" href="{root}assets/guide/steps.css">
<div class="rt-head"><h1>${G.h1}</h1>${robotTabs(L, '{root}' + paths.plan, '{root}' + paths.guide, 'build')}</div>
<div class="gs" id="gs" data-robot="${g.robot}">
<script>document.getElementById('gs').classList.add('gs-on')</script>
<details class="gs-nav" id="gs-nav" open><summary><span id="gs-now">${t.steps}</span><span class="gs-all">${t.all}</span></summary>
<nav aria-label="${t.steps}"><ol>
${nav}
</ol></nav>
<p class="gs-time">${t.total(num(total[0]), num(total[1]), num(time.printer_h_per_unit))} (${t.est})</p></details>
<div class="gs-main">
${g.stages.map(stage).join('\n')}
</div>
</div>
${g.forms ? `<section class="gs-fin" id="gs-fin" aria-labelledby="gs-fin-h" hidden>${guideForm(L, 'done', G.name, `<h2 id="gs-fin-h" tabindex="-1">${t.form.doneT(G.name)}</h2>`)}</section>\n` : ''}<div class="gs-end">
${g.forms ? `<details class="gs-x" id="gs-help" hidden><summary>${t.form.helpT}</summary><div>${guideForm(L, 'help', G.name, '')}</div></details>\n` : ''}<p class="gs-note">${(G.note || t.note).replace('{authors}', g.authors)} ${G.figNote}</p>
${fold('', t.trouble, spans(g, L, 'troubleshooting') + (typeof g.trouble[L] === 'string' ? g.trouble[L] : fixes(g.trouble[L])), 'troubleshooting')}
${fold('', t.about, spans(g, L, 'about') + g.about[L], 'about')}
${fold(' src', t.sources, spans(g, L, 'sources') + g.sources[L], 'sources')}
</div>
<script src="{root}assets/guide/steps.js" defer onerror="document.getElementById('gs').classList.remove('gs-on')"></script>
`;
}
