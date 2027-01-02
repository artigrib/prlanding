// Otto DIY build guide, one step per screen, both languages. Rendered by tools/guides/steps.mjs (step format: see
// tools/guides/openflexure.mjs); checked by tests/guide-otto.test.mjs. [n] = link to source n.
// Steps, screws and wiring: the authors' manual V04 (source 1). What we added is marked "our note".
// Pictures: tools/render-kit/otto-steps.mjs, drawn from the same manual (img/assembly/otto/NOTICE.txt).
const REPO = 'https://github.com/makezonefablab/OttoDIY';
const PIN = '34bdbaafc3e2b33659bed06a2583d0872da2bd69/OTTO_V02_BOM_STP_STL';
const printFiles = [
  ['1×', 'OTTO_head_v3.stl'], ['1×', 'OTTO_body_v3.stl'],
  ['1×', 'OTTO_footL_v3.stl'], ['1×', 'OTTO_footR_v3.stl'], ['2×', 'OTTO_leg_v4.stl']
].map(([qty, file]) => [qty, `<a href="https://raw.githubusercontent.com/makezonefablab/OttoDIY/${PIN}/${file}">${file}</a>`]);

const table = (label, head, rows) => `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="${label}"><table class="doc-t">
<thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([h, ...r]) => `<tr><th scope="row">${h}</th>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>`;

const wiring = {
  cs: () => {
    const same = 'V a G téhož konektoru', S = (n) => `S konektoru <b>${n}</b>`;
    return `<p>Každý konektor na shieldu má tři piny: <b>G</b> (zem), <b>V</b> (napájení) a <b>S</b> (signál).</p>
${table('Tabulka zapojení', ['Díl', 'Signál', 'Napájení'], [['Servo levé nohy', S(2), same], ['Servo pravé nohy', S(3), same], ['Servo levého chodidla', S(4), same], ['Servo pravého chodidla', S(5), same],
    ['Senzor, Trig', S(8), 'Vcc na kterékoli volné V'], ['Senzor, Echo', S(9), 'Gnd na kterékoli volné G'], ['Bzučák, vývod +', S(10) + ' přes rezistor 150 Ω', 'druhý vývod na kterékoli volné G']])}
<figure class="doc-fig"><img src="{root}img/assembly/otto/05-wiring.webp" alt="Celá kresba zapojení: serva na konektorech 2 až 5, senzor na 8 a 9, bzučák na 10, držák baterií na Gnd a Vin" width="1200" height="1624" loading="lazy"><figcaption>Celé zapojení. Rezistor jsme přidali my, na této kresbě není.</figcaption></figure>`;
  },
  en: () => {
    const same = 'V and G of the same header', S = (n) => `S of header <b>${n}</b>`;
    return `<p>Each header on the shield has three pins: <b>G</b> (ground), <b>V</b> (power) and <b>S</b> (signal).</p>
${table('Wiring table', ['Part', 'Signal', 'Power'], [['Left leg servo', S(2), same], ['Right leg servo', S(3), same], ['Left foot servo', S(4), same], ['Right foot servo', S(5), same],
    ['Sensor, Trig', S(8), 'Vcc to any free V'], ['Sensor, Echo', S(9), 'Gnd to any free G'], ['Buzzer, + leg', S(10) + ' through the 150 Ω resistor', 'other leg to any free G']])}
<figure class="doc-fig"><img src="{root}img/assembly/otto/05-wiring.webp" alt="The whole wiring drawing: servos on headers 2 to 5, sensor on 8 and 9, buzzer on 10, battery holder on Gnd and Vin" width="1200" height="1624" loading="lazy"><figcaption>The whole wiring. The resistor is our addition and is not in this drawing.</figcaption></figure>`;
  }
};

export default {
  robot: 'otto',
  forms: true,   // a question form and a "built it" screen on the guide page
  // one line for the kit page, next to the hours
  skill: { cs: 'páječka jen pro napájení z baterií', en: 'soldering iron only for battery power' },
  figs: 'img/assembly/otto/',
  authors: `${REPO}/blob/${PIN}/OTTO_InstructionsManual_V04_arduino.pdf`,
  meta: {
    cs: {
      title: 'Sestavení Otto DIY krok za krokem (koncept)',
      description: 'Stavba malého chodícího robota Otto DIY: tisk, vystředění serv, zapojení a první kroky. Koncept návodu podle manuálu autorů.',
      ogTitle: 'Sestavení Otto DIY krok za krokem',
      ogDesc: 'Od vytištěných dílů po první kroky, s kresbou z manuálu autorů u každého kroku, tabulkou zapojení a řešením potíží. Koncept: podle návodu zatím nikdo robota nepostavil.',
      h: 'Sestavení Otto DIY',
      crumb: [['Návody', 'navody']],
      imageAlt: 'Malý chodící robot Otto DIY, render z modelu projektu'
    },
    en: {
      title: 'Otto DIY assembly guide, step by step (draft)',
      description: 'Build the small walking robot Otto DIY: printing, centring the servos, wiring and first steps. A draft guide based on the authors’ manual.',
      ogTitle: 'Otto DIY assembly, step by step',
      ogDesc: 'From printed parts to the first steps, with a drawing from the authors’ manual for every step, a wiring table and fixes. Draft: nobody has built the robot with this guide yet.',
      h: 'Otto DIY assembly',
      crumb: [['Guides', 'navody']],
      imageAlt: 'The small walking robot Otto DIY, rendered from its model'
    }
  },
  image: 'img/otto_white.jpg',
  date: '2026-12-26',
  modified: '2027-01-02',
  alias: {
    cs: { prehled: 'about', dily: 'prepare', zdroje: 'sources', zapojeni: 'wiring', 'pin-10': 'buzzer-pin' },
    en: { overview: 'about', parts: 'prepare', 'pin-10': 'buzzer-pin' }
  },
  cs: {
    name: 'Otto DIY',
    h1: 'Sestavení Otto DIY krok za krokem',
    note: '<b>Tohle je koncept.</b> Podle návodu zatím nikdo robota nepostavil. Vychází z <a href="{authors}">manuálu autorů</a>.',
    figNote: 'Kresby: manuál <a href="https://www.ottodiy.com">Otto DIY</a>, CC BY-SA 4.0, upravené.'
  },
  en: {
    name: 'Otto DIY',
    h1: 'Otto DIY assembly, step by step',
    note: '<b>This is a draft.</b> Nobody has built the robot with this guide yet. It is based on the <a href="{authors}">authors’ manual</a>.',
    figNote: 'Drawings: <a href="https://www.ottodiy.com">Otto DIY</a> manual, CC BY-SA 4.0, modified.'
  },
  stages: [
    { id: 'e1', cs: ['Díly a tisk', 'snadné'], en: ['Parts and printing', 'easy'] },
    { id: 'e2', cs: ['Serva a nohy', 'střední'], en: ['Servos and legs', 'medium'] },
    { id: 'e3', cs: ['Hlava a zapojení', 'střední'], en: ['Head and wiring', 'medium'] },
    { id: 'e4', cs: ['První kroky', 'snadné'], en: ['First steps', 'easy'] }
  ],
  steps: [
    {
      id: 'prepare',
      stage: 'e1',
      fig: '01-parts',
      cs: {
        t: 'Připravit nářadí a díly',
        alt: 'Všechny díly Otta: kabely, šroubovák, USB kabel, hlava, senzor, shield, Nano, bzučák, držák baterií, čtyři serva, tělo, nohy, chodidla a šroubky',
        cap: 'Na kresbě chybí sedmý propojovací kabel a rezistor 150 Ω.',
        need: [['', 'malý křížový šroubovák'], ['', 'nůž na začištění'], ['', 'datový kabel mini USB k Nanu'], ['', 'izolační páska a fix']],
        do: [
          'Projděte <a href="{root}plan/otto/">nákupní seznam</a>. Vyberte Nano s připájenými piny; připojuje se kabelem mini USB.',
          'Najděte v sáčcích serv 4 krátké šroubky (#3) a 8 špičatých (#5).[1]',
          'Připravte si <b>pasivní</b> bzučák a rezistor 150 Ω.',
          'Odpočítejte <b>7 kabelů samice–samice</b> (zdířka na obou koncích). Čtyři jsou pro oči a tři pro bzučák s rezistorem.',
          'Jen pro napájení z baterií přidejte držák 4× AA (2×2 nad sebou), čtyři alkalické články AA, páječku a pájku.'
        ],
        more: ['Díly a nářadí podrobně', `<ul>
