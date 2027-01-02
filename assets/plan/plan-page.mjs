// The /plan/<robot>/ and /en/plan/<robot>/ page source for any robot, from its data (pure: no DOM, no fs).
// tools/build.mjs renders it like a tools/content page: a <!--meta {...}--> header, then the body with {root}
// placeholders; assets/plan/plan.js fills the plan in the browser from plan/<robot>/data.json.
//
// Every visible text has a generic default built from the data. A robot's map can replace any of them in its
// optional "page" block (data/components/<robot>.json): page.name, page.draft, page.form_columns (2 | 3), and page.cs / page.en with the keys
// of TEXT below plus meta, form, next and disclaimers. Texts are trusted repository HTML, like tools/content pages.
// page.compact: true gives the short layout: total, the list by shop with ticks, everything else folded, and the
// Parts | Assembly tabs. page.short = { component: { cs, en } } are the short part names used there, page.steps
// (added by the build) links a part to the step of the robot's guide that uses it.
// How to add a robot: docs/pipeline/components.md.

import { robotTabs } from '../../tools/guides/steps.mjs';

const TEXT = {
  cs: {
    eyebrow: 'Plán nákupu · {name}', h1: 'Plán nákupu dílů {name}',
    lead: 'Díly koupíte sami přímo u dodavatelů. My vám řekneme, co koupit, kde, za kolik s dopravou a kdy to dorazí. Nic neprodáváme a za vás neobjednáváme.',
    stamp: 'Nejstarší ověření ceny v plánu:',
    noscript: 'Plán se počítá v prohlížeči. Zapněte JavaScript, nebo se podívejte do <a href="{data}">dat s cenami a zdroji</a>.',
    safety_label: 'Bezpečnost', safety_h: 'Bezpečnost',
    cfg_label: 'Konfigurace', robot_legend: 'Co stavíte', print_legend: 'Tištěné díly',
    print_self: 'Vytisknu si sám', print_self_small: 'Soubory STL jsou volně k dispozici.',
    print_service: 'Tiskový servis', print_service_small: 'Nahrajete STL a necháte si udělat nabídku.',
    check_label: 'Kontrola dílů', warn_h: 'Než objednáte: zkontrolujte díly',
    warn_p: 'Inzeráty bývají nepřesné. Než díl objednáte, porovnejte inzerát s tím, co plán hledá.',
    check_summary: 'Tabulka variant, jak je ověřit a kontrola inzerátu', how_h: 'Jak díly ověřit',
    chk_h: 'Zkontrolujte inzerát', chk_p: 'Vložte název nebo popis inzerátu. Kontrola proběhne jen ve vašem prohlížeči, nic se nikam neposílá.',
    chk_for: 'Který díl', chk_text: 'Text inzerátu', chk_placeholder: 'Např. název dílu z inzerátu', chk_btn: 'Zkontrolovat',
    buy_label: 'Plán nákupu', print_btn: 'Vytisknout plán', ticks: 'Zaškrtnutí se ukládá jen ve vašem prohlížeči.',
    no_affiliate: 'Všechny odkazy jsou obyčejné odkazy na obchody. Žádný z nich není affiliate a za doporučení nic nedostáváme.',
    tools_label: 'Nářadí a čas', tools_h: 'Co budete potřebovat za nástroje', time_h: 'Odhad času stavby',
    arr_label: 'Co už dorazilo',
    arr_p: 'Odškrtávejte, co přišlo. Čísla zásilek si můžete poznamenat k jednotlivým obchodům. Ukládají se jen ve vašem prohlížeči; zásilky nesledujeme a k vašim účtům u obchodů nemáme přístup.',
    next_h: 'Díly jsou doma. Další krok:', next_guide: 'Návod na sestavení', next_guide_small: 'Postup stavby krok za krokem',
    wait: 'Až dorazí díly potřebné ke stavbě, ukážeme vám tady další krok.',
    disc_label: 'Upozornění', disc_h: 'Nejsme prodejce', data_label: 'Zdroj dat:'
  },
  en: {
    eyebrow: 'Buying plan · {name}', h1: '{name} parts buying plan',
    lead: 'You buy the parts yourself, directly from suppliers. We tell you what to buy, where, what it costs with shipping and when it arrives. We sell nothing and never order for you.',
    stamp: 'Oldest price check in this plan:',
    noscript: 'The plan is calculated in your browser. Turn on JavaScript, or see the <a href="{data}">price and source data</a>.',
    safety_label: 'Safety', safety_h: 'Safety',
    cfg_label: 'Configuration', robot_legend: 'What are you building', print_legend: 'Printed parts',
    print_self: 'I’ll print them myself', print_self_small: 'The STL files are free to download.',
    print_service: 'Print service', print_service_small: 'Upload the STLs and get a quote.',
    check_label: 'Part check', warn_h: 'Before you order: check the parts',
    warn_p: 'Listings can be inaccurate. Before you order a part, compare the listing with what the plan looks for.',
    check_summary: 'Variant table, how to check it, and a listing checker', how_h: 'How to check the parts',
    chk_h: 'Check a listing', chk_p: 'Paste the title or description of a listing. The check runs only in your browser; nothing is sent anywhere.',
    chk_for: 'Which part', chk_text: 'Listing text', chk_placeholder: 'e.g. the part name from the listing', chk_btn: 'Check',
    buy_label: 'Buying plan', print_btn: 'Print the plan', ticks: 'Ticks are saved only in your browser.',
    no_affiliate: 'All links are plain links to the shops. None of them is an affiliate link and we get nothing for recommending a shop.',
    tools_label: 'Tools and time', tools_h: 'Tools you will need', time_h: 'Build time estimate',
    arr_label: 'What has arrived',
    arr_p: 'Tick what has arrived. You can note tracking numbers next to each shop. They are stored only in your browser; we don’t track parcels and have no access to your shop accounts.',
    next_h: 'The parts are here. Next step:', next_guide: 'Assembly guide', next_guide_small: 'The build, step by step',
    wait: 'Once the parts you need for the build arrive, the next step appears here.',
    disc_label: 'Disclaimer', disc_h: 'We are not the seller', data_label: 'Data:'
  }
};

