// OpenFlexure Microscope build guide, one step per screen, both languages side by side.
// Rendered by tools/guides/steps.mjs; checked by tests/guide-openflexure.test.mjs.
// Steps, parts and counts: the authors' instructions v7.0.0-beta6 (source 1). [n] = link to source n.
// Step: id (anchor), stage, fig (img/assembly/openflexure/<fig>), parts (component ids of the buying plan first used here),
// cs / en: t title, need [count, part], do, warn, more (details, HTML), fix [symptom, remedy], key (numbers in the picture),
// alt, check (on the last step of a stage). An optional third item of more / more2 is its anchor.
const VID = 'https://www.youtube.com/watch?v=vwuFgYbz_MM&amp;t=1152s';
const B6 = 'https://build.openflexure.org/openflexure-microscope/v7.0.0-beta6/';
const screws = (L) => {
  const cs = L === 'cs', T = cs ? ['Díl', 'Potřeba', 'V sáčku', 'Kam patří', 'Šrouby a drobnosti'] : ['Part', 'Needed', 'In the bag', 'Where it goes', 'Screws and small parts'];
  const rows = cs ? [
    ['Ocelová matice M3', 20, 32, 'tělo 12 (stolek 4, světlo 2, motory 6), stojan 4, optika 1, kondenzor 1, zásuvka 2'],
    ['Imbusový šroub M3×10', 17, 25, 'optika 1, stojan 4, rybina 2, motory 6, držáky vzorku 2, zásuvka 2'],
    ['Šroub M3×25 se šestihrannou hlavou', 4, 5, 'posuvové šrouby 3, šroub kondenzoru 1'],
    ['Mosazná matice M3', 3, 4, 'jedna na osu'],
    ['Podložka M3', 8, 15, 'posuvové šrouby 6, rybina 2'],
    ['Samořezný šroub č. 2 × 6,5 mm', 18, 20, 'kamera 2, deska s LED 2, víčko kondenzoru 2, kola motorů 6, krytky kabelů 2, Raspberry Pi 2, Sangaboard 2'],
    ['Vitonový kroužek 30 × 2 mm', 3, 5, 'jeden na osu']] : [
    ['M3 steel nut', 20, 32, 'body 12 (stage 4, light 2, motors 6), stand 4, optics 1, condenser 1, drawer 2'],
    ['M3×10 cap screw', 17, 25, 'optics 1, stand 4, dovetail 2, motors 6, sample clips 2, drawer 2'],
    ['M3×25 hex bolt', 4, 5, 'lead screws 3, condenser thumbscrew 1'],
    ['M3 brass nut', 3, 4, 'one per axis'],
    ['M3 washer', 8, 15, 'lead screws 6, dovetail 2'],
    ['No. 2 × 6.5 mm self-tapping screw', 18, 20, 'camera 2, LED board 2, condenser lid 2, motor gears 6, cable caps 2, Raspberry Pi 2, Sangaboard 2'],
    ['Viton O-ring 30 × 2 mm', 3, 5, 'one per axis']];
  return `<div class="doc-t-wrap" id="screws" tabindex="0" role="region" aria-label="${T[4]}"><table class="doc-t" data-testid="screw-table">
<thead><tr>${T.slice(0, 4).map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead>
<tbody>
${rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('\n')}
</tbody></table></div>`;
};

