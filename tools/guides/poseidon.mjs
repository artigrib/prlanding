// Poseidon syringe pump build guide, one step per screen, both languages side by side.
// Rendered by tools/guides/steps.mjs; checked by tests/guide-poseidon.test.mjs. Step format: see tools/guides/openflexure.mjs.
// The authors show the assembly only in videos. The order of the mechanical steps, the positions and the screw lengths come from
// their STL files (commit 5a139fe), measured by us, and from their bill of materials; electronics and software from the texts in Sources.
const GH = 'https://github.com/pachterlab/poseidon';
const V_PUMP = 'https://www.youtube.com/watch?v=7YSiO6usR1M', V_ARD = 'https://www.youtube.com/watch?v=Xl02fsRCJ7U', V_RUN = 'https://youtu.be/VmoB_fPc4L4';
const SPEED = 'https://www.airspayce.com/mikem/arduino/AccelStepper/index.html';

const screws = (L) => {
  const cs = L === 'cs', T = cs ? ['Díl', 'Potřeba', 'V kusovníku autorů', 'Kam patří', 'Šrouby a matice na jednu pumpu'] : ['Part', 'Needed', 'In the authors’ list', 'Where it goes', 'Screws and nuts for one pump'];
  const rows = [
    ['M3×20', 8, '4× M3×20, 2× M3×10', cs ? 'motor 4, vodicí tyče 4' : 'motor 4, guide rods 4'],
    [cs ? 'matice M3' : 'M3 nut', 4, '2', cs ? 'vodicí tyče 4' : 'guide rods 4'],
    ['M5×50', 1, '1', cs ? 'držák stříkačky 1' : 'syringe holder 1'],
    [cs ? 'matice M5' : 'M5 nut', 2, '1', cs ? 'vozík 1, držák stříkačky 1' : 'carriage 1, syringe holder 1']];
  return `<div class="doc-t-wrap" id="screws" tabindex="0" role="region" aria-label="${T[4]}"><table class="doc-t" data-testid="screw-table">
<thead><tr>${T.slice(0, 4).map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead>
<tbody>
${rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('\n')}
</tbody></table></div>`;
};

