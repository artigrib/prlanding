// /plan/<robot>/ and /en/plan/<robot>/: renders the purchase plan from plan/<robot>/data.json (built by tools/build.mjs
// from data/components/<robot>.json and the parts library data/parts/).
// The page says which robot via data-robot on #plan; every radio group in #plan-form is a plan option
// (robot = config, print, and any data.options group such as the SVRN module).
// State (configuration, ticks, tracking numbers) lives only in this browser (localStorage, guarded).
// No network calls besides loading the data file; no carrier APIs; no accounts.
import { buildPlan, checkPartVariant, soldOut, stockState, stockText, isoToday } from './plan-core.mjs';
import { watchShopClicks } from './shop-click.mjs';

const host = document.getElementById('plan');
const L = host.dataset.lang === 'en' ? 'en' : 'cs';
const ROOT = host.dataset.root || '../../';
const ROBOT = /^[a-z0-9]+$/.test(host.dataset.robot || '') ? host.dataset.robot : 'so101';
const KEY = 'pr-plan-' + ROBOT;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const S = {
  cs: {
    total: 'Celkem s DPH a dopravou', goods: 'zboží', eta: 'Doručení', days: 'dní', slowest: 'podle nejpomalejší položky',
    build: 'Čas stavby (odhad)', print: 'tisk', work: 'práce', h: 'h', est: 'odhad', perPiece: '/ ks',
    qty: 'ks', ordered: 'Mám objednáno', open: 'Otevřít u dodavatele', alt: 'Další zdroje', notRec: 'nedoporučujeme',
    ship: 'Doprava', vat: { eu_oss: 'cena s DPH (DE 19 %), při OSS až +1,7 %', cz: 'cena s 21 % DPH', cz_nonvat: 'konečná cena (neplátce DPH)', cn_ioss: 'DPH přes IOSS, clo 3 € za položku', non_eu: 'dovoz mimo EU: DPH a clo 3 € za položku', per_vendor: 'DPH podle zvoleného dodavatele', none: '' },
    landed: 'Celkem s dopravou', subtotal: 'Zboží', status: { verified: 'ověřeno', carried: 'převzato ze zdroje', unverified: 'neověřeno', estimate: 'odhad' },
    joint: 'Kloub', code: 'Kód', volt: 'Napětí', ratio: 'Převod', follower_12v: 'Follower 12 V', follower_74v: 'Follower 7,4 V', leader: 'Leader 7,4 V',
    jn: { shoulder_pan: 'základna', shoulder_lift: 'rameno', elbow_flex: 'loket', wrist_flex: 'zápěstí', wrist_roll: 'rotace zápěstí', gripper: 'chapadlo' },
    flagsH: 'Zdroje, které nedoporučujeme nebo kde je třeba dát pozor', allJoints: 'všechny klouby', jointN: (a, j, n) => `${a}, kloub ${j} (${n})`, joints1: 'kloub', joints: 'klouby', and: 'a',
    verdict: { match: 'Sedí', likely: 'Pravděpodobně sedí', check_selection: 'Zkontrolujte vybranou variantu', mismatch: 'Nesedí', inconsistent: 'Nedoporučujeme: inzerát si odporuje', unknown: 'Nelze určit' },
    found: 'V textu', none: 'nic', tools: 'Šrouby a horny serv: viz tabulka šroubů.', time: (p, w) => `${p ? `Tisk ${p} h (tiskárna běží sama) a ` : ''}${w} h práce podle etap návodu. Je to odhad, ne slib.`, guide: 'Návod na sestavení', stage: 'Etapa', optStage: 'volitelné', guideFor: 'v návodu: etapa',
    printNote: 'Tisk', more: 'Podrobnosti', track: 'Číslo zásilky', trackHint: 'jen u vás v prohlížeči', optional: 'volitelné',
    altH: 'Alternativa pro pár', altNote: 'Cena bez dopravy a cla, převzato', service: 'Nabídku udělá', checked: 'ověřeno',
    req: 'nutné', opt: 'volitelné', backorder: 'Sklad', printed_by_you: 'Soubory STL', fx: 'Kurz',
    part: 'Díl', need: 'Co hledat', avoid: 'Čemu se vyhnout', partFor: 'Který díl', srcs: 'Zdroje', checkedOn: 'ověřeno',
    rv: (d) => `Co píšou kupující (k ${d})`, rvCount: (n) => `${n} ${n === 1 ? 'recenze' : n < 5 ? 'recenze' : 'recenzí'}`,
    rvType: { variant_mismatch: 'jiná varianta', shipping_time: 'doručení', quality: 'kvalita', missing_parts: 'chybějící díly', positive: 'kladně' },
    noteLevel: { verify: 'Ověřte', changed: 'Změna', info: 'Info' }, docs: 'dokumentace, ne obchod', guideExt: 'návod projektu',
    found2: 'V textu nalezeno', problems: 'Problém',
    backorderNote: (d) => `Na objednávku${d ? ` do ${d}` : ''}. Nechcete čekat? V „Další zdroje“ můžete zvolit jiný zdroj.`,
    swapFailed: 'Tuto nabídku nelze použít. Původní výběr zůstává.',
    swapReset: 'Uložený výběr už nelze použít. V této konfiguraci jsme obnovili doporučené zdroje jen u uvedených dílů.',
    useSrc: 'Použít tento zdroj', useDefault: 'Zpět na doporučený zdroj', swapped: 'Zvolili jste jiný než doporučený zdroj.', sameTotal: (n) => `Do košíku celkem ${n} ks, díl je v seznamu dvakrát.`,
    altsH: 'Hotové sady a díly místo jednotlivých položek', landedEst: 'S dopravou a dovozem (odhad)', landedEu: 'S dopravou (odhad)', stillNeeded: 'Ještě budete potřebovat',
    contents: 'Obsah sady podle', from: 'cena',
    sc: { h: 'Šrouby na ruku', part: 'Kloub', total: 'Celkem', follower: 'Follower', leader: 'Leader', pair: 'Pro celý plán', src: 'Zdroj' },
    kits: {
      h: 'Hotová sada vs. díly zvlášť', planLink: 'Plán nákupu po dílech', kit: 'Hotová sada', parts: 'Díly zvlášť (plán níže)', total: 'Celkem s dopravou', orders: 'Objednávky', variants: 'Varianty serv', print: 'Tištěné díly', eta: 'Doručení',
      one: '1 obchod', shops: (n) => `${n} ${n === 1 ? 'obchod' : n < 5 ? 'obchody' : 'obchodů'}`, ok: 'sestava ověřená v inzerátu', self: 'hlídáte sami u každého inzerátu',
      printed: { included: 'v sadě', not_included: 'nejsou v sadě' }, printPlan: { self: 'tisknete sami', service: 'tiskový servis' },
      recKit: (n) => `Pro většinu lidí doporučujeme hotovou sadu ${n}:`, recKitWhy: (t, p) => `jedna objednávka, ověřené varianty serv, celkem ${t} s dopravou. Díly zvlášť podle plánu níže vyjdou na ${p}.`,
      recParts: (self) => self ? 'Když tisknete sami, vyjdou díly zvlášť levněji:' : 'Díly zvlášť vyjdou levněji:',
      recPartsWhy: (p, t, n) => `${p} oproti ${t} za hotovou sadu ${n}. Sada je pohodlnější (jedna objednávka, ověřené varianty serv), ale dražší.`,
      noKit: 'Pro tuto konfiguraci jsme hotovou sadu neověřili. Kupte díly podle plánu níže.',
      noEligible: 'Hotovou sadu, kterou bychom teď mohli doporučit, pro tuto konfiguraci nemáme (vyprodáno, jen pro firmy nebo neověřeno). Kupte díly podle plánu níže.',
      missing: 'Ještě dokoupíte', nothingMissing: 'Podle obsahu sady nic dalšího kupovat nemusíte.', alsoCheck: 'Zkontrolujte', toPlan: 'v plánu',
      others: (n) => `Všechny sady pro tuto konfiguraci (${n})`, open: 'Otevřít u prodejce', landed: 'S dopravou do ČR', withMissing: 'i s tím, co chybí',
      basis: { eu_oss: 'cena s DPH, při OSS až +1,7 %, doprava odhadem', domestic: 'cena s DPH, doprava odhadem', ioss: 'DPH přes IOSS, clo 3 € za položku', import_vat: 'nad 150 €: DPH z dovozu, clo a poplatek za proclení' },
      blockers: { not_verified: 'cenu a obsah jsme znovu neověřili', variant_mismatch: 'nesprávná sestava serv', out_of_stock: 'vyprodáno', business_only: 'jen pro firmy', no_cz_shipping: 'nedoručuje do ČR' },
      shipsCz: { yes: '', unverified: 'Doručení do ČR ověřte v košíku.', no: 'Nedoručuje do ČR.' }, assembled: { yes: 'smontovaná', no: 'k sestavení', unknown: 'zda je smontovaná, neuvádí' },
      when: 'Plán po dílech níže se hodí pro vlastní výběr dodavatelů, jiné varianty (např. jiný materiál nebo 12 V jen pro follower) a když jsou sady vyprodané.',
      honest: 'Doporučujeme podle nejnižší ceny s dopravou mezi ověřenými sadami se správnými servy, které jsou skladem. Ne podle provize: odkazy nejsou affiliate.'
    },
    goList: (n) => `Přejít na nákupní seznam (${n} ${n === 1 ? 'obchod' : n < 5 ? 'obchody' : 'obchodů'})`,
    cfgNote: 'Bez leaderu ruku po kalibraci rozhýbete jen přehráním nahraného pohybu (lerobot-replay), například datasetu z návodu se simulací. Teleoperace a vlastní ukázky potřebují leader.'
  },
  en: {
    total: 'Total incl. VAT and shipping', goods: 'goods', eta: 'Delivery', days: 'days', slowest: 'set by the slowest line',
    build: 'Build time (estimate)', print: 'print', work: 'work', h: 'h', est: 'estimate', perPiece: '/ pc',
    qty: 'pcs', ordered: 'I’ve ordered this', open: 'Open at supplier', alt: 'Other sources', notRec: 'not recommended',
    ship: 'Shipping', vat: { eu_oss: 'price incl. VAT (DE 19 %), up to +1.7 % with OSS', cz: 'price incl. 21 % VAT', cz_nonvat: 'final price (not a VAT payer)', cn_ioss: 'VAT via IOSS, €3 duty per line', non_eu: 'non-EU import: VAT and €3 duty per line', per_vendor: 'VAT depends on the vendor', none: '' },
    landed: 'Landed', subtotal: 'Goods', status: { verified: 'verified', carried: 'copied from source', unverified: 'unverified', estimate: 'estimate' },
    joint: 'Joint', code: 'Code', volt: 'Voltage', ratio: 'Gear ratio', follower_12v: 'Follower 12 V', follower_74v: 'Follower 7.4 V', leader: 'Leader 7.4 V',
    jn: { shoulder_pan: 'base', shoulder_lift: 'shoulder', elbow_flex: 'elbow', wrist_flex: 'wrist', wrist_roll: 'wrist roll', gripper: 'gripper' },
    flagsH: 'Sources we do not recommend or that need care', allJoints: 'all joints', jointN: (a, j, n) => `${a}, joint ${j} (${n})`, joints1: 'joint', joints: 'joints', and: 'and',
    verdict: { match: 'Matches', likely: 'Probably matches', check_selection: 'Check the selected variant', mismatch: 'Does not match', inconsistent: 'Not recommended: the listing contradicts itself', unknown: 'Cannot tell' },
    found: 'Found', none: 'nothing', tools: 'Servo screws and horns: see the screw table.', time: (p, w) => `${p ? `Printing ${p} h (unattended) and ` : ''}${w} h of work across the guide’s stages. This is an estimate, not a promise.`, guide: 'Assembly guide', stage: 'Stage', optStage: 'optional', guideFor: 'guide: stage',
    printNote: 'Print', more: 'Details', track: 'Tracking number', trackHint: 'stored only in your browser', optional: 'optional',
    altH: 'Alternative for a pair', altNote: 'Price without shipping and duty, carried', service: 'Get a quote from', checked: 'checked',
    req: 'required', opt: 'optional', backorder: 'Stock', printed_by_you: 'STL files', fx: 'FX',
    part: 'Part', need: 'Look for', avoid: 'Avoid', partFor: 'Which part', srcs: 'Sources', checkedOn: 'checked',
    rv: (d) => `What buyers say (as of ${d})`, rvCount: (n) => `${n} review${n === 1 ? '' : 's'}`,
    rvType: { variant_mismatch: 'wrong variant', shipping_time: 'delivery', quality: 'quality', missing_parts: 'missing parts', positive: 'positive' },
    noteLevel: { verify: 'Verify', changed: 'Changed', info: 'Info' }, docs: 'documentation, not a shop', guideExt: 'project guide',
    found2: 'Found in the text', problems: 'Problem',
    backorderNote: (d) => `On backorder${d ? ` until ${d}` : ''}. Don’t want to wait? Pick another source under “Other sources”.`,
    swapFailed: 'We couldn’t use this offer. Your previous choice still applies.',
    swapReset: 'We couldn’t use these saved choices. Only the listed parts in this configuration reverted to their recommended sources.',
    useSrc: 'Use this source', useDefault: 'Back to the recommended source', swapped: 'You picked a source other than the recommended one.', sameTotal: (n) => `Put ${n} pcs in the basket in total, the part is listed twice.`,
    altsH: 'Ready-made kits and parts instead of single lines', landedEst: 'Landed incl. import (estimate)', landedEu: 'Landed (estimate)', stillNeeded: 'You will still need',
    contents: 'Kit contents per', from: 'price',
    sc: { h: 'Screws per arm', part: 'Joint', total: 'Total', follower: 'Follower', leader: 'Leader', pair: 'For the whole plan', src: 'Source' },
    kits: {
      h: 'Ready-made kit vs. parts separately', planLink: 'Parts buying plan', kit: 'Ready-made kit', parts: 'Parts separately (plan below)', total: 'Landed total', orders: 'Orders', variants: 'Servo variants', print: 'Printed parts', eta: 'Delivery',
      one: '1 shop', shops: (n) => `${n} shop${n === 1 ? '' : 's'}`, ok: 'mix verified on the listing', self: 'you check every listing',
      printed: { included: 'included', not_included: 'not included' }, printPlan: { self: 'you print them', service: 'print service' },
      recKit: (n) => `For most people we recommend the ready-made kit ${n}:`, recKitWhy: (t, p) => `one order, verified servo variants, ${t} landed. The parts plan below comes to ${p}.`,
      recParts: (self) => self ? 'If you print the parts yourself, buying parts separately is cheaper:' : 'Buying parts separately is cheaper:',
      recPartsWhy: (p, t, n) => `${p} against ${t} for the ready-made kit ${n}. The kit is easier (one order, verified servo variants) but costs more.`,
      noKit: 'We have not verified a ready-made kit for this configuration. Buy the parts from the plan below.',
      noEligible: 'No kit we could recommend right now for this configuration (sold out, business only or not verified). Buy the parts from the plan below.',
      missing: 'You still need to buy', nothingMissing: 'Per the kit contents you need nothing else.', alsoCheck: 'Check', toPlan: 'in the plan',
      others: (n) => `All kits for this configuration (${n})`, open: 'Open at seller', landed: 'Landed in CZ', withMissing: 'including what is missing',
      basis: { eu_oss: 'price incl. VAT, up to +1.7 % with OSS, shipping estimated', domestic: 'price incl. VAT, shipping estimated', ioss: 'VAT via IOSS, €3 duty per line', import_vat: 'over €150: import VAT, duty and a clearance fee' },
      blockers: { not_verified: 'price and contents not re-checked', variant_mismatch: 'wrong servo mix', out_of_stock: 'sold out', business_only: 'business customers only', no_cz_shipping: 'does not ship to CZ' },
      shipsCz: { yes: '', unverified: 'Check delivery to CZ in the cart.', no: 'Does not ship to CZ.' }, assembled: { yes: 'assembled', no: 'to assemble', unknown: 'assembly not stated' },
      when: 'The parts plan below is for picking your own suppliers, other variants (e.g. another material, or 12 V for the follower only) and when kits are sold out.',
      honest: 'We recommend by the lowest landed price among verified, in-stock kits with the right servos. Never by commission: no link is an affiliate link.'
    },
    goList: (n) => `Go to the shopping list (${n} shop${n === 1 ? '' : 's'})`,
    cfgNote: 'Without a leader, after calibration you can only move the arm by replaying recorded motion (lerobot-replay), for example a dataset from the simulation guide. Teleoperation and your own demonstrations need a leader.'
  }
}[L];