<li>6 vytištěných dílů: hlava, tělo, 2 nohy, levé a pravé chodidlo.</li>
<li>4 mikroserva SG90, nebo MG90S s plastovými převody. Plastové páčky serv manuál nepoužívá.</li>
<li>Arduino Nano s připájenými piny a Nano I/O shield.</li>
<li>Datový kabel mini USB k Nanu. Ten z našeho plánu měří 30 cm.</li>
<li>Ultrazvukový senzor HC-SR04 (oči) a pasivní bzučák 5 V.</li>
<li>7 propojovacích kabelů samice–samice. K šesti z manuálu jsme kvůli rezistoru přidali sedmý.</li>
<li>Jen pro napájení z baterií potřebujete držák 4× AA s články nad sebou 2×2, 4 alkalické články AA, páječku a pájku.</li>
</ul>
<p><b>Naše poznámka k bzučáku.</b> Aktivní bzučák má vlastní generátor a vydává jeden tón. Knihovna Otta hraje melodie změnou frekvence, proto potřebujete pasivní.[3] Ten z našeho plánu může odebírat až 60 mA,[6] pin Nana má ale limit 40 mA.[5] Rezistor udrží proud pod tímto limitem.</p>`]
      },
      en: {
        t: 'Get the tools and parts ready',
        alt: 'All of Otto’s parts: wires, screwdriver, USB cable, head, sensor, shield, Nano, buzzer, battery holder, four servos, body, legs, feet and screws',
        cap: 'The drawing leaves out the seventh jumper wire and the 150 Ω resistor.',
        need: [['', 'small Phillips screwdriver'], ['', 'hobby knife'], ['', 'mini USB data cable for the Nano'], ['', 'electrical tape and a marker']],
        do: [
          'Go through the <a href="{root}en/plan/otto/">shopping list</a>. Choose the Nano with the pins already soldered on; it takes a mini USB cable.',
          'Find 4 short screws (#3) and 8 pointed ones (#5) in the servo bags.[1]',
          'Set out a <b>passive</b> buzzer and a 150 Ω resistor.',
          'Count out <b>7 female-to-female jumper wires</b> (a socket at each end). Four are for the eyes and three for the buzzer and resistor.',
          'For battery power only, add a stacked 4× AA holder (2×2), four alkaline AA cells, a soldering iron and solder.'
        ],
        more: ['Parts and tools in detail', `<ul>
<li>6 printed parts: head, body, 2 legs, left foot, right foot.</li>
<li>4 micro servos SG90, or MG90S with plastic gears. The manual does not use the plastic servo horns.</li>
<li>Arduino Nano with soldered pins and a Nano I/O shield.</li>
<li>A mini USB data cable for the Nano. The one in our plan is 30 cm long.</li>
<li>HC-SR04 ultrasonic sensor (the eyes) and a passive 5 V buzzer.</li>
<li>7 female-to-female jumper wires. We added a seventh wire to the six in the manual for the resistor.</li>
<li>For battery power only, you need a 4× AA holder with the cells stacked 2×2, 4 alkaline AA cells, a soldering iron and solder.</li>
</ul>
<p><b>Our note on the buzzer.</b> An active buzzer has its own oscillator and gives one tone. Otto’s library plays melodies by changing the frequency, so you need a passive one.[3] The one in our plan can draw up to 60 mA,[6] while a Nano pin is rated for 40 mA.[5] The resistor keeps the current below that limit.</p>`]
      }
    },
    {
      id: 'print',
      stage: 'e1',
      fig: '02-print',
      parts: ['otto.printed'],
      cs: {
        t: 'Stáhnout pět souborů a vytisknout šest dílů',
        alt: 'Šest tištěných dílů: hlava, tělo, dvě stejné nohy a dvě zrcadlově obrácená chodidla',
        cap: 'Hlava, tělo, dvě stejné nohy, levé a pravé chodidlo.',
        need: [...printFiles, ['≈ 100 g', 'PLA']],
        do: [
          'Stáhněte všech pět souborů výše, každý jednou. Ve složce projektu jsou i starší verze.',
          'V programu pro přípravu tisku nastavte u nohy (OTTO_leg_v4.stl) 2 kusy a u ostatních dílů po jednom.',
          'Při objednávce tisku pošlete všech pět souborů a uveďte stejné počty kusů.',
          'Nastavte vrstvu 0,15 mm, výplň 20 %, žádné podpory ani raft.[2] Vytiskněte všech šest dílů.',
          'Začistěte místa, kam přijdou serva. Řežte směrem od ruky.'
        ],
        more: ['Velikost podložky', '<p>Všech šest dílů se najednou vejde na podložku 14 × 14 cm.[2] Největší díl, tělo, má 67 × 67 × 38 mm.</p>'],
        fix: [
          ['Servo nejde dovnitř.', 'Seřezávejte hrany výtisku po troškách nožem a zkoušejte znovu. Netlačte na hřídel serva.'],
          ['Nemáte tiskárnu.', 'Díly vytiskne tisková služba, možnosti ukazuje <a href="{root}plan/otto/">nákupní seznam</a>. My díly netiskneme ani neprodáváme.']
        ],
        check: ['Vytištěné je levé i pravé chodidlo; jsou zrcadlově obrácená.', 'Servo jde do každého chodidla i nohy zasunout bez násilí.', 'Otvory pro hřídele serv jsou čisté.']
      },
      en: {
        t: 'Download five files and print six parts',
        alt: 'The six printed parts: head, body, two identical legs and two mirror-image feet',
        cap: 'Head, body, two identical legs, left and right foot.',
        need: [...printFiles, ['≈ 100 g', 'PLA']],
        do: [
          'Download each file above once. The project folder also contains older versions.',
          'In your printing software, set the quantity to 2 for the leg and 1 for each other part.',
          'If you use a print service, upload all five files and specify the same quantities.',
          'Set 0.15 mm layers, 20% infill, no supports and no raft.[2] Print all six pieces.',
          'Clean the spots where the servos sit. Cut away from your hand.'
        ],
        more: ['Print bed size', '<p>All six pieces fit on a 14 × 14 cm bed at once.[2] The largest part, the body, measures 67 × 67 × 38 mm.</p>'],
        fix: [
          ['The servo won’t go in.', 'Trim the printed edges a little at a time with a knife and try again. Never push on the servo shaft.'],
          ['No printer.', 'A print service can make the parts; the <a href="{root}en/plan/otto/">shopping list</a> shows options. We don’t print or sell parts.']
        ],
        check: ['Left and right foot are both printed; they are mirror images.', 'A servo slides into each foot and each leg without force.', 'The holes for the servo shafts are clean.']
      }
    },
    {
      id: 'nano',
      stage: 'e2',
      fig: '03-nano',
      parts: ['otto.nano', 'otto.shield', 'otto.usb'],
      cs: {
        t: 'Připravit Nano a počítač',
        alt: 'Arduino Nano se zasouvá shora do shieldu',
        need: [['1×', 'Arduino Nano'], ['1×', 'Nano I/O shield'], ['1×', 'kabel mini USB']],
        do: [
          'Nainstalujte <a href="https://www.arduino.cc/en/software">Arduino IDE</a>.',
          'Zasuňte Nano do shieldu. Popisky pinů na obou deskách musí souhlasit.',
          'Připojte Nano k počítači kabelem mini USB.',
          'V nabídce Nástroje → Deska (Tools → Board) zvolte Arduino AVR Boards → <b>Arduino Nano</b>.',
          'V Nástrojích (Tools) vyberte Processor → <b>ATmega328P</b>. Pod položkou Port zvolte port, který se objevil po připojení.'
        ],
        fix: [
          ['Nahrání programu se nepovede.', 'Zkuste Processor → <b>ATmega328P (Old Bootloader)</b>.[4]'],
          ['Neobjeví se žádný port.', 'Zkuste jiný kabel mini USB, některé umí jen nabíjet. Klony s čipem CH340 můžou potřebovat ovladač od výrobce čipu, WCH.']
        ]
      },
      en: {
        t: 'Set up the Nano and the computer',
        alt: 'The Arduino Nano goes into the shield from above',
        need: [['1×', 'Arduino Nano'], ['1×', 'Nano I/O shield'], ['1×', 'mini USB cable']],
        do: [
          'Install the <a href="https://www.arduino.cc/en/software">Arduino IDE</a>.',
          'Push the Nano into the shield. The pin labels on the two boards must match.',
          'Connect the Nano to the computer with the mini USB cable.',
          'In Tools → Board → Arduino AVR Boards, choose <b>Arduino Nano</b>.',
          'Choose Tools → Processor → <b>ATmega328P</b>. Under Tools → Port, select the port that appeared when you plugged it in.'
        ],
        fix: [
          ['The upload fails.', 'Try Processor → <b>ATmega328P (Old Bootloader)</b>.[4]'],
          ['No port appears.', 'Try another mini USB cable, some only charge. Clone boards with a CH340 chip may need a driver from its maker, WCH.']
        ]
      }
    },
    {
      id: 'centre',
      stage: 'e2',
      fig: '04-centre',
      parts: ['otto.servo'],
      cs: {
        t: 'Vystředit serva',
        alt: 'Servo připojené na konektor 2 shieldu, ostatní konektory jsou volné',
        cap: 'Serva připojujte po jednom, vždy na konektor 2.',
        need: [['4×', 'servo']],
        do: [
          'Odpojte USB. Na konektor <b>2</b> připojte jedno servo. Hnědý vodič patří na G (zem), červený na V (napájení), oranžový na S (signál).',
          'Připojte USB. V Arduino IDE zvolte Soubor → Nový projekt (File → New Sketch). Celý obsah nahraďte kódem níže.',
          'Klikněte na Nahrát (Upload, šipka doprava). Počkejte na dokončení nahrávání a vystředění serva.',
          'Odpojte USB, vyměňte servo a připojte USB. Program se spustí sám. Takto vystřeďte zbývající tři serva.',
          'Po čtvrtém servu odpojte USB i servo.'
        ],
        code: `#include &lt;Servo.h&gt;
