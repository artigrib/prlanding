// SO-101 build guide, one step per screen, both languages. Rendered by tools/guides/steps.mjs (step format: see
// tools/guides/openflexure.mjs); checked by tests/guide-so101.test.mjs. Extra fields: code (commands), pic (a site image
// instead of a figure), alias (old anchor -> new one), stages[..][2] and intro (texts of the home page timeline).
// {bt:...} and {sc:...} come from data/components/so101.json (tools/build.mjs). [n] = link to source n.
// Steps, screws and commands: the official LeRobot guide (source 1) and the SO-ARM100 repository (source 2).
export default {
  robot: 'so101',
  figs: 'img/assembly/so101/',
  authors: 'https://huggingface.co/docs/lerobot/so101',
  meta: {
    cs: {
      title: 'Sestavení SO-101: návod krok za krokem | printedrobotics.cz',
      description: 'Návod na sestavení robotické ruky SO-101 v sedmi etapách: tisk, ID serv, mechanika kloub po kloubu, elektronika a první pohyb s LeRobotem.',
      ogTitle: 'Sestavení SO-101 krok za krokem',
      ogDesc: 'Etapy stavby SO-101 s odhadem času, kontrolním seznamem a řešením nejčastějších chyb. Podle oficiálního návodu LeRobot a repozitáře SO-ARM100.',
      h: 'Sestavení SO-101',
      crumb: [['Návody', 'navody']],
      imageAlt: 'Robotická ruka SO-101, vizualizace z CAD projektu'
    },
    en: {
      title: 'SO-101 assembly guide, step by step | printedrobotics.cz',
      description: 'SO-101 robot arm assembly guide in seven stages: printing, servo IDs, joint-by-joint mechanics, electronics and first motion with LeRobot.',
      ogTitle: 'SO-101 assembly, step by step',
      ogDesc: 'The stages of an SO-101 build with time estimates, checklists and fixes for the most common mistakes. Based on the official LeRobot guide and the SO-ARM100 repository.',
      h: 'SO-101 assembly',
      crumb: [['Guides', 'navody']],
      imageAlt: 'The SO-101 robot arm, rendered from the CAD project'
    }
  },
  image: 'img/so101_white.jpg',
  date: '2026-10-29',
  modified: '2026-12-26',
  alias: {
    cs: { zdroje: 'sources', problemy: 'troubleshooting', prehled: 'about', sroubky: 'screws', 'co-vytisknout': 'print', instalace: 'install', 'jen-follower': 'follower-only' },
    en: { overview: 'about', 'what-to-print': 'print' }
  },
  cs: {
    name: 'SO-101',
    h1: 'Sestavení SO-101 krok za krokem',
    intro: 'Sedm etap, odhad {bt:total_lo} až {bt:total_hi} hodin práce',
    note: 'Sami jsme ji zatím nestavěli. Podle <a href="{authors}">oficiálního návodu LeRobot</a>. Do dílny si vezměte <a href="{root}navody/so101-sestaveni/kontrolni-seznam/">kontrolní seznam k vytištění</a>.',
    figNote: 'Vizualizace z CAD modelu ukazují follower, šrouby, deska a kabely jsou schematické.'
  },
  en: {
    name: 'SO-101',
    h1: 'SO-101 assembly, step by step',
    intro: 'Seven stages, an estimated {bt:total_lo} to {bt:total_hi} hours of work',
    note: 'We haven’t built it ourselves yet. Based on the <a href="{authors}">official LeRobot guide</a>. Take the <a href="{root}en/guides/so101-assembly/checklist/">printable checklist</a> to the workshop.',
    figNote: 'Renders from the CAD model show the follower; screws, board and cables are schematic.'
  },
  stages: [
    { id: 'e0', cs: ['Před stavbou', 'snadné', 'Nářadí, místo a kontrola serv'], en: ['Before you build', 'easy', 'Tools, workspace and a servo check'] },
    { id: 'e1', cs: ['Tisk', 'střední', 'Tisk dílů a odstranění podpor'], en: ['Printing', 'medium', 'Printing the parts and removing supports'] },
    { id: 'e2', cs: ['ID serv', 'snadné', 'Každé servo dostane vlastní ID, ještě před montáží'], en: ['Servo IDs', 'easy', 'Every servo gets its own ID, before assembly'] },
    {
      id: 'e3',
      cs: ['Mechanika', 'náročné', 'Kloub po kloubu: základna, rameno, loket, zápěstí, chapadlo'],
      en: ['Mechanics', 'hard', 'Joint by joint: base, shoulder, elbow, wrist, gripper']
    },
    { id: 'e4', cs: ['Elektronika', 'střední', 'Řetěz serv, řídicí deska a napájení'], en: ['Electronics', 'medium', 'Servo chain, driver board and power'] },
    { id: 'e5', cs: ['První pohyb', 'střední', 'Kalibrace a teleoperace'], en: ['First motion', 'medium', 'Calibration and teleoperation'] },
    {
      id: 'e6',
      cs: ['Simulace a realita', 'snadné', 'Co si dnes vyzkoušíte v simulaci a co ne'],
      en: ['Sim and real', 'easy', 'What you can try in the simulation today, and what you can’t']
    }
  ],
  steps: [
    {
      id: 'prepare',
      stage: 'e0',
      fig: '17-bought',
      parts: ['so101.tool.screwdriver', 'so101.fasteners'],
      cs: {
        t: 'Připravit nářadí a díly',
        alt: 'Sestavená ruka SO-101, šest kupovaných serv je oranžových, tištěné díly šedé',
        cap: 'Oranžová serva koupíte, šedé díly vytisknete.',
        need: [['', 'šroubováky PH0 a PH1'], ['', 'malý plochý šroubovák'], ['4×', 'svěrka ke stolu'], ['', 'počítač s USB']],
        do: [
          'Projděte <a href="{root}plan/so101/">nákupní seznam</a>. Máte všechny díly?',
          'Zkontrolujte zdroje: 5 V pro serva 7,4 V, 12 V jen pro 12V follower.[2]',
          'Připravte šrouby M2×6 a M3×6. Počty jsou v <a href="#screws">tabulce šroubů</a>.',
          'Prohlédněte si <a href="{root}sada/so101/">rozložený pohled</a> na všechny díly.'
        ],
        warn: 'Serva 12 V a 7,4 V nikdy nemíchejte na jednom zdroji ani sběrnici.[2]',
        more: [
          'Nářadí a zdroje podrobně',
          `<ul>
<li>Křížové šroubováky <b>PH0 a PH1</b>. Repozitář SO-ARM100 je výslovně doporučuje pro šrouby ruky.[2]</li>
<li>Malý plochý šroubovák nebo špachtle na odstranění podpor.[1]</li>
<li>Svěrky ke stolu: kusovník počítá se 4 pro pár (2 pro jednu ruku).[2]</li>
<li><b>Naše poznámka:</b> miska nebo krabička s přihrádkami na šrouby, dobré světlo, stůl, kam ruku později přišroubujete svěrkami, a počítač s USB-C.</li>
</ul>
<p><b>Napětí:</b> serva 7,4 V se napájí zdrojem 5 V. Follower lze postavit i se silnějšími servy 12 V (C018); pak potřebuje zdroj 12 V s proudem aspoň 5 A. Leader má u SO-101 vždy serva 7,4 V.[2]</p>`
        ],
        fix: [
          [
            'Chybí šrouby.',
            'Kusovník SO-ARM100 šrouby samostatně neuvádí; oficiální návod používá jen M2×6 a M3×6.[1,2] Zda jsou šrouby v balení serv, jsme zatím neověřili. Kolik jich na ruku potřebujete, ukazuje <a href="#screws">tabulka v etapě 3</a>; jako zálohu kupte sortiment křížových šroubů M2×6 a M3×6 s rezervou.'
          ]
        ]
      },
      en: {
        t: 'Get the tools and parts ready',
        alt: 'The assembled SO-101 arm with its six bought servos in orange and the printed parts in grey',
        cap: 'You buy the orange servos and print the grey parts.',
        need: [['', '#0 and #1 Phillips screwdrivers'], ['', 'small flat screwdriver'], ['4×', 'table clamp'], ['', 'computer with USB']],
        do: [
          'Go through the <a href="{root}en/plan/so101/">shopping list</a>. Do you have every part?',
          'Check the power supplies: 5 V for 7.4 V servos, 12 V only for a 12 V follower.[2]',
          'Get the M2×6 and M3×6 screws ready. The <a href="#screws">screw table</a> has the counts.',
          'Look through the <a href="{root}en/kit/so101/">exploded view</a> of every part.'
        ],
        warn: 'Never mix 12 V and 7.4 V servos on one supply or one bus.[2]',
        more: [
          'Tools and supplies in detail',
          `<ul>
<li>Phillips screwdrivers <b>#0 and #1</b>. The SO-ARM100 repository recommends exactly these for the arm’s screws.[2]</li>
<li>A small flat screwdriver or putty knife for removing supports.[1]</li>
<li>Table clamps: the bill of materials lists 4 for a pair (2 for one arm).[2]</li>
<li><b>Our note:</b> a tray or a box with compartments for screws, good light, a table you can clamp the arm to later, and a computer with USB-C.</li>
</ul>
<p><b>Voltage:</b> the 7.4 V servos run from a 5 V supply. The follower can also be built with stronger 12 V servos (C018); it then needs a 12 V supply rated at least 5 A. The SO-101 leader always uses 7.4 V servos.[2]</p>`
        ],
        fix: [
          [
            'Screws are missing.',
            'The SO-ARM100 bill of materials doesn’t list screws separately; the official guide only uses M2×6 and M3×6.[1,2] We haven’t confirmed that the screws come with the servos. The <a href="#screws">table in stage 3</a> shows how many each arm needs; as a backup, buy an assortment of M2×6 and M3×6 Phillips screws with some spares.'
          ]
        ]
      }
    },
    {
      id: 'variants',
      stage: 'e0',
      fig: '01-ids',
      parts: ['so101.servo.c018', 'so101.servo.c001', 'so101.servo.c044', 'so101.servo.c046'],
      cs: {
        t: 'Popsat serva',
        alt: 'Sestavená ruka SO-101, šest serv zvýrazněných oranžově se štítky ID 1 až ID 6 od základny po chapadlo',
        cap: 'Číslo na obrázku je ID kloubu: 1 základna, 2 rameno, 3 loket, 4 náklon zápěstí, 5 rotace zápěstí, 6 chapadlo.',
        need: [['12×', 'servo STS3215'], ['', 'štítky']],
        do: [
          'Každý balík serv držte zvlášť.',
          'Na každé servo napište kód z krabičky, L nebo F a číslo kloubu.',
          'Follower má šest stejných serv.',
          'Leader má tři různé převody. Kam který patří, ukazuje tabulka níže.[1]'
        ],
        warn: 'Serva vypadají stejně. Záměna se pozná až na sestavené ruce.',
        more: [
          'Tabulka převodů',
          `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="Převod serva pro každý kloub">
<table class="doc-t">
<thead><tr><th scope="col">ID</th><th scope="col">Kloub (název v LeRobot)</th><th scope="col">Follower 7,4 V (standard)</th><th scope="col">Follower 12 V</th><th scope="col">Leader (vždy 7,4 V)</th></tr></thead>
<tbody>
<tr><td class="n">1</td><th scope="row">Otočení základny (shoulder_pan)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/191 (C044)</td></tr>
<tr><td class="n">2</td><th scope="row">Rameno (shoulder_lift)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/345 (C001)</td></tr>
<tr><td class="n">3</td><th scope="row">Loket (elbow_flex)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/191 (C044)</td></tr>
<tr><td class="n">4</td><th scope="row">Zápěstí, náklon (wrist_flex)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/147 (C046)</td></tr>
<tr><td class="n">5</td><th scope="row">Zápěstí, rotace (wrist_roll)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/147 (C046)</td></tr>
<tr><td class="n">6</td><th scope="row">Chapadlo (gripper)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/147 (C046)</td></tr>
<tr><th scope="row" colspan="2">Zdroj</th><td>5 V (≥ 4 A)</td><td>12 V (≥ 5 A)</td><td>5 V (≥ 4 A)</td></tr>
</tbody>
</table>
</div>
<p class="src">Převody podle oficiálního návodu LeRobot, kódy C001, C044 a C046 podle kusovníku SO-ARM100, C018 podle stránky výrobce u prodejce.[1,2] Pro pár se standardním followerem: 7× C001 (1/345), 2× C044 (1/191), 3× C046 (1/147). S followerem 12 V: 6× C018 a pro leader 1× C001, 2× C044, 3× C046. <a href="{root}plan/so101/">Plán nákupu</a> umí obě varianty.</p>
<p>Zda je kód nebo převod vytištěný přímo na servu, jsme na skutečných kusech zatím neověřili.</p>`
        ],
        fix: [['Neumím rozeznat převod serva.', 'Neodhadujte podle vzhledu, serva vypadají stejně. Zeptejte se prodejce nebo dodavatele sady.']],
        check: [
          'Každý balík serv zvlášť, serva popsaná (kód, L/F, číslo kloubu podle tabulky).',
          'Zdroj odpovídá servům: 5 V pro 7,4 V serva, 12 V (5 A+) jen pro 12V serva followeru.',
          '2 řídicí desky serv, 2 kabely USB-C, svěrky.',
          'Šroubováky PH0 a PH1. Šrouby pro pár: {sc:pair_m2}× M2×6 a až {sc:pair_m3}× M3×6 (<a href="#screws">tabulka v etapě 3</a>).',
          'Prostudovaný <a href="{root}sada/so101/">rozložený pohled</a> nebo animace Sestavení.'
        ]
      },
      en: {
        t: 'Label the servos',
        alt: 'The assembled SO-101 arm, its six servos highlighted in orange with labels ID 1 to ID 6 from the base to the gripper',
        cap: 'The number is the joint’s ID: 1 base, 2 shoulder, 3 elbow, 4 wrist pitch, 5 wrist roll, 6 gripper.',
        need: [['12×', 'STS3215 servo'], ['', 'labels']],
        do: [
          'Keep every parcel of servos separate.',
          'On each servo write the code from its box, L or F and the joint number.',
          'The follower has six identical servos.',
          'The leader has three gear ratios. The table below shows which goes where.[1]'
        ],
        warn: 'The servos look the same. A mix-up only shows once the arm is assembled.',
        more: [
          'Gear-ratio table',
          `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="Servo gear ratio per joint">
<table class="doc-t">
<thead><tr><th scope="col">ID</th><th scope="col">Joint (LeRobot name)</th><th scope="col">Follower 7.4 V (standard)</th><th scope="col">Follower 12 V</th><th scope="col">Leader (always 7.4 V)</th></tr></thead>
<tbody>
<tr><td class="n">1</td><th scope="row">Base rotation (shoulder_pan)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/191 (C044)</td></tr>
<tr><td class="n">2</td><th scope="row">Shoulder (shoulder_lift)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/345 (C001)</td></tr>
<tr><td class="n">3</td><th scope="row">Elbow (elbow_flex)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/191 (C044)</td></tr>
<tr><td class="n">4</td><th scope="row">Wrist pitch (wrist_flex)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/147 (C046)</td></tr>
<tr><td class="n">5</td><th scope="row">Wrist roll (wrist_roll)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/147 (C046)</td></tr>
<tr><td class="n">6</td><th scope="row">Gripper (gripper)</th><td>1/345 (C001)</td><td>1/345 (C018)</td><td>1/147 (C046)</td></tr>
<tr><th scope="row" colspan="2">Power supply</th><td>5 V (≥ 4 A)</td><td>12 V (≥ 5 A)</td><td>5 V (≥ 4 A)</td></tr>
</tbody>
</table>
</div>
<p class="src">Ratios from the official LeRobot guide, codes C001, C044 and C046 from the SO-ARM100 bill of materials, C018 from the maker’s number on the shop page.[1,2] For a pair with the standard follower: 7× C001 (1/345), 2× C044 (1/191), 3× C046 (1/147). With a 12 V follower: 6× C018, and for the leader 1× C001, 2× C044, 3× C046. The <a href="{root}en/plan/so101/">buying plan</a> covers both.</p>
<p>We haven’t yet checked on real units whether the code or ratio is printed on the servo itself.</p>`
        ],
        fix: [['I can’t tell the gear ratio.', 'Don’t guess from the looks; the servos look the same. Ask the seller or the kit supplier.']],
        check: [
          'Every parcel of servos kept separate, servos labelled (code, L/F, joint number from the table).',
          'The supply matches the servos: 5 V for 7.4 V servos, 12 V (5 A+) only for 12 V follower servos.',
          '2 servo driver boards, 2 USB-C cables, clamps.',
          'Phillips #0 and #1 screwdrivers. Screws for a pair: {sc:pair_m2}× M2×6 and up to {sc:pair_m3}× M3×6 (<a href="#screws">table in stage 3</a>).',
          'You’ve looked through the <a href="{root}en/kit/so101/">exploded view</a> or the Assembly animation.'
        ]
      }
    },
    {
      id: 'gauge',
      stage: 'e1',
      fig: '18-pocket',
      cs: {
        t: 'Vytisknout měrku',
        alt: 'Základna ruky s prázdným lůžkem pro servo 1',
        cap: 'Měrka ukáže, jestli servo půjde do lůžka, jako je to v základně.',
        need: [['', 'PLA+'], ['1×', 'servo nebo kostka Lego 4×2']],
        do: [
          'Nastavte trysku 0,4 mm, vrstvu 0,2 mm a výplň 15 %.[2]',
          'Vytiskněte <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Gauge_0.STL"><code>Gauge_0.STL</code></a>.',
          'Zkuste do ní zasunout servo.',
          'Nesedí? Upravte tiskárnu dřív, než vytisknete celou ruku.[2]'
        ],
        more: [
          'Nastavení tisku a měrka na Lego',
          `<ul>
<li>Materiál <b>PLA+</b>, výplň <b>15 %</b>.</li>
<li>Tryska 0,4 mm s vrstvou 0,2 mm, nebo tryska 0,6 mm s vrstvou 0,4 mm.</li>
<li>Podpory všude, kromě sklonů nad 45° od vodorovné roviny. <b>V otvorech pro šrouby s vodorovnou osou podpory být nemají.</b></li>
<li>Orientaci řešit nemusíte: všechny díly leaderu nebo followeru jsou v jednom souboru, už natočené osou Z nahoru kvůli co nejmenším podporám. Soubory jsou pro podložku 220 × 220 mm (Ender) a 205 × 250 mm (Prusa).</li>
</ul>
<p><b>Serva ještě nemáte doma?</b> Vytiskněte měrku na kostku Lego 4×2: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_zero.STL"><code>Lego_Size_Test_02_zero.STL</code></a> a <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_minuspoint1.STL"><code>Lego_Size_Test_02_minuspoint1.STL</code></a>.[2]</p>`
        ],
        fix: [
          [
            'Servo nejde do lůžka nebo v něm volně sedí.',
            'Vytiskněte znovu měrku a upravte rozměrovou přesnost tiskárny. Naše poznámka: lůžko nebruste ani nevrtejte naslepo, servo pak drží jen šrouby.'
          ],
          [
            'Nemám tiskárnu.',
            'Repozitář odkazuje na tiskové služby; vytištěné díly prodávají i jiní prodejci (možnosti ukazuje <a href="{root}plan/so101/">plán nákupu</a>). My díly netiskneme ani neprodáváme.'
          ]
        ]
      },
      en: {
        t: 'Print the gauge',
        alt: 'The arm’s base with the empty pocket for servo 1',
        cap: 'The gauge shows whether a servo will fit a pocket like the one in the base.',
        need: [['', 'PLA+'], ['1×', 'servo or a 4×2 Lego brick']],
        do: [
          'Set a 0.4 mm nozzle, 0.2 mm layers and 15% infill.[2]',
          'Print <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Gauge_0.STL"><code>Gauge_0.STL</code></a>.',
          'Try sliding a servo into it.',
          'Doesn’t fit? Adjust the printer before you print a whole arm.[2]'
        ],
        more: [
          'Print settings and the Lego gauge',
          `<ul>
<li>Material <b>PLA+</b>, infill <b>15%</b>.</li>
<li>0.4 mm nozzle at 0.2 mm layers, or 0.6 mm nozzle at 0.4 mm layers.</li>
<li>Supports everywhere, except slopes steeper than 45° to the horizontal. <b>No supports in screw holes with a horizontal axis.</b></li>
<li>No need to orient anything: all leader or follower parts are in a single file, already oriented Z-up to minimise supports. There are files for 220 × 220 mm beds (Ender) and 205 × 250 mm beds (Prusa).</li>
</ul>
<p><b>Servos not here yet?</b> Print the gauge for a 4×2 Lego brick: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_zero.STL"><code>Lego_Size_Test_02_zero.STL</code></a> and <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_minuspoint1.STL"><code>Lego_Size_Test_02_minuspoint1.STL</code></a>.[2]</p>`
        ],
        fix: [
          [
            'The servo won’t go in, or sits loose.',
            'Print the gauge again and adjust your printer’s dimensional accuracy. Our note: don’t sand or drill the pocket blindly, or only the screws will hold the servo.'
          ],
          [
            'No printer.',
            'The repository links to printing services; other sellers also sell printed parts (the <a href="{root}en/plan/so101/">buying plan</a> shows the options). We don’t print or sell parts ourselves.'
          ]
        ]
      }
    },
    {
      id: 'print',
      stage: 'e1',
      fig: '19-printed',
      parts: ['so101.printed.follower', 'so101.printed.leader', 'so101.printed.follower+leader', 'so101.printed'],
      cs: {
        t: 'Vytisknout obě ruce',
        alt: 'Sestavená ruka SO-101, tištěné díly jsou oranžové, serva tmavě šedá',
        cap: 'Oranžové díly vytisknete. Leader má místo čelistí rukojeť.',
        need: [['', 'PLA+'], ['2×', 'destička pro řídicí desku']],
        do: [
          'Podložka 220 × 220 mm: vytiskněte <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Ender_Follower_SO101.stl">follower</a> a <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Ender_Leader_SO101.stl">leader</a>.',
          'Podložka 205 × 250 mm: vytiskněte <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Prusa_Follower_SO101.stl">follower</a> a <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Prusa_Leader_SO101.stl">leader</a>.',
          'Přidejte 2× <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Individual/WaveShare_Mounting_Plate_SO101.stl">destičku pro řídicí desku</a>.',
          'Odstraňte podpory. Otvory pro šrouby a lůžka serv musí být čisté.'
        ],
        more: [
          'Všechny soubory',
          `<p>Cesty v <a href="https://github.com/TheRobotStudio/SO-ARM100">repozitáři SO-ARM100</a> (ověřeno 30. 10. 2026). Z každé dvojice měrek a ze souborů rukou si vyberte jeden podle podložky:[2]</p>
<ul>
<li>Měrka na servo: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Gauge_0.STL"><code>STL/Gauges/Gauge_0.STL</code></a> a <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Gauge_tight_1.STL"><code>Gauge_tight_1.STL</code></a>; nebo na Lego: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_zero.STL"><code>Lego_Size_Test_02_zero.STL</code></a> a <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_minuspoint1.STL"><code>Lego_Size_Test_02_minuspoint1.STL</code></a>.</li>
<li>Follower: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Ender_Follower_SO101.stl"><code>STL/SO101/Follower/Ender_Follower_SO101.stl</code></a> (podložka 220 × 220 mm) nebo <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Prusa_Follower_SO101.stl"><code>Prusa_Follower_SO101.stl</code></a> (205 × 250 mm).</li>
<li>Leader: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Ender_Leader_SO101.stl"><code>STL/SO101/Leader/Ender_Leader_SO101.stl</code></a> nebo <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Prusa_Leader_SO101.stl"><code>Prusa_Leader_SO101.stl</code></a>.</li>
<li>Destička pro řídicí desku, 1× na ruku: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Individual/WaveShare_Mounting_Plate_SO101.stl"><code>STL/SO101/Individual/WaveShare_Mounting_Plate_SO101.stl</code></a> (pro desku Seeed <code>Seeedstudio_Mounting_Plate_SO101.stl</code>). Repozitář ji vede mezi společnými díly; zda je i v souboru celé ruky, jsme neověřili, proto ji počítejte zvlášť.</li>
</ul>
<p class="src">Pro tiskárny Bambu Lab A1 mini jsou ve stejných složkách soubory <code>BambuLabA1mini_…_SO101.stl</code>. Jednotlivé díly najdete ve složce <code>STL/SO101/Individual</code>.</p>`
        ],
        fix: [['Podpora zůstala v otvoru.', 'Opatrně ji vyrýpněte malým šroubovákem.[1] Naše poznámka: otvor nevrtejte větším vrtákem, šroub M2 by v něm nedržel.']],
        check: [
          'Tiskárna kalibrovaná, podložka čistá a suchá.',
          'Měrka 0 sedí na servo (nebo Lego) podle videa v repozitáři.',
          'Vytištěný soubor leaderu i followeru pro vaši velikost podložky a 2 destičky pro řídicí desky.',
          'Podpory odstraněné, otvory pro šrouby a lůžka serv čisté.'
        ]
      },
      en: {
        t: 'Print both arms',
        alt: 'The assembled SO-101 arm with the printed parts in orange and the servos in dark grey',
        cap: 'You print the orange parts. The leader has a handle instead of jaws.',
        need: [['', 'PLA+'], ['2×', 'plate for the driver board']],
        do: [
          '220 × 220 mm bed: print the <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Ender_Follower_SO101.stl">follower</a> and the <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Ender_Leader_SO101.stl">leader</a>.',
          '205 × 250 mm bed: print the <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Prusa_Follower_SO101.stl">follower</a> and the <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Prusa_Leader_SO101.stl">leader</a>.',
          'Add 2× the <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Individual/WaveShare_Mounting_Plate_SO101.stl">driver board plate</a>.',
          'Remove the supports. Screw holes and servo pockets must be clean.'
        ],
        more: [
          'All the files',
          `<p>Paths in the <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100 repository</a> (checked 30 Oct 2026). Pick one of each pair of gauges and one arm file per arm to suit your bed:[2]</p>
<ul>
<li>Servo gauge: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Gauge_0.STL"><code>STL/Gauges/Gauge_0.STL</code></a> and <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Gauge_tight_1.STL"><code>Gauge_tight_1.STL</code></a>; or Lego: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_zero.STL"><code>Lego_Size_Test_02_zero.STL</code></a> and <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/Gauges/Lego_Size_Test_02_minuspoint1.STL"><code>Lego_Size_Test_02_minuspoint1.STL</code></a>.</li>
<li>Follower: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Ender_Follower_SO101.stl"><code>STL/SO101/Follower/Ender_Follower_SO101.stl</code></a> (220 × 220 mm bed) or <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Follower/Prusa_Follower_SO101.stl"><code>Prusa_Follower_SO101.stl</code></a> (205 × 250 mm).</li>
<li>Leader: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Ender_Leader_SO101.stl"><code>STL/SO101/Leader/Ender_Leader_SO101.stl</code></a> or <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Leader/Prusa_Leader_SO101.stl"><code>Prusa_Leader_SO101.stl</code></a>.</li>
<li>Plate for the driver board, 1 per arm: <a href="https://github.com/TheRobotStudio/SO-ARM100/blob/main/STL/SO101/Individual/WaveShare_Mounting_Plate_SO101.stl"><code>STL/SO101/Individual/WaveShare_Mounting_Plate_SO101.stl</code></a> (for the Seeed board <code>Seeedstudio_Mounting_Plate_SO101.stl</code>). The repository lists it with the common parts; we haven’t checked whether the whole-arm file contains it, so plan it as a separate print.</li>
</ul>
<p class="src">For Bambu Lab A1 mini printers the same folders have <code>BambuLabA1mini_…_SO101.stl</code> files. Single parts are in <code>STL/SO101/Individual</code>.</p>`
        ],
        fix: [['Support left in a hole.', 'Pick it out carefully with a small screwdriver.[1] Our note: don’t drill the hole bigger, an M2 screw won’t hold in it.']],
        check: [
          'Printer calibrated, bed clean and dry.',
          'Gauge 0 fits the servo (or Lego brick) as in the repository’s video.',
          'Leader and follower files printed for your bed size, plus 2 plates for the driver boards.',
          'Supports removed, screw holes and servo pockets clean.'
        ]
      }
    },
    {
      id: 'install',
      stage: 'e2',
      fig: '22-ports.svg',
      parts: ['so101.bus_board', 'so101.usb_c'],
      cs: {
        t: 'Nainstalovat LeRobot',
        alt: 'Počítač připojený dvěma oranžovými kabely USB ke dvěma řídicím deskám, L a F',
        cap: 'Každá ruka má vlastní desku a vlastní port. L je leader, F follower. Schéma.',
        need: [['2×', 'řídicí deska'], ['2×', 'kabel USB-C'], ['', 'Python 3.12']],
        do: [
          'Spusťte příkazy níže.[1,3]',
          'Příkaz <code>lerobot-find-port</code> vás vyzve k odpojení kabelu USB. Vypíše port té desky.',
          'Zopakujte ho pro druhou desku.',
          'Zapište si oba porty.'
        ],
        code: `python3.12 -m venv .venv-lerobot
source .venv-lerobot/bin/activate
pip install "lerobot[feetech,core-scripts]==0.6.1"
lerobot-find-port`,
        more: [
          'Windows, macOS a přístup k portu',
          `<p>Instalace: Python 3.12 a LeRobot 0.6.1 z PyPI. Stejný postup používají všechny naše návody k SO-101 (sestavení, <a href="{root}navody/so101-lerobot-prvni-kroky/">první kroky</a> i <a href="{root}navody/so101-lerobot-simulace/">simulace</a>), verzi držíme pevně na té, kterou jsme ověřili proti virtuální ruce.[3,1]</p>
<pre tabindex="0"><code>python3.12 -m venv .venv-lerobot
source .venv-lerobot/bin/activate
pip install "lerobot[feetech,core-scripts]==0.6.1"</code></pre>
<p class="src">Windows: <code>py -3.12 -m venv .venv-lerobot</code> a <code>.venv-lerobot\\Scripts\\activate</code>. Oficiální návod doporučuje prostředí conda (Miniforge); funguje stejně, jen místo <code>venv</code> použijete <code>conda create -n lerobot python=3.12</code>. Program <code>ffmpeg</code> potřebujete až pro nahrávání videa z kamer, k prvnímu pohybu ne (Linux <code>sudo apt install ffmpeg</code>, macOS <code>brew install ffmpeg</code>).</p>
<p>Port každé řídicí desky najdete příkazem <code>lerobot-find-port</code> (vyzve vás k odpojení USB). Na Linuxu vypadá jako <code>/dev/ttyACM0</code>, na macOS <code>/dev/tty.usbmodem…</code>, na Windows <code>COM3</code>. V příkladech dál píšeme <code>/dev/ttyACM0</code> pro follower a <code>/dev/ttyACM1</code> pro leader: nahraďte je svými. Na Linuxu může být potřeba přístup k portu: <code>sudo chmod 666 /dev/ttyACM0</code>.[1]</p>
<p class="src">Naše poznámka k Windows: když se po připojení desky v Správci zařízení neobjeví nový port COM, chybí ovladač převodníku USB–sériová linka. Desky Waveshare používají čipy WCH (CH343 nebo CH340); který má právě vaše deska, jsme neověřili, podívejte se na popisek čipu na desce a ovladač stáhněte od výrobce WCH.</p>`
        ]
      },
      en: {
        t: 'Install LeRobot',
        alt: 'A computer connected by two orange USB cables to two driver boards, L and F',
        cap: 'Each arm has its own board and its own port. L is the leader, F the follower. Diagram.',
        need: [['2×', 'driver board'], ['2×', 'USB-C cable'], ['', 'Python 3.12']],
        do: [
          'Run the commands below.[1,3]',
          '<code>lerobot-find-port</code> asks you to unplug the USB cable, then prints that board’s port.',
          'Repeat it for the other board.',
          'Write both ports down.'
        ],
        code: `python3.12 -m venv .venv-lerobot
source .venv-lerobot/bin/activate
pip install "lerobot[feetech,core-scripts]==0.6.1"
lerobot-find-port`,
        more: [
          'Windows, macOS and port access',
          `<p>Installation: Python 3.12 and LeRobot 0.6.1 from PyPI. All our SO-101 guides use the same steps (assembly, <a href="{root}en/guides/so101-lerobot-first-steps/">first steps</a> and <a href="{root}en/guides/so101-lerobot-simulation/">simulation</a>); we pin the version we tested against the virtual arm.[3,1]</p>
<pre tabindex="0"><code>python3.12 -m venv .venv-lerobot
source .venv-lerobot/bin/activate
pip install "lerobot[feetech,core-scripts]==0.6.1"</code></pre>
<p class="src">Windows: <code>py -3.12 -m venv .venv-lerobot</code> and <code>.venv-lerobot\\Scripts\\activate</code>. The official guide recommends a conda environment (Miniforge); that works the same way, with <code>conda create -n lerobot python=3.12</code> instead of <code>venv</code>. You need <code>ffmpeg</code> only later, for recording camera video, not for the first motion (Linux <code>sudo apt install ffmpeg</code>, macOS <code>brew install ffmpeg</code>).</p>
<p>Find the port of each driver board with <code>lerobot-find-port</code> (it asks you to unplug the USB cable). On Linux it looks like <code>/dev/ttyACM0</code>, on macOS <code>/dev/tty.usbmodem…</code>, on Windows <code>COM3</code>. In the examples below we write <code>/dev/ttyACM0</code> for the follower and <code>/dev/ttyACM1</code> for the leader: replace them with yours. On Linux you may need to grant access to the port: <code>sudo chmod 666 /dev/ttyACM0</code>.[1]</p>
<p class="src">Our note on Windows: if no new COM port shows up in Device Manager after you plug in the board, the USB-to-serial driver is missing. Waveshare boards use WCH chips (CH343 or CH340); we haven’t checked which one your board has, so read the marking on the chip and get the driver from WCH.</p>`
        ]
      }
    },
    {
      id: 'ids',
      stage: 'e2',
      fig: '02-one-servo',
      cs: {
        t: 'Zapsat ID do serv',
        alt: 'Jedno servo s ID 6 připojené kabelem k řídicí desce, žádné další servo v řetězu',
        cap: 'K desce je připojené vždy jen jedno servo. Začíná se chapadlem, ID 6.',
        need: [['12×', 'servo'], ['12×', '3pinový kabel'], ['', 'zdroj']],
        do: [
          'Na desce Waveshare dejte obě propojky na kanál B.[1]',
          'Spusťte příkaz pro follower, se svým portem.',
          'Připojte jen servo, které si skript řekne, a stiskněte Enter.',
          'Pokračujte od ID 6 k ID 1. Pak totéž s leaderem.[1]',
          'Kabel nechte v každém servu zapojený.'
        ],
        code: `lerobot-setup-motors \\
    --robot.type=so101_follower \\
    --robot.port=/dev/ttyACM0

lerobot-setup-motors \\
    --teleop.type=so101_leader \\
    --teleop.port=/dev/ttyACM1`,
        warn: 'Než servo přepojíte, vytáhněte zdroj.',
        more: [
          'Co skript kontroluje',
          `<p class="src">LeRobot před zápisem ID ověří jen to, že mluví se servem STS3215; napětí ani převod nepozná. Variantu proto hlídejte podle popisků z etapy 0.</p>
<p>Skript vás vyzve „Connect the controller board to the 'gripper' motor only and press enter.“ Připojte <b>jen jedno servo</b>, bez dalšího serva v řetězu. Začíná se chapadlem (ID 6) a končí otočením základny (ID 1).[1] Naše poznámka: zatímco skript čeká na Enter, můžete zdroj vytáhnout a servo přepojit bez napětí; před stisknutím Enteru zdroj zase zapojte.</p>`
        ],
        more2: [
          'Vyzkoušet nanečisto',
          '<p>Skutečná serva nastavuje LeRobot příkazem <code>lerobot-setup-motors</code> (níže). <b>Nanečisto:</b> celý postup (port, ID, kalibrace, test) si můžete předem projít v <a href="{root}sim/so101/nastaveni/">průvodci Nastavení serv nanečisto</a>. Emulovaná serva mají po „vybalení“ všechna ID 1 jako skutečná a průvodce umí nasimulovat i typické poruchy.</p>'
        ],
        fix: [
          ['Chyba při zápisu ID.', 'Zkontrolujte zdroj, kabel USB a 3pinový kabel k servu. Mezi kroky zkontrolujte, že se zdroj při manipulaci s deskou neodpojil.[1]'],
          ['Deska Waveshare nekomunikuje.', 'Propojky musí být na kanálu B (USB).[1]'],
          [
            'Odpovídá víc serv nebo žádné.',
            'K desce bylo připojeno víc serv najednou, nebo servo zůstalo v řetězu. V průvodci nanečisto si tuto poruchu (duplicitní ID) můžete vyzkoušet.'
          ],
          ['Serva z jiného robota.', 'Mají jiné ID a rychlost sběrnice, nastavte je tímto krokem znovu.[1]']
        ],
        check: [
          'LeRobot nainstalovaný, port obou desek zapsaný.',
          'U desky Waveshare jsou obě propojky (jumpery) na kanálu <b>B</b> (USB).',
          'Všech 6 serv followeru má ID 6 až 1 a štítek s číslem.',
          'Všech 6 serv leaderu má ID 6 až 1 a štítek s číslem. Leader a follower nemíchejte.',
          'Do každého serva je zapojený jeden 3pinový kabel (oficiální návod to doporučuje před montáží).'
        ]
      },
      en: {
        t: 'Write the servo IDs',
        alt: 'A single servo with ID 6 connected to the driver board by one cable, no other servo in the chain',
        cap: 'Only one servo is connected to the board at a time. You start with the gripper, ID 6.',
        need: [['12×', 'servo'], ['12×', '3-pin cable'], ['', 'power supply']],
        do: [
          'On a Waveshare board set both jumpers to channel B.[1]',
          'Run the command for the follower, with your port.',
          'Connect only the servo the script asks for and press Enter.',
          'Go from ID 6 down to ID 1. Then do the same for the leader.[1]',
          'Leave the cable plugged into each servo.'
        ],
        code: `lerobot-setup-motors \\
    --robot.type=so101_follower \\
    --robot.port=/dev/ttyACM0

lerobot-setup-motors \\
    --teleop.type=so101_leader \\
    --teleop.port=/dev/ttyACM1`,
        warn: 'Unplug the power supply before you switch servos.',
        more: [
          'What the script checks',
          `<p class="src">Before writing an ID, LeRobot only checks that it is talking to an STS3215; it cannot tell the voltage or the gear ratio. Keep track of the variant with the labels from stage 0.</p>
<p>The script prompts “Connect the controller board to the 'gripper' motor only and press enter.” Connect <b>only one servo</b>, with nothing else daisy-chained to it. It starts with the gripper (ID 6) and ends with the base rotation (ID 1).[1] Our note: while the script waits for Enter, you can unplug the power supply and move the cable to the next servo with no power on; plug the supply back in before you press Enter.</p>`
        ],
        more2: [
          'Try a dry run',
          '<p>LeRobot sets up the real servos with <code>lerobot-setup-motors</code> (below). <b>Dry run:</b> you can go through the whole process (port, IDs, calibration, test) first in the <a href="{root}sim/so101/nastaveni/?lang=en">servo setup dry run</a>. Out of the box the emulated servos all have ID 1, like the real ones, and the wizard can simulate typical faults too.</p>'
        ],
        fix: [
          [
            'Error while writing the ID.',
            'Check the power supply, the USB cable and the 3-pin cable to the servo. Between steps, check that the supply didn’t come loose while you handled the board.[1]'
          ],
          ['The Waveshare board doesn’t respond.', 'The jumpers must be on channel B (USB).[1]'],
          ['Several servos answer, or none.', 'More than one servo was connected, or a servo was still daisy-chained. You can try this fault (Duplicate ID) in the dry run.'],
          ['Servos from another robot.', 'They have a different ID and bus speed; set them up again with this step.[1]']
        ],
        check: [
          'LeRobot installed, the port of both boards written down.',
          'On a Waveshare board both jumpers are on channel <b>B</b> (USB).',
          'All 6 follower servos have IDs 6 to 1 and a numbered label.',
          'All 6 leader servos have IDs 6 to 1 and a numbered label. Don’t mix leader and follower.',
          'One 3-pin cable plugged into every servo (the official guide recommends this before assembly).'
        ]
      }
    },
    {
      id: 'horns',
      stage: 'e3',
      fig: '03-horns',
      cs: {
        t: 'Nasadit horny na serva',
        alt: 'Servo STS3215 s oběma horny zvýrazněnými oranžově, horní horn se šroubem M3×6 uprostřed a ryskou',
        cap: 'Horní horn drží jeden šroub, spodní žádný. Ryska je jen pro orientaci.',
        need: [['4×', 'servo ID 1 až 4'], ['4×', 'M3×6'], ['8×', 'horn']],
        do: [
          'Vezměte serva 1 až 4 jedné ruky. Horn je otočný kotouč serva. Nasaďte ho rovně, až dosedne na drážky hřídele.',
          'Horní horn přišroubujte 1× M3×6.',
          'Spodní horn zůstává bez šroubu.[1]',
          'Serva 5 a 6 dostanou horny až po vložení do zápěstí a chapadla.'
        ],
        more: [
          'Tabulka šroubů',
          `<p>Kolik šroubů který krok spotřebuje, sečteno z kroků oficiálního návodu.[1] Stejnou tabulku používá <a href="{root}plan/so101/">plán nákupu</a> i kontrolní seznam.</p>
{sc:table}
<p class="src">Pro pár: {sc:pair_m2}× M2×6 a až {sc:pair_m3}× M3×6. {sc:counting} {sc:included} Mějte rezervu: drobné šrouby se snadno ztratí.</p>`,
          'screws'
        ],
        more2: [
          'Videa a animace',
          `<p>Kroky a šrouby jsou z oficiálního návodu; u každého kloubu je tam krátké video.[1] Animaci v pořadí oficiálního návodu spustíte na stránce <a href="{root}sada/so101/">SO-101</a> tlačítkem Sestavení, nebo v <a href="{root}sim/so101/">simulaci</a> přes „Z čeho se ruka skládá“.</p>
<p><b>Obecná pravidla.</b> Oficiální návod používá jen dvě velikosti šroubů: <b>M2×6</b> (nejmenší) hlavně na uchycení serv a držáků a <b>M3×6</b> na horny (otočné páky serv) a díly připevněné k hornům. U serv se dvěma horny se šroubem zajišťuje jen horní; spodní horn je bez šroubu.[1]</p>`
        ],
        fix: [
          [
            'Horn a nulová poloha.',
            'Oficiální návod žádnou nulovou polohu hornu při montáži nepředepisuje: střed rozsahu se nastaví až kalibrací (etapa 5), kdy LeRobot zapíše do serva posun tak, aby střed kloubu odpovídal polovině otáčky.[5] Naše poznámka: hlídejte hlavně, aby horn dosedl celou drážkou na hřídel a nebyl nasazený šikmo.'
          ],
          [
            'Strhnutý závit v plastu.',
            'Naše poznámka: šrouby M2 a M3 se řežou přímo do plastu. Dotahujte jen do odporu, ne silou. Strhnutý otvor obvykle znamená vytisknout díl znovu.'
          ],
          ['Šroub nejde dotáhnout nebo něco drhne.', 'Naše poznámka: zkontrolujte délku; delší šroub než 6 mm může narazit dovnitř serva nebo prorazit plast.']
        ]
      },
      en: {
        t: 'Fit the horns to the servos',
        alt: 'An STS3215 servo with both horns highlighted in orange, the top horn with an M3×6 screw in the middle and a reference mark',
        cap: 'One screw holds the top horn, none the bottom one. The mark is only for orientation.',
        need: [['4×', 'servo ID 1 to 4'], ['4×', 'M3×6'], ['8×', 'horn']],
        do: [
          'Take servos 1 to 4 of one arm. The horn is the servo’s rotating disc. Fit it straight, fully onto the shaft splines.',
          'Secure the top horn with 1× M3×6.',
          'The bottom horn gets no screw.[1]',
          'Servos 5 and 6 get their horns once they are in the wrist and gripper.'
        ],
        more: [
          'Screw table',
          `<p>How many screws each step uses, added up from the steps of the official guide.[1] The <a href="{root}en/plan/so101/">buying plan</a> and the checklist use the same table.</p>
{sc:table}
<p class="src">For a pair: {sc:pair_m2}× M2×6 and up to {sc:pair_m3}× M3×6. {sc:counting} {sc:included} Keep some spares: small screws get lost easily.</p>`,
          'screws'
        ],
        more2: [
          'Videos and animation',
          `<p>Steps and screws are from the official guide, which has a short video for each joint.[1] Play an animation in the official order on the <a href="{root}en/kit/so101/">SO-101</a> page with the Assembly button, or in the <a href="{root}sim/so101/?lang=en">simulation</a> under “What the arm is made of”.</p>
<p><b>General rules.</b> The official guide uses just two screw sizes: <b>M2×6</b> (the smallest) mostly to hold servos and holders, and <b>M3×6</b> for the horns (the servo’s rotating disc) and the parts fixed to them. On servos with two horns only the top one gets a screw; the bottom horn has none.[1]</p>`
        ],
        fix: [
          [
            'Horn and zero position.',
            'The official guide doesn’t prescribe a horn zero position during assembly: the middle of the range is set by calibration (stage 5), when LeRobot writes an offset to the servo so that the middle of the joint is half a turn.[5] Our note: what matters is that the horn sits fully on the shaft splines and isn’t fitted at an angle.'
          ],
          [
            'Stripped plastic.',
            'Our note: the M2 and M3 screws cut their own thread in the plastic. Tighten until you feel resistance, not by force. A stripped hole usually means reprinting the part.'
          ],
          ['A screw won’t tighten or something rubs.', 'Our note: check the length; a screw longer than 6 mm can hit the inside of the servo or break through the plastic.']
        ]
      }
    },
    {
      id: 'j1-servo',
      stage: 'e3',
      fig: '04-j1-servo',
      cs: {
        t: 'Vložit servo 1 do základny',
        alt: 'Kloub 1: servo 1 se zasouvá shora do šedé základny, 4 šrouby M2×6',
        cap: 'Dva šrouby shora, dva zespodu.',
        need: [['1×', 'servo ID 1'], ['1×', 'základna'], ['4×', 'M2×6']],
        do: ['Zkontrolujte, že je v servu zapojený kabel.', 'Servo zasuňte shora do základny.', 'Přišroubujte ho 4× M2×6: dva shora, dva zespodu.[1]'],
        fix: [
          [
            'Kabel se zasekává nebo vypadává.',
            'Zapojte kabel do serva dřív, než servo zasunete do dílu, jak doporučuje oficiální návod.[1] Naše poznámka: nechte u každého kloubu malou smyčku, aby kabel při pohybu netahal za konektor.'
          ]
        ]
      },
      en: {
        t: 'Put servo 1 into the base',
        alt: 'Joint 1: servo 1 slides into the grey base from above, 4 M2×6 screws',
        cap: 'Two screws from the top, two from the bottom.',
        need: [['1×', 'servo ID 1'], ['1×', 'base'], ['4×', 'M2×6']],
        do: ['Check that the cable is plugged into the servo.', 'Slide the servo into the base from above.', 'Fix it with 4× M2×6: two from the top, two from the bottom.[1]'],
        fix: [
          [
            'A cable snags or pops out.',
            'Plug the cable into the servo before sliding the servo into the part, as the official guide recommends.[1] Our note: leave a small loop at each joint so the cable doesn’t pull on the connector as it moves.'
          ]
        ]
      }
    },
    {
      id: 'j1-holder',
      stage: 'e3',
      fig: '05-j1-holder',
      cs: {
        t: 'Nasunout držák serva 1',
        alt: 'Kloub 1: první držák serva se nasouvá shora přes servo 1, 2 šrouby M2×6',
        cap: 'Z každé strany jeden šroub.',
        need: [['1×', 'držák serva základny'], ['2×', 'M2×6']],
        do: ['Držák nasuňte shora přes servo 1.', 'Přišroubujte ho 2× M2×6, z každé strany jeden.[1]']
      },
      en: {
        t: 'Slide on the holder of servo 1',
        alt: 'Joint 1: the first motor holder slides down over servo 1, 2 M2×6 screws',
        cap: 'One screw on each side.',
        need: [['1×', 'base motor holder'], ['2×', 'M2×6']],
        do: ['Slide the holder over servo 1 from above.', 'Fix it with 2× M2×6, one on each side.[1]']
      }
    },
    {
      id: 'j1-shoulder',
      stage: 'e3',
      fig: '06-j1-shoulder',
      cs: {
        t: 'Připevnit rameno',
        alt: 'Kloub 1: díl ramene a držák serva ramene se nasazují shora na horn serva 1, šrouby M3×6 shora a zespodu',
        cap: 'Šrouby shora (1) a zespodu (2).',
        need: [['1×', 'díl ramene'], ['1×', 'držák serva ramene'], ['8×', 'M3×6']],
        do: ['Díl ramene nasaďte na horn serva 1.', 'Dotáhněte 4× M3×6 shora.', 'Dotáhněte 4× M3×6 zespodu.', 'Přidejte držák serva ramene.[1]']
      },
      en: {
        t: 'Attach the shoulder',
        alt: 'Joint 1: the shoulder part and the shoulder motor holder go onto the horn of servo 1 from above, M3×6 screws on top and underneath',
        cap: 'Screws on top (1) and underneath (2).',
        need: [['1×', 'shoulder part'], ['1×', 'shoulder motor holder'], ['8×', 'M3×6']],
        do: ['Place the shoulder part on the horn of servo 1.', 'Tighten 4× M3×6 on top.', 'Tighten 4× M3×6 underneath.', 'Add the shoulder motor holder.[1]']
      }
    },
    {
      id: 'j2-servo',
      stage: 'e3',
      fig: '07-j2-servo',
      cs: {
        t: 'Vložit servo 2 do ramene',
        alt: 'Kloub 2: servo 2 se zasouvá shora do držáku na rameni, 4 šrouby M2×6',
        cap: 'Servo jde do držáku shora.',
        need: [['1×', 'servo ID 2'], ['4×', 'M2×6']],
        do: ['Servo 2 zasuňte shora do držáku.', 'Přišroubujte ho 4× M2×6.[1]']
      },
      en: {
        t: 'Put servo 2 into the shoulder',
        alt: 'Joint 2: servo 2 slides into the holder on the shoulder from above, 4 M2×6 screws',
        cap: 'The servo goes into the holder from above.',
        need: [['1×', 'servo ID 2'], ['4×', 'M2×6']],
        do: ['Slide servo 2 into the holder from above.', 'Fix it with 4× M2×6.[1]']
      }
    },
    {
      id: 'j2-arm',
      stage: 'e3',
      fig: '08-j2-upper-arm',
      cs: {
        t: 'Připevnit horní rameno',
        alt: 'Kloub 2: horní rameno se nasazuje na horn serva 2, šrouby M3×6',
        cap: '4 + 4 znamená čtyři šrouby z každé strany.',
        need: [['1×', 'horní rameno'], ['8×', 'M3×6']],
        do: ['Horní rameno nasaďte na horny serva 2.', 'Přišroubujte ho 4× M3×6 z jedné strany.', 'Dalších 4× M3×6 dejte z druhé strany.[1]']
      },
      en: {
        t: 'Attach the upper arm',
        alt: 'Joint 2: the upper arm goes onto the horn of servo 2, M3×6 screws',
        cap: '4+4 means four screws on each side.',
        need: [['1×', 'upper arm'], ['8×', 'M3×6']],
        do: ['Place the upper arm on the horns of servo 2.', 'Fix it with 4× M3×6 on one side.', 'Add another 4× M3×6 on the other side.[1]']
      }
    },
    {
      id: 'j3-servo',
      stage: 'e3',
      fig: '09-j3-servo',
      cs: {
        t: 'Vložit servo 3 do lokte',
        alt: 'Kloub 3: servo 3 se vkládá do horního konce horního ramene, 4 šrouby M2×6',
        cap: 'Servo jde do horního konce ramene.',
        need: [['1×', 'servo ID 3'], ['4×', 'M2×6']],
        do: ['Servo 3 vložte do horního konce ramene.', 'Přišroubujte ho 4× M2×6.[1]']
      },
      en: {
        t: 'Put servo 3 into the elbow',
        alt: 'Joint 3: servo 3 goes into the top end of the upper arm, 4 M2×6 screws',
        cap: 'The servo goes into the top end of the upper arm.',
        need: [['1×', 'servo ID 3'], ['4×', 'M2×6']],
        do: ['Put servo 3 into the top end of the upper arm.', 'Fix it with 4× M2×6.[1]']
      }
    },
    {
      id: 'j3-forearm',
      stage: 'e3',
      fig: '10-j3-forearm',
      cs: {
        t: 'Připevnit předloktí',
        alt: 'Kloub 3: předloktí se nasazuje na horn serva 3, šrouby M3×6',
        cap: 'Čtyři šrouby z každé strany.',
        need: [['1×', 'předloktí'], ['8×', 'M3×6']],
        do: ['Předloktí nasaďte na horny serva 3.', 'Přišroubujte ho 4× M3×6 z každé strany.[1]', 'Pohněte kloubem rukou. Kabel se nesmí nikde skřípnout.']
      },
      en: {
        t: 'Attach the forearm',
        alt: 'Joint 3: the forearm goes onto the horn of servo 3, M3×6 screws',
        cap: 'Four screws on each side.',
        need: [['1×', 'forearm'], ['8×', 'M3×6']],
        do: ['Place the forearm on the horns of servo 3.', 'Fix it with 4× M3×6 on each side.[1]', 'Move the joint by hand. The cable must not get pinched.']
      }
    },
    {
      id: 'j4',
      stage: 'e3',
      fig: '11-j4-holder-servo',
      cs: {
        t: 'Vložit servo 4 do zápěstí',
        alt: 'Kloub 4: na konec předloktí se shora nasouvá držák serva 4 a zepředu servo 4, 4 šrouby M2×6',
        cap: 'Držák jde shora, servo zepředu.',
        need: [['1×', 'servo ID 4'], ['1×', 'držák serva zápěstí'], ['4×', 'M2×6']],
        do: ['Nejdřív nasuňte držák na konec předloktí.', 'Teprve potom zasuňte servo 4.', 'Přišroubujte ho 4× M2×6.[1]']
      },
      en: {
        t: 'Put servo 4 into the wrist',
        alt: 'Joint 4: motor holder 4 slides onto the end of the forearm from above and servo 4 in from the front, 4 M2×6 screws',
        cap: 'The holder goes on from above, the servo from the front.',
        need: [['1×', 'servo ID 4'], ['1×', 'wrist motor holder'], ['4×', 'M2×6']],
        do: ['First slide the holder onto the end of the forearm.', 'Only then slide in servo 4.', 'Fix it with 4× M2×6.[1]']
      }
    },
    {
      id: 'j5',
      stage: 'e3',
      fig: '12-j5-wrist',
      cs: {
        t: 'Složit zápěstí',
        alt: 'Kloub 5: servo 5 v dílu zápěstí a celé zápěstí se nasazují na servo 4, šrouby M2×6 a M3×6',
        cap: 'Servo 5 drží dva šrouby zepředu (1), zápěstí čtyři z každé strany (2).',
        need: [['1×', 'servo ID 5'], ['1×', 'díl zápěstí'], ['2×', 'M2×6'], ['9×', 'M3×6']],
        do: [
          'Servo 5 vložte do dílu zápěstí a přišroubujte 2× M2×6 zepředu.',
          'Nasaďte mu jen jeden horn a zajistěte ho 1× M3×6.',
          'Zápěstí nasaďte na horny serva 4.',
          'Přišroubujte ho 4× M3×6 z každé strany.[1]'
        ]
      },
      en: {
        t: 'Assemble the wrist',
        alt: 'Joint 5: servo 5 in the wrist part, and the whole wrist goes onto servo 4, M2×6 and M3×6 screws',
        cap: 'Two screws from the front hold servo 5 (1), four on each side hold the wrist (2).',
        need: [['1×', 'servo ID 5'], ['1×', 'wrist part'], ['2×', 'M2×6'], ['9×', 'M3×6']],
        do: [
          'Put servo 5 into the wrist part and fix it with 2× M2×6 from the front.',
          'Fit only one horn on it and secure it with 1× M3×6.',
          'Place the wrist on the horns of servo 4.',
          'Fix it with 4× M3×6 on each side.[1]'
        ]
      }
    },
    {
      id: 'gripper',
      stage: 'e3',
      fig: '13-gripper',
      cs: {
        t: 'Follower: připevnit chapadlo',
        alt: 'Chapadlo: pevná čelist se nasazuje na horn serva 5 a servo 6 se vkládá shora, šrouby M3×6 a M2×6',
        cap: 'Pevná čelist na zápěstí (1), servo 6 do čelisti (2).',
        need: [['1×', 'pevná čelist'], ['1×', 'servo ID 6'], ['5×', 'M3×6'], ['4×', 'M2×6']],
        do: [
          'Pevnou čelist přišroubujte k hornu serva 5, 4× M3×6.',
          'Servo 6 vložte shora.',
          'Přišroubujte ho 2× M2×6 z každé strany.',
          'Nasaďte oba horny, horní zajistěte 1× M3×6.[1]'
        ]
      },
      en: {
        t: 'Follower: attach the gripper',
        alt: 'Gripper: the fixed jaw goes onto the horn of servo 5 and servo 6 drops in from above, M3×6 and M2×6 screws',
        cap: 'The fixed jaw goes on the wrist (1), servo 6 into the jaw (2).',
        need: [['1×', 'fixed jaw'], ['1×', 'servo ID 6'], ['5×', 'M3×6'], ['4×', 'M2×6']],
        do: [
          'Fix the jaw to the horn of servo 5 with 4× M3×6.',
          'Drop in servo 6 from above.',
          'Fix it with 2× M2×6 on each side.',
          'Fit both horns and secure the top one with 1× M3×6.[1]'
        ]
      }
    },
    {
      id: 'jaw',
      stage: 'e3',
      fig: '14-moving-jaw',
      cs: {
        t: 'Follower: připevnit čelist',
        alt: 'Chapadlo: pohyblivá čelist se nasazuje na horn serva 6, šrouby M3×6',
        cap: 'Čtyři šrouby z každé strany.',
        need: [['1×', 'pohyblivá čelist'], ['8×', 'M3×6']],
        do: ['Pohyblivou čelist nasaďte na horny serva 6.', 'Přišroubujte ji 4× M3×6 z každé strany.[1]', 'Zkuste čelist otevřít a zavřít rukou, bez napájení.']
      },
      en: {
        t: 'Follower: attach the moving jaw',
        alt: 'Gripper: the moving jaw goes onto the horn of servo 6, M3×6 screws',
        cap: 'Four screws on each side.',
        need: [['1×', 'moving jaw'], ['8×', 'M3×6']],
        do: ['Place the moving jaw on the horns of servo 6.', 'Fix it with 4× M3×6 on each side.[1]', 'Open and close the jaw by hand, with no power.']
      }
    },
    {
      id: 'leader',
      stage: 'e3',
      fig: '21-leader',
      cs: {
        t: 'Leader: připevnit rukojeť',
        cap: 'Tři tištěné díly, které má jen leader.',
        need: [['1×', 'servo ID 6'], ['9×', 'M3×6'], ['5×', 'M2×6']],
        do: [
          'Leader složte stejně, od kroku <a href="#j1-servo">Vložit servo 1</a> po <a href="#j5">Složit zápěstí</a>.',
          'Držák (1) přišroubujte na zápěstí 4× M3×6. Rukojeť (2) k držáku 1× M2×6.',
          'Servo 6 vložte do držáku, 2× M2×6 z každé strany. Horn zajistěte M3×6.',
          'Spoušť (3) přišroubujte 4× M3×6.[1]'
        ],
        key: ['držák', 'rukojeť', 'spoušť'],
        fix: [['Leader jde ztuha nebo sám padá.', 'Nejspíš je zaměněné servo: zkontrolujte převody podle tabulky v etapě 0. Leader se servy 1/345 všude se vede rukou těžce.']],
        check: [
          'Každé servo sedí v kloubu se správným ID a převodem (leader: 1/191, 1/345, 1/191, 1/147, 1/147, 1/147).',
          'U každého serva se dvěma horny je horní zajištěný M3×6, spodní volný.',
          'Servo 5 má jen jeden horn.',
          'Kabely vedou volně, nic se neskřípne při pohybu kloubu z dorazu na doraz (zkuste rukou, bez napájení).',
          'Žádný šroub není delší než 6 mm a žádný nepřetáčí plast.',
          'Šrouby podle <a href="#screws">tabulky</a>: follower {sc:f_m2}× M2×6 a až {sc:f_m3}× M3×6, leader {sc:l_m2}× M2×6 a až {sc:l_m3}× M3×6.'
        ],
        alt: 'Tři tištěné díly leaderu vedle sebe: držák, rukojeť a spoušť'
      },
      en: {
        t: 'Leader: attach the handle',
        cap: 'Three printed parts that only the leader has.',
        need: [['1×', 'servo ID 6'], ['9×', 'M3×6'], ['5×', 'M2×6']],
        do: [
          'Build the leader the same way, from <a href="#j1-servo">Put servo 1 into the base</a> to <a href="#j5">Assemble the wrist</a>.',
          'Fix the holder (1) to the wrist with 4× M3×6 and the handle (2) to the holder with 1× M2×6.',
          'Put servo 6 into the holder, 2× M2×6 on each side. Secure the horn with an M3×6.',
          'Fix the trigger (3) with 4× M3×6.[1]'
        ],
        key: ['holder', 'handle', 'trigger'],
        fix: [
          [
            'The leader is stiff or droops by itself.',
            'Most likely a servo is swapped: check the ratios against the table in stage 0. A leader with 1/345 servos everywhere is hard to move by hand.'
          ]
        ],
        check: [
          'Every servo is in the joint with the right ID and gear ratio (leader: 1/191, 1/345, 1/191, 1/147, 1/147, 1/147).',
          'On every servo with two horns the top one has an M3×6, the bottom one is free.',
          'Servo 5 has only one horn.',
          'Cables run freely and nothing gets pinched when you move each joint end to end (by hand, unpowered).',
          'No screw is longer than 6 mm and none is over-tightened into the plastic.',
          'Screws as in the <a href="#screws">table</a>: follower {sc:f_m2}× M2×6 and up to {sc:f_m3}× M3×6, leader {sc:l_m2}× M2×6 and up to {sc:l_m3}× M3×6.'
        ],
        alt: 'The leader’s three printed parts side by side: holder, handle and trigger'
      }
    },
    {
      id: 'plate',
      stage: 'e4',
      fig: '15-plate',
      cs: {
        t: 'Připevnit řídicí desku',
        alt: 'Tištěná destička pro řídicí desku se přikládá na zadní stranu základny ruky',
        cap: 'Destička patří na zadní stranu základny.',
        need: [['1×', 'destička na ruku'], ['1×', 'řídicí deska na ruku']],
        do: ['Destičku přiložte na zadní stranu základny.', 'Připevněte na ni řídicí desku.[1,2]', 'Totéž udělejte u druhé ruky.']
      },
      en: {
        t: 'Mount the driver board',
        alt: 'The printed plate for the driver board goes onto the back of the arm’s base',
        cap: 'The plate goes on the back of the base.',
        need: [['1×', 'plate per arm'], ['1×', 'driver board per arm']],
        do: ['Place the plate on the back of the base.', 'Mount the driver board on it.[1,2]', 'Do the same on the other arm.']
      }
    },
    {
      id: 'chain',
      stage: 'e4',
      fig: '16-daisy-chain',
      cs: {
        t: 'Propojit serva kabelem',
        alt: 'Sestavená ruka s oranžovým kabelem vedeným od řídicí desky přes serva 1, 2, 3, 4 a 5 k servu 6',
        cap: 'Od desky k servu 1 a dál po řadě k servu 6. Vedení kabelu je schematické.',
        need: [['6×', '3pinový kabel na ruku']],
        do: [
          'Kabel z desky zapojte do serva 1.',
          'Volný kabel každého serva zapojte do dalšího: 1, 2, 3, 4, 5, 6.[1]',
          'Zkontrolujte, že všechny konektory zacvakly.',
          'Totéž udělejte u druhé ruky.'
        ],
        fix: [['Některé servo neodpovídá.', 'Uvolněný kabel v řetězu odřízne všechna serva za ním. V průvodci nanečisto si poruchu „Uvolněný kabel“ vyzkoušíte i s diagnostikou.']]
      },
      en: {
        t: 'Connect the servos',
        alt: 'The assembled arm with an orange cable running from the driver board through servos 1, 2, 3, 4 and 5 to servo 6',
        cap: 'From the board to servo 1 and on, in order, to servo 6. The cable route is schematic.',
        need: [['6×', '3-pin cable per arm']],
        do: [
          'Plug the cable from the board into servo 1.',
          'Plug each servo’s free cable into the next one: 1, 2, 3, 4, 5, 6.[1]',
          'Check that every connector has clicked in.',
          'Do the same on the other arm.'
        ],
        fix: [['Some servo doesn’t respond.', 'A loose cable in the chain cuts off every servo after it. Try the “Loose cable” fault with diagnostics in the dry run.']]
      }
    },
    {
      id: 'power',
      stage: 'e4',
      fig: '23-power.svg',
      parts: ['so101.psu_12v', 'so101.psu_5v'],
      cs: {
        t: 'Připojit zdroj',
        alt: 'Schéma řídicí desky: zdroj vede do napájecí zdířky, počítač do USB a kabel serv ke kloubu 1',
        cap: 'Schéma. Skutečné rozložení desky se liší.',
        key: ['zdroj', 'USB k počítači', 'kabel k servu 1', 'propojky na B'],
        need: [['1×', 'zdroj na ruku'], ['1×', 'kabel USB-C na ruku']],
        do: [
          'Najděte zdroj, který patří k servům této ruky: 5 V pro serva 7,4 V, 12 V jen pro serva 12 V.[2]',
          'Zapojte ho do kulaté zdířky na desce.',
          'Připojte USB k počítači.',
          'Zdroj si nechte na dosah, abyste ho mohli hned vytáhnout.'
        ],
        warn: '12V zdroj nikdy nepřipojujte k ruce se servy 7,4 V.',
        more: [
          'Zdroje a konektor podrobně',
          `<p><b>Napájení:</b> každá ruka má vlastní desku a vlastní zdroj. Serva 7,4 V na zdroj 5 V, 12V serva followeru na zdroj 12 V (5 A a víc).[2] Naše poznámka: 12V zdroj nikdy nepřipojujte k ruce se servy 7,4 V, je to nad jejich jmenovitým napětím.</p>
<p><b>Konektor:</b> deska Waveshare má napájecí zdířku <b>DC 5,5 × 2,1 mm</b> a vedle ní šroubovací svorky. Výrobce uvádí vstup 9–12,6 V „podle napětí serv“; oficiální kusovník SO-101 přesto napájí 7,4V serva zdrojem 5 V 4 A s konektorem 5,5 × 2,1 mm a tak to dělají i hotové sady.[2,6] Zdroj 12 V 5 A pro follower 12 V je v rozsahu desky. Napájení ze zdroje jde do serv, USB slouží jen ke komunikaci.</p>`
        ],
        fix: [
          [
            'Konektor zdroje nesedí do desky.',
            'Zdířka je 5,5 × 2,1 mm; zdroje s konektorem 5,5 × 2,5 mm v ní drží volně nebo jen občas. Použijte zdroj s 5,5 × 2,1 mm, nebo redukci na šroubovací svorky (zdířka 5,5 × 2,1 mm na svorkovnici) a vodiče připojte do svorek desky. Polaritu zkontrolujte podle popisu u svorek: plus na plus. Naše poznámka: zdroj s jiným napětím, než mají serva, nepoužívejte, ani když konektor sedí.'
          ],
          [
            'Serva se restartují nebo slábnou při zátěži.',
            'Naše poznámka: zkontrolujte, že zdroj odpovídá kusovníku a že konektor zdroje drží; v průvodci nanečisto je k tomu porucha „Špatný zdroj“.'
          ]
        ],
        check: [
          'Řetěz: deska → ID 1 → 2 → 3 → 4 → 5 → 6, všechny konektory zacvaknuté.',
          'Propojky Waveshare na kanálu B.',
          'Zdroj odpovídá servům (5 V nebo 12 V) a je zapojený do desky dané ruky.',
          'Zdroj máte na dosah, abyste ho mohli kdykoli vytáhnout.'
        ]
      },
      en: {
        t: 'Connect the power supply',
        alt: 'Diagram of the driver board: the supply goes to the power jack, the computer to USB and the servo cable to joint 1',
        cap: 'Diagram. The layout of your board will differ.',
        key: ['power supply', 'USB to the computer', 'cable to servo 1', 'jumpers on B'],
        need: [['1×', 'power supply per arm'], ['1×', 'USB-C cable per arm']],
        do: [
          'Find the supply that belongs to this arm’s servos: 5 V for 7.4 V servos, 12 V only for 12 V servos.[2]',
          'Plug it into the round jack on the board.',
          'Connect USB to the computer.',
          'Keep the supply within reach so you can pull it at once.'
        ],
        warn: 'Never connect a 12 V supply to an arm with 7.4 V servos.',
        more: [
          'Supplies and connector in detail',
          `<p><b>Power:</b> each arm has its own board and its own supply. 7.4 V servos on a 5 V supply, 12 V follower servos on a 12 V supply (5 A or more).[2] Our note: never connect a 12 V supply to an arm with 7.4 V servos; it is above their rated voltage.</p>
<p><b>Connector:</b> the Waveshare board has a <b>DC 5.5 × 2.1 mm</b> power jack and screw terminals next to it. The maker states a 9–12.6 V input “matching the servo voltage”; the official SO-101 bill of materials still powers the 7.4 V servos from a 5 V 4 A supply with a 5.5 × 2.1 mm plug, and ready-made kits do the same.[2,6] A 12 V 5 A supply for the 12 V follower is within the board’s range. The supply powers the servos; USB only carries the data.</p>`
        ],
        fix: [
          [
            'The supply’s plug doesn’t fit the board.',
            'The jack is 5.5 × 2.1 mm; 5.5 × 2.5 mm plugs sit loose or only work now and then. Use a supply with a 5.5 × 2.1 mm plug, or a jack-to-screw-terminal adapter (5.5 × 2.1 mm socket on a terminal block) and wire it to the board’s terminals. Check the polarity marked at the terminals: plus to plus. Our note: never use a supply with a different voltage from the servos, even if the plug fits.'
          ],
          [
            'Servos reset or weaken under load.',
            'Our note: check that the supply matches the bill of materials and that its connector holds; the dry run has a “Wrong power supply” fault for this.'
          ]
        ],
        check: [
          'Chain: board → ID 1 → 2 → 3 → 4 → 5 → 6, all connectors clicked in.',
          'Waveshare jumpers on channel B.',
          'The supply matches the servos (5 V or 12 V) and is plugged into that arm’s board.',
          'The supply is within reach so you can pull it at any time.'
        ]
      }
    },
    {
      id: 'calibrate',
      stage: 'e5',
      fig: '20-middle',
      parts: ['so101.clamps'],
      cs: {
        t: 'Zkalibrovat obě ruce',
        alt: 'Ruka SO-101 s klouby zhruba uprostřed rozsahu, klouby 1, 2, 3, 4 a 6 jsou očíslované',
        cap: 'Začíná se uprostřed rozsahu. Očíslovanými klouby pak projedete celý rozsah.',
        need: [['4×', 'svěrka'], ['', 'porty obou desek']],
        do: [
          'Obě ruce připevněte svěrkami ke stolu.',
          'Spusťte příkaz pro follower, se svým portem.',
          'Ruku podržte, klouby dejte doprostřed rozsahu a stiskněte Enter.',
          'Každým kloubem projeďte od dorazu k dorazu.[1]',
          'Totéž udělejte s leaderem.'
        ],
        code: `lerobot-calibrate \\
    --robot.type=so101_follower \\
    --robot.port=/dev/ttyACM0 \\
    --robot.id=my_awesome_follower_arm

lerobot-calibrate \\
    --teleop.type=so101_leader \\
    --teleop.port=/dev/ttyACM1 \\
    --teleop.id=my_awesome_leader_arm`,
        warn: 'Serva při kalibraci nedrží. Ruku přidržujte, jinak spadne.',
        more: [
          'Co kalibrace dělá',
          `<p>Kalibrace zajistí, že leader i follower mají ve stejné fyzické poloze stejné hodnoty.[1] Rotace zápěstí (kloub 5) se podle kódu LeRobotu nekalibruje rozsahem, dostane celou otáčku.[5]</p>
<p>Porty <code>/dev/ttyACM0</code> (follower) a <code>/dev/ttyACM1</code> (leader) nahraďte svými z etapy 2 (macOS <code>/dev/tty.usbmodem…</code>, Windows <code>COM3</code> apod.). Oficiální návod má v příkladech u obou rukou stejný port; každá ruka ale má svůj. ID rukou pak používejte stejná ve všech dalších příkazech.</p>`
        ],
        fix: [
          [
            'Kloub jde při teleoperaci na opačnou stranu nebo jen kousek.',
            'Kalibraci zopakujte a každým kloubem opravdu projeďte od dorazu k dorazu. V průvodci nanečisto je to porucha „Špatná kalibrace“.'
          ]
        ]
      },
      en: {
        t: 'Calibrate both arms',
        alt: 'The SO-101 arm with its joints near the middle of their range, joints 1, 2, 3, 4 and 6 numbered',
        cap: 'You start in the middle of the range, then move the numbered joints end to end.',
        need: [['4×', 'clamp'], ['', 'the ports of both boards']],
        do: [
          'Clamp both arms to the table.',
          'Run the command for the follower, with your port.',
          'Hold the arm, put the joints in the middle of their range and press Enter.',
          'Move each joint from stop to stop.[1]',
          'Do the same with the leader.'
        ],
        code: `lerobot-calibrate \\
    --robot.type=so101_follower \\
    --robot.port=/dev/ttyACM0 \\
    --robot.id=my_awesome_follower_arm

lerobot-calibrate \\
    --teleop.type=so101_leader \\
    --teleop.port=/dev/ttyACM1 \\
    --teleop.id=my_awesome_leader_arm`,
        warn: 'The servos don’t hold during calibration. Support the arm or it will drop.',
        more: [
          'What calibration does',
          `<p>Calibration makes the leader and follower report the same values in the same physical position.[1] According to the LeRobot code, wrist roll (joint 5) isn’t calibrated by range; it gets the full turn.[5]</p>
<p>Replace <code>/dev/ttyACM0</code> (follower) and <code>/dev/ttyACM1</code> (leader) with your ports from stage 2 (macOS <code>/dev/tty.usbmodem…</code>, Windows <code>COM3</code> and so on). The official guide’s examples use the same port for both arms; each arm has its own. Use the same arm IDs in every later command.</p>`
        ],
        fix: [
          [
            'A joint moves the wrong way or only a little during teleoperation.',
            'Repeat calibration and really move each joint from stop to stop. The dry run has this as the “Bad calibration” fault.'
          ]
        ]
      }
    },
    {
      id: 'teleop',
      stage: 'e5',
      fig: '24-teleop.svg',
      cs: {
        t: 'Rozhýbat ruku',
        alt: 'Schéma: leader, kterým hýbete rukou, posílá pohyb přes počítač do followeru, a ten ho opakuje',
        cap: 'Hýbete leaderem (L), follower (F) pohyb opakuje.',
        need: [['', 'obě zkalibrované ruce']],
        do: ['Z dosahu followeru všechno odkliďte.', 'Spusťte příkaz níže, se svými porty.[4]', 'Pomalu pohněte leaderem. Follower pohyb opakuje.', 'Zastavíte ho vytažením zdroje.'],
        code: `lerobot-teleoperate \\
    --robot.type=so101_follower \\
    --robot.port=/dev/ttyACM0 \\
    --robot.id=my_awesome_follower_arm \\
    --teleop.type=so101_leader \\
    --teleop.port=/dev/ttyACM1 \\
    --teleop.id=my_awesome_leader_arm`,
        warn: 'Sady jsou pro osoby od 14 let, mladší jen pod dohledem dospělého.',
        more: [
          'Máte jen follower?',
          `<p>Bez leaderu teleoperace nejde. Po kalibraci followeru ho rozhýbete přehráním nahraného pohybu, například epizody z návodu <a href="{root}navody/so101-lerobot-simulace/#prehrani">LeRobot proti virtuální ruce</a>:</p>
<pre tabindex="0"><code>lerobot-replay \\
    --robot.type=so101_follower --robot.port=/dev/ttyACM0 --robot.id=my_awesome_follower_arm \\
    --dataset.repo_id=local/so101_sil --dataset.root=$HOME/so101_sil_dataset --dataset.episode=0</code></pre>
<p class="src">Naše poznámka: přehrání datasetu z virtuální ruky na skutečné jsme zatím neověřili. Poprvé ruku přidržte, mějte zdroj na dosah a v dosahu ruky nic nenechávejte. Vlastní ukázky a učení potřebují leader.</p>`,
          'follower-only'
        ],
        more2: [
          'Vyzkoušet nanečisto',
          '<p><b>Nanečisto se skutečným LeRobotem:</b> kalibraci, teleoperaci i nahrání datasetu si můžete projít ještě před stavbou proti virtuální ruce, viz <a href="{root}navody/so101-lerobot-simulace/">Než dorazí díly: LeRobot proti virtuální ruce</a>. Pro virtuální ruce používejte jiná ID než pro skutečné.</p>'
        ],
        fix: [
          ['Servo se hřeje.', 'Kloub se o něco opírá nebo je na dorazu. Odstraňte překážku. LeRobot u chapadla followeru omezuje moment na polovinu, aby se servo nespálilo.[5]'],
          ['Pořád to nejde.', 'Oficiální návod odkazuje na komunitu LeRobot na Discordu.[1]']
        ],
        check: [
          'Obě ruce upevněné ke stolu, v dosahu followeru nic není.',
          'Follower i leader zkalibrované, každý pod vlastním stálým ID.',
          'Follower opakuje pohyb leaderu ve všech šesti kloubech, včetně chapadla.',
          'Víte, jak ruku zastavit: vytáhnout zdroj serv.'
        ]
      },
      en: {
        t: 'Make the arm move',
        alt: 'Diagram: the leader you move by hand sends the motion through the computer to the follower, which copies it',
        cap: 'You move the leader (L), the follower (F) copies it.',
        need: [['', 'both calibrated arms']],
        do: [
          'Clear everything out of the follower’s reach.',
          'Run the command below, with your ports.[4]',
          'Move the leader slowly. The follower copies it.',
          'To stop it, pull the power supply.'
        ],
        code: `lerobot-teleoperate \\
    --robot.type=so101_follower \\
    --robot.port=/dev/ttyACM0 \\
    --robot.id=my_awesome_follower_arm \\
    --teleop.type=so101_leader \\
    --teleop.port=/dev/ttyACM1 \\
    --teleop.id=my_awesome_leader_arm`,
        warn: 'The kits are for ages 14 and up, younger children only under adult supervision.',
        more: [
          'Only a follower?',
          `<p>Teleoperation needs a leader. After calibrating the follower you can move it by replaying recorded motion, for example an episode from the guide <a href="{root}en/guides/so101-lerobot-simulation/#prehrani">LeRobot against a virtual arm</a>:</p>
<pre tabindex="0"><code>lerobot-replay \\
    --robot.type=so101_follower --robot.port=/dev/ttyACM0 --robot.id=my_awesome_follower_arm \\
    --dataset.repo_id=local/so101_sil --dataset.root=$HOME/so101_sil_dataset --dataset.episode=0</code></pre>
<p class="src">Our note: we haven’t yet tested replaying a virtual-arm dataset on a real arm. The first time, hold the arm, keep the power supply within reach and keep the arm’s reach clear. Your own demonstrations and training need a leader.</p>`,
          'follower-only'
        ],
        more2: [
          'Try a dry run',
          '<p><b>Dry run with the real LeRobot:</b> you can go through calibration, teleoperation and recording a dataset against a virtual arm before you build, see <a href="{root}en/guides/so101-lerobot-simulation/">Before the parts arrive: LeRobot against a virtual arm</a>. Use different IDs for the virtual arms than for the real ones.</p>'
        ],
        fix: [
          [
            'A servo gets hot.',
            'The joint is pushing against something or sitting at its stop. Remove the obstacle. LeRobot limits the follower gripper to half torque so the servo doesn’t burn out.[5]'
          ],
          ['Still stuck.', 'The official guide points to the LeRobot community on Discord.[1]']
        ],
        check: [
          'Both arms clamped to the table, nothing within the follower’s reach.',
          'Follower and leader calibrated, each under its own permanent ID.',
          'The follower copies the leader in all six joints, gripper included.',
          'You know how to stop the arm: pull the servo supply.'
        ]
      }
    },
    {
      id: 'sim',
      stage: 'e6',
      pic: 'assets/media/so101-poster.jpg',
      cs: {
        t: 'Pokračovat v simulaci',
        alt: 'Robotická ruka SO-101 v simulaci nad kostkou a miskou',
        cap: 'Záběr ze simulace v prohlížeči, ne ze skutečné ruky.',
        do: [
          'Zkuste si úlohy v <a href="{root}sim/so101/">simulaci</a>.',
          'Nahrajte vlastní ukázky: <a href="{root}navody/so101-lerobot-prvni-kroky/#uceni">nahrávání a učení</a>.',
          'Přidejte kameru: <a href="{root}navody/so101-lerobot-kamery/">kamery v LeRobotu</a>.'
        ],
        more: [
          'Co umí simulace a co ne',
          `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="Simulace a skutečná ruka">
<table class="doc-t">
<thead><tr><th scope="col">Téma</th><th scope="col">V simulaci dnes</th><th scope="col">Na skutečné ruce</th></tr></thead>
<tbody>
<tr><th scope="row">Díly a pořadí montáže</th><td>Rozložený pohled a animace v pořadí oficiálního návodu.</td><td>Šrouby, horny a kabely jen na skutečné ruce.</td></tr>
<tr><th scope="row">Port, ID, kalibrace</th><td>Průvodce s emulovanými servy STS3215 a tréninkovými poruchami.</td><td>Stejné kroky v LeRobotu. Kalibraci z průvodce nelze použít, skutečnou ruku kalibrujte znovu.</td></tr>
<tr><th scope="row">Pohyb a úlohy</th><td>Fyzika MuJoCo, mise, učení ukázkou.</td><td>Teleoperace leader → follower přes LeRobot.</td></tr>
<tr><th scope="row">Data pro učení</th><td>Export ukázek do formátu LeRobot: jen polohy kloubů, bez kamer.</td><td>Nahrávání s kamerami přes <code>lerobot-record</code>.</td></tr>
<tr><th scope="row">Připojení skutečné ruky z prohlížeče</th><td>Zatím skryté: čeká na bezpečnostní kontrolu na hardwaru.</td><td>Ověřená cesta je LeRobot v Pythonu.</td></tr>
</tbody>
</table>
</div>
<p class="src">Emulace serv je zjednodušená a rychlostní limity průvodce jsme na skutečných servech zatím neověřili. Model natrénovaný jen na datech ze simulace pro skutečnou ruku nestačí.</p>`
        ],
        need: []
      },
      en: {
        t: 'Carry on in the simulation',
        alt: 'The simulated SO-101 robot arm above a cube and a bowl',
        cap: 'A frame from the in-browser simulation, not from a real arm.',
        do: [
          'Try the tasks in the <a href="{root}sim/so101/?lang=en">simulation</a>.',
          'Record your own demonstrations: <a href="{root}en/guides/so101-lerobot-first-steps/#learning">recording and training</a>.',
          'Add a camera: <a href="{root}en/guides/so101-lerobot-cameras/">cameras in LeRobot</a>.'
        ],
        more: [
          'What the simulation can and can’t do',
          `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="Simulation and the real arm">
<table class="doc-t">
<thead><tr><th scope="col">Topic</th><th scope="col">In the simulation today</th><th scope="col">On the real arm</th></tr></thead>
<tbody>
<tr><th scope="row">Parts and assembly order</th><td>Exploded view and an animation in the official order.</td><td>Screws, horns and cables only on the real arm.</td></tr>
<tr><th scope="row">Port, IDs, calibration</th><td>A wizard with emulated STS3215 servos and practice faults.</td><td>The same steps in LeRobot. The wizard’s calibration can’t be reused; calibrate the real arm again.</td></tr>
<tr><th scope="row">Motion and tasks</th><td>MuJoCo physics, missions, learning by demonstration.</td><td>Leader → follower teleoperation through LeRobot.</td></tr>
<tr><th scope="row">Training data</th><td>Export of demonstrations to the LeRobot format: joint positions only, no cameras.</td><td>Recording with cameras through <code>lerobot-record</code>.</td></tr>
<tr><th scope="row">Connecting a real arm from the browser</th><td>Hidden for now: waiting for a safety review on hardware.</td><td>The verified route is LeRobot in Python.</td></tr>
</tbody>
</table>
</div>
<p class="src">The servo emulation is simplified, and we haven’t yet verified the wizard’s speed limits on real servos. A model trained only on simulation data isn’t enough for a real arm.</p>`
        ],
        need: []
      }
    }
  ],
  trouble: {
    cs: `<p>Přehled potíží, na které stavitel narazí nejčastěji, seřazený podle toho, kde se projeví. Hlášky LeRobotu v uvozovkách jsou přesné texty z verze 0.6.1.[7] Kde už řešení popisuje některá etapa, odkazujeme na ni. Potíže při zkoušce proti virtuální ruce řeší návod <a href="{root}navody/so101-lerobot-simulace/#problemy">Než dorazí díly</a>.</p>
<p class="doc-note"><i aria-hidden="true"></i><span><b>Bezpečnost napájení.</b> Než přepojíte kabel serva nebo desky, vytáhněte zdroj ze zásuvky. Číslo 7,4 V v názvu serva není napětí zdroje: kusovník SO-101 napájí tato serva zdrojem 5 V, 12V serva followeru zdrojem 12 V (aspoň 5 A).[2] Naše poznámka: 12V zdroj nikdy nepřipojujte k ruce se servy 7,4 V. Baterie (například LiPo) kusovník nepoužívá a tento návod je nepopisuje; poškozený nebo zkratovaný LiPo článek může začít hořet. Používejte síťový zdroj s označením CE.</span></p>

<h3>Instalace LeRobotu</h3>
<ul>
<li class="fix"><b>pip nenajde <code>lerobot==0.6.1</code>.</b> Příčina: starší Python; LeRobot 0.6.1 vyžaduje Python 3.12 nebo novější.[3] Řešení: založte prostředí s Pythonem 3.12 podle <a href="#install">instalace v etapě 2</a>.</li>
<li class="fix"><b>Hláška „'feetech-servo-sdk' is required but not installed“.</b> Příčina: LeRobot je nainstalovaný bez doplňku pro serva Feetech. Řešení: <code>pip install "lerobot[feetech,core-scripts]==0.6.1"</code> v aktivovaném prostředí.[7]</li>
<li class="fix"><b>Příkaz <code>lerobot-find-port</code> nebo <code>lerobot-setup-motors</code> neexistuje.</b> Příčina (naše poznámka): v novém okně terminálu není aktivované prostředí, do kterého jste LeRobot instalovali. Řešení: <code>source .venv-lerobot/bin/activate</code>, na Windows <code>.venv-lerobot\\Scripts\\activate</code>.</li>
</ul>

<h3>Port a USB</h3>
<ul>
<li class="fix"><b>Hláška „Could not connect on port '…'. Make sure you are using the correct port.“</b> Příčina: v příkazu je jiný port, než má deska, deska není připojená, nebo (na Linuxu) nemáte k portu přístup, viz další bod. LeRobot tuto hlášku vypíše při každé chybě otevření portu; vlastní příčina, například „Permission denied“, stojí ve výpisu nad ní. Řešení: spusťte znovu <code>lerobot-find-port</code> a port opište přesně.[7] Naše poznámka: na Linuxu se číslo <code>/dev/ttyACM…</code> může po odpojení a připojení desek změnit; zjistěte ho znovu.</li>
<li class="fix"><b>Na Linuxu „Permission denied“ u <code>/dev/ttyACM0</code></b> (hláška operačního systému). Příčina: uživatel nemá přístup k portu. Řešení: <code>sudo chmod 666 /dev/ttyACM0</code> (a stejně pro druhou desku).[1] Naše poznámka: po novém připojení desky může být potřeba příkaz zopakovat.</li>
<li class="fix"><b><code>lerobot-find-port</code> hlásí „Could not detect the port. No difference was found“.</b> Příčina: počítač desku vůbec nevidí.[7] Řešení: použijte datový kabel USB-C (plán nákupu ho vede jako datový; naše poznámka: kabel jen na nabíjení datové vodiče nemá) a na Windows doinstalujte ovladač převodníku, viz <a href="#e2">poznámka k Windows v etapě 2</a>.</li>
<li class="fix"><b><code>lerobot-find-port</code> hlásí „Could not detect the port. More than one port was found“.</b> Příčina: mezi oběma výpisy se změnil víc než jeden port, například jste odpojili obě desky najednou. Řešení: příkaz spusťte znovu a odpojte jen jednu desku.[7]</li>
<li class="fix"><b>Při teleoperaci se hýbe špatná ruka nebo nic.</b> Příčina: prohozené porty followeru a leaderu. Oficiální příklady mají u obou rukou stejný port, každá ruka ale má svůj. Řešení: porty z etapy 2, viz <a href="#e5">etapa 5</a>.</li>
</ul>

<h3>ID serv a rychlost sběrnice</h3>
<ul>
<li class="fix"><b>Hláška „Motor 'gripper' (model 'sts3215') was not found. Make sure it is connected.“</b> Příčina: servo neodpovídá. Řešení: zkontrolujte zdroj (USB serva nenapájí), kabel USB, 3pinový kabel a propojky Waveshare na kanálu B, jak to popisuje <a href="#e2">etapa 2</a>.[1,7]</li>
<li class="fix"><b>Hláška „Found one motor on baudrate=… with id=… but it has a model number … different than the one expected“.</b> Příčina: k desce je připojené servo jiného modelu než STS3215; konfigurace SO-101 v LeRobotu počítá na všech šesti kloubech se STS3215.[7] Řešení: připojte správné servo, vždy jen jedno.</li>
<li class="fix"><b>Serva z jiného robota nebo s neznámou rychlostí sběrnice.</b> Příčina: jiné ID a jiná rychlost sběrnice (baudrate) než u SO-101.[1] Řešení: projděte s nimi <code>lerobot-setup-motors</code>. Skript zkusí všechny rychlosti, které servo podporuje, najde jediné připojené servo a zapíše mu ID i výchozí rychlost LeRobotu 1 000 000 Bd.[7] Proto musí být připojené vždy jen jedno servo.</li>
<li class="fix"><b>Po sestavení hláška „motor check failed“ se seznamem „Missing motor IDs“.</b> Příčina: servo s tímto ID v řetězu neodpovídá; nejčastěji uvolněný kabel, který odřízne i všechna serva za sebou (<a href="#e4">etapa 4</a>), nebo servo, kterému se ID nezapsalo. Řešení: zkontrolujte konektory u chybějícího ID; když nepomůže, nastavte to servo samotné znovu (<a href="#e2">etapa 2</a>). Seznam „Motors with incorrect model numbers“ znamená servo jiného modelu než STS3215.[7]</li>
</ul>

<h3>Varianta serva a převod</h3>
<ul>
<li class="fix"><b>LeRobot servo přijal, ale kloub se chová jinak než ostatní</b> (leader jde ztuha nebo sám padá). Příčina: zaměněná varianta. LeRobot kontroluje jen číslo modelu serva, a to je u STS3215 jedno.[7] Naše poznámka: všechny varianty STS3215 se podle všeho hlásí stejným číslem modelu, napětí ani převod tedy LeRobot nerozliší. Řešení: porovnejte popisky serv s <a href="#e0">tabulkou převodů v etapě 0</a> a vyměňte servo; podrobnosti u leaderu v <a href="#e3">etapě 3</a>. Inzerát můžete před objednáním zkontrolovat v <a href="{root}plan/so101/">plánu nákupu</a>.</li>
<li class="fix"><b>V jedné ruce jsou serva 12 V i 7,4 V.</b> Příčina: záměna při vybalení. Řešení: zdroj hned vytáhněte a serva roztřiďte podle popisků. Serva 12 V a 7,4 V se nesmí míchat na jedné sběrnici ani na jednom zdroji.[2]</li>
</ul>

<h3>Napájení</h3>
<ul>
<li class="fix"><b>Zdroj neodpovídá servům</b> (12 V u ruky se servy 7,4 V, nebo 5 V u followeru 12 V). Příčina: zdroje obou rukou se snadno zamění, oba doporučené mají konektor 5,5 × 2,1 mm. Řešení: zdroj vytáhněte a zapojte ten, který patří k servům dané ruky: 5 V (≥ 4 A) pro 7,4V serva, 12 V (≥ 5 A) jen pro follower 12 V.[2] Naše poznámka: zdroje si popište stejně jako ruce (L/F).</li>
<li class="fix"><b>Konektor nesedí, nebo serva při zátěži slábnou a restartují se.</b> Řešení popisuje <a href="#e4">etapa 4</a>.</li>
</ul>

<h3>Kalibrace</h3>
<ul>
<li class="fix"><b>Hláška „Mismatch between calibration values in the motor and the calibration file or no calibration file found“.</b> Příčina: ruka pod tímto ID ještě kalibraci nemá, hodnoty v servech se liší od uloženého souboru, nebo jste použili jiné <code>--robot.id</code> / <code>--teleop.id</code> než při kalibraci. Řešení: používejte stále stejné ID. Když kalibrace pro ID existuje, LeRobot nabídne „Press ENTER to use provided calibration file…“; písmeno <code>c</code> a Enter spustí novou kalibraci.[7]</li>
<li class="fix"><b>Hláška „Some motors have the same min and max values“.</b> Příčina: Enter jste stiskli dřív, než se vypsaným kloubem pohnulo. Řešení: kalibraci zopakujte a každým kloubem projeďte celý rozsah, teprve pak Enter.[1,7]</li>
<li class="fix"><b>Kloub jde na opačnou stranu, jen kousek, nebo ruka při kalibraci klesne.</b> Řešení popisuje <a href="#e5">etapa 5</a>.</li>
</ul>`,
    en: `<p>The problems builders run into most often, grouped by where they show up. LeRobot messages in quotes are the exact text printed by version 0.6.1.[7] Where a stage already covers the fix, we link to it. Problems with the virtual-arm dry run are covered in <a href="{root}en/guides/so101-lerobot-simulation/#problemy">Before the parts arrive</a>.</p>
<p class="doc-note"><i aria-hidden="true"></i><span><b>Power safety.</b> Unplug the power supply before you reconnect any servo or board cable. The 7.4 V in a servo’s name is not the supply voltage: the SO-101 bill of materials powers these servos from a 5 V supply, and the 12 V follower servos from a 12 V supply (at least 5 A).[2] Our note: never connect a 12 V supply to an arm with 7.4 V servos. The bill of materials uses no batteries (such as LiPo) and this guide does not cover them; a damaged or short-circuited LiPo cell can catch fire. Use a CE-marked mains adapter.</span></p>

<h3>Installing LeRobot</h3>
<ul>
<li class="fix"><b>pip can’t find <code>lerobot==0.6.1</code>.</b> Cause: an older Python; LeRobot 0.6.1 requires Python 3.12 or newer.[3] Fix: create an environment with Python 3.12 as in the <a href="#install">installation step in stage 2</a>.</li>
<li class="fix"><b>Message “'feetech-servo-sdk' is required but not installed”.</b> Cause: LeRobot was installed without the Feetech servo extra. Fix: <code>pip install "lerobot[feetech,core-scripts]==0.6.1"</code> in the activated environment.[7]</li>
<li class="fix"><b>The command <code>lerobot-find-port</code> or <code>lerobot-setup-motors</code> is not found.</b> Cause (our note): the new terminal window does not have the environment you installed LeRobot into activated. Fix: <code>source .venv-lerobot/bin/activate</code>, on Windows <code>.venv-lerobot\\Scripts\\activate</code>.</li>
</ul>

<h3>Port and USB</h3>
<ul>
<li class="fix"><b>Message “Could not connect on port '…'. Make sure you are using the correct port.”</b> Cause: the command names a different port from the board’s, the board isn’t connected, or (on Linux) you have no access to the port, see the next item. LeRobot prints this message for any failure to open the port; the underlying error, such as “Permission denied”, appears above it in the output. Fix: run <code>lerobot-find-port</code> again and copy the port exactly.[7] Our note: on Linux the <code>/dev/ttyACM…</code> number can change after you unplug and replug the boards; look it up again.</li>
<li class="fix"><b>“Permission denied” on <code>/dev/ttyACM0</code> (Linux)</b> (an operating-system message). Cause: your user has no access to the port. Fix: <code>sudo chmod 666 /dev/ttyACM0</code> (and the same for the second board).[1] Our note: you may need to repeat it after replugging the board.</li>
<li class="fix"><b><code>lerobot-find-port</code> reports “Could not detect the port. No difference was found”.</b> Cause: the computer doesn’t see the board at all.[7] Fix: use a USB-C data cable (the buying plan lists a data cable; our note: a charge-only cable has no data wires) and on Windows install the USB–serial driver, see the <a href="#e2">Windows note in stage 2</a>.</li>
<li class="fix"><b><code>lerobot-find-port</code> reports “Could not detect the port. More than one port was found”.</b> Cause: more than one port changed between the two listings, for example because you unplugged both boards at once. Fix: run it again and unplug only one board.[7]</li>
<li class="fix"><b>During teleoperation the wrong arm moves, or nothing.</b> Cause: the follower and leader ports are swapped. The official examples use the same port for both arms, but each arm has its own. Fix: use the ports from stage 2, see <a href="#e5">stage 5</a>.</li>
</ul>

<h3>Servo IDs and bus speed</h3>
<ul>
<li class="fix"><b>Message “Motor 'gripper' (model 'sts3215') was not found. Make sure it is connected.”</b> Cause: the servo doesn’t answer. Fix: check the power supply (USB doesn’t power the servos), the USB cable, the 3-pin cable and the Waveshare jumpers on channel B, as <a href="#e2">stage 2</a> describes.[1,7]</li>
<li class="fix"><b>Message “Found one motor on baudrate=… with id=… but it has a model number … different than the one expected”.</b> Cause: the servo on the board is not an STS3215; LeRobot’s SO-101 configuration expects an STS3215 on all six joints.[7] Fix: connect the right servo, always only one.</li>
<li class="fix"><b>Servos from another robot, or with an unknown bus speed.</b> Cause: an ID and bus speed (baud rate) different from the SO-101’s.[1] Fix: run them through <code>lerobot-setup-motors</code>. The script tries every speed the servo supports, finds the single connected servo and writes its ID and LeRobot’s default speed of 1,000,000 baud.[7] That is why only one servo may be connected at a time.</li>
<li class="fix"><b>After assembly, a “motor check failed” message listing “Missing motor IDs”.</b> Cause: the servo with that ID in the chain doesn’t answer; most often a loose cable, which also cuts off every servo after it (<a href="#e4">stage 4</a>), or a servo whose ID was never written. Fix: check the connectors at the missing ID; if that doesn’t help, set that servo up again on its own (<a href="#e2">stage 2</a>). A “Motors with incorrect model numbers” list means a servo that is not an STS3215.[7]</li>
</ul>

<h3>Servo variant and gear ratio</h3>
<ul>
<li class="fix"><b>LeRobot accepted the servo, but one joint behaves differently</b> (the leader is stiff or drops by itself). Cause: a swapped variant. LeRobot only checks the servo’s model number, and STS3215 has a single one.[7] Our note: all STS3215 variants appear to report the same model number, so LeRobot can’t tell voltage or gear ratio apart. Fix: compare the servo labels with the <a href="#e0">gear-ratio table in stage 0</a> and swap the servo; leader details are in <a href="#e3">stage 3</a>. You can check a listing before ordering in the <a href="{root}en/plan/so101/">buying plan</a>.</li>
<li class="fix"><b>One arm has both 12 V and 7.4 V servos.</b> Cause: a mix-up when unpacking. Fix: unplug the supply at once and sort the servos by their labels. They must never share a bus or a supply.[2]</li>
</ul>

<h3>Power</h3>
<ul>
<li class="fix"><b>The supply doesn’t match the servos</b> (12 V on an arm with 7.4 V servos, or 5 V on the 12 V follower). Cause: the two arms’ supplies are easy to swap, both recommended ones have a 5.5 × 2.1 mm plug. Fix: unplug it and connect the one that belongs to that arm’s servos: 5 V (≥ 4 A) for 7.4 V servos, 12 V (≥ 5 A) only for the 12 V follower.[2] Our note: label the supplies like the arms (L/F).</li>
<li class="fix"><b>The plug doesn’t fit, or the servos weaken and restart under load.</b> <a href="#e4">Stage 4</a> covers the fix.</li>
</ul>

<h3>Calibration</h3>
<ul>
<li class="fix"><b>Message “Mismatch between calibration values in the motor and the calibration file or no calibration file found”.</b> Cause: the arm has no calibration under this ID yet, the values stored in the servos differ from the saved file, or you used a different <code>--robot.id</code> / <code>--teleop.id</code> than when calibrating. Fix: always use the same ID. When a calibration exists for the ID, LeRobot offers “Press ENTER to use provided calibration file…”; typing <code>c</code> and Enter runs a new calibration.[7]</li>
<li class="fix"><b>Message “Some motors have the same min and max values”.</b> Cause: you pressed Enter before moving the listed joint. Fix: repeat the calibration and move every joint through its full range before pressing Enter.[1,7]</li>
<li class="fix"><b>A joint moves the wrong way or only a little, or the arm drops during calibration.</b> <a href="#e5">Stage 5</a> covers the fix.</li>
</ul>`
  },
  about: {
    cs: `<p><b>Jak číst tento návod.</b> Postup, šrouby a příkazy přebíráme z <a href="https://huggingface.co/docs/lerobot/so101">oficiálního návodu LeRobot</a> a z <a href="https://github.com/TheRobotStudio/SO-ARM100">repozitáře SO-ARM100</a> (stav k 29. 10. 2026). Doplňky, které v oficiálních zdrojích nejsou, označujeme <b>naše poznámka</b>. Všechny časy jsou <b>odhady</b>: zdokumentovanou vlastní stavbu zatím nemáme, upřesníme je podle ní. Když se tento návod a oficiální dokumentace liší, platí oficiální dokumentace.</p>
<p>Pořadí sleduje oficiální návod: ID serv se nastavují před montáží, každé servo samostatně. Kalibrace přichází až na sestavenou ruku.</p>
<p class="src">Všechny časy jsou odhady, ne změřené hodnoty. Doba tisku ≈ {bt:print} h za pár je údaj z našeho katalogu; oficiální zdroje dobu tisku neuvádějí. Pokud máte stavebnici s vytištěnými díly, etapu 1 přeskočíte.</p>
<p class="src">Obrázky kroků jsou naše rendery z CAD modelu SO-101 (The Robot Studio, <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100</a>, přes <a href="https://github.com/google-deepmind/mujoco_menagerie/tree/main/robotstudio_so101">MuJoCo Menagerie</a>, licence Apache 2.0), kreslí follower. Šrouby, řídicí deska a kabel jsou schematické značky; čísla v kroužcích odkazují na legendu šroubů v obrázku.</p>`,
    en: `<p><b>How to read this guide.</b> Steps, screws and commands come from the <a href="https://huggingface.co/docs/lerobot/so101">official LeRobot guide</a> and the <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100 repository</a> (as of 29 Oct 2026). Additions that are not in the official sources are marked <b>our note</b>. All times are <b>estimates</b>: we don’t have a documented build of our own yet and will update them from it. Where this guide and the official documentation differ, the official documentation wins.</p>
<p>The order follows the official guide: servo IDs are set before assembly, one servo at a time. Calibration needs the assembled arm.</p>
<p class="src">All times are estimates, not measurements. The ≈ {bt:print} h print time per pair comes from our catalogue; the official sources don’t state a print time. With a kit that includes printed parts, skip stage 1.</p>
<p class="src">The step images are our renders of the SO-101 CAD model (The Robot Studio, <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100</a>, via <a href="https://github.com/google-deepmind/mujoco_menagerie/tree/main/robotstudio_so101">MuJoCo Menagerie</a>, Apache License 2.0) and show the follower. Screws, the driver board and the cable are schematic symbols; the numbers in circles refer to the screw legend in the image.</p>`
  },
  sources: {
    cs: `<ol>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/so101">LeRobot – SO-101</a> (převody serv, ID, montáž kloubů, kalibrace). Ověřeno 29. 10. 2026.</li>
<li>The Robot Studio: <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100 na GitHubu</a> (kusovník, varianty serv a zdrojů, nastavení tisku, měrky). Ověřeno 29. 10. 2026.</li>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/installation">LeRobot – Installation</a> a <a href="https://pypi.org/project/lerobot/0.6.1/">LeRobot 0.6.1 na PyPI</a> (Python ≥ 3.12). Ověřeno 30. 10. 2026.</li>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/il_robots">LeRobot – Getting started with real-world robots</a> (teleoperace). Ověřeno 29. 10. 2026.</li>
<li>Zdrojový kód LeRobot: <a href="https://github.com/huggingface/lerobot/blob/main/src/lerobot/robots/so_follower/so_follower.py">so_follower.py</a> a <a href="https://github.com/huggingface/lerobot/blob/main/src/lerobot/motors/motors_bus.py">motors_bus.py</a> (kalibrace, omezení chapadla). Větev main, 29. 10. 2026.</li>
<li>Waveshare a Eckstein: <a href="https://www.waveshare.com/wiki/Bus_Servo_Adapter_(A)">Bus Servo Adapter (A), wiki</a> a <a href="https://eckstein-shop.de/WaveShare-Serial-Bus-Servo-Driver-Board-for-ST-SC-Serial-Bus-Servos-EN">Serial Bus Servo Driver Board u obchodu Eckstein</a> (napájecí zdířka 5,5 × 2,1 mm, vstup 9–12,6 V). Ověřeno 30. 10. 2026.</li>
<li>Zdrojový kód LeRobot 0.6.1 (tag v0.6.1): <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/motors/feetech/feetech.py">feetech.py</a>, <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/motors/motors_bus.py">motors_bus.py</a>, <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/robots/so_follower/so_follower.py">so_follower.py</a>, <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/teleoperators/so_leader/so_leader.py">so_leader.py</a> a <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/scripts/lerobot_find_port.py">lerobot_find_port.py</a> (chybové hlášky, hledání serva a rychlosti sběrnice, kalibrace). Ověřeno 7. 11. 2026.</li>
</ol>`,
    en: `<ol>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/so101">LeRobot – SO-101</a> (servo ratios, IDs, joint assembly, calibration). Checked 29 Oct 2026.</li>
<li>The Robot Studio: <a href="https://github.com/TheRobotStudio/SO-ARM100">SO-ARM100 on GitHub</a> (bill of materials, servo and supply variants, print settings, gauges). Checked 29 Oct 2026.</li>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/installation">LeRobot – Installation</a> and <a href="https://pypi.org/project/lerobot/0.6.1/">LeRobot 0.6.1 on PyPI</a> (Python ≥ 3.12). Checked 30 Oct 2026.</li>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/il_robots">LeRobot – Getting started with real-world robots</a> (teleoperation). Checked 29 Oct 2026.</li>
<li>LeRobot source code: <a href="https://github.com/huggingface/lerobot/blob/main/src/lerobot/robots/so_follower/so_follower.py">so_follower.py</a> and <a href="https://github.com/huggingface/lerobot/blob/main/src/lerobot/motors/motors_bus.py">motors_bus.py</a> (calibration, gripper limit). Main branch, 29 Oct 2026.</li>
<li>Waveshare and Eckstein: <a href="https://www.waveshare.com/wiki/Bus_Servo_Adapter_(A)">Bus Servo Adapter (A) wiki</a> and the <a href="https://eckstein-shop.de/WaveShare-Serial-Bus-Servo-Driver-Board-for-ST-SC-Serial-Bus-Servos-EN">Serial Bus Servo Driver Board at Eckstein</a> (5.5 × 2.1 mm power jack, 9–12.6 V input). Checked 30 Oct 2026.</li>
<li>LeRobot 0.6.1 source code (tag v0.6.1): <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/motors/feetech/feetech.py">feetech.py</a>, <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/motors/motors_bus.py">motors_bus.py</a>, <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/robots/so_follower/so_follower.py">so_follower.py</a>, <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/teleoperators/so_leader/so_leader.py">so_leader.py</a> and <a href="https://github.com/huggingface/lerobot/blob/v0.6.1/src/lerobot/scripts/lerobot_find_port.py">lerobot_find_port.py</a> (error messages, finding a servo and its bus speed, calibration). Checked 7 Nov 2026.</li>
</ol>`
  }
};