const DISCLAIMERS = {
  cs: [
    'Díly kupujete přímo u dodavatelů. Prodávajícím je vždy daný obchod: u něj platíte, od něj máte záruku a právo na vrácení. My neobjednáváme, neplatíme a nevidíme vaše objednávky.',
    'Ceny a dostupnost se mění každý týden. U každé položky uvádíme datum ověření a stav zdroje (ověřeno, převzato ze zdroje, neověřeno, odhad). Před objednáním cenu zkontrolujte u obchodu.',
    'Cena s dopravou je rozpětí: zboží s DPH, u obchodů z EU možné navýšení DPH na českých 21 % (až +1,7 %) a doprava podle našeho odhadu. Kurz je pevný předpoklad <span id="fx"></span> Kč/€.',
    'Odkazy nejsou affiliate. Kdyby se to někdy změnilo, napíšeme to přímo u odkazu.'
  ],
  en: [
    'You buy the parts directly from the suppliers. The seller is always the shop: you pay it, and it owes you the warranty and the right of withdrawal. We don’t order, don’t pay and can’t see your orders.',
    'Prices and stock change every week. Each line shows the date it was checked and the source status (verified, copied from source, unverified, estimate). Check the price at the shop before you order.',
    'The landed cost is a range: goods incl. VAT, a possible switch to Czech 21 % VAT at EU shops (up to +1.7 %) and our shipping estimate. The exchange rate is a fixed assumption of <span id="fx"></span> CZK/€.',
    'No link is an affiliate link. If that ever changes, we’ll say so right next to the link.'
  ]
};

const escAttr = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fill = (t, v) => String(t).replace(/\{(name|data)\}/g, (m, k) => v[k]);
const pick = (o, k, L) => (L === 'cs' && o[k + '_cs']) || o[k];

/** The robot's display name: page.name, the original project's name, or the id. */
export const planName = (data, page = {}) => page.name || (data.meta.project && data.meta.project.name) || data.meta.robot;

/** Page entry for the build: paths, and whether it is a draft (noindex, not in the sitemap). */
export const planPaths = (id) => ({ cs: `plan/${id}/`, en: `en/plan/${id}/` });