Servo s;
void setup() {
  s.attach(2);
  s.write(90);
}
void loop() {}`,
        warn: 'Hřídelí neotáčejte, dokud na ni nenasadíte díl.',
        more: ['Proč serva středit', '<p>Každý kloub se musí ze střední polohy otočit o 90° na obě strany. Manuál to chce ověřit u každého kloubu.[1] Když to vynecháte, bude Otto stát křivě a nohu budete rozebírat. <b>Naše poznámka:</b> nejjistější je nechat serva vystředit Arduinem ještě před montáží.</p>'],
        fix: [['Servo bzučí nebo se zahřívá.', 'Něco ho blokuje. Odpojte ho a hledejte skřípnutý kabel nebo příliš těsný výtisk.']]
      },
      en: {
        t: 'Centre the servos',
        alt: 'A servo connected to header 2 of the shield, the other headers are free',
        cap: 'Connect the servos one at a time, always to header 2.',
        need: [['4×', 'servo']],
        do: [
          'Unplug USB. Connect one servo to header <b>2</b>. Brown goes to G (ground), red to V (power), orange to S (signal).',
          'Reconnect USB. In the Arduino IDE, choose File → New Sketch. Replace all the starter code with the code below.',
          'Click the right arrow (Upload). Wait for the upload to finish and the servo to centre.',
          'For each remaining servo, unplug USB, swap servos and reconnect USB. The sketch runs automatically.',
          'After the fourth, unplug USB and disconnect the servo.'
        ],
        code: `#include &lt;Servo.h&gt;
