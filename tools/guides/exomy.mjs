// ExoMy rover build guide (draft), one step per screen, both languages. Rendered by tools/guides/steps.mjs (step format:
// see tools/guides/openflexure.mjs); checked by tests/exomy-guide.test.mjs. [n] = link to source n.
// Steps, screws and commands: the authors' wiki, parts lists of release 1.0.2 and their software (sources 1 to 6).
// What we added is marked "our note". Pictures: tools/render-kit/exomy-steps.mjs and img/assembly/exomy/*.svg.
const WIKI = 'https://github.com/esa-prl/ExoMy/wiki', PDF = WIKI + '/v1.0.2/Technical_Drawings/PDF/';
const RUN = 'sh ~/ExoMy_Software/docker/run_exomy.sh';

const table = (label, head, rows, attr = '') => `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="${label}"><table class="doc-t"${attr}>
<thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([h, ...r]) => `<tr><th scope="row">${h}</th>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;

const screws = {
  cs: () => `${table('Šrouby podle skupin', ['Skupina', 'Šrouby', 'Co drží'], [
    ['Šasi', '12× M4×10, 9× M3×8, 4× M3×20', 'tři ložiska podvozků po 4× M4×10; držáky baterie a Raspberry Pi 9× M3×8; držáky měničů 4× M3×20'],
    ['Tři podvozky', '42× M4×10, 12× M3×8', 'servo natáčení 3× M4×10, servo pohonu 4× M4×10, držák kola 2× M3×8 (vždy na jedno kolo)'],
    ['Hlava', '8× M3×6 zápustný, 4× M2×5, 2× M3×8', 'oči a pružina úst; kamera; držák kamery'],
    ['Víko', '12× M3×8', 'solární panely, stožár k hlavě a stožár k víku, vždy 4'],
    ['Spojení', '3× M5×30, 6× M4×16, 3× M3×6 zápustný, 16× M3×8, 3× M2,5×6', 'čepy podvozků; kryty kabelů; kola 12× a víko 4×; deska serv na 3 sloupcích M2,5×11'],
    ['Celkem', '54× M4×10, 6× M4×16, 3× M5×30, 51× M3×8, 11× M3×6 zápustný, 4× M3×20, 4× M2×5, 3× M2,5×6', 'k tomu 4 vložky M3 a 3 sloupky M2,5×11']
  ], ' data-testid="exomy-screws"')}
<p class="src">Sečteno z kusovníků skupin k vydání 1.0.2, součet souhlasí s celkovým kusovníkem.[5] Čtyři šrouby M3×8 pro víko kusovník závěrečné montáže nevypisuje, uvádí je text wiki a do celku chybějí právě ony.</p>`,
  en: () => `${table('Screws by group', ['Group', 'Screws', 'What they hold'], [
    ['Chassis', '12× M4×10, 9× M3×8, 4× M3×20', 'three bogie bearings with 4× M4×10 each; battery and Raspberry Pi holders 9× M3×8; converter hold-downs 4× M3×20'],
    ['Three bogies', '42× M4×10, 12× M3×8', 'steering servo 3× M4×10, drive servo 4× M4×10, wheel bracket 2× M3×8 (each per wheel)'],
    ['Head', '8× M3×6 countersunk, 4× M2×5, 2× M3×8', 'eyes and mouth latch; camera; camera holder'],
    ['Top', '12× M3×8', 'solar panels, mast to head and mast to top, 4 each'],
    ['Integration', '3× M5×30, 6× M4×16, 3× M3×6 countersunk, 16× M3×8, 3× M2.5×6', 'bogie pivots; cable covers; wheels 12× and top 4×; servo board on 3 M2.5×11 standoffs'],
    ['Total', '54× M4×10, 6× M4×16, 3× M5×30, 51× M3×8, 11× M3×6 countersunk, 4× M3×20, 4× M2×5, 3× M2.5×6', 'on top of these, 4 M3 inserts and 3 M2.5×11 standoffs']
  ], ' data-testid="exomy-screws"')}
<p class="src">Added up from the group parts lists of release 1.0.2; the sum matches the overall parts list.[5] The integration list leaves out the four M3×8 screws for the top; the wiki text names them, and they are exactly what the total is missing.</p>`
};