/** Radio groups of the configuration form: page.<lang>.form, or configs + options + print from the data. */
function formGroups(data, page, L, t) {
  if (page[L] && page[L].form) return page[L].form;
  const groups = [];
  const cfgs = Object.entries(data.configs);
  if (cfgs.length > 1) groups.push({ legend: t.robot_legend, name: 'robot', choices: cfgs.map(([id, c]) => ({ value: id, label: pick(c, 'name', L), small: pick(c, 'desc', L) || '' })) });
  for (const [k, o] of Object.entries(data.options || {})) {
    groups.push({ legend: pick(o, 'name', L), name: k, choices: [o.default, ...Object.keys(o.values).filter((v) => v !== o.default)].map((v) => ({ value: v, label: pick(o.values[v], 'name', L), small: pick(o.values[v], 'desc', L) || '' })) });
  }
  groups.push({ legend: t.print_legend, name: 'print', choices: [{ value: 'self', label: t.print_self, small: t.print_self_small }, { value: 'service', label: t.print_service, small: t.print_service_small }] });
  return groups;
}

function nextBlock(data, page, L, t) {
  const n = (page[L] && page[L].next) || null;
  if (n) return n;
  const g = data.build_time.guide[L];
  return { title: t.next_h, links: [{ href: /^https:/.test(g) ? g : '{root}' + g, label: t.next_guide, small: t.next_guide_small, external: /^https:/.test(g) }] };
}

/** "Check a listing": the form of the part checker, the same in both layouts. */
const checker = (t) => `<div class="plan-check no-print">
<h3>${t.chk_h}</h3>
<p>${t.chk_p}</p>
<label for="chk-exp">${t.chk_for}</label>
<select id="chk-exp"></select>
<label for="chk-text">${t.chk_text}</label>
<textarea id="chk-text" rows="3" placeholder="${escAttr(t.chk_placeholder)}"></textarea>
<button type="button" class="btn btn-o" id="chk-btn">${t.chk_btn}</button>
<p id="chk-out" class="plan-chk-out" aria-live="polite"></p>
</div>`;