Servo s;
void setup() {
  s.attach(2);
  s.write(90);
}
void loop() {}`,
        warn: 'Keep each shaft centred until you fit the part.',
        more: ['Why centre the servos', '<p>Every joint must be able to turn 90° to both sides from its middle position. The manual asks you to check this at every joint.[1] If you skip it, Otto will stand crooked and you will have to take the leg apart. <b>Our note:</b> the surest way is to let the Arduino centre the servos before you fit them.</p>'],
        fix: [['The servo hums or gets hot.', 'Something blocks it. Unplug it and check for a pinched cable or a tight print.']]
      }
    },
    {
      id: 'feet',
      stage: 'e2',
      fig: '05-feet',
      cs: {
        t: 'Servo do každého chodidla',
        alt: 'Servo se spustí do chodidla, posune ke stěně, přišroubuje krátkým šroubkem a musí se naklonit o 90 stupňů na obě strany',
        key: ['spustit', 'posunout', 'přišroubovat', 'vyzkoušet'],
        need: [['2×', 'chodidlo'], ['2×', 'servo'], ['2×', 'krátký šroubek (#3)']],
        do: [
          'Spusťte servo do chodidla.',
          'Posuňte ho do strany, až hřídel zapadne do otvoru ve stěně.',
          'Se servem svisle zašroubujte krátký šroubek skrz stěnu do hřídele.',
          'Servo nechte odpojené. Teď ho pomalu nakloňte o 90° na každou stranu a zpět do středu. Při odporu přestaňte, nic nepřetlačujte.',
          'Stejně sestavte druhé chodidlo, je zrcadlově obrácené.'
        ],
        fix: [
          ['Kloub se na jednu stranu otočí méně.', 'Servo nebylo vystředěné. Vyšroubujte krátký šroubek, díl sundejte z hřídele, <a href="#centre">servo vystřeďte</a> a nasaďte znovu.'],
          ['Chodidlo je o pár stupňů vedle.', 'To je normální, hřídel má zuby. Vyberte nejbližší zub a zbytek dolaďte v kroku <a href="#trim">Doladit serva</a>.']
        ]
      },
      en: {
        t: 'Fit a servo into each foot',
        alt: 'The servo is lowered into the foot, pushed to the wall, fixed with a short screw and must tilt 90 degrees both ways',
        key: ['lower', 'push', 'screw', 'test'],
        need: [['2×', 'foot'], ['2×', 'servo'], ['2×', 'short screw (#3)']],
        do: [
          'Lower a servo into the foot.',
          'Push it sideways until its shaft sits in the hole in the wall.',
          'With the servo upright, drive a short screw through the wall into the shaft.',
          'Now, with the servo unplugged, slowly tilt its case 90° each way and back to centre. Stop if it resists. Never force it.',
          'Do the same with the other foot, which is a mirror image.'
        ],
        fix: [
          ['The joint turns less to one side.', 'The servo wasn’t centred. Take out the short screw, pull the part off the shaft, <a href="#centre">centre the servo</a> and fit it again.'],
          ['The foot sits a few degrees off.', 'That is normal, the shaft has teeth. Pick the nearest tooth and trim the rest in the step <a href="#trim">Trim the servos</a>.']
        ]
      }
    },
    {
      id: 'body',
      stage: 'e2',
      fig: '06-body',
      cs: {
        t: 'Dvě serva do těla',
        alt: 'Dvě serva se vkládají do těla hřídelemi dolů a drží je čtyři špičaté šroubky',
        key: ['vložit', 'přišroubovat'],
        need: [['1×', 'tělo'], ['2×', 'servo'], ['4×', 'špičatý šroubek (#5)']],
        do: [
          'Otočte serva hřídelemi dolů.',
          'Vložte je do těla tak, aby hřídele prošly otvory ve dně.',
          'Každé servo připevněte dvěma špičatými šroubky.'
        ]
      },
      en: {
        t: 'Fit two servos into the body',
        alt: 'Two servos go into the body with the shafts down and are held by four pointed screws',
        key: ['insert', 'screw'],
        need: [['1×', 'body'], ['2×', 'servo'], ['4×', 'pointed screw (#5)']],
        do: [
          'Turn the servos so the shafts point down.',
          'Put them into the body with the shafts through the holes in the bottom.',
          'Fix each servo with two pointed screws.'
        ]
      }
    },
    {
      id: 'legs',
      stage: 'e2',
      fig: '07-legs',
      cs: {
        t: 'Nasadit nohy',
        alt: 'Šipky u nasazených nohou ukazují otočení o 90 stupňů na každou stranu. Na druhém obrázku se nohy připevní krátkými šroubky.',
        key: ['nasadit a vyzkoušet', 'přišroubovat'],
        need: [['2×', 'noha'], ['2×', 'krátký šroubek (#3)']],
        do: [
          'Otočte tělo dnem vzhůru.',
          'Nasaďte nohy na hřídele, rovnoběžně s boky těla.',
          'Serva nechte odpojená. Každou nohu pomalu otočte o 90° na každou stranu a vraťte ji do středu. Při odporu přestaňte, nic nepřetlačujte.',
          'Až obě nohy projdou zkouškou, zašroubujte zevnitř každé nohy do hřídele krátký šroubek.'
        ],
        fix: [
          ['Noha se na jednu stranu otočí méně.', 'Zkontrolujte, jestli jí něco nepřekáží. Pokud ne, sundejte nohu, <a href="#centre">vystřeďte servo</a> a nasaďte nohu znovu.'],
          ['Noha je o pár stupňů vedle.', 'To je normální, hřídel má zuby. Vyberte nejbližší zub a zbytek dolaďte v kroku <a href="#trim">Doladit serva</a>.']
        ]
      },
      en: {
        t: 'Fit the legs',
        alt: 'Arrows show the fitted legs turning 90 degrees each way. The second panel shows the short screws that hold the legs in place.',
        key: ['fit and test', 'screw'],
        need: [['2×', 'leg'], ['2×', 'short screw (#3)']],
        do: [
          'Turn the body upside down.',
          'Push the legs onto the shafts, in line with the sides of the body.',
          'Keep the servos unplugged. Slowly turn each leg 90° each way and back to centre. Stop if it resists. Never force it.',
          'Once both legs pass the test, drive a short screw into each shaft through the inside of the leg.'
        ],
        fix: [
          ['The leg turns less to one side.', 'Check for an obstruction. If the path is clear, take the leg off, <a href="#centre">centre the servo</a> and refit the leg.'],
          ['The leg sits a few degrees off.', 'That is normal, the shaft has teeth. Pick the nearest tooth and trim the rest in the step <a href="#trim">Trim the servos</a>.']
        ]
      }
    },
    {
      id: 'join',
      stage: 'e2',
      fig: '08-join',
      cs: {
        t: 'Spojit chodidla s nohama',
        alt: 'Kabely serv chodidel vedou nohama do těla, chodidla se zasouvají do nohou a drží je šroubky z boku',
        need: [['2×', 'chodidlo se servem'], ['2×', 'špičatý šroubek (#5)']],
        do: [
          'Nechte tělo dnem vzhůru. Přiložte chodidla tak, aby přesahovala směrem ven a mezi nimi zůstala mezera.',
          'Každý konektor protáhněte vnitřkem nohy, bočním otvorem ven a nejbližší štěrbinou do těla.',
          'Při zasouvání chodidla do nohy držte kabel stranou, aby se neskřípl.',
          'Každé chodidlo připevněte z boku jedním špičatým šroubkem.'
        ]
      },
      en: {
        t: 'Join the feet and legs',
        alt: 'The foot servo cables run through the legs into the body, the feet slide into the legs and are held by screws from the side',
        need: [['2×', 'foot with its servo'], ['2×', 'pointed screw (#5)']],
        do: [
          'Keep the body upside down. Line up the feet so the soles extend outwards with a gap between them.',
          'Feed each plug through the leg, out of the side window and through the nearest slot into the body.',
          'Hold the cable clear as you slide the foot into the leg so it doesn’t get pinched.',
          'Fix each foot with one pointed screw from the side.'
        ]
      }
    },
    {
      id: 'labels',
      stage: 'e2',
      fig: '09-labels',
      cs: {
        t: 'Označit čtyři kabely',
        alt: 'Otto zepředu s čísly serv: vlevo na kresbě 3 a 5, vpravo 2 a 4',
        cap: 'Na kresbě se Otto dívá na vás, jeho levá strana je tedy vpravo.',
        need: [['', 'izolační páska a fix']],
        do: [
          'Postavte Otta před sebe. Šipka uvnitř na dně těla ukazuje dopředu. Označte přední stěnu páskou, aby ji šlo poznat i po vložení držáku baterií.',
          'Natočte šipku k sobě, jako by se na vás Otto díval.',
          'Kabel serva nohy po vaší pravici označte číslem\u00a0<b>2</b>, po vaší levici číslem\u00a0<b>3</b>.',
          'Kabel serva chodidla po vaší pravici označte číslem\u00a0<b>4</b>, po vaší levici číslem\u00a0<b>5</b>.',
          'Stojí Otto rovně na obou chodidlech?'
        ],
        check: ['Všechna čtyři serva jste před montáží vystředili.', 'Otto stojí rovně, chodidla leží na stole a nohy jsou v linii s tělem.', 'Do těla vedou čtyři označené kabely a žádný není skřípnutý.', 'Zbyly vám 2 špičaté šroubky na hlavu.']
      },
      en: {
        t: 'Label the four cables',
        alt: 'Otto from the front with the servo numbers: 3 and 5 on the left of the drawing, 2 and 4 on the right',
        cap: 'Otto is facing you in the drawing, so its left side is on the right.',
        need: [['', 'electrical tape and a marker']],
        do: [
          'Stand Otto up. The arrow on the floor inside the body points forward. Mark the front wall with tape so you can find it even with a battery holder fitted.',
          'Point the arrow towards you to match the drawing.',
          'Label the leg servo cable on your right\u00a0<b>2</b> and the one on your left\u00a0<b>3</b>.',
          'Label the foot servo cable on your right\u00a0<b>4</b> and the one on your left\u00a0<b>5</b>.',
          'Does Otto stand straight with both feet flat?'
        ],
        check: ['All four servos were centred before you fitted them.', 'Otto stands straight, with the feet flat and the legs in line with the body.', 'Four labelled cables come out inside the body and none is pinched.', 'You have 2 pointed screws left for the head.']
      }
    },
    {
      id: 'eyes',
      stage: 'e3',
      fig: '10-eyes',
      parts: ['otto.sonar'],
      cs: {
        t: 'Vložit oči do hlavy',
        alt: 'Ultrazvukový senzor se vkládá do hlavy zevnitř, obě oči vyčnívají ven',
        key: ['vložit', 'zatlačit'],
        need: [['1×', 'hlava'], ['1×', 'senzor HC-SR04']],
        do: [
          'Otočte hlavu otevřenou stranou nahoru.',
          'Přečtěte si popisky pinů na senzoru. Poznamenejte si jejich pořadí zleva doprava při pohledu zezadu s piny nahoru.',
          'Vložte senzor dovnitř, piny nahoru. Oči směřují k otvorům.',
          'Zatlačte ho do otvorů, aby obě oči vyčnívaly ven.'
        ]
      },
      en: {
        t: 'Put the eyes into the head',
        alt: 'The ultrasonic sensor goes into the head from inside, both eyes stick out',
        key: ['insert', 'push'],
        need: [['1×', 'head'], ['1×', 'HC-SR04 sensor']],
        do: [
          'Turn the head with its open side up.',
          'Read the pin labels on your sensor. Note their order from left to right as seen from the back with the pins pointing up.',
          'Put the sensor inside with its pins up and its eyes facing the holes.',
          'Push it into the holes so that both eyes stick out.'
        ]
      }
    },
    {
      id: 'board',
      stage: 'e3',
      fig: '11-board',
      cs: {
        t: 'Přišroubovat desku do hlavy',
        alt: 'Shield s Nanem se vkládá do hlavy a drží ho dva špičaté šroubky',
        key: ['vložit', 'přišroubovat'],
        need: [['1×', 'shield s Nanem'], ['2×', 'špičatý šroubek (#5)']],
        do: [
          'Odpojte USB.',
          'Vložte shield s Nanem do hlavy, USB konektorem k otvoru ve stěně.',
          'Připevněte desku posledními dvěma špičatými šroubky.'
        ]
      },
      en: {
        t: 'Screw the board into the head',
        alt: 'The shield with the Nano goes into the head and is held by two pointed screws',
        key: ['insert', 'screw'],
        need: [['1×', 'shield with the Nano'], ['2×', 'pointed screw (#5)']],
        do: [
          'Unplug USB.',
          'Put the shield with the Nano into the head, with the USB connector at the opening in the wall.',
          'Fix the board with the last two pointed screws.'
        ]
      }
    },
    {
      id: 'wire-servos',
      stage: 'e3',
      fig: '12-servos',
      cs: {
        t: 'Zapojit serva',
        alt: 'Zapojení: serva 2 až 5 na konektorech 2 až 5, ostatní díly jsou vybledlé',
        need: [['4×', 'označený kabel serva']],
        do: [
          'Než začnete zapojovat, odpojte USB a vyndejte případné baterie.',
          'Zapojte kabel 2 na konektor <b>2</b> a kabel 3 na konektor <b>3</b>.',
          'Zapojte kabel 4 na konektor <b>4</b> a kabel 5 na konektor <b>5</b>.',
          'Zkontrolujte, že hnědé vodiče jsou na G a oranžové na S.'
        ],
        more: ['Tabulka a kresba celého zapojení', wiring.cs(), 'wiring']
      },
      en: {
        t: 'Connect the servos',
        alt: 'Wiring: servos 2 to 5 on headers 2 to 5, the other parts are faded',
        need: [['4×', 'labelled servo cable']],
        do: [
          'Before wiring anything, unplug USB and remove any batteries.',
          'Connect cable 2 to header <b>2</b> and cable 3 to header <b>3</b>.',
          'Connect cable 4 to header <b>4</b> and cable 5 to header <b>5</b>.',
          'Check that the brown wires are on G and the orange ones on S.'
        ],
        more: ['Table and drawing of the whole wiring', wiring.en(), 'wiring']
      }
    },
    {
      id: 'wire-sensor',
      stage: 'e3',
      fig: '13-sensor',
      parts: ['otto.wires'],
      cs: {
        t: 'Zapojit oči',
        alt: 'Zapojení senzoru: Trig na konektoru 8, Echo na 9, napájení na volných pinech V a G',
        need: [['4×', 'propojovací kabel']],
        do: [
          '<b>Řiďte se popisky na svém senzoru</b> nebo pořadím pinů, které jste si zapsali při <a href="#eyes">vkládání očí</a>. Trig a Echo mohou být na kresbě prohozené.',
          'Trig zapojte na S konektoru <b>8</b>.',
          'Echo zapojte na S konektoru <b>9</b>.',
          'Vcc zapojte na kterékoli volné V.',
          'Gnd zapojte na kterékoli volné G.'
        ]
      },
      en: {
        t: 'Connect the eyes',
        alt: 'Sensor wiring: Trig on header 8, Echo on 9, power on free V and G pins',
        need: [['4×', 'jumper wire']],
        do: [
          '<b>Use the labels on your sensor</b> or the pin order you noted when <a href="#eyes">fitting the eyes</a>. Trig and Echo may be reversed in the drawing.',
          'Connect Trig to S of header <b>8</b>.',
          'Connect Echo to S of header <b>9</b>.',
          'Connect Vcc to any free V.',
          'Connect Gnd to any free G.'
        ]
      }
    },
    {
      id: 'wire-buzzer',
      stage: 'e3',
      fig: '14-buzzer',
      parts: ['otto.buzzer', 'otto.resistor'],
      cs: {
        t: 'Zapojit bzučák',
        alt: 'Zapojení bzučáku: vývod plus přes rezistor 150 ohmů na konektor 10, druhý vývod na G',
        cap: 'Rezistor jsme do kresby přidali my. Zapojíte ho bez pájení.',
        need: [['1×', 'pasivní bzučák'], ['1×', 'rezistor 150 Ω'], ['3×', 'propojovací kabel'], ['', 'izolační páska']],
        do: [
          'První kabel nasaďte na pin S konektoru <b>10</b>. Do volného konce zasuňte jeden vývod rezistoru.',
          'Na druhý vývod rezistoru nasaďte druhý kabel. Jeho volný konec připojte na vývod + bzučáku.',
          'Třetím kabelem spojte druhý vývod bzučáku s volným pinem G.',
          'Ověřte, že oba vývody rezistoru pevně drží. Každý zvlášť zakryjte izolační páskou tam, kde je vidět holý kov.'
        ],
        fix: [['Po připojení něčeho zhasne kontrolka na Nanu.', 'Hned odpojte USB. Je tam zkrat, nejčastěji obráceně nasazený konektor.']]
      },
      en: {
        t: 'Connect the buzzer',
        alt: 'Buzzer wiring: the plus leg through a 150 ohm resistor to header 10, the other leg to G',
        cap: 'We added the resistor to the drawing. You can connect it without soldering.',
        need: [['1×', 'passive buzzer'], ['1×', '150 Ω resistor'], ['3×', 'jumper wire'], ['', 'electrical tape']],
        do: [
          'Push the first wire onto pin S of header <b>10</b>. Insert one lead of the resistor into the free socket.',
          'Push the second wire onto the other resistor lead. Connect its free end to the buzzer’s + leg.',
          'Use the third wire to connect the other buzzer leg to a free G pin.',
          'Check that both resistor leads sit firmly in their sockets. Cover any exposed metal on each lead separately with electrical tape.'
        ],
        fix: [['The Nano’s light goes out when you connect something.', 'Unplug USB at once. There is a short circuit, most often a connector pushed on the wrong way round.']]
      }
    },
    {
      id: 'battery',
      stage: 'e3',
      fig: '15-battery',
      parts: ['otto.battery'],
      cs: {
        t: 'Volitelný držák baterií a kontrola zapojení',
        alt: 'Držák baterií se vkládá do těla, jeho černý vodič vede na Gnd a červený na Vin',
        key: ['poloha držáku', 'zapojení vodičů'],
        cap: 'Držák je volitelný. V plánu není vypínač. Všechny zkoušky provedete přes USB, bez baterií.',
        need: [['', 'držák 4× AA (2×2), páječka a pájka (jen pro napájení z baterií)']],
        do: [
          'Odpojte USB. Pokud chcete používat jen USB, přejděte rovnou ke <b>kontrole pro všechny</b>.',
          '<b>Pájejte s dospělým.</b> Záměna vodičů může zničit desku.',
          'Vložte prázdný držák do těla. Na shieldu připájejte červený vodič na <b>Vin</b> a černý na <b>Gnd</b>.[1]',
          '<b>Kontrola pro všechny</b><br>U serv patří hnědý vodič na G a oranžový na S. Podle popisků senzoru ověřte Trig na 8 a Echo na 9.',
          'Vývod + bzučáku vede přes rezistor na 10. Žádný holý vývod se nesmí dotýkat desky.'
        ],
        more: ['Jaké baterie', `<ul>
