// Project SVRN build guide (draft, not linked from the site), one step per screen, both languages. Rendered by
// tools/guides/steps.mjs (step format: see tools/guides/openflexure.mjs); checked by tests/guide-svrn.test.mjs.
// [n] = link to source n. Before publishing: read the author's PDF guide (Printables 1272536), work it in at the places
// marked data-todo="pdf", then remove the draft flag in tools/build.mjs and link it from data/components/svrn.json build_time.
// Pictures: tools/render-kit/svrn-steps.mjs (our own model) and img/assembly/svrn/*.svg (our drawings).
const AUTHOR = 'https://www.printables.com/model/1272536-project-svrn-combat-robot-150g-uk-antweight-us-fai';

const table = (label, head, rows) => `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="${label}"><table class="doc-t">
<thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([h, ...r]) => `<tr><th scope="row">${h}</th>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;

const wiring = {
  cs: () => `${table('Zapojení desky Malenki HV', ['Ploška na desce', 'Co připojit', 'Poznámka'], [
    ['L', 'oba levé motory paralelně', 'stejné póly k sobě'],
    ['R', 'oba pravé motory paralelně', 'stejné póly k sobě'],
    ['PWR+', 'plus baterie přes vypínač', 'konektor JST-SYP podle baterie'],
    ['PWR−', 'minus baterie', 'přímo, bez vypínače'],
    ['WEAPON2', 'signál serva', 'jen flipper a chapadlo'],
    ['PWR+ a PWR−', 'červený a hnědý (černý) vodič serva', 'servo dostane napětí baterie'],
    ['W', 'nic', 'kanál pro motor zbraně, SVRN ho nepotřebuje']])}
<p class="src">Plošky podle stránky výrobce desky Malenki HV.[2] Paralelní zapojení dvou motorů na kanál popisuje dokumentace standardní desky Malenki Nano.[7] Schéma je i v PDF autora; když se liší, platí jeho.</p>`,
  en: () => `${table('Malenki HV wiring', ['Pad on the board', 'What to connect', 'Note'], [
    ['L', 'both left motors in parallel', 'same poles together'],
    ['R', 'both right motors in parallel', 'same poles together'],
    ['PWR+', 'battery plus, through the switch', 'JST-SYP connector to match the battery'],
    ['PWR−', 'battery minus', 'direct, not switched'],
    ['WEAPON2', 'servo signal', 'flipper and grabber only'],
    ['PWR+ and PWR−', 'the servo’s red and brown (black) wires', 'the servo gets battery voltage'],
    ['W', 'nothing', 'weapon motor channel, not needed on SVRN']])}
<p class="src">Pads as listed on the maker’s Malenki HV page.[2] Running two motors in parallel on one channel is described in the documentation of the standard Malenki Nano.[7] The author’s PDF has a wiring diagram too; where it differs, follow the author.</p>`
};