export default {
  robot: 'poseidon', figs: 'img/assembly/poseidon/', authors: GH,
  meta: {
    cs: { title: 'Sestavení stříkačkové pumpy Poseidon | printedrobotics.cz', description: 'Návod na sestavení stříkačkové pumpy Poseidon v pěti etapách: tisk, mechanika, Arduino a CNC shield, firmware, aplikace a kalibrace s vodou.', ogTitle: 'Sestavení pumpy Poseidon krok za krokem', ogDesc: 'Otevřená stříkačková pumpa po jednotlivých krocích, s obrázky, díly ke každému kroku a řešením častých chyb. Podle souborů a dokumentace Pachter Lab.', h: 'Sestavení Poseidonu', crumb: [['Návody', 'navody']], imageAlt: 'Tištěné tělo stříkačkové pumpy Poseidon s posuvným vozíkem' },
    en: { title: 'Poseidon syringe pump assembly guide | printedrobotics.cz', description: 'Poseidon syringe pump assembly guide in five stages: printing, mechanics, Arduino and CNC shield, firmware, control app and calibration with water.', ogTitle: 'Poseidon syringe pump assembly, step by step', ogDesc: 'Build the open-source syringe pump one step at a time, with pictures, parts for each step and fixes for common mistakes. Based on the Pachter Lab’s files and documentation.', h: 'Poseidon assembly', crumb: [['Guides', 'navody']], imageAlt: 'Printed body of the Poseidon syringe pump with its sliding carriage' }
  },
  image: 'img/poseidon_white.jpg', date: '2026-12-27',
  cs: { name: 'Stříkačková pumpa Poseidon', h1: 'Sestavení pumpy Poseidon krok za krokem',
    note: 'Sami jsme ji zatím nestavěli. Autoři ukazují montáž jen ve videích, proto je pořadí kroků naše: vychází z <a href="{authors}">jejich souborů a kusovníku</a>.',
    figNote: 'Tištěné díly na obrázcích jsou z CAD souborů autorů, kupované díly a schémata jsme dokreslili.' },
  en: { name: 'Poseidon syringe pump', h1: 'Poseidon syringe pump assembly, step by step',
    note: 'We haven’t built it ourselves yet. The authors show the assembly only in videos, so the order of the steps is ours, based on <a href="{authors}">their files and parts list</a>.',
    figNote: 'The printed parts in the pictures come from the authors’ CAD files; we drew the bought parts and the diagrams.' },
  stages: [
    { id: 'e0', cs: ['Před stavbou', 'snadné'], en: ['Before you build', 'easy'] },
    { id: 'e1', cs: ['Tisk', 'snadné'], en: ['Printing', 'easy'] },
    { id: 'e2', cs: ['Mechanika', 'střední'], en: ['Mechanics', 'medium'] },
    { id: 'e3', cs: ['Elektronika', 'střední'], en: ['Electronics', 'medium'] },
    { id: 'e4', cs: ['Software a první dávka', 'střední'], en: ['Software and first dose', 'medium'] }
  ],
  steps: [
    { id: 'prepare', stage: 'e0', fig: '01-bought',
      cs: { t: 'Připravit nářadí a díly', alt: 'Rozložená pumpa, kupované díly jsou oranžové, tištěné šedé', cap: 'Oranžové díly koupíte, šedé vytisknete.',
        need: [['', 'imbusy na M3 a na spojku'], ['', 'křížový a malý plochý šroubovák'], ['', 'pilka na kov a pilník'], ['', 'kleště'], ['', 'multimetr']],
        do: ['Projděte <a href="{root}plan/poseidon/">nákupní seznam</a>. Máte všechny díly?', 'Návod popisuje jednu pumpu. Pro další opakujte mechaniku, driver a motor; deska a zdroj jsou společné.', 'Přečtěte si pokyny k bezpečnosti níže.'],
        warn: 'Pumpa není zdravotnický prostředek. Nepoužívejte ji na lidech ani na zvířatech.',
        more: ['Bezpečnost', `<ul>
<li>Autoři naměřili s 1ml stříkačkou tlak až 4 MPa. Ucpaná hadička může prasknout nebo vystříknout, proto noste ochranné brýle.[1,4]</li>
<li>Nejdřív všechno vyzkoušejte nasucho. Pumpu, která už pracovala v mokré laboratoři, nevracejte na suchý stůl.[1]</li>
<li>PLA nesnáší některá organická rozpouštědla. Ověřte, co budete čerpat.[1]</li>
<li>Arduino, shield a zdroj mějte dál od kapalin a výš než pumpu (naše poznámka).</li>
</ul>`],
        more2: ['Tabulka šroubů', `<p>Počty podle otvorů v modelu autorů. Liší se od jejich kusovníku,[8] rozdíl vysvětlujeme v kroku <a href="#clamps">Upnout tyče</a>.</p>
${screws('cs')}`] },
      en: { t: 'Get the tools and parts ready', alt: 'Exploded pump with the bought parts in orange and the printed parts in grey', cap: 'You buy the orange parts and print the grey ones.',
        need: [['', 'hex keys for M3 and the coupler'], ['', 'cross-head and small flat screwdriver'], ['', 'hacksaw and file'], ['', 'pliers'], ['', 'multimeter']],
        do: ['Go through the <a href="{root}en/plan/poseidon/">shopping list</a>. Do you have every part?', 'The guide describes one pump. For more pumps, repeat the mechanics, driver and motor; the board and supply are shared.', 'Read the safety notes below.'],
        warn: 'The pump is not a medical device. Don’t use it on people or animals.',
        more: ['Safety', `<ul>
<li>The authors measured up to 4 MPa with a 1 ml syringe. A clogged line can burst or squirt, so wear eye protection.[1,4]</li>
<li>Test everything dry first. Once a pump has worked in a wet lab, don’t take it back to a dry bench.[1]</li>
<li>Some organic solvents attack PLA. Check what you are going to pump.[1]</li>
<li>Keep the Arduino, shield and power supply away from liquids and higher than the pump (our note).</li>
</ul>`],
        more2: ['Screw table', `<p>Counts follow the holes in the authors’ model. They differ from the authors’ parts list;[8] the step <a href="#clamps">Clamp the rods</a> explains why.</p>
${screws('en')}`] } },

    { id: 'print', stage: 'e1', fig: '02-printed', parts: ['poseidon.printed'],
      cs: { t: 'Vytisknout čtyři díly', alt: 'Čtyři tištěné díly pumpy s čísly', cap: '', key: ['tělo pumpy', 'vozík', 'kryt vozíku', 'přítlak stříkačky'],
        need: [['150 g', 'PLA']],
        do: [`Stáhněte <a href="${GH}/tree/5a139fed350bbf5d775ffa9650f465e557b6ccb0/HARDWARE/pump/stl">čtyři soubory STL</a> autorů.`, 'Tělo postavte na spodní stranu, tak jak stojí na obrázku.', 'Nastavte trysku 0,4 mm a vrstvu 0,2 mm.', 'Každý díl vytiskněte jednou pro každou pumpu.'],
        warn: 'Tělo je dlouhé 247 mm. Na podložku 235 × 235 mm se vejde jen úhlopříčně, na menší ne.',
        more: ['Nastavení tisku', `<ul>
<li>Autoři používají PLA, další nastavení neuvádějí.[1]</li>
<li>Náš slicer spočítal se 2 stěnami a výplní 15 % asi 150 g a 12 hodin, se 4 stěnami a výplní 20 % asi 200 g a 15 hodin. Netiskli jsme to.</li>
<li>První verze těla se při tlaku prohýbala, proto ho autoři zesílili.[1] Pro 1ml stříkačky a vysoký tlak zvolte 4 stěny (naše doporučení).</li>
<li>Kryt položte naplocho, přítlak na bok.</li>
</ul>`],
        fix: [['Tělo se na podložku nevejde.', 'Nedělte ho, namáhá se ohybem. Nechte ho vytisknout, odhad ceny je v <a href="{root}plan/poseidon/">nákupním seznamu</a>.'], ['Rohy těla se zvedají.', 'Přidejte límec (brim) a zakryjte tiskárnu před průvanem.']] },
      en: { t: 'Print the four parts', alt: 'The four printed parts of the pump with numbers', cap: '', key: ['pump body', 'carriage', 'carriage cover', 'syringe brace'],
        need: [['150 g', 'PLA']],
        do: [`Download the authors’ <a href="${GH}/tree/5a139fed350bbf5d775ffa9650f465e557b6ccb0/HARDWARE/pump/stl">four STL files</a>.`, 'Put the body on its bottom face, the way it stands in the picture.', 'Set a 0.4 mm nozzle and 0.2 mm layers.', 'Print each part once per pump.'],
        warn: 'The body is 247 mm long. On a 235 × 235 mm bed it fits only diagonally, and on a smaller one not at all.',
        more: ['Print settings', `<ul>
<li>The authors use PLA and give no other settings.[1]</li>
<li>Our slicer estimates about 150 g and 12 hours with 2 walls and 15 % infill, or about 200 g and 15 hours with 4 walls and 20 % infill. We haven’t printed it.</li>
<li>The first version of the body bent under pressure, so the authors made it stronger.[1] For 1 ml syringes and high pressure choose 4 walls (our advice).</li>
<li>Lay the cover flat and the brace on its side.</li>
</ul>`],
        fix: [['The body doesn’t fit the bed.', 'Don’t split it, it is loaded in bending. Have it printed; the <a href="{root}en/plan/poseidon/">shopping list</a> has a price estimate.'], ['The corners of the body lift.', 'Add a brim and shield the printer from draughts.']] } },

    { id: 'fit', stage: 'e1', fig: '03-holes', parts: ['poseidon.rod', 'poseidon.m5nut'],
      cs: { t: 'Vyzkoušet otvory', alt: 'Tělo pumpy s čísly u otvorů, které je potřeba zkontrolovat', cap: '', key: ['otvory pro tyče 6 mm', 'otvory pro šrouby M3', 'drážka pro matici M5'],
        need: [['2×', 'vodicí tyč 6 mm, 200 mm'], ['1×', 'matice M5']],
        do: ['Prostrčte tyč oběma otvory na každé straně. Má jít ztuha, ale rukou.', 'Zkuste šroub M3 ve všech čtyřech otvorech shora.', 'Zasuňte matici M5 do drážky v rameni a zase ji vytáhněte.', 'Těsné otvory opatrně začistěte vrtákem nebo pilníkem.'],
        more: ['Rozměry z modelu', '<p>Otvory pro tyče mají 6,2 mm vpředu a 6,5 mm u motoru, otvory pro M3 3,3 mm. Drážka v rameni je široká 8,4 mm a vysoká 4,4 mm. Změřili jsme je v souborech STL autorů.</p>'],
        check: ['Tyče projdou tělem a jsou rovnoběžné.', 'Matice M5 jezdí v drážce ramene.', 'Tělo leží na stole a nekýve se.'] },
      en: { t: 'Try the holes', alt: 'Pump body with numbers at the holes to check', cap: '', key: ['holes for the 6 mm rods', 'holes for the M3 screws', 'groove for the M5 nut'],
        need: [['2×', '6 mm guide rod, 200 mm'], ['1×', 'M5 nut']],
        do: ['Push a rod through both holes on each side. It should be snug but go in by hand.', 'Try an M3 screw in all four holes from the top.', 'Slide an M5 nut into the groove of the arm and take it out again.', 'Clean up tight holes carefully with a drill bit or a file.'],
        more: ['Sizes from the model', '<p>The rod holes are 6.2 mm at the front and 6.5 mm at the motor, the M3 holes 3.3 mm. The groove in the arm is 8.4 mm wide and 4.4 mm high. We measured them in the authors’ STL files.</p>'],
        check: ['The rods pass through the body and are parallel.', 'The M5 nut slides in the groove of the arm.', 'The body sits on the table without rocking.'] } },

    { id: 'cut-rod', stage: 'e2', fig: '04-rod.svg', parts: ['poseidon.leadscrew'],
      cs: { t: 'Zkrátit tyč M5', alt: 'Závitová tyč s řezem na 170 mm a sraženou hranou', cap: '', key: ['řez na 170 mm', 'sražená hrana'],
        need: [['1×', 'závitová tyč M5'], ['1×', 'matice M5'], ['', 'pilka na kov, pilník']],
        do: ['Našroubujte na tyč matici až za místo řezu.', 'Uřízněte 170 mm.', 'Pilníkem srazte hranu kolem dokola.', 'Vyšroubujte matici přes řez, srovná poškozený závit.', 'Setřete piliny.'],
        warn: 'Tyč upněte za část, kterou nepoužijete, nebo přes dřevo. Čelisti svěráku závit zničí.',
        fix: [['Tyč je křivá.', 'Pokutálejte ji po rovném stole. Křivá tyč by vozíkem cukala; z metrové tyče uříznete nový kus.']] },
      en: { t: 'Cut the M5 rod', alt: 'Threaded rod with a cut at 170 mm and a chamfered end', cap: '', key: ['cut at 170 mm', 'chamfered edge'],
        need: [['1×', 'M5 threaded rod'], ['1×', 'M5 nut'], ['', 'hacksaw, file']],
        do: ['Screw a nut onto the rod past the place of the cut.', 'Cut 170 mm.', 'File a chamfer all round the end.', 'Unscrew the nut over the cut; it straightens the damaged thread.', 'Wipe off the filings.'],
        warn: 'Clamp the rod by the part you won’t use, or between pieces of wood. Bare vice jaws ruin the thread.',
        fix: [['The rod is bent.', 'Roll it on a flat table. A bent rod would make the carriage jerk; cut a new piece from the one-metre rod.']] } },

    { id: 'motor', stage: 'e2', fig: '05-motor', parts: ['poseidon.motor', 'poseidon.screws'],
      cs: { t: 'Přišroubovat motor', alt: 'Motor před čelem těla a čtyři šrouby z druhé strany', cap: '', key: ['motor', 'šrouby M3×20'],
        need: [['1×', 'motor NEMA 17'], ['4×', 'M3×20'], ['', 'imbus na M3']],
        do: ['Přiložte motor zvenku na čelo těla, hřídel dovnitř.', 'Kabel motoru otočte nahoru nebo do strany.', 'Zevnitř zašroubujte čtyři šrouby, zatím volně.', 'Dotáhněte je do kříže.'],
        fix: [['Šroub se opře dřív, než dosedne hlava.', 'Je na závit v motoru moc dlouhý. Použijte M3×18 ze stejné sady.']] },
      en: { t: 'Screw on the motor', alt: 'Motor in front of the end of the body and four screws from the other side', cap: '', key: ['motor', 'M3×20 screws'],
        need: [['1×', 'NEMA 17 motor'], ['4×', 'M3×20'], ['', 'hex key for M3']],
        do: ['Hold the motor against the outside of the body, shaft pointing in.', 'Turn the motor cable up or to the side.', 'Put in four screws from the inside, loosely for now.', 'Tighten them crosswise.'],
        fix: [['The screw stops before its head is seated.', 'It is too long for the thread in the motor. Use M3×18 from the same set.']] } },

    { id: 'coupler', stage: 'e2', fig: '06-coupler', parts: ['poseidon.coupler'],
      cs: { t: 'Nasadit spojku', alt: 'Spojka nasazená na hřídeli motoru uvnitř otvoru v těle', cap: 'Ke šroubu spojky se dostanete okénkem shora.',
        need: [['1×', 'spojka 5 × 5 mm'], ['', 'imbus na spojku']],
        do: ['Povolte oba šrouby spojky.', 'Nasaďte ji na hřídel asi 12 mm hluboko, tedy do půlky.', 'Utáhněte jen šroub u motoru.', 'Zatáhněte za spojku, nesmí se posunout.'],
        fix: [['Spojka drhne o tělo.', 'Zkontrolujte, že motor dosedá celou plochou a hřídel je uprostřed otvoru.']] },
      en: { t: 'Fit the coupler', alt: 'Coupler on the motor shaft inside the opening of the body', cap: 'You reach the coupler’s screw through the window in the top.',
        need: [['1×', '5 × 5 mm coupler'], ['', 'hex key for the coupler']],
        do: ['Loosen both screws of the coupler.', 'Slide it about 12 mm onto the shaft, that is halfway.', 'Tighten only the screw on the motor side.', 'Pull on the coupler; it must not move.'],
        fix: [['The coupler rubs on the body.', 'Check that the motor sits flat and its shaft is in the middle of the opening.']] } },

    { id: 'bearings', stage: 'e2', fig: '07-bearings', parts: ['poseidon.lm6uu'],
      cs: { t: 'Vložit ložiska do vozíku', alt: 'Vozík a dvě lineární ložiska po stranách', cap: 'Ložiska se vkládají z boků.',
        need: [['1×', 'vozík'], ['2×', 'ložisko LM6UU']],
        do: ['Zatlačte ložisko do kapsy na každém boku vozíku.', 'Prostrčte každým ložiskem tyč. Má se volně posouvat.', 'Tyče zase vytáhněte.'],
        warn: 'Na ložiska neklepejte kladivem, vypadaly by z nich kuličky.',
        fix: [['Ložisko nejde dovnitř.', 'Začistěte kapsu nožem. Vozík nenahřívejte, PLA se zkroutí.'], ['Ložisko v kapse vůli má.', 'Zajistěte ho proužkem lepicí pásky kolem pláště.']] },
      en: { t: 'Put the bearings in the carriage', alt: 'Carriage with a linear bearing on each side', cap: 'The bearings go in from the sides.',
        need: [['1×', 'carriage'], ['2×', 'LM6UU bearing']],
        do: ['Press a bearing into the pocket on each side of the carriage.', 'Push a rod through each bearing. It should slide freely.', 'Take the rods out again.'],
        warn: 'Don’t hit the bearings with a hammer, the balls would fall out.',
        fix: [['The bearing doesn’t go in.', 'Clean the pocket with a knife. Don’t heat the carriage, PLA warps.'], ['The bearing is loose in its pocket.', 'Hold it with a strip of tape around its shell.']] } },

    { id: 'nut', stage: 'e2', fig: '08-nut',
      cs: { t: 'Matice a tyč do vozíku', alt: 'Vozík zespodu, pod ním matice M5 a vpředu závitová tyč', cap: 'Vozík při pohledu zespodu.', key: ['matice M5', 'závitová tyč'],
        need: [['1×', 'matice M5'], ['1×', 'závitová tyč 170 mm']],
        do: ['Zasuňte matici do štěrbiny ve spodku vozíku, hranou napřed.', 'Otočte vozík šipkou od sebe.', 'Zašroubujte tyč do matice zepředu, tedy z ploché strany.', 'Šroubujte, až bude vzadu čouhat asi 5 cm.'],
        fix: [['Tyč míjí matici.', 'Matice není zasunutá až nahoru. Zatlačte ji plochým šroubovákem.'], ['Matice se protáčí.', 'Štěrbina je moc volná. Vložte k matici proužek papíru.']] },
      en: { t: 'Nut and rod in the carriage', alt: 'Carriage from below with an M5 nut under it and the threaded rod in front', cap: 'The carriage seen from below.', key: ['M5 nut', 'threaded rod'],
        need: [['1×', 'M5 nut'], ['1×', '170 mm threaded rod']],
        do: ['Slide the nut into the slot in the bottom of the carriage, a corner first.', 'Turn the carriage so that its arrow points away from you.', 'Screw the rod into the nut from the front, that is from the flat side.', 'Keep turning until about 5 cm sticks out at the back.'],
        fix: [['The rod misses the nut.', 'The nut isn’t all the way up. Push it in with a flat screwdriver.'], ['The nut spins.', 'The slot is too loose. Put a strip of paper next to the nut.']] } },

    { id: 'rods', stage: 'e2', fig: '09-rods',
      cs: { t: 'Vložit vozík a vodicí tyče', alt: 'Vozík v těle pumpy a dvě vodicí tyče zasouvané od motoru', cap: 'Tyče jdou dovnitř od motoru, po jeho stranách.',
        need: [['2×', 'vodicí tyč 6 mm, 200 mm'], ['1×', 'vozík se závitovou tyčí']],
        do: ['Vložte vozík do těla. Šipky na vozíku a na těle míří stejným směrem.', 'Přední konec závitové tyče položte do zářezu ve tvaru V.', 'Od motoru zasuňte vodicí tyče přes ložiska až dopředu.', 'Zatlačte je asi 5 mm pod povrch čela u motoru.'],
        more: ['Proč právě 5 mm', '<p>Šrouby, které tyče drží, jsou od sebe 193 mm. Dvousetmilimetrová tyč leží pod oběma, jen když je od čela u motoru zapuštěná 4 až 7 mm. Změřeno v souborech autorů.</p>'],
        fix: [['Tyč nejde do ložiska.', 'Srazte jí hranu pilníkem a zasouvejte ji rovně. Šikmá tyč z ložiska vytlačí kuličky.']] },
      en: { t: 'Insert the carriage and guide rods', alt: 'Carriage in the pump body and two guide rods going in from the motor side', cap: 'The rods go in from the motor end, on both sides of the motor.',
        need: [['2×', '6 mm guide rod, 200 mm'], ['1×', 'carriage with the threaded rod']],
        do: ['Put the carriage into the body. The arrows on the carriage and the body point the same way.', 'Rest the front end of the threaded rod in the V-shaped notch.', 'Push the guide rods in from the motor end, through the bearings to the front.', 'Push them about 5 mm below the surface at the motor end.'],
        more: ['Why 5 mm', '<p>The screws that hold the rods are 193 mm apart. A 200 mm rod lies under both of them only when it sits 4 to 7 mm below the surface at the motor end. Measured in the authors’ files.</p>'],
        fix: [['The rod won’t enter the bearing.', 'File a chamfer on its end and push it in straight. A tilted rod pushes the balls out of the bearing.']] } },

    { id: 'clamps', stage: 'e2', fig: '10-clamps',
      cs: { t: 'Upnout tyče', alt: 'Čtyři šrouby nad otvory v těle a čtyři matice u bočních štěrbin', cap: '', key: ['šroub M3×20', 'matice M3 do štěrbiny'],
        need: [['4×', 'M3×20'], ['4×', 'matice M3']],
        do: ['Do každé ze čtyř štěrbin zasuňte matici M3.', 'Shora do ní zašroubujte šroub, dokud se neopře o tyč.', 'Přejeďte vozíkem tam a zpět, má jít hladce.', 'Šrouby lehce dotáhněte.'],
        warn: 'Hlava šroubu nedosedne, zůstane asi 2 mm nad zahloubením. Neutahujte ji až dolů, matice by vytrhla plast.',
        more: ['Proč M3×20, a ne M3×10', '<p>Kusovník autorů uvádí na upnutí tyčí dva šrouby M3×10.[8] V souborech STL verze v51 je ale od dosedací plochy hlavy k tyči 17,8 mm, takže M3×10 na tyč nedosáhne. Otvory jsou čtyři, dva na každou tyč. Autoři tyče zajistili až poté, co se jim při tlaku posouvaly.[4]</p>'],
        fix: [['Vozík po dotažení drhne.', 'Tyče nejsou rovnoběžné. Povolte šrouby na jednom konci, přejeďte vozíkem k němu a znovu je dotáhněte.']] },
      en: { t: 'Clamp the rods', alt: 'Four screws above the holes in the body and four nuts next to the side slots', cap: '', key: ['M3×20 screw', 'M3 nut for the slot'],
        need: [['4×', 'M3×20'], ['4×', 'M3 nut']],
        do: ['Slide an M3 nut into each of the four slots.', 'Drive a screw into it from the top until it touches the rod.', 'Move the carriage back and forth; it should run smoothly.', 'Tighten the screws lightly.'],
        warn: 'The screw head doesn’t seat; it stays about 2 mm above the recess. Don’t force it down, the nut would tear out the plastic.',
        more: ['Why M3×20 and not M3×10', '<p>The authors’ parts list has two M3×10 screws for holding the rods.[8] In the v51 STL files, however, the rod is 17.8 mm below the seat of the screw head, so an M3×10 doesn’t reach it. There are four holes, two for each rod. The authors secured the rods after they had moved under pressure.[4]</p>'],
        fix: [['The carriage binds after tightening.', 'The rods aren’t parallel. Loosen the screws at one end, move the carriage there and tighten them again.']] } },

    { id: 'couple', stage: 'e2', fig: '11-couple',
      cs: { t: 'Spojit tyč s motorem', alt: 'Závitová tyč zasunutá do spojky, tělo je průhledné', cap: 'Tělo je na obrázku průhledné.', key: ['spojka', 'závitová tyč'],
        need: [['', 'imbus na spojku']],
        do: ['Posuňte vozík s tyčí k motoru, až tyč vjede do spojky.', 'Nechte mezi tyčí a hřídelí asi 1 mm mezeru.', 'Utáhněte druhý šroub spojky.', 'Otáčejte spojkou rukou. Vozík má projet celou dráhu bez zadrhnutí.'],
        fix: [['Vozík v jednom místě tuhne.', 'Povolte šrouby motoru, dojeďte vozíkem k motoru a znovu je dotáhněte. Motor se tím vystředí.'], ['Tyč hází.', 'Je křivá, nebo je ve spojce nakřivo. Vyndejte ji a zkontrolujte na rovném stole.']],
        check: ['Tyče se v těle neposouvají.', 'Vozík projede dráhu, když otáčíte spojkou rukou.', 'Tyč se ve spojce neprotáčí.', 'Šipky na vozíku a na těle míří od motoru.'] },
      en: { t: 'Join the rod to the motor', alt: 'Threaded rod inside the coupler, with the body drawn transparent', cap: 'The body is transparent in the picture.', key: ['coupler', 'threaded rod'],
        need: [['', 'hex key for the coupler']],
        do: ['Move the carriage with the rod towards the motor until the rod enters the coupler.', 'Leave a gap of about 1 mm between the rod and the shaft.', 'Tighten the coupler’s second screw.', 'Turn the coupler by hand. The carriage should run the whole way without catching.'],
        fix: [['The carriage gets stiff in one place.', 'Loosen the motor screws, bring the carriage to the motor and tighten them again. That centres the motor.'], ['The rod wobbles.', 'It is bent or crooked in the coupler. Take it out and check it on a flat table.']],
        check: ['The guide rods don’t move in the body.', 'The carriage runs the whole way when you turn the coupler by hand.', 'The rod doesn’t slip in the coupler.', 'The arrows on the carriage and the body point away from the motor.'] } },

    { id: 'jumpers', stage: 'e3', fig: '12-jumpers.svg', parts: ['poseidon.ctrl', 'poseidon.jumper'],
      cs: { t: 'Osadit propojky na shieldu', alt: 'Schéma: tři propojky v patici driveru a jedna mezi EN a GND', cap: 'Schéma, skutečná deska má popisky jinde.', key: ['M0, M1 a M2 v patici X', 'EN a GND'],
        need: [['1×', 'CNC Shield'], ['4×', 'propojka']],
        do: ['Najděte na shieldu patici X. Drivery zatím nezasouvejte.', 'Mezi řadami patice nasaďte tři propojky: M0, M1 a M2.', 'Jednou propojkou spojte EN a GND.', 'Nasaďte shield na Arduino, žádný pin nesmí zůstat vedle.'],
        more: ['K čemu propojky jsou', '<ul><li>Tři propojky zapnou u DRV8825 mikrokrokování 1/32, tedy 6400 kroků na otáčku.[1,5]</li><li>Shield má na signálu EN rezistor, který bez propojky motory vypíná.[6] Firmware autorů s propojkou počítá.[9]</li><li>Druhá pumpa patří do patice Y, třetí do Z. I tam osaďte tři propojky.</li></ul>'],
        fix: [['Pod drivery už propojky jsou.', 'Některé sady je mají osazené z výroby. Jen zkontrolujte, že jsou všechny tři.'], ['Máte jen drivery A4988.', 'Fungují, ale s třemi propojkami krokují po 1/16. V aplikaci pak nastavte 16.']] },
      en: { t: 'Fit the jumpers on the shield', alt: 'Diagram: three jumpers in the driver socket and one between EN and GND', cap: 'A diagram; the labels on the real board are elsewhere.', key: ['M0, M1 and M2 in socket X', 'EN and GND'],
        need: [['1×', 'CNC Shield'], ['4×', 'jumper cap']],
        do: ['Find socket X on the shield. Don’t plug in the drivers yet.', 'Fit three jumpers between the rows of the socket: M0, M1 and M2.', 'Connect EN and GND with one jumper.', 'Plug the shield onto the Arduino; no pin may be left outside.'],
        more: ['What the jumpers do', '<ul><li>Three jumpers switch the DRV8825 to 1/32 microstepping, which is 6400 steps per turn.[1,5]</li><li>The shield has a resistor on the EN signal that keeps the motors off without the jumper.[6] The authors’ firmware counts on that jumper.[9]</li><li>The second pump goes to socket Y, the third to Z. Fit three jumpers there too.</li></ul>'],
        fix: [['There are jumpers under the drivers already.', 'Some kits come with them fitted. Just check that all three are there.'], ['You only have A4988 drivers.', 'They work, but with three jumpers they step at 1/16. Set 16 in the app then.']] } },

    { id: 'driver', stage: 'e3', fig: '13-driver.svg', parts: ['poseidon.driver'],
      cs: { t: 'Zasunout driver', alt: 'Schéma: pin EN na driveru patří k popisku EN v patici', cap: 'Schéma.', key: ['EN na driveru patří k EN na shieldu', 'chladič', 'trimr proudu'],
        need: [['1×', 'driver DRV8825'], ['1×', 'chladič']],
        do: ['Odpojte USB i zdroj.', 'Najděte popisek EN na driveru a v patici X.', 'Zasuňte driver tak, aby byly u sebe.', 'Nalepte chladič na čip. Nesmí se dotýkat pinů.'],
        warn: 'Obrácený driver se po zapnutí okamžitě zničí a může vzít s sebou i desku.',
        more: ['Pozor na trimr', '<p>Neřiďte se polohou trimru. DRV8825 ho má na jiném místě než A4988,[5] takže podle fotky s A4988 byste driver obrátili. Rozhoduje jen popisek EN.[6]</p>'],
        fix: [['Popisek na driveru chybí.', 'Bývá na spodní straně desky. Porovnejte driver s obrázkem zapojení u výrobce.']] },
      en: { t: 'Plug in the driver', alt: 'Diagram: the EN pin of the driver goes to the EN label of the socket', cap: 'Diagram.', key: ['EN on the driver goes to EN on the shield', 'heatsink', 'current trimmer'],
        need: [['1×', 'DRV8825 driver'], ['1×', 'heatsink']],
        do: ['Unplug USB and the power supply.', 'Find the EN label on the driver and in socket X.', 'Plug the driver in so that the two are together.', 'Stick the heatsink on the chip. It must not touch the pins.'],
        warn: 'A driver plugged in backwards is destroyed the moment you switch on and can take the board with it.',
        more: ['Mind the trimmer', '<p>Don’t go by the position of the trimmer. The DRV8825 has it in a different place than the A4988,[5] so a photo with an A4988 would lead you to plug it in backwards. Only the EN label counts.[6]</p>'],
        fix: [['There is no label on the driver.', 'It is often on the underside of the board. Compare the driver with the maker’s pinout.']] } },

    { id: 'power', stage: 'e3', fig: '14-power.svg', parts: ['poseidon.psu'],
      cs: { t: 'Připojit zdroj 12 V', alt: 'Schéma: zdroj 12 V, plus a minus do svorek shieldu', cap: 'Barvy vodičů se u zdrojů liší, polaritu vždy změřte.', key: ['kabel bez konektoru', 'plus', 'minus'],
        need: [['1×', 'zdroj 12 V'], ['', 'štípací kleště'], ['', 'multimetr']],
        do: ['Zdroj vytáhněte ze zásuvky a ustřihněte konektor na konci kabelu.', 'Odizolujte asi 6 mm obou vodičů a oddělte je od sebe.', 'Zapojte zdroj, multimetrem najděte plus a zdroj zase odpojte.', 'Utáhněte vodiče do svorek shieldu: plus k +, minus k −.'],
        warn: 'Stříhejte jen tenký kabel za adaptérem, nikdy síťovou část. Přehozená polarita desku zničí.',
        more: ['Proč dva zdroje', '<p>Zdroj 12 V napájí jen motory. Arduino se napájí zvlášť, z USB.[6] Autoři také připojují kabel zdroje s ustřiženým koncem přímo do svorek.[8] Stříhat nemusíte, když použijete zásuvku DC 5,5 × 2,1 mm se šroubovacími svorkami; v plánu není.</p>'],
        fix: [['Multimetr ukazuje záporné číslo.', 'Červený hrot je na minusu. Plus je ten druhý vodič.']] },
      en: { t: 'Connect the 12 V supply', alt: 'Diagram: 12 V supply with plus and minus going to the terminal of the shield', cap: 'Wire colours differ between supplies, so always measure the polarity.', key: ['cable without its plug', 'plus', 'minus'],
        need: [['1×', '12 V supply'], ['', 'wire cutters'], ['', 'multimeter']],
        do: ['Unplug the supply from the wall and cut off the plug at the end of its cable.', 'Strip about 6 mm of both wires and keep them apart.', 'Plug the supply in, find plus with the multimeter and unplug it again.', 'Fasten the wires in the shield’s terminal: plus to +, minus to −.'],
        warn: 'Cut only the thin cable after the adapter, never the mains side. Reversed polarity destroys the board.',
        more: ['Why two supplies', '<p>The 12 V supply powers only the motors. The Arduino is powered separately, from USB.[6] The authors also connect the stripped end of the supply cable straight to the terminal.[8] You don’t have to cut anything if you use a 5.5 × 2.1 mm DC socket with screw terminals; it isn’t in the plan.</p>'],
        fix: [['The multimeter shows a negative number.', 'The red probe is on minus. Plus is the other wire.']] } },

    { id: 'current', stage: 'e3', fig: '15-vref.svg',
      cs: { t: 'Nastavit proud motoru', alt: 'Schéma: multimetr mezi trimrem driveru a GND ukazuje 0,25 V', cap: '', key: ['trimr', 'GND'],
        need: [['', 'multimetr'], ['', 'malý plochý šroubovák']],
        do: ['Motor nechte odpojený. Zapojte USB i zdroj 12 V.', 'Multimetr přepněte na 2 V DC. Černý hrot dejte na GND, červený na kov trimru.', 'Pomalu otáčejte trimrem, až uvidíte 0,25 V.', 'Zdroj i USB odpojte.'],
        warn: 'Hrotem nezkratujte sousední piny. Driver může pálit.',
        more: ['Jak jsme došli k 0,25 V', '<ul><li>U DRV8825 platí: proud = 2 × napětí na trimru.[5] Motor z našeho plánu má jmenovitý proud 0,5 A, tedy 0,25 V.</li><li>Jiný motor: vydělte jeho proud v ampérech dvěma.</li><li>Víc proudu znamená víc síly i vyšší tlak ve stříkačce. Autoři ho nastavili tak, aby se motor zastavil dřív, než 1ml stříkačka přesáhne 4 MPa.[1]</li></ul>'],
        fix: [['Multimetr ukazuje nulu.', 'Zkontrolujte zdroj 12 V, driver si napětí vyrábí z něj. Hrot musí být na kovu trimru.'], ['Napětí skáče.', 'Trimr je citlivý. Otáčejte po malých kouscích a měřte, až když ho pustíte.']] },
      en: { t: 'Set the motor current', alt: 'Diagram: a multimeter between the driver’s trimmer and GND shows 0.25 V', cap: '', key: ['trimmer', 'GND'],
        need: [['', 'multimeter'], ['', 'small flat screwdriver']],
        do: ['Leave the motor unplugged. Connect USB and the 12 V supply.', 'Set the multimeter to 2 V DC. Put the black probe on GND and the red one on the metal of the trimmer.', 'Turn the trimmer slowly until you see 0.25 V.', 'Unplug the supply and USB.'],
        warn: 'Don’t short neighbouring pins with the probe. The driver can be hot enough to burn you.',
        more: ['Where 0.25 V comes from', '<ul><li>For the DRV8825, current = 2 × the voltage on the trimmer.[5] The motor in our plan is rated for 0.5 A, so 0.25 V.</li><li>For another motor, divide its rated current in amps by two.</li><li>More current means more force and more pressure in the syringe. The authors set it so that the motor stalls before a 1 ml syringe goes over 4 MPa.[1]</li></ul>'],
        fix: [['The multimeter shows zero.', 'Check the 12 V supply; the driver makes this voltage from it. The probe must touch the metal of the trimmer.'], ['The voltage jumps.', 'The trimmer is sensitive. Turn it in small steps and read the value after you let go.']] } },

    { id: 'motor-plug', stage: 'e3', fig: '16-plug.svg',
      cs: { t: 'Zapojit motor', alt: 'Schéma: čtyři vodiče motoru ve dvou párech vedou do konektoru X', cap: 'Schéma. Otočením konektoru o 180° se obrátí směr.', key: ['první cívka', 'druhá cívka'],
        need: [['1×', 'motor s kabelem'], ['', 'multimetr']],
        do: ['Zkontrolujte, že USB i zdroj jsou odpojené.', 'Multimetrem najděte dva páry vodičů, mezi kterými naměříte odpor. Každý pár je jedna cívka.', 'Zasuňte konektor na čtyři piny vedle driveru X, páry vedle sebe.'],
        warn: 'Motor nikdy nezapojujte ani neodpojujte pod napětím. Driver se tím zničí.[5]',
        more: ['Když má motor holé vodiče', '<p>Obchod neuvádí, jestli je na kabelu konektor. Pokud není, nasaďte na každý vodič dutinku Dupont 2,54 mm. Barvy se u výrobců liší, proto se řiďte měřením odporu.</p>'],
        check: ['Tři propojky pod driverem a jedna mezi EN a GND.', 'Popisky EN na driveru a shieldu jsou u sebe.', 'Napětí na trimru je 0,25 V.', 'Plus zdroje je v +, minus v −.', 'Vodiče jedné cívky jsou vedle sebe.'] },
      en: { t: 'Plug in the motor', alt: 'Diagram: four motor wires in two pairs go to connector X', cap: 'Diagram. Turning the plug by 180° reverses the direction.', key: ['first coil', 'second coil'],
        need: [['1×', 'motor with its cable'], ['', 'multimeter']],
        do: ['Check that USB and the supply are unplugged.', 'With the multimeter, find the two pairs of wires that show a resistance between them. Each pair is one coil.', 'Push the plug onto the four pins next to driver X, with the wires of each pair side by side.'],
        warn: 'Never connect or disconnect the motor while the power is on. It destroys the driver.[5]',
        more: ['If the motor has bare wires', '<p>The shop doesn’t say whether the cable has a plug. If it doesn’t, put a 2.54 mm Dupont socket on each wire. Colours differ between makers, so go by the resistance you measure.</p>'],
        check: ['Three jumpers under the driver and one between EN and GND.', 'The EN labels of the driver and the shield are together.', 'The trimmer is at 0.25 V.', 'Plus of the supply is in +, minus in −.', 'The wires of one coil are next to each other.'] } },

    { id: 'firmware', stage: 'e4', fig: '17-firmware.svg',
      cs: { t: 'Nahrát firmware', alt: 'Schéma: počítač nahrává program do Arduina přes USB', cap: '', key: ['kabel USB'],
        need: [['', 'počítač s Arduino IDE'], ['1×', 'kabel USB']],
        do: ['V Arduino IDE otevřete správce knihoven a nainstalujte AccelStepper.', `Stáhněte <a href="${GH}">projekt autorů</a> a otevřete z něj <code>arduino_serialCOM_v0.1.ino</code>.`, 'Připojte Arduino, vyberte desku Arduino Uno a její port.', 'Klikněte na Nahrát.'],
        more: ['Kde program je', '<p>Ve složce <code>SOFTWARE/arduino_serialCOM_v0.1</code>.[1] S počítačem mluví rychlostí 230400 baudů a řídí tři motory v paticích X, Y a Z.[9]</p>'],
        fix: [['Chybí AccelStepper.h.', 'Knihovna není nainstalovaná. Ve správci knihoven hledejte AccelStepper.'], ['Port v nabídce není.', 'Zkuste jiný kabel USB, některé umí jen nabíjet. Deska v sadě může potřebovat ovladač převodníku USB.']] },
      en: { t: 'Upload the firmware', alt: 'Diagram: a computer uploads the program to the Arduino over USB', cap: '', key: ['USB cable'],
        need: [['', 'computer with the Arduino IDE'], ['1×', 'USB cable']],
        do: ['In the Arduino IDE, open the library manager and install AccelStepper.', `Download the <a href="${GH}">authors’ project</a> and open <code>arduino_serialCOM_v0.1.ino</code> from it.`, 'Connect the Arduino and choose the board Arduino Uno and its port.', 'Click Upload.'],
        more: ['Where the program is', '<p>In the folder <code>SOFTWARE/arduino_serialCOM_v0.1</code>.[1] It talks to the computer at 230400 baud and drives three motors in sockets X, Y and Z.[9]</p>'],
        fix: [['AccelStepper.h is missing.', 'The library isn’t installed. Search for AccelStepper in the library manager.'], ['The port isn’t in the list.', 'Try another USB cable, some only charge. The board in the kit may need a driver for its USB converter.']] } },

    { id: 'app', stage: 'e4', fig: '18-app.svg',
      cs: { t: 'Spustit ovládací aplikaci', alt: 'Okno terminálu s příkazy pro spuštění aplikace', cap: '',
        need: [['', 'počítač s Pythonem 3']],
        do: ['Nainstalujte knihovny a aplikaci spusťte ze složky <code>SOFTWARE</code>.', 'Na Debianu, Ubuntu a Raspberry Pi OS použijte příkazy níže, pro Windows a macOS rozbalte poznámku.'],
        code: `sudo apt install git python3-pyqt5 python3-serial python3-opencv
git clone ${GH}.git
cd poseidon/SOFTWARE
python3 poseidon_main.py`,
        more: ['Windows a macOS', `<p>Nainstalujte Python 3 a v terminálu spusťte <code>pip install pyqt5 pyserial opencv-python</code>. Pak ve složce <code>SOFTWARE</code> spusťte <code>python poseidon_main.py</code>.</p>
<p>Příkazy v README autorů jsou z roku 2019 a počítají s Pythonem 3.5.[1] Tyto jsou naše aktualizace, aplikaci jsme s nimi nespouštěli.</p>`],
        fix: [['Na Linuxu nejde otevřít port.', 'Přidejte se do skupiny <code>dialout</code>: <code>sudo usermod -aG dialout $USER</code>. Potom se odhlaste a přihlaste.'], ['ModuleNotFoundError: serial.', 'Potřebujete balíček <code>pyserial</code>, ne <code>serial</code>.']] },
      en: { t: 'Start the control app', alt: 'Terminal window with the commands that start the app', cap: '',
        need: [['', 'computer with Python 3']],
        do: ['Install the libraries and start the app from the <code>SOFTWARE</code> folder.', 'On Debian, Ubuntu and Raspberry Pi OS use the commands below; for Windows and macOS open the note.'],
        code: `sudo apt install git python3-pyqt5 python3-serial python3-opencv
git clone ${GH}.git
cd poseidon/SOFTWARE
python3 poseidon_main.py`,
        more: ['Windows and macOS', `<p>Install Python 3 and run <code>pip install pyqt5 pyserial opencv-python</code> in a terminal. Then, in the <code>SOFTWARE</code> folder, run <code>python poseidon_main.py</code>.</p>
<p>The commands in the authors’ README date from 2019 and expect Python 3.5.[1] These are our updates; we haven’t run the app with them.</p>`],
        fix: [['The port can’t be opened on Linux.', 'Add yourself to the <code>dialout</code> group: <code>sudo usermod -aG dialout $USER</code>. Then log out and in again.'], ['ModuleNotFoundError: serial.', 'You need the package <code>pyserial</code>, not <code>serial</code>.']] } },

    { id: 'settings', stage: 'e4', fig: '19-settings.svg',
      cs: { t: 'Nastavit aplikaci', alt: 'Zjednodušená karta Setup s hodnotami pro první zkoušku', cap: 'Zjednodušená karta Setup. Popisky jsou stejné jako v aplikaci.', key: ['port Arduina', 'mikrokrokování 32', 'stříkačka', 'jednotky, rychlost, zrychlení', 'délka kroku', 'připojit a odeslat'],
        need: [['', 'připojené Arduino']],
        do: ['Nejdřív zapojte zdroj 12 V a Arduino, pak vyberte port (Select port).', 'Set Microstepping změňte z 1 na <b>32</b>.', 'U pumpy 1 nastavte mm/s, rychlost 0,25, zrychlení 1 a Jog Delta 10.0.', 'Klikněte na Connect to Controller a potom na Send all settings.'],
        warn: 'Aplikace začíná s mikrokrokováním 1. Když ho nezměníte, pumpa dávkuje 32× méně, než ukazuje.',
        more: ['Jakou rychlost pumpa zvládne', `<p>Jeden milimetr posuvu je při 1/32 celkem 8000 kroků. Knihovna na Arduinu zvládne <a href="${SPEED}">asi 4000 kroků za sekundu</a>,[7] tedy nejvýš kolem 0,5 mm/s. S 10ml stříkačkou je to přibližně 290 ml/h, s 1ml asi 31 ml/h. Spočítali jsme to, neměřili.</p>`],
        fix: [['Cannot connect to board.', 'Port používá jiný program. Zavřete sériový monitor v Arduino IDE a zkuste to znovu.'], ['Port v seznamu chybí.', 'Klikněte na Refresh ports.']] },
      en: { t: 'Set up the app', alt: 'Simplified Setup tab with the values for the first test', cap: 'Simplified Setup tab. The labels are the same as in the app.', key: ['Arduino port', 'microstepping 32', 'syringe', 'units, speed, acceleration', 'jog length', 'connect and send'],
        need: [['', 'Arduino connected']],
        do: ['Connect the 12 V supply and the Arduino first, then choose the port (Select port).', 'Change Set Microstepping from 1 to <b>32</b>.', 'For pump 1 set mm/s, speed 0.25, acceleration 1 and Jog Delta 10.0.', 'Click Connect to Controller, then Send all settings.'],
        warn: 'The app starts with microstepping at 1. If you leave it, the pump doses 32 times less than it shows.',
        more: ['How fast the pump can go', `<p>One millimetre of travel is 8000 steps at 1/32. The Arduino library manages <a href="${SPEED}">about 4000 steps per second</a>,[7] so roughly 0.5 mm/s at most. With a 10 ml syringe that is about 290 ml/h, with a 1 ml one about 31 ml/h. We calculated this, we didn’t measure it.</p>`],
        fix: [['Cannot connect to board.', 'Another program is using the port. Close the serial monitor in the Arduino IDE and try again.'], ['The port is missing from the list.', 'Click Refresh ports.']] } },

    { id: 'dry-run', stage: 'e4', fig: '20-jog',
      cs: { t: 'Zkouška nasucho', alt: 'Hotová mechanika pumpy, vozík je zvýrazněný oranžově', cap: 'Jog + má posouvat vozík ve směru šipek, od motoru.',
        need: [['', 'pravítko nebo posuvné měřítko']],
        do: ['Rukou otočte spojkou, aby vozík stál uprostřed dráhy.', 'Na kartě Syringe Control zaškrtněte pumpu 1 a klikněte na <b>Jog +</b>.', 'Změřte posun. Za 40 sekund má vozík ujet 10 mm.', 'Jede-li opačně, odpojte napájení a otočte konektor motoru o 180°.[1]'],
        warn: 'Pumpa nemá koncové spínače, na konci dráhy sama nezastaví. V nouzi odpojte zdroj 12 V.',
        fix: [['Motor jen bzučí nebo cuká.', 'Vodiče cívek jsou přeházené, nebo je rychlost moc vysoká. Zkontrolujte páry a zkuste 0,1 mm/s.'], ['Motor se nehýbe a dá se volně otáčet.', 'Chybí propojka EN a GND, nebo zdroj 12 V.'], ['Vozík ujede jinou vzdálenost.', 'Asi 0,3 mm: v aplikaci zůstalo mikrokrokování 1. Přesně 20 mm: driver krokuje po 1/16, zkontrolujte propojky.']] },
      en: { t: 'Dry run', alt: 'Finished mechanics of the pump with the carriage highlighted in orange', cap: 'Jog + should move the carriage in the direction of the arrows, away from the motor.',
        need: [['', 'ruler or calipers']],
        do: ['Turn the coupler by hand until the carriage is in the middle of its travel.', 'On the Syringe Control tab, tick pump 1 and click <b>Jog +</b>.', 'Measure the travel. The carriage should move 10 mm in 40 seconds.', 'If it goes the other way, disconnect the power and turn the motor plug by 180°.[1]'],
        warn: 'The pump has no end switches, so it doesn’t stop by itself at the end. In an emergency unplug the 12 V supply.',
        fix: [['The motor only hums or twitches.', 'The coil wires are mixed up, or the speed is too high. Check the pairs and try 0.1 mm/s.'], ['The motor doesn’t move and turns freely.', 'The EN–GND jumper or the 12 V supply is missing.'], ['The carriage travels a different distance.', 'About 0.3 mm: the app is still at microstepping 1. Exactly 20 mm: the driver steps at 1/16, check the jumpers.']] } },

    { id: 'syringe', stage: 'e4', fig: '21-syringe', parts: ['poseidon.knob'],
      cs: { t: 'Upnout stříkačku', alt: 'Stříkačka v lůžku ve tvaru V, na ní přítlak se šroubem, vzadu kryt vozíku', cap: '', key: ['kryt vozíku', 'stříkačka', 'přítlak', 'šroub M5×50'],
        need: [['1×', 'stříkačka BD 10 ml'], ['1×', 'M5×50'], ['1×', 'matice M5'], ['1×', 'přítlak a kryt']],
        do: ['Shora zasuňte kryt do vozíku.', 'Matici M5 zasuňte do drážky v rameni a prošroubujte jí šroub M5×50.', 'Naplněnou stříkačku položte do lůžka, křidélka do úzké štěrbiny.', 'Na stříkačku dejte přítlak otvorem ke šroubu a šroub lehce utáhněte.', 'Rukou otáčejte spojkou, až se vozík dotkne pístu.'],
        warn: 'Utahujte jen tak, aby se stříkačka nehýbala. Zmáčknuté tělo stříkačky brzdí píst.',
        more: ['Jaké stříkačky a jak nasávat', `<ul>
<li>Aplikace počítá s plastovými stříkačkami BD 1, 3, 5, 10, 20, 30 a 60 ml. U jiné značky bude objem nepřesný.[9]</li>
<li>S krytem vozík píst jen tlačí. Bez krytu má vozík vpředu kapsu, do které podle modelu patří konec pístu, aby ho uměl i táhnout. To je náš výklad, ukazuje to <a href="${V_PUMP}">video autorů</a>.</li>
</ul>`],
        fix: [['Křidélka se do štěrbiny nevejdou.', 'Štěrbina je široká 2 mm. Začistěte ji, stříkačku neořezávejte.']] },
      en: { t: 'Clamp the syringe', alt: 'Syringe in the V-shaped cradle with the brace and screw on top and the carriage cover behind it', cap: '', key: ['carriage cover', 'syringe', 'brace', 'M5×50 screw'],
        need: [['1×', 'BD 10 ml syringe'], ['1×', 'M5×50'], ['1×', 'M5 nut'], ['1×', 'brace and cover']],
        do: ['Slide the cover into the carriage from the top.', 'Slide an M5 nut into the groove of the arm and drive the M5×50 screw through it.', 'Lay the filled syringe in the cradle with its finger flange in the narrow slot.', 'Put the brace on the syringe, hole towards the screw, and tighten the screw lightly.', 'Turn the coupler by hand until the carriage touches the plunger.'],
        warn: 'Tighten only until the syringe stops moving. A squeezed barrel brakes the plunger.',
        more: ['Which syringes, and how to draw liquid in', `<ul>
<li>The app expects plastic BD syringes of 1, 3, 5, 10, 20, 30 and 60 ml. With another brand the volume will be off.[9]</li>
<li>With the cover, the carriage only pushes the plunger. Without it the carriage has a pocket at the front that, judging by the model, holds the end of the plunger so that the pump can pull as well. That is our reading; the <a href="${V_PUMP}">authors’ video</a> shows it.</li>
</ul>`],
        fix: [['The finger flange doesn’t fit the slot.', 'The slot is 2 mm wide. Clean it up, don’t trim the syringe.']] } },

    { id: 'water', stage: 'e4', fig: '22-water',
      cs: { t: 'Zkouška s vodou', alt: 'Hotová pumpa se stříkačkou zvýrazněnou oranžově', cap: 'Hotová pumpa.',
        need: [['', 'voda a kelímek'], ['', 'váha s přesností 0,1 g']],
        do: ['V Setup zvolte BD 10 mL, jednotky mL/hr, rychlost 100 a klikněte na Send all settings.', 'Tlačítkem Jog + vytlačte ze stříkačky vzduch, až začne kapat.', 'Prázdný kelímek dejte pod stříkačku na váhu a vynulujte ji.', 'Na kartě Syringe Control zadejte množství 5 a klikněte na Run.', 'Po třech minutách má váha ukázat asi 5 g.'],
        warn: 'Nasaďte si ochranné brýle. Když se hadička ucpe, odpojte zdroj 12 V a tlak uvolněte otočením spojky zpět.',
        more: ['Když váha ukazuje jinak', `<ul>
<li>1 ml vody váží přibližně 1 g. Opakujte měření třikrát a počítejte průměr.</li>
<li>Stálá odchylka obvykle znamená jinou stříkačku, než je vybraná. Aplikace počítá s průřezem stříkaček BD.[9]</li>
<li>Kolísání způsobují bubliny a vůle v závitu. Před měřením vždy popojeďte kousek dopředu.</li>
</ul>`],
        check: ['10 mm v aplikaci je 10 mm na pravítku.', 'Motor je po pár minutách nejvýš teplý, nepálí.', 'Z 5 ml v aplikaci je asi 5 g vody.', 'Spoje netečou.', 'Stříkačka se v lůžku neposouvá.', 'Arduino a zdroj jsou v suchu.'] },
      en: { t: 'Test with water', alt: 'Finished pump with the syringe highlighted in orange', cap: 'The finished pump.',
        need: [['', 'water and a cup'], ['', 'scale with 0.1 g resolution']],
        do: ['In Setup choose BD 10 mL, units mL/hr, speed 100 and click Send all settings.', 'Push the air out of the syringe with Jog + until it drips.', 'Put an empty cup on the scale under the syringe and zero the scale.', 'On the Syringe Control tab enter amount 5 and click Run.', 'After three minutes the scale should show about 5 g.'],
        warn: 'Wear eye protection. If the line clogs, unplug the 12 V supply and release the pressure by turning the coupler back.',
        more: ['If the scale disagrees', `<ul>
<li>1 ml of water weighs about 1 g. Measure three times and take the average.</li>
<li>A constant error usually means a different syringe than the one selected. The app uses the cross-sections of BD syringes.[9]</li>
<li>Bubbles and play in the thread cause scatter. Always run a little forward before you measure.</li>
</ul>`],
        check: ['10 mm in the app is 10 mm on the ruler.', 'After a few minutes the motor is warm at most, not hot.', '5 ml in the app gives about 5 g of water.', 'The joints don’t leak.', 'The syringe doesn’t move in its cradle.', 'The Arduino and the supply are dry.'] } }
  ],
  trouble: {
    cs: [['Motor se při dávkování zastavuje.', 'Tlak je vyšší než síla motoru. Hledejte ucpanou hadičku, zpomalte nebo použijte menší průměr stříkačky. Proud nad jmenovitou hodnotu motoru nezvyšujte.'], ['Pumpa po stisku STOP hned nereaguje.', 'Odpojte zdroj 12 V. Aplikace nezná polohu vozíku, takže po zastavení znovu zkontrolujte, kde stojí.'], ['Všechny pumpy jedou stejně.', 'Každá má v Setup vlastní řádek. Po každé změně klikněte na Send all settings.']],
    en: [['The motor stalls while dosing.', 'The pressure is higher than the motor’s force. Look for a clogged line, slow down or use a syringe with a smaller diameter. Don’t raise the current above the motor’s rating.'], ['The pump doesn’t react to STOP at once.', 'Unplug the 12 V supply. The app doesn’t know where the carriage is, so check its position after stopping.'], ['All pumps move the same way.', 'Each one has its own row in Setup. Click Send all settings after every change.']]
  },
  about: {
    cs: `<p>Poseidon navrhla <b>Pachter Lab na Caltechu</b> (A. Sina Booeshaghi a kol.) a zveřejnila ho pod licencí BSD-2-Clause. K systému patří i mikroskop s Raspberry Pi, ten tu nepopisujeme.</p>
<p>Autoři mají postup montáže jen ve videích: <a href="${V_PUMP}">pumpa</a>, <a href="${V_ARD}">Arduino a shield</a>, <a href="${V_RUN}">spuštění</a>. Přepis k nim není a my jsme z nich nečerpali. Pořadí kroků, polohy a délky šroubů jsme odvodili z jejich souborů STL a kusovníku. Pokud se něco liší od videa, dejte přednost videu.</p>
<p>Časy jsou odhady pro první stavbu. Autoři uvádějí, že pumpu podle videa sestavíte do 15 minut.[4]</p>`,
    en: `<p>Poseidon was designed by the <b>Pachter Lab at Caltech</b> (A. Sina Booeshaghi et al.) and published under the BSD-2-Clause licence. The system also includes a microscope with a Raspberry Pi, which we don’t cover here.</p>
<p>The authors show the assembly only in videos: <a href="${V_PUMP}">pump</a>, <a href="${V_ARD}">Arduino and shield</a>, <a href="${V_RUN}">running it</a>. They have no transcript and we did not draw on them. We derived the order of the steps, the positions and the screw lengths from their STL files and parts list. If something differs from the video, trust the video.</p>
<p>Times are estimates for a first build. The authors say that a pump takes less than 15 minutes with the video.[4]</p>`
  },
  sources: Object.fromEntries(['cs', 'en'].map((L) => {
    const cs = L === 'cs', li = (u, t, d) => `<li><a href="${u}">${t}</a>${d ? `, ${d}` : ''}</li>`;
    return [L, `<p>${cs ? 'Ověřeno 27. 12. 2026.' : 'Checked on 27 December 2026.'}</p>
<ol>
${[
    li(GH, 'pachterlab/poseidon', cs ? 'README, firmware a aplikace, commit 5a139fe (BSD-2-Clause)' : 'README, firmware and app, commit 5a139fe (BSD-2-Clause)'),
    li('https://pachterlab.github.io/poseidon/hardware', cs ? 'Stránka autorů o hardwaru' : 'The authors’ hardware page', cs ? 's videi' : 'with the videos'),
    li(GH + '/tree/5a139fed350bbf5d775ffa9650f465e557b6ccb0/HARDWARE/pump', cs ? 'CAD soubory pumpy' : 'CAD files of the pump', cs ? 'verze v51' : 'version v51'),
    li('https://pmc.ncbi.nlm.nih.gov/articles/PMC6711986', 'Booeshaghi et al., Scientific Reports 9, 12385 (2019)'),
    li('https://www.pololu.com/product/2133', 'Pololu DRV8825', cs ? 'proud a mikrokrokování' : 'current and microstepping'),
    li('https://blog.protoneer.co.nz/arduino-cnc-shield-v3-00-assembly-guide/', 'Protoneer CNC Shield V3', cs ? 'návod k původnímu shieldu' : 'guide to the original shield'),
    li(SPEED, 'AccelStepper', cs ? 'knihovna pro krokové motory' : 'stepper motor library'),
    li(GH + '/blob/5a139fed350bbf5d775ffa9650f465e557b6ccb0/HARDWARE/poseidon_bill-of-materials_v1.0_2019-01-28.xlsx', cs ? 'Kusovník autorů v1.0' : 'The authors’ bill of materials v1.0'),
    li(GH + '/tree/5a139fed350bbf5d775ffa9650f465e557b6ccb0/SOFTWARE', cs ? 'Zdrojový kód firmwaru a aplikace' : 'Source code of the firmware and app')
  ].join('\n')}
</ol>`];
  }))
};