<li><b>Naše poznámka:</b> použijte alkalické články (4 × 1,5 V = 6 V). Nano uvádí na Vin 6 V jako nejnižší povolené napětí a doporučuje aspoň 7 V,[5] takže nabíjecí články NiMH (asi 4,8 V) jsou slabé a s vybitými články může Otto zlobit.</li>
<li><b>Naše poznámka:</b> než připojíte USB nebo Otta uklidíte, vyndejte články. Vypínač v plánu není.</li>
</ul>`],
        check: ['Je-li v těle držák baterií, je prázdný. Červený vodič vede na Vin a černý na Gnd.', 'Zapojení souhlasí s <a href="#wiring">tabulkou zapojení</a>.']
      },
      en: {
        t: 'Optional battery holder and wiring check',
        alt: 'The battery holder goes into the body, its black wire goes to Gnd and the red one to Vin',
        key: ['holder position', 'wire connections'],
        cap: 'The holder is optional. The plan includes no switch. Run all tests over USB with the batteries out.',
        need: [['', '4× AA holder (2×2), soldering iron and solder (battery power only)']],
        do: [
          'Unplug USB. For USB power only, go straight to the <b>wiring check for everyone</b>.',
          '<b>Solder with an adult.</b> Swapping the wires can destroy the board.',
          'Fit the empty holder inside the body. On the shield, solder red to <b>Vin</b> and black to <b>Gnd</b>.[1]',
          '<b>Wiring check for everyone</b><br>Check brown on G and orange on S for each servo. Check Trig on 8 and Echo on 9 against the sensor labels.',
          'The buzzer’s + leg goes through the resistor to 10. No bare leads should touch the board.'
        ],
        more: ['Which batteries', `<ul>