export default {
  robot: 'exomy',
  figs: 'img/assembly/exomy/',
  authors: WIKI,
  meta: {
    cs: {
      title: 'Sestavení roveru ExoMy: návod krok za krokem | printedrobotics.cz',
      description: 'Koncept návodu na stavbu roveru ExoMy v sedmi etapách: tisk, elektronika na stole, podvozky a hlava, zapojení, kalibrace 12 serv a první jízda.',
      ogTitle: 'Sestavení roveru ExoMy krok za krokem',
      ogDesc: 'Stavba šestikolového roveru ExoMy po jednotlivých krocích s obrázky, tabulkou šroubů, schématem napájení a řešením potíží. Podle wiki autorů z ESA.',
      h: 'Sestavení ExoMy',
      crumb: [['Návody', 'navody']],
      imageAlt: 'Šestikolový rover ExoMy, vizualizace z CAD projektu'
    },
    en: {
      title: 'ExoMy rover build guide, step by step | printedrobotics.cz',
      description: 'Draft guide to building the ExoMy rover in seven stages: printing, bench electronics, bogies and head, wiring, calibrating 12 servos and the first drive.',
      ogTitle: 'Building the ExoMy rover, step by step',
      ogDesc: 'Build the ExoMy six-wheel rover one step at a time, with pictures, a screw table, a power diagram and fixes. Based on the wiki by its authors at ESA.',
      h: 'ExoMy assembly',
      crumb: [['Guides', 'navody']],
      imageAlt: 'The ExoMy six-wheel rover, rendered from the CAD project'
    }
  },
  image: 'img/exomy_white.jpg',
  date: '2026-12-26',
  modified: '2026-12-27',
  alias: {
    cs: { prehled: 'about', zdroje: 'sources', problemy: 'troubleshooting', sroubky: 'screws', 'co-vytisknout': 'what-to-print', napeti: 'voltages', podvozky: 'steer' },
    en: { overview: 'about', bogies: 'steer' }
  },
  cs: {
    name: 'ExoMy',
    h1: 'Sestavení roveru ExoMy krok za krokem',
    note: '<b>Tohle je koncept.</b> Rover jsme podle něj ještě nepostavili. Vychází z <a href="{authors}">wiki autorů</a> z ESA.',
    figNote: 'Vizualizace z CAD modelu ExoMy, GPL-3.0. Šrouby a většina kabelů v modelu nejsou.'
  },
  en: {
    name: 'ExoMy',
    h1: 'Building the ExoMy rover, step by step',
    note: '<b>This is a draft.</b> We haven’t built a rover from it yet. It is based on the <a href="{authors}">wiki by its authors</a> at ESA.',
    figNote: 'Renders from the ExoMy CAD model, GPL-3.0. Screws and most cables are not in the model.'
  },
  stages: [
    { id: 'e0', cs: ['Před stavbou', 'snadné'], en: ['Before you build', 'easy'] },
    { id: 'e1', cs: ['Tisk', 'střední'], en: ['Printing', 'medium'] },
    { id: 'e2', cs: ['Elektronika na stole', 'náročné, pájení'], en: ['Bench electronics', 'hard, soldering'] },
    { id: 'e3', cs: ['Mechanika', 'střední'], en: ['Mechanics', 'medium'] },
    { id: 'e4', cs: ['Zapojení', 'střední'], en: ['Wiring', 'medium'] },
    { id: 'e5', cs: ['Kalibrace a jízda', 'střední'], en: ['Calibration and driving', 'medium'] },
    { id: 'e6', cs: ['Simulace', 'snadné'], en: ['Simulation', 'easy'] }
  ],
  steps: [
    {
      id: 'prepare',
      stage: 'e0',
      fig: '05-bought',
      cs: {
        t: 'Připravit nářadí a díly',
        alt: 'Průhledný rover, v něm oranžově 12 serv a Raspberry Pi',
        cap: 'Oranžově serva a Raspberry Pi. Co je na obrázku průhledné, vytisknete.',
        need: [['', 'imbusy a křížové šroubováky'], ['', 'páječka a cín'], ['', 'multimetr'], ['', 'ochranné brýle']],
        do: [
          'Projděte <a href="{root}plan/exomy/">nákupní seznam</a>. Máte všechny díly?',
          'Popište serva: 6 standardních (180°) natáčí kola, 6 s plynulou rotací je pohání. Vypadají stejně.[1]',
          'Ověřte, že máte Camera Module 2 a desku Adafruit Servo HAT.'
        ],
        warn: 'Baterie LiPo se při zkratu, propíchnutí nebo úplném vybití může vznítit. Nabíjejte ji pod dohledem v ohnivzdorném vaku.[4]',
        more: ['Nářadí a díly podrobně', `<ul>
<li>Sada imbusů, malý a střední křížový šroubovák, kleště, nůžky a <b>ochranné brýle</b>.[1]</li>
<li>Páječka, cín, bužírky, multimetr a tenký plochý šroubovák na trimry měničů.[2]</li>
<li>Na nastavení: monitor s HDMI (Raspberry Pi 4 má micro HDMI), klávesnice, myš, zdroj USB-C a karta microSD. Autoři používají 16 GB.[4]</li>
<li>Nabíječka LiPo, ohnivzdorný vak a hlídač napětí baterie.[1]</li>
<li>U každého serva kříž (unášeč) a jeho šroubek.</li>
<li>Dlouhý kabel kamery (autoři mají 30 cm), kabel s koncovkou USB-C, vodiče 0,5 mm², bužírky a stahovací pásky. V nákupním seznamu zatím jako samostatné položky nejsou.</li>
</ul>
<p><b>LiPo:</b> nikdy ji nevybijte úplně a při jízdě mějte vždy zapojený hlídač napětí.[4] <b>Naše poznámka:</b> baterii odpojte pokaždé, když měníte zapojení, a nafouklou už nepoužívejte. Děti ať staví s dospělým.</p>`],
        more2: ['Proč právě tato kamera a deska', `<p>Kusovník autorů je z roku 2020 a část dílů se už neprodává. Dva díly vypadají snadno nahraditelně, ale záleží na tom, které koupíte.</p>
<ul>
<li><b>Kamera: Camera Module 2, ne Module 3.</b> Software čte obraz z <code>/dev/video0</code> přes starší systém kamery v Raspberry Pi OS.[4,6] Ten podle Raspberry Pi podporuje jen Camera Module 1, Module 2 a HQ Camera, novější moduly nikdy podporovat nebude.[7] S Module 3 by rover jezdil, ale obraz byste museli zprovoznit sami.</li>
<li><b>Deska pro serva: Adafruit a Waveshare se nenapájejí stejně.</b> Schéma autorů počítá s deskou Adafruit Servo HAT, kterou napájí samostatná větev 6 V.[2] Rozdíl popisuje krok <a href="#servo-board">Nasadit desku serv</a>.</li>
</ul>`]
      },
      en: {
        t: 'Get the tools and parts ready',
        alt: 'A see-through rover with its 12 servos and the Raspberry Pi in orange',
        cap: 'The servos and the Raspberry Pi are orange. You print what is see-through in the picture.',
        need: [['', 'hex keys and Phillips screwdrivers'], ['', 'soldering iron and solder'], ['', 'multimeter'], ['', 'safety glasses']],
        do: [
          'Go through the <a href="{root}en/plan/exomy/">shopping list</a>. Do you have every part?',
          'Label the servos: 6 standard ones (180°) steer the wheels, 6 continuous rotation ones drive them. They look the same.[1]',
          'Check that you have Camera Module 2 and the Adafruit Servo HAT.'
        ],
        warn: 'A LiPo battery can catch fire if shorted, punctured or fully drained. Charge it under supervision in a fireproof bag.[4]',
        more: ['Tools and parts in detail', `<ul>
<li>A set of hex keys, a small and a medium Phillips screwdriver, pliers, scissors and <b>safety glasses</b>.[1]</li>
<li>A soldering iron, solder, heat-shrink tubing, a multimeter and a thin flat screwdriver for the converter trimmers.[2]</li>
<li>For setup: an HDMI monitor (the Raspberry Pi 4 has micro HDMI), keyboard, mouse, USB-C power supply and a microSD card. The authors use 16 GB.[4]</li>
<li>A LiPo charger, a fireproof bag and a battery voltage alarm.[1]</li>
<li>A cross-shaped horn and its screw for each servo.</li>
<li>A long camera cable (the authors use 30 cm), a cable with a USB-C plug, 0.5 mm² wire, heat-shrink tubing and zip ties. They are not separate items in the shopping list yet.</li>
</ul>
<p><b>LiPo:</b> never drain it completely, and always drive with the voltage alarm plugged in.[4] <b>Our note:</b> disconnect the battery every time you change the wiring, and stop using a puffed one. Children should build with an adult.</p>`],
        more2: ['Why this camera and this board', `<p>The authors’ parts list dates from 2020 and some parts are no longer sold. Two parts look easy to replace, but it matters which one you buy.</p>
<ul>
<li><b>Camera: Camera Module 2, not Module 3.</b> The software reads the picture from <code>/dev/video0</code> through the legacy camera system of Raspberry Pi OS.[4,6] According to Raspberry Pi, that system supports only Camera Module 1, Module 2 and the HQ Camera and will never support newer modules.[7] With Module 3 the rover would drive, but you would have to get the picture working yourself.</li>
<li><b>Servo board: Adafruit and Waveshare are not powered the same way.</b> The authors’ diagram assumes the Adafruit Servo HAT, fed by its own 6 V branch.[2] The step <a href="#servo-board">Fit the servo board</a> explains the difference.</li>
</ul>`]
      }
    },
    {
      id: 'test-print',
      stage: 'e1',
      fig: '06-test',
      cs: {
        t: 'Vytisknout zkoušku',
        alt: 'Zkušební výtisky: rameno podvozku, držák kola a kolo',
        need: [['', 'PLA'], ['1×', 'servo a pár šroubů']],
        do: [
          'Nastavte trysku 0,4 mm, vrstvu 0,15 mm a výplň 20 %.[3]',
          'Vytiskněte jedno kolo, držák kola s příchytkou, ložisko podvozku a rameno.',
          'Zkuste, že díly do sebe sedí a šroub v plastu drží.'
        ],
        more: ['Tiskárna a materiál', `<ul>
<li>Podložka aspoň <b>202 × 202 × 110 mm</b>. Autoři tiskli mimo jiné na Enderu 3 Pro a Ultimakeru 3.[3]</li>
<li>Na přímé slunce nebo do vlhka raději PETG, ABS nebo nylon, PLA na slunci měkne.[3]</li>
<li>Šrouby si většinou řežou závit přímo do plastu, takže otvory musí sedět na vaši tiskárnu.[3]</li>
</ul>`],
        fix: [['Šroub se v plastu protáčí.', 'Otvor je velký nebo je závit stržený. Zmenšete otvor v CAD a díl vytiskněte znovu.[3]']]
      },
      en: {
        t: 'Print the test pieces',
        alt: 'Test prints: a bogie, a wheel bracket and a wheel',
        need: [['', 'PLA'], ['1×', 'servo and a few screws']],
        do: [
          'Set a 0.4 mm nozzle, 0.15 mm layers and 20% infill.[3]',
          'Print one wheel, a wheel bracket with its plate, a bogie bearing and a bogie.',
          'Check that the parts fit together and a screw holds in the plastic.'
        ],
        more: ['Printer and material', `<ul>
<li>A build volume of at least <b>202 × 202 × 110 mm</b>. Printers the authors used include the Ender 3 Pro and the Ultimaker 3.[3]</li>
<li>For direct sunlight or water, choose PETG, ABS or nylon instead: PLA softens in the sun.[3]</li>
<li>Most screws cut their thread straight into the plastic, so the holes have to suit your printer.[3]</li>
</ul>`],
        fix: [['A screw spins in the plastic.', 'The hole is too big or the thread is stripped. Reduce the hole in CAD and print the part again.[3]']]
      }
    },
    {
      id: 'print',
      stage: 'e1',
      fig: '07-printed',
      parts: ['exomy.printed'],
      cs: {
        t: 'Vytisknout všech 54 dílů',
        alt: 'Rozložený rover: hlava, stožár s víkem, šasi, tři ramena, držáky kol a kola',
        need: [['1,5 kg', 'PLA a něco navíc']],
        do: [
          'Stáhněte soubory z <a href="https://github.com/esa-prl/ExoMy/releases">vydání projektu</a>.',
          'Vytiskněte díly podle seznamu níže.',
          'Odstraňte okraje (brim) a podpory.',
          'Držáky kol popište: 3 mají vedení kabelu vlevo, 3 vpravo.'
        ],
        more: ['Seznam dílů a podpory', `${table('Tištěné díly podle kusovníku', ['Skupina', 'Díly a počet', 'Podpory'], [
          ['Tělo', 'P01 šasi 1×, P04 držák baterie 1×, P14 držák Raspberry Pi 2×, P15 držák měniče 2×, P02 vrták 1×, P13 kryt konektorů 1×', 'jen P01'],
          ['Podvozky', 'P03 ložisko 3×, P19 rameno 3× (zadní 1×, boční 2×), P17 kryt kabelů 3× (zadní 1×, boční 2×)', 'všechny'],
          ['Kola', 'P28 držák kola 6× (levé vedení 3×, pravé 3×), P29 příchytka držáku 6×, P30 kolo 6×, P32 příchytka kola 6×', 'podle tabulky autorů jen P30'],
          ['Vršek a hlava', 'P11 víko 1×, P12 solární panel 2× (levý a pravý), P21 stožár 1×, P20 hlava 1×, P22 bělmo 2×, P23 zornice 2×, P24 pružina úst 1×, P25 ústa 1×, P33 držák kamery 1×, P26 klobouk nebo obočí 1×', 'P20, P21, P26']])}
<p class="src">Podle souboru MI_Print_Settings k vydání 1.0.2.[5] U P28 si zdroje odporují: tabulka píše bez podpor, wiki „podpory jen od podložky“ a ukazuje <a href="${WIKI}/3D-Printing">natočení, které držák zpevní</a>. Vícebarevný tisk je jen ozdoba, pro jednu barvu použijte soubor bez čísla na konci názvu.</p>`, 'what-to-print'],
        fix: [['Nemáte tiskárnu.', 'Kolik stojí tisk na zakázku, ukazuje <a href="{root}plan/exomy/">nákupní seznam</a>. Sami díly netiskneme ani neprodáváme.']]
      },
      en: {
        t: 'Print all 54 parts',
        alt: 'Exploded rover: head, mast with the top, chassis, three bogies, wheel brackets and wheels',
        need: [['1.5 kg', 'PLA and some extra']],
        do: [
          'Download the files from the <a href="https://github.com/esa-prl/ExoMy/releases">project release</a>.',
          'Print the parts from the list below.',
          'Remove brims and supports.',
          'Label the wheel brackets: 3 have the cable channel on the left, 3 on the right.'
        ],
        more: ['Parts list and supports', `${table('Printed parts from the parts list', ['Group', 'Parts and quantity', 'Supports'], [
          ['Body', 'P01 chassis 1×, P04 battery hold-down 1×, P14 Raspberry Pi holder 2×, P15 converter hold-down 2×, P02 drill 1×, P13 port cover 1×', 'P01 only'],
          ['Bogies', 'P03 bearing 3×, P19 bogie 3× (rear 1×, side 2×), P17 cable cover 3× (rear 1×, side 2×)', 'all'],
          ['Wheels', 'P28 wheel bracket 6× (left wiring 3×, right wiring 3×), P29 bracket plate 6×, P30 wheel 6×, P32 wheel plate 6×', 'only P30 in the authors’ table'],
          ['Top and head', 'P11 top 1×, P12 solar panel 2× (left and right), P21 mast 1×, P20 head 1×, P22 eye white 2×, P23 pupil 2×, P24 mouth latch 1×, P25 mouth 1×, P33 camera holder 1×, P26 hat or eyebrows 1×', 'P20, P21, P26']])}
<p class="src">From the MI_Print_Settings file of release 1.0.2.[5] The sources disagree on P28: the table says no supports, the wiki says “touching buildplate” and shows <a href="${WIKI}/3D-Printing">the orientation that makes the bracket stronger</a>. Multi-colour printing is only decoration; for one colour, use the file without a number at the end of its name.</p>`, 'what-to-print'],
        fix: [['No printer.', 'The <a href="{root}en/plan/exomy/">shopping list</a> shows what printed parts cost from a service. We don’t print or sell parts ourselves.']]
      }
    },
    {
      id: 'inserts',
      stage: 'e1',
      fig: '08-inserts',
      parts: ['exomy.fasteners'],
      cs: {
        t: 'Zatavit čtyři vložky do šasi',
        alt: 'Šasi shora se čtyřmi vyznačenými místy pro vložky v horním okraji',
        key: ['vložka M3'],
        cap: 'Vložky drží víko, které se snímá často.',
        need: [['4×', 'mosazná vložka M3'], ['', 'páječka']],
        do: [
          'Zkuste si to nejdřív na zkušebním výtisku. Šasi je největší díl.',
          'Položte vložku na otvor v horním okraji šasi a páječkou ji zatlačte dovnitř.[3]',
          'Zkontrolujte, že všechny čtyři sedí rovně.'
        ],
        check: ['Zkušební kolo, držák, ložisko a rameno sedí, šroub v plastu drží.', 'Všech 54 kusů podle tabulky, okraje a podpory odstraněné.', '3 držáky kol s levým vedením kabelu a 3 s pravým, popsané.', '4 vložky M3 rovně zatavené v horním okraji šasi.']
      },
      en: {
        t: 'Melt four inserts into the chassis',
        alt: 'The chassis from above with four insert positions marked in its top edge',
        key: ['M3 insert'],
        cap: 'The inserts hold the top, which comes off often.',
        need: [['4×', 'brass M3 insert'], ['', 'soldering iron']],
        do: [
          'Practise on a test print first. The chassis is the largest part.',
          'Put an insert on its hole in the top edge of the chassis and push it in with the soldering iron.[3]',
          'Check that all four sit straight.'
        ],
        check: ['The test wheel, bracket, bearing and bogie fit, and a screw holds in the plastic.', 'All 54 pieces from the table, brims and supports removed.', '3 wheel brackets with left wiring and 3 with right, labelled.', '4 M3 inserts set straight in the top edge of the chassis.']
      }
    },
    {
      id: 'harness',
      stage: 'e2',
      fig: '25-power.svg',
      parts: ['exomy.xt60', 'exomy.switch', 'exomy.dcdc', 'exomy.pwm'],
      cs: {
        t: 'Spájet kabeláž',
        alt: 'Schéma napájení: baterie, hlavní vypínač, z něj jedna větev přes vypínač motorů a měnič 6 V do desky serv, druhá přes měnič 5 V do Raspberry Pi',
        key: ['hlavní vypínač', 'vypínač motorů', 'měnič 1', 'měnič 2', 'deska serv', 'Raspberry Pi'],
        cap: 'Kreslený jen plus. GND vede z vypínače 1 do obou měničů.',
        need: [['2×', 'vypínač'], ['2×', 'měnič LM2596'], ['1×', 'konektor XT60'], ['1×', 'kabel USB-C'], ['', 'vodiče 0,5 mm² a bužírky']],
        do: [
          'Změřte vodiče přímo v šasi a nechte je delší.',
          'Spájejte větve podle schématu a postupu níže. Bužírku navlékněte před pájením.',
          'Po každém spoji ověřte multimetrem, že plus a GND nejsou spojené.[2]',
          'Konektor baterie připájejte až nakonec, plus na plus.'
        ],
        more: ['Pájení spoj po spoji', `<ol>
<li><b>Vypínač 1:</b> na vstup přijde plus i GND od baterie. Na výstup dva vodiče GND (k oběma měničům) a dva plus (k měniči 2 a k vypínači 2).</li>
<li><b>Vypínač 2:</b> přívod plus z vypínače 1, z prostředního vývodu plus do měniče 1. Má-li páčkový vypínač tři vývody, jeden krajní odstřihněte, sníží se riziko zkratu.</li>
<li><b>Měnič 1 (motory):</b> na OUT+ a OUT− dva vodiče k desce serv.</li>
<li><b>Měnič 2 (Raspberry Pi):</b> na OUT+ a OUT− kabel s koncovkou USB-C. Z datového kabelu použijte jen červenou a GND, datové vodiče odstřihněte.</li>
<li><b>Konektor baterie</b> až nakonec. Označení je na těle XT60.</li>
</ol>
<p>Adafruit Servo HAT se dodává jako stavebnice. Připájejte teď konektor pro Raspberry Pi, piny pro serva a svorku napájení.[12]</p>`],
        more2: ['Jak je rover napájený', `<p>Hlavní vypínač zapíná všechno, druhý jen motory. Rover tak můžete mít zapnutý a kola bez proudu. Schéma platí pro desku Adafruit Servo HAT a je překreslené podle <a href="${WIKI}/v1.0.2/Electrical_Drawings/ExoMy_bb.pdf">schématu autorů</a>. S deskou Waveshare platí <a href="#hat">jiná pravidla</a>.</p>
<p class="src">Pozor na číslování ve wiki: v textu o pájení je na jednom místě větev motorů omylem popsaná jako DC/DC 2 a u vypínače 2 stojí „switch 1“. Schéma je jednoznačné a držíme se ho.</p>`]
      },
      en: {
        t: 'Solder the wire harness',
        alt: 'Power diagram: battery, main switch, from it one branch through the motor switch and the 6 V converter to the servo board, the other through the 5 V converter to the Raspberry Pi',
        key: ['main switch', 'motor switch', 'converter 1', 'converter 2', 'servo board', 'Raspberry Pi'],
        cap: 'Only plus is drawn. GND runs from switch 1 to both converters.',
        need: [['2×', 'switch'], ['2×', 'LM2596 converter'], ['1×', 'XT60 connector'], ['1×', 'USB-C cable'], ['', '0.5 mm² wire and heat-shrink']],
        do: [
          'Measure the wires inside the chassis and leave them longer.',
          'Solder the branches by the diagram and the list below. Slide the heat-shrink on before soldering.',
          'After every joint, check with a multimeter that plus and GND are not connected.[2]',
          'Solder the battery connector last, plus to plus.'
        ],
        more: ['Soldering joint by joint', `<ol>
<li><b>Switch 1:</b> plus and GND from the battery go to its input. On the output, two GND wires (one to each converter) and two plus wires (to converter 2 and to switch 2).</li>
<li><b>Switch 2:</b> plus comes in from switch 1, and plus from the middle terminal goes to converter 1. If your toggle switch has three terminals, cut off one of the outer ones to lower the risk of a short.</li>
<li><b>Converter 1 (motors):</b> two wires from OUT+ and OUT− to the servo board.</li>
<li><b>Converter 2 (Raspberry Pi):</b> the cable with the USB-C plug on OUT+ and OUT−. If it is a data cable, use only red and GND and cut off the data wires.</li>
<li><b>The battery connector</b> comes last. The XT60 body is marked.</li>
</ol>
<p>The Adafruit Servo HAT comes as a kit. Solder on its Raspberry Pi header, the servo pins and the power terminal now.[12]</p>`],
        more2: ['How the rover is powered', `<p>The main switch turns everything on, the second one only the motors. That lets you keep the rover on with no power to the wheels. The diagram is for the Adafruit Servo HAT, redrawn from the <a href="${WIKI}/v1.0.2/Electrical_Drawings/ExoMy_bb.pdf">authors’ diagram</a>. The Waveshare board has <a href="#hat">different rules</a>.</p>
<p class="src">Mind the numbering in the wiki: in one place the soldering text calls the motor branch DC/DC 2 by mistake, and the switch 2 section says “switch 1”. The diagram is unambiguous and we follow it.</p>`]
      }
    },
    {
      id: 'voltages',
      stage: 'e2',
      fig: '26-voltage.svg',
      parts: ['exomy.lipo'],
      cs: {
        t: 'Nastavit napětí měničů',
        alt: 'Dva měniče s multimetry: první ukazuje 6 V, druhý 5 V, otáčí se modrým trimrem',
        key: ['měnič 1, serva', 'měnič 2, Raspberry Pi'],
        need: [['1×', 'nabitá baterie LiPo'], ['', 'multimetr'], ['', 'tenký plochý šroubovák']],
        do: [
          'Vypněte oba vypínače, připojte baterii a zapněte hlavní vypínač.',
          'Měřte výstup měniče 2 a otáčejte modrým trimrem, až ukáže <b>5,0 V</b>.[2]',
          'Zapněte i vypínač motorů a měnič 1 nastavte na <b>6,0 V</b>.',
          'Vypněte vypínače a odpojte baterii.'
        ],
        warn: 'Raspberry Pi ani serva teď ještě nesmějí být k měničům připojené.',
        more: ['Proč nejvýš 6 V', '<p>Víc serva Parallax podle výrobce nesnesou, jejich rozsah je 4 až 6 V.[11]</p>']
      },
      en: {
        t: 'Set the converter voltages',
        alt: 'Two converters with multimeters: the first reads 6 V, the second 5 V, the blue trimmer is being turned',
        key: ['converter 1, servos', 'converter 2, Raspberry Pi'],
        need: [['1×', 'charged LiPo battery'], ['', 'multimeter'], ['', 'thin flat screwdriver']],
        do: [
          'Turn both switches off, connect the battery and turn on the main switch.',
          'Measure the output of converter 2 and turn the blue trimmer until it reads <b>5.0 V</b>.[2]',
          'Turn on the motor switch too and set converter 1 to <b>6.0 V</b>.',
          'Turn the switches off and disconnect the battery.'
        ],
        warn: 'Neither the Raspberry Pi nor any servo may be connected to the converters yet.',
        more: ['Why no more than 6 V', '<p>The Parallax servos take no more: their maker rates them for 4 to 6 V.[11]</p>']
      }
    },
    {
      id: 'card',
      stage: 'e2',
      fig: '27-card.svg',
      parts: ['exomy.pi'],
      cs: {
        t: 'Připravit kartu se systémem',
        alt: 'Počítač zapíše systém na kartu SD, která se pak vloží do Raspberry Pi',
        key: ['zapsat kartu', 'vložit a spustit'],
        need: [['1×', 'Raspberry Pi 4'], ['1×', 'karta microSD'], ['', 'monitor, klávesnice, myš']],
        do: [
          'Programem Raspberry Pi Imager zapište Raspberry Pi OS <b>Bullseye, 32 bitů</b>. Uživatele pojmenujte <code>pi</code>.',
          'Vložte kartu do Raspberry Pi a napájejte ho z běžného zdroje USB-C.',
          'V nastavení Raspberry Pi zapněte <b>Camera, SSH a I2C</b> a restartujte.[4]',
          'Aktualizujte systém příkazy níže a znovu restartujte.'
        ],
        code: 'sudo apt-get update\nsudo apt-get full-upgrade',
        more: ['Proč starší systém', '<p><b>Software je z ledna 2021 a jeho základ už nemá podporu.</b> Stojí na ROS Melodic, kterému skončila podpora v dubnu 2023.[6,10] Sestavení kontejneru jsme na dnešním systému nezkoušeli. <b>Naše poznámka:</b> nejblíž původnímu postupu je Bullseye, 32 bitů. Docker ho ještě podporuje do verze 28[9] a novější Bookworm už starší systém kamery nemá.[7]</p>'],
        fix: [['Raspberry Pi nenabíhá.', 'Zkontrolujte napájení a koncovku USB-C. Duhová obrazovka znamená, že se systém nenačetl z karty: nahrajte ji znovu.[1]']]
      },
      en: {
        t: 'Prepare the system card',
        alt: 'A computer writes the system to an SD card, which then goes into the Raspberry Pi',
        key: ['write the card', 'insert and boot'],
        need: [['1×', 'Raspberry Pi 4'], ['1×', 'microSD card'], ['', 'monitor, keyboard, mouse']],
        do: [
          'With Raspberry Pi Imager, write Raspberry Pi OS <b>Bullseye, 32-bit</b>. Name the user <code>pi</code>.',
          'Put the card into the Raspberry Pi and power it from an ordinary USB-C supply.',
          'In Raspberry Pi Configuration, enable <b>Camera, SSH and I2C</b> and reboot.[4]',
          'Update the system with the commands below and reboot again.'
        ],
        code: 'sudo apt-get update\nsudo apt-get full-upgrade',
        more: ['Why an older system', '<p><b>The software dates from January 2021 and what it is built on is no longer supported.</b> It uses ROS Melodic, whose support ended in April 2023.[6,10] We haven’t tried building the container on a current system. <b>Our note:</b> the closest match to the original steps is Bullseye, 32-bit. Docker still supports it up to version 28,[9] while the newer Bookworm no longer has the legacy camera system.[7]</p>'],
        fix: [['The Raspberry Pi doesn’t boot.', 'Check the power supply and the USB-C plug. A rainbow screen means the system didn’t load from the card: write it again.[1]']]
      }
    },
    {
      id: 'software',
      stage: 'e2',
      fig: '28-software.svg',
      cs: {
        t: 'Nainstalovat program roveru',
        alt: 'Raspberry Pi stahuje program z internetu',
        need: [['', 'internet']],
        do: [
          'Otevřete na Raspberry Pi terminál.',
          'Zadejte příkazy níže. Po restartu pokračujte řádkem <code>docker run hello-world</code>.',
          'Zkontrolujte, že se vypsala zpráva „Hello from Docker!“.'
        ],
        code: `curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker pi
sudo reboot now

docker run hello-world
git clone https://github.com/esa-prl/ExoMy_Software.git ~/ExoMy_Software`,
        warn: 'Rover připojujte jen do vlastní sítě, ovládací stránka nemá heslo.',
        more: ['Jak se program spouští', `<p>Program roveru běží v Dockeru s Ubuntu a ROS. Kontejner se spouští jedním skriptem, první spuštění ho sestaví, což chvíli trvá:[4]</p>
<ul>
<li><code>${RUN} -c</code> nastavení motorů,</li>
<li><code>${RUN} -a</code> jízda, spouští se i po zapnutí roveru,</li>
<li><code>${RUN} -s</code> zastaví automatické spouštění.</li>
</ul>`],
        fix: [['Sestavení kontejneru skončí chybou.', 'Ověřte verzi systému; software autorů je z roku 2021.']]
      },
      en: {
        t: 'Install the rover’s software',
        alt: 'The Raspberry Pi downloads the program from the internet',
        need: [['', 'internet connection']],
        do: [
          'Open a terminal on the Raspberry Pi.',
          'Type the commands below. After the reboot, carry on with the line <code>docker run hello-world</code>.',
          'Check that it printed “Hello from Docker!”.'
        ],
        code: `curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker pi
sudo reboot now

docker run hello-world
git clone https://github.com/esa-prl/ExoMy_Software.git ~/ExoMy_Software`,
        warn: 'Connect the rover only to your own network: the control page has no password.',
        more: ['How the program is started', `<p>The rover’s program runs in Docker with Ubuntu and ROS. One script starts the container; the first run builds it, which takes a while:[4]</p>
<ul>
<li><code>${RUN} -c</code> motor setup,</li>
<li><code>${RUN} -a</code> driving, also starts at power-on,</li>
<li><code>${RUN} -s</code> stops the automatic start.</li>
</ul>`],
        fix: [['Building the container fails.', 'Check the system version; the authors’ software dates from 2021.']]
      }
    },
    {
      id: 'bench',
      stage: 'e2',
      fig: '29-bench.svg',
      cs: {
        t: 'Vyzkoušet elektroniku na stole',
        alt: 'Deska serv s napájením plus a GND, k ní připojená dvě serva',
        key: ['standardní servo', 'servo s plynulou rotací'],
        need: [['', 'Raspberry Pi s deskou serv'], ['', 'kabeláž s měniči'], ['2×', 'servo, od každého druhu jedno']],
        do: [
          'S odpojenou baterií zapojte vše podle <a href="#harness">schématu</a>. Pak ji připojte.',
          'Zapněte vypínač 1. Raspberry Pi nabíhá, na vstupu desky serv je <b>0 V</b>.',
          'Zapněte vypínač 2. Na vstupu desky serv je <b>6,0 V</b>.',
          'Vypněte, připojte dvě serva a zapamatujte si čísla kanálů.',
          'Zapněte a příkazy níže servem pohněte.[2,6]'
        ],
        code: `${RUN} -c\npython motor_test.py 3`,
        more: ['Ovládání zkoušky', '<p>Druhý příkaz zadejte uvnitř kontejneru, číslo 3 nahraďte svým kanálem. Vyberte <code>2</code> a klávesami <code>a</code> a <code>d</code> servem hýbejte, každou potvrďte Enterem.[6]</p>'],
        fix: [
          ['Raspberry Pi nenabíhá.', 'Změřte 5 V na měniči 2 a zkontrolujte koncovku USB-C.[1]'],
          ['Hlášení <code>python: command not found</code>.', 'Napište <code>python3</code> místo <code>python</code>.[1]'],
          ['Skript nenajde desku serv.', 'Naše poznámka: zkontrolujte, že je zapnuté I2C a že deska dosedla na všech 40 pinů.']
        ],
        check: ['Měnič 2 dává 5,0 V, měnič 1 dává 6,0 V, trimry už neměníte.', 'Vypínač 2 odpojí jen motory, Raspberry Pi běží dál.', 'Všechny spoje jsou v bužírce.', 'Pohnulo se standardní servo i servo s plynulou rotací.']
      },
      en: {
        t: 'Test the electronics on the bench',
        alt: 'The servo board with plus and GND power and two servos connected to it',
        key: ['standard servo', 'continuous rotation servo'],
        need: [['', 'Raspberry Pi with the servo board'], ['', 'harness with the converters'], ['2×', 'servo, one of each kind']],
        do: [
          'With the battery disconnected, connect everything by the <a href="#harness">diagram</a>. Then connect the battery.',
          'Turn on switch 1. The Raspberry Pi boots and the servo board input reads <b>0 V</b>.',
          'Turn on switch 2. The servo board input reads <b>6.0 V</b>.',
          'Turn off, plug in two servos and note their channel numbers.',
          'Turn on and move a servo with the commands below.[2,6]'
        ],
        code: `${RUN} -c\npython motor_test.py 3`,
        more: ['Test controls', '<p>Type the second command inside the container and replace 3 with your channel number. Choose <code>2</code> and move the servo with the <code>a</code> and <code>d</code> keys, pressing Enter after each.[6]</p>'],
        fix: [
          ['The Raspberry Pi doesn’t boot.', 'Measure 5 V at converter 2 and check the USB-C plug.[1]'],
          ['Message <code>python: command not found</code>.', 'Type <code>python3</code> instead of <code>python</code>.[1]'],
          ['The script can’t find the servo board.', 'Our note: check that I2C is enabled and that the board sits on all 40 pins.']
        ],
        check: ['Converter 2 gives 5.0 V, converter 1 gives 6.0 V, and the trimmers stay as they are.', 'Switch 2 cuts only the motors; the Raspberry Pi keeps running.', 'Every joint is covered with heat-shrink.', 'Both the standard and the continuous servo moved.']
      }
    },
    {
      id: 'bearings',
      stage: 'e3',
      fig: '09-bearings',
      cs: {
        t: 'Přišroubovat ložiska podvozků',
        alt: 'Šasi zezadu a z boku, ložiska podvozků na boku a vzadu',
        key: ['4× M4×10 na každé ložisko'],
        cap: 'Třetí ložisko je na druhém boku.',
        need: [['3×', 'ložisko P03'], ['12×', 'M4×10']],
        do: [
          'Přiložte ložisko k boku šasi tak, aby byl kulatý otvor <b>dole</b>.',
          'Zašroubujte čtyři šrouby volně, pak je postupně dotáhněte.',
          'Stejně připevněte ložisko na druhém boku a vzadu.'
        ],
        warn: 'Šrouby si řežou závit do plastu. Nepřetahujte je.[1]',
        more: ['Tabulka šroubů', screws.cs(), 'screws'],
        fix: [['Šroub vracíte do už vyříznutého závitu.', 'Točte jím nejdřív proti směru hodin, dokud neucítíte cvaknutí, a teprve pak utahujte. Jinak vyříznete druhý závit a spoj zeslábne.[3]']]
      },
      en: {
        t: 'Screw on the bogie bearings',
        alt: 'The chassis from the back and side, with bogie bearings on the side and at the back',
        key: ['4× M4×10 per bearing'],
        cap: 'The third bearing is on the other side.',
        need: [['3×', 'bearing P03'], ['12×', 'M4×10']],
        do: [
          'Hold a bearing against the side of the chassis with its round hole at the <b>bottom</b>.',
          'Put in the four screws loosely, then tighten them one by one.',
          'Fit the bearings on the other side and at the back the same way.'
        ],
        warn: 'The screws cut their thread into the plastic. Don’t overtighten them.[1]',
        more: ['Screw table', screws.en(), 'screws'],
        fix: [['Putting a screw back into a thread it has already cut.', 'Turn it anticlockwise until you feel a click, and only then tighten. Otherwise you cut a second thread and weaken the joint.[3]']]
      }
    },
    {
      id: 'converters',
      stage: 'e3',
      fig: '24-converters',
      cs: {
        t: 'Upevnit vypínače a měniče',
        alt: 'Pohled do šasi shora: dva měniče na dně, každý přes prostředek drží držák',
        key: ['2× M3×20 na každý držák'],
        need: [['2×', 'držák měniče P15'], ['4×', 'M3×20'], ['3×', 'stahovací páska']],
        do: [
          'Nasaďte oba vypínače do výřezů a dotáhněte matici. Ozubená podložka patří zuby k plastu.',
          'Měniče přitáhněte držáky. Netlačte na součástky a nechte přístupný trimr.',
          'Kabel baterie veďte podél pravé stěny.',
          'Kabely zajistěte třemi páskami. Kabel USB-C nechte volný.'
        ]
      },
      en: {
        t: 'Fit the switches and converters',
        alt: 'Looking into the chassis from above: two converters on the floor, each with a hold-down across its middle',
        key: ['2× M3×20 per hold-down'],
        need: [['2×', 'converter hold-down P15'], ['4×', 'M3×20'], ['3×', 'zip tie']],
        do: [
          'Fit both switches into their cutouts and tighten the nut. The toothed washer goes with its teeth against the plastic.',
          'Clamp the converters with their hold-downs. Don’t press on the components, and leave the trimmer within reach.',
          'Run the battery cable along the right wall.',
          'Secure the cables with three zip ties. Leave the USB-C cable loose.'
        ]
      }
    },
    {
      id: 'holders',
      stage: 'e3',
      fig: '10-holders',
      cs: {
        t: 'Držáky baterie a Raspberry Pi',
        alt: 'Průhledné šasi, uvnitř oranžový držák baterie a dva držáky Raspberry Pi',
        key: ['celkem 9× M3×8'],
        need: [['1×', 'držák baterie P04'], ['2×', 'držák Raspberry Pi P14'], ['9×', 'M3×8']],
        do: [
          'Přišroubujte ke dnu držák baterie.',
          'Přišroubujte dva držáky Raspberry Pi. Jejich horní otvory patří blíž k výřezu pro konektory.',
          'Raspberry Pi zatím nemontujte.'
        ]
      },
      en: {
        t: 'Battery and Raspberry Pi holders',
        alt: 'See-through chassis with the battery hold-down and two Raspberry Pi holders inside in orange',
        key: ['9× M3×8 in total'],
        need: [['1×', 'battery hold-down P04'], ['2×', 'Raspberry Pi holder P14'], ['9×', 'M3×8']],
        do: [
          'Screw the battery hold-down to the floor.',
          'Screw on the two Raspberry Pi holders. Their upper holes go nearer the port cutout.',
          'Don’t mount the Raspberry Pi yet.'
        ]
      }
    },
    {
      id: 'steer',
      stage: 'e3',
      fig: '11-steer',
      parts: ['exomy.steer'],
      cs: {
        t: 'Serva natáčení do ramen',
        alt: 'Dvě serva se shora vkládají do konců zadního ramene',
        key: ['3× M4×10 na každé servo'],
        cap: 'Zadní podvozek. Boční jsou stejné, jen kratší.',
        need: [['3×', 'rameno P19'], ['6×', 'standardní servo'], ['18×', 'M4×10']],
        do: [
          'Ze serva sundejte kříž a schovejte jeho šroubek.',
          'Vložte servo do ramene osou co nejdál od středu ramene.',
          'Připevněte ho <b>třemi</b> šrouby. Horní vnější otvor nechte volný pro kryt kabelů.',
          'Totéž udělejte na všech šesti koncích.'
        ],
        warn: 'Do ramen patří standardní serva (180°), ne serva s plynulou rotací.'
      },
      en: {
        t: 'Steering servos into the bogies',
        alt: 'Two servos go into the ends of the rear bogie from above',
        key: ['3× M4×10 per servo'],
        cap: 'The rear bogie. The side ones are the same, only shorter.',
        need: [['3×', 'bogie P19'], ['6×', 'standard servo'], ['18×', 'M4×10']],
        do: [
          'Take the horn off the servo and keep its screw.',
          'Put the servo into the bogie with its shaft as far from the middle of the bogie as it goes.',
          'Fix it with <b>three</b> screws. Leave the upper outer hole free for the cable cover.',
          'Do the same at all six ends.'
        ],
        warn: 'The bogies take standard servos (180°), not the continuous rotation ones.'
      }
    },
    {
      id: 'horn',
      stage: 'e3',
      fig: '12-horn.svg',
      cs: {
        t: 'Najít střed serv natáčení',
        alt: 'Tři pohledy na servo s křížem: na doraz doleva, o 90 stupňů zpět, kříž nasazený pootočený o 45 stupňů',
        key: ['doleva na doraz', 'o 90° zpět', 'nasadit o 45° jinak'],
        need: [['6×', 'kříž serva a jeho šroubek']],
        do: [
          'Nasaďte kříž a otočte ho doleva na doraz.',
          'Otočte ho o 90° zpět. To je střed serva.',
          'Kříž sundejte, nasaďte pootočený o 45° a přišroubujte.',
          'Zopakujte u všech šesti serv natáčení.'
        ],
        more: ['Proč zrovna 90°', '<p>Serva Parallax mají rozsah 180°, takže 90° od dorazu je prostředek. Držák kola se pak otočí o 90° na obě strany.[1]</p>']
      },
      en: {
        t: 'Find the centre of the steering servos',
        alt: 'Three views of a servo with its cross horn: turned left to the stop, 90 degrees back, horn refitted rotated by 45 degrees',
        key: ['left to the stop', '90° back', 'refit turned by 45°'],
        need: [['6×', 'servo horn and its screw']],
        do: [
          'Fit the horn and turn it left to the stop.',
          'Turn it back by 90°. That is the servo’s centre.',
          'Take the horn off, refit it rotated by 45° and screw it on.',
          'Repeat for all six steering servos.'
        ],
        more: ['Why 90°', '<p>Parallax servos have a 180° range, so 90° from the stop is the middle. The wheel bracket then turns 90° to both sides.[1]</p>']
      }
    },
    {
      id: 'drive',
      stage: 'e3',
      fig: '13-drive',
      parts: ['exomy.drive'],
      cs: {
        t: 'Serva pohonu do držáků kol',
        alt: 'Dva držáky kol a dvě serva, která do nich přijdou',
        key: ['4× M4×10 na každé servo'],
        need: [['6×', 'držák kola P28'], ['6×', 'servo s plynulou rotací'], ['24×', 'M4×10']],
        do: [
          'Uložte kabel serva do kanálku v držáku.',
          'Vložte servo do držáku přes kabel.',
          'Připevněte ho čtyřmi šrouby.',
          'Totéž udělejte u všech šesti držáků.'
        ]
      },
      en: {
        t: 'Drive servos into the wheel brackets',
        alt: 'Two wheel brackets and the two servos that go into them',
        key: ['4× M4×10 per servo'],
        need: [['6×', 'wheel bracket P28'], ['6×', 'continuous rotation servo'], ['24×', 'M4×10']],
        do: [
          'Lay the servo’s cable in the channel of the bracket.',
          'Put the servo into the bracket over the cable.',
          'Fix it with four screws.',
          'Do the same with all six brackets.'
        ]
      }
    },
    {
      id: 'brackets',
      stage: 'e3',
      fig: '14-brackets',
      parts: ['exomy.ext'],
      cs: {
        t: 'Připojit držáky kol k ramenům',
        alt: 'Dva držáky kol se zespodu nasazují na kříže serv na koncích ramene',
        key: ['2× M3×8 na každý držák'],
        need: [['6×', 'držák se servem'], ['6×', 'příchytka P29'], ['12×', 'M3×8'], ['6×', 'prodlužovací kabel serva']],
        do: [
          'Nasaďte držák zespodu tak, aby jeho okraj byl <b>nad</b> křížem serva.',
          'Zasuňte příchytku, která sevře i kabel, a zajistěte ji dvěma šrouby.',
          'Na kabel pohonu napojte prodlužovací kabel.',
          'Otočte držákem na oba dorazy. Kabel se nesmí napínat.',
          'Teprve pak dotáhněte stahovací pásky.'
        ],
        more: ['Levé a pravé držáky', `<p>Zadní a boční podvozek je mají prohozené. Podívejte se do výkresů <a href="${PDF}AI_Rear_Bogie_BoM.pdf">zadního</a> a <a href="${PDF}AI_Side_Bogie_BoM.pdf">bočního</a> podvozku, jinak bude kabel zbytečně volný.[1]</p>`],
        fix: [
          ['Držák kola se na jednu stranu otočí víc.', 'Kříž serva je nasazený mimo střed. Sundejte ho a <a href="#horn">střed najděte znovu</a>.'],
          ['Kabely se odírají.', 'Autoři doporučují obalit je podélně elektrikářskou páskou v držáku kola, u vstupu do ramene a v ložisku.[1]']
        ]
      },
      en: {
        t: 'Join the wheel brackets to the bogies',
        alt: 'Two wheel brackets go onto the servo horns at the ends of the bogie from below',
        key: ['2× M3×8 per bracket'],
        need: [['6×', 'bracket with its servo'], ['6×', 'plate P29'], ['12×', 'M3×8'], ['6×', 'servo extension cable']],
        do: [
          'Bring the bracket up from below so that its lip sits <b>above</b> the servo’s horn.',
          'Slide in the plate, which also clamps the cable, and fix it with two screws.',
          'Plug an extension onto the drive cable.',
          'Turn the bracket to both stops. The cable must never pull tight.',
          'Only then tighten the zip ties.'
        ],
        more: ['Left and right brackets', `<p>The rear and side bogies have them swapped. Check the drawings of the <a href="${PDF}AI_Rear_Bogie_BoM.pdf">rear</a> and <a href="${PDF}AI_Side_Bogie_BoM.pdf">side</a> bogie, or the cable will have too much slack.[1]</p>`],
        fix: [
          ['A wheel bracket turns further to one side.', 'The servo horn is off centre. Take it off and <a href="#horn">find the centre again</a>.'],
          ['The cables rub.', 'The authors suggest wrapping them lengthwise in electrical tape inside the wheel bracket, where they enter the bogie and in the bearing.[1]']
        ]
      }
    },
    {
      id: 'head',
      stage: 'e3',
      fig: '15-head',
      parts: ['exomy.cam'],
      cs: {
        t: 'Složit hlavu',
        alt: 'Hlava roveru zepředu, vyznačené oči a kamera',
        key: ['8× M3×6 zápustný, oči a ústa', '4× M2×5, kamera'],
        need: [['8×', 'M3×6 zápustný'], ['4×', 'M2×5'], ['2×', 'M3×8'], ['1×', 'kamera']],
        do: [
          'Zornice zatlačte do bělma ze správné strany a oči přišroubujte zápustnými šrouby. Otvory jsou mělké.',
          'Stejnými šrouby připevněte pružinu úst, nadzvedněte ji a vložte ústa.',
          'Kameru přišroubujte na držák čtyřmi M2×5, zatím bez kabelu.',
          'Dva M3×8 zašroubujte do hlavy jen zčásti, držák na ně zavěste a dotáhněte.'
        ]
      },
      en: {
        t: 'Assemble the head',
        alt: 'The rover’s head from the front with the eyes and the camera marked',
        key: ['8× M3×6 countersunk, eyes and mouth', '4× M2×5, camera'],
        need: [['8×', 'M3×6 countersunk'], ['4×', 'M2×5'], ['2×', 'M3×8'], ['1×', 'camera']],
        do: [
          'Push the pupils into the eye whites from the correct side and screw the eyes on with the countersunk screws. The holes are shallow.',
          'Fix the mouth latch with the same screws, lift it and insert the mouth.',
          'Screw the camera to its holder with four M2×5, without the cable for now.',
          'Put two M3×8 part of the way into the head, hang the holder on them and tighten.'
        ]
      }
    },
    {
      id: 'top',
      stage: 'e3',
      fig: '16-top',
      cs: {
        t: 'Složit víko se stožárem',
        alt: 'Víko se solárními panely a stožárem, na stožár se shora nasazuje hlava',
        key: ['4× M3×8, hlava', '4× M3×8, víko', '4× M3×8, panely'],
        need: [['12×', 'M3×8'], ['1×', 'víko P11'], ['2×', 'solární panel P12'], ['1×', 'stožár P21']],
        do: [
          'Zespodu víka přišroubujte oba solární panely čtyřmi šrouby. Jsou jen ozdoba, nenabíjejí.',
          'Přišroubujte stožár k hlavě čtyřmi šrouby.',
          'Přišroubujte stožár k víku posledními čtyřmi.'
        ],
        check: ['Všechna tři ložiska mají kulatý otvor dole.', 'V ramenech jsou standardní serva, v držácích kol serva s plynulou rotací.', 'Každý držák kola se otočí o 90° na obě strany a kabel nikde netáhne.', 'Kola, kryty kabelů a Raspberry Pi ještě nejsou namontované.']
      },
      en: {
        t: 'Assemble the top and mast',
        alt: 'The top with solar panels and the mast, the head is going onto the mast from above',
        key: ['4× M3×8, head', '4× M3×8, top', '4× M3×8, panels'],
        need: [['12×', 'M3×8'], ['1×', 'top P11'], ['2×', 'solar panel P12'], ['1×', 'mast P21']],
        do: [
          'From below the top, screw on both solar panels with four screws. They are decoration and don’t charge anything.',
          'Screw the mast to the head with four screws.',
          'Screw the mast to the top with the last four.'
        ],
        check: ['All three bearings have the round hole at the bottom.', 'Standard servos in the bogies, continuous rotation servos in the wheel brackets.', 'Every wheel bracket turns 90° to both sides without pulling its cable.', 'Wheels, cable covers and Raspberry Pi are not mounted yet.']
      }
    },
    {
      id: 'mount',
      stage: 'e4',
      fig: '03-bogies',
      cs: {
        t: 'Přidělat podvozky k šasi',
        alt: 'Tři podvozky se přikládají k šasi, dva z boků a jeden zezadu',
        key: ['M5×30 na každý podvozek'],
        need: [['3×', 'M5×30'], ['', 'prodlužovací kabely serv'], ['', 'krabice pod šasi']],
        do: [
          'Položte šasi na krabici o něco užší než tělo, aby podvozky visely volně.',
          'Zašroubujte M5×30 do ramene, až na druhé straně lehce vyčnívá, a kabely protáhněte ložiskem.',
          'Dotáhněte šroub do ložiska, dokud nejde podvozkem otočit jen ztuha.',
          'Povolte ho, <b>až se zase volně kýve</b>. Mezi šasi a ramenem nesmí být mezera.'
        ],
        more: ['Kabely a pomocník', '<p>Prodlužovací kabely připojte i na zadní serva natáčení a na serva pohonu bočních podvozků. Kabely bočních serv natáčení by do šasi měly dosáhnout samy. Ve dvou to jde výrazně lépe.[1]</p>'],
        fix: [['Podvozek drhne nebo se viklá.', 'Povolte nebo přitáhněte čep M5×30 po čtvrtině otáčky.']]
      },
      en: {
        t: 'Mount the bogies on the chassis',
        alt: 'Three bogies being fitted to the chassis, two from the sides and one from the back',
        key: ['M5×30 per bogie'],
        need: [['3×', 'M5×30'], ['', 'servo extension cables'], ['', 'box to rest the chassis on']],
        do: [
          'Rest the chassis on a box slightly narrower than the body, so the bogies hang free.',
          'Drive an M5×30 into the bogie until it just shows on the other side, and feed the cables through the bearing.',
          'Tighten the screw into the bearing until the bogie is hard to turn.',
          'Loosen it <b>until it swings freely again</b>. There must be no gap between chassis and bogie.'
        ],
        more: ['Cables and a helper', '<p>Add extension cables to the rear steering servos and the drive servos of the side bogies too. The side steering servo cables should reach into the chassis on their own. It is much easier with two people.[1]</p>'],
        fix: [['A bogie sticks or wobbles.', 'Loosen or tighten its M5×30 pivot a quarter turn at a time.']]
      }
    },
    {
      id: 'covers',
      stage: 'e4',
      fig: '17-covers',
      cs: {
        t: 'Zakrýt kabely v ramenech',
        alt: 'Šasi s podvozky, na bočním rameni vyznačené šrouby krytu na koncích a uprostřed',
        key: ['2× M4×16 na každý kryt', 'M3×6 zápustný'],
        cap: 'Kryty samotné v modelu nejsou, čísla ukazují jejich šrouby.',
        need: [['3×', 'kryt kabelů P17'], ['6×', 'M4×16'], ['3×', 'M3×6 zápustný']],
        do: [
          'Uložte kabely do ramene.',
          'Nasaďte kryt a na koncích ho připevněte dvěma M4×16 do volných otvorů u serv.',
          'Doprostřed zašroubujte zápustný M3×6.',
          'Zkontrolujte, že žádný kabel není skřípnutý.'
        ],
        more: ['Odkud je prostřední šroub', '<p>Velikost prostředního šroubu wiki neuvádí. Odvozujeme ji z kusovníku závěrečné montáže, kde jsou 3 zápustné šrouby M3×6 na tři kryty.[5]</p>']
      },
      en: {
        t: 'Cover the cables in the bogies',
        alt: 'The chassis with its bogies, cover screws marked at the ends and in the middle of the side bogie',
        key: ['2× M4×16 per cover', 'M3×6 countersunk'],
        cap: 'The covers themselves are not in the model; the numbers show their screws.',
        need: [['3×', 'cable cover P17'], ['6×', 'M4×16'], ['3×', 'M3×6 countersunk']],
        do: [
          'Lay the cables in the bogie.',
          'Fit the cover and fix its ends with two M4×16 in the free holes by the servos.',
          'Put a countersunk M3×6 in the middle.',
          'Check that no cable is pinched.'
        ],
        more: ['Where the middle screw comes from', '<p>The wiki doesn’t give the size of the middle screw. We take it from the integration parts list, which has 3 countersunk M3×6 screws for three covers.[5]</p>']
      }
    },
    {
      id: 'pi',
      stage: 'e4',
      fig: '18-pi',
      cs: {
        t: 'Upevnit Raspberry Pi',
        alt: 'Raspberry Pi v průhledném šasi shora, sloupky ve třech rozích, čtvrtý u antény Wi-Fi je volný',
        key: ['sloupek M2,5×11'],
        need: [['1×', 'Raspberry Pi 4'], ['3×', 'sloupek M2,5×11'], ['1×', 'dlouhý kabel kamery']],
        do: [
          'Kabely levého podvozku veďte mezi šasi a deskou.',
          'Upevněte Raspberry Pi <b>třemi</b> sloupky. Roh u antény Wi-Fi nechte volný.',
          'Připojte napájecí USB-C.',
          'Zapojte dlouhý kabel kamery a zajistěte zámek konektoru.'
        ],
        warn: 'Čtvrtý kovový sloupek by výrazně zhoršil signál Wi-Fi. Plastový nevadí.',
        fix: [
          ['USB-C nejde zepředu zasunout.', 'Máte obráceně držáky Raspberry Pi.'],
          ['Rover je zapnutý, ale nemá Wi-Fi.', 'Nejčastěji čtvrtý kovový sloupek u antény.[1]']
        ]
      },
      en: {
        t: 'Mount the Raspberry Pi',
        alt: 'The Raspberry Pi in the see-through chassis from above, standoffs in three corners, the fourth by the Wi-Fi antenna is free',
        key: ['M2.5×11 standoff'],
        need: [['1×', 'Raspberry Pi 4'], ['3×', 'M2.5×11 standoff'], ['1×', 'long camera cable']],
        do: [
          'Run the left bogie’s cables between the chassis and the board.',
          'Fix the Raspberry Pi with <b>three</b> standoffs. Leave the corner by the Wi-Fi antenna free.',
          'Plug in the USB-C power cable.',
          'Connect the long camera cable and close the connector latch.'
        ],
        warn: 'A fourth metal standoff would weaken the Wi-Fi signal badly. A plastic one is fine.',
        fix: [
          ['USB-C won’t go in from the front.', 'The Raspberry Pi holders are the wrong way round.'],
          ['The rover is on but has no Wi-Fi.', 'Usually a fourth metal standoff by the antenna.[1]']
        ]
      }
    },
    {
      id: 'servo-board',
      stage: 'e4',
      fig: '19-hat.svg',
      cs: {
        t: 'Nasadit desku serv',
        alt: 'Deska serv se nasazuje na Raspberry Pi, do svorek vede plus a GND z měniče 1',
        need: [['1×', 'Adafruit Servo HAT'], ['3×', 'M2,5×6']],
        do: [
          'Odpojte baterii.',
          'Protáhněte deskou kabel kamery.',
          'Vodiče z měniče 1 přišroubujte do svorek desky, plus na + a GND na GND.',
          'Nasaďte desku na piny Raspberry Pi a přišroubujte ji.'
        ],
        more: ['Máte desku Waveshare?', `${table('Napájení desek pro serva', ['Napájení', 'Adafruit Servo HAT', 'Waveshare Servo Driver HAT'], [
          ['Serva', 'svorky 5–6 V, větev oddělená od Raspberry Pi', 'vlastní větev 5 V, z výroby spojená s Raspberry Pi'],
          ['Vstup z měniče', '6,0 V podle autorů', 'VIN 6–12 V do vestavěného stabilizátoru'],
          ['Proud', 'podle měniče', 'nejvýš 3 A z vestavěného stabilizátoru']])}
<p>Obě desky mají stejný čip PCA9685, zapojení autorů ale na Waveshare nepřenášejte beze změny. Výrobce u silnějších serv popisuje odstranění odporu 0R, které oddělí větev serv od Raspberry Pi, a napájení přes VIN.[8] <b>Naše poznámka:</b> bez této úpravy nepřipojujte zároveň VIN i USB-C, propojili byste dva zdroje 5 V. Zda 3 A stačí pro 12 serv roveru při jízdě v terénu, jsme neověřili. <b>Jistější je deska podle kusovníku autorů.</b></p>`, 'hat']
      },
      en: {
        t: 'Fit the servo board',
        alt: 'The servo board goes onto the Raspberry Pi, plus and GND from converter 1 go to its terminals',
        need: [['1×', 'Adafruit Servo HAT'], ['3×', 'M2.5×6']],
        do: [
          'Disconnect the battery.',
          'Feed the camera cable through the board.',
          'Screw the wires from converter 1 into the board’s terminals, plus to + and GND to GND.',
          'Press the board onto the Raspberry Pi’s pins and screw it down.'
        ],
        more: ['Do you have the Waveshare board?', `${table('Powering the servo boards', ['Power', 'Adafruit Servo HAT', 'Waveshare Servo Driver HAT'], [
          ['Servos', '5–6 V terminals, separate from the Raspberry Pi', 'its own 5 V rail, tied to the Raspberry Pi from the factory'],
          ['Input from the converter', '6.0 V, as the authors use it', 'VIN 6–12 V into the on-board regulator'],
          ['Current', 'depends on the converter', '3 A at most from the on-board regulator']])}
<p>Both boards have the same PCA9685 chip, but don’t copy the authors’ wiring onto the Waveshare unchanged. For stronger servos, its maker describes removing the 0R resistor, which separates the servo rail from the Raspberry Pi, and powering the board through VIN.[8] <b>Our note:</b> without that change, don’t connect VIN and USB-C at the same time, because you would join two 5 V supplies. We haven’t checked whether 3 A is enough for 12 servos on rough ground. <b>The board from the authors’ parts list is the safer choice.</b></p>`, 'hat']
      }
    },
    {
      id: 'servo-cables',
      stage: 'e4',
      fig: '20-plugs.svg',
      cs: {
        t: 'Zapojit 12 kabelů serv',
        alt: 'Konektor serva s černým, červeným a bílým vodičem a tři řady pinů na desce serv',
        key: ['černá: GND', 'červená: plus', 'bílá: signál'],
        need: [['12×', 'kabel serva']],
        do: [
          'Podívejte se na desce, kde je GND a kde signál.',
          'Zapojte všech 12 konektorů: černá na GND, bílá na signál.[1]',
          'Ověřte barvy i na prodlužovacích kabelech.'
        ],
        more: ['Na kterém kanálu co bude', '<p>Na pořadí kanálů nezáleží, přiřadí je skript v kroku <a href="#motors">Přiřadit motory</a>. Na otočení konektoru záleží.</p>'],
        check: ['Podvozky se volně kývou a nemají vůli.', 'U antény Wi-Fi není kovový sloupek.', 'Měnič 1 vede do desky serv, plus na +, GND na GND.', 'Všech 12 konektorů serv je otočených správně: černá na GND, bílá na signál.', 'Oba vypínače jsou vypnuté a baterie je nabitá.']
      },
      en: {
        t: 'Plug in the 12 servo cables',
        alt: 'A servo plug with black, red and white wires and the three rows of pins on the servo board',
        key: ['black: GND', 'red: plus', 'white: signal'],
        need: [['12×', 'servo cable']],
        do: [
          'Find GND and signal on the board.',
          'Plug in all 12 connectors: black to GND, white to signal.[1]',
          'Check the colours on the extension cables too.'
        ],
        more: ['Which channel is which', '<p>The channel order doesn’t matter; a script assigns it in the step <a href="#motors">Assign the motors</a>. Which way round the connector goes does matter.</p>'],
        check: ['The bogies swing freely and have no play.', 'No metal standoff by the Wi-Fi antenna.', 'Converter 1 goes to the servo board, plus to +, GND to GND.', 'All 12 servo connectors the right way round: black to GND, white to signal.', 'Both switches are off and the battery is charged.']
      }
    },
    {
      id: 'motors',
      stage: 'e5',
      fig: '01-motors',
      parts: ['exomy.alarm'],
      cs: {
        t: 'Přiřadit motory',
        alt: 'Průhledný rover s dvanácti zvýrazněnými servy a čísly pozic 1 fl až 6 rr',
        cap: 'Čísla pozic, na která se skript ptá. Horní servo natáčí, spodní pohání. Levá a pravá strana jsou z pohledu roveru.',
        need: [['1×', 'baterie'], ['1×', 'hlídač napětí'], ['', 'monitor, klávesnice, myš']],
        do: [
          'Připojte monitor. Na balanční konektor baterie dejte hlídač napětí a baterii připojte.[1]',
          'Zapněte hlavní vypínač, pak motory, a zadejte příkazy níže.',
          'Sledujte, které servo se pohnulo, a odpovězte <code>d</code> (pohon) nebo <code>s</code> (natáčení) a číslem pozice.',
          'Když se nepohne nic, zadejte <code>n</code>. Pro zopakování <code>r</code>.'
        ],
        code: `${RUN} -c\npython config_motor_pins.py`,
        warn: 'Projděte všech 16 kanálů až do konce, dřív se nic neuloží.[6]',
        more: ['Zkratky pozic', '<p>1 fl vlevo vpředu, 2 fr vpravo vpředu, 3 cl vlevo uprostřed, 4 cr vpravo uprostřed, 5 rl vlevo vzadu, 6 rr vpravo vzadu.</p>'],
        fix: [
          ['Monitor je černý.', 'HDMI musí být připojené před zapnutím.'],
          ['Motory se nehýbou.', 'Zkontrolujte vypínač motorů.[1]'],
          ['Pohne se jiné kolo, než má.', 'Spusťte znovu <code>config_motor_pins.py</code> a projděte ho celý.']
        ]
      },
      en: {
        t: 'Assign the motors',
        alt: 'A see-through rover with twelve highlighted servos and position numbers 1 fl to 6 rr',
        cap: 'The position numbers the script asks for. The upper servo steers, the lower one drives. Left and right are the rover’s own.',
        need: [['1×', 'battery'], ['1×', 'voltage alarm'], ['', 'monitor, keyboard, mouse']],
        do: [
          'Connect the monitor. Plug the voltage alarm into the battery’s balance connector and connect the battery.[1]',
          'Turn on the main switch, then the motors, and type the commands below.',
          'Watch which servo moved and answer <code>d</code> (drive) or <code>s</code> (steering) and the position number.',
          'If nothing moved, type <code>n</code>. To repeat, <code>r</code>.'
        ],
        code: `${RUN} -c\npython config_motor_pins.py`,
        warn: 'Go through all 16 channels to the end; nothing is saved before that.[6]',
        more: ['Position codes', '<p>1 fl front left, 2 fr front right, 3 cl centre left, 4 cr centre right, 5 rl rear left, 6 rr rear right.</p>'],
        fix: [
          ['The monitor stays black.', 'HDMI has to be connected before power-on.'],
          ['The motors don’t move.', 'Check the motor switch.[1]'],
          ['The wrong wheel moves.', 'Run <code>config_motor_pins.py</code> again and go through all of it.']
        ]
      }
    },
    {
      id: 'centre',
      stage: 'e5',
      fig: '21-centre',
      cs: {
        t: 'Vystředit všechna serva',
        alt: 'Rover bez kol otočený vzhůru nohama, zvýrazněná serva',
        need: [['', 'malý šroubovák']],
        do: [
          'Zůstaňte ve stejném kontejneru a rover otočte držáky kol vzhůru.',
          'Spusťte první příkaz. Servo pohonu, které se přesto točí, zastavte jeho seřizovacím šroubem.[6]',
          'Spusťte druhý. Klávesami <code>a</code> a <code>d</code> srovnejte každý držák rovně, <code>q</code> přejde na další. Vše potvrzujte Enterem.',
          'Zadejte <code>exit</code> a <code>sudo halt</code>, pak vypněte oba vypínače.'
        ],
        code: 'python config_drive_motor_neutral.py\npython config_steer_motor_neutral.py',
        more: ['Pořadí příkazů', '<p><b>Naše poznámka:</b> první příkaz spusťte hned po přiřazení motorů, bez vypnutí roveru. Skript sám nenastavuje frekvenci signálu a spoléhá na předchozí.[6]</p>'],
        fix: [['Kolo se později v klidu točí.', 'Vraťte se sem a dolaďte seřizovací šroub jeho serva pohonu.']]
      },
      en: {
        t: 'Centre all the servos',
        alt: 'The rover without wheels, turned upside down, with its servos highlighted',
        need: [['', 'small screwdriver']],
        do: [
          'Stay in the same container and turn the rover upside down.',
          'Run the first command. If a drive servo still turns, stop it with its adjustment screw.[6]',
          'Run the second. Straighten each bracket with the <code>a</code> and <code>d</code> keys; <code>q</code> moves on to the next. Press Enter after each key.',
          'Type <code>exit</code> and <code>sudo halt</code>, then turn both switches off.'
        ],
        code: 'python config_drive_motor_neutral.py\npython config_steer_motor_neutral.py',
        more: ['Order of the commands', '<p><b>Our note:</b> run the first command straight after assigning the motors, without switching the rover off. The script doesn’t set the signal frequency itself and relies on the previous one.[6]</p>'],
        fix: [['A wheel later turns at rest.', 'Come back here and trim the adjustment screw of its drive servo.']]
      }
    },
    {
      id: 'wheels',
      stage: 'e5',
      fig: '22-wheels',
      cs: {
        t: 'Nasadit kola',
        alt: 'Rover bez víka, šest kol je oranžových',
        need: [['6×', 'kolo P30'], ['6×', 'příchytka P32'], ['12×', 'M3×8'], ['6×', 'kříž a šroubek serva']],
        do: [
          'Ze serv pohonu sundejte kříže.',
          'Vložte kříž do kola, přiložte příchytku a zajistěte ji dvěma M3×8.',
          'Nasaďte kola na serva a přišroubujte je původním šroubkem. Nepřetahujte ho.',
          'Postavte rover na kola.'
        ]
      },
      en: {
        t: 'Fit the wheels',
        alt: 'The rover without its top, the six wheels in orange',
        need: [['6×', 'wheel P30'], ['6×', 'plate P32'], ['12×', 'M3×8'], ['6×', 'servo horn and screw']],
        do: [
          'Take the horns off the drive servos.',
          'Put a horn into each wheel, add the plate and fix it with two M3×8.',
          'Push the wheels onto the servos and fasten them with the original horn screws. Don’t overtighten.',
          'Stand the rover on its wheels.'
        ]
      }
    },
    {
      id: 'close',
      stage: 'e5',
      fig: '04-top',
      cs: {
        t: 'Přišroubovat víko a připojit kameru',
        alt: 'Víko se solárními panely, stožárem a hlavou se spouští shora na šasi',
        key: ['4× M3×8'],
        need: [['4×', 'M3×8'], ['1×', 'kryt konektorů P13'], ['1×', 'vrták P02']],
        do: [
          'Ověřte, že je Raspberry Pi vypnuté.',
          'Protáhněte kabel kamery stožárem do hlavy.',
          'Víko přišroubujte čtyřmi šrouby do vložek.',
          'Připojte kabel ke kameře, zasuňte kryt konektorů a vrták.'
        ],
        warn: 'Kameru připojujte jen při vypnutém Raspberry Pi, jinak ji můžete zničit.'
      },
      en: {
        t: 'Screw on the top and connect the camera',
        alt: 'The top with solar panels, mast and head being lowered onto the chassis',
        key: ['4× M3×8'],
        need: [['4×', 'M3×8'], ['1×', 'port cover P13'], ['1×', 'drill P02']],
        do: [
          'Check that the Raspberry Pi is off.',
          'Feed the camera cable through the mast into the head.',
          'Fix the top with four screws into the inserts.',
          'Connect the cable to the camera and slide in the port cover and the drill.'
        ],
        warn: 'Connect the camera only with the Raspberry Pi off, or you may destroy it.'
      }
    },
    {
      id: 'first-drive',
      stage: 'e5',
      fig: '23-drive',
      cs: {
        t: 'Poprvé se projet',
        alt: 'Hotový rover podepřený krabicí, kola jsou ve vzduchu',
        need: [['', 'krabice pod rover'], ['', 'telefon nebo počítač ve stejné síti']],
        do: [
          'Podepřete rover tak, aby měl kola ve vzduchu (naše poznámka).',
          'Zadejte první příkaz. Od teď se program spustí po každém zapnutí.',
          'Druhým příkazem zjistěte adresu roveru, je na řádku <code>wlan0</code>.',
          'V telefonu otevřete <code>http://ADRESA:8000</code> a vyzkoušejte tři režimy jízdy.'
        ],
        code: `${RUN} -a\nifconfig`,
        warn: 'Při ztrátě spojení rover zastaví až po 5 sekundách.[6] Nejezděte u schodů ani na stole a mějte na dosah vypínač motorů.',
        more: ['Režimy a gamepad', '<p>Režimy jsou Ackermann (jako auto), otáčení na místě a jízda bokem. Místo prohlížeče funguje gamepad Logitech F710: levá páčka řídí směr a rychlost, <b>A</b> Ackermann, <b>X</b> otáčení na místě, <b>Y</b> jízda bokem, <b>START</b> vypne a zapne motory.[6]</p>'],
        fix: [
          ['Motory se nehýbou.', 'Zkontrolujte vypínač motorů, na gamepadu také tlačítko START.[1,6]'],
          ['Stránka se načte, ale bez obrazu.', 'Naše poznámka: nejčastěji Camera Module 3 nebo novější systém bez staršího systému kamery, viz <a href="#prepare">první krok</a>.'],
          ['Raspberry Pi se při jízdě restartuje.', 'Naše poznámka: změřte napětí měniče 2 a ověřte <a href="#hat">oddělené napájení serv</a>.']
        ],
        check: ['Skript hlásí 12 přiřazených motorů z 12.', 'Žádné kolo se v klidu netočí a všechna míří rovně.', 'S koly ve vzduchu se všechna točí stejným směrem, když jedete vpřed.', 'Hlídač napětí je zapojený a jeho pípnutí je slyšet i za jízdy.']
      },
      en: {
        t: 'Drive for the first time',
        alt: 'The finished rover propped up on a box with its wheels in the air',
        need: [['', 'box to prop the rover on'], ['', 'phone or computer in the same network']],
        do: [
          'Prop the rover up with its wheels in the air (our note).',
          'Type the first command. From now on the program starts every time you switch on.',
          'Find the rover’s address with the second command, on the <code>wlan0</code> line.',
          'On your phone, open <code>http://ADDRESS:8000</code> and try the three driving modes.'
        ],
        code: `${RUN} -a\nifconfig`,
        warn: 'If the connection drops, the rover stops only after 5 seconds.[6] Don’t drive near stairs or on a table, and keep the motor switch within reach.',
        more: ['Modes and gamepad', '<p>The modes are Ackermann (like a car), turning on the spot and crabbing sideways. A Logitech F710 gamepad works instead of the browser: the left stick sets direction and speed, <b>A</b> is Ackermann, <b>X</b> turns on the spot, <b>Y</b> is crabbing, <b>START</b> turns the motors off and on.[6]</p>'],
        fix: [
          ['The motors don’t move.', 'Check the motor switch, and on a gamepad also the START button.[1,6]'],
          ['The page loads but shows no picture.', 'Our note: most likely a Camera Module 3, or a newer system without the legacy camera support, see the <a href="#prepare">first step</a>.'],
          ['The Raspberry Pi restarts while driving.', 'Our note: measure the voltage of converter 2 and check that the <a href="#hat">servos are powered separately</a>.']
        ],
        check: ['The script reports 12 of 12 motors assigned.', 'No wheel turns at rest and all of them point straight ahead.', 'With the wheels in the air, they all turn the same way when you drive forward.', 'The voltage alarm is plugged in and loud enough to hear while driving.']
      }
    },
    {
      id: 'simulation',
      stage: 'e6',
      pic: 'img/exomy_white.jpg',
      cs: {
        t: 'Projet se v simulaci (volitelné)',
        alt: 'Šestikolový rover ExoMy, vizualizace z CAD projektu',
        need: [['', 'prohlížeč']],
        do: [
          'Otevřete <a href="{root}sim/tasks/?id=exomy">mise s průjezdem kruhy</a>.',
          'Vyzkoušejte, jak rover zatáčí a jak se kývou podvozky.',
          'Nemusíte čekat na tisk, simulace funguje hned.'
        ],
        more: ['Simulace a skutečný rover', `${table('Simulace a skutečný rover', ['Téma', 'V simulaci', 'Na skutečném roveru'], [
          ['Podvozky', 'Model z CAD autorů, tři ramena se volně kývou.', 'Vůli nastavujete čepem M5×30.'],
          ['Jízda', 'Mise ve fyzikální simulaci.', 'Tři režimy jízdy z prohlížeče nebo gamepadu.'],
          ['Kalibrace a zapojení', 'V simulaci nejsou.', 'Etapy Elektronika na stole, Zapojení a Kalibrace.']])}
<p class="src">Rychlost a tření v simulaci jsou přibližné a na skutečném roveru jsme je neměřili.</p>`]
      },
      en: {
        t: 'Drive in the simulation (optional)',
        alt: 'The ExoMy six-wheel rover, rendered from the CAD project',
        need: [['', 'web browser']],
        do: [
          'Open the <a href="{root}sim/tasks/?id=exomy&amp;lang=en">missions through rings</a>.',
          'Try how the rover steers and how its bogies swing.',
          'You don’t have to wait for the prints; the simulation works right away.'
        ],
        more: ['Simulation and the real rover', `${table('Simulation and the real rover', ['Topic', 'In the simulation', 'On the real rover'], [
          ['Bogies', 'A model from the authors’ CAD with three freely swinging arms.', 'You set the play with the M5×30 pivot screw.'],
          ['Driving', 'Missions in a physics simulation.', 'Three driving modes from a browser or a gamepad.'],
          ['Calibration and wiring', 'Not in the simulation.', 'Stages Bench electronics, Wiring and Calibration.']])}
<p class="src">Speed and friction in the simulation are approximate; we haven’t measured them on a real rover.</p>`]
      }
    }
  ],
  trouble: {
    cs: `<ul>
<li class="fix"><b>Nic se nezapne.</b> Zkontrolujte nabití baterie, konektor XT60 a <a href="#harness">vypínač 1</a>.</li>
<li class="fix"><b>Monitor je černý.</b> HDMI musí být připojené před zapnutím.</li>
<li class="fix"><b>Raspberry Pi se při jízdě restartuje.</b> Změřte napětí měniče 2 a ověřte <a href="#hat">oddělené napájení serv</a> (naše poznámka).</li>
<li class="fix"><b>Slabá nebo žádná Wi-Fi.</b> Nejčastěji <a href="#pi">kovový sloupek u antény</a>.</li>
<li class="fix"><b>Kolo se v klidu točí.</b> Dolaďte <a href="#centre">seřizovací šroub serva pohonu</a>.</li>
<li class="fix"><b>Sestavení kontejneru skončí chybou.</b> Ověřte <a href="#card">verzi systému</a>; software autorů je z roku 2021.</li>
</ul>
<p>Další potíže řeší stránka <a href="${WIKI}/Common-Problems">Common Problems</a> a <a href="https://discord.gg/gZk62gg">Discord projektu</a>.</p>`,
    en: `<ul>
<li class="fix"><b>Nothing turns on.</b> Check the battery charge, the XT60 connector and <a href="#harness">switch 1</a>.</li>
<li class="fix"><b>The monitor stays black.</b> HDMI has to be connected before power-on.</li>
<li class="fix"><b>The Raspberry Pi restarts while driving.</b> Measure the voltage of converter 2 and check that the <a href="#hat">servos are powered separately</a> (our note).</li>
<li class="fix"><b>Weak or no Wi-Fi.</b> Usually <a href="#pi">a metal standoff by the antenna</a>.</li>
<li class="fix"><b>A wheel turns at rest.</b> Trim <a href="#centre">the drive servo’s adjustment screw</a>.</li>
<li class="fix"><b>Building the container fails.</b> Check the <a href="#card">system version</a>; the authors’ software dates from 2021.</li>
</ul>
<p>For more, see the <a href="${WIKI}/Common-Problems">Common Problems</a> page and the <a href="https://discord.gg/gZk62gg">project’s Discord</a>.</p>`
  },
  about: {
    cs: `<p>ExoMy je šestikolový rover podle mise ExoMars. Každé kolo se samo pohání i natáčí, proto je v něm 12 serv. Kola nesou tři volně výkyvná ramena (podvozky), dvě po stranách a jedno vzadu.</p>
<p><b>Pořadí</b> sleduje wiki: elektronika a software se zkoušejí na stole, ještě než cokoli přišroubujete, a kola se nasazují až po kalibraci.[1]</p>
<p><b>Odkud návod je.</b> Postup, šrouby a příkazy přebíráme z <a href="${WIKI}">wiki autorů</a> (ESA Planetary Robotics Lab), z kusovníků vydání 1.0.2 a z <a href="https://github.com/esa-prl/ExoMy_Software">jejich softwaru</a> (stav k 26. 12. 2026). Co v těchto zdrojích není, označujeme <b>naše poznámka</b>. Když se návod a wiki liší a rozdíl nevysvětlujeme, platí wiki.</p>
<p><b>Časy</b> jsou náš odhad. Autoři uvádějí dva až tři týdny od začátku do konce: tisk asi dva týdny na jedné tiskárně, elektroniku půl dne a montáž jeden až dva dny. Cenu udávají 250 až 500 € podle toho, co už máte doma.[1]</p>`,
    en: `<p>ExoMy is a six-wheel rover modelled on the ExoMars mission. Each wheel both drives and steers, which is why it needs 12 servos. The wheels sit on three freely pivoting arms (bogies), one on each side and one at the back.</p>
<p><b>The order</b> follows the wiki: electronics and software are tested on the bench before anything is screwed together, and the wheels go on only after calibration.[1]</p>
<p><b>Where the guide comes from.</b> Steps, screws and commands come from the <a href="${WIKI}">authors’ wiki</a> (ESA Planetary Robotics Lab), the parts lists of release 1.0.2 and <a href="https://github.com/esa-prl/ExoMy_Software">their software</a> (as of 26 Dec 2026). Anything not in those sources is marked <b>our note</b>. Where the guide and the wiki differ and we don’t explain why, the wiki wins.</p>
<p><b>Times</b> are our estimate. The authors say two to three weeks from start to finish: about two weeks of printing on a single printer, half a day for the electronics and one to two days for assembly. They put the cost at €250 to €500, depending on what you already own.[1]</p>`
  },
  sources: {
    cs: `<ol>
<li>ESA Planetary Robotics Lab: <a href="https://github.com/esa-prl/ExoMy/wiki">ExoMy wiki</a>, stránky Getting Started, Chassis, Bogie, Head a Top Assembly, Final Integration, FAQ a Common Problems. Ověřeno 26. 12. 2026.</li>
<li>ExoMy wiki: <a href="https://github.com/esa-prl/ExoMy/wiki/Electronics">Electronics</a> a <a href="https://github.com/esa-prl/ExoMy/wiki/v1.0.2/Electrical_Drawings/ExoMy_bb.pdf">schéma zapojení 1.0.2</a>. Ověřeno 26. 12. 2026.</li>
<li>ExoMy wiki: <a href="https://github.com/esa-prl/ExoMy/wiki/3D-Printing">3D Printing</a>. Ověřeno 26. 12. 2026.</li>
<li>ExoMy wiki: <a href="https://github.com/esa-prl/ExoMy/wiki/Software-Instructions">Software Instructions</a> a <a href="https://github.com/esa-prl/ExoMy/wiki/Operation-Instructions">Operation Instructions</a>. Ověřeno 26. 12. 2026.</li>
<li>ExoMy, vydání 1.0.2: kusovníky skupin a <a href="https://github.com/esa-prl/ExoMy/releases">soubory k tisku</a> (AI_*_BoM, PI_ExoMy_All_Parts_BoM, MI_Print_Settings). Ověřeno 26. 12. 2026.</li>
<li>Zdrojový kód <a href="https://github.com/esa-prl/ExoMy_Software">ExoMy_Software</a>: Dockerfile, run_exomy.sh, skripty config_*.py, motor_node.py a joystick_parser_node.py. Poslední změna 26. 1. 2021, ověřeno 26. 12. 2026.</li>
<li>Raspberry Pi: <a href="https://www.raspberrypi.com/documentation/computers/camera_software.html">Camera software</a> a <a href="https://pip-assets.raspberrypi.com/categories/1261-transitioning/documents/RP-006519-WP-1-Transitioning%20from%20Bullseye%20to%20Bookworm.pdf">Transitioning from Bullseye to Bookworm</a>. Ověřeno 26. 12. 2026.</li>
<li>Waveshare: <a href="https://www.waveshare.com/wiki/Servo_Driver_HAT">Servo Driver HAT</a>. Ověřeno 26. 12. 2026.</li>
<li>Docker: <a href="https://docs.docker.com/engine/install/raspberry-pi-os/">Install on Raspberry Pi OS (32-bit)</a>. Ověřeno 26. 12. 2026.</li>
<li>Canonical: <a href="https://ubuntu.com/blog/ros-foxy-ros-melodic-eol">konec podpory ROS Melodic</a>. Ověřeno 26. 12. 2026.</li>
<li>Parallax: dokumentace serv 900-00005 a 900-00008 ve složce <a href="https://github.com/esa-prl/ExoMy/tree/master/Datasheets">Datasheets</a> projektu. Ověřeno 26. 12. 2026.</li>
<li>Adafruit: <a href="https://www.adafruit.com/product/2327">16-Channel PWM / Servo HAT, produkt 2327</a>. Ověřeno 26. 12. 2026.</li>
</ol>
<p>Vizualizace kroků vycházejí z CAD modelu ExoMy (ESA Planetary Robotics Lab), jsou upravené a stejně jako model mají licenci GPL-3.0, viz <a href="{root}img/assembly/exomy/NOTICE.txt">NOTICE</a>. printedrobotics.cz není s projektem ani s ESA spojený.</p>`,
    en: `<ol>
<li>ESA Planetary Robotics Lab: <a href="https://github.com/esa-prl/ExoMy/wiki">ExoMy wiki</a>, pages Getting Started, Chassis, Bogie, Head and Top Assembly, Final Integration, FAQ and Common Problems. Checked 26 Dec 2026.</li>
<li>ExoMy wiki: <a href="https://github.com/esa-prl/ExoMy/wiki/Electronics">Electronics</a> and the <a href="https://github.com/esa-prl/ExoMy/wiki/v1.0.2/Electrical_Drawings/ExoMy_bb.pdf">wiring diagram 1.0.2</a>. Checked 26 Dec 2026.</li>
<li>ExoMy wiki: <a href="https://github.com/esa-prl/ExoMy/wiki/3D-Printing">3D Printing</a>. Checked 26 Dec 2026.</li>
<li>ExoMy wiki: <a href="https://github.com/esa-prl/ExoMy/wiki/Software-Instructions">Software Instructions</a> and <a href="https://github.com/esa-prl/ExoMy/wiki/Operation-Instructions">Operation Instructions</a>. Checked 26 Dec 2026.</li>
<li>ExoMy release 1.0.2: group parts lists and <a href="https://github.com/esa-prl/ExoMy/releases">print files</a> (AI_*_BoM, PI_ExoMy_All_Parts_BoM, MI_Print_Settings). Checked 26 Dec 2026.</li>
<li><a href="https://github.com/esa-prl/ExoMy_Software">ExoMy_Software</a> source code: Dockerfile, run_exomy.sh, the config_*.py scripts, motor_node.py and joystick_parser_node.py. Last changed 26 Jan 2021, checked 26 Dec 2026.</li>
<li>Raspberry Pi: <a href="https://www.raspberrypi.com/documentation/computers/camera_software.html">Camera software</a> and <a href="https://pip-assets.raspberrypi.com/categories/1261-transitioning/documents/RP-006519-WP-1-Transitioning%20from%20Bullseye%20to%20Bookworm.pdf">Transitioning from Bullseye to Bookworm</a>. Checked 26 Dec 2026.</li>
<li>Waveshare: <a href="https://www.waveshare.com/wiki/Servo_Driver_HAT">Servo Driver HAT</a>. Checked 26 Dec 2026.</li>
<li>Docker: <a href="https://docs.docker.com/engine/install/raspberry-pi-os/">Install on Raspberry Pi OS (32-bit)</a>. Checked 26 Dec 2026.</li>
<li>Canonical: <a href="https://ubuntu.com/blog/ros-foxy-ros-melodic-eol">ROS Melodic end of life</a>. Checked 26 Dec 2026.</li>
<li>Parallax: documentation of servos 900-00005 and 900-00008 in the project’s <a href="https://github.com/esa-prl/ExoMy/tree/master/Datasheets">Datasheets</a> folder. Checked 26 Dec 2026.</li>
<li>Adafruit: <a href="https://www.adafruit.com/product/2327">16-Channel PWM / Servo HAT, product 2327</a>. Checked 26 Dec 2026.</li>
</ol>
<p>The step renders are made from the ExoMy CAD model (ESA Planetary Robotics Lab), modified, and carry the same GPL-3.0 licence as the model, see <a href="{root}img/assembly/exomy/NOTICE.txt">NOTICE</a>. printedrobotics.cz is not affiliated with the project or with ESA.</p>`
  }
};