/** Body of the short layout (page.compact). Same ids as the long one, so plan.js fills both. */
function compactBody({ data, page, L, t, v, h, groups, next, disclaimers }) {
  const id = data.meta.robot, en = L === 'en';
  const arms = !!(data.variants && data.variants.arms), checks = arms || Object.keys((data.variants && data.variants.checks) || {}).length > 0;
  const kits = (data.kits || []).length > 0;
  const why = groups.filter((g) => g.choices.some((c) => c.small));
  const C = en ? { before: 'Before you order', tools: 'Tools and build time', arrived: 'What has arrived', about: 'Prices and terms', choose: 'Which to choose', care: 'Things to watch out for', kits: 'Ready-made kit or parts?' }
    : { before: 'Než objednáte', tools: 'Nářadí a čas stavby', arrived: 'Co už dorazilo', about: 'Ceny a podmínky', choose: 'Co vybrat', care: 'Na co si dát pozor', kits: 'Hotová sada, nebo díly?' };
  const parts = JSON.stringify({ short: Object.fromEntries(Object.entries(page.short || {}).map(([k, n]) => [k, n[L]])), steps: page.steps || {} });
  const fold = (title, body, fid) => `<details class="gs-x" id="${fid}"><summary>${title}</summary><div>${body}</div></details>`;
  const guide = data.build_time.guide[L];
  return `<link rel="stylesheet" href="{root}assets/guide/steps.css">
<div class="rt-head"><h1>${h}</h1>${robotTabs(L, '{root}' + planPaths(id)[L], /^https:/.test(guide) ? guide : '{root}' + guide, 'parts')}</div>
<div class="pc" id="plan" data-lang="${L}" data-robot="${escAttr(id)}" data-root="{root}" data-compact="${escAttr(parts)}">
<noscript><p class="doc-note"><i aria-hidden="true"></i><span>${fill(t.noscript, v)}</span></p></noscript>
<div class="pc-top">
<div class="plan-sum" id="plan-sum" aria-live="polite"></div>
<form id="plan-form" class="pc-form">
${groups.map((g) => `<fieldset><legend>${g.legend}</legend><div class="pc-seg">${g.choices.map((c, i) => `<label><input type="radio" name="${escAttr(g.name)}" value="${escAttr(c.value)}"${i === 0 ? ' checked' : ''}><span>${c.short || c.label}</span></label>`).join('')}</div></fieldset>`).join('\n')}
</form>${arms ? '\n<p class="plan-cfgnote" id="plan-cfgnote" hidden></p>' : ''}${t.tip_short ? `
<p class="pc-tip">${t.tip_short}</p>` : ''}${t.check_short ? `
<p class="gs-warn">${t.check_short}</p>` : ''}${t.safety_short ? `\n<p class="gs-warn">${t.safety_short}</p>` : (data.safety || []).length ? `\n<div class="gs-warn" role="note" aria-label="${t.safety_h}"><ul class="plan-safety" id="plan-safety"></ul></div>` : ''}
</div>
<div class="pc-folds">
${t.safety_short ? fold(`<span id="safety-h">${t.safety_h}</span>`, '<ul class="plan-safety" id="plan-safety"></ul>', 'bezpecnost') + '\n' : ''}${why.length ? fold(C.choose, why.map((g) => `<p><b>${g.legend}</b></p>\n<ul>${g.choices.map((c) => `<li><b>${c.label}.</b> ${c.small || ''}</li>`).join('')}</ul>`).join('\n'), 'vyber') + '\n' : ''}${kits ? fold(C.kits, '<section class="plan-kits" id="plan-kits" aria-labelledby="kits-h" data-testid="plan-kits"></section>\n<div id="plan-alt"></div>', 'sady') + '\n' : ''}${checks ? fold(t.warn_h, `<p>${t.warn_p}</p>
<div id="variant-table"></div>
<h3>${t.how_h}</h3>
<ol id="variant-how"></ol>
<div id="variant-flags"></div>
${checker(t)}`, 'varianta') + '\n' : ''}${fold(checks ? C.care : C.before, '<div class="plan-notes" id="plan-notes"></div>', 'notes-box')}
${fold(C.tools, `<ul id="plan-tools"></ul><p id="plan-time"></p><ul id="plan-stages"></ul>${data.screws ? '<div id="plan-screws"></div>' : ''}`, 'naradi')}
</div>
<section id="nakup" aria-label="${t.buy_label}">
<div id="plan-groups"></div>
${kits ? '' : '<div id="plan-alt"></div>\n'}</section>
<p class="src pc-foot">${t.ticks} <button type="button" class="btn-link no-print" id="print-btn">${t.print_btn}</button></p>
<div class="pc-folds">
${fold(C.arrived, `<p>${t.arr_p}</p>
<ul class="plan-arr" id="plan-arrivals"></ul>
<div class="plan-track" id="plan-tracking"></div>
<div class="plan-next" id="plan-next" hidden>
<b>${next.title}</b>
${next.links.map((k) => `<a class="sim-cta" href="${escAttr(k.href)}"${k.external ? ' rel="noopener"' : ''}><span><b>${k.label}</b><small>${k.small}</small></span><span aria-hidden="true">→</span></a>`).join('\n')}
</div>
<p class="plan-wait muted" id="plan-wait">${t.wait}</p>`, 'dorazilo')}
${fold(C.about, `<p id="plan-stamp">${t.stamp} <span id="stamp-date">—</span></p>
<ul>
${disclaimers.map((d) => `<li>${d}</li>`).join('\n')}
</ul>
<p class="src">${t.data_label} <a href="${v.data}">plan/${id}/data.json</a>${t.credit || ''}</p>`, 'upozorneni')}
</div>
</div>
<script type="module" src="{root}assets/plan/plan.js"></script>
`;
}

/**
 * Page source for /plan/<id>/ (L = 'cs') or /en/plan/<id>/ (L = 'en'), in the tools/content format.
 * @param {object} data  resolved plan data (plan/<id>/data.json)
 * @param {object} [page] the map's page block
 */