<li><b>Our note:</b> use alkaline cells (4 × 1.5 V = 6 V). The Nano lists 6 V as the lowest allowed voltage on Vin and recommends at least 7 V,[5] so rechargeable NiMH cells (about 4.8 V) are too weak, and Otto may misbehave as the cells run down.</li>
<li><b>Our note:</b> take the cells out before you plug in USB, and when you put Otto away. There is no switch in the plan.</li>
</ul>`],
        check: ['If fitted, the holder is empty, with red on Vin and black on Gnd.', 'The connections match the <a href="#wiring">wiring table</a>.']
      }
    },
    {
      id: 'buzzer-pin',
      stage: 'e4',
      fig: '19-close',
      cs: {
        t: 'Zacvaknout hlavu a nahrát program',
        alt: 'Hlava se nasazuje shora na tělo, západky míří do štěrbin po stranách těla',
        cap: 'Oči míří dopředu ve směru šipky uvnitř na dně těla. Přední stěnu jste označili páskou při <a href="#labels">značení kabelů</a>.',
        need: [['', 'počítač s Arduino IDE'], ['', 'kabel mini USB']],
        do: [
          'S odpojeným USB a bez baterií uložte kabely mimo štěrbiny pro západky.',
          'Otočte hlavu očima k označené stěně a jemně ji zatlačte, až zacvakne. Připojte USB.',
          'V Arduino IDE otevřete Manažér knihoven (Library Manager) přes Nástroje → Spravovat knihovny… (Tools → Manage Libraries…). Vyhledejte <b>OttoDIYLib</b> a nainstalujte verzi <b>13.0.0</b>.[3]',
          'Zvolte Soubor → Příklady (File → Examples) → OttoDIYLib → <b>Otto_CalibrationWalk</b>.',
          'Na řádku <code>#define Buzzer</code> změňte 13 na 10 podle ukázky níže. Uložte kopii a nahrajte ji do Nana.'
        ],
        code: '#define Buzzer 10',
        more: ['Proč měnit pin bzučáku', '<p>Manuál zapojuje bzučák na pin 10, příklady v knihovně ho ale čekají na pinu 13. Řádek změňte v každém příkladu, který otevřete. Popisujeme knihovnu ve verzi 13.0.0.</p>'],
        more2: ['Jak znovu sundat hlavu', '<p><b>Naše poznámka.</b> Odpojte USB. Zvenčí zatlačte obě západky dovnitř skrz štěrbiny v bocích těla. Opatrně zvedněte hlavu, abyste nezatáhli za kabely.</p><p>Po kontrole uložte kabely mimo západky a hlavu znovu zacvakněte. Pokud už jste nahráli program pro chůzi, před připojením USB uvolněte Ottovi cestu na podlaze.</p>', 'open-head'],
        fix: [
          ['Hlava nejde zacvaknout.', 'Netlačte silou. Zkontrolujte směr očí a uvolněte kabely pod západkami.'],
          ['Nahrání se nepovede nebo chybí port.', 'Řešení je v kroku <a href="#nano">Připravit Nano a počítač</a>.']
        ]
      },
      en: {
        t: 'Fit the head and upload the code',
        alt: 'The head goes onto the body from above, with the clips aligned with the slots in the sides',
        cap: 'The eyes face the way the arrow inside the body points. You marked the front with tape when <a href="#labels">labelling the cables</a>.',
        need: [['', 'computer with the Arduino IDE'], ['', 'mini USB cable']],
        do: [
          'With USB unplugged and the batteries out, tuck the wires clear of the slots for the clips.',
          'Face the eyes towards the tape mark and gently press the head down until it clicks. Connect USB.',
          'Choose Tools → Manage Libraries… in the Arduino IDE. In the Library Manager, search for <b>OttoDIYLib</b> and install version <b>13.0.0</b>.[3]',
          'Open File → Examples → OttoDIYLib → <b>Otto_CalibrationWalk</b>.',
          'On the <code>#define Buzzer</code> line, change 13 to 10 as shown below. Save a copy and upload it to the Nano.'
        ],
        code: '#define Buzzer 10',
        more: ['Why change the buzzer pin', '<p>The manual puts the buzzer on pin 10, but the library’s examples expect it on pin 13. Change the line in every example you open. We describe version 13.0.0 of the library.</p>'],
        more2: ['How to take the head off again', '<p><b>Our note.</b> Unplug USB. From outside, press both clips in through the slots in the sides of the body. Lift the head gently without pulling on the wires.</p><p>After checking the wiring, tuck the wires clear of the clips and snap the head back on. If you have uploaded the walking sketch, clear a path on the floor before reconnecting USB.</p>', 'open-head'],
        fix: [
          ['The head won’t click into place.', 'Don’t force it. Check which way the eyes face and free any wires caught under the clips.'],
          ['The upload fails or there is no port.', 'See the fixes in the step <a href="#nano">Set up the Nano and the computer</a>.']
        ]
      }
    },
    {
      id: 'trim',
      stage: 'e4',
      fig: '17-trim',
      cs: {
        t: 'Doladit serva',
        alt: 'Otto zepředu s písmeny pro doladění: servo 2 A a Z, servo 3 K a M, servo 4 S a X, servo 5 J a N',
        cap: 'Písmena pro každý kloub. Posílejte je malá.',
        need: [],
        do: [
          'Postavte Otta na rovnou podlahu. Uvolněte mu cestu a nechte USB kabel volný.',
          'Otevřete Seriový monitor (Serial Monitor). Nastavte <b>9600 baud</b> a <b>Nový řádek (NL)</b>, anglicky <b>New Line</b>. Bez konce řádku se příkaz opakuje.[3]',
          'Do pole Zpráva (Message) napište malé <code>a</code>. Stiskněte Enter. Ottova levá noha se pohne o jeden stupeň. Písmenem <code>z</code> ji vrátíte.',
          'Podle obrázku dolaďte klouby po jednom písmenu, dokud Otto nestojí rovně.',
          'Pošlete <code>f</code> pro zkušební krok a <code>h</code> pro návrat do stoje.'
        ],
        more: ['Tabulka písmen', `${table('Klávesy pro doladění', ['Kloub', 'Jedním směrem', 'Druhým směrem'], [['Levá noha', '<code>a</code>', '<code>z</code>'], ['Levé chodidlo', '<code>s</code>', '<code>x</code>'], ['Pravá noha', '<code>k</code>', '<code>m</code>'], ['Pravé chodidlo', '<code>j</code>', '<code>n</code>']])}