const nf = new Intl.NumberFormat(L === 'en' ? 'en-GB' : 'cs-CZ', { maximumFractionDigits: 2, minimumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat(L === 'en' ? 'en-GB' : 'cs-CZ', { maximumFractionDigits: 2, minimumFractionDigits: 2 });
const eur = (x) => L === 'en' ? `€${nf2.format(x)}` : `${nf2.format(x)} €`;
const rng = (r, unit = '') => (r[0] === r[1] ? `${nf.format(r[0])}${unit}` : `${nf.format(r[0])}–${nf.format(r[1])}${unit}`);
// euros: '369–390 €' in Czech, '€369–390' in English
const rngE = (r) => L === 'en' ? '€' + rng(r) : rng(r, ' €');
// '18.12.2026' in Czech, '18 Dec 2026' in English
const date = (iso) => { if (L === 'en') return new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
const pick = (o, k) => (L === 'cs' && o[k + '_cs']) || o[k];
const CZK = L === 'en' ? ' CZK' : ' Kč';
const money = (price, cur) => cur === 'CZK' ? `${nf.format(price)}${CZK}` : cur === 'EUR' ? eur(price) : `${nf.format(price)} ${cur}`;
// a restock date already before today is never shown as current (plan-core stockText)
const TODAY = isoToday();
const stock = (t, checked) => stockText(t, L, { checked, today: TODAY, date });
// the assembly guide: ours (relative path with #stage anchors) or the original project's page (absolute, no anchors)
const extGuide = () => /^https:/.test(data.build_time.guide[L]);
const guideUrl = (stage) => extGuide() ? data.build_time.guide[L] : ROOT + data.build_time.guide[L] + (stage ? '#' + stage : '');
const linkUrl = (k) => { const u = k.url || k['url_' + L]; return /^https:/.test(u) ? u : ROOT + u; };
const badge = (st, d) => `<span class="pb pb-${esc(st)}">${esc(S.status[st] || st)}${d ? ' ' + date(d).replace(/ /g, '\u00a0') : ''}</span>`;

/* ---------- local state (guarded: private mode, blocked storage, previews) ---------- */
function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable: page still works */ } }
const state = Object.assign({ ordered: {}, arrived: {}, tracking: {}, src: {} }, load());
for (const k of ['ordered', 'arrived', 'tracking', 'src']) if (!state[k] || typeof state[k] !== 'object') state[k] = {};

let data;
try {
  const res = await fetch(ROOT + `plan/${ROBOT}/data.json`);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  data = await res.json();
} catch (e) {
  $('plan-groups').innerHTML = `<p class="doc-note"><i aria-hidden="true"></i><span>${L === 'en' ? 'The plan data could not be loaded. Try reloading the page.' : 'Data plánu se nepodařilo načíst. Zkuste stránku načíst znovu.'}</span></p>`;
  throw e;
}

watchShopClicks(document, { suppliers: data.suppliers, robot: ROBOT,
  track: (name, props) => (window.prTrackQ = window.prTrackQ || []).push([name, props]) });

// short layout (page.compact in the robot's map): short part names and the guide step of each part come with the page
const C = host.dataset.compact ? JSON.parse(host.dataset.compact) : null;
const CT = L === 'en' ? { buy: 'Buy', files: 'Files', quote: 'Request a quote', step: (n, t) => `Step ${n}: ${t}`, more: 'Details', incl: 'incl. VAT and shipping', wait: (n) => `longest wait: ${n}`, bought: (a, b) => `Bought ${a} of ${b}`, out: 'Not in stock, check the date at the shop' }
  : { buy: 'Koupit', files: 'Soubory', quote: 'Poptat tisk', step: (n, t) => `Krok ${n}: ${t}`, more: 'Podrobnosti', incl: 's DPH a dopravou', wait: (n) => `nejdéle čekáte na: ${n}`, bought: (a, b) => `Koupeno ${a} z ${b}`, out: 'Není skladem, ověřte termín v obchodě' };
// the short name of the printed parts is the filament to buy; with a print service the row is the service itself (the price says "estimate")
const nameOf = (l) => (l.source === 'quote' ? pick(l, 'name').replace(/ \((odhad|estimate)\)$/, '') : (C && C.short[l.component]) || pick(l, 'name'));
const actionOf = (l) => ({ filament: CT.files, quote: CT.quote })[l.source] || CT.buy;

const form = $('plan-form');
const OPTS = [...new Set([...form.querySelectorAll('input[type=radio]')].map((i) => i.name))];   // robot, print, module…
for (const n of OPTS) {
  const v = state[n];
  const el = v != null && form.querySelector(`input[name="${n}"][value="${CSS.escape(String(v))}"]`);
  if (el) el.checked = true; else state[n] = form.querySelector(`input[name="${n}"]:checked`).value;
}
form.addEventListener('change', () => {
  for (const n of OPTS) state[n] = form.querySelector(`input[name="${n}"]:checked`).value;
  save(); render();
});
$('print-btn').addEventListener('click', () => window.print());
// variant details: open on desktop, closed on phones (without JS the <details> stays open); always open when printing
const more = $('variant-more');
if (more) {
  if (!window.matchMedia('(min-width: 900px)').matches) more.open = false;
  window.addEventListener('beforeprint', () => { more.open = true; });
}
$('fx').textContent = nf.format(data.meta.fx_czk_per_eur);

function renderSummary(p) {
  $('stamp-date').textContent = date(p.checked.oldest);
  $('plan-stamp').title = (L === 'en' ? 'Oldest check in this plan; newest ' : 'Nejstarší ověření v tomto plánu; nejnovější ') + date(p.checked.newest);
  const b = p.build_time;
  if (C) { compactSummary(p); return; }
  $('plan-sum').innerHTML = `<dl class="plan-kpi">
<div class="k-main"><dt>${S.total}</dt><dd><b data-testid="plan-total-eur">${rngE(p.totals.landed_eur)}</b><span>≈ ${rng(p.totals.landed_czk, CZK)}</span></dd></div>
<div><dt>${S.eta}</dt><dd><b>${rng(p.eta_days)} ${S.days}</b><span>${S.slowest}</span></dd></div>
<div><dt>${S.build}</dt><dd><b>${b.print_hours[1] ? `${S.print} ${rng(b.print_hours)} ${S.h} · ` : ''}${S.work} ${rng(b.work_hours)} ${S.h}</b><span>${S.est} · <a href="${guideUrl()}" data-testid="plan-guide-link"${extGuide() ? ' rel="noopener"' : ''}>${extGuide() ? esc(data.build_time.guide_label || S.guide) : S.guide}</a></span></dd></div>
</dl>
<a class="btn plan-go no-print" href="#nakup" data-testid="plan-go">${S.goList(p.groups.filter((g) => g.supplier !== 'none' && g.supplier !== 'self_print').length)} <span aria-hidden="true">↓</span></a>`;
}

function renderChecks(p) {
  $('variant-table').innerHTML = `<div class="doc-t-wrap"><table class="doc-t plan-vt"><thead><tr><th scope="col">${S.part}</th><th scope="col">${S.need}</th><th scope="col">${S.avoid}</th></tr></thead>
<tbody>${p.checks.map((c) => `<tr><th scope="row">${esc(pick(c, 'name'))}</th><td>${esc(pick(c, 'need'))}</td><td>${esc(pick(c, 'avoid'))}</td></tr>`).join('')}</tbody></table></div>`;
  const sel = $('chk-exp'), prev = sel.value;
  sel.innerHTML = p.checks.map((c) => `<option value="${esc(c.id)}">${esc(pick(c, 'name'))}</option>`).join('');
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

function renderVariants(p) {
  if (!$('variant-table')) return;   // plan-page.mjs writes this section only for robots with parts that are easy to mix up
  if (!p.variants.length) renderChecks(p);
  else $('variant-table').innerHTML = p.variants.map((a) => `<div class="doc-t-wrap"><table class="doc-t plan-vt"><caption>${esc(S[a.arm] || a.arm)}</caption>
<thead><tr><th scope="col">${S.joint}</th><th scope="col">${S.code}</th><th scope="col">${S.volt}</th><th scope="col">${S.ratio}</th></tr></thead>
<tbody>${a.joints.map((j) => `<tr><th scope="row">${j.joint} · ${esc(S.jn[j.name] || j.name)}</th><td><code>${j.codes.map(esc).join(' / ')}</code></td><td>${nf.format(j.voltage_v)} V</td><td>${esc(j.gear_ratio)}</td></tr>`).join('')}</tbody></table></div>`).join('');
  $('variant-how').innerHTML = data.variants[L === 'cs' ? 'how_to_verify_cs' : 'how_to_verify'].map((t) => `<li>${esc(t)}</li>`).join('')
    + data.variants[L === 'cs' ? 'rules_cs' : 'rules'].map((t) => `<li>${esc(t)}</li>`).join('');
  // every flagged source of the servos in this configuration
  const comps = new Set(p.groups.flatMap((g) => g.lines.map((l) => l.component)));
  const flags = [];
  for (const c of data.components) if (comps.has(c.id)) for (const s of c.sources) if (s.flag && s.flag !== 'out_of_stock')
    flags.push(`<li>${s.recommend ? '' : `<span class="pb pb-no">${S.notRec}</span> `}<b>${esc(data.suppliers[s.supplier]?.name || s.label)}</b> · ${esc(pick(c, 'name'))}: ${esc(pick(s, 'flag_reason'))} <a href="${esc(s.url)}" rel="noopener">${esc(L === 'en' ? 'listing' : 'inzerát')}</a></li>`);
  $('variant-flags').innerHTML = flags.length ? `<h3>${S.flagsH}</h3><ul class="plan-flags">${flags.join('')}</ul>` : '';
  if (!p.variants.length) return;
  const sel = $('chk-exp'), prev = sel.value;
  sel.innerHTML = p.variants.map((a) => `<option value="${a.arm}">${esc(S[a.arm])} · ${S.allJoints}</option>`
    + a.joints.map((j) => `<option value="${a.arm}:${j.joint}">${esc(S.jointN(S[a.arm], j.joint, S.jn[j.name]))} · ${j.codes.join('/')}</option>`).join('')).join('');
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

// buyer reviews on a listing: our short paraphrased signals, never copied text
function reviews(r) {
  // "no reviews yet" or "could not be read" tells the buyer nothing: show the line only when there is something to read
  if (!r || (!r.signals.length && (r.count === 0 || (r.count == null && r.rating == null)))) return '';
  const warn = r.signals.some((g) => g.type === 'variant_mismatch' || g.type === 'missing_parts');
  const head = `${S.rv(date(r.checked))}:`;
  const body = [r.rating != null ? `${nf.format(r.rating)}/5` : '', r.count != null ? S.rvCount(r.count) : '',
    ...r.signals.map((g) => `<span class="rv-sig rv-${esc(g.type)}">${esc(S.rvType[g.type] || g.type)}: ${esc(L === 'cs' ? g.note_cs : g.note_en)}</span>`)].filter(Boolean).join(' · ');
  return `<small class="plan-rv${warn ? ' plan-rv-warn' : ''}" data-testid="plan-reviews">${head} ${body}${r.url && r.count ? ` <a href="${esc(r.url)}" rel="noopener">${L === 'en' ? 'listing' : 'inzerát'}</a>` : ''}</small>`;
}

// what the line is for: servo lines name their arm and joints (from data.variants, so one component bought for
// two arms reads right on each line); everything else shows the component's role from the data
const span = (ns) => ns.reduce((acc, n) => { const r = acc[acc.length - 1]; if (r && n === r[1] + 1) r[1] = n; else acc.push([n, n]); return acc; }, [])
  .map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a}–${b}`));
function roleOf(l) {
  const arm = l.arm && data.variants.arms && data.variants.arms[l.arm];
  const code = l.component.split('.').pop().toUpperCase();
  const js = arm ? arm.joints.filter((j) => j.codes.includes(code)) : [];
  if (!js.length) return pick(l, 'role') || '';
  const parts = span(js.map((j) => j.joint));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} ${S.and} ${parts[parts.length - 1]}` : parts[0];
  const names = js.length < arm.joints.length ? ` (${js.map((j) => S.jn[j.name] || j.name).join(', ')})` : '';
  return `${S[l.arm] || l.arm}, ${js.length === 1 ? S.joints1 : S.joints} ${list}${names}`;
}
// "check this" notes stay neutral; red only for sources we do not recommend
const flagCls = (x) => `plan-flag${x.recommend === false ? ' plan-flag-no' : ''}`;
const backorder = (t) => { const st = stockState(t, TODAY); return !st.backorder ? null : st.expected && !st.past ? date(st.expected) : ''; };
// secondary notes (print time, how the variant was checked) fold under one summary so each line reads as name, qty, price
window.addEventListener('beforeprint', () => { for (const d of document.querySelectorAll('.pl-more, .gs-x')) d.open = true; });
const lineMore = (l) => {
  const t = (l.print_hours ? `<small>${S.printNote}: ${rng(l.print_hours)} ${S.h} (${S.est})</small>` : '') + (l.note_cs ? `<small>${esc(pick(l, 'note'))}</small>` : '');
  return t ? `<details class="pl-more"><summary>${S.more}</summary>${t}</details>` : '';
};
// The variant belongs to the selected source. Keep it visible and announce it on the shop link.
const pickHint = (l, id) => l.pick ? `<span class="pl-pick" id="${id}-pick">${esc(l.pick[L])}</span>` : '';
const pickAttr = (l, id) => l.pick ? ` aria-describedby="${id}-pick"` : '';
function line(l, gi, total) {
  const k = `${current.robot}|${l.component}|${l.source}`;
  const id = `ord-${gi}-${l.component.replace(/[^a-z0-9]/gi, '-')}`;
  const price = l.range_eur ? `${rngE(l.range_eur)} <span class="muted">(${S.est})</span>`
    : l.price == null ? eur(l.subtotal_eur)
    : `${money(l.price, l.currency)}${l.per > 1 ? ` / ${l.per} ${S.qty}` : ` ${S.perPiece}`} · <b>${eur(l.subtotal_eur)}</b>`;
  const qty = l.per > 1 ? `${l.qty} ${S.qty} <span class="muted">(${l.packs}× ${l.per})</span>` : `${l.qty} ${S.qty}`;
  const alts = l.alternatives.length ? `<details class="plan-alts"><summary>${S.alt} (${l.alternatives.length})</summary><ul>${l.alternatives.map((a) =>
    `<li>${a.recommend ? '' : `<span class="pb pb-no">${S.notRec}</span> `}<a href="${esc(a.url)}" rel="noopener">${esc(a.label)}</a> · ${a.price == null ? '—' : money(a.price, a.currency) + (a.per > 1 ? ` / ${a.per} ${S.qty}` : '')} ${badge(a.status, a.checked)}${a.stock ? ` <span class="muted">${S.backorder}: ${esc(stock(a.stock, a.checked))}</span>` : ''}${a.flag ? `<br><span class="${flagCls(a)}">${esc(L === 'cs' ? a.flag_reason_cs : a.flag_reason)}</span>` : ''}${a.reviews ? '<br>' + reviews(a.reviews) : ''}${a.selectable ? `<br><button type="button" class="btn-link" data-swap="${esc(l.component)}" data-src="${esc(a.id === l.default_source ? '' : a.id)}">${a.id === l.default_source ? S.useDefault : S.useSrc}<span class="sr-only"> (${esc(a.label)})</span></button>` : ''}</li>`).join('')}</ul></details>` : '';
  const bo = backorder(l.stock);
  return `<li class="plan-line" id="pl-${esc(l.component.replace(/[^a-z0-9]/gi, '-'))}">
<span class="pl-chk"><input type="checkbox" id="${id}" data-k="${esc(k)}"${state.ordered[k] ? ' checked' : ''}><label for="${id}">${S.ordered}</label></span>
<span class="pl-name"><b>${esc(pick(l, 'name'))}</b>${pickHint(l, id)}${roleOf(l) ? `<span class="pl-role" data-testid="plan-role">${esc(roleOf(l))}</span>` : ''}${l.stock ? `<small>${S.backorder}: ${esc(stock(l.stock, l.checked))}</small>` : ''}${bo != null && l.alternatives.some((a) => a.selectable && a.in_stock) ? `<span class="plan-flag" data-testid="plan-backorder">${esc(S.backorderNote(bo))}</span>` : ''}${total > l.qty ? `<small data-testid="plan-same">${S.sameTotal(total)}</small>` : ''}${l.swapped ? `<small data-testid="plan-swapped">${S.swapped}</small>` : ''}${l.flag ? `<span class="${flagCls(l)}">${esc(L === 'cs' ? l.flag_reason_cs : l.flag_reason)}</span>` : ''}${lineMore(l)}${reviews(l.reviews)}</span>
<span class="pl-qty">${qty}</span>
<span class="pl-price">${price}</span>
<span class="pl-src">${badge(l.status, l.checked)} <a href="${esc(l.url)}" rel="noopener"${pickAttr(l, id)}>${l.source === 'filament' ? S.printed_by_you : S.open}<span class="sr-only"> (${esc(pick(l, 'name'))})</span></a></span>
${alts}</li>`;
}

/* ---------- short layout ---------- */
const cKey = (l) => `${current.robot}|${l.component}|${l.source}`;
const buyable = (p) => p.groups.filter((g) => g.supplier !== 'none');
function compactSummary(p) {
  const slow = buyable(p).flatMap((g) => g.lines).reduce((a, l) => (l.eta_days && (!a || l.eta_days[1] > a.eta_days[1]) ? l : a), null);
  $('plan-sum').innerHTML = `<div><b data-testid="plan-total-eur">${rngE(p.totals.landed_eur)}</b><span>${CT.incl}, ≈ ${rng(p.totals.landed_czk, CZK)}</span></div>
<div><b>${rng(p.eta_days)} ${S.days}</b><span>${slow ? esc(CT.wait(nameOf(slow))) : S.slowest}</span></div>
<div><b id="plan-count"></b><span><a href="${guideUrl()}" data-testid="plan-guide-link"${extGuide() ? ' rel="noopener"' : ''}>${S.guide}</a></span></div>`;
}
function compactCount() {
  const ls = buyable(current).flatMap((g) => g.lines);
  $('plan-count').textContent = CT.bought(ls.filter((l) => state.ordered[cKey(l)]).length, ls.length);
}
function compactLine(l, gi) {
  const id = `ord-${gi}-${l.component.replace(/[^a-z0-9]/gi, '-')}${l.arm ? '-' + l.arm : ''}`, step = C.steps[l.component];
  const servo = !!(l.arm && data.variants && data.variants.arms && /\.servo\./.test(l.component));   // which arm and joints: sort the servos by it
  const warn = [soldOut(l) || stockState(l.stock, TODAY).backorder ? CT.out : '', l.flag ? (L === 'cs' ? l.flag_reason_cs : l.flag_reason) : ''].filter(Boolean).join(' ');
  const counted = l.source === 'quote' && nameOf(l).includes(`, ${l.qty} `);   // "Printed parts, 2 arms" already says how many
  const price = l.range_eur ? rngE(l.range_eur) : eur(l.subtotal_eur);
  const alts = l.alternatives.map((a) => `<li>${a.recommend ? '' : `<span class="pb pb-no">${S.notRec}</span> `}<a href="${esc(a.url)}" rel="noopener">${esc(a.label)}</a> · ${a.price == null ? '—' : money(a.price, a.currency) + (a.per > 1 ? ` / ${a.per} ${S.qty}` : '')} ${badge(a.status, a.checked)}${a.stock ? ` <span class="muted">${esc(stock(a.stock, a.checked))}</span>` : ''}${a.flag ? `<br><span class="${flagCls(a)}">${esc(L === 'cs' ? a.flag_reason_cs : a.flag_reason)}</span>` : ''}${a.reviews ? '<br>' + reviews(a.reviews) : ''}${a.selectable ? `<br><button type="button" class="btn-link" data-swap="${esc(l.component)}" data-src="${esc(a.id === l.default_source ? '' : a.id)}">${a.id === l.default_source ? S.useDefault : S.useSrc}<span class="sr-only"> (${esc(a.label)})</span></button>` : ''}</li>`).join('');
  return `<li class="plan-line pc-line" id="pl-${esc(l.component.replace(/[^a-z0-9]/gi, '-'))}">
<input type="checkbox" id="${id}" data-k="${esc(cKey(l))}"${state.ordered[cKey(l)] ? ' checked' : ''}>
<div class="pc-name"><label for="${id}">${l.qty > 1 && !counted ? `${l.qty}× ` : ''}${esc(nameOf(l))}</label>
${pickHint(l, id)}${l.swapped ? `<span class="pc-role" data-testid="plan-swapped">${S.swapped}</span>` : ''}${servo ? `<span class="pc-role" data-testid="plan-role">${esc(roleOf(l))}</span>` : ''}${step ? `<a class="pc-step" href="${guideUrl(step[0])}">${esc(CT.step(step[1], step[2]))}</a>` : ''}${warn ? `<span class="pc-warn">${esc(warn)}</span>` : ''}</div>
<span class="pc-price">${price}${l.status === 'estimate' ? ` <small>${S.est}</small>` : ''}</span>
<a class="pc-buy" href="${esc(l.url)}" rel="noopener"${pickAttr(l, id)}>${actionOf(l)}<span class="sr-only"> (${esc(nameOf(l))})</span></a>
<details class="pc-more"><summary>${CT.more}<span class="sr-only"> (${esc(nameOf(l))})</span></summary><div>
<p>${esc(pick(l, 'name'))}${roleOf(l) && !servo ? `. ${esc(roleOf(l))}` : ''}</p>
<p>${l.price == null || l.range_eur ? '' : `${money(l.price, l.currency)}${l.per > 1 ? ` / ${l.per} ${S.qty}` : ` ${S.perPiece}`} · `}${badge(l.status, l.checked)}${l.stock ? ` · ${esc(stock(l.stock, l.checked))}` : ''}${l.print_hours ? ` · ${S.printNote} ${rng(l.print_hours)} ${S.h} (${S.est})` : ''}</p>
${l.note_cs ? `<p>${esc(pick(l, 'note'))}</p>` : ''}${reviews(l.reviews)}${alts ? `<p>${S.alt}:</p><ul>${alts}</ul>` : ''}</div></details>
</li>`;
}
function compactGroups(p) {
  $('plan-groups').innerHTML = buyable(p).map((g, gi) => `<section class="plan-grp" aria-labelledby="g-${gi}">
<header><h2 id="g-${gi}">${esc(pick(g, 'name'))}</h2><span>${g.eta_days[1] ? `${rng(g.eta_days)} ${S.days} · ` : ''}${g.supplier === 'self_print' ? '' : `${S.ship.toLowerCase()} ${rngE(g.shipping_eur)}`}</span></header>
${g.services ? `<p class="pg-vat">${S.service}: ${g.services.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`).join(' · ')}</p>` : ''}<ul class="plan-lines">${g.lines.map((l) => compactLine(l, gi)).join('')}</ul></section>`).join('');
  compactCount();
}

function renderAlts(p) {
  const alts = p.alternatives || (p.alternative ? [p.alternative] : []);
  $('plan-alt').innerHTML = alts.length ? `<h3>${S.altsH}</h3>` + alts.map((a) => `<aside class="plan-altbox" data-testid="plan-alt"><b>${esc(pick(a, 'name'))}</b><p>${esc(pick(a, 'note'))}</p>
<p>${S.from} ${money(a.price, a.currency)}${a.currency !== 'EUR' ? ` (≈ ${eur(a.price_eur)})` : ''} ${badge(a.status, a.checked)}${a.stock ? ` · ${S.backorder}: ${esc(stock(a.stock, a.checked))}` : ''} · <a href="${esc(a.url)}" rel="noopener">${esc(a.label)}</a></p>
${a.landed ? `<p><b>${a.landed.note ? S.landedEst : S.landedEu}: ${rngE(a.landed.eur)}</b>${a.landed.note ? ` · ${esc(pick(a.landed, 'note'))}` : ''}</p>` : ''}
${a.still_needed.length ? `<p>${S.stillNeeded}:</p><ul>${(L === 'cs' ? a.still_needed_cs : a.still_needed).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
${a.contents_source ? `<p class="plan-src">${S.contents} <a href="${esc(a.contents_source.url)}" rel="noopener">${esc(a.contents_source.label)}</a> (${S.checkedOn} ${date(a.contents_source.checked)})</p>` : ''}</aside>`).join('') : '';
}

function renderGroups(p) {
  if (C) { compactGroups(p); renderAlts(p); return; }
  const groups = p.groups.filter((g) => g.supplier !== 'none');
  // the same part for two arms is two lines but one item in the shop's basket
  const total = (g, l) => g.lines.reduce((n, x) => n + (x.component === l.component && x.source === l.source ? x.qty : 0), 0);
  $('plan-groups').innerHTML = groups.map((g, gi) => `<section class="plan-grp" aria-labelledby="g-${gi}">
<header><h3 id="g-${gi}">${esc(pick(g, 'name'))}${g.country && g.country !== '—' && !String(pick(g, 'name')).endsWith(' ' + g.country) ? ` <span class="muted">${esc(g.country)}</span>` : ''}</h3>
<dl class="pg-meta"><div><dt>${S.subtotal}</dt><dd>${rngE(g.goods_eur.map((x) => Math.round(x * 100) / 100))}</dd></div>
<div><dt>${S.ship}</dt><dd>${rngE(g.shipping_eur)} <span class="muted">(${S.status[g.shipping_status] || S.est})</span></dd></div>
${g.eta_days[1] ? `<div><dt>${S.eta}</dt><dd>${rng(g.eta_days)} ${S.days}</dd></div>` : ''}
<div class="pg-tot"><dt>${S.landed}</dt><dd><b>${rngE([Math.floor(g.landed_eur[0]), Math.ceil(g.landed_eur[1])])}</b></dd></div></dl>
${S.vat[g.vat] ? `<p class="pg-vat">${esc(S.vat[g.vat])}</p>` : ''}
${g.services ? `<p class="pg-vat">${S.service}: ${g.services.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`).join(' · ')}</p>` : ''}
</header>
<ul class="plan-lines">${g.lines.map((l) => line(l, gi, total(g, l))).join('')}</ul></section>`).join('');
  renderAlts(p);
}

// "Ready-made kit vs. parts separately" (data.kits via plan-core compareKits): the recommendation for this configuration
const anchor = (c) => '#pl-' + String(c).replace(/[^a-z0-9]/gi, '-');
function renderKits(p) {
  const el = $('plan-kits');
  if (!el) return;
  if (!p.kits) { el.innerHTML = ''; return; }
  const K = S.kits, r = p.kits.recommendation, kits = p.kits.kits;
  const best = kits.find((k) => k.id === p.kits.best);
  const partsShops = p.groups.filter((g) => g.supplier !== 'none' && g.supplier !== 'self_print').length;
  const E = rngE;
  let rec;
  if (r.choice === 'kit') rec = `<b>${esc(K.recKit(pick(best, 'name')))}</b> ${esc(K.recKitWhy(E(best.total_eur), E(r.parts_eur)))}`;
  else if (r.reason === 'parts_cheaper') rec = `<b>${esc(K.recParts(p.print === 'self'))}</b> ${esc(K.recPartsWhy(E(r.parts_eur), E(best.total_eur), pick(best, 'name')))}`;
  else rec = esc(r.reason === 'no_kit' ? K.noKit : K.noEligible);
  const missing = (k) => {
    const items = k.missing.map((m) => `<li>${esc(pick(m, 'name'))}${m.qty > 1 && !m.eur_range ? ` · ${m.qty} ${S.qty}` : ''} · ${m.eur_range ? E(m.eur_range) : eur(m.eur)} <a href="${anchor(m.component)}">${K.toPlan}<span class="sr-only"> (${esc(pick(m, 'name'))})</span></a></li>`);
    const other = (L === 'cs' ? k.missing_other_cs : k.missing_other).map((t) => `<li class="muted">${K.alsoCheck}: ${esc(t)}</li>`);
    return `<p class="pk-mh">${K.missing}${k.missing.length ? ` <span class="muted">(${E(k.missing_eur)})</span>` : ''}:</p><ul class="pk-miss">${k.missing.length ? items.join('') : `<li>${K.nothingMissing}</li>`}${other.join('')}</ul>`;
  };
  const cmp = best ? `<div class="pk-cmp">
<div class="pk-col${r.choice === 'kit' ? ' pk-win' : ''}" data-testid="plan-kit-best"><h3>${K.kit}</h3><p class="pk-name"><a href="${esc(best.url)}" rel="noopener">${esc(pick(best, 'name'))}</a> ${badge(best.status, best.checked)}</p>
<dl><div><dt>${K.total}</dt><dd><b data-testid="plan-kit-total">${E(best.total_eur)}</b></dd></div><div><dt>${K.orders}</dt><dd>${k1(best)}</dd></div>
<div><dt>${K.variants}</dt><dd>${K.ok}</dd></div><div><dt>${K.print}</dt><dd>${K.printed[best.printed]}</dd></div>${best.eta_days ? `<div><dt>${K.eta}</dt><dd>${rng(best.eta_days)} ${S.days}</dd></div>` : ''}</dl>
${missing(best)}</div>
<div class="pk-col${r.choice === 'parts' ? ' pk-win' : ''}"><h3>${K.parts}</h3><p class="pk-name"><a href="#nakup">${K.planLink}</a></p>
<dl><div><dt>${K.total}</dt><dd><b>${E(p.totals.landed_eur)}</b></dd></div><div><dt>${K.orders}</dt><dd>${K.shops(partsShops)}</dd></div>
<div><dt>${K.variants}</dt><dd>${K.self}</dd></div><div><dt>${K.print}</dt><dd>${K.printPlan[p.print]}</dd></div><div><dt>${K.eta}</dt><dd>${rng(p.eta_days)} ${S.days}</dd></div></dl></div>
</div>` : '';
  const row = (k) => `<li data-testid="plan-kit" data-kit="${esc(k.id)}"${k.eligible ? '' : ' class="pk-off"'}><b><a href="${esc(k.url)}" rel="noopener">${esc(pick(k, 'name'))}</a></b> ${badge(k.status, k.checked)}${k.blockers.map((b) => ` <span class="pb pb-no">${esc(K.blockers[b])}</span>`).join('')}
<br>${money(k.price[0], k.currency)}${k.price[1] !== k.price[0] ? `–${money(k.price[1], k.currency)}` : ''}${k.currency !== 'EUR' ? ` (≈ ${eur(k.price_eur[0])})` : ''} · ${K.landed}: <b>${E(k.landed_eur)}</b> <span class="muted">(${esc(K.basis[k.landed_basis])})</span> · ${K.withMissing}: <b>${E(k.total_eur)}</b> · ${esc(K.assembled[k.assembled])}
${k.price_note ? `<br><small>${esc(pick(k, 'price_note'))}</small>` : ''}<br><small>${esc(pick(k, 'note'))}${K.shipsCz[k.ships_cz] ? ' ' + esc(K.shipsCz[k.ships_cz]) : ''}</small>
${k.import ? `<br><small>${esc(pick(k.import, 'note'))}</small>` : ''}${k.missing.length ? `<br><small>${K.missing}: ${k.missing.map((m) => esc(pick(m, 'name'))).join(', ')}</small>` : ''}${reviews(k.reviews)}</li>`;
  el.innerHTML = `<h2 id="kits-h">${K.h}</h2>
<p class="pk-rec" data-testid="plan-kit-rec" data-choice="${esc(r.choice)}" data-kit="${esc(r.kit || '')}">${rec}</p>
${cmp}
${kits.length ? `<details class="plan-alts pk-all"><summary>${K.others(kits.length)}</summary><ul>${kits.map(row).join('')}</ul></details>` : ''}
<p class="src">${esc(K.when)} ${esc(K.honest)}</p>`;
}
const k1 = (k) => `${S.kits.one}${k.missing.some((m) => m.supplier && m.supplier !== 'self_print') ? ' + ' + S.kits.missing.toLowerCase() : ''}`;

function renderScrews(p) {
  const el = $('plan-screws');
  if (!el) return;
  if (!p.screws) { el.innerHTML = ''; return; }
  const sc = p.screws, kinds = [...new Map(sc.arms.map((a) => [a.kind, a])).values()];
  const rowsBy = (k) => kinds.find((a) => a.kind === k).rows;
  const ids = [...new Set(kinds.flatMap((a) => a.rows.map((r) => r.id)))];
  const cell = (k, id, f) => { const r = rowsBy(k).find((x) => x.id === id); return r ? `<td title="${esc(pick(r, 'detail'))}">${r[f]}</td>` : '<td>—</td>'; };
  const head = kinds.map((a) => `<th scope="col">${S.sc[a.kind]} M2×6</th><th scope="col">${S.sc[a.kind]} M3×6</th>`).join('');
  const nameOf = (id) => { for (const a of kinds) { const r = a.rows.find((x) => x.id === id); if (r) return pick(r, 'name'); } return id; };
  el.innerHTML = `<h3 id="sroubky">${S.sc.h}</h3><div class="doc-t-wrap"><table class="doc-t plan-vt" data-testid="plan-screws"><thead><tr><th scope="col">${S.sc.part}</th>${head}</tr></thead>
<tbody>${ids.map((id) => `<tr><th scope="row">${esc(nameOf(id))}</th>${kinds.map((a) => cell(a.kind, id, 'm2') + cell(a.kind, id, 'm3')).join('')}</tr>`).join('')}
<tr><th scope="row">${S.sc.total}</th>${kinds.map((a) => `<td><b>${a.m2}</b></td><td><b>${a.m3}</b></td>`).join('')}</tr></tbody></table></div>
<p class="src">${S.sc.pair}: <b>${sc.total.m2}× M2×6</b>, <b>${sc.total.m3}× M3×6</b>. ${esc(pick(sc, 'counting'))} ${esc(pick(sc, 'included_note'))} ${badge(sc.included === 'unverified' ? 'unverified' : 'verified')} · ${S.sc.src}: <a href="${esc(sc.source.url)}" rel="noopener">${esc(sc.source.label)}</a> (${S.checkedOn} ${date(sc.checked)})</p>`;
}

function renderTools(p) {
  const tnote = p.tools_note ? pick(p, 'tools_note') : S.tools;
  $('plan-tools').innerHTML = p.tools.map((t) => `<li>${esc(pick(t, 'name'))} <span class="muted">(${t.required ? S.req : S.opt})</span></li>`).join('') + `<li>${esc(tnote)}</li>`;
  const b = p.build_time;
  $('plan-time').innerHTML = esc(S.time(b.print_hours[1] ? rng(b.print_hours) : '', rng(b.work_hours)));
  $('plan-stages').innerHTML = b.stages.map((st) => {
    const t = `${S.stage} ${esc(st.id.slice(1))} · ${esc(pick(st, 'name'))}`;
    return `<li>${extGuide() ? t : `<a href="${guideUrl(st.id)}">${t}</a>`}: ${rng(st.hours)} ${S.h}${st.optional ? ` (${S.optStage})` : ''}</li>`;
  }).join('');
}

function renderArrivals(p) {
  $('plan-arrivals').innerHTML = p.arrivals.map((a) => {
    const k = `${p.robot}|${a.id}`;
    const g = a.link ? `<a class="arr-g" href="${esc(linkUrl(a.link))}"${/^https:/.test(linkUrl(a.link)) ? ' rel="noopener"' : ''}>${esc(pick(a.link, 'label'))}</a>`
      : `<a class="arr-g" href="${guideUrl(a.guide_stage)}">${S.guideFor} ${esc(a.guide_stage.slice(1))}</a>`;
    return `<li><input type="checkbox" id="arr-${a.id}" data-a="${esc(k)}"${state.arrived[k] ? ' checked' : ''}><label for="arr-${a.id}">${esc(pick(a, 'name'))}</label>${g}</li>`;
  }).join('');
  const groups = p.groups.filter((g) => g.supplier !== 'none' && g.supplier !== 'self_print');
  $('plan-tracking').innerHTML = groups.map((g, i) => {
    const k = `${p.robot}|${g.supplier}`;
    return `<div class="field"><label for="trk-${i}">${S.track}: ${esc(pick(g, 'name'))} <span class="muted">(${S.optional}, ${S.trackHint})</span></label><input id="trk-${i}" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="64" data-t="${esc(k)}" value="${esc(state.tracking[k] || '')}"></div>`;
  }).join('');
  updateNext(p);
}

function updateNext(p) {
  const need = p.arrivals.filter((a) => a.needed_for_wizard).every((a) => state.arrived[`${p.robot}|${a.id}`]);
  $('plan-next').hidden = !need;
  $('plan-wait').hidden = need;
  // follower-only: say honestly what the first motion can be without a leader
  const solo = p.config.arms.length === 1 && /^follower/.test(p.config.arms[0]);
  for (const el of document.querySelectorAll('[data-solo]')) el.hidden = el.dataset.solo === '1' ? !solo : solo;
  if ($('plan-cfgnote')) { $('plan-cfgnote').hidden = !solo; $('plan-cfgnote').textContent = solo ? S.cfgNote : ''; }
}

// data-driven boxes: "verify / changed" notes and the safety block, each with dated sources
const srcList = (n) => n.sources && n.sources.length ? `<span class="plan-src">${S.srcs}: ${n.sources.map((x) => `<a href="${esc(x.url)}" rel="noopener">${esc(pick(x, 'label'))}</a>${x.kind === 'docs' ? ` <span class="muted">(${S.docs})</span>` : ''} (${S.checkedOn} ${date(x.checked)})`).join(' · ')}</span>` : '';
function renderNotes(p) {
  if ($('notes-n')) $('notes-n').textContent = p.notes.length;
  if ($('plan-notes')) $('plan-notes').innerHTML = p.notes.map((n) => `<div class="plan-note plan-note-${esc(n.level || 'info')}" role="note" data-note="${esc(n.id)}"><b><span class="pb pb-${n.level === 'verify' ? 'unverified' : 'verified'}">${esc(S.noteLevel[n.level || 'info'])}</span> ${esc(pick(n, 'title'))}</b><p>${esc(pick(n, 'text'))}</p>${srcList(n)}</div>`).join('');
  if ($('plan-safety')) $('plan-safety').innerHTML = p.safety.map((n) => `<li data-safety="${esc(n.id)}"><b>${esc(pick(n, 'title'))}${n.level === 'verify' ? ` <span class="pb pb-unverified">${esc(S.noteLevel.verify)}</span>` : ''}</b> ${esc(pick(n, 'text'))}${srcList(n) ? '<br>' + srcList(n) : ''}</li>`).join('');
}

let current;
// SO-101: two radio groups (robot = pair | follower, fv = 74v | 12v) pick one of data.configs
const configOf = (o) => !('fv' in o) ? o.robot : o.robot === 'pair' ? (o.fv === '12v' ? 'pair' : 'pair_74v') : `follower_${o.fv}`;
function render(change) {
  const opts = Object.fromEntries(OPTS.map((n) => [n, state[n]]));
  // Single-configuration plans have no robot radio. Use the same default as buildPlan.
  const cfg = configOf(opts) || Object.keys(data.configs)[0];
  delete opts.fv; opts.robot = cfg;
  const sources = { ...state.src[cfg] };
  if (change) {
    if (change.src) sources[change.swap] = change.src; else delete sources[change.swap];
  }
  // Try a new choice before saving it. An old choice can also become unpriceable between visits.
  const reset = [];
  try { current = buildPlan(data, { ...opts, sources }); }
  catch (error) {
    if (change) return false;
    if (!Object.keys(sources).length) throw error;
    // Let a broken default plan throw. Otherwise replay each active part once, even on a pair of arms.
    current = buildPlan(data, opts);
    const parts = new Map(current.groups.flatMap(g => g.lines.map(l => [l.component, l])));
    const kept = {};
    for (const [id, line] of parts) {
      if (!sources[id]) continue;
      kept[id] = sources[id];
      try { current = buildPlan(data, { ...opts, sources: kept }); }
      catch {
        delete kept[id];
        delete sources[id];  // Leave choices for inactive options alone.
        reset.push(nameOf(line));
      }
    }
  }
  if (change || reset.length) {
    if (Object.keys(sources).length) state.src[cfg] = sources;
    else delete state.src[cfg];
    save();
  }
  renderSummary(current); renderKits(current); renderVariants(current); renderGroups(current); renderTools(current); renderScrews(current); renderArrivals(current); renderNotes(current);
  if (reset.length) $('plan-groups').insertAdjacentHTML('afterbegin', `<p class="plan-flag" role="alert"><b>${esc(reset.join(', '))}</b><br>${S.swapReset}</p>`);
  return true;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-swap]');
  if (!b) return;
  if (!render(b.dataset)) {
    b.disabled = true;
    b.insertAdjacentHTML('afterend', `<span class="plan-flag" role="alert">${S.swapFailed}</span>`);
    b.closest('details').querySelector('summary').focus({ preventScroll: true });
    return;
  }
  const again = document.querySelector(`.plan-line input[data-k^="${CSS.escape(current.robot + '|' + b.dataset.swap + '|')}"]`);
  if (again) again.focus();
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.k) { if (t.checked) state.ordered[t.dataset.k] = 1; else delete state.ordered[t.dataset.k]; save(); if (C) { for (const x of document.querySelectorAll('.pc-line>input')) if (x.dataset.k === t.dataset.k) x.checked = t.checked; compactCount(); } }
  if (t.dataset.a) { if (t.checked) state.arrived[t.dataset.a] = 1; else delete state.arrived[t.dataset.a]; save(); updateNext(current); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.t != null) { const v = t.value.trim().slice(0, 64); if (v) state.tracking[t.dataset.t] = v; else delete state.tracking[t.dataset.t]; save(); }
});

// the part checker is only on the plans with the variant section
$('chk-btn')?.addEventListener('click', () => {
  const r = checkPartVariant(data, $('chk-text').value, $('chk-exp').value);
  const f = r.found, list = (a) => (a.length ? a.map(esc).join(', ') : S.none);
  const good = r.ok ? 'ok' : r.verdict === 'unknown' || r.verdict === 'check_selection' ? 'warn' : 'bad';
  $('chk-out').className = 'plan-chk-out chk-' + good;
  const details = f.signals
    ? `${S.found2}: ${list(f.signals)}${f.problems.length ? ` · ${S.problems}: ${list(f.problems)}` : ''}${r.warnings.length ? `<br>${r.warnings.map((w) => esc(L === 'cs' ? w.detail_cs : w.detail)).join('<br>')}` : ''}`
    : `${S.found}: ${S.code} ${list(f.codes)} · ${S.volt} ${list(f.voltages.map((v) => nf.format(v) + ' V'))} · ${S.ratio} ${list(f.ratios)}`;
  $('chk-out').innerHTML = `<b data-testid="chk-verdict" data-verdict="${r.verdict}">${esc(S.verdict[r.verdict])}</b> · ${esc(L === 'cs' ? r.advice_cs : r.advice)}<br><span class="muted">${details}</span>`;
});

render();
// a link to something inside a folded part (short layout) opens that part
const unfold = (hash) => { const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1))), d = el && el.closest('details.gs-x'); if (d) { d.open = true; el.scrollIntoView(); } };
if (C) {
  document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (a) unfold(a.getAttribute('href')); });
  unfold(location.hash);
}
host.dataset.ready = '1';