export default {
  robot: 'openflexure', figs: 'img/assembly/openflexure/', authors: B6 + 'high_res_microscope.html',
  meta: {
    cs: { title: 'Sestavení mikroskopu OpenFlexure | printedrobotics.cz', description: 'Návod na sestavení mikroskopu OpenFlexure v7 v šesti etapách: tisk, pohony na ohebných kloubech, optika, motory a elektronika, software a první snímek.', ogTitle: 'Sestavení mikroskopu OpenFlexure krok za krokem', ogDesc: 'Sestavení mikroskopu OpenFlexure po jednotlivých krocích s obrázky, seznamem dílů a řešením častých chyb. Podle návodu autorů pro verzi v7.0.0-beta6.', h: 'Sestavení OpenFlexure', crumb: [['Návody', 'navody']], imageAlt: 'Tištěný mikroskop OpenFlexure na stojanu se zásuvkou na elektroniku, vizualizace z CAD projektu' },
    en: { title: 'OpenFlexure Microscope assembly guide | printedrobotics.cz', description: 'OpenFlexure Microscope v7 assembly guide in six stages: printing, flexure actuators, optics, motors and electronics, software and first image.', ogTitle: 'OpenFlexure Microscope assembly, step by step', ogDesc: 'Build the OpenFlexure Microscope one step at a time, with pictures, parts for each step and fixes for common mistakes. Based on the authors’ instructions for v7.0.0-beta6.', h: 'OpenFlexure assembly', crumb: [['Guides', 'navody']], imageAlt: 'Printed OpenFlexure microscope on a stand with an electronics drawer, rendered from the CAD project' }
  },
  image: 'img/openflexure_white.jpg', date: '2026-12-26',
  cs: { name: 'Mikroskop OpenFlexure', h1: 'Sestavení mikroskopu OpenFlexure krok za krokem', figNote: 'Vizualizace z CAD modelu. Šrouby, matice, kroužky, čočky a kabely v modelu nejsou.' },
  en: { name: 'OpenFlexure Microscope', h1: 'OpenFlexure Microscope assembly, step by step', figNote: 'Render from the CAD model. Screws, nuts, bands, lenses and cables are not in the model.' },
  stages: [
    { id: 'e0', cs: ['Před stavbou', 'snadné'], en: ['Before you build', 'easy'] },
    { id: 'e1', cs: ['Tisk', 'střední'], en: ['Printing', 'medium'] },
    { id: 'e2', cs: ['Tělo a pohony', 'náročné'], en: ['Body and actuators', 'hard'] },
    { id: 'e3', cs: ['Optika a světlo', 'střední'], en: ['Optics and light', 'medium'] },
    { id: 'e4', cs: ['Motory a elektronika', 'střední'], en: ['Motors and electronics', 'medium'] },
    { id: 'e5', cs: ['První snímek', 'střední'], en: ['First image', 'medium'] }
  ],
  steps: [
    { id: 'prepare', stage: 'e0', fig: '07-bought',
      cs: { t: 'Připravit nářadí a díly', alt: 'Rozložený mikroskop, kupované díly jsou oranžové, tištěné šedé',
        cap: 'Oranžové díly koupíte, šedé vytisknete.',
        need: [['', 'imbus 2,5 mm s kulovou hlavou'], ['', 'šroubovák Pozidriv č. 1'], ['', 'štípací kleště'], ['', 'odlamovací nůž'], ['', 'lehký strojní olej']],
        do: ['Projděte <a href="{root}plan/openflexure/">nákupní seznam</a>. Máte všechny díly?', 'Ověřte Raspberry Pi 4 s aspoň 4 GB RAM. Raspberry Pi 5 podporované není.[3]', 'Ověřte plochý kabel ke kameře: 200 mm, 15 pinů, typ B.', 'Šrouby si roztřiďte do misky.'],
        warn: 'Špatný typ kabelu kameru během pár sekund spálí.[1]',
        more: ['Nářadí a díly podrobně', `<ul>
<li>Mají-li vaše samořezné šrouby jinou hlavu než Pozidriv, použijte šroubovák, který do nich sedí. Nůž má být odlamovací, ne skalpel. Olej má viskozitu ISO 22.[1]</li>
<li>Počítač se čtečkou karet microSD. <b>Naše poznámka:</b> hodí se dobré světlo a na čočky rukavice, které nepouštějí vlákna.</li>
<li>Se 2 GB RAM spustíte jen software v3 beta Lite, možná pomaleji, nebo starší stabilní v2.11.0.[3]</li>
<li>Kabel typu B má kontakty na koncích na opačných stranách a je delší než ten, který se prodává s kamerou.[1]</li>
<li>Zdroj USB-C 5 V, který dá aspoň 3 A,[4] a karta microSD aspoň 16 GB, třída A1 nebo A2 a rychlost U3 nebo V30.[1]</li>
<li>Tři motory 28BYJ-48 na 5 V, Camera Module 2, Sangaboard v0.5, deska s LED a kabelem, difuzor a čočka kondenzoru.</li>
<li>Objektiv: závit RMS, Plan, tubus 160 mm, parfokální vzdálenost 45 mm, zvětšení aspoň 20× (autoři doporučují 40×).[1] K němu achromatická tubusová čočka f = 50 mm, průměr 12,7 mm.</li>
</ul>`],
        more2: ['Tabulka šroubů', `<p>Počty pro verzi s objektivem, sečtené z kroků v návodu autorů.[1] „V sáčku“ je obsah sáčku drobností od TauLab z našeho plánu.[5]</p>
${screws('cs')}
<p class="src">K tomu jeden šroub M3×10 a jedna matice M3, které slouží jen jako nářadí, a jedna matice na zkušební výtisk. Levná optika má u kamery 4 samořezné šrouby místo 2, celkem tedy 20.</p>`],
        fix: [['Na objektivu je 185.', 'Konjugovaná vzdálenost 185 mm znamená parfokální vzdálenost 35 mm, a ta ke standardnímu modulu optiky nesedí. Hledejte 45 mm, případně konjugovanou vzdálenost 195 mm.[1]'], ['Na objektivu je ∞.', 'Je korigovaný na nekonečno a potřebuje jiný modul optiky a vysoký stojan.[1]'], ['Sangaboard není k sehnání.', 'Autoři popisují náhradu ze samostatných budičů, software v3 beta ji ale nepodporuje.[1,3]']] },
      en: { t: 'Get the tools and parts ready', alt: 'Exploded microscope with the bought parts in orange and the printed parts in grey',
        cap: 'You buy the orange parts and print the grey ones.',
        need: [['', '2.5 mm ball-end hex key'], ['', '#1 Pozidriv screwdriver'], ['', 'wire cutters'], ['', 'utility knife'], ['', 'light machine oil']],
        do: ['Go through the <a href="{root}en/plan/openflexure/">shopping list</a>. Do you have every part?', 'Check that your Raspberry Pi 4 has at least 4 GB of RAM. The Raspberry Pi 5 is not supported.[3]', 'Check the camera ribbon cable: 200 mm, 15 pins, Type B.', 'Sort the screws into a tray.'],
        warn: 'A cable of the wrong type burns out the camera within seconds.[1]',
        more: ['Tools and parts in detail', `<ul>
<li>If your self-tapping screws have a head other than Pozidriv, use the driver that fits them. The knife should be a utility knife, not a scalpel. The oil has viscosity ISO 22.[1]</li>
<li>A computer with a microSD card reader. <b>Our note:</b> good light helps, and lint-free gloves for the lenses.</li>
<li>With 2 GB of RAM you can run only the v3 beta Lite software, possibly slower, or the older stable v2.11.0.[3]</li>
<li>A Type B cable has its contacts on opposite sides at the two ends and is longer than the one sold with the camera.[1]</li>
<li>A 5 V USB-C power supply rated for at least 3 A,[4] and a microSD card of 16 GB or more, class A1 or A2 and speed U3 or V30.[1]</li>
<li>Three 28BYJ-48 motors for 5 V, a Camera Module 2, a Sangaboard v0.5, an LED board with cable, a diffuser and a condenser lens.</li>
<li>Objective: RMS thread, Plan, 160 mm tube length, 45 mm parfocal length, 20× or higher (the authors recommend 40×).[1] With it an achromatic tube lens, f = 50 mm, 12.7 mm diameter.</li>
</ul>`],
        more2: ['Screw table', `<p>Counts for the version with an objective, added up from the steps of the authors’ instructions.[1] “In the bag” is what the TauLab bag of bits from our plan contains.[5]</p>
${screws('en')}
<p class="src">Add one M3×10 screw and one M3 nut that you only use as tools, and one nut for the test print. The low-cost optics take 4 self-tapping screws at the camera instead of 2, so 20 in total.</p>`],
        fix: [['The objective says 185.', 'A 185 mm conjugate distance means 35 mm parfocal length, which doesn’t fit the standard optics module. Look for 45 mm, or a 195 mm conjugate distance.[1]'], ['The objective says ∞.', 'It is infinity-corrected and needs a different optics module and a tall stand.[1]'], ['No Sangaboard to be had.', 'The authors describe a workaround with separate driver boards, but the v3 beta software doesn’t support it.[1,3]']] } },

    { id: 'test-print', stage: 'e1', fig: '08-flexures',
      cs: { t: 'Vytisknout zkoušku', alt: 'Hlavní tělo mikroskopu s tenkými ohebnými klouby', cap: 'Zkouška ukáže, jestli tiskárna zvládne ohebné klouby hlavního těla.',
        need: [['5 g', 'PLA'], ['1×', 'matice M3']],
        do: ['Nastavte trysku 0,4 mm, vrstvu 0,2 mm a žádné podpory.[1]', 'Vytiskněte <code>leg_test.stl</code> a <code>nut_trap_test.stl</code>.', 'Zkontrolujte, že můstek nahoře na nožce je čistý a límec jde snadno sundat.', 'Zkuste do výtisku zatáhnout matici jako v kroku <a href="#nuts">Zatáhnout matice</a>.'],
        more: ['Nastavení tisku', `<ul>
<li>Výplň nechte podle výchozího nastavení tiskárny.</li>
<li>Díly jsou navržené pro tisk bez podpor, podpory by mechanismus poškodily.</li>
<li>Límec (brim) dejte všem dílům, které ho nemají vestavěný. Hlavní tělo má vlastní.[1]</li>
</ul>`],
        fix: [['Slicer dělá divné tvary.', 'Aktualizujte ho. U PrusaSliceru autoři doporučují verzi 2.3.3 nebo novější.[1]'], ['Nemáte tiskárnu.', 'Kolik stojí tisk na zakázku, ukazuje <a href="{root}plan/openflexure/">nákupní seznam</a>. Sami díly netiskneme ani neprodáváme. S koupenými výtisky tuto etapu přeskočte.']] },
      en: { t: 'Print the test pieces', alt: 'Main body of the microscope with its thin flexures', cap: 'The test shows whether your printer can handle the flexures of the main body.',
        need: [['5 g', 'PLA'], ['1×', 'M3 nut']],
        do: ['Set a 0.4 mm nozzle, 0.2 mm layers and no supports.[1]', 'Print <code>leg_test.stl</code> and <code>nut_trap_test.stl</code>.', 'Check that the bridge at the top of the leg is clean and the brim comes off easily.', 'Try pulling a nut into the print, as in the step <a href="#nuts">Pull in the nuts</a>.'],
        more: ['Print settings', `<ul>
<li>Keep your printer’s default infill.</li>
<li>The parts are designed to print without supports, and supports would damage the mechanism.</li>
<li>Add a brim to every part that doesn’t have one built in. The main body has its own.[1]</li>
</ul>`],
        fix: [['The slicer produces odd shapes.', 'Update it. For PrusaSlicer the authors recommend 2.3.3 or newer.[1]'], ['No printer.', 'The <a href="{root}en/plan/openflexure/">shopping list</a> shows what printed parts cost from a service. We don’t print or sell parts ourselves. With bought prints, skip this stage.']] } },

    { id: 'what-to-print', stage: 'e1', fig: '09-printed', parts: ['openflexure.printed'],
      cs: { t: 'Vytisknout všechny díly', alt: 'Rozložený mikroskop, tištěné díly jsou oranžové', cap: 'Oranžové díly vytisknete.',
        need: [['375 g', 'PLA'], ['20 g', 'černé PLA']],
        do: [`Stáhněte soubory ze <a href="${B6}high_res_microscope/printing.html">stránky tisku autorů</a>, jsou i v jednom zipu.`, 'Modul optiky tiskněte z černého filamentu.', 'V náhledu první vrstvy zkontrolujte, že límec je oddělený od těla.', 'Ze všech dílů kromě těla odstraňte límec: odštípněte ho a zbytek seřízněte.[1]'],
        warn: 'V PrusaSliceru nastavte Slice gap closing radius na 0,001 mm. Jinak se vestavěný límec spojí s tělem.[1]',
        more: ['Seznam souborů', `<ul>
<li>Tělo a pohyb: <code>main_body.stl</code>, <code>feet.stl</code>, <code>large_gears.stl</code>, <code>small_gears.stl</code>, <code>cable_tidies.stl</code>, <code>sample_clips.stl</code>.</li>
<li>Podstavec: <code>microscope_stand.stl</code> a <code>electronics_drawer-pi4_sanga_stack_11mm.stl</code>. Tato zásuvka je pro Raspberry Pi 4 a Sangaboard v0.5 s konektorem vysokým 11 mm; jiné kombinace potřebují jinou.</li>
<li>Světlo: <code>illumination_dovetail.stl</code>, <code>condenser.stl</code> (z tmavého neprůsvitného filamentu), <code>condenser_board_spacer.stl</code>, <code>condenser_lid.stl</code>, <code>illumination_thumbscrew.stl</code>.</li>
<li>Optika s objektivem: <code>optics_picamera_2_rms_f50d13.stl</code> z <b>černého</b> filamentu, <code>picamera_2_cover.stl</code>.</li>
<li>Místo ní levná optika: <code>lens_spacer_picamera_2_pilens.stl</code> z <b>černého</b> filamentu, <code>camera_platform_picamera_2_pilens.stl</code>.</li>
<li>Přípravky: <code>actuator_assembly_tools.stl</code>, <code>gear_tools.stl</code>, <code>lens_tool.stl</code>.</li>
</ul>
<p>Slice gap closing radius najdete v režimu Expert, Print Settings, Advanced. Slicer by jinak mohl spojit i úchyty čoček. Při seřezávání podepřete díl palcem ruky, která drží nůž.[1]</p>`],
        fix: [['Vlákna uvnitř modulu optiky.', 'Kazí obraz a těžko se odstraňují. Upravte teplotu tisku a díl vytiskněte znovu; neroztavujte je horkovzdušnou pistolí.[1]']],
        check: ['Zkušební tisk: čistý můstek, límec jde sundat, matice v lůžku drží.', 'Modul optiky (nebo držák čočky) je černý a uvnitř nejsou plastová vlákna.', 'Máte všechny tři patky a tři různé krytky kabelů.'] },
      en: { t: 'Print all the parts', alt: 'Exploded microscope with the printed parts in orange', cap: 'You print the orange parts.',
        need: [['375 g', 'PLA'], ['20 g', 'black PLA']],
        do: [`Download the files from the <a href="${B6}high_res_microscope/printing.html">authors’ print page</a>; there is a single zip too.`, 'Print the optics module in black.', 'In the first-layer preview, check that the brim is separate from the body.', 'Remove the brim from every part except the body: cut it off and trim the rest.[1]'],
        warn: 'In PrusaSlicer, set Slice gap closing radius to 0.001 mm. Otherwise the built-in brim fuses to the body.[1]',
        more: ['File list', `<ul>
<li>Body and motion: <code>main_body.stl</code>, <code>feet.stl</code>, <code>large_gears.stl</code>, <code>small_gears.stl</code>, <code>cable_tidies.stl</code>, <code>sample_clips.stl</code>.</li>
<li>Base: <code>microscope_stand.stl</code> and <code>electronics_drawer-pi4_sanga_stack_11mm.stl</code>. This drawer is for a Raspberry Pi 4 and a Sangaboard v0.5 with 11 mm headers; other combinations need a different one.</li>
<li>Light: <code>illumination_dovetail.stl</code>, <code>condenser.stl</code> (dark, opaque filament), <code>condenser_board_spacer.stl</code>, <code>condenser_lid.stl</code>, <code>illumination_thumbscrew.stl</code>.</li>
<li>Optics with an objective: <code>optics_picamera_2_rms_f50d13.stl</code> in <b>black</b>, <code>picamera_2_cover.stl</code>.</li>
<li>Low-cost optics instead: <code>lens_spacer_picamera_2_pilens.stl</code> in <b>black</b>, <code>camera_platform_picamera_2_pilens.stl</code>.</li>
<li>Tools: <code>actuator_assembly_tools.stl</code>, <code>gear_tools.stl</code>, <code>lens_tool.stl</code>.</li>
</ul>
<p>Slice gap closing radius is in Expert mode, Print Settings, Advanced. The slicer could otherwise fuse the lens grippers too. When trimming, support the part with the thumb of the hand that holds the knife.[1]</p>`],
        fix: [['Strings inside the optics module.', 'They spoil the image and are hard to remove. Tune your print temperature and print the part again; don’t melt them with a heat gun.[1]']],
        check: ['Test print: clean bridge, brim comes off, the nut holds in the trap.', 'Optics module (or lens spacer) is black, with no plastic strings inside.', 'You have all three feet and three different cable caps.'] } },

    { id: 'clean', stage: 'e2', fig: '10-clean',
      cs: { t: 'Očistit tělo a stojan', alt: 'Hlavní tělo a stojan při pohledu zespodu', cap: 'Tělo a stojan při pohledu zespodu.',
        need: [['', 'štípací kleště'], ['', 'odlamovací nůž']],
        do: ['Odstraňte límec těla.', 'Vyštípněte 6 spojek uvnitř sloupků pohonů.', 'Vyštípněte 4 spojky u zadních nohou a zbytky seřízněte zarovno.', 'Podpory ve stojanu vylomte kýváním tam a zpět.[1]'],
        warn: 'Nic jiného nestříhejte. Tenké ohebné klouby vypadají podobně jako spojky.',
        more: ['Jak poznat spojky', '<p>Zbytky u zadních nohou by bránily pohybu stolku.[1] Naše poznámka: porovnejte díl s obrázkem v návodu autorů, kde jsou spojky červené.</p>'] },
      en: { t: 'Clean up the body and the stand', alt: 'Main body and stand seen from below', cap: 'The body and the stand seen from below.',
        need: [['', 'wire cutters'], ['', 'utility knife']],
        do: ['Remove the body’s brim.', 'Cut the 6 ties inside the actuator columns.', 'Cut the 4 ties at the rear legs and trim the stubs flush.', 'Rock the supports in the stand back and forth until they break off.[1]'],
        warn: 'Cut nothing else. The thin flexures look similar to the ties.',
        more: ['How to tell the ties', '<p>Stubs left at the rear legs would block the stage.[1] Our note: compare the part with the picture in the authors’ instructions, where the ties are red.</p>'] } },

    { id: 'nuts', stage: 'e2', fig: '11-nuts', parts: ['openflexure.bits'],
      cs: { t: 'Zatáhnout matice', alt: 'Tělo nad stojanem s čísly u míst, kam patří matice', cap: '', key: ['stolek: 4 matice', 'plošina nad osou Z: 2', 'držáky motorů: 6', 'stojan: 4'],
        need: [['16×', 'matice M3'], ['1×', 'pomocný šroub M3×10'], ['', 'imbus 2,5 mm']],
        do: ['Zasuňte matici do štěrbiny a do otvoru nad ní dejte pomocný šroub.', 'Utahujte, dokud neucítíte přiměřený odpor. Šroub vyšroubujte, matice zůstane.[1]', 'Opakujte na všech místech podle obrázku.'],
        more: ['Kde přesně matice jsou', '<p>Čtyři po stranách stolku. Dvě v plošině nad osou Z, třetí otvor zůstane prázdný. Šest v držácích motorů, po dvou pro X, Y a Z. Čtyři pod výstupky stojanu.[1]</p>'] },
      en: { t: 'Pull in the nuts', alt: 'Body above the stand with numbers at the places where the nuts go', cap: '', key: ['stage: 4 nuts', 'platform above the Z axis: 2', 'motor mounts: 6', 'stand: 4'],
        need: [['16×', 'M3 nut'], ['1×', 'spare M3×10 screw'], ['', '2.5 mm hex key']],
        do: ['Slide a nut into its slot and put the spare screw into the hole above it.', 'Tighten until you feel reasonable resistance. Take the screw out; the nut stays.[1]', 'Repeat at every place in the picture.'],
        more: ['Where exactly the nuts are', '<p>Four in the sides of the stage. Two in the platform above the Z axis; the third hole stays empty. Six in the motor mounts, two each for X, Y and Z. Four under the lugs of the stand.[1]</p>'] } },

    { id: 'lead-screws', stage: 'e2', fig: '01-actuators',
      cs: { t: 'Osadit posuvové šrouby', alt: 'Hlavní tělo mikroskopu, nad ním tři velká ozubená kola a pod ním tři patky, zvýrazněné oranžově', cap: '', key: ['velké kolo, tady ho osadíte', 'patka, ta přijde v dalším kroku'],
        need: [['3×', 'šroub M3×25'], ['3×', 'mosazná matice M3'], ['6×', 'podložka M3'], ['3×', 'velké kolo'], ['', 'olej']],
        do: ['Vtáhněte šroub do velkého kola, až jeho hlava zapadne.', 'Do otvoru vpředu na pohonu vložte naplocho mosaznou matici.', 'Na šroub navlékněte dvě podložky zaoblenými stranami k sobě.', 'Po závitu rozetřete jednu kapku oleje.', 'Šroubujte ho shora do matice, dokud se matice úplně nezvedne.[1]'],
        warn: 'Olej nevynechávejte, šrouby by se zničily.',
        more: ['Jak na kolo a matici', '<ul><li>Prostrčte šroub M3×25 kolem a tištěným klíčem na matice. Našroubujte pomocnou matici a utahujte ji proti držáku kola. Matici a přípravky pak sundejte.</li><li>Když je mosazná matice nakloněná, na mikroskop poklepejte.</li><li>Olej má být na závitu sotva vidět.</li><li>Když se matice protáčí, přidržte ji přípravkem na matice.[1]</li></ul>'],
        fix: [['Šroub nejde do sloupku.', 'Otvor je těsný, protože tiskárna vytlačila moc materiálu. Nejlepší je tisk s opraveným nastavením. Jako náhradní řešení mají autoři přípravek (<code>actuator_drilling_jig.stl</code>), se kterým se otvor opatrně převrtá vrtákem 3 mm.[1]']] },
      en: { t: 'Fit the lead screws', alt: 'Main body of the microscope with three large gears above it and three feet below it, highlighted in orange', cap: '', key: ['large gear, fitted in this step', 'foot, comes in the next step'],
        need: [['3×', 'M3×25 bolt'], ['3×', 'M3 brass nut'], ['6×', 'M3 washer'], ['3×', 'large gear'], ['', 'oil']],
        do: ['Pull the bolt into the large gear until its head sits in the gear.', 'Drop a brass nut flat into the hole at the front of the actuator.', 'Slip two washers onto the bolt, curved sides facing each other.', 'Spread one drop of oil along the thread.', 'Screw the bolt into the nut from above until the nut is lifted all the way up.[1]'],
        warn: 'Don’t skip the oil, or the screws will wear out.',
        more: ['Working with the gear and nut', '<ul><li>Push the M3×25 bolt through the gear and the printed nut spinner. Screw on a spare nut and tighten it against the gear holder. Then take the nut and the tools off.</li><li>If the brass nut is tilted, tap the microscope.</li><li>The oil on the thread should be barely visible.</li><li>If the nut turns, hold it with the nut tool.[1]</li></ul>'],
        fix: [['The screw won’t go into the column.', 'The hole is too tight because the printer over-extruded. The best fix is a new print with corrected settings. As a workaround the authors have a jig (<code>actuator_drilling_jig.stl</code>) for drilling it out carefully with a 3 mm bit.[1]']] } },

    { id: 'feet', stage: 'e2', fig: '12-feet',
      cs: { t: 'Nasadit kroužky a patky', alt: 'Tělo při pohledu zespodu a pod ním tři patky', cap: 'Každá patka je označená svou osou.',
        need: [['3×', 'vitonový kroužek'], ['3×', 'patka'], ['', 'přípravek na matice'], ['', 'přípravek na kroužky']],
        do: ['Otáčejte kolem, dokud v otvoru pro matici neuvidíte šroub. Zasuňte tam přípravek na matice.', 'Provlékněte kroužek patkou a zahákněte ho z obou stran na přípravek na kroužky.', 'Přiložte patku k pohonu písmenem ven.', 'Zatlačte přípravek dovnitř, až kroužek zacvakne. Chce to sílu.', 'Přípravek vytáhněte a opakujte u zbylých dvou os.[1]'],
        more: ['Na co si dát pozor', `<p>Podle autorů je to nejtěžší krok celé stavby; mají k němu <a href="${VID}">video</a>.[1]</p><ul><li>Obě ramena přípravku na kroužky nejdřív zasuňte do jeho krytu.</li><li>Kroužek musí ležet v drážce pod patkou a být napnutý rovnoměrně.</li><li>Než zatlačíte, zkontrolujte, že je přípravek na matice stále na místě.</li><li>Patka musí být zarovnaná se spodkem těla.</li></ul>`],
        fix: [['Kroužek praskl.', 'Pohon nebyl vystředěný nebo ho nedržel přípravek, kroužek byl napnutý nerovnoměrně, nebo je to špatný typ. Musí být z vitonu (ne z nitrilu), 30 × 2 mm, tvrdost 75, s tažností aspoň 150 %. Kupte náhradní.[1]'], ['Patka nejde nasadit.', 'Velmi opatrně objeďte nožem vnitřek oválného otvoru. Neřízněte do ohebných kloubů.[1]']] },
      en: { t: 'Fit the bands and feet', alt: 'Body seen from below with the three feet under it', cap: 'Each foot is marked with its axis.',
        need: [['3×', 'Viton band'], ['3×', 'foot'], ['', 'nut tool'], ['', 'band tool']],
        do: ['Turn the gear until you see the screw through the nut hole. Push the nut tool in there.', 'Loop a band through the foot and hook it on both sides of the band tool.', 'Set the foot on the actuator with the letter facing out.', 'Push the tool in until the band clicks. It takes some force.', 'Pull the tool out and repeat for the other two axes.[1]'],
        more: ['What to watch for', `<p>The authors call this the trickiest part of the build; they have a <a href="${VID}">video</a> of it.[1]</p><ul><li>First put the two arms of the band tool into its cover.</li><li>The band must sit in the groove under the foot and be stretched evenly.</li><li>Before you push, check that the nut tool is still in place.</li><li>The foot must sit flush with the bottom of the body.</li></ul>`],
        fix: [['A band snaps.', 'The actuator wasn’t centred or held by the nut tool, the band was stretched unevenly, or it is the wrong band. It must be Viton (not nitrile), 30 × 2 mm, hardness 75, able to stretch by at least 150%. Buy spares.[1]'], ['A foot won’t fit.', 'Run the knife very carefully around the inside of the oval opening. Don’t cut into the flexures.[1]']] } },

    { id: 'centre', stage: 'e2', fig: '13-centre',
      cs: { t: 'Vystředit osy', alt: 'Tělo se třemi velkými koly označenými X, Y a Z', cap: 'Velká kola os X, Y a Z při pohledu zezadu.',
        need: [],
        do: ['Otáčejte velkým kolem, dokud se otvor ve vnitřním sloupku nekryje se štěrbinou v plášti.', 'V otvoru má být vidět závit šroubu a část mosazné matice, ale žádný plast sloupku.[1]', 'Opakujte u všech tří os.'],
        check: ['12 matic v těle a 4 ve stojanu, všechny drží.', 'Vyštípnutých 6 + 4 spojek a nic jiného.', 'Každá osa má dvě podložky, naolejovaný šroub a mosaznou matici.', 'Patky X, Y a Z jsou na svých osách a zarovnané s tělem.', 'Stolek se při otáčení kol pohybuje plynule (naše poznámka).'] },
      en: { t: 'Centre the axes', alt: 'Body with the three large gears marked X, Y and Z', cap: 'The large gears of the X, Y and Z axes seen from the back.',
        need: [],
        do: ['Turn the large gear until the hole in the inner column lines up with the slot in the outer body.', 'Through it you should see the screw thread and part of the brass nut, but no plastic of the column.[1]', 'Repeat for all three axes.'],
        check: ['12 nuts in the body and 4 in the stand, all of them hold.', '6 + 4 ties cut and nothing else.', 'Each axis has two washers, an oiled screw and a brass nut.', 'The X, Y and Z feet are on their own axes and flush with the body.', 'The stage moves smoothly when you turn the gears (our note).'] } },

    { id: 'optics', stage: 'e3', fig: '02-optics', parts: ['openflexure.objective', 'openflexure.tube_lens', 'openflexure.camera'],
      cs: { t: 'Složit modul optiky', alt: 'Rozložený modul optiky: objektiv, tubus, kamera a kryt nad sebou', cap: '', key: ['objektiv', 'modul s tubusovou čočkou uvnitř', 'kamera bez čočky', 'kryt'],
        need: [['1×', 'objektiv'], ['1×', 'tubusová čočka'], ['1×', 'kamera'], ['2×', 'samořezný šroub'], ['1×', 'matice M3'], ['1×', 'šroub M3×10']],
        do: ['Tubusovou čočku položte na přípravek vypuklejší stranou dolů a natlačte na ni modul.', 'Z kamery vyšroubujte její čočku, asi 4 otáčky.', 'Přiložte kameru a kryt a připevněte je 2 samořeznými šrouby.', 'Pomalu zašroubujte objektiv, ať nejde šikmo.', 'Do lůžka zatlačte matici a zašroubujte šroub M3×10 tak, aby zůstalo vidět asi 5 mm závitu.[1]'],
        warn: 'Než vezmete kameru do ruky, dotkněte se uzemněného kovu. Držte ji jen za hrany.[1]',
        more: ['Podrobnosti', '<ul><li>Z modulu nejdřív vyfoukejte prach a podívejte se skrz: nesmí v něm být plastová vlákna.</li><li>Čočka musí v modulu sedět rovně, ne šikmo.</li><li>Z kamery sloupněte fólii. Čočku vyšroubujte přiloženým klíčem a schovejte ji, v této verzi se nepoužívá.</li><li>Samořezné šrouby neutahujte silou.[1]</li></ul>'],
        more2: ['Máte levnou optiku bez objektivu?', '<p>Tady čočku kamery použijete, jen otočenou. Položte ji na čistou plochu stranou, která mířila ke snímači, <b>dolů</b> a natlačte na ni černý držák čočky, až zacvakne. Kameru položte na plošinu tak, aby střed snímače byl nad důlkem, přiložte držák čočky a všechny tři díly spojte 4 samořeznými šrouby. Upevňovací matice a šroub jsou stejné.[1]</p><p>S objektivem 40× vidíte plochu asi 360 × 270 µm, s levnou optikou asi 750 × 560 µm.[1]</p>', 'low-cost'],
        fix: [['Čočka sedí šikmo.', 'Přitlačte díl znovu na přípravek, dokud se čočka nesrovná.[1]'], ['Chybí klíč na čočku kamery.', 'Vytiskněte <code>picamera_2_lens_removal_tool.stl</code> ze souborů autorů.[1]']] },
      en: { t: 'Assemble the optics module', alt: 'Exploded optics module: objective, tube, camera and cover one above the other', cap: '', key: ['objective', 'module with the tube lens inside', 'camera without its lens', 'cover'],
        need: [['1×', 'objective'], ['1×', 'tube lens'], ['1×', 'camera'], ['2×', 'self-tapping screw'], ['1×', 'M3 nut'], ['1×', 'M3×10 screw']],
        do: ['Put the tube lens on the lens tool, more curved side down, and push the module onto it.', 'Unscrew the camera’s own lens, about 4 turns.', 'Put the camera and cover in place and fix them with 2 self-tapping screws.', 'Screw in the objective slowly so it doesn’t tilt.', 'Push a nut into the trap and screw in an M3×10 so that about 5 mm of thread still shows.[1]'],
        warn: 'Touch an earthed metal object before you pick up the camera. Hold it only by its edges.[1]',
        more: ['Details', '<ul><li>First blow dust out of the module and look through it: no strings of plastic.</li><li>The lens must sit flat in the module, not at an angle.</li><li>Peel the film off the camera. Unscrew the lens with the supplied tool and keep it; this version doesn’t use it.</li><li>Don’t over-tighten the self-tapping screws.[1]</li></ul>'],
        more2: ['Using the low-cost optics without an objective?', '<p>Here you do use the camera’s lens, turned round. Lay it on a clean surface with the side that faced the sensor <b>down</b> and push the black lens spacer onto it until it clicks. Place the camera on the camera platform with the centre of the sensor above the dimple, put the spacer over it and join all three with 4 self-tapping screws. The mounting nut and screw are the same.[1]</p><p>With a 40× objective you see an area of about 360 × 270 µm, with the low-cost optics about 750 × 560 µm.[1]</p>', 'low-cost'],
        fix: [['The lens sits at an angle.', 'Press the part against the lens tool again until the lens lies flat.[1]'], ['The lens removal tool is missing.', 'Print <code>picamera_2_lens_removal_tool.stl</code> from the authors’ files.[1]']] } },

    { id: 'cable', stage: 'e3', fig: '20-cable.svg', parts: ['openflexure.camera_cable'],
      cs: { t: 'Připojit kabel ke kameře', alt: 'Plochý kabel typu B shora a z boku: kontakty jsou na koncích na opačných stranách', cap: 'Kabel typu B shora a z boku. Schéma, ne v měřítku.', key: ['kontakty nahoře', 'na druhém konci jsou kontakty dole'],
        need: [['1×', 'plochý kabel 200 mm, typ B']],
        do: ['Položte kabel naplocho na stůl. Kontakty musí být na koncích na opačných stranách.', 'Na konektoru kamery vytáhněte západku.', 'Zasuňte kabel kontakty k desce a západku zavřete.[1]'],
        warn: 'Špatný typ kabelu kameru během pár sekund spálí.[1]' },
      en: { t: 'Connect the camera cable', alt: 'Type B ribbon cable from above and from the side: the contacts are on opposite sides at the two ends', cap: 'A Type B cable from above and from the side. Diagram, not to scale.', key: ['contacts on top', 'at the other end the contacts are underneath'],
        need: [['1×', '200 mm ribbon cable, Type B']],
        do: ['Lay the cable flat on the table. The contacts must be on opposite sides at the two ends.', 'Pull the catch on the camera connector.', 'Insert the cable with the contacts towards the board and close the catch.[1]'],
        warn: 'A cable of the wrong type burns out the camera within seconds.[1]' } },

    { id: 'mount', stage: 'e3', fig: '03-mount',
      cs: { t: 'Vložit optiku a nasadit stojan', alt: 'Průhledný mikroskop na stojanu, uvnitř těla oranžově zvýrazněný modul optiky', cap: 'Modul se vkládá zespodu a visí na pohonu Z. Tělo a stojan jsou zobrazené průhledně.',
        need: [['4×', 'šroub M3×10'], ['', 'imbus 2,5 mm']],
        do: ['Prostrčte modul spodem a hlavu jeho šroubu zasuňte do klíčové dírky na pohonu Z.', 'Posuňte modul co nejvýš a utáhněte šroub kapkovitým otvorem vpředu.', 'Posaďte mikroskop na stojan, výstupky na výstupky, a připevněte ho 4 šrouby.[1]'],
        fix: [['Modul nejde zasunout do klíčové dírky.', 'Naše poznámka: šroub je nejspíš zašroubovaný moc hluboko. Povolte ho, aby bylo vidět asi 5 mm závitu.']] },
      en: { t: 'Fit the optics and the stand', alt: 'Translucent microscope on its stand with the optics module highlighted in orange inside the body', cap: 'The module goes in from below and hangs on the Z actuator. Body and stand are drawn see-through.',
        need: [['4×', 'M3×10 screw'], ['', '2.5 mm hex key']],
        do: ['Pass the module in from below and put the head of its screw into the keyhole on the Z actuator.', 'Slide the module up as far as it goes and tighten the screw through the teardrop-shaped hole at the front.', 'Set the microscope on the stand, lug on lug, and fix it with 4 screws.[1]'],
        fix: [['The module won’t slide into the keyhole.', 'Our note: the screw is probably in too far. Back it out until about 5 mm of thread shows.']] } },

    { id: 'condenser', stage: 'e3', fig: '14-condenser', parts: ['openflexure.illum'],
      cs: { t: 'Složit světlo', alt: 'Rameno kondenzoru, nad ním víčko a vedle tištěná hlavice šroubu', cap: '', key: ['rameno s čočkou kondenzoru', 'víčko, pod ním deska s LED', 'tištěná hlavice šroubu'],
        need: [['1×', 'čočka kondenzoru'], ['1×', 'difuzor'], ['1×', 'deska s LED a kabelem'], ['1×', 'šroub M3×25'], ['1×', 'matice M3'], ['4×', 'samořezný šroub']],
        do: ['Čočku položte na přípravek plochou stranou dolů a natlačte na ni rameno, až zacvakne.', 'Do ramene vložte matici a rukou zašroubujte šroub M3×25 s tištěnou hlavicí.', 'Na rameno dejte difuzor, tištěnou podložku a desku s LED a připevněte je 2 samořeznými šrouby.', 'Připojte kabel LED, nasaďte víčko a připevněte ho 2 samořeznými šrouby.[1]'],
        warn: 'Červený vodič patří na svorku označenou +.',
        more: ['Podrobnosti', '<ul><li>Šroub M3×25 zašroubujte, až se téměř dotkne rybiny. Dál zatím ne.</li><li>Pokud difuzor ještě není vystřižený, vyřízněte kolečko o průměru asi 14 mm z bílého polypropylenu 0,5 mm a udělejte do něj dva otvory pro šrouby.[1]</li></ul>'] },
      en: { t: 'Assemble the light', alt: 'Condenser arm with its lid above and the printed thumbscrew beside it', cap: '', key: ['arm with the condenser lens', 'lid, with the LED board under it', 'printed thumbscrew'],
        need: [['1×', 'condenser lens'], ['1×', 'diffuser'], ['1×', 'LED board with cable'], ['1×', 'M3×25 bolt'], ['1×', 'M3 nut'], ['4×', 'self-tapping screw']],
        do: ['Put the lens on the lens tool flat side down and push the arm onto it until it clicks.', 'Drop a nut into the arm and screw in the M3×25 bolt with the printed thumbscrew by hand.', 'Stack the diffuser, printed spacer and LED board on the arm and fix them with 2 self-tapping screws.', 'Plug in the LED cable, fit the lid and fix it with 2 self-tapping screws.[1]'],
        warn: 'The red wire goes to the terminal marked +.',
        more: ['Details', '<ul><li>Screw the M3×25 bolt in until it almost touches the dovetail. No further for now.</li><li>If your diffuser isn’t cut yet, cut a circle about 14 mm across from 0.5 mm white polypropylene, with two holes for the screws.[1]</li></ul>'] } },

    { id: 'light', stage: 'e3', fig: '04-illumination',
      cs: { t: 'Nasadit světlo na tělo', alt: 'Mikroskop na stojanu, nad stolkem oranžově zvýrazněná rybina a rameno kondenzoru', cap: '', key: ['rybina', 'rameno s čočkou kondenzoru', 'víčko s deskou LED'],
        need: [['2×', 'šroub M3×10'], ['2×', 'podložka M3']],
        do: ['Rybinu připevněte nad osu Z 2 šrouby s podložkami.', 'Kabel protáhněte shora rybinou a potom tělem mezi koly Z a Y.', 'Zasuňte rameno do rybiny asi 5 mm nad stolek a rukou utáhněte šroub.[1]'],
        check: ['Obě čočky sedí rovně, bez otisků prstů a prachu.', 'Plochý kabel je ověřený typ B a u kamery zajištěný západkou.', 'Modul optiky je co nejvýš a šroub je utažený.', 'Plochý kabel i kabel LED vedou dolů do stojanu a nikde nejsou skřípnuté.'] },
      en: { t: 'Fit the light to the body', alt: 'Microscope on its stand with the illumination dovetail and condenser arm highlighted in orange above the stage', cap: '', key: ['dovetail', 'arm with the condenser lens', 'lid with the LED board'],
        need: [['2×', 'M3×10 screw'], ['2×', 'M3 washer']],
        do: ['Fix the dovetail above the Z axis with 2 screws and washers.', 'Thread the cable down through the dovetail and then through the body, between the Z and Y gears.', 'Slide the arm into the dovetail to about 5 mm above the stage and tighten the thumbscrew by hand.[1]'],
        check: ['Both lenses sit flat and are free of fingerprints and dust.', 'The ribbon cable is Type B and latched at the camera.', 'The optics module is as high as it goes and its screw is tight.', 'The ribbon and LED cables run down into the stand and aren’t pinched.'] } },

    { id: 'motors', stage: 'e4', fig: '05-motors', parts: ['openflexure.motor'],
      cs: { t: 'Nasadit motory', alt: 'Mikroskop zezadu, tři motory označené X, Y a Z jsou zvýrazněné oranžově', cap: 'Motory při pohledu zezadu, Z uprostřed. Krytky kabelů v modelu nejsou.',
        need: [['3×', 'motor'], ['3×', 'malé kolo'], ['3×', 'krytka kabelu'], ['6×', 'šroub M3×10'], ['8×', 'samořezný šroub']],
        do: ['Na každý motor nasuňte malé kolo osazením k motoru a zajistěte ho 2 samořeznými šrouby.', 'Konektory motorů si hned označte X, Y a Z.', 'Posaďte motor na výstupky tak, aby kola zabírala, a kabel protáhněte krytkou.', 'Motor i krytku připevněte 2 šrouby M3×10.', 'Krytky X a Y zajistěte každou jedním samořezným šroubem.[1]'],
        warn: 'Nejdřív ověřte, že jsou <a href="#centre">osy vystředěné</a>. S motory už koly rukou neotočíte (naše poznámka).',
        more: ['Podrobnosti', '<ul><li>Ploché strany kola a hřídele musí být na sobě. Samořezné šrouby patří vedle hřídele, až na doraz.</li><li>Kabel vede kanálkem vedle pohonu. Musí vést krytkou, ne pod ní. Každá krytka má jiný tvar.</li><li>Později motory od sebe nerozeznáte, proto je označte hned.[1]</li></ul>'] },
      en: { t: 'Fit the motors', alt: 'Rear view of the microscope with the three motors marked X, Y and Z highlighted in orange', cap: 'The motors seen from the back, Z in the middle. The cable caps are not in the model.',
        need: [['3×', 'motor'], ['3×', 'small gear'], ['3×', 'cable cap'], ['6×', 'M3×10 screw'], ['8×', 'self-tapping screw']],
        do: ['Push a small gear onto each motor, flanged side towards the motor, and secure it with 2 self-tapping screws.', 'Mark the motor connectors X, Y and Z right away.', 'Set the motor on its lugs with the gears meshed and run the cable through the cap.', 'Fasten the motor and cap with 2 M3×10 screws.', 'Secure the X and Y caps with one self-tapping screw each.[1]'],
        warn: 'First check that the <a href="#centre">axes are centred</a>. With the motors on, you can’t turn the gears by hand (our note).',
        more: ['Details', '<ul><li>The flat sides of the gear and shaft must line up. The self-tapping screws go beside the shaft, all the way in.</li><li>The cable runs down the channel beside the actuator. It must go through the cap, not under it. Each cap has a different shape.</li><li>Later you can’t tell the motors apart, so mark them now.[1]</li></ul>'] } },

    { id: 'clips', stage: 'e4', fig: '15-clips',
      cs: { t: 'Přišroubovat držáky vzorku', alt: 'Mikroskop, na stolku jsou oranžově zvýrazněné dva držáky vzorku', cap: '',
        need: [['2×', 'držák vzorku'], ['2×', 'šroub M3×10']],
        do: ['Koncem držáku prostrčte šroub M3×10.', 'Přišroubujte držák ke stolku. Imbus projde otvorem v ohybu držáku.[1]', 'Opakujte s druhým držákem.'] },
      en: { t: 'Screw on the sample clips', alt: 'Microscope with the two sample clips on the stage highlighted in orange', cap: '',
        need: [['2×', 'sample clip'], ['2×', 'M3×10 screw']],
        do: ['Put an M3×10 screw through the end of the clip.', 'Screw the clip onto the stage. The hex key passes through the hole in the clip’s curve.[1]', 'Repeat with the second clip.'] } },

    { id: 'sd', stage: 'e4', fig: '16-sd',
      cs: { t: 'Připravit kartu SD', alt: 'Raspberry Pi při pohledu zespodu', cap: 'Raspberry Pi zespodu. Slot na kartu je na této straně, v modelu není.',
        need: [['1×', 'karta microSD'], ['', 'počítač']],
        do: ['Nainstalujte <a href="https://www.raspberrypi.com/software/">Raspberry Pi Imager</a> verze 2.', 'V App options upravte Content Repository, zvolte „Use custom URL“ a zadejte <code>https://build.openflexure.org/raspbian-openflexure/manifest.json</code>.', 'Potvrďte, restartujte a vyberte Raspberry Pi 4 a systém v3 beta.', 'Vyberte kartu, nastavte jméno mikroskopu, uživatele a heslo a zapište.', 'Kartu zasuňte do Raspberry Pi, dokud není v zásuvce.[3]'],
        warn: 'Zápis smaže z karty všechno.',
        more: ['Který systém vybrat', '<p>V3 beta je pro Raspberry Pi 4 se 4 GB a Sangaboard v0.5 s firmwarem 1.3 nebo novějším. Jinak zvolte starší stabilní v2.11.0. Verze Full má pracovní plochu, Lite se ovládá jen po síti. Wi-Fi můžete nastavit rovnou při zápisu.[3]</p>'],
        fix: [['Imager OpenFlexure nenabízí.', 'Zkontrolujte adresu repozitáře a že máte verzi 2. Verze 1.9.x systém vždy nenastaví správně.[3]']] },
      en: { t: 'Prepare the SD card', alt: 'Raspberry Pi seen from below', cap: 'The Raspberry Pi from below. The card slot is on this side; it is not in the model.',
        need: [['1×', 'microSD card'], ['', 'computer']],
        do: ['Install <a href="https://www.raspberrypi.com/software/">Raspberry Pi Imager</a> version 2.', 'Under App options, edit Content Repository, choose “Use custom URL” and enter <code>https://build.openflexure.org/raspbian-openflexure/manifest.json</code>.', 'Apply, restart, and choose Raspberry Pi 4 and the v3 beta system.', 'Choose the card, set the microscope’s name, a user name and password, and write.', 'Insert the card into the Raspberry Pi before it goes into the drawer.[3]'],
        warn: 'Writing erases everything on the card.',
        more: ['Which system to choose', '<p>The v3 beta is for a Raspberry Pi 4 with 4 GB and a Sangaboard v0.5 with firmware 1.3 or later. Otherwise choose the older stable v2.11.0. Full has a desktop, Lite is controlled only over the network. You can set up Wi-Fi while writing.[3]</p>'],
        fix: [['Imager doesn’t list OpenFlexure.', 'Check the repository address and that you have version 2. Versions 1.9.x don’t always set up the system correctly.[3]']] } },

    { id: 'boards', stage: 'e4', fig: '06-electronics', parts: ['openflexure.pi', 'openflexure.sangaboard'],
      cs: { t: 'Osadit desky do zásuvky', alt: 'Zásuvka s elektronikou vysunutá ze stojanu, nad ní Raspberry Pi a Sangaboard, zvýrazněné oranžově', cap: '', key: ['zásuvka', 'Raspberry Pi', 'Sangaboard'],
        need: [['1×', 'Raspberry Pi 4'], ['1×', 'Sangaboard'], ['4×', 'samořezný šroub'], ['2×', 'matice M3']],
        do: ['Jednu matici vložte za otvor vpředu na stojanu, druhou do zásuvky u napájecího konektoru.', 'Zatlačte Raspberry Pi do zásuvky a připevněte ho 2 samořeznými šrouby.', 'Zvedněte západku konektoru kamery, zasuňte plochý kabel kontakty na opačnou stranu, než je západka, a zavřete ji.', 'Kabel protáhněte štěrbinou v Sangaboardu.', 'Sangaboard nasaďte na všech 40 pinů a připevněte 2 samořeznými šrouby.[1]'],
        more: ['Podrobnosti', '<ul><li>Raspberry Pi je potřeba trochu natočit, aby konektory byly vidět v otvorech zásuvky.</li><li>Konektor kamery je mezi micro-HDMI a sluchátkovým konektorem.</li><li>Zkontrolujte, že Sangaboard není posunutý o řadu pinů.[1]</li></ul>'],
        fix: [['Desky do zásuvky nesedí.', `Sangaboard s nižším konektorem 8,5 mm nebo Raspberry Pi 3 potřebují jinou zásuvku; autoři mají <a href="${B6}customisations/drawer_options.html">tabulku variant</a>.[1]`], ['Vlastnoručně vyrobený Sangaboard nereaguje.', 'Nejdřív potřebuje firmware. Hotové desky ho obvykle mají.[1]']] },
      en: { t: 'Fit the boards into the drawer', alt: 'Electronics drawer pulled out of the stand with the Raspberry Pi and the Sangaboard above it, highlighted in orange', cap: '', key: ['drawer', 'Raspberry Pi', 'Sangaboard'],
        need: [['1×', 'Raspberry Pi 4'], ['1×', 'Sangaboard'], ['4×', 'self-tapping screw'], ['2×', 'M3 nut']],
        do: ['Put one nut behind the hole at the front of the stand and one into the drawer by the power connector.', 'Push the Raspberry Pi into the drawer and fix it with 2 self-tapping screws.', 'Lift the clasp of the camera connector, insert the ribbon cable with the contacts facing away from the clasp and close it.', 'Pass the cable through the slot in the Sangaboard.', 'Press the Sangaboard onto all 40 pins and fix it with 2 self-tapping screws.[1]'],
        more: ['Details', '<ul><li>The Raspberry Pi needs a slight twist so its connectors show through the holes in the drawer.</li><li>The camera connector is between micro-HDMI and the headphone jack.</li><li>Check that the Sangaboard isn’t shifted by a row of pins.[1]</li></ul>'],
        fix: [['The drawer doesn’t fit the boards.', `A Sangaboard with shorter 8.5 mm headers, or a Raspberry Pi 3, needs a different drawer; the authors have a <a href="${B6}customisations/drawer_options.html">table of variants</a>.[1]`], ['A home-made Sangaboard does nothing.', 'It needs firmware first. Boards bought ready-made usually have it.[1]']] } },

    { id: 'wiring', stage: 'e4', fig: '17-power',
      cs: { t: 'Zapojit kabely a zavřít zásuvku', alt: 'Mikroskop s průhledným stojanem, uvnitř je oranžově zvýrazněný Sangaboard', cap: 'Kabely motorů a LED vedou do Sangaboardu. Stojan je zobrazený průhledně.',
        need: [['2×', 'šroub M3×10']],
        do: ['Motory X, Y a Z zapojte do konektorů se stejným písmenem.', 'Kabel LED zapojte na piny označené CC.', 'Zasuňte zásuvku tak, abyste neskřípli kabel, a připevněte ji 2 šrouby.[1]'],
        warn: 'Zdroj zatím nezapojujte.',
        more: ['Kabel LED', '<p>CC znamená konstantní proud. Naše poznámka: červený vodič patří k + vyznačenému na desce.</p>'],
        check: ['Každý motor je ve svém konektoru, kola zabírají a žádný kabel není skřípnutý.', 'Karta SD je zapsaná a zasunutá.', 'Sangaboard sedí na všech 40 pinech.', 'LED je na pinech CC.', 'Zdroj má 5 V a aspoň 3 A.'] },
      en: { t: 'Plug in the cables and close the drawer', alt: 'Microscope with a see-through stand and the Sangaboard inside highlighted in orange', cap: 'The motor and LED cables go to the Sangaboard. The stand is drawn see-through.',
        need: [['2×', 'M3×10 screw']],
        do: ['Plug the X, Y and Z motors into the connectors with the same letters.', 'Plug the LED cable into the header marked CC.', 'Slide the drawer in without pinching a cable and fix it with 2 screws.[1]'],
        warn: 'Don’t connect the power supply yet.',
        more: ['LED cable', '<p>CC means constant current. Our note: match the red wire to the + marked on the board.</p>'],
        check: ['Each motor is in its own connector, the gears mesh and no cable is pinched.', 'The SD card is written and inserted.', 'The Sangaboard sits on all 40 pins.', 'The LED is on the CC header.', 'The power supply gives 5 V and at least 3 A.'] } },

    { id: 'connect', stage: 'e5', fig: '18-light',
      cs: { t: 'Zapnout a připojit', alt: 'Hotový mikroskop, oranžově je světlo nad stolkem a objektiv pod ním', cap: '', key: ['LED zhruba nad objektivem', 'objektiv uprostřed otvoru stolku'],
        need: [['1×', 'zdroj USB-C 5 V / 3 A'], ['1×', 'ethernetový kabel']],
        do: ['Zkontrolujte, že objektiv je uprostřed otvoru stolku a kousek pod jeho povrchem.[4]', 'Zdroj zapojte do Sangaboardu. Napájí i Raspberry Pi.[1]', 'Připojte ethernetový kabel a počkejte 30 až 60 sekund.[4]', 'V prohlížeči otevřete <code>http://microscope.local:5000</code>.[3]'],
        more: ['Když objektiv, světlo nebo adresa nesedí', '<ul><li>Objektiv se skoro dotýká okraje: odšroubujte motor dané osy, otočte velkým kolem rukou a motor vraťte.</li><li>LED není nad objektivem: povolte dva šrouby nad motorem Z a posuňte ji do strany.[4]</li><li>Pokud jste mikroskop pojmenovali jinak, napište místo <code>microscope</code> jeho jméno. Některé sítě <code>.local</code> vynechávají. <a href="https://openflexure.org/software/openflexure-connect">OpenFlexure Connect</a> mikroskop najde za vás.[3]</li><li>Autoři doporučují ethernet víc než Wi-Fi.[4]</li></ul>'],
        fix: [['Mikroskop není v síti vidět.', 'Počkejte dvě minuty. Pak zkontrolujte, že je karta SD zasunutá až na doraz, na Raspberry Pi svítí kontrolky a svítí i ethernetový port.[4]']] },
      en: { t: 'Switch on and connect', alt: 'Finished microscope with the light above the stage and the objective below it in orange', cap: '', key: ['LED roughly above the objective', 'objective in the middle of the stage opening'],
        need: [['1×', '5 V / 3 A USB-C supply'], ['1×', 'Ethernet cable']],
        do: ['Check that the objective is in the middle of the stage opening and slightly below its surface.[4]', 'Plug the power supply into the Sangaboard. It powers the Raspberry Pi too.[1]', 'Connect the Ethernet cable and wait 30 to 60 seconds.[4]', 'Open <code>http://microscope.local:5000</code> in a browser.[3]'],
        more: ['If the objective, light or address is off', '<ul><li>The objective nearly touches a side: unscrew that axis’s motor, turn the large gear by hand and refit the motor.</li><li>The LED isn’t above the objective: loosen the two screws above the Z motor and move it sideways.[4]</li><li>If you named the microscope differently, use its name instead of <code>microscope</code>. Some networks drop the <code>.local</code>. <a href="https://openflexure.org/software/openflexure-connect">OpenFlexure Connect</a> finds the microscope for you.[3]</li><li>The authors recommend Ethernet over Wi-Fi.[4]</li></ul>'],
        fix: [['The microscope isn’t on the network.', 'Wait two minutes. Then check that the SD card is fully inserted, the lights on the Raspberry Pi are on and the Ethernet port is lit.[4]']] } },

    { id: 'calibrate', stage: 'e5', fig: '18-light',
      cs: { t: 'Zkalibrovat motory, světlo a kameru', alt: 'Hotový mikroskop, oranžově je světlo nad stolkem a objektiv pod ním', cap: '', key: ['světlo vystředíte nad objektiv', 'objektiv'],
        need: [['', 'kousek papíru']],
        do: ['Podržte tlačítko osy Z a odpovězte, kterým směrem se kolo točí.', 'Bez vzorku na stolku vystřeďte LED nad objektiv.', 'Položte na stolek papír a posouvejte rameno, dokud není světelný kruh co nejmenší. Utáhněte všechny tři šrouby.', 'Najděte prázdné místo, mírně rozostřete a spusťte Full Auto-Calibrate. Obraz má být rovnoměrně světle šedý.[4]'],
        more: ['Průvodce v softwaru', '<p>Software v3 vás při prvním spuštění provede průvodcem. Ve verzi 2.11 je postup podobný, ale bez průvodce.[1,4] Světelný kruh bývá nejmenší, když je rameno asi 1 cm nad papírem.[4]</p>'],
        fix: [['Hýbe se jiný motor.', 'Kabely motorů jsou prohozené. Poznamenejte si, které tlačítko hýbe kterou osou, mikroskop vypněte, vytáhněte zásuvku a konektory prohoďte.[4]'], ['Obraz je tmavý, nerovnoměrný nebo zabarvený.', 'Spusťte znovu kalibraci kamery. Když to nepomůže, srovnejte světlo a hledejte prach mezi LED a objektivem.[4]']] },
      en: { t: 'Calibrate the motors, light and camera', alt: 'Finished microscope with the light above the stage and the objective below it in orange', cap: '', key: ['centre the light over the objective', 'objective'],
        need: [['', 'piece of paper']],
        do: ['Hold the Z button and say which way the gear turns.', 'With no sample on the stage, centre the LED over the objective.', 'Lay paper on the stage and move the arm until the ring of light is as small as possible. Tighten all three screws.', 'Find an empty area, defocus slightly and run Full Auto-Calibrate. The image should be an even, light grey.[4]'],
        more: ['The software wizard', '<p>The v3 software takes you through this with a wizard the first time. In version 2.11 the process is similar, but there is no wizard.[1,4] The ring of light is usually smallest with the arm about 1 cm above the paper.[4]</p>'],
        fix: [['The wrong motor moves.', 'The motor cables are swapped. Write down which button moves which axis, shut down, pull out the drawer and swap the connectors.[4]'], ['The image is dark, uneven or tinted.', 'Run the camera calibration again. If that doesn’t help, realign the light and look for dust between the LED and the objective.[4]']] } },

    { id: 'focus', stage: 'e5', fig: '19-focus',
      cs: { t: 'Zaostřit první snímek', alt: 'Hotový mikroskop zezadu, motor osy Z je zvýrazněný oranžově', cap: 'Ostří se osou Z, její motor je uprostřed vzadu.',
        need: [['1×', 'sklíčko se vzorkem']],
        do: ['Položte sklíčko krycím sklíčkem dolů, objektiv se dívá zespodu.', 'Klávesami Page Up a Page Down pohybujte osou Z, dokud neuvidíte detaily.', 'Stiskněte A pro automatické ostření.', 'Spusťte Auto-Calibrate Using Camera. Potřebuje to skenování i pohyb kliknutím.[4]'],
        warn: 'Při vypínání vždy zvolte Shutdown na kartě Power, počkejte 5 sekund a teprve pak odpojte napájení.[4]',
        more: ['Vzorek, vypínání a péče', '<ul><li>Nejlepší je barvený preparát s hodně detaily, postačí i čisté sklíčko s tečkou od lihového fixu.</li><li>Nemělo by být potřeba víc než asi 12 000 kroků na jednu či druhou stranu.</li><li>Náhlé odpojení napájení je nejčastější příčina poškozené karty SD.</li><li>Tři posuvové šrouby naolejujte aspoň jednou za 3 měsíce.[4]</li><li>Mikroskop není certifikovaný zdravotnický prostředek, nepoužívejte ho k diagnostice (naše poznámka).</li></ul>'],
        fix: [['Jednolitá barva, nejde zaostřit.', 'Nejčastěji je sklíčko vzhůru nohama: krycí sklíčko musí být u objektivu. Pak zkontrolujte, že tubusová čočka a objektiv nejsou šikmo a že se objektiv nedotýká sklíčka.[4]'], ['„Moved the stage by … but saw no motion.“', 'V obraze je málo detailů. Zaostřete na členitější místo vzorku a propojení kamery a stolku zopakujte.[4]']],
        check: ['Všechny tři osy se hýbou a každé tlačítko hýbe tou správnou.', 'Prázdný obraz je rovnoměrně světle šedý.', 'Vzorek je ostrý a automatické ostření funguje.', 'Propojení kamery a stolku proběhlo bez chyby.', 'Víte, jak mikroskop vypnout.'] },
      en: { t: 'Focus the first image', alt: 'Finished microscope from the back with the Z motor highlighted in orange', cap: 'The Z axis does the focusing; its motor is in the middle at the back.',
        need: [['1×', 'slide with a sample']],
        do: ['Put the slide on with the coverslip facing down, because the objective looks from below.', 'Move Z with Page Up and Page Down until you see detail.', 'Press A for autofocus.', 'Run Auto-Calibrate Using Camera. Scanning and click-to-move need it.[4]'],
        warn: 'To switch off, always choose Shutdown on the Power tab, wait 5 seconds and only then unplug.[4]',
        more: ['Sample, switching off and care', '<ul><li>A stained slide with plenty of detail works best; a clear slide with a permanent-marker dot will do.</li><li>You shouldn’t need more than about 12,000 steps either way.</li><li>Cutting the power is the most common cause of a corrupted SD card.</li><li>Oil the three lead screws at least every 3 months.[4]</li><li>The microscope is not a certified medical device; don’t use it for diagnosis (our note).</li></ul>'],
        fix: [['One uniform colour, no focus.', 'Most often the slide is upside down: the coverslip must face the objective. Then check that the tube lens and objective aren’t tilted and that the objective doesn’t touch the slide.[4]'], ['“Moved the stage by … but saw no motion.”', 'The view has too little detail. Focus on a busier part of the sample and repeat the mapping.[4]']],
        check: ['All three axes move, and each button moves the right one.', 'An empty view is evenly light grey.', 'The sample is sharp and autofocus works.', 'Camera-to-stage mapping finished without an error.', 'You know how to shut the microscope down.'] } }
  ],
  // below the steps, folded: problems that belong to no single step, then the version note and the sources
  trouble: {
    cs: [['Nejdřív napájení.', 'Než přepojíte jakýkoli kabel, vypněte mikroskop v softwaru a odpojte ho od zdroje.[4]'], ['Nehýbe se žádný motor.', 'Zkontrolujte, že Sangaboard sedí na všech pinech a má napájení a že jsou konektory zacvaknuté.[4]'], ['Nehýbe se jeden motor.', 'Nejspíš má uvolněný kabel v Sangaboardu.[4]'], ['Mikroskop se při skenování zpomaluje nebo vypíná.', 'Zdroj může být slabý; použijte 5 V a aspoň 3 A.[4]'], ['Pořád nevíte.', 'Zeptejte se na <a href="https://openflexure.discourse.group/">fóru OpenFlexure</a>.']],
    en: [['Power first.', 'Before you reconnect any cable, shut the microscope down in the software and unplug it.[4]'], ['No motor moves.', 'Check that the Sangaboard is seated on all the pins and has power, and that the connectors are clicked in.[4]'], ['One motor doesn’t move.', 'Its cable is probably loose in the Sangaboard.[4]'], ['The microscope slows down or switches off during scans.', 'The power supply may be too weak; use 5 V and at least 3 A.[4]'], ['Still stuck.', 'Ask on the <a href="https://openflexure.discourse.group/">OpenFlexure forum</a>.']]
  },
  about: {
    cs: `<p>Tento mikroskop jsme zatím sami nestavěli. Kroky, díly a počty šroubů jsou z <a href="${B6}high_res_microscope.html">návodu autorů OpenFlexure</a> pro verzi v7.0.0-beta6, což je předběžné vydání z listopadu 2026. Co jsme doplnili sami, je označené <b>naše poznámka</b>. Kde se náš návod a návod autorů liší, platí jejich. Mají v něm obrázek ke každému kroku.</p>
<p>Návod popisuje mikroskop s vysokým rozlišením a objektivem RMS, podle autorů nejvíc vyzkoušenou verzi. Levná verze se liší jen v kroku <a href="#low-cost">Složit modul optiky</a>. Autoři mají i vzpřímenou a ruční verzi, ty tu nepopisujeme. Držíme se jejich pořadí, v němž se optika montuje dřív než motory.[1]</p>`,
    en: `<p>We haven’t built this microscope ourselves yet. Steps, parts and screw counts come from the <a href="${B6}high_res_microscope.html">OpenFlexure authors’ instructions</a> for v7.0.0-beta6, a pre-release from November 2026. What we added is marked <b>our note</b>. Where our guide and the authors’ differ, theirs is right. They have a picture for every step.</p>
<p>The guide covers the high-resolution microscope with an RMS objective, the version the authors call the most tested. The low-cost version differs only in the step <a href="#low-cost">Assemble the optics module</a>. The authors also have upright and manual versions, which we don’t cover here. We follow their order, which fits the optics before the motors.[1]</p>`
  },
  sources: {
    cs: `<ol>
<li>OpenFlexure: <a href="${B6}high_res_microscope.html">návod ke stavbě v7.0.0-beta6</a>, mikroskop s vysokým rozlišením a s levnou optikou, včetně stránek dílů a řešení problémů (<a href="https://gitlab.com/openflexure/openflexure-microscope/-/tree/v7.0.0-beta6/docs">zdrojové soubory</a>, CERN-OHL-S-2.0). Ověřeno 26. 12. 2026.</li>
<li>OpenFlexure: <a href="https://gitlab.com/openflexure/openflexure-microscope/-/tree/v7.0.0-beta5">zdroje OpenSCAD v7.0.0-beta5</a>, ze kterých je náš model a vizualizace (CERN-OHL-S-2.0). Vizualizace na této stránce sdílíme pod stejnou licencí.</li>
<li>OpenFlexure: <a href="https://openflexure.org/projects/microscope/install">instalace softwaru</a> (verze systému, požadavky na Raspberry Pi, zápis karty). Ověřeno 26. 12. 2026.</li>
<li>OpenFlexure: <a href="https://openflexure.gitlab.io/microscope-handbook">Microscope Handbook</a> (<a href="https://gitlab.com/openflexure/microscope-handbook">zdrojové soubory</a>, CC BY-SA 4.0): nastavení, kalibrace, údržba, řešení problémů. Ověřeno 26. 12. 2026.</li>
<li>TauLab: <a href="https://taulab.eu/openflexure/3-ofmv7-bag-of-bits.html">OFMv7 bag of bits</a> (obsah sáčku). Ověřeno 18. 12. 2026.</li>
</ol>
<p>Mikroskop navrhl projekt OpenFlexure (Richard Bowman, Julian Stirling a další). Autoři s námi nejsou spojení a tento návod neschválili.</p>`,
    en: `<ol>
<li>OpenFlexure: <a href="${B6}high_res_microscope.html">assembly instructions v7.0.0-beta6</a>, high-resolution and low-cost microscope, with part pages and troubleshooting (<a href="https://gitlab.com/openflexure/openflexure-microscope/-/tree/v7.0.0-beta6/docs">source files</a>, CERN-OHL-S-2.0). Checked 26 Dec 2026.</li>
<li>OpenFlexure: <a href="https://gitlab.com/openflexure/openflexure-microscope/-/tree/v7.0.0-beta5">OpenSCAD sources v7.0.0-beta5</a>, which our model and renders are made from (CERN-OHL-S-2.0). The renders on this page are shared under the same licence.</li>
<li>OpenFlexure: <a href="https://openflexure.org/projects/microscope/install">Install the software</a> (system versions, Raspberry Pi requirements, writing the card). Checked 26 Dec 2026.</li>
<li>OpenFlexure: <a href="https://openflexure.gitlab.io/microscope-handbook">Microscope Handbook</a> (<a href="https://gitlab.com/openflexure/microscope-handbook">source files</a>, CC BY-SA 4.0): setup, calibration, maintenance, troubleshooting. Checked 26 Dec 2026.</li>
<li>TauLab: <a href="https://taulab.eu/openflexure/3-ofmv7-bag-of-bits.html">OFMv7 bag of bits</a> (contents). Checked 18 Dec 2026.</li>
</ol>
<p>The microscope was designed by the OpenFlexure project (Richard Bowman, Julian Stirling and others). The authors are not affiliated with us and have not endorsed this guide.</p>`
  }
};