export function planPageSource(data, page = {}, L = 'cs') {
  const id = data.meta.robot, en = L === 'en';
  const t = { ...TEXT[L], ...Object.fromEntries(Object.entries(page[L] || {}).filter(([, v]) => typeof v === 'string')) };
  const name = planName(data, page);
  const v = { name, data: `{root}plan/${id}/data.json` };
  const P = page[L] || {};
  const h = fill(t.h1, v);
  const m = P.meta || {};
  const meta = {
    title: m.title || `${h} | printedrobotics.cz`,
    description: m.description || (en ? `${name} parts plan: suppliers, prices with VAT and shipping, quantities and delivery times.` : `Plán nákupu dílů ${name}: dodavatelé, ceny s DPH a dopravou, počty kusů a termíny dodání.`),
    ogTitle: m.ogTitle || h,
    ogDesc: m.ogDesc || (en ? 'You buy the parts directly from suppliers. We tell you what, where and for how much.' : 'Díly koupíte sami přímo u dodavatelů. My vám řekneme co, kde a za kolik.'),
    h: m.h || m.ogTitle || h,
    print: true,
    image: m.image || `img/${id}_white.jpg`, imageW: m.imageW || 1200, imageH: m.imageH || 900,
    imageAlt: m.imageAlt || name
  };
  const arms = !!(data.variants && data.variants.arms);
  const checks = arms || Object.keys((data.variants && data.variants.checks) || {}).length > 0;
  const kits = (data.kits || []).length > 0;
  const groups = formGroups(data, page, L, t);
  const next = nextBlock(data, page, L, t);
  const disclaimers = P.disclaimers || DISCLAIMERS[L];
  let n = 0;
  const label = (s) => `${String(++n).padStart(2, '0')} — ${s}`;
  const out = [];
  out.push(`<!--meta
{"title":${JSON.stringify(meta.title)},
 "description":${JSON.stringify(meta.description)},
 "ogTitle":${JSON.stringify(meta.ogTitle)},
 "ogDesc":${JSON.stringify(meta.ogDesc)},
 "h":${JSON.stringify(meta.h)},
 "crumb":${JSON.stringify([[en ? 'Catalogue' : 'Katalog', 'katalog']])},"robot":${JSON.stringify(id)},"crumbName":${JSON.stringify(t.buy_label)},
 "print":true,
 "image":${JSON.stringify(meta.image)},"imageW":${meta.imageW},"imageH":${meta.imageH},"imageAlt":${JSON.stringify(meta.imageAlt)}}
-->
<link rel="stylesheet" href="{root}assets/plan/plan.css">
${page.compact ? compactBody({ data, page, L, t, v, h, groups, next, disclaimers }) : `<section class="g doc-hero" id="plan" data-lang="${L}" data-robot="${escAttr(id)}" data-root="{root}">
<div class="a1 mono">${fill(t.eyebrow, v)}</div>
<div class="a4" style="display:flex;flex-direction:column;gap:20px">
<h1>${h}</h1>
<p class="lead">${t.lead}</p>
<p class="plan-stamp" id="plan-stamp">${t.stamp} <span id="stamp-date">—</span></p>
<noscript><p class="doc-note"><i aria-hidden="true"></i><span>${fill(t.noscript, v)}</span></p></noscript>
</div>
</section>
`}`);
  if (page.compact) return out.join('\n');
  if ((data.safety || []).length) out.push(`<section class="section" id="bezpecnost">
<div class="g rule">
<div class="a1 mono">00 — ${t.safety_label}</div>
<div class="a4">
<div class="plan-safety-box" role="note" aria-labelledby="safety-h">
<h2 id="safety-h">${t.safety_h}</h2>
<ul class="plan-safety" id="plan-safety"></ul>
</div>
</div>
</div>
</section>
`);
  const radio = (g) => `<fieldset>
<legend>${g.legend}</legend>
${g.choices.map((c, i) => `<label class="plan-opt"><input type="radio" name="${escAttr(g.name)}" value="${escAttr(c.value)}"${i === 0 ? ' checked' : ''}><span><b>${c.label}</b>${c.small ? `<small>${c.small}</small>` : ''}</span></label>`).join('\n')}
</fieldset>`;
  out.push(`<section class="section" id="konfigurace">
<div class="g rule">
<div class="a1 mono">${label(t.cfg_label)}</div>
<div class="a4 plan-cfg">
<form id="plan-form" class="plan-form${(page.form_columns || Math.min(groups.length, 3)) === 3 ? ' plan-form-3' : ''}">
${groups.map(radio).join('\n')}
</form>
${arms ? '<p class="plan-cfgnote" id="plan-cfgnote" hidden></p>\n' : ''}<div class="plan-sum" id="plan-sum" aria-live="polite"></div>
${kits ? '<section class="plan-kits" id="plan-kits" aria-labelledby="kits-h" data-testid="plan-kits"></section>' : '<div class="plan-notes" id="plan-notes"></div>'}
</div>
</div>
</section>
`);
  if (checks) out.push(`<section class="section" id="varianta">
<div class="g rule">
<div class="a1 mono">${label(t.check_label)}</div>
<div class="a4">
<div class="plan-warn" role="note" aria-labelledby="warn-h">
<h2 id="warn-h">${t.warn_h}</h2>
<p>${t.warn_p}</p>
${arms ? `<details class="plan-more" id="variant-more" open>\n<summary>${t.check_summary}</summary>\n` : ''}<div id="variant-table"></div>
<h3>${t.how_h}</h3>
<ol id="variant-how"></ol>
<div id="variant-flags"></div>
${checker(t)}
${arms ? '</details>\n' : ''}</div>
</div>
</div>
</section>
`);
  out.push(`<section class="section" id="nakup">
<div class="g rule">
<div class="a1 mono">${label(t.buy_label)}</div>
<div class="a4">
<div class="plan-bar no-print"><button type="button" class="btn btn-o" id="print-btn">${t.print_btn}</button><span class="muted">${t.ticks}</span></div>
${kits ? `<details class="plan-alts" id="notes-box"><summary>${en ? 'Before you order' : 'Na co si dát pozor'} (<span id="notes-n"></span>)</summary><div class="plan-notes" id="plan-notes"></div></details>\n` : ''}<div id="plan-groups"></div>
<div id="plan-alt"></div>
<p class="src">${t.no_affiliate}</p>
</div>
</div>
</section>

<section class="section" id="naradi">
<div class="g rule">
<div class="a1 mono">${label(t.tools_label)}</div>
<div class="a4 prose">
<h2>${t.tools_h}</h2>
<ul id="plan-tools"></ul>
<h3 id="cas-stavby">${t.time_h}</h3>
<p id="plan-time"></p>
<ul id="plan-stages"></ul>
${data.screws ? '<div id="plan-screws"></div>\n' : ''}</div>
</div>
</section>

<section class="section" id="dorazilo">
<div class="g rule">
<div class="a1 mono">${label(t.arr_label)}</div>
<div class="a4">
<p class="ink2 plan-p">${t.arr_p}</p>
<ul class="plan-arr" id="plan-arrivals"></ul>
<div class="plan-track" id="plan-tracking"></div>
<div class="plan-next" id="plan-next" hidden>
<b>${next.title}</b>
${next.links.map((k) => `<a class="sim-cta" href="${escAttr(k.href)}"${k.external ? ' rel="noopener"' : ''}><span><b>${k.label}</b><small>${k.small}</small></span><span aria-hidden="true">→</span></a>`).join('\n')}
</div>
<p class="plan-wait muted" id="plan-wait">${t.wait}</p>
</div>
</div>
</section>

<section class="section" id="upozorneni">
<div class="g rule">
<div class="a1 mono">${label(t.disc_label)}</div>
<div class="a4 prose">
<h2>${t.disc_h}</h2>
<ul>
${disclaimers.map((d) => `<li>${d}</li>`).join('\n')}
</ul>
<p class="src">${t.data_label} <a href="${v.data}">plan/${id}/data.json</a>${t.credit || ''}</p>
${t.after ? `<p>${t.after}</p>\n` : ''}</div>
</div>
</section>
<script type="module" src="{root}assets/plan/plan.js"></script>
`);
  return out.join('\n');
}
