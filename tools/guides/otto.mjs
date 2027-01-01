// Otto DIY build guide, one step per screen, both languages. Rendered by tools/guides/steps.mjs (step format: see
// tools/guides/openflexure.mjs); checked by tests/guide-otto.test.mjs. [n] = link to source n.
// Steps, screws and wiring: the authors' manual V04 (source 1). What we added is marked "our note".
// Pictures: tools/render-kit/otto-steps.mjs, drawn from the same manual (img/assembly/otto/NOTICE.txt).
const REPO = 'https://github.com/makezonefablab/OttoDIY';
const PIN = '34bdbaafc3e2b33659bed06a2583d0872da2bd69/OTTO_V02_BOM_STP_STL';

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
  modified: '2027-01-01',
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
        cap: 'Všechny díly, shora dolů. Rezistor na kresbě není.',
        need: [['', 'malý křížový šroubovák'], ['', 'nůž na začištění'], ['', 'USB kabel k vašemu Nanu']],
        do: [
          'Projděte <a href="{root}plan/otto/">nákupní seznam</a>. Máte všechny díly?',
          'Najděte v sáčcích serv 4 krátké šroubky (#3) a 8 špičatých (#5).[1]',
          'Ověřte, že bzučák je <b>pasivní</b>.',
          'Připravte si k němu rezistor 150 Ω.'
        ],
        more: ['Díly a nářadí podrobně', `<ul>
<li>6 vytištěných dílů: hlava, tělo, 2 nohy, levé a pravé chodidlo.</li>
<li>4 mikroserva SG90, nebo MG90S s plastovými převody. Plastové páčky serv manuál nepoužívá.</li>
<li>Arduino Nano s připájenými piny a Nano I/O shield.</li>
<li>Ultrazvukový senzor HC-SR04 (oči) a pasivní bzučák 5 V.</li>
<li>Propojovací kabely samice–samice: 6 podle manuálu, 7 s rezistorem.</li>
<li>Jen pro napájení z baterií: držák 4× AA s články nad sebou 2×2, 4 alkalické články AA a páječka.</li>
</ul>
<p><b>Naše poznámka k bzučáku.</b> Aktivní bzučák má vlastní generátor a vydává jeden tón. Knihovna Otta hraje melodie změnou frekvence, proto potřebujete pasivní.[3] Ten z našeho plánu může odebírat až 60 mA,[6] pin Nana má ale limit 40 mA.[5] Rezistor udrží proud pod tímto limitem.</p>`]
      },
      en: {
        t: 'Get the tools and parts ready',
        alt: 'All of Otto’s parts: wires, screwdriver, USB cable, head, sensor, shield, Nano, buzzer, battery holder, four servos, body, legs, feet and screws',
        cap: 'All the parts, top to bottom. The resistor is not in the drawing.',
        need: [['', 'small Phillips screwdriver'], ['', 'hobby knife'], ['', 'USB cable that fits your Nano']],
        do: [
          'Go through the <a href="{root}en/plan/otto/">shopping list</a>. Do you have every part?',
          'Find 4 short screws (#3) and 8 pointed ones (#5) in the servo bags.[1]',
          'Check that the buzzer is <b>passive</b>.',
          'Have a 150 Ω resistor ready for it.'
        ],
        more: ['Parts and tools in detail', `<ul>
<li>6 printed parts: head, body, 2 legs, left foot, right foot.</li>
<li>4 micro servos SG90, or MG90S with plastic gears. The manual does not use the plastic servo horns.</li>
<li>Arduino Nano with soldered pins and a Nano I/O shield.</li>
<li>HC-SR04 ultrasonic sensor (the eyes) and a passive 5 V buzzer.</li>
<li>Female-to-female jumper wires: 6 by the manual, 7 with the resistor.</li>
<li>For battery power only: a 4× AA holder with the cells stacked 2×2, 4 alkaline AA cells and a soldering iron.</li>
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
        t: 'Vytisknout šest dílů',
        alt: 'Šest tištěných dílů: hlava, tělo, dvě stejné nohy a dvě zrcadlově obrácená chodidla',
        cap: 'Hlava, tělo, dvě stejné nohy, levé a pravé chodidlo.',
        need: [['≈ 100 g', 'PLA']],
        do: [
          `Stáhněte soubory z <a href="${REPO}/tree/${PIN}">repozitáře projektu</a>.`,
          'Nastavte vrstvu 0,15 mm, výplň 20 %, žádné podpory ani raft.[2]',
          'Vytiskněte všechny díly, nohu dvakrát.',
          'Začistěte místa, kam přijdou serva. Řežte směrem od ruky.'
        ],
        more: ['Seznam souborů', `<ul>
<li><code>OTTO_head_v3.stl</code>, <code>OTTO_body_v3.stl</code>, <code>OTTO_leg_v4.stl</code> (dvakrát), <code>OTTO_footL_v3.stl</code> a <code>OTTO_footR_v3.stl</code>. Ve stejné složce jsou i starší verze nohou a chodidel.</li>
<li>Všech šest se najednou vejde na podložku 14 × 14 cm.[2] Největší díl, tělo, má 67 × 67 × 38 mm.</li>
</ul>`],
        fix: [
          ['Servo nejde dovnitř.', 'Seřezávejte hrany výtisku po troškách nožem a zkoušejte znovu. Netlačte na hřídel serva.'],
          ['Nemáte tiskárnu.', 'Díly vytiskne tisková služba, možnosti ukazuje <a href="{root}plan/otto/">nákupní seznam</a>. My díly netiskneme ani neprodáváme.']
        ],
        check: ['Vytištěné je levé i pravé chodidlo; jsou zrcadlově obrácená.', 'Servo jde do každého chodidla i nohy zasunout bez násilí.', 'Otvory pro hřídele serv jsou čisté.']
      },
      en: {
        t: 'Print the six parts',
        alt: 'The six printed parts: head, body, two identical legs and two mirror-image feet',
        cap: 'Head, body, two identical legs, left and right foot.',
        need: [['≈ 100 g', 'PLA']],
        do: [
          `Download the files from the <a href="${REPO}/tree/${PIN}">project’s repository</a>.`,
          'Set 0.15 mm layers, 20% infill, no supports and no raft.[2]',
          'Print every part once and the leg twice.',
          'Clean the spots where the servos sit. Cut away from your hand.'
        ],
        more: ['File list', `<ul>
<li><code>OTTO_head_v3.stl</code>, <code>OTTO_body_v3.stl</code>, <code>OTTO_leg_v4.stl</code> (twice), <code>OTTO_footL_v3.stl</code> and <code>OTTO_footR_v3.stl</code>. Older versions of the legs and feet are in the same folder.</li>
<li>All six fit on a 14 × 14 cm bed at once.[2] The largest part, the body, measures 67 × 67 × 38 mm.</li>
</ul>`],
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
      parts: ['otto.nano', 'otto.shield'],
      cs: {
        t: 'Připravit Nano a počítač',
        alt: 'Arduino Nano se zasouvá shora do shieldu',
        need: [['1×', 'Arduino Nano'], ['1×', 'Nano I/O shield']],
        do: [
          'Nainstalujte <a href="https://www.arduino.cc/en/software">Arduino IDE</a>.',
          'Zasuňte Nano do shieldu. Popisky pinů na obou deskách musí souhlasit.',
          'Připojte Nano k počítači přes USB.',
          'V Tools → Board → Arduino AVR Boards vyberte <b>Arduino Nano</b>.',
          'Zvolte Processor → <b>ATmega328P</b> a port, který se objevil po připojení.'
        ],
        fix: [
          ['Nahrání programu se nepovede.', 'Zkuste Processor → <b>ATmega328P (Old Bootloader)</b>.[4]'],
          ['Neobjeví se žádný port.', 'Zkuste jiný USB kabel, některé umí jen nabíjet. Klony s čipem CH340 můžou potřebovat ovladač od výrobce čipu, WCH.']
        ]
      },
      en: {
        t: 'Set up the Nano and the computer',
        alt: 'The Arduino Nano goes into the shield from above',
        need: [['1×', 'Arduino Nano'], ['1×', 'Nano I/O shield']],
        do: [
          'Install the <a href="https://www.arduino.cc/en/software">Arduino IDE</a>.',
          'Push the Nano into the shield. The pin labels on the two boards must match.',
          'Connect the Nano to the computer over USB.',
          'In Tools → Board → Arduino AVR Boards, choose <b>Arduino Nano</b>.',
          'Choose Processor → <b>ATmega328P</b> and the port that appeared when you plugged it in.'
        ],
        fix: [
          ['The upload fails.', 'Try Processor → <b>ATmega328P (Old Bootloader)</b>.[4]'],
          ['No port appears.', 'Try another USB cable, some only charge. Clone boards with a CH340 chip may need a driver from its maker, WCH.']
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
          'Odpojte USB a připojte jedno servo na konektor <b>2</b>: hnědý vodič na G, červený na V, oranžový na S.',
          'Připojte USB a nahrajte program níže. Servo se otočí doprostřed a zůstane tam.',
          'Odpojte USB a totéž udělejte s dalšími třemi servy.'
        ],
        code: `#include &lt;Servo.h&gt;
Servo s;
void setup() {
  s.attach(2);
  s.write(90);
}
void loop() {}`,
        warn: 'Vystředěnými hřídelemi už neotáčejte.',
        more: ['Proč serva středit', '<p>Každý kloub se musí ze střední polohy otočit o 90° na obě strany. Manuál to chce ověřit u každého kloubu.[1] Když to vynecháte, bude Otto stát křivě a nohu budete rozebírat. <b>Naše poznámka:</b> nejjistější je nechat serva vystředit Arduinem ještě před montáží.</p>'],
        fix: [['Servo bzučí nebo se zahřívá.', 'Něco ho blokuje. Odpojte ho a hledejte skřípnutý kabel nebo příliš těsný výtisk.']]
      },
      en: {
        t: 'Centre the servos',
        alt: 'A servo connected to header 2 of the shield, the other headers are free',
        cap: 'Connect the servos one at a time, always to header 2.',
        need: [['4×', 'servo']],
        do: [
          'Unplug USB and connect one servo to header <b>2</b>: brown wire to G, red to V, orange to S.',
          'Connect USB and upload the sketch below. The servo turns to the middle and stays there.',
          'Unplug USB and do the same with the other three servos.'
        ],
        code: `#include &lt;Servo.h&gt;
Servo s;
void setup() {
  s.attach(2);
  s.write(90);
}
void loop() {}`,
        warn: 'Don’t turn the shafts once they are centred.',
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
          'Zkuste servo naklonit o 90° na obě strany.',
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
          'Check that the servo tilts 90° both ways.',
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
        alt: 'Nohy se nasazují na hřídele serv v otočeném těle, musí se otočit o 90 stupňů na obě strany a drží je krátké šroubky',
        key: ['nasadit a vyzkoušet', 'přišroubovat'],
        need: [['2×', 'noha'], ['2×', 'krátký šroubek (#3)']],
        do: [
          'Otočte tělo dnem vzhůru.',
          'Nasaďte nohy na hřídele, rovnoběžně s boky těla.',
          'Ověřte, že se každá noha otočí o 90° na obě strany.',
          'Vnitřkem nohy zašroubujte do každé hřídele krátký šroubek.'
        ],
        fix: [['Noha je o pár stupňů vedle.', 'To je normální, hřídel má zuby. Vyberte nejbližší zub a zbytek dolaďte v kroku <a href="#trim">Doladit serva</a>.']]
      },
      en: {
        t: 'Fit the legs',
        alt: 'The legs go onto the servo shafts of the upturned body, must turn 90 degrees both ways and are held by short screws',
        key: ['fit and test', 'screw'],
        need: [['2×', 'leg'], ['2×', 'short screw (#3)']],
        do: [
          'Turn the body upside down.',
          'Push the legs onto the shafts, in line with the sides of the body.',
          'Check that each leg turns 90° both ways.',
          'Drive a short screw into each shaft through the inside of the leg.'
        ],
        fix: [['The leg sits a few degrees off.', 'That is normal, the shaft has teeth. Pick the nearest tooth and trim the rest in the step <a href="#trim">Trim the servos</a>.']]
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
          'Protáhněte kabely serv nohama a štěrbinami ve dně do těla.',
          'Zasuňte chodidla do nohou. Kabel nesmíte skřípnout.',
          'Každé chodidlo připevněte z boku jedním špičatým šroubkem.'
        ]
      },
      en: {
        t: 'Join the feet and legs',
        alt: 'The foot servo cables run through the legs into the body, the feet slide into the legs and are held by screws from the side',
        need: [['2×', 'foot with its servo'], ['2×', 'pointed screw (#5)']],
        do: [
          'Thread the servo cables through the legs and the slots in the bottom into the body.',
          'Slide the feet into the legs. Don’t pinch the cable.',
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
        need: [['', 'páska a fix']],
        do: [
          'Kabely serv nohou označte 2 (levá) a 3 (pravá).',
          'Kabely serv chodidel označte 4 (levé) a 5 (pravé).',
          'Postavte Otta na stůl. Stojí rovně?'
        ],
        warn: 'Levá a pravá je z pohledu Otta, ne z vašeho.',
        check: ['Všechna čtyři serva jste před montáží vystředili.', 'Otto stojí rovně, chodidla leží na stole a nohy jsou v linii s tělem.', 'Do těla vedou čtyři označené kabely a žádný není skřípnutý.', 'Zbyly vám 2 špičaté šroubky na hlavu.']
      },
      en: {
        t: 'Label the four cables',
        alt: 'Otto from the front with the servo numbers: 3 and 5 on the left of the drawing, 2 and 4 on the right',
        cap: 'Otto is facing you in the drawing, so its left side is on the right.',
        need: [['', 'tape and a marker']],
        do: [
          'Label the leg servo cables 2 (left) and 3 (right).',
          'Label the foot servo cables 4 (left) and 5 (right).',
          'Stand Otto on the table. Is it straight?'
        ],
        warn: 'Left and right are Otto’s own, not yours.',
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
          'Vložte senzor dovnitř, piny nahoru.',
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
          'Put the sensor inside with its pins up.',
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
          'Zapojte kabel 2 na konektor <b>2</b> a kabel 3 na konektor <b>3</b>.',
          'Zapojte kabel 4 na konektor <b>4</b> a kabel 5 na konektor <b>5</b>.',
          'Zkontrolujte, že hnědé vodiče jsou na G a oranžové na S.'
        ],
        warn: 'Všechno zapojujte s odpojeným USB a bez baterií v držáku.',
        more: ['Tabulka a kresba celého zapojení', wiring.cs(), 'wiring']
      },
      en: {
        t: 'Connect the servos',
        alt: 'Wiring: servos 2 to 5 on headers 2 to 5, the other parts are faded',
        need: [['4×', 'labelled servo cable']],
        do: [
          'Connect cable 2 to header <b>2</b> and cable 3 to header <b>3</b>.',
          'Connect cable 4 to header <b>4</b> and cable 5 to header <b>5</b>.',
          'Check that the brown wires are on G and the orange ones on S.'
        ],
        warn: 'Do all wiring with USB unplugged and no batteries in the holder.',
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
          'Trig zapojte na S konektoru <b>8</b>.',
          'Echo zapojte na S konektoru <b>9</b>.',
          'Vcc zapojte na kterékoli volné V.',
          'Gnd zapojte na kterékoli volné G.'
        ],
        warn: 'Řiďte se popisky na svém senzoru. Mnoho desek HC-SR04 má Trig a Echo obráceně než kresba.'
      },
      en: {
        t: 'Connect the eyes',
        alt: 'Sensor wiring: Trig on header 8, Echo on 9, power on free V and G pins',
        need: [['4×', 'jumper wire']],
        do: [
          'Connect Trig to S of header <b>8</b>.',
          'Connect Echo to S of header <b>9</b>.',
          'Connect Vcc to any free V.',
          'Connect Gnd to any free G.'
        ],
        warn: 'Go by the labels on your sensor. Many HC-SR04 boards have Trig and Echo the other way round than the drawing.'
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
        cap: 'Rezistor jsme do kresby přidali my.',
        need: [['1×', 'pasivní bzučák'], ['1×', 'rezistor 150 Ω'], ['3×', 'propojovací kabel']],
        do: [
          'Z S konektoru <b>10</b> veďte kabel k rezistoru.',
          'Druhý vývod rezistoru spojte dalším kabelem s vývodem + bzučáku.',
          'Druhý vývod bzučáku zapojte na kterékoli volné G.',
          'Holý kov rezistoru přelepte páskou.'
        ],
        more: ['Bez pájení', '<p><b>Naše poznámka:</b> rezistor nemusíte pájet. Jeho vývody prostě zasuňte do konců propojovacích kabelů.</p>'],
        fix: [['Po připojení něčeho zhasne kontrolka na Nanu.', 'Hned odpojte USB. Je tam zkrat, nejčastěji obráceně nasazený konektor.']]
      },
      en: {
        t: 'Connect the buzzer',
        alt: 'Buzzer wiring: the plus leg through a 150 ohm resistor to header 10, the other leg to G',
        cap: 'We added the resistor to the drawing.',
        need: [['1×', 'passive buzzer'], ['1×', '150 Ω resistor'], ['3×', 'jumper wire']],
        do: [
          'Run a wire from S of header <b>10</b> to the resistor.',
          'Connect the other end of the resistor to the buzzer’s + leg with a second wire.',
          'Connect the buzzer’s other leg to any free G.',
          'Tape over the bare metal of the resistor.'
        ],
        more: ['No soldering', '<p><b>Our note:</b> the resistor needs no soldering. Just push its legs into the ends of the jumper wires.</p>'],
        fix: [['The Nano’s light goes out when you connect something.', 'Unplug USB at once. There is a short circuit, most often a connector pushed on the wrong way round.']]
      }
    },
    {
      id: 'battery',
      stage: 'e3',
      fig: '15-battery',
      parts: ['otto.battery'],
      cs: {
        t: 'Připojit baterie (volitelné)',
        alt: 'Držák baterií se vkládá do těla, jeho černý vodič vede na Gnd a červený na Vin',
        key: ['vložit držák', 'připájet vodiče'],
        need: [['1×', 'držák 4× AA'], ['', 'páječka']],
        do: [
          'Chcete-li Otta jen na USB kabelu, tento krok přeskočte.',
          'Vložte prázdný držák do těla.',
          'Červený vodič připájejte na <b>Vin</b> a černý na <b>Gnd</b> na shieldu.[1]',
          'Zkontrolujte vodiče dřív, než vložíte poslední článek.'
        ],
        warn: 'U pájení má být dospělý. Prohozené vodiče můžou desku zničit.',
        more: ['Jaké baterie', `<ul>
<li><b>Naše poznámka:</b> použijte alkalické články (4 × 1,5 V = 6 V). Nano uvádí na Vin 6 V jako nejnižší povolené napětí a doporučuje aspoň 7 V,[5] takže nabíjecí články NiMH (asi 4,8 V) jsou slabé a s vybitými články může Otto zlobit.</li>
<li><b>Naše poznámka:</b> než připojíte USB nebo Otta uklidíte, vyndejte články. Vypínač v plánu není.</li>
</ul>`],
        check: ['Hnědé vodiče serv jsou na G, oranžové na S.', 'Trig je na 8 a Echo na 9, podle popisků na senzoru.', 'Vývod + bzučáku vede na 10 přes rezistor.', 'Žádný holý kov se nedotýká desky.', 'Hlava ještě není zavřená. Nejdřív zkouška.']
      },
      en: {
        t: 'Connect the batteries (optional)',
        alt: 'The battery holder goes into the body, its black wire goes to Gnd and the red one to Vin',
        key: ['insert the holder', 'solder the wires'],
        need: [['1×', '4× AA holder'], ['', 'soldering iron']],
        do: [
          'If you only want to run Otto on a USB cable, skip this step.',
          'Put the empty holder into the body.',
          'Solder the red wire to <b>Vin</b> and the black one to <b>Gnd</b> on the shield.[1]',
          'Check the wires before you put in the last cell.'
        ],
        warn: 'An adult should be present when soldering. Swapping the two wires can destroy the board.',
        more: ['Which batteries', `<ul>
<li><b>Our note:</b> use alkaline cells (4 × 1.5 V = 6 V). The Nano lists 6 V as the lowest allowed voltage on Vin and recommends at least 7 V,[5] so rechargeable NiMH cells (about 4.8 V) are too weak, and Otto may misbehave as the cells run down.</li>
<li><b>Our note:</b> take the cells out before you plug in USB, and when you put Otto away. There is no switch in the plan.</li>
</ul>`],
        check: ['Brown servo wires are on G, orange ones on S.', 'Trig is on 8 and Echo on 9, by the labels on the sensor.', 'The buzzer’s + leg goes to 10 through the resistor.', 'No bare metal touches the board.', 'The head is not closed yet. Test first.']
      }
    },
    {
      id: 'buzzer-pin',
      stage: 'e4',
      fig: '16-usb',
      cs: {
        t: 'Nahrát program',
        alt: 'Otto připojený USB kabelem k počítači s Arduino IDE',
        cap: 'Hlavu zatím nezavírejte, na kresbě už je hotová.',
        need: [['', 'počítač s Arduino IDE'], ['', 'USB kabel']],
        do: [
          'Vyndejte baterie, pokud jsou v držáku, a připojte USB.',
          'Ve Správci knihoven (Library Manager) nainstalujte <b>OttoDIYLib</b>.[3]',
          'Otevřete File → Examples → OttoDIYLib → <b>Otto_CalibrationWalk</b>.',
          'Změňte v něm pin bzučáku podle řádku níže, uložte kopii a nahrajte ji.'
        ],
        code: '#define Buzzer 10',
        more: ['Proč měnit pin bzučáku', '<p>Manuál zapojuje bzučák na pin 10, příklady v knihovně ho ale čekají na pinu 13. Řádek změňte v každém příkladu, který otevřete. Popisujeme knihovnu ve verzi 13.0.0.</p>'],
        fix: [['Nahrání se nepovede nebo chybí port.', 'Řešení je v kroku <a href="#nano">Připravit Nano a počítač</a>.']]
      },
      en: {
        t: 'Upload the code',
        alt: 'Otto connected by USB cable to a computer with the Arduino IDE',
        cap: 'Don’t close the head yet; in the drawing it is already finished.',
        need: [['', 'computer with the Arduino IDE'], ['', 'USB cable']],
        do: [
          'Take out the batteries if they are in the holder, and connect USB.',
          'In the Library Manager, install <b>OttoDIYLib</b>.[3]',
          'Open File → Examples → OttoDIYLib → <b>Otto_CalibrationWalk</b>.',
          'Change its buzzer pin to the line below, save a copy and upload it.'
        ],
        code: '#define Buzzer 10',
        more: ['Why change the buzzer pin', '<p>The manual puts the buzzer on pin 10, but the library’s examples expect it on pin 13. Change the line in every example you open. We describe version 13.0.0 of the library.</p>'],
        fix: [['The upload fails or there is no port.', 'See the fixes in the step <a href="#nano">Set up the Nano and the computer</a>.']]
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
          'Postavte Otta na stůl.',
          'Otevřete Serial Monitor a nastavte <b>9600 baud</b>.',
          'Posílejte jednotlivá písmena, dokud Otto nestojí rovně. Každé pohne kloubem o jeden stupeň.',
          'Pošlete <code>f</code> pro zkušební krok, <code>h</code> pro návrat do stoje.'
        ],
        more: ['Tabulka písmen', `${table('Klávesy pro doladění', ['Kloub', 'Jedním směrem', 'Druhým směrem'], [['Levá noha', '<code>a</code>', '<code>z</code>'], ['Levé chodidlo', '<code>s</code>', '<code>x</code>'], ['Pravá noha', '<code>k</code>', '<code>m</code>'], ['Pravé chodidlo', '<code>j</code>', '<code>n</code>']])}
<p>Nastavení se po každém písmenu uloží do paměti Nana a používají ho i ostatní příklady.[3]</p>`],
        fix: [['Pohne se jiná noha, než má.', 'Prohozené kabely serv. Porovnejte je s <a href="#wiring">tabulkou zapojení</a>.']]
      },
      en: {
        t: 'Trim the servos',
        alt: 'Otto from the front with the trimming letters: servo 2 A and Z, servo 3 K and M, servo 4 S and X, servo 5 J and N',
        cap: 'The letters for each joint. Send them in lower case.',
        need: [],
        do: [
          'Stand Otto on the table.',
          'Open the Serial Monitor and set <b>9600 baud</b>.',
          'Send single letters until Otto stands straight. Each one moves a joint by one degree.',
          'Send <code>f</code> for a test step, <code>h</code> to return to standing.'
        ],
        more: ['Table of letters', `${table('Trimming keys', ['Joint', 'One way', 'Other way'], [['Left leg', '<code>a</code>', '<code>z</code>'], ['Left foot', '<code>s</code>', '<code>x</code>'], ['Right leg', '<code>k</code>', '<code>m</code>'], ['Right foot', '<code>j</code>', '<code>n</code>']])}
<p>The setting is saved in the Nano’s memory after every letter, and the other examples use it too.[3]</p>`],
        fix: [['The wrong leg moves.', 'The servo cables are swapped. Compare them with the <a href="#wiring">wiring table</a>.']]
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
          'Změňte pin bzučáku na 10 a program nahrajte.',
          'Otto jde dopředu. Dejte mu ruku před oči.',
          'Na méně než asi 15 cm má překvapeně pípnout, couvnout a otočit se.'
        ],
        more: ['Další pohyby', '<p>Zkuste <b>Otto_allmoves</b>, který projde všechny pohyby a zvuky, nebo změňte čísla v <code>Otto.walk(1,1000,1)</code>: počet kroků, doba kroku v milisekundách, směr.</p>'],
        fix: [
          ['Otto nevydává zvuk.', 'Ověřte, že jste pin bzučáku změnili na 10. Když místo melodie slyšíte jeden tón nebo bzučení, máte aktivní bzučák.'],
          ['Otto pořád couvá, i když před ním nic není.', 'Prohozené Trig a Echo nebo uvolněný kabel senzoru. Bez ozvěny příklad naměří nulu a bere ji jako překážku.'],
          ['Otto se při chůzi restartuje.', 'Napájení je slabé. Zkuste jiný USB port nebo čerstvé alkalické články.']
        ]
      },
      en: {
        t: 'Let it walk',
        alt: 'Otto balancing on one leg',
        need: [],
        do: [
          'Open the example <b>Otto_avoid</b>.',
          'Change the buzzer pin to 10 and upload.',
          'Otto walks forward. Hold your hand in front of its eyes.',
          'Closer than about 15 cm, it should make a surprised sound, back up and turn.'
        ],
        more: ['More moves', '<p>Try <b>Otto_allmoves</b>, which goes through all the moves and sounds, or change the numbers in <code>Otto.walk(1,1000,1)</code>: steps, time of one step in milliseconds, direction.</p>'],
        fix: [
          ['Otto makes no sound.', 'Check that you changed the buzzer pin to 10. If you hear one tone or a buzz instead of a melody, you have an active buzzer.'],
          ['Otto keeps backing away from nothing.', 'Trig and Echo are swapped or a sensor wire is loose. Without an echo the example reads zero and takes it for an obstacle.'],
          ['Otto restarts while walking.', 'The supply is too weak. Try another USB port or fresh alkaline cells.']
        ]
      }
    },
    {
      id: 'close',
      stage: 'e4',
      fig: '19-close',
      cs: {
        t: 'Zavřít hlavu',
        alt: 'Hotová hlava se nasazuje shora na tělo',
        need: [],
        do: [
          'Odpojte USB.',
          'Uložte kabely kolem držáku baterií, mimo štěrbiny pro západky hlavy.',
          'Zatlačte hlavu na tělo, až zacvakne.'
        ],
        check: ['Otto stojí rovně i po novém zapnutí.', 'Jde dopředu a nepadá.', 'Reaguje na ruku před očima.']
      },
      en: {
        t: 'Close the head',
        alt: 'The finished head goes onto the body from above',
        need: [],
        do: [
          'Unplug USB.',
          'Lay the wires around the battery holder, away from the slots for the head clips.',
          'Press the head onto the body until it clicks.'
        ],
        check: ['Otto stands straight after you restart it.', 'It walks forward without falling.', 'It reacts to your hand in front of its eyes.']
      }
    }
  ],
  trouble: {
    cs: [
      ['Po připojení něčeho zhasne kontrolka na Nanu.', 'Hned odpojte USB a hledejte zkrat, nejčastěji obráceně nasazený konektor.'],
      ['Neobjeví se žádný port.', 'Zkuste jiný USB kabel. Další řešení je v kroku <a href="#nano">Připravit Nano a počítač</a>.'],
      ['Otto stojí křivě.', 'O pár stupňů ho srovnáte v kroku <a href="#trim">Doladit serva</a>. Když to nestačí, servo nebylo <a href="#centre">vystředěné</a>.'],
      ['Něco nereaguje.', 'Porovnejte kabely s <a href="#wiring">tabulkou zapojení</a>.']
    ],
    en: [
      ['The Nano’s light goes out when you connect something.', 'Unplug USB at once and look for a short circuit, most often a connector pushed on the wrong way round.'],
      ['No port appears.', 'Try another USB cable. More fixes are in the step <a href="#nano">Set up the Nano and the computer</a>.'],
      ['Otto stands crooked.', 'A few degrees can be fixed in the step <a href="#trim">Trim the servos</a>. If that isn’t enough, the servo wasn’t <a href="#centre">centred</a>.'],
      ['Something doesn’t respond.', 'Compare the wires with the <a href="#wiring">wiring table</a>.']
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
<li>Otto DIY: <a href="https://github.com/OttoDIY/OttoDIYLib">OttoDIYLib 13.0.0</a> (knihovna, příklady, doladění), licence GPL-3.0. Ověřeno 26. 12. 2026.</li>
<li>Arduino: <a href="https://support.arduino.cc/hc/en-us/articles/4401874304274-Select-the-right-processor-for-Arduino-Nano">Select the right processor for Arduino Nano</a>. Ověřeno 26. 12. 2026.</li>
<li>Arduino: <a href="https://www.mouser.com/datasheet/2/595/Arduino_ArduinoBoardNano-1214669.pdf">parametry Arduina Nano (PDF)</a> (Vin doporučeno 7–12 V, limity 6–20 V, 40 mA na pin). Ověřeno 26. 12. 2026.</li>
<li>LaskaKit: <a href="https://www.laskakit.cz/en/jiangsu-huaneng-elec-qmb-09b-05--pasivni-bzucak-5v/">pasivní bzučák QMB-09B-05</a> (až 60 mA). Ověřeno 26. 12. 2026.</li>
</ol>
<p>Otto DIY: Camilo Parra Palacio a komunita Otto DIY, <a href="https://www.ottodiy.com">www.ottodiy.com</a>, licence <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Kresby z manuálu jsme ořízli, složili po krocích, očíslovali a místy doplnili; tištěné díly jsme nakreslili ze souborů STL projektu. Upravené obrázky jsou pod stejnou licencí. S projektem nejsme propojeni.</p>`,
    en: `<ol>
<li>Otto DIY: <a href="${REPO}/blob/${PIN}/OTTO_InstructionsManual_V04_arduino.pdf">instructions manual V04 (PDF)</a> and the <a href="${REPO}">project’s repository</a> (steps, screws, wiring, print files). Checked 26 Dec 2026.</li>
<li>Otto DIY: <a href="https://hackaday.io/project/11776-otto-diy">project page on Hackaday.io</a> (parts and print settings). Checked 26 Dec 2026.</li>
<li>Otto DIY: <a href="https://github.com/OttoDIY/OttoDIYLib">OttoDIYLib 13.0.0</a> (library, examples, trimming), GPL-3.0 licence. Checked 26 Dec 2026.</li>
<li>Arduino: <a href="https://support.arduino.cc/hc/en-us/articles/4401874304274-Select-the-right-processor-for-Arduino-Nano">Select the right processor for Arduino Nano</a>. Checked 26 Dec 2026.</li>
<li>Arduino: <a href="https://www.mouser.com/datasheet/2/595/Arduino_ArduinoBoardNano-1214669.pdf">Arduino Nano specifications (PDF)</a> (Vin 7–12 V recommended, 6–20 V limits, 40 mA per pin). Checked 26 Dec 2026.</li>
<li>LaskaKit: <a href="https://www.laskakit.cz/en/jiangsu-huaneng-elec-qmb-09b-05--pasivni-bzucak-5v/">passive buzzer QMB-09B-05</a> (up to 60 mA). Checked 26 Dec 2026.</li>
</ol>
<p>Otto DIY by Camilo Parra Palacio and the Otto DIY community, <a href="https://www.ottodiy.com">www.ottodiy.com</a>, licensed under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. We cropped the manual’s drawings, arranged them step by step, numbered them and added to them in places; the printed parts are drawn from the project’s STL files. The changed images are under the same licence. We are not affiliated with the project.</p>`
  }
};