<p>Nastavení se po každém písmenu uloží do paměti Nana a používají ho i ostatní příklady.[3]</p>`],
        fix: [
          ['Kloub se po jednom písmenu dál otáčí nebo Otto po <code>f</code> nepřestává chodit.', 'Nastavte Nový řádek (NL) a pošlete <code>h</code>. Pokud Otto stojí křivě, posílejte po jednom druhé písmeno z dvojice, dokud se nesrovná.'],
          ['Pohne se jiná noha, než má.', 'Odpojte USB, <a href="#open-head">sundejte hlavu</a> a porovnejte čísla na kabelech serv s <a href="#wiring">tabulkou zapojení</a>.'],
          ['USB kabel k Ottovi na podlahu nedosáhne.', 'Kabel z našeho plánu měří 30 cm. Položte notebook na podlahu vedle Otta, nebo použijte delší datový kabel mini USB.']
        ]
      },
      en: {
        t: 'Trim the servos',
        alt: 'Otto from the front with the trimming letters: servo 2 A and Z, servo 3 K and M, servo 4 S and X, servo 5 J and N',
        cap: 'The letters for each joint. Send them in lower case.',
        need: [],
        do: [
          'Stand Otto on a level floor. Clear its path and leave slack in the USB cable.',
          'Open the Serial Monitor. Select <b>9600 baud</b> and <b>New Line</b>. Without a line ending the command repeats.[3]',
          'For Otto’s left leg, type a lower-case <code>a</code> in the Message field and press Enter. The leg moves one degree. Send <code>z</code> to move it back.',
          'Use the pairs in the drawing to adjust the joints one letter at a time until Otto stands straight.',
          'Send <code>f</code> for a test step and <code>h</code> to return to standing.'
        ],
        more: ['Table of letters', `${table('Trimming keys', ['Joint', 'One way', 'Other way'], [['Left leg', '<code>a</code>', '<code>z</code>'], ['Left foot', '<code>s</code>', '<code>x</code>'], ['Right leg', '<code>k</code>', '<code>m</code>'], ['Right foot', '<code>j</code>', '<code>n</code>']])}
<p>The setting is saved in the Nano’s memory after every letter, and the other examples use it too.[3]</p>`],
        fix: [
          ['A joint keeps moving after one letter or Otto keeps walking after <code>f</code>.', 'Select New Line and send <code>h</code>. If Otto stands crooked, send the other letter of the pair one at a time until Otto stands straight.'],
          ['The wrong leg moves.', 'Unplug USB, <a href="#open-head">take the head off</a> and check the servo cable numbers against the <a href="#wiring">wiring table</a>.'],
          ['The USB cable does not reach Otto on the floor.', 'The cable in our plan is 30 cm long. Put the laptop on the floor next to Otto, or use a longer mini USB data cable.']
        ]
      }
    },
    {
      id: 'walk',
      stage: 'e4',
      fig: '18-walk',
      cs: {
        t: 'Nechat ho jít',
        alt: 'Otto balancuje na jedné noze',
        need: [],
        do: [
          'Otevřete příklad <b>Otto_avoid</b>.',
          'Na řádku <code>#define Buzzer</code> opět změňte 13 na 10.',
          '<b>Po nahrání se Otto sám rozejde.</b> Uvolněte mu na podlaze cestu a nechte USB kabel volný. Pak program nahrajte.',
          'Dejte Ottovi ruku před oči. Když je ruka asi 15 cm od očí nebo blíž, měl by Otto překvapeně pípnout, couvnout a otočit se.',
          'Zastavíte ho odpojením USB.'
        ],
        more: ['Další pohyby', '<p>Zkuste <b>Otto_allmoves</b>, který projde všechny pohyby a zvuky, nebo změňte čísla v <code>Otto.walk(1,1000,1)</code>: počet kroků, doba kroku v milisekundách, směr.</p>'],
        fix: [
          ['Otto nevydává zvuk.', 'Ověřte, že jste pin bzučáku změnili na 10. Když místo melodie slyšíte jeden tón nebo bzučení, máte aktivní bzučák.'],
          ['Otto pořád couvá, i když před ním nic není.', 'Odpojte USB a <a href="#open-head">sundejte hlavu</a>. Ověřte, že jste nezaměnili Trig a Echo a že všechny kabely senzoru drží. Bez ozvěny příklad naměří nulu a bere ji jako překážku.'],
          ['Otto se při chůzi restartuje.', 'Napájení může být slabé. Nechte baterie venku a zkuste jiný USB port.']
        ]
      },
      en: {
        t: 'Let it walk',
        alt: 'Otto balancing on one leg',
        need: [],
        do: [
          'Open the example <b>Otto_avoid</b>.',
          'On the <code>#define Buzzer</code> line, change 13 to 10 again.',
          '<b>Otto starts walking as soon as the upload finishes.</b> Clear a path on the floor and leave slack in the USB cable. Then upload the sketch.',
          'Hold your hand in front of the eyes. Within about 15 cm, Otto should make a surprised sound, back up and turn.',
          'Unplug USB to stop Otto.'
        ],
        more: ['More moves', '<p>Try <b>Otto_allmoves</b>, which goes through all the moves and sounds, or change the numbers in <code>Otto.walk(1,1000,1)</code>: steps, time of one step in milliseconds, direction.</p>'],
        fix: [
          ['Otto makes no sound.', 'Check that you changed the buzzer pin to 10. If you hear one tone or a buzz instead of a melody, you have an active buzzer.'],
          ['Otto keeps backing away from nothing.', 'Unplug USB and <a href="#open-head">take the head off</a>. Check whether you swapped the Trig and Echo wires or a sensor wire has come loose. Without an echo the example reads zero and takes it for an obstacle.'],
          ['Otto restarts while walking.', 'The supply may be too weak. Leave the batteries out and try another USB port.']
        ]
      }
    },
    {
      id: 'close',
      stage: 'e4',
      fig: '16-usb',
      cs: {
        t: 'Znovu zapnout a vyzkoušet Otta',
        alt: 'Sestavený Otto připojený USB kabelem k počítači',
        need: [['', 'kabel mini USB']],
        do: [
          'S odpojeným USB zkontrolujte, že obě západky hlavy drží a žádný kabel není skřípnutý.',
          'Baterie nechte venku. Uvolněte Ottovi cestu na podlaze a znovu připojte USB. Otto se sám rozejde.',
          'Zkontrolujte, že jde dopředu a nepadá. Zopakujte zkoušku s rukou před očima.',
          'Nakonec odpojte USB.'
        ],
        check: ['Otto stojí rovně i po novém zapnutí.', 'Jde dopředu a nepadá.', 'Reaguje na ruku před očima.']
      },
      en: {
        t: 'Restart Otto and test again',
        alt: 'The assembled Otto connected to a computer by USB',
        need: [['', 'mini USB cable']],
        do: [
          'With USB unplugged, check that both head clips hold and no wires are pinched.',
          'Leave the batteries out. Clear a path on the floor and reconnect USB. Otto starts walking on its own.',
          'Check that Otto walks forward without falling. Repeat the test with your hand in front of the eyes.',
          'Unplug USB when you finish.'
        ],
        check: ['Otto stands straight after you restart it.', 'It walks forward without falling.', 'It reacts to your hand in front of its eyes.']
      }
    }
  ],
  trouble: {
    cs: [
      ['Po připojení něčeho zhasne kontrolka na Nanu.', 'Hned odpojte USB a hledejte zkrat, nejčastěji obráceně nasazený konektor.'],
      ['Neobjeví se žádný port.', 'Zkuste jiný kabel mini USB. Další řešení je v kroku <a href="#nano">Připravit Nano a počítač</a>.'],
      ['Otto stojí křivě.', 'O pár stupňů ho srovnáte v kroku <a href="#trim">Doladit serva</a>. Když to nestačí, servo nebylo <a href="#centre">vystředěné</a>.'],
      ['Něco nereaguje.', 'Odpojte USB. Pokud je hlava nasazená, <a href="#open-head">sundejte ji</a>. Porovnejte kabely s <a href="#wiring">tabulkou zapojení</a>.']
    ],
    en: [
      ['The Nano’s light goes out when you connect something.', 'Unplug USB at once and look for a short circuit, most often a connector pushed on the wrong way round.'],
      ['No port appears.', 'Try another mini USB cable. More fixes are in the step <a href="#nano">Set up the Nano and the computer</a>.'],
      ['Otto stands crooked.', 'A few degrees can be fixed in the step <a href="#trim">Trim the servos</a>. If that isn’t enough, the servo wasn’t <a href="#centre">centred</a>.'],
      ['Something doesn’t respond.', 'Unplug USB. If the head is on, <a href="#open-head">take it off</a>. Compare the wires with the <a href="#wiring">wiring table</a>.']
    ]
  },
  about: {
    cs: `<p>Otto je malý chodící robot se čtyřmi servy a Arduinem Nano. Chodí, tancuje, píská a vyhýbá se překážkám. <a href="{root}sim/robot/?id=otto">Vyzkoušejte ho v simulaci</a>.</p>