export default {
  robot: 'svrn',
  figs: 'img/assembly/svrn/',
  authors: AUTHOR,
  meta: {
    cs: {
      title: 'Sestavení Project SVRN: návod krok za krokem',
      description: 'Návod na stavbu bojového robota Project SVRN (150 g) v pěti etapách: kontrola dílů, tisk, pájení desky Malenki HV, mechanika, spárování a failsafe.',
      ogTitle: 'Sestavení Project SVRN krok za krokem',
      ogDesc: 'Stavba bojového robota do 150 g po jednotlivých krocích s obrázky a řešením chyb. Doplněk k PDF návodu autora.',
      h: 'Sestavení Project SVRN',
      crumb: [['Návody', 'navody']],
      imageAlt: 'Malý bojový robot Project SVRN s klínem, vizualizace'
    },
    en: {
      title: 'Building Project SVRN: step-by-step guide',
      description: 'Building the Project SVRN 150 g combat robot in five stages: parts check, printing, soldering the Malenki HV board, mechanics, binding and failsafe.',
      ogTitle: 'Building Project SVRN, step by step',
      ogDesc: 'Build a 150 g combat robot one step at a time, with pictures and fixes. A companion to the author’s PDF guide.',
      h: 'Project SVRN assembly',
      crumb: [['Guides', 'navody']],
      imageAlt: 'Project SVRN small combat robot with a wedge, render'
    }
  },
  image: 'img/svrn_white.jpg',
  date: '2026-12-26',
  modified: '2026-12-27',
  alias: {
    cs: { prehled: 'about', zdroje: 'sources', problemy: 'troubleshooting', sparovani: 'binding', nastaveni: 'settings' },
    en: { overview: 'about' }
  },
  cs: {
    name: 'Project SVRN',
    h1: 'Sestavení Project SVRN krok za krokem',
    note: '<b>Koncept, mějte po ruce i <a href="{authors}">návod autora</a>.</b> Jeho PDF jsme zatím nečetli a robota jsme nepostavili.',
    figNote: 'Vizualizace jsou z našeho modelu, tvar dílů se od souborů autora liší. Plošky na skutečné desce leží jinak.'
  },
  en: {
    name: 'Project SVRN',
    h1: 'Building Project SVRN, step by step',
    note: '<b>Draft: keep the <a href="{authors}">author’s guide</a> at hand too.</b> We haven’t read its PDF yet and haven’t built the robot.',
    figNote: 'Renders show our own model; the parts differ in shape from the author’s files. The pads sit elsewhere on a real board.'
  },
  stages: [
    { id: 'e0', cs: ['Před stavbou', 'snadné'], en: ['Before you build', 'easy'] },
    { id: 'e1', cs: ['Tisk', 'střední (TPU)'], en: ['Printing', 'medium (TPU)'] },
    { id: 'e2', cs: ['Elektronika', 'náročné, pájení'], en: ['Electronics', 'hard, soldering'] },
    { id: 'e3', cs: ['Mechanika', 'střední'], en: ['Mechanics', 'medium'] },
    { id: 'e4', cs: ['První jízda', 'snadné'], en: ['First drive', 'easy'] }
  ],
  steps: [
    {
      id: 'parts',
      stage: 'e0',
      fig: '01-parts.svg',
      parts: ['svrn.ctrl.malenki_nano_hv', 'svrn.tx.fsi6x'],
      cs: {
        t: 'Zkontrolovat díly',
        alt: 'Řídicí deska HV, čtyři motory, baterie 2S, servo a vysílač',
        key: ['deska Malenki HV', '4 motory N10', 'baterie 2S', 'servo', 'vysílač'],
        need: [['', 'díly z nákupního seznamu'], ['', 'PDF a soubory autora']],
        do: [
          'Najděte na desce nebo v inzerátu označení <b>HV</b> a na baterii <b>2S</b>.',
          'Ověřte, že jsou všechny čtyři motory N10 na 6 V a mají stejné otáčky.',
          'Ověřte, že servo snese <b>8,4 V</b>. Klín servo nepotřebuje.',
          `Stáhněte si z <a href="${AUTHOR}">Printables</a> PDF autora, soubory k tisku a sestavu STEP.`
        ],
        warn: 'Není to hračka. Pájení, nabíjení a jízda jsou pro dospívající a dospělé, děti jen s dospělým.',
        more: ['Proč právě tyto díly', `<ul>
<li><b>Malenki HV</b> je přijímač a regulátory v jednom. Vstup 2–4S (6–18 V), tři motorové kanály po 1 A trvale a 3 A ve špičce.[2,3] Článek na Hackaday uvádí Malenki Nano,[4] jenže standardní Nano podle výrobce utáhne na kanál jeden motor N10. Pro čtyři odkazuje výrobce na HV.[5]</li>
<li><b>LiPo 2S (7,4 V)</b>, kolem 300 mAh.</li>
<li><b>Servo na 8,4 V</b> pro flipper nebo chapadlo. Deska nemá BEC, servo dostane plné napětí baterie a některá serva nad 6 V nefungují.[2,3]</li>
<li><b>Vysílač s protokolem AFHDS 2A</b>, například FlySky FS-i6X. Vysílače T6A a T8S s deskou nefungují.[3]</li>
</ul>
<p>Text inzerátu můžete před objednáním zkontrolovat v <a href="{root}plan/svrn/#varianta">plánu nákupu</a>. <span data-todo="pdf">Přesný seznam šroubů a matic vezměte <b>podle PDF autora</b>; naše sada v plánu je jen odhad.</span></p>`],
        more2: ['Nářadí', `<ul>
<li>Páječka s tenkým hrotem, cín, smršťovací bužírky, kapton nebo izolační páska.</li>
<li>Malé šroubováky nebo imbusy podle šroubů z kusovníku autora.</li>
<li>Multimetr na kontrolu polarity a zkratu a váha s přesností aspoň 1 g.</li>
<li>Balanční nabíječka na LiPo 2S a ochranný vak nebo plechová krabička.</li>
</ul>`],
        fix: [
          ['Přišlo standardní Malenki Nano.', 'Pro čtyři motory ho nepoužívejte, vyměňte ho za HV. Hodí se na dvoumotorovou variantu.'],
          ['Servo je jen na 4,8–6 V.', 'Vyměňte ho, nebo mezi baterii a servo zapojte BEC nastavený na 5–6 V a jeho výstup nejdřív změřte.']
        ]
      },
      en: {
        t: 'Check the parts',
        alt: 'HV control board, four motors, a 2S battery, a servo and a transmitter',
        key: ['Malenki HV board', '4 N10 motors', '2S battery', 'servo', 'transmitter'],
        need: [['', 'parts from the shopping list'], ['', 'the author’s PDF and files']],
        do: [
          'Find <b>HV</b> on the board or in its listing, and <b>2S</b> on the battery.',
          'Check that all four N10 motors are rated for 6 V and have the same rpm.',
          'Check that the servo takes <b>8.4 V</b>. The wedge needs no servo.',
          `Download the author’s PDF, print files and STEP assembly from <a href="${AUTHOR}">Printables</a>.`
        ],
        warn: 'This is not a toy. Soldering, charging and driving are for teenagers and adults; children only with an adult.',
        more: ['Why these parts', `<ul>
<li><b>Malenki HV</b> is a receiver and speed controllers in one. Input 2–4S (6–18 V), three motor channels at 1 A continuous and 3 A peak each.[2,3] The Hackaday article names a Malenki Nano,[4] but its maker says a channel of the standard Nano drives one N10 motor. For four it points to the HV.[5]</li>
<li><b>2S LiPo (7.4 V)</b>, about 300 mAh.</li>
<li><b>A servo rated for 8.4 V</b> for the flipper or grabber. The board has no BEC, so the servo gets full battery voltage, and some servos don’t run above 6 V.[2,3]</li>
<li><b>A transmitter that speaks AFHDS 2A</b>, such as the FlySky FS-i6X. T6A and T8S transmitters don’t work with this board.[3]</li>
</ul>
<p>You can check the text of a listing before ordering in the <a href="{root}en/plan/svrn/#varianta">buying plan</a>. <span data-todo="pdf">For the exact list of screws and nuts <b>see the author’s PDF</b>; the set in our plan is only an estimate.</span></p>`],
        more2: ['Tools', `<ul>
<li>Soldering iron with a fine tip, solder, heat-shrink tubing, Kapton or electrical tape.</li>
<li>Small screwdrivers or hex keys to match the screws in the author’s bill of materials.</li>
<li>A multimeter to check polarity and shorts, and a scale that reads to 1 g or better.</li>
<li>A balance charger for 2S LiPo and a LiPo bag or a metal box.</li>
</ul>`],
        fix: [
          ['A standard Malenki Nano arrived.', 'Don’t use it for four motors; exchange it for the HV. It suits the two-motor version.'],
          ['The servo is only rated for 4.8–6 V.', 'Replace it, or put a BEC set to 5–6 V between the battery and the servo, and measure its output first.']
        ]
      }
    },
    {
      id: 'charge',
      stage: 'e0',
      fig: '02-battery.svg',
      parts: ['svrn.batt.lipo2s', 'svrn.charger'],
      cs: {
        t: 'Nabít baterii',
        alt: 'Baterie 2S v ochranném vaku připojená k nabíječce, která ukazuje 0,3 A',
        key: ['ochranný vak', 'balanční nabíječka'],
        need: [['1×', 'LiPo 2S'], ['1×', 'balanční nabíječka'], ['1×', 'vak na LiPo']],
        do: [
          'Prohlédněte baterii. Nesmí být nafouklá ani promáčknutá.',
          'Nastavte nabíječku na LiPo 2S a proud nejvýš 1C, to je <b>0,3 A</b> u 300 mAh.',
          'Nabíjejte ji ve vaku a zůstaňte u ní.'
        ],
        warn: 'LiPo nepropichujte, neohýbejte a nezkratujte. Nafouklou, promáčknutou nebo horkou baterii už nepoužívejte.',
        more: ['Další pravidla', '<p>Skladování a další pravidla jsou v <a href="{root}navody/bojovi-roboti-150-g/#bezpecnost">návodu k bojovým robotům</a> a v <a href="{root}plan/svrn/">plánu nákupu</a>.</p>']
      },
      en: {
        t: 'Charge the battery',
        alt: 'A 2S battery in a fireproof bag, connected to a charger reading 0.3 A',
        key: ['LiPo bag', 'balance charger'],
        need: [['1×', '2S LiPo'], ['1×', 'balance charger'], ['1×', 'LiPo bag']],
        do: [
          'Look the battery over. It must not be puffed or dented.',
          'Set the charger to LiPo 2S and at most 1C, which is <b>0.3 A</b> for 300 mAh.',
          'Charge it in the bag and stay with it.'
        ],
        warn: 'Do not puncture, bend or short-circuit a LiPo. Never reuse a puffed, dented or hot battery.',
        more: ['More rules', '<p>Storage and more rules are in the <a href="{root}en/guides/combat-robots-150-g/#safety">combat robot guide</a> and the <a href="{root}en/plan/svrn/">buying plan</a>.</p>']
      }
    },
    {
      id: 'weigh',
      stage: 'e0',
      fig: '03-weigh.svg',
      cs: {
        t: 'Zvážit koupené díly',
        alt: 'Baterie, motory a řídicí deska na váze',
        need: [['1×', 'váha s přesností 1 g']],
        do: [
          'Položte na váhu všechny koupené díly robota, bez vysílače a nabíječky.',
          'Odečtěte výsledek od <b>150 g</b>.',
          'Zapište si zbytek. To je váš limit na tisk, šrouby, cín a rezervu.'
        ],
        check: ['Stažené PDF autora, soubory k tisku a sestava STEP.', 'Na desce nebo v inzerátu stojí HV, na baterii 2S.', 'Čtyři stejné motory, servo snese 8,4 V.', 'Baterie není nafouklá ani promáčknutá a je nabitá pod dozorem.', 'Víte, kolik gramů zbývá na tisk.']
      },
      en: {
        t: 'Weigh the bought parts',
        alt: 'Battery, motors and control board on a scale',
        need: [['1×', 'scale that reads to 1 g']],
        do: [
          'Put all the robot’s bought parts on the scale, without the transmitter and charger.',
          'Subtract the result from <b>150 g</b>.',
          'Write down what is left. That is your budget for prints, screws, solder and a reserve.'
        ],
        check: ['The author’s PDF, print files and STEP assembly downloaded.', 'The board or its listing says HV, the battery says 2S.', 'Four identical motors, and a servo that takes 8.4 V.', 'The battery is not puffed or dented, and was charged under supervision.', 'You know how many grams are left for printing.']
      }
    },
    {
      id: 'print',
      stage: 'e1',
      fig: '04-print',
      parts: ['svrn.printed'],
      cs: {
        t: 'Vytisknout základnu a jeden modul',
        alt: 'Základna robota oranžově, před ní tři přední moduly na výběr',
        key: ['základna', 'flipper', 'klín', 'chapadlo'],
        cap: 'Modul si vyberte jeden. Nejjednodušší je klín.',
        need: [['', 'PLA nebo PLA+'], ['', 'soubory autora']],
        do: [
          'Vyberte jeden přední modul.',
          '<span data-todo="pdf">Podle <b>PDF autora</b> zjistěte, které soubory k sobě patří, kolik kusů a jakou výplň.</span>',
          'Vytiskněte základnu a modul a odstraňte podpory.',
          'Zkuste zasunout motor N10 do lůžka. Musí jít bez násilí a neviklat se.'
        ],
        more: ['Materiál a pevnost', `<ul>
<li>Na první stavbu PLA, lépe houževnatější PLA+. Polykarbonát a nylon jsou odolnější, ale tisknou se hůř a nylon musí být suchý.[6]</li>
<li>Pevnost přidávejte stěnami, ne výplní. Další perimetry dávají obvykle víc pevnosti na gram, hlavně kolem otvorů pro šrouby.[6]</li>
</ul>`],
        fix: [['Robot vychází těžký.', 'Uberte výplň, ne stěny, a znovu ho zvažte. Klín místo flipperu ušetří servo, tedy asi 14 g u serva z našeho plánu.']]
      },
      en: {
        t: 'Print the base and one module',
        alt: 'The robot’s base in orange with three front modules to choose from in front of it',
        key: ['base', 'flipper', 'wedge', 'grabber'],
        cap: 'Choose one module. The wedge is the simplest.',
        need: [['', 'PLA or PLA+'], ['', 'the author’s files']],
        do: [
          'Choose one front module.',
          '<span data-todo="pdf">In the <b>author’s PDF</b>, find which files belong together, how many of each and what infill.</span>',
          'Print the base and the module and remove the supports.',
          'Try an N10 motor in its seat. It must go in without force and not wobble.'
        ],
        more: ['Material and strength', `<ul>
<li>PLA for a first build, or better the tougher PLA+. Polycarbonate and nylon are stronger but harder to print, and nylon must be kept dry.[6]</li>
<li>Add strength with walls, not infill. Extra perimeters usually give more strength per gram, especially around screw holes.[6]</li>
</ul>`],
        fix: [['The robot is coming out heavy.', 'Take away infill, not walls, then weigh it again. A wedge instead of the flipper saves the servo, about 14 g with the one in our plan.']]
      }
    },
    {
      id: 'armour',
      stage: 'e1',
      fig: '05-tpu',
      cs: {
        t: 'Vytisknout pancíř z TPU',
        alt: 'Průhledný robot, oranžově boční pancíř mezi koly',
        need: [['', 'TPU, tvrdost 95A'], ['', 'nůž']],
        do: [
          'Použijte suchý filament.',
          'Tiskněte pomalu. Nejlépe to jde s přímým podáváním (direct drive).[6]',
          'Odřízněte vlákna nožem.',
          'Zvažte výtisky a porovnejte je s vaším limitem.'
        ],
        more: ['Proč TPU', '<p>Tvrdost 95A je na 150g roboty běžná.[6] Totéž píše v komentářích na Hackaday i Jordan (podle všeho autor robota): pancíř z TPU vydrží hodně, jen na tiskárnách s bowdenem může při tisku tahat vlákna.[4]</p>'],
        fix: [['TPU tahá vlákna nebo se ucpává.', 'Vysušte filament a zpomalte tisk.']],
        check: ['Díly základny a jednoho modulu vytištěné a očištěné.', 'Motor N10 jde do lůžka zasunout bez násilí a neviklá se.', 'Kola se vejdou do podběhů. Kolo 34 mm z našeho plánu nemáme na souborech autora ověřené.', 'Tisk a ostatní díly dohromady váží méně než 150 g a zbývá rezerva na cín, dráty a šrouby.']
      },
      en: {
        t: 'Print the TPU armour',
        alt: 'A see-through robot with the side armour between the wheels in orange',
        need: [['', 'TPU, 95A hardness'], ['', 'knife']],
        do: [
          'Use dry filament.',
          'Print slowly. A direct-drive extruder works best.[6]',
          'Trim the strings with a knife.',
          'Weigh the prints and compare them with your budget.'
        ],
        more: ['Why TPU', '<p>95A hardness is common on 150 g robots.[6] Jordan (apparently the robot’s author) says the same in the Hackaday comments: TPU armour takes a lot of abuse, though it can string on Bowden printers.[4]</p>'],
        fix: [['TPU strings or jams.', 'Dry the filament and slow the print down.']],
        check: ['Parts of the base and one module printed and cleaned up.', 'An N10 motor slides into its seat without force and doesn’t wobble.', 'The wheels fit the wheel wells. We haven’t checked the 34 mm wheel from our plan against the author’s files.', 'Prints and other parts together weigh less than 150 g, with a reserve for solder, wire and screws.']
      }
    },
    {
      id: 'motor-wires',
      stage: 'e2',
      fig: '06-wires.svg',
      parts: ['svrn.motor.n10', 'svrn.wire'],
      cs: {
        t: 'Připájet dráty k motorům',
        alt: 'Motor N10 se dvěma připájenými dráty a kondenzátorem mezi vývody',
        key: ['dva dráty', 'kondenzátor 0,01 µF, doporučený'],
        need: [['4×', 'motor N10'], ['', 'tenký kabel'], ['', 'páječka a cín']],
        do: [
          'Přiložte motory a desku do vytištěného těla a změřte trasu drátů.',
          'Dráty ustřihněte s rezervou.',
          'Na každý motor připájejte dva dráty.',
          'Zatáhněte za každý spoj. Nesmí se pohnout.'
        ],
        warn: 'Pájejte ve větrané místnosti s odpojenou baterií a po práci si umyjte ruce.',
        more: ['K čemu je kondenzátor', '<p>Prodejce desky FingerTech ho doporučuje mezi vývody motoru proti rušení.[3]</p>']
      },
      en: {
        t: 'Solder wires to the motors',
        alt: 'An N10 motor with two wires soldered on and a capacitor across its terminals',
        key: ['two wires', '0.01 µF capacitor, recommended'],
        need: [['4×', 'N10 motor'], ['', 'thin wire'], ['', 'soldering iron and solder']],
        do: [
          'Lay the motors and board in the printed body and measure the wire route.',
          'Cut the wires with some to spare.',
          'Solder two wires to each motor.',
          'Tug every joint. It must not move.'
        ],
        warn: 'Solder in a ventilated room with the battery unplugged, and wash your hands afterwards.',
        more: ['What the capacitor is for', '<p>The seller FingerTech recommends it across the motor’s terminals against electrical noise.[3]</p>']
      }
    },
    {
      id: 'pairs',
      stage: 'e2',
      fig: '07-pairs.svg',
      cs: {
        t: 'Zapojit motory na L a R',
        alt: 'Dva levé motory vedou na plošku L, dva pravé na plošku R',
        key: ['levé motory', 'pravé motory'],
        need: [['1×', 'deska Malenki HV'], ['4×', 'motor s dráty']],
        do: [
          'Spojte oba levé motory paralelně, stejné póly k sobě.',
          'Připájejte je na plošku <b>L</b>.',
          'Stejně spojte pravé motory a připájejte je na <b>R</b>.'
        ],
        more: ['Celé zapojení v tabulce', wiring.cs(), 'wiring'],
        more2: ['Proudová rezerva je malá', '<p>Zablokovaný motor N10 z našeho plánu odebírá při 6 V asi 1,1 A.[8] Naše poznámka: na plně nabité baterii (8,4 V) to vychází zhruba na 1,5 A, dva motory tedy kolem 3 A, což je právě špička jednoho kanálu. Výrobce desku pro čtyři N10 doporučuje,[2] ale zablokovaná kola nedržte pod plynem déle než okamžik.</p>']
      },
      en: {
        t: 'Connect the motors to L and R',
        alt: 'Two left motors go to pad L, two right motors to pad R',
        key: ['left motors', 'right motors'],
        need: [['1×', 'Malenki HV board'], ['4×', 'motor with wires']],
        do: [
          'Join the two left motors in parallel, same poles together.',
          'Solder them to pad <b>L</b>.',
          'Join the right motors the same way and solder them to <b>R</b>.'
        ],
        more: ['All the wiring in a table', wiring.en(), 'wiring'],
        more2: ['There is little current to spare', '<p>A stalled N10 motor from our plan draws about 1.1 A at 6 V.[8] Our note: on a full battery (8.4 V) that comes to about 1.5 A, so two motors draw around 3 A, right at a channel’s peak. The maker recommends the board for four N10s,[2] but don’t hold the throttle on stalled wheels for more than a moment.</p>']
      }
    },
    {
      id: 'power',
      stage: 'e2',
      fig: '08-power.svg',
      parts: ['svrn.switch', 'svrn.conn.jst_syp_f', 'svrn.conn.jst_syp_m'],
      cs: {
        t: 'Připájet vypínač a přívod baterie',
        alt: 'Plus baterie vede přes vypínač na PWR+, minus rovnou na PWR−',
        key: ['vypínač', 'konektor JST-SYP'],
        need: [['1×', 'vypínač'], ['1×', 'konektor JST-SYP'], ['', 'kabel a bužírky']],
        do: [
          'Nechte baterii odpojenou.',
          'Plus od konektoru veďte přes vypínač na <b>PWR+</b>.',
          'Minus veďte rovnou na <b>PWR−</b>.',
          'Spoje zakryjte bužírkou. Servo zatím nechte odpojené.'
        ],
        warn: 'Dodržte polaritu. Je vyznačená z obou stran desky.[7]',
        more: ['Snese vypínač proud robota?', '<p>Naše poznámka: ověřte to v technickém listu. U typu z našeho plánu proud prodejce neuvádí.</p>']
      },
      en: {
        t: 'Solder the switch and battery lead',
        alt: 'Battery plus goes through the switch to PWR+, minus straight to PWR−',
        key: ['switch', 'JST-SYP connector'],
        need: [['1×', 'switch'], ['1×', 'JST-SYP connector'], ['', 'wire and heat-shrink']],
        do: [
          'Leave the battery unplugged.',
          'Run plus from the connector through the switch to <b>PWR+</b>.',
          'Run minus straight to <b>PWR−</b>.',
          'Cover the joints with heat-shrink. Leave the servo disconnected for now.'
        ],
        warn: 'Mind the polarity. It is marked on both sides of the board.[7]',
        more: ['Can the switch carry the current?', '<p>Our note: check it in the datasheet. The seller of the one in our plan doesn’t say.</p>']
      }
    },
    {
      id: 'short-check',
      stage: 'e2',
      fig: '09-short.svg',
      cs: {
        t: 'Změřit, že není zkrat',
        alt: 'Multimetr připojený na PWR+ a PWR− ukazuje OL',
        cap: '„OL“ znamená, že mezi ploškami není spojení.',
        need: [['1×', 'multimetr']],
        do: [
          'Přepněte multimetr na zkoušku průchodnosti.',
          'Dotkněte se plošek PWR+ a PWR−. Nesmí trvale pípat.',
          'Zapněte vypínač a ověřte, že plus konektoru vede na PWR+ a minus na PWR−.',
          'Vypněte vypínač.'
        ],
        warn: 'Dokud měření nevyjde, baterii nepřipojujte.'
      },
      en: {
        t: 'Check for a short circuit',
        alt: 'A multimeter connected to PWR+ and PWR− reads OL',
        cap: '“OL” means there is no connection between the pads.',
        need: [['1×', 'multimeter']],
        do: [
          'Set the multimeter to the continuity test.',
          'Touch the PWR+ and PWR− pads. It must not beep continuously.',
          'Turn the switch on and check that the connector’s plus goes to PWR+ and minus to PWR−.',
          'Turn the switch off.'
        ],
        warn: 'Don’t plug in the battery until this measurement is right.'
      }
    },
    {
      id: 'binding',
      stage: 'e2',
      fig: '10-bind.svg',
      cs: {
        t: 'Spárovat desku s vysílačem',
        alt: 'Vysílač s tlačítkem BIND a deska s blikající modrou LED',
        key: ['tlačítko BIND', 'modrá LED bliká'],
        need: [['1×', 'vysílač s AFHDS 2A'], ['1×', 'nabitá baterie']],
        do: [
          'Kola nenasazujte a motory zajistěte, aby se nemohly rozjet.',
          'Připojte baterii a zapněte robota. Nová deska začne párovat sama a modrá LED bliká.[2,3]',
          'Držte na vysílači BIND a zapněte ho.[9] Rádio musí být nastavené na AFHDS 2A.',
          'Počkejte, až LED přestane blikat. Pokud pak deska nereaguje, vypněte a zapněte ji.[2]'
        ],
        fix: [
          ['Modrá LED bliká a spárování se nedaří.', 'Zkontrolujte, že vysílač umí AFHDS 2A a je v režimu párování. Deska spárovaná s jiným vysílačem začne párovat až asi po 90 sekundách bez signálu.[2,3]'],
          ['Nic nesvítí.', 'Změřte napětí baterie a potom napětí na PWR+ a PWR−. Když na desku nejde, je chyba ve vypínači, konektoru nebo spoji.'],
          ['Pravidelně bliká červená LED a není signál.', 'Podle dokumentace to obvykle znamená vadný rádiový modul.[7] Reklamujte desku u prodejce.']
        ]
      },
      en: {
        t: 'Bind the board to the transmitter',
        alt: 'A transmitter with a BIND key and the board with a flashing blue LED',
        key: ['BIND key', 'blue LED flashes'],
        need: [['1×', 'AFHDS 2A transmitter'], ['1×', 'charged battery']],
        do: [
          'Leave the wheels off and hold the motors down so nothing can run away.',
          'Plug in the battery and switch the robot on. A new board starts binding by itself and the blue LED flashes.[2,3]',
          'Hold BIND on the transmitter and switch it on.[9] The radio must be set to AFHDS 2A.',
          'Wait for the LED to stop flashing. If the board then doesn’t respond, switch it off and on.[2]'
        ],
        fix: [
          ['The blue LED flashes and binding fails.', 'Check that the transmitter supports AFHDS 2A and is in bind mode. A board bound to another transmitter starts binding only after about 90 seconds without a signal.[2,3]'],
          ['Nothing lights up.', 'Measure the battery voltage, then the voltage at PWR+ and PWR−. If none reaches the board, the fault is in the switch, connector or a joint.'],
          ['A red LED flashes regularly and there is no signal.', 'The documentation says this usually means a dead radio module.[7] Take it up with the seller.']
        ]
      }
    },
    {
      id: 'direction',
      stage: 'e2',
      fig: '11-direction.svg',
      cs: {
        t: 'Vyzkoušet směr motorů',
        alt: 'Robot shora se čtyřmi motory, šipky u všech ukazují dopředu',
        cap: 'Pohled shora, předek je nahoře.',
        need: [['', 'spárovaný vysílač']],
        do: [
          'Zatlačte pravou páku lehce dopředu. Všechny čtyři motory se musí točit dopředu.',
          'Zkuste couvání a zatáčení na obě strany.',
          'Vypněte vysílač. Motory se musí zastavit.',
          'Vypněte robota a odpojte baterii.'
        ],
        more: ['Která páka co dělá', '<p>Kanál 1 je směr, kanál 2 plyn. Zbraň je na levé páce.[7]</p>'],
        fix: [
          ['Dva motory na jedné straně se točí proti sobě.', 'U jednoho z nich prohoďte dráty.'],
          ['Celá strana se točí opačně.', 'Prohoďte dráty na plošce L nebo R, případně stranu obraťte v <a href="#settings">nastavení desky</a>.'],
          ['Modrá LED svítí, ale motory stojí.', 'Deska je nejspíš v režimu nastavení. Dejte páku zbraně na střed a pohněte plynem.[7]'],
          ['Deska se při rozjezdu vypne nebo restartuje.', 'Příčinou bývá vybitá baterie, velký odběr motorů, špatný spoj nebo zkrat v motoru.[7] Zkuste motory jednotlivě.']
        ]
      },
      en: {
        t: 'Test the motor direction',
        alt: 'The robot from above with four motors, arrows at all of them point forward',
        cap: 'Seen from above, the front is at the top.',
        need: [['', 'bound transmitter']],
        do: [
          'Push the right stick forward a little. All four motors must turn forward.',
          'Try reverse and steering to both sides.',
          'Switch the transmitter off. The motors must stop.',
          'Switch the robot off and unplug the battery.'
        ],
        more: ['Which stick does what', '<p>Channel 1 is steering, channel 2 throttle. The weapon is on the left stick.[7]</p>'],
        fix: [
          ['Two motors on one side turn against each other.', 'Swap the wires on one of them.'],
          ['A whole side turns the wrong way.', 'Swap the wires on pad L or R, or invert that side in the <a href="#settings">board settings</a>.'],
          ['The blue LED is on but the motors don’t move.', 'The board is probably in configuration mode. Centre the weapon stick and move the throttle.[7]'],
          ['The board shuts down or resets when you pull away.', 'The usual causes are a flat battery, high motor current, a bad joint or a shorted motor.[7] Test the motors one at a time.']
        ]
      }
    },
    {
      id: 'servo',
      stage: 'e2',
      fig: '12-servo.svg',
      parts: ['svrn.servo'],
      cs: {
        t: 'Připájet servo a zabalit desku',
        alt: 'Signál serva vede na WEAPON2, červený vodič na PWR+, hnědý na PWR−',
        key: ['izolace kolem celé desky'],
        cap: 'Stavíte klín? Servo vynechte a desku jen zabalte.',
        need: [['1×', 'servo na 8,4 V'], ['', 'bužírka nebo kapton']],
        do: [
          'Ověřte, že je baterie odpojená.',
          'Signál serva připájejte na <b>WEAPON2</b>.',
          'Červený vodič připájejte na PWR+, hnědý (černý) na PWR−.',
          'Desku zabalte do smršťovací bužírky, kaptonu nebo izolační pásky, aby se nezkratovala.[2]'
        ],
        fix: [['Servo nereaguje.', 'Pulzy dostává jen se signálem z vysílače a mimo režim nastavení.[7] Zkontrolujte také, na které plošce je signál.']],
        check: ['Žádný zkrat mezi PWR+ a PWR−, polarita ověřená.', 'Plyn dopředu točí všemi motory dopředu, zatáčení funguje na správnou stranu.', 'Po vypnutí vysílače se motory zastaví.', 'Vypínač odpojí celého robota.', 'Deska je zaizolovaná.']
      },
      en: {
        t: 'Solder the servo and wrap the board',
        alt: 'The servo signal goes to WEAPON2, the red wire to PWR+, the brown one to PWR−',
        key: ['insulation around the whole board'],
        cap: 'Building the wedge? Skip the servo and only wrap the board.',
        need: [['1×', 'servo rated for 8.4 V'], ['', 'heat-shrink or Kapton']],
        do: [
          'Check that the battery is unplugged.',
          'Solder the servo signal to <b>WEAPON2</b>.',
          'Solder the red wire to PWR+ and the brown (black) one to PWR−.',
          'Wrap the board in heat-shrink, Kapton or electrical tape so it can’t short.[2]'
        ],
        fix: [['The servo doesn’t respond.', 'It only gets pulses while there is a transmitter signal and the board isn’t in configuration mode.[7] Also check which pad the signal wire is on.']],
        check: ['No short between PWR+ and PWR−, polarity checked.', 'Forward throttle turns all motors forward, and steering goes the right way.', 'The motors stop when the transmitter is switched off.', 'The switch cuts power to the whole robot.', 'The board is insulated.']
      }
    },
    {
      id: 'base',
      stage: 'e3',
      fig: '13-base.svg',
      parts: ['svrn.fasteners'],
      cs: {
        t: 'Uložit elektroniku do základny',
        alt: 'Základna shora: motory v rozích, uprostřed deska, baterie a vypínač',
        key: ['motory', 'deska', 'baterie', 'vypínač'],
        cap: 'Rozložení je jen příklad, předek je nahoře.',
        need: [['1×', 'základna'], ['', 'šrouby podle PDF autora']],
        do: [
          'Odpojte baterii. Motory vložte do základny a zajistěte držáky. Hřídele se musí volně otáčet.',
          'Uložte desku tak, aby se spoje nedotýkaly motorů ani šroubů a dráty nevedly u kol.',
          'Vypínač upevněte tak, aby šel ovládat zvenku, a označte zapnuto a vypnuto.[10]',
          'Připravte místo pro baterii. Nesmí se hýbat ani ležet na hrotu šroubu.'
        ],
        more: ['Šrouby a přesné pořadí', '<p data-todo="pdf"><b>Šrouby a přesné pořadí dílů jsou podle PDF autora.</b> Otevřete si k tomu sestavu STEP, kterou autor přikládá právě pro montáž.[1] Pořadí v této etapě je naše poznámka: obecný postup, který drží elektroniku přístupnou co nejdéle. Rozměry šroubů neuvádíme, protože jsme je neověřili.</p>']
      },
      en: {
        t: 'Fit the electronics in the base',
        alt: 'The base from above: motors in the corners, board, battery and switch in the middle',
        key: ['motors', 'board', 'battery', 'switch'],
        cap: 'The layout is only an example; the front is at the top.',
        need: [['1×', 'base'], ['', 'screws from the author’s PDF']],
        do: [
          'Unplug the battery. Place the motors in the base and secure them with their mounts. The shafts must turn freely.',
          'Place the board so that no joint touches a motor or screw and no wire runs near the wheels.',
          'Fix the switch so it can be reached from outside, and mark on and off.[10]',
          'Prepare the battery’s place. It must not move or rest on the tip of a screw.'
        ],
        more: ['Screws and exact order', '<p data-todo="pdf"><b>For the screws and the exact order of parts, see the author’s PDF.</b> Open the STEP assembly next to it; the author includes it for reference during assembly.[1] The order in this stage is our note: a general sequence that keeps the electronics reachable for as long as possible. It leaves out screw sizes, which we haven’t verified.</p>']
      }
    },
    {
      id: 'module',
      stage: 'e3',
      fig: '14-module',
      cs: {
        t: 'Přidělat přední modul',
        alt: 'Flipper se nasazuje zepředu na základnu',
        cap: 'Na obrázku je flipper.',
        need: [['1×', 'přední modul'], ['', 'šrouby podle PDF autora']],
        do: [
          'Flipper a chapadlo: zapněte vysílač a robota a nechte servo dojet do klidové polohy.',
          'Vypněte robota a odpojte baterii.',
          'Páku serva nasaďte tak, aby mechanismus nikam netlačil, a přišroubujte ji.',
          'Přišroubujte modul k základně.'
        ],
        more: ['Stavíte klín?', '<p>Servo nemá, první tři body přeskočte. Spodní hrana má být co nejblíž zemi a robot se nesmí houpat na klínu.</p>'],
        fix: [['Servo bzučí nebo hřeje.', 'Tlačí do dorazu. Vypněte robota a posuňte páku o zub.']]
      },
      en: {
        t: 'Attach the front module',
        alt: 'The flipper goes onto the base from the front',
        cap: 'The picture shows the flipper.',
        need: [['1×', 'front module'], ['', 'screws from the author’s PDF']],
        do: [
          'Flipper and grabber: switch on the transmitter and the robot and let the servo move to its rest position.',
          'Switch the robot off and unplug the battery.',
          'Fit the servo arm so the mechanism isn’t pushing against anything, and screw it down.',
          'Screw the module to the base.'
        ],
        more: ['Building the wedge?', '<p>It has no servo, so skip the first three points. Its lower edge should sit as close to the floor as possible, without the robot rocking on it.</p>'],
        fix: [['The servo buzzes or gets hot.', 'It is pushing against a stop. Switch the robot off and move the arm by one tooth.']]
      }
    },
    {
      id: 'wheels',
      stage: 'e3',
      fig: '15-wheels',
      parts: ['svrn.wheels'],
      cs: {
        t: 'Nasadit kola',
        alt: 'Čtyři oranžová kola se nasazují z boků na robota',
        need: [['4×', 'kolo']],
        do: [
          'Natočte kolo plochou k ploše hřídele. Hřídel má tvar D.',
          'Nasaďte kolo a nechte mezeru, aby nedřelo o tělo.',
          'Zopakujte u všech čtyř a každým otočte rukou.'
        ],
        fix: [['Jedno kolo se netočí volně.', 'Zkontrolujte, jestli nedře o tělo a jestli šroub držáku netlačí na převodovku.']]
      },
      en: {
        t: 'Fit the wheels',
        alt: 'Four orange wheels go onto the robot from the sides',
        need: [['4×', 'wheel']],
        do: [
          'Turn the wheel flat side to the flat of the shaft. The shaft is D-shaped.',
          'Push the wheel on and leave a gap so it doesn’t rub on the body.',
          'Repeat for all four and turn each by hand.'
        ],
        fix: [['One wheel doesn’t turn freely.', 'Check whether it rubs on the body or a mount screw presses on the gearbox.']]
      }
    },
    {
      id: 'close',
      stage: 'e3',
      fig: '16-close',
      cs: {
        t: 'Vložit baterii a zavřít víko',
        alt: 'Víko se shora nasazuje na robota, na boku je pancíř',
        key: ['víko', 'pancíř z TPU'],
        need: [['1×', 'baterie'], ['1×', 'víko'], ['', 'pancíř z TPU']],
        do: [
          'Vypněte vypínač a vložte baterii.',
          'Zkontrolujte, že pod víkem není přiskřípnutý žádný drát.',
          'Zavřete víko a připevněte boční pancíř.'
        ],
        warn: 'Přiskřípnutý kabel baterie znamená zkrat.',
        fix: [['Víko nejde zavřít.', 'Zkraťte dráty, netlačte na ně.']]
      },
      en: {
        t: 'Insert the battery and close the lid',
        alt: 'The lid goes onto the robot from above, armour on the side',
        key: ['lid', 'TPU armour'],
        need: [['1×', 'battery'], ['1×', 'lid'], ['', 'TPU armour']],
        do: [
          'Turn the switch off and insert the battery.',
          'Check that no wire is pinched under the lid.',
          'Close the lid and attach the side armour.'
        ],
        warn: 'A pinched battery lead means a short circuit.',
        fix: [['The lid won’t close.', 'Shorten the wires, don’t press on them.']]
      }
    },
    {
      id: 'size',
      stage: 'e3',
      fig: '17-size.svg',
      cs: {
        t: 'Zvážit a změřit robota',
        alt: 'Robot ve čtverci 15 × 15 cm a robot na váze, která ukazuje 150 g',
        need: [['1×', 'váha'], ['1×', 'pravítko']],
        do: [
          'Zvažte robota i s baterií. Smí mít nejvýš <b>150 g</b>.[10]',
          'Postavte ho do čtverce <b>15 × 15 cm</b>. Musí se do něj vejít celý.[10]',
          'Zkontrolujte, že stojí na všech čtyřech kolech.'
        ],
        check: ['Kola se točí volně, žádný drát není v jejich dráze.', 'Všechna čtyři kola stojí na zemi.', 'Servo v klidu nebzučí a modul má volný celý rozsah pohybu.', 'Baterie se nehýbe, není vidět zvenku a jde vyjmout bez páčení.', 'Váha do 150 g, půdorys do 15 × 15 cm, vypínač přístupný a popsaný.']
      },
      en: {
        t: 'Weigh and measure the robot',
        alt: 'The robot in a 15 × 15 cm square and on a scale reading 150 g',
        need: [['1×', 'scale'], ['1×', 'ruler']],
        do: [
          'Weigh the robot with its battery in. It may weigh at most <b>150 g</b>.[10]',
          'Stand it in a <b>15 × 15 cm</b> square. All of it must fit.[10]',
          'Check that it stands on all four wheels.'
        ],
        check: ['The wheels turn freely, with no wire in their path.', 'All four wheels touch the floor.', 'The servo doesn’t buzz at rest, and the module can move through its whole range.', 'The battery doesn’t move, isn’t exposed to the outside and comes out without prying.', 'Weight within 150 g, footprint within 15 × 15 cm, switch reachable and marked.']
      }
    },
    {
      id: 'failsafe',
      stage: 'e4',
      fig: '18-failsafe',
      cs: {
        t: 'Vyzkoušet failsafe',
        alt: 'Robot stojí na podložce, kola jsou ve vzduchu',
        cap: 'Failsafe zastaví robota, když ztratí signál.',
        need: [['', 'podložka pod robota']],
        do: [
          'Podložte robota tak, aby se kola nedotýkala země. Ruce držte mimo modul.',
          'Zapněte vysílač, potom robota, a přidejte mírný plyn.',
          'S plynem stále přidaným vypněte vysílač. Kola se musí zastavit a zbraň se nesmí pohnout.',
          'Zopakujte to třikrát.'
        ],
        warn: 'Když se robot nezastaví, nejezděte s ním. Vypněte ho a vraťte se k <a href="#binding">párování</a>.',
        more: ['Co říkají pravidla', '<p>Podle FingerTech se motorové výstupy při ztrátě signálu vypnou.[3] Pravidla České ligy bojových robotů chtějí, aby se po vypnutí vysílače zastavil celý robot včetně zbraně.[10] Proto to ověřte na svém kusu.</p>']
      },
      en: {
        t: 'Test the failsafe',
        alt: 'The robot stands on a block with its wheels in the air',
        cap: 'The failsafe stops the robot when it loses the signal.',
        need: [['', 'block to prop the robot on']],
        do: [
          'Prop the robot up so its wheels are off the ground. Keep your hands away from the module.',
          'Switch on the transmitter, then the robot, and apply a little throttle.',
          'With the throttle still applied, switch the transmitter off. The wheels must stop and the weapon must not move.',
          'Repeat it three times.'
        ],
        warn: 'If the robot doesn’t stop, don’t drive it. Switch it off and go back to <a href="#binding">binding</a>.',
        more: ['What the rules say', '<p>FingerTech says the motor outputs shut off when the signal is lost.[3] The Czech Combat Robot League rules require the whole robot, weapon included, to stop when the transmitter is switched off.[10] That is why you check it on your own robot.</p>']
      }
    },
    {
      id: 'drive',
      stage: 'e4',
      fig: '19-drive',
      cs: {
        t: 'Poprvé se projet',
        alt: 'Hotový robot s flipperem',
        need: [['', 'uzavřená krabice nebo aréna']],
        do: [
          'Postavte robota do uzavřené krabice nebo arény.',
          'Začněte pomalu: rovinka, otočka na místě, teprve pak tlačení.',
          'Po dvou minutách zastavte, vypněte robota a zkuste rukou, jestli motory a deska nepálí.',
          'Dotáhněte šrouby, odpojte baterii a uložte ji do vaku.'
        ],
        warn: 'Nikdy nejezděte proti lidem a zvířatům.',
        more: ['Kdy přestat jezdit', '<p>Deska vypíná při 2,8 V na článek,[2,3] to je pojistka a ne cíl. Naše poznámka: jízdu ukončete dřív, kolem 3,5 V na článek. Napětí baterie posílá deska do vysílače.[2]</p>'],
        more2: ['Co dál', '<p>Souboje si natrénujte v <a href="{root}sim/arena/?robot=svrn">aréně v prohlížeči</a>. Jak probíhá turnaj a co se kontroluje, shrnuje <a href="{root}navody/bojovi-roboti-150-g/">návod k bojovým robotům 150 g</a>.</p>'],
        fix: [
          ['Robot táhne na stranu.', 'Podívejte se na trim řízení ve vysílači, dřoucí kolo a na to, jestli mají motory stejné otáčky.'],
          ['Po chvíli jízdy vše zhasne.', 'Zasáhla ochrana proti podbití. Baterii odpojte a nabijte, dál nejezděte.']
        ]
      },
      en: {
        t: 'Drive for the first time',
        alt: 'The finished robot with a flipper',
        need: [['', 'closed box or arena']],
        do: [
          'Put the robot in a closed box or arena.',
          'Start slowly: a straight line, a turn on the spot, and only then pushing things.',
          'Stop after two minutes, switch the robot off and feel whether the motors or the board are too hot to touch.',
          'Retighten the screws, unplug the battery and store it in its bag.'
        ],
        warn: 'Never drive at people or animals.',
        more: ['When to stop driving', '<p>The board cuts off at 2.8 V per cell;[2,3] treat that as a last resort, not a target. Our note: stop earlier, at around 3.5 V per cell. The board sends the battery voltage to the transmitter.[2]</p>'],
        more2: ['What next', '<p>Practise matches in the <a href="{root}sim/arena/?robot=svrn&amp;lang=en">browser arena</a>. The <a href="{root}en/guides/combat-robots-150-g/">150 g combat robot guide</a> covers how a tournament works and what gets inspected.</p>'],
        fix: [
          ['The robot pulls to one side.', 'Check the steering trim on the transmitter, look for a rubbing wheel, and make sure the motors all have the same rpm.'],
          ['Everything goes dark after a while of driving.', 'The low-voltage cutoff has kicked in. Unplug and charge the battery; don’t keep driving.']
        ]
      }
    },
    {
      id: 'settings',
      stage: 'e4',
      fig: '20-settings.svg',
      cs: {
        t: 'Upravit nastavení desky (když je třeba)',
        alt: 'Přepínač na vysílači se přepíná a modrá LED na desce bliká',
        key: ['přepínač na kanálu 5', 'modrá LED rychle bliká'],
        need: [['', 'vysílač a robot']],
        do: [
          'Kanál 5 si ve vysílači přiřaďte na přepínač a vysílač i robota vypněte.',
          'Zapněte robota, počkejte aspoň 5 sekund a zapněte vysílač. Modrá LED rychle bliká.[3,7]',
          'Přepínač zapněte a vypněte tolikrát, kolik říká tabulka níže, a 2 sekundy počkejte.',
          'Nastavení opustíte tak, že dáte páku zbraně na střed a pohnete plynem.'
        ],
        more: ['Kolikrát přepnout', `${table('Nastavení desky přepínačem na kanálu 5', ['Počet přepnutí', 'Co se změní'], [
          ['2', 'obrátí levou stranu'], ['3', 'obrátí pravou stranu'], ['5', 'vrátí výchozí nastavení, spárování zůstane'], ['8', 'prohodí kanály 3 a 4'], ['10', 'zapne nebo vypne větší rozsah serva']])}
<p class="src">Počty jsou z dokumentace standardní desky Malenki Nano (firmware 2.0).[7] Verze HV má stejné funkce,[2,3] shodu počtů jsme ale na skutečné desce neověřili. Větší rozsah serva zapněte jen tehdy, když mechanismus v krajní poloze nenarazí.</p>`],
        more2: ['Jízda na zádech', '<p>Přepínač na kanálu 5 za jízdy obrací směr, což pomůže, když robot skončí na zádech.[2,7]</p>'],
        fix: [['Zbraň reaguje na jinou páku, než chcete.', 'Prohoďte kanály 3 a 4 v nastavení, nebo přesuňte signál serva na WEAPON3 (kanál 6).[2,7]']],
        check: ['Failsafe vyzkoušený třikrát po sobě.', 'Robot jede rovně a zatáčí na obě strany.', 'Po dvou minutách jízdy motory ani deska nepálí na dotek.', 'Šrouby po jízdě dotažené, baterie odpojená a uložená ve vaku.']
      },
      en: {
        t: 'Change the board settings (if needed)',
        alt: 'A switch on the transmitter is flicked and the blue LED on the board flashes',
        key: ['switch on channel 5', 'blue LED flashes quickly'],
        need: [['', 'transmitter and robot']],
        do: [
          'Assign channel 5 to a switch on the transmitter, then switch off both transmitter and robot.',
          'Switch the robot on, wait at least 5 seconds and switch the transmitter on. The blue LED flashes quickly.[3,7]',
          'Flick the switch on and off as many times as the table below says and wait 2 seconds.',
          'To leave the settings, centre the weapon stick and move the throttle.'
        ],
        more: ['How many flicks', `${table('Board settings with the channel 5 switch', ['Number of flicks', 'What changes'], [
          ['2', 'inverts the left side'], ['3', 'inverts the right side'], ['5', 'restores the defaults, keeps the binding'], ['8', 'swaps channels 3 and 4'], ['10', 'turns the wider servo range on or off']])}
<p class="src">The counts come from the documentation of the standard Malenki Nano (firmware 2.0).[7] The HV has the same functions,[2,3] but we haven’t confirmed the counts on a real board. Only turn on the wider servo range if the mechanism doesn’t hit anything at its end positions.</p>`],
        more2: ['Driving upside down', '<p>While driving, the channel 5 switch reverses the direction, which helps when the robot ends up on its back.[2,7]</p>'],
        fix: [['The weapon is on a different stick than you want.', 'Swap channels 3 and 4 in the settings, or move the servo signal to WEAPON3 (channel 6).[2,7]']],
        check: ['Failsafe tested three times in a row.', 'The robot drives straight and turns both ways.', 'After two minutes of driving, neither the motors nor the board are too hot to touch.', 'Screws retightened after the drive, battery unplugged and stored in its bag.']
      }
    }
  ],
  trouble: {
    cs: `<p>Před každou opravou vypněte robota a odpojte baterii.</p>
<ul>
<li class="fix"><b>Nic nesvítí nebo se deska nespáruje.</b> Krok <a href="#binding">Spárovat desku s vysílačem</a>.</li>
<li class="fix"><b>Motory stojí, točí se opačně nebo se deska restartuje.</b> Krok <a href="#direction">Vyzkoušet směr motorů</a>.</li>
<li class="fix"><b>Servo nereaguje.</b> Krok <a href="#servo">Připájet servo a zabalit desku</a>.</li>
<li class="fix"><b>Servo bzučí nebo hřeje.</b> Krok <a href="#module">Přidělat přední modul</a>.</li>
<li class="fix"><b>Robot táhne na stranu nebo po chvíli zhasne.</b> Krok <a href="#drive">Poprvé se projet</a>.</li>
</ul>`,
    en: `<p>Switch the robot off and unplug the battery before every repair.</p>
<ul>
<li class="fix"><b>Nothing lights up or the board won’t bind.</b> Step <a href="#binding">Bind the board to the transmitter</a>.</li>
<li class="fix"><b>Motors don’t move, turn the wrong way or the board resets.</b> Step <a href="#direction">Test the motor direction</a>.</li>
<li class="fix"><b>The servo doesn’t respond.</b> Step <a href="#servo">Solder the servo and wrap the board</a>.</li>
<li class="fix"><b>The servo buzzes or gets hot.</b> Step <a href="#module">Attach the front module</a>.</li>
<li class="fix"><b>The robot pulls to one side or goes dark after a while.</b> Step <a href="#drive">Drive for the first time</a>.</li>
</ul>`
  },
  about: {
    cs: `<p>Project SVRN je tlačný bojový robot do 150 g se čtyřmi motory a vpředu s klínem, flipperem nebo chapadlem. Navrhl ho Shoverobotics (Jordan Gell). Jeho <a href="${AUTHOR}">stránka na Printables</a> obsahuje soubory k tisku, sestavy STEP a PDF návod s kusovníkem, nářadím a schématy zapojení.[1]</p>
<p><b>Co z PDF ještě chybí.</b> Samotné PDF jsme zatím nečetli. Rozměry šroubů, pořadí montáže dílů a nastavení tisku proto berte z něj; místa, kde ho potřebujete, označujeme <b>podle PDF autora</b>. Zapojení, spárování a failsafe popisujeme podle prodejců a dokumentace desky Malenki. Vlastní doplňky značíme <b>naše poznámka</b>.</p>
<p><b>Pořadí.</b> Elektronika se nejdřív zapojí a vyzkouší na stole, teprve pak se vestaví do těla. Studený spoj nebo prohozený motor se na stole opravuje mnohem snáz.</p>
<p><b>Která varianta.</b> Návod popisuje verzi se čtyřmi motory N10, dvěma na každé straně. Autor nabízí i dvoumotorový pohon s řemenem;[1] u něj má každá strana jeden motor a mechanika je jiná, postupujte podle PDF autora.</p>
<p><b>Časy</b> jsou naše odhady pro první stavbu, stejné jako v <a href="{root}plan/svrn/">plánu nákupu</a>. Autor dobu stavby ani tisku na stránce projektu neuvádí.</p>`,
    en: `<p>Project SVRN is a 150 g pusher combat robot with four motors and a wedge, flipper or grabber at the front. It was designed by Shoverobotics (Jordan Gell). The <a href="${AUTHOR}">Printables page</a> has print files, STEP assemblies and a PDF guide with the bill of materials, tools and wiring diagrams.[1]</p>
<p><b>What is still missing from the PDF.</b> We haven’t read the PDF itself yet. Take screw sizes, the order of assembly and print settings from it; where you need it, we write <b>see the author’s PDF</b>. Wiring, binding and failsafe follow the sellers and the Malenki documentation. Our own additions are marked <b>our note</b>.</p>
<p><b>The order.</b> The electronics are wired up and tested on the bench first, then fitted into the body. A cold joint or a reversed motor is much easier to fix on the bench.</p>
<p><b>Which version.</b> This guide covers the version with four N10 motors, two on each side. The author also offers a two-motor belt drive;[1] there each side has one motor and the mechanics differ, so follow the author’s PDF.</p>
<p><b>Times</b> are our estimates for a first build, the same as in the <a href="{root}en/plan/svrn/">buying plan</a>. The author’s project page gives no build or print time.</p>`
  },
  sources: {
    cs: `<ol>
<li>Shoverobotics (Jordan Gell): <a href="https://www.printables.com/model/1272536-project-svrn-combat-robot-150g-uk-antweight-us-fai">Project SVRN na Printables</a> (soubory, moduly, sestavy STEP, PDF návod). Stav stránky k 19. 12. 2026, PDF jsme nečetli. Licence podle našeho katalogu CC BY 4.0; na stránce Printables jsme ji nenašli uvedenou.</li>
<li>Bristol Bot Builders: <a href="https://shop.bristolbotbuilders.com/product/malenki-hv/">Malenki-HV</a> (napájení, plošky, párování, izolace). Ověřeno 26. 12. 2026.</li>
<li>FingerTech Robotics: <a href="https://www.fingertechrobotics.com/proddetail.php?prod=malenki-nano-hv">Malenki Nano HV</a> (proudy, failsafe, odrušení, nastavení). Stav k 25. 12. 2026.</li>
<li>Hackaday: <a href="https://hackaday.com/2025/06/11/step-into-combat-robotics-with-project-svrn/">Step Into Combat Robotics With Project SVRN</a> (článek a komentáře). Stav k 18. 11. 2026.</li>
<li>Bristol Bot Builders: <a href="https://shop.bristolbotbuilders.com/product/malenki/">Malenki Nano</a> (jeden motor N10 na kanál). Ověřeno 30. 10. 2026.</li>
<li>RobotCombatWiki: <a href="https://robotcombatwiki.com/wiki/3D_Printing">3D Printing</a> (materiály, stěny, TPU). Ověřeno 26. 12. 2026.</li>
<li>Malenki Nano: <a href="http://camerondevine.me/battlebots/resources/malenki_nano_configuration.pdf">uživatelská dokumentace</a>, kopie na webu Camerona Devina (firmware 2.0, standardní verze). Ověřeno 26. 12. 2026.</li>
<li>FLS Battlebots: <a href="https://www.flsbattlebots.cz/en/obchod/components/engines/n10-dc-motor-with-gearbox">motor N10 s převodovkou</a> (proud při zablokování). Ověřeno 30. 10. 2026.</li>
<li>FlySky: <a href="https://www.manualslib.com/manual/1356837/Flysky-Fs-I6x.html">manuál FS-i6X</a> (párování; četli jsme jen souhrn na ManualsLib). Stav k 11. 10. 2026.</li>
<li>FLS Battlebots: <a href="https://www.flsbattlebots.cz/pravidla/antweight">pravidla antweight</a> (váha, rozměr, failsafe, vypínač). Ověřeno 26. 12. 2026.</li>
</ol>
<p>Obrázky jsou naše: vizualizace vlastního modelu a schémata, viz <a href="{root}img/assembly/svrn/NOTICE.txt">NOTICE</a>. printedrobotics.cz není s autorem projektu spojený.</p>`,
    en: `<ol>
<li>Shoverobotics (Jordan Gell): <a href="https://www.printables.com/model/1272536-project-svrn-combat-robot-150g-uk-antweight-us-fai">Project SVRN on Printables</a> (files, modules, STEP assemblies, PDF guide). Page as of 19 Dec 2026; we have not read the PDF. Licence CC BY 4.0 according to our catalogue; we did not find it stated on the Printables page.</li>
<li>Bristol Bot Builders: <a href="https://shop.bristolbotbuilders.com/product/malenki-hv/">Malenki-HV</a> (power, pads, binding, insulation). Checked 26 Dec 2026.</li>
<li>FingerTech Robotics: <a href="https://www.fingertechrobotics.com/proddetail.php?prod=malenki-nano-hv">Malenki Nano HV</a> (currents, failsafe, noise suppression, settings). As of 25 Dec 2026.</li>
<li>Hackaday: <a href="https://hackaday.com/2025/06/11/step-into-combat-robotics-with-project-svrn/">Step Into Combat Robotics With Project SVRN</a> (article and comments). As of 18 Nov 2026.</li>
<li>Bristol Bot Builders: <a href="https://shop.bristolbotbuilders.com/product/malenki/">Malenki Nano</a> (one N10 motor per channel). Checked 30 Oct 2026.</li>
<li>RobotCombatWiki: <a href="https://robotcombatwiki.com/wiki/3D_Printing">3D Printing</a> (materials, walls, TPU). Checked 26 Dec 2026.</li>
<li>Malenki Nano: <a href="http://camerondevine.me/battlebots/resources/malenki_nano_configuration.pdf">user documentation</a>, a copy on Cameron Devine’s site (firmware 2.0, standard version). Checked 26 Dec 2026.</li>
<li>FLS Battlebots: <a href="https://www.flsbattlebots.cz/en/obchod/components/engines/n10-dc-motor-with-gearbox">N10 motor with gearbox</a> (stall current). Checked 30 Oct 2026.</li>
<li>FlySky: <a href="https://www.manualslib.com/manual/1356837/Flysky-Fs-I6x.html">FS-i6X manual</a> (binding; we read only the summary on ManualsLib). As of 11 Oct 2026.</li>
<li>FLS Battlebots: <a href="https://www.flsbattlebots.cz/pravidla/antweight">antweight rules</a> (in Czech: weight, size, failsafe, switch). Checked 26 Dec 2026.</li>
</ol>
<p>The pictures are ours: renders of our own model and schematic drawings, see <a href="{root}img/assembly/svrn/NOTICE.txt">NOTICE</a>. printedrobotics.cz is not affiliated with the project’s author.</p>`
  }
};