<p><b>Pro koho je.</b> Pro školy, kroužky a začátečníky od 14 let. U pájení má být dospělý. Pájet musíte, jen když chcete napájení z baterií; přes USB robot funguje i bez páječky.</p>
<p><b>Odkud návod je.</b> Sestavili jsme ho z manuálu autorů, jejich knihovny a dílů v našem plánu nákupu. Rady, které nejsou od autorů, jsou označené <b>naše poznámka</b>. Kde se návod liší od pokynů projektu <a href="https://www.ottodiy.com">Otto DIY</a>, platí pokyny autorů.</p>
<p><b>Časy</b> jsou naše odhady pro první stavbu. Autoři uvádějí, že robota jde postavit už za dvě hodiny.[1]</p>`,
    en: `<p>Otto is a small walking robot with four servos and an Arduino Nano. It walks, dances, beeps and turns away from obstacles. <a href="{root}sim/robot/?id=otto&amp;lang=en">Try it in the simulation</a>.</p>
<p><b>Who it is for.</b> Schools, clubs and beginners aged 14 and over. An adult should be present when soldering. You only solder if you want battery power; over USB the robot runs without a soldering iron.</p>
<p><b>Where the guide comes from.</b> We put it together from the authors’ manual, their library and the parts in our buying plan. Advice that is not from the authors is marked <b>our note</b>. Where this guide and the <a href="https://www.ottodiy.com">Otto DIY</a> instructions differ, the authors’ instructions win.</p>
<p><b>Times</b> are our estimates for a first build. The authors say the robot can be built in as little as two hours.[1]</p>`
  },
  sources: {
    cs: `<ol>
<li>Otto DIY: <a href="${REPO}/blob/${PIN}/OTTO_InstructionsManual_V04_arduino.pdf">manuál V04 (PDF)</a> a <a href="${REPO}">repozitář projektu</a> (kroky, šroubky, zapojení, soubory k tisku). Ověřeno 26. 12. 2026.</li>
<li>Otto DIY: <a href="https://hackaday.io/project/11776-otto-diy">stránka projektu na Hackaday.io</a> (díly a nastavení tisku). Ověřeno 26. 12. 2026.</li>
<li>Otto DIY: <a href="https://github.com/OttoDIY/OttoDIYLib/tree/13.0.0">OttoDIYLib 13.0.0</a> (knihovna, příklady, doladění), licence GPL-3.0. Ověřeno 2. 1. 2027.</li>
<li>Arduino: <a href="https://support.arduino.cc/hc/en-us/articles/4401874304274-Select-the-right-processor-for-Arduino-Nano">Select the right processor for Arduino Nano</a>. Ověřeno 26. 12. 2026.</li>
<li>Arduino: <a href="https://www.mouser.com/datasheet/2/595/Arduino_ArduinoBoardNano-1214669.pdf">parametry Arduina Nano (PDF)</a> (Vin doporučeno 7–12 V, limity 6–20 V, 40 mA na pin). Ověřeno 26. 12. 2026.</li>
<li>LaskaKit: <a href="https://www.laskakit.cz/en/jiangsu-huaneng-elec-qmb-09b-05--pasivni-bzucak-5v/">pasivní bzučák QMB-09B-05</a> (až 60 mA). Ověřeno 26. 12. 2026.</li>
</ol>
<p>Otto DIY: Camilo Parra Palacio a komunita Otto DIY, <a href="https://www.ottodiy.com">www.ottodiy.com</a>, licence <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Kresby z manuálu jsme ořízli, složili po krocích, očíslovali a místy doplnili; tištěné díly jsme nakreslili ze souborů STL projektu. Upravené obrázky jsou pod stejnou licencí. S projektem nejsme propojeni.</p>`,
    en: `<ol>
<li>Otto DIY: <a href="${REPO}/blob/${PIN}/OTTO_InstructionsManual_V04_arduino.pdf">instructions manual V04 (PDF)</a> and the <a href="${REPO}">project’s repository</a> (steps, screws, wiring, print files). Checked 26 Dec 2026.</li>
<li>Otto DIY: <a href="https://hackaday.io/project/11776-otto-diy">project page on Hackaday.io</a> (parts and print settings). Checked 26 Dec 2026.</li>
<li>Otto DIY: <a href="https://github.com/OttoDIY/OttoDIYLib/tree/13.0.0">OttoDIYLib 13.0.0</a> (library, examples, trimming), GPL-3.0 licence. Checked 2 Jan 2027.</li>
<li>Arduino: <a href="https://support.arduino.cc/hc/en-us/articles/4401874304274-Select-the-right-processor-for-Arduino-Nano">Select the right processor for Arduino Nano</a>. Checked 26 Dec 2026.</li>
<li>Arduino: <a href="https://www.mouser.com/datasheet/2/595/Arduino_ArduinoBoardNano-1214669.pdf">Arduino Nano specifications (PDF)</a> (Vin 7–12 V recommended, 6–20 V limits, 40 mA per pin). Checked 26 Dec 2026.</li>
<li>LaskaKit: <a href="https://www.laskakit.cz/en/jiangsu-huaneng-elec-qmb-09b-05--pasivni-bzucak-5v/">passive buzzer QMB-09B-05</a> (up to 60 mA). Checked 26 Dec 2026.</li>
</ol>
<p>Otto DIY by Camilo Parra Palacio and the Otto DIY community, <a href="https://www.ottodiy.com">www.ottodiy.com</a>, licensed under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. We cropped the manual’s drawings, arranged them step by step, numbered them and added to them in places; the printed parts are drawn from the project’s STL files. The changed images are under the same licence. We are not affiliated with the project.</p>`
  }
};
