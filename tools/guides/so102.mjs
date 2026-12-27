// SO-ARM 102 build guide, one step per screen, both languages. Rendered by tools/guides/steps.mjs (step format: see
// tools/guides/openflexure.mjs, so101.mjs); checked by tests/guide-so102.test.mjs. [n] = link to source n.
// Steps and pictures: the authors' booklet v0.11 (source 1), CC BY 4.0. Counts: the booklet pages, which add up to the
// fastener totals of the bill of materials (source 2); the leader pages use the servo-kit screws where the follower has M2×6.
const REPO = 'https://github.com/roboninecom/SO-ARM-102', BLOB = REPO + '/blob/main/';
const PLUGIN = 'https://github.com/roboninecom/SO-ARM-102-Lerobot';
const M3MF = BLOB + 'models/3mf/', GRIP = (d) => `${M3MF}SO102.2.01_Follower_table_base_PETG-CF_%28D6.${d}%29.3mf`;

const screws = (L) => {
  const cs = L === 'cs', T = cs ? ['Díl', 'Follower', 'Leader', 'Celkem', 'Šrouby a matice'] : ['Part', 'Follower', 'Leader', 'Total', 'Screws and nuts'];
  const self = cs ? ' (v balení serv)' : ' (comes with the servos)';
  const rows = [
    [cs ? 'M2×6, válcová hlava' : 'M2×6, socket head', 28, 0], [cs ? 'M2×8, válcová hlava' : 'M2×8, socket head', 8, 4],
    [cs ? 'M3×10, zápustná hlava' : 'M3×10, countersunk', 35, 29], [cs ? 'M3×16, zápustná hlava' : 'M3×16, countersunk', 18, 18],
    [cs ? 'M3×4, stavěcí šroub' : 'M3×4, set screw', 4, 0], [cs ? 'Matice M2' : 'M2 nut', 8, 4], [cs ? 'Matice M3' : 'M3 nut', 18, 18],
    [(cs ? 'M3×6, křížový' : 'M3×6, Phillips') + self, 6, 14], [(cs ? '2×6, samořezný' : '2×6, self-tapping') + self, 11, 37]];
  return `<div class="doc-t-wrap" id="screws" tabindex="0" role="region" aria-label="${T[4]}"><table class="doc-t" data-testid="screw-table">
<thead><tr>${T.slice(0, 4).map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead>
<tbody>
${rows.map(([n, f, l]) => `<tr><th scope="row">${n}</th><td>${f}</td><td>${l}</td><td><b>${f + l}</b></td></tr>`).join('\n')}
</tbody></table></div>`;
};
const servos = (L) => {
  const cs = L === 'cs';
  const rows = [[1, cs ? 'Otočení základny' : 'Base rotation', 'STS3235'], [2, cs ? 'Rameno' : 'Shoulder', 'STS3250'], [3, cs ? 'Loket' : 'Elbow', 'STS3250'],
    [4, cs ? 'Ohyb zápěstí' : 'Wrist flex', 'STS3235'], [5, cs ? 'Rotace zápěstí' : 'Wrist roll', 'STS3215 12 V'], [6, cs ? 'Chapadlo, spoušť' : 'Gripper, trigger', 'STS3215 12 V']];
  return `<div class="doc-t-wrap" tabindex="0" role="region" aria-label="${cs ? 'Servo pro každý kloub' : 'Servo for each joint'}"><table class="doc-t">
<thead><tr><th scope="col">ID</th><th scope="col">${cs ? 'Kloub' : 'Joint'}</th><th scope="col">Follower, 12 V</th><th scope="col">Leader, 5 V</th></tr></thead>
<tbody>
${rows.map(([id, j, f]) => `<tr><td>${id}</td><th scope="row">${j}</th><td>${f}</td><td>STS3215 ${cs ? '7,4 V' : '7.4 V'}</td></tr>`).join('\n')}
</tbody></table></div>`;
};

export default {
  robot: 'so102', figs: 'img/assembly/so102/', authors: BLOB + 'docs/assembly-guide.md',
  meta: {
    cs: { title: 'Sestavení SO-ARM 102 krok za krokem | printedrobotics.cz', description: 'Návod na sestavení robotické ruky SO-ARM 102 v pěti etapách: ID serv, tisk, follower s paralelním chapadlem, leader a první pohyb s LeRobotem.', ogTitle: 'Sestavení SO-ARM 102 krok za krokem', ogDesc: 'Stavba páru rukou SO-ARM 102 po jednotlivých krocích s obrázky, díly a šrouby ke každému kroku. Podle příručky autorů z Robonine.', h: 'Sestavení SO-ARM 102', crumb: [['Návody', 'navody']], imageAlt: 'Robotická ruka SO-ARM 102 s paralelním chapadlem, vizualizace z CAD modelu' },
    en: { title: 'SO-ARM 102 assembly guide, step by step | printedrobotics.cz', description: 'SO-ARM 102 robot arm assembly guide in five stages: servo IDs, printing, the follower with its parallel gripper, the leader and first motion with LeRobot.', ogTitle: 'SO-ARM 102 assembly, step by step', ogDesc: 'Build a pair of SO-ARM 102 arms one step at a time, with pictures, parts and screws for each step. Based on the booklet by Robonine, the authors.', h: 'SO-ARM 102 assembly', crumb: [['Guides', 'navody']], imageAlt: 'SO-ARM 102 robot arm with a parallel gripper, rendered from the CAD model' }
  },
  image: 'img/so102_white.jpg', date: '2026-12-27',
  cs: { name: 'SO-ARM 102', h1: 'Sestavení SO-ARM 102 krok za krokem', note: 'Sami jsme ji zatím nestavěli. Podle <a href="{authors}">návodu autorů</a>.', figNote: `Obrázky: <a href="${REPO}">Robonine</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.cs">CC BY 4.0</a>, oříznuté. Nový díl je žlutý, hotová část šedá.` },
  en: { name: 'SO-ARM 102', h1: 'SO-ARM 102 assembly, step by step', figNote: `Pictures: <a href="${REPO}">Robonine</a>, <a href="https://creativecommons.org/licenses/by/4.0/deed.en">CC BY 4.0</a>, cropped. New parts are yellow, finished ones grey.` },
  stages: [
    { id: 'e0', cs: ['Před stavbou', 'snadné'], en: ['Before you build', 'easy'] },
    { id: 'e1', cs: ['Tisk', 'náročné'], en: ['Printing', 'hard'] },
    { id: 'e2', cs: ['Follower', 'náročné'], en: ['Follower', 'hard'] },
    { id: 'e3', cs: ['Leader', 'střední'], en: ['Leader', 'medium'] },
    { id: 'e4', cs: ['Zapojení a první pohyb', 'střední'], en: ['Wiring and first motion', 'medium'] }
  ],
  steps: [
    /* ---------- e0 ---------- */
    { id: 'prepare', stage: 'e0', fig: '01-tools', parts: ['so102.servo_cable', 'so102.m3x10', 'so102.m3x16', 'so102.m2x6', 'so102.m2x8', 'so102.m3x4_set', 'so102.nut_m2', 'so102.nut_m3'],
      cs: { t: 'Připravit nářadí a díly', alt: 'Výstražný trojúhelník: 5 V pro leader není 12 V pro follower. Nářadí: imbus 1,5 mm, imbus 2 mm a křížový šroubovák PH1',
        cap: 'Leader běží na 5 V, follower na 12 V.',
        need: [['', 'imbus 1,5 mm na M2'], ['', 'imbus 2 mm na M3'], ['', 'šroubovák PH1'], ['', 'pilka na kov a pilník']],
        do: ['Projděte <a href="{root}plan/so102/">nákupní seznam</a>. Máte všechny díly?', 'Roztřiďte šrouby podle <a href="#screws">tabulky</a>. M3×10 a M3×16 mají zápustnou hlavu.[2]', 'Připravte dva koupené kabely serva, dlouhé aspoň 22 cm.[2]', 'Zdroje popište L (5 V) a F (12 V).'],
        warn: 'Zdroj 12 V nikdy nepřipojujte k leaderu.',
        more: ['Tabulka šroubů', `<p>Počty jsme sečetli po stránkách příručky a sedí s kusovníkem autorů.[1,2]</p>
${screws('cs')}`],
        more2: ['Kabely a zajištění závitů', `<ul>
<li><b>Kabely:</b> na pár potřebujete 4 dlouhé (aspoň 22 cm) a 8 krátkých (17 cm). Dlouhé dva přijdou se servy STS3250, dva dokoupíte: konektor 5264, 3 piny.[2]</li>
<li><b>Zajištění závitů:</b> autoři doporučují odnímatelné, bezpečné pro plast, například Vibra-Tite VC-3. Naneste ho na šroub a nechte aspoň 30 minut zaschnout. Mokré na plast nepatří. Snášenlivost s filamentem zkuste na zkušebním výtisku.[1]</li>
</ul>`],
        fix: [['Sortiment má jen šrouby s válcovou hlavou.', 'Zápustné M3×10 (64×) a M3×16 (36×) a čtyři stavěcí šrouby M3×4 dokupte zvlášť. Naše poznámka: válcová hlava bude v místě pro zápustnou vyčnívat a může překážet pohybu.']] },
      en: { t: 'Get the tools and parts ready', alt: 'Warning triangle: 5 V for the leader is not 12 V for the follower. Tools: 1.5 mm hex key, 2 mm hex key and a PH1 Phillips screwdriver',
        cap: 'The leader runs on 5 V, the follower on 12 V.',
        need: [['', '1.5 mm hex key for M2'], ['', '2 mm hex key for M3'], ['', '#1 Phillips screwdriver'], ['', 'hacksaw and file']],
        do: ['Go through the <a href="{root}en/plan/so102/">shopping list</a>. Do you have every part?', 'Sort the screws using the <a href="#screws">table</a>. The M3×10 and M3×16 are countersunk.[2]', 'Get the two servo cables you bought, at least 22 cm long.[2]', 'Label the power supplies L (5 V) and F (12 V).'],
        warn: 'Never connect the 12 V supply to the leader.',
        more: ['Screw table', `<p>We added the counts up page by page from the booklet, and they match the authors’ bill of materials.[1,2]</p>
${screws('en')}`],
        more2: ['Cables and threadlocker', `<ul>
<li><b>Cables:</b> a pair needs 4 long ones (at least 22 cm) and 8 short ones (17 cm). Two long ones come with the STS3250 servos, the other two you buy: 5264 connector, 3 pins.[2]</li>
<li><b>Threadlocker:</b> the authors recommend a removable, plastic-safe one, such as Vibra-Tite VC-3. Put it on the screw and let it dry for at least 30 minutes. Don’t apply it wet to plastic. Try it with your filament on a spare print first.[1]</li>
</ul>`],
        fix: [['Your assortment only has socket-head screws.', 'Buy the countersunk M3×10 (64) and M3×16 (36) and the four M3×4 set screws separately. Our note: a socket head will stick out where a countersunk one belongs and may get in the way of the motion.']] } },
    { id: 'label', stage: 'e0', fig: '02-ids', parts: ['so102.servo.sts3250', 'so102.servo.sts3235', 'so102.servo.sts3215_12v', 'so102.servo.leader'],
      cs: { t: 'Popsat serva', alt: 'Kresba followeru se štítky ID 1 až ID 6 od základny po chapadlo', cap: 'ID 1 je základna, ID 6 chapadlo. Leader má stejné pořadí.',
        need: [['12×', 'servo'], ['', 'štítky']],
        do: ['Serva 12 V a 7,4 V držte zvlášť.', 'Follower: 1 a 4 jsou STS3235, 2 a 3 STS3250, 5 a 6 STS3215 na 12 V.[1]', 'Leader: všech šest je STS3215 na 7,4 V.', 'Na každé napište F nebo L a číslo kloubu.'],
        warn: 'Serva 12 V a 7,4 V nesmí být na jedné ruce.',
        more: ['Tabulka serv', `${servos('cs')}
<p>Autoři uvádějí na klouby 5 a 6 followeru kód C049 a na leader C066.[2] Náš <a href="{root}plan/so102/">nákupní seznam</a> počítá s kódy C018 a C044, které prodávají obchody v EU. C018 má převod 1/345 místo 1/191, zápěstí a chapadlo tedy budou pomalejší.</p>
<p>Leader můžete podle autorů postavit i se servy C066 bez motoru, protože se z něj jen čte poloha.[2]</p>`] },
      en: { t: 'Label the servos', alt: 'Drawing of the follower with labels ID 1 to ID 6 from the base to the gripper', cap: 'ID 1 is the base, ID 6 the gripper. The leader uses the same order.',
        need: [['12×', 'servo'], ['', 'labels']],
        do: ['Keep the 12 V and 7.4 V servos apart.', 'Follower: 1 and 4 are STS3235, 2 and 3 STS3250, 5 and 6 STS3215 for 12 V.[1]', 'Leader: all six are STS3215 for 7.4 V.', 'Write F or L and the joint number on each one.'],
        warn: 'Never put 12 V and 7.4 V servos on the same arm.',
        more: ['Servo table', `${servos('en')}
<p>The authors list code C049 for follower joints 5 and 6 and C066 for the leader.[2] Our <a href="{root}en/plan/so102/">shopping list</a> uses C018 and C044, which EU shops sell. The C018 has a 1/345 ratio instead of 1/191, so the wrist and gripper will be slower.</p>
<p>The authors say you can also build the leader with C066 servos that have no motor, because only its position is read.[2]</p>`] } },
    { id: 'install', stage: 'e0', pic: 'img/assembly/so101/22-ports.svg', parts: ['so102.bus_board', 'so102.usb_c'],
      cs: { t: 'Nainstalovat LeRobot', alt: 'Počítač připojený dvěma kabely USB ke dvěma řídicím deskám, L a F', cap: 'Každá ruka má vlastní desku a vlastní port. Schéma.',
        need: [['2×', 'Bus Servo Adapter'], ['2×', 'kabel USB-C'], ['', 'Python 3.12']],
        do: ['Spusťte příkazy níže. Druhý balíček přidá podporu SO-ARM 102.[4]', 'Příkaz <code>lerobot-find-port</code> vás vyzve k odpojení kabelu a vypíše port desky.', 'Zopakujte ho pro druhou desku a oba porty si zapište.'],
        code: `python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install 'lerobot[feetech,core_scripts]>=0.7,<0.8'
python -m pip install 'lerobot_robot_so_arm102[feetech]==0.1.0a4'
lerobot-find-port`.replace(/</g, '&lt;'),
        more: ['Verze, Windows a Linux', `<ul>
<li>Verze jsou podle návodu k pluginu z 18. 12. 2026. Plugin je alfa verze; funguje i s LeRobotem 0.6.1.[4] Sami jsme ho na skutečné ruce nezkoušeli.</li>
<li>Naše návody k SO-101 používají LeRobot 0.6.1. Pro SO-ARM 102 si založte samostatné prostředí.</li>
<li>Windows: <code>py -3.12 -m venv .venv</code> a <code>.venv\\Scripts\\activate</code>. V příkazech <code>pip</code> použijte dvojité uvozovky.</li>
<li>Port vypadá na Linuxu jako <code>/dev/ttyACM0</code>, na macOS <code>/dev/cu.usbmodem…</code>, na Windows <code>COM3</code>.</li>
</ul>`] },
      en: { t: 'Install LeRobot', alt: 'A computer connected by two USB cables to two driver boards, L and F', cap: 'Each arm has its own board and its own port. Diagram.',
        need: [['2×', 'Bus Servo Adapter'], ['2×', 'USB-C cable'], ['', 'Python 3.12']],
        do: ['Run the commands below. The second package adds support for the SO-ARM 102.[4]', '<code>lerobot-find-port</code> asks you to unplug the cable, then prints that board’s port.', 'Repeat it for the other board and write both ports down.'],
        code: `python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install 'lerobot[feetech,core_scripts]>=0.7,<0.8'
python -m pip install 'lerobot_robot_so_arm102[feetech]==0.1.0a4'
lerobot-find-port`.replace(/</g, '&lt;'),
        more: ['Versions, Windows and Linux', `<ul>
<li>The versions follow the plugin’s instructions of 18 Dec 2026. The plugin is an alpha release; it also works with LeRobot 0.6.1.[4] We haven’t tried it on a real arm.</li>
<li>Our SO-101 guides use LeRobot 0.6.1. Create a separate environment for the SO-ARM 102.</li>
<li>Windows: <code>py -3.12 -m venv .venv</code> and <code>.venv\\Scripts\\activate</code>. Use double quotes in the <code>pip</code> commands.</li>
<li>A port looks like <code>/dev/ttyACM0</code> on Linux, <code>/dev/cu.usbmodem…</code> on macOS and <code>COM3</code> on Windows.</li>
</ul>`] } },
    { id: 'ids', stage: 'e0', pic: 'img/assembly/so101/02-one-servo-1200.jpg',
      cs: { t: 'Zapsat ID do serv', alt: 'Jedno servo s ID 6 připojené kabelem k řídicí desce', cap: 'K desce patří vždy jen jedno servo. Obrázek je z našeho návodu k SO-101.',
        need: [['12×', 'servo'], ['1×', 'kabel serva'], ['2×', 'zdroj']],
        do: ['Na desce dejte obě propojky na kanál B.[5]', 'Spusťte příkaz pro follower, se svým portem a zdrojem 12 V.[4]', 'Připojte jen to servo, které skript žádá, a stiskněte Enter. Začíná se ID 6.', 'Totéž udělejte s leaderem a zdrojem 5 V.'],
        code: `lerobot-setup-motors --robot.type=so_arm102_follower --robot.port=/dev/ttyACM0
lerobot-setup-motors --teleop.type=so101_leader --teleop.port=/dev/ttyACM1`,
        warn: 'Než servo přepojíte, vytáhněte zdroj.',
        more: ['Jiný způsob: nástroj v prohlížeči', '<p>Autoři mají nástroje na nastavení ID a kalibraci i na webu <a href="https://lab.robonine.com">lab.robonine.com</a>.[1] Nezkoušeli jsme je.</p>'],
        fix: [['Skript servo nenajde.', 'Zkontrolujte zdroj, kabel USB, kabel serva a propojky na kanálu B.[5]'], ['Skript hlásí jiný model.', 'Na klouby followeru patří tři různé typy serv. Porovnejte servo s <a href="#label">tabulkou serv</a>.']],
        check: ['Serva 12 V jsou označená F, serva 7,4 V L.', 'Každé servo má svoje ID a štítek.', 'Oba porty máte zapsané.', 'Propojky obou desek jsou na kanálu B.'] },
      en: { t: 'Write the servo IDs', alt: 'A single servo with ID 6 connected to the driver board by one cable', cap: 'Only one servo is connected to the board at a time. The picture is from our SO-101 guide.',
        need: [['12×', 'servo'], ['1×', 'servo cable'], ['2×', 'power supply']],
        do: ['On the board set both jumpers to channel B.[5]', 'Run the command for the follower, with your port and the 12 V supply.[4]', 'Connect only the servo the script asks for and press Enter. It starts with ID 6.', 'Do the same for the leader with the 5 V supply.'],
        code: `lerobot-setup-motors --robot.type=so_arm102_follower --robot.port=/dev/ttyACM0
lerobot-setup-motors --teleop.type=so101_leader --teleop.port=/dev/ttyACM1`,
        warn: 'Unplug the power supply before you switch servos.',
        more: ['Another way: a browser tool', '<p>The authors also have tools for setting IDs and calibrating at <a href="https://lab.robonine.com">lab.robonine.com</a>.[1] We haven’t tried them.</p>'],
        fix: [['The script can’t find the servo.', 'Check the power supply, the USB cable, the servo cable and the jumpers on channel B.[5]'], ['The script reports a different model.', 'The follower uses three different servo types. Compare the servo with the <a href="#label">servo table</a>.']],
        check: ['The 12 V servos are marked F, the 7.4 V servos L.', 'Every servo has its ID and a label.', 'You have written both ports down.', 'The jumpers of both boards are on channel B.'] } },
    /* ---------- e1 ---------- */
    { id: 'rod-test', stage: 'e1', fig: '03-rod-test', parts: ['so102.gripper_rod'],
      cs: { t: 'Vyzkoušet vodicí tyče', alt: 'Zkušební destička se třemi otvory označenými 6.0, 6.1 a 6.2', cap: 'Otvory 6,0, 6,1 a 6,2 mm.',
        need: [['1×', 'tyč Ø6 mm'], ['', 'PETG-CF']],
        do: ['Z tyče uřízněte dva kusy po 125 mm a začistěte konce.', `Z PETG-CF vytiskněte <a href="${BLOB}models/stl/test/Gripper%20rods%20test%20plate%20D6.0-D6.2.STL">zkušební destičku</a>.`, 'Tyč zkoušejte od největšího otvoru k nejmenšímu.', 'Vyberte ten, kde jde hladce a má nejmenší vůli.[3] Jeho číslo si zapište.'],
        fix: [['Čelisti chapadla jdou ztuha.', 'Průměr tyčí se u dodavatelů liší. Autoři na to upozorňují hlavně u uhlíkových.[6]'], ['Nemáte tiskárnu.', 'Kolik stojí tisk na zakázku, ukazuje <a href="{root}plan/so102/">nákupní seznam</a>. Sami netiskneme.']] },
      en: { t: 'Test the guide rods', alt: 'Test plate with three holes marked 6.0, 6.1 and 6.2', cap: 'Holes of 6.0, 6.1 and 6.2 mm.',
        need: [['1×', 'Ø6 mm rod'], ['', 'PETG-CF']],
        do: ['Cut two 125 mm pieces from the rod and deburr the ends.', `Print the <a href="${BLOB}models/stl/test/Gripper%20rods%20test%20plate%20D6.0-D6.2.STL">test plate</a> in PETG-CF.`, 'Try the rod in the holes from the largest to the smallest.', 'Pick the one where it slides smoothly with the least play.[3] Write its number down.'],
        fix: [['The gripper jaws run tight.', 'Rod diameters vary between suppliers. The authors warn about carbon rods in particular.[6]'], ['No printer.', 'The <a href="{root}en/plan/so102/">shopping list</a> shows what a print service costs. We don’t print parts ourselves.']] } },
    { id: 'print-follower', stage: 'e1', fig: '04-print-follower', parts: ['so102.printed'],
      cs: { t: 'Vytisknout follower', alt: 'Díly ramene followeru rozložené na tiskové podložce ve sliceru, podpory jsou zelené', cap: 'Díly ramene v projektu autorů. Podpory jsou zelené.',
        need: [['400 g', 'PET-CF'], ['290 g', 'PETG-CF'], ['', 'kalená tryska']],
        do: [`Z PET-CF vytiskněte <a href="${M3MF}SO102.1.01_Follower_table_arm_links_PET-CF.3mf">díly ramene</a>.`, `Z PETG-CF vytiskněte chapadlo a základnu pro svůj otvor: <a href="${GRIP(0)}">6,0</a>, <a href="${GRIP(1)}">6,1</a> nebo <a href="${GRIP(2)}">6,2 mm</a>.`, 'Ozubenému kolu a hřebenům chapadla dejte výplň 100 %.[3]', 'Odstraňte podpory a vyčistěte otvory pro šrouby.'],
        more: ['Nastavení tisku', `<ul>
<li>Soubory 3MF otevřete jako projekt v Bambu Studiu, vyberte svou tiskárnu a filament a prohlédněte podpory. Projekty mají uložený profil Bambu Lab A1 s tryskou 0,4 mm.[3]</li>
<li>Vrstva 0,2 mm, 6 stěn, 6 vrstev nahoře i dole, výplň 30 %. Ramena asi 15,5 h, chapadlo a základna 14 h.[3]</li>
<li>Rozložení je pro podložku 256 × 256 mm. Jednotlivé díly se vejdou i na 180 × 180 mm, jen je rozdělte na víc podložek a zachovejte jejich natočení.[3]</li>
<li>Žíhání snížilo v testu autorů průhyb PET-CF17 po hodině při 65–70 °C z 3,4 na 0,3 mm, ale díl zkřehne. Díly, které mohou dostat náraz, nežíhejte.[3]</li>
</ul>`] },
      en: { t: 'Print the follower', alt: 'Follower arm parts laid out on a print bed in the slicer, supports in green', cap: 'The arm parts in the authors’ project. Supports are green.',
        need: [['400 g', 'PET-CF'], ['290 g', 'PETG-CF'], ['', 'hardened nozzle']],
        do: [`Print the <a href="${M3MF}SO102.1.01_Follower_table_arm_links_PET-CF.3mf">arm parts</a> in PET-CF.`, `Print the gripper and base for your hole size in PETG-CF: <a href="${GRIP(0)}">6.0</a>, <a href="${GRIP(1)}">6.1</a> or <a href="${GRIP(2)}">6.2 mm</a>.`, 'Give the gripper’s gear and gear racks 100% infill.[3]', 'Remove the supports and clean out the screw holes.'],
        more: ['Print settings', `<ul>
<li>Open the 3MF files as projects in Bambu Studio, pick your printer and filament and check the supports. The projects are saved with a Bambu Lab A1 profile and a 0.4 mm nozzle.[3]</li>
<li>0.2 mm layers, 6 walls, 6 top and bottom layers, 30% infill. About 15.5 h for the arm, 14 h for the gripper and base.[3]</li>
<li>The layouts are for a 256 × 256 mm bed. The individual parts fit 180 × 180 mm too; split them over more plates and keep their orientation.[3]</li>
<li>In the authors’ test, annealing cut the deflection of PET-CF17 after an hour at 65–70 °C from 3.4 to 0.3 mm, but it makes the part brittle. Don’t anneal parts that may take a knock.[3]</li>
</ul>`] } },
    { id: 'print-leader', stage: 'e1', fig: '05-print-leader',
      cs: { t: 'Vytisknout leader', alt: 'Dvě tiskové podložky s díly leaderu ve sliceru, podpory jsou zelené', cap: 'Celý leader na dvou podložkách.',
        need: [['460 g', 'PLA+']],
        do: [`Z PLA+ vytiskněte <a href="${M3MF}SO102.3.01_Leader_table_PLA%2B.3mf">projekt leaderu</a>.`, 'Výplň nechte nízkou, 15 %. Ruka má být lehká.[3]', 'Odstraňte podpory a vyčistěte otvory pro šrouby.', 'Díly followeru a leaderu držte zvlášť, vypadají podobně.'],
        more: ['Nastavení tisku', '<p>Vrstva 0,2 mm, 3 stěny, 5 vrstev nahoře a 4 dole, výplň gyroid 15 %, asi 23 h. Projekt má uložený filament Bambu PLA Basic, pro PLA+ ho ve sliceru změňte.[3]</p>'],
        check: ['Serva jdou do držáků bez násilí.', 'V otvorech pro šrouby nejsou zbytky podpor.', 'Víte, který otvor (6,0, 6,1 nebo 6,2 mm) sedí na vaše tyče, a máte pro něj vytištěné čelisti.'] },
      en: { t: 'Print the leader', alt: 'Two print plates with the leader’s parts in the slicer, supports in green', cap: 'The whole leader on two plates.',
        need: [['460 g', 'PLA+']],
        do: [`Print the <a href="${M3MF}SO102.3.01_Leader_table_PLA%2B.3mf">leader project</a> in PLA+.`, 'Keep the infill low, 15%. This arm should be light.[3]', 'Remove the supports and clean out the screw holes.', 'Keep the follower and leader parts apart, they look alike.'],
        more: ['Print settings', '<p>0.2 mm layers, 3 walls, 5 top and 4 bottom layers, 15% gyroid infill, about 23 h. The project is saved with Bambu PLA Basic; change it in the slicer for PLA+.[3]</p>'],
        check: ['The servos go into their holders without force.', 'There is no support material left in the screw holes.', 'You know which hole (6.0, 6.1 or 6.2 mm) fits your rods, and have printed the jaws for it.'] } },
    /* ---------- e2 ---------- */
    { id: 'horns', stage: 'e2', fig: '06-horns',
      cs: { t: 'Nasadit unašeče', alt: 'Vlevo servo s jedním unašečem a šroubem, vpravo servo s unašečem na obou stranách', cap: 'Vlevo servo 1, vpravo serva 2, 3 a 4.',
        need: [['7×', 'unašeč'], ['4×', 'M3×6 (balení serv)']],
        do: ['Na servo 1 dejte jeden unašeč a zajistěte ho šroubem M3×6.', 'Na serva 2, 3 a 4 dejte unašeč z obou stran.', 'Šroub M3×6 patří jen na hnanou stranu, kde je ozubená hřídel.', 'Serva 5 a 6 zatím nechte bez unašeče.[1]'],
        more: ['Než začnete skládat', '<p>Čtěte vždy dva kroky dopředu, než něco dotáhnete. Autoři přiznávají, že pořadí je na dvou místech nešikovné a k některým šroubům M2 se špatně dostává.[6]</p>'] },
      en: { t: 'Fit the servo horns', alt: 'On the left a servo with one horn and a screw, on the right a servo with a horn on both sides', cap: 'Servo 1 on the left, servos 2, 3 and 4 on the right.',
        need: [['7×', 'servo horn'], ['4×', 'M3×6 (servo pack)']],
        do: ['Put one horn on servo 1 and secure it with an M3×6 screw.', 'Put a horn on both sides of servos 2, 3 and 4.', 'The M3×6 screw only goes on the driven side, the one with the splined shaft.', 'Leave servos 5 and 6 without a horn for now.[1]'],
        more: ['Before you start assembling', '<p>Always read two steps ahead before you tighten anything. The authors admit that the order is awkward in two places and that some M2 screws are hard to reach.[6]</p>'] } },
    { id: 'holder', stage: 'e2', fig: '07-holder',
      cs: { t: 'Složit držák ramene', alt: 'Kulatá deska se přikládá k držáku serva, tři šrouby zepředu a tři matice zezadu', cap: 'První tři šrouby. Zbylé tři patří do volných otvorů.',
        need: [['1×', 'držák serva'], ['1×', 'horní deska'], ['6×', 'M3×16'], ['6×', 'matice M3']],
        do: ['Kulatou desku přiložte k držáku serva.', 'Prostrčte tři šrouby M3×16 a zajistěte je maticemi.', 'Přidejte zbylé tři šrouby s maticemi a teprve pak vše dotáhněte.[1]'] },
      en: { t: 'Assemble the shoulder holder', alt: 'A round plate goes onto the servo holder, three screws from the front and three nuts behind', cap: 'The first three screws. The other three go into the free holes.',
        need: [['1×', 'servo holder'], ['1×', 'top plate'], ['6×', 'M3×16'], ['6×', 'M3 nut']],
        do: ['Place the round plate on the servo holder.', 'Push three M3×16 screws through and secure them with nuts.', 'Add the other three screws with nuts, and only then tighten them all.[1]'] } },
    { id: 'servo-1', stage: 'e2', fig: '08-servo1',
      cs: { t: 'Vložit servo 1', alt: 'Servo 1 se zasouvá do držáku zespodu, čtyři šrouby shora', cap: 'Servo jde zespodu, šrouby shora.',
        need: [['1×', 'servo 1'], ['4×', 'M2×6']],
        do: ['Servo 1 zasuňte do držáku mezi obě ramena.', 'Unašeč musí být u kulaté desky.', 'Přišroubujte ho 4× M2×6 přes desku.[1]'] },
      en: { t: 'Put in servo 1', alt: 'Servo 1 slides into the holder from below, four screws from above', cap: 'The servo goes in from below, the screws from above.',
        need: [['1×', 'servo 1'], ['4×', 'M2×6']],
        do: ['Slide servo 1 into the holder between the two arms.', 'Its horn must face the round plate.', 'Fix it with 4× M2×6 through the plate.[1]'] } },
    { id: 'base', stage: 'e2', fig: '09-base', parts: ['so102.bearing'],
      cs: { t: 'Složit základnu s ložiskem', alt: 'Rozložená základna shora dolů: deska základny, ložisko, vnitřní kroužek a spodní kroužek', cap: 'Shora: základna, ložisko, vnitřní kroužek, spodní kroužek.',
        need: [['1×', 'základna'], ['1×', 'ložisko 6812'], ['1×', 'vnitřní kroužek'], ['1×', 'spodní kroužek'], ['6×', 'M3×16'], ['6×', 'matice M3']],
        do: ['Do ložiska vložte vnitřní kroužek s otvory.', 'Ložisko přiložte k základně a zakryjte ho spodním kroužkem.', 'Sešroubujte základnu a spodní kroužek, 6× M3×16 s maticemi.', 'Zkuste vnitřním kroužkem otočit. Musí jít hladce.[1]'] },
      en: { t: 'Assemble the base and bearing', alt: 'Exploded base from top to bottom: base plate, bearing, inner ring and bottom ring', cap: 'From the top: base, bearing, inner ring, bottom ring.',
        need: [['1×', 'base'], ['1×', '6812 bearing'], ['1×', 'inner ring'], ['1×', 'bottom ring'], ['6×', 'M3×16'], ['6×', 'M3 nut']],
        do: ['Put the inner ring, the one with the holes, into the bearing.', 'Place the bearing on the base and cover it with the bottom ring.', 'Screw the base and the bottom ring together, 6× M3×16 with nuts.', 'Try turning the inner ring. It must run smoothly.[1]'] } },
    { id: 'turn', stage: 'e2', fig: '10-turn',
      cs: { t: 'Připevnit základnu', alt: 'Základna se nasazuje na držák ramene, čtyři šrouby jdou středem, šest po obvodu jedním označeným otvorem', cap: 'Červený kruh: tímto otvorem dotáhnete všech šest šroubů.',
        need: [['1×', 'podložka základny'], ['4×', 'M3×10'], ['6×', 'M3×16'], ['6×', 'matice M3']],
        do: ['Základnu nasaďte na držák. Výstupky na obou dílech natočte podle detailu.', 'Podložku přišroubujte středem k unašeči serva 1, 4× M3×10.', 'Do označeného otvoru vložte M3×16 a zespodu dejte matici.', 'Otočte základnou k dalšímu otvoru a opakujte, celkem šestkrát.[1]'] },
      en: { t: 'Attach the base', alt: 'The base goes onto the shoulder holder, four screws through the centre, six around the edge through one marked hole', cap: 'Red circle: you tighten all six screws through this hole.',
        need: [['1×', 'base washer'], ['4×', 'M3×10'], ['6×', 'M3×16'], ['6×', 'M3 nut']],
        do: ['Place the base on the holder. Line up the tabs on both parts as in the detail.', 'Screw the washer to the horn of servo 1 through the centre, 4× M3×10.', 'Put an M3×16 through the marked hole and a nut on it from below.', 'Turn the base to the next hole and repeat, six times in all.[1]'] } },
    { id: 'middle', stage: 'e2', fig: '11-middle',
      cs: { t: 'Složit spodní rameno', alt: 'Serva 2 a 3 se vkládají mezi dvě bočnice, detaily ukazují zapojení kabelů u serva 3 a 2', cap: 'Červený je dlouhý kabel, žluté jsou krátké.',
        need: [['1×', 'servo 2'], ['1×', 'servo 3'], ['2×', 'bočnice'], ['2×', 'krátký kabel'], ['1×', 'dlouhý kabel'], ['16×', 'M2×6']],
        do: ['Serva 2 a 3 propojte krátkým kabelem.', 'Druhý krátký kabel zapojte do serva 2, dlouhý do serva 3.', 'Serva vložte do bočnice. Otvor označený šipkou je u serva 3.', 'Přiložte druhou bočnici a obě přišroubujte, 8× M2×6 z každé strany.[1]'],
        warn: 'Než díl zavřete, zkontrolujte, že kabely nejsou skřípnuté.' },
      en: { t: 'Assemble the lower arm', alt: 'Servos 2 and 3 go between two side plates, the details show the cables at servos 3 and 2', cap: 'The long cable is red, the short ones are yellow.',
        need: [['1×', 'servo 2'], ['1×', 'servo 3'], ['2×', 'side plate'], ['2×', 'short cable'], ['1×', 'long cable'], ['16×', 'M2×6']],
        do: ['Connect servos 2 and 3 with a short cable.', 'Plug the other short cable into servo 2 and the long one into servo 3.', 'Put the servos into a side plate. The hole marked by the arrow is at servo 3.', 'Add the other side plate and fix both, 8× M2×6 on each side.[1]'],
        warn: 'Before you close the part, check that no cable is pinched.' } },
    { id: 'upper-right', stage: 'e2', fig: '12-upper-right',
      cs: { t: 'Vložit servo 4', alt: 'Servo 4 v pravém dílu předloktí, čtyři šrouby a krátký kabel', cap: 'Krátký kabel vede dál k servu 5.',
        need: [['1×', 'servo 4'], ['1×', 'pravé předloktí'], ['1×', 'krátký kabel'], ['4×', 'M2×6']],
        do: ['Do serva 4 zapojte krátký kabel podle detailu.', 'Servo vložte do pravého dílu předloktí.', 'Přišroubujte ho 4× M2×6.[1]'] },
      en: { t: 'Put in servo 4', alt: 'Servo 4 in the right half of the forearm, four screws and a short cable', cap: 'The short cable goes on to servo 5.',
        need: [['1×', 'servo 4'], ['1×', 'right forearm half'], ['1×', 'short cable'], ['4×', 'M2×6']],
        do: ['Plug the short cable into servo 4 as in the detail.', 'Put the servo into the right half of the forearm.', 'Fix it with 4× M2×6.[1]'] } },
    { id: 'upper-left', stage: 'e2', fig: '13-upper-left',
      cs: { t: 'Spojit rameno a předloktí', alt: 'Pravé předloktí se servem 4, spodní rameno s červeným kabelem a levé předloktí se spojují šrouby', cap: 'Šipky !!! ukazují otvory, které musí být na stejné straně.',
        need: [['1×', 'levé předloktí'], ['4×', 'M2×6'], ['8×', 'M3×10']],
        do: ['Rameno natočte tak, aby otvory označené !!! byly na stejné straně.', 'Dlouhý kabel ze serva 3 položte po rameni a zapojte do serva 4.', 'Obě poloviny předloktí přišroubujte k unašečům serva 3, 4× M3×10 z každé strany.', 'Levou polovinu připevněte k servu 4, 4× M2×6.[1]'],
        warn: 'Kabel musí mít rezervu i při úplně ohnutém lokti.' },
      en: { t: 'Join the arm and forearm', alt: 'The right forearm half with servo 4, the lower arm with a red cable and the left forearm half are screwed together', cap: 'The !!! arrows show the holes that must be on the same side.',
        need: [['1×', 'left forearm half'], ['4×', 'M2×6'], ['8×', 'M3×10']],
        do: ['Turn the arm so that the holes marked !!! are on the same side.', 'Lay the long cable from servo 3 along the arm and plug it into servo 4.', 'Fix both forearm halves to the horns of servo 3, 4× M3×10 on each side.', 'Fix the left half to servo 4 with 4× M2×6.[1]'],
        warn: 'The cable must have some slack even with the elbow fully bent.' } },
    { id: 'wrist', stage: 'e2', fig: '14-wrist',
      cs: { t: 'Složit zápěstí', alt: 'Servo 5 se zasouvá do držáku zápěstí, po dvou šroubech z každé strany, vpředu unašeč', cap: 'Servo jde do držáku ve směru šipky.',
        need: [['1×', 'servo 5'], ['1×', 'držák zápěstí'], ['1×', 'unašeč'], ['4×', '2×6 (balení serv)'], ['1×', 'M3×6 (balení serv)']],
        do: ['Servo 5 zasuňte do držáku zápěstí.', 'Přišroubujte ho samořeznými šrouby 2×6, dvěma z každé strany.', 'Nasaďte unašeč a zajistěte ho šroubem M3×6.[1]'] },
      en: { t: 'Assemble the wrist', alt: 'Servo 5 slides into the wrist holder, two screws on each side, a horn at the front', cap: 'The servo goes into the holder in the direction of the arrow.',
        need: [['1×', 'servo 5'], ['1×', 'wrist holder'], ['1×', 'servo horn'], ['4×', '2×6 (servo pack)'], ['1×', 'M3×6 (servo pack)']],
        do: ['Slide servo 5 into the wrist holder.', 'Fix it with 2×6 self-tapping screws, two on each side.', 'Fit the horn and secure it with an M3×6 screw.[1]'] } },
    { id: 'wrist-on', stage: 'e2', fig: '15-wrist-on',
      cs: { t: 'Připevnit zápěstí', alt: 'Zápěstí se nasazuje na servo 4 na konci předloktí, čtyři šrouby z každé strany, detail kabelů u serva 5', cap: 'V servu 5 jsou dva kabely: od serva 4 a nový k servu 6.',
        need: [['1×', 'krátký kabel'], ['8×', 'M3×10']],
        do: ['Do serva 5 zapojte kabel od serva 4.', 'Vedle něj zapojte nový krátký kabel. Povede k servu 6.', 'Zápěstí nasaďte na unašeče serva 4.', 'Přišroubujte ho 4× M3×10 z každé strany.[1]'] },
      en: { t: 'Attach the wrist', alt: 'The wrist goes onto servo 4 at the end of the forearm, four screws on each side, with a detail of the cables at servo 5', cap: 'Servo 5 takes two cables: the one from servo 4 and a new one to servo 6.',
        need: [['1×', 'short cable'], ['8×', 'M3×10']],
        do: ['Plug the cable from servo 4 into servo 5.', 'Plug the new short cable in next to it. It will go to servo 6.', 'Place the wrist on the horns of servo 4.', 'Fix it with 4× M3×10 on each side.[1]'] } },
    { id: 'arm-on', stage: 'e2', fig: '16-arm-on',
      cs: { t: 'Nasadit ruku na základnu', alt: 'Složená ruka se spouští shora mezi ramena základny, čtyři šrouby z každé strany', cap: 'Ruka jde shora, šrouby z obou stran.',
        need: [['8×', 'M3×10']],
        do: ['Volný kabel ze serva 2 zapojte do serva 1, dokud se k němu dostanete (naše poznámka).', 'Ruku spusťte mezi ramena základny.', 'Přišroubujte ji k unašečům serva 2, 4× M3×10 z každé strany.[1]', 'Pohněte kloubem rukou. Kabel se nesmí nikde skřípnout.'],
        fix: [['Kabel mezi základnou a ramenem je krátký.', 'Autoři na délku kabelů v tomto místě výslovně upozorňují. Kusovník radí dát dlouhý kabel mezi serva 1 a 2, příručka ho kreslí mezi desku a servo 1.[2,6] Použijte ho tam, kde krátký nestačí.']] },
      en: { t: 'Put the arm on the base', alt: 'The assembled arm is lowered between the uprights of the base, four screws on each side', cap: 'The arm goes in from above, the screws from both sides.',
        need: [['8×', 'M3×10']],
        do: ['Plug the free cable from servo 2 into servo 1 while you can still reach it (our note).', 'Lower the arm between the uprights of the base.', 'Fix it to the horns of servo 2, 4× M3×10 on each side.[1]', 'Move the joint by hand. The cable must not get pinched.'],
        fix: [['The cable between the base and shoulder is short.', 'The authors warn about cable length at this very spot. The bill of materials puts a long cable between servos 1 and 2, the booklet draws it between the board and servo 1.[2,6] Use it where the short one doesn’t reach.']] } },
    { id: 'board', stage: 'e2', fig: '17-board',
      cs: { t: 'Vložit řídicí desku do krabičky', alt: 'Deska Bus Servo Adapter se přikládá k tištěné krabičce, čtyři šrouby a čtyři matice', cap: 'Šrouby jdou přes desku, matice zvenku krabičky.',
        need: [['1×', 'krabička'], ['1×', 'Bus Servo Adapter'], ['4×', 'M2×8'], ['4×', 'matice M2']],
        do: ['Zkontrolujte, že obě propojky jsou na kanálu B. Později se k nim hůř dostanete.', 'Desku vložte do krabičky konektory k otvorům.', 'Přišroubujte ji 4× M2×8 s maticemi.[1]'] },
      en: { t: 'Put the board in its case', alt: 'The Bus Servo Adapter goes into the printed case, four screws and four nuts', cap: 'The screws go through the board, the nuts sit outside the case.',
        need: [['1×', 'board case'], ['1×', 'Bus Servo Adapter'], ['4×', 'M2×8'], ['4×', 'M2 nut']],
        do: ['Check that both jumpers are on channel B. They are harder to reach later.', 'Put the board into the case with its connectors facing the openings.', 'Fix it with 4× M2×8 and nuts.[1]'] } },
    { id: 'cable', stage: 'e2', fig: '18-cable',
      cs: { t: 'Připojit desku k servu 1', alt: 'Krabička s deskou na základně, červený kabel vede z desky do serva 1, žluté víčko se zaklapne', cap: 'Červený kabel vede z desky do serva 1.',
        need: [['1×', 'dlouhý kabel'], ['1×', 'víčko krabičky']],
        do: ['Krabičku nasaďte na základnu.', 'Dlouhý kabel zapojte do desky a do volné zdířky serva 1.', 'Otočte základnou na obě strany. Kabel se nesmí napnout.', 'Zavřete víčko.[1]'],
        more: ['Pořadí kabelů', '<p>Deska, servo 1, 2, 3, 4, 5, 6. Každé servo má dvě stejné zdířky: jednou kabel přichází, druhou pokračuje. U serva 6 zůstane jedna volná.</p>'] },
      en: { t: 'Connect the board to servo 1', alt: 'The board case on the base, a red cable runs from the board to servo 1, the yellow lid clicks on', cap: 'The red cable runs from the board to servo 1.',
        need: [['1×', 'long cable'], ['1×', 'case lid']],
        do: ['Fit the case onto the base.', 'Plug the long cable into the board and into the free socket of servo 1.', 'Turn the base both ways. The cable must not go tight.', 'Close the lid.[1]'],
        more: ['Order of the cables', '<p>Board, servo 1, 2, 3, 4, 5, 6. Every servo has two identical sockets: the cable comes in through one and carries on from the other. One socket on servo 6 stays free.</p>'] } },
    { id: 'camera-holder', stage: 'e2', fig: '19-camera-holder',
      cs: { t: 'Připevnit držák kamery', alt: 'Držák kamery se přikládá k unašeči serva 5 na konci ruky, pět šroubů', cap: 'Držák patří na unašeč serva 5.',
        need: [['1×', 'držák kamery'], ['5×', 'M3×10']],
        do: ['Volný kabel ze serva 5 provlečte držákem.', 'Držák přiložte k unašeči serva 5.', 'Přišroubujte ho 5× M3×10.[1]'] },
      en: { t: 'Attach the camera holder', alt: 'The camera holder goes onto the horn of servo 5 at the end of the arm, five screws', cap: 'The holder goes on the horn of servo 5.',
        need: [['1×', 'camera holder'], ['5×', 'M3×10']],
        do: ['Pass the free cable from servo 5 through the holder.', 'Place the holder on the horn of servo 5.', 'Fix it with 5× M3×10.[1]'] } },
    { id: 'gear', stage: 'e2', fig: '20-gear',
      cs: { t: 'Chapadlo: ozubené kolo', alt: 'Ozubené kolo se spojuje s unašečem čtyřmi stavěcími šrouby, pod tím se nasazuje na servo 6', cap: 'Nahoře kolo a unašeč, dole hotové kolo na servu 6.',
        need: [['1×', 'ozubené kolo'], ['1×', 'servo 6'], ['1×', 'unašeč'], ['4×', 'stavěcí šroub M3×4'], ['1×', 'M3×6 (balení serv)']],
        do: ['Kolo přiložte k unašeči.', 'Spojte je 4× M3×4. Dotahujte ze strany unašeče, ať mezi nimi nezůstane mezera.', 'Kolo nasaďte na servo 6 a zajistěte šroubem M3×6.[1]'] },
      en: { t: 'Gripper: the gear', alt: 'The gear is joined to a servo horn with four set screws, below it goes onto servo 6', cap: 'Gear and horn at the top, the finished gear on servo 6 below.',
        need: [['1×', 'gear'], ['1×', 'servo 6'], ['1×', 'servo horn'], ['4×', 'M3×4 set screw'], ['1×', 'M3×6 (servo pack)']],
        do: ['Place the gear on the horn.', 'Join them with 4× M3×4. Tighten from the horn side so that no gap stays between them.', 'Fit the gear on servo 6 and secure it with an M3×6 screw.[1]'] } },
    { id: 'jaws', stage: 'e2', fig: '21-jaws',
      cs: { t: 'Chapadlo: čelisti', alt: 'Ozubený hřeben se zasouvá do čelisti a zajišťuje ho malý tištěný kolík', cap: 'Kolík drží hřeben v čelisti. Složte dvě.',
        need: [['2×', 'čelist'], ['2×', 'ozubený hřeben'], ['2×', 'tištěný kolík']],
        do: ['Hřeben zasuňte do čelisti.', 'Zajistěte ho kolíkem.', 'Totéž udělejte s druhou čelistí.[1]'] },
      en: { t: 'Gripper: the jaws', alt: 'A gear rack slides into a jaw and a small printed pin locks it', cap: 'The pin holds the rack in the jaw. Make two.',
        need: [['2×', 'jaw'], ['2×', 'gear rack'], ['2×', 'printed pin']],
        do: ['Slide the rack into the jaw.', 'Lock it with the pin.', 'Do the same with the other jaw.[1]'] } },
    { id: 'rods', stage: 'e2', fig: '22-rods',
      cs: { t: 'Chapadlo: vodicí tyče', alt: 'Obě čelisti spojené dvěma žlutými tyčemi, hřebeny míří proti sobě', cap: 'Hřebeny míří proti sobě, jeden nahoře a druhý dole.',
        need: [['2×', 'tyč Ø6 × 125 mm']],
        do: ['Čelisti postavte proti sobě.', 'Do obou zasuňte dvě tyče.', 'Čelistmi posuňte po celé délce. Musí jít volně, bez zadrhávání.[1]'],
        fix: [['Čelisti drhnou.', 'Zkontrolujte, že na koncích tyčí nejsou otřepy. Když to nepomůže, vytiskněte čelisti s větším otvorem, viz <a href="#rod-test">zkouška tyčí</a>.']] },
      en: { t: 'Gripper: the guide rods', alt: 'Both jaws joined by two yellow rods, the racks point towards each other', cap: 'The racks point towards each other, one above and one below.',
        need: [['2×', 'Ø6 × 125 mm rod']],
        do: ['Set the jaws facing each other.', 'Slide two rods into both.', 'Move the jaws along the whole length. They must slide freely, without binding.[1]'],
        fix: [['The jaws bind.', 'Check the rod ends for burrs. If that doesn’t help, print the jaws with a larger hole, see the <a href="#rod-test">rod test</a>.']] } },
    { id: 'frame', stage: 'e2', fig: '23-frame', parts: ['so102.gripper_bearing'],
      cs: { t: 'Chapadlo: rám', alt: 'Rám chapadla se dvěma ložisky, dvěma podložkami a dvěma šrouby', cap: 'Na každý čep patří ložisko a podložka.',
        need: [['1×', 'rám'], ['2×', 'ložisko MF106'], ['2×', 'tištěná podložka'], ['2×', 'M3×10']],
        do: ['Ložiska nasaďte na oba čepy rámu.', 'Na každé dejte podložku.', 'Zajistěte je šrouby M3×10. Ložiska se musí volně točit.[1]'] },
      en: { t: 'Gripper: the frame', alt: 'The gripper frame with two bearings, two washers and two screws', cap: 'Each post takes a bearing and a washer.',
        need: [['1×', 'frame'], ['2×', 'MF106 bearing'], ['2×', 'printed washer'], ['2×', 'M3×10']],
        do: ['Put the bearings on the two posts of the frame.', 'Add a washer to each.', 'Secure them with M3×10 screws. The bearings must turn freely.[1]'] } },
    { id: 'click', stage: 'e2', fig: '24-click',
      cs: { t: 'Chapadlo: zacvaknout tyče', alt: 'Tyče s čelistmi se zacvakávají do rohů rámu, místa jsou označená Click', cap: 'Tyče zacvaknou do rohů rámu.',
        need: [],
        do: ['Tyče s čelistmi přiložte k rámu.', 'Zatlačte, až na obou stranách zacvaknou.', 'Čelistmi znovu posuňte tam a zpět.[1]'] },
      en: { t: 'Gripper: click the rods in', alt: 'The rods with the jaws click into the corners of the frame, the spots are marked Click', cap: 'The rods click into the corners of the frame.',
        need: [],
        do: ['Place the rods with the jaws against the frame.', 'Push until they click in on both sides.', 'Slide the jaws back and forth again.[1]'] } },
    { id: 'servo-6', stage: 'e2', fig: '25-servo6',
      cs: { t: 'Chapadlo: vložit servo 6', alt: 'Čelisti roztažené do krajních poloh (1), pak se do rámu vkládá servo 6 s ozubeným kolem (2)', cap: 'Nejdřív čelisti od sebe (1), potom servo (2).',
        need: [['3×', '2×6 (balení serv)']],
        do: ['Servo 6 nastavte do jeho minimální polohy.', 'Obě čelisti roztáhněte až na doraz.', 'Vložte servo tak, aby kolo zapadlo do obou hřebenů.', 'Přišroubujte ho 3× 2×6.[1]'],
        more: ['Proč minimální poloha', '<p>Jen tak se chapadlo úplně zavře a otevře na celých 85 mm.[1] Jak servo do minima dostat, příručka nepopisuje. Naše poznámka: samotné servo připojte k desce a polohu nastavte v nástroji pro serva Feetech nebo na <a href="https://lab.robonine.com">lab.robonine.com</a>.</p>'],
        fix: [['Chapadlo se úplně nezavře nebo neotevře.', 'Kolo zapadlo o několik zubů vedle. Servo vyjměte, čelisti roztáhněte na doraz a vložte ho znovu.']] },
      en: { t: 'Gripper: put in servo 6', alt: 'The jaws pushed out to their stops (1), then servo 6 with its gear goes into the frame (2)', cap: 'First the jaws apart (1), then the servo (2).',
        need: [['3×', '2×6 (servo pack)']],
        do: ['Set servo 6 to its minimum position.', 'Push both jaws out to their stops.', 'Put the servo in so that the gear meshes with both racks.', 'Fix it with 3× 2×6.[1]'],
        more: ['Why the minimum position', '<p>Only then does the gripper close fully and open to the full 85 mm.[1] The booklet doesn’t say how to get the servo there. Our note: connect the servo on its own to the board and set the position with a Feetech servo tool or at <a href="https://lab.robonine.com">lab.robonine.com</a>.</p>'],
        fix: [['The gripper doesn’t close or open fully.', 'The gear meshed a few teeth off. Take the servo out, push the jaws to their stops and put it in again.']] } },
    { id: 'gripper', stage: 'e2', fig: '26-gripper-on',
      cs: { t: 'Připevnit chapadlo', alt: 'Chapadlo se šroubuje na držák kamery ve dvou natočeních zápěstí, šroubovák je červený', cap: 'Zápěstí natočte tak, abyste se ke šroubům dostali.',
        need: [['4×', '2×6 (balení serv)']],
        do: ['Kabel ze serva 5 zapojte do serva 6.', 'Chapadlo přiložte k držáku kamery.', 'Přišroubujte ho 4× 2×6. Kvůli přístupu zápěstí mezi šrouby pootočte.[1]'] },
      en: { t: 'Attach the gripper', alt: 'The gripper is screwed to the camera holder with the wrist turned two ways, the screwdriver is red', cap: 'Turn the wrist so that you can reach the screws.',
        need: [['4×', '2×6 (servo pack)']],
        do: ['Plug the cable from servo 5 into servo 6.', 'Place the gripper on the camera holder.', 'Fix it with 4× 2×6. Turn the wrist between screws to reach them.[1]'] } },
    { id: 'camera', stage: 'e2', fig: '27-camera', parts: ['so102.camera'],
      cs: { t: 'Připevnit kameru', alt: 'Kamera s rámečkem na držáku nad chapadlem, čtyři šrouby s maticemi, kabel vede po ruce pod sponou', cap: 'Kabel kamery vede po předloktí pod sponou.',
        need: [['1×', 'kamera USB'], ['1×', 'rámeček'], ['1×', 'spona kabelu'], ['4×', 'M2×8'], ['4×', 'matice M2']],
        do: ['Mezi kameru a držák vložte rámeček.', 'Přišroubujte kameru 4× M2×8 s maticemi.', 'Kabel veďte po předloktí a zajistěte sponou.', 'Nechte mu rezervu na otočení zápěstí.[1]'],
        fix: [['Otvory kamery nesedí.', 'Autoři použili modul s čipem OV2735 a radí porovnat rozměry modulu s držákem.[2] Bez kamery ruka funguje také, teleoperace ji nepotřebuje.']],
        check: ['Každý kloub projde rukou z dorazu na doraz a nic neskřípne kabel.', 'Kabely vedou: deska, 1, 2, 3, 4, 5, 6.', 'Chapadlo se zavírá a otevírá bez zadrhávání.', 'Na follower padlo 28× M2×6, 8× M2×8, 35× M3×10 a 18× M3×16.'] },
      en: { t: 'Attach the camera', alt: 'The camera with its spacer on the holder above the gripper, four screws with nuts, the cable runs along the arm under a clip', cap: 'The camera cable runs along the forearm under the clip.',
        need: [['1×', 'USB camera'], ['1×', 'spacer'], ['1×', 'cable clip'], ['4×', 'M2×8'], ['4×', 'M2 nut']],
        do: ['Put the spacer between the camera and the holder.', 'Fix the camera with 4× M2×8 and nuts.', 'Run the cable along the forearm and secure it with the clip.', 'Leave some slack for the wrist to turn.[1]'],
        fix: [['The camera’s holes don’t line up.', 'The authors used an OV2735 module and suggest comparing the module’s dimensions with the holder.[2] The arm works without a camera too; teleoperation doesn’t need one.']],
        check: ['Every joint moves by hand from stop to stop without pinching a cable.', 'The cables run: board, 1, 2, 3, 4, 5, 6.', 'The gripper closes and opens without binding.', 'The follower took 28× M2×6, 8× M2×8, 35× M3×10 and 18× M3×16.'] } },
    /* ---------- e3 ---------- */
    { id: 'leader-horns', stage: 'e3', fig: '28-horns-leader', parts: ['so102.oring'],
      cs: { t: 'Unašeče s O-kroužkem', alt: 'O-kroužek, unašeč a servo 1 vlevo, vpravo servo s unašeči na obou stranách', cap: 'O-kroužek patří mezi servo a unašeč.',
        need: [['7×', 'unašeč'], ['4×', 'O-kroužek 8×2'], ['4×', 'M3×6 (balení serv)']],
        do: ['Na unašeč pro hnanou stranu serv 1 až 4 navlékněte O-kroužek.', 'Unašeč nasaďte na servo a zajistěte šroubem M3×6.', 'Na serva 2, 3 a 4 přidejte druhý unašeč z opačné strany, bez kroužku a bez šroubu.', 'Servům 5 a 6 dáte kroužek později.[1]'],
        warn: 'Kroužek se nesmí zaseknout mezi tělem serva a unašečem.',
        more: ['Stavíte jen follower?', '<p>Tuto etapu přeskočte. Follower SO-ARM 102 funguje i s leaderem SO-101, v LeRobotu má stejný typ <code>so101_leader</code>.[4]</p>', 'follower-only'],
        fix: [['Klouby leaderu mají vůli.', 'Právě proto tam jsou O-kroužky.[6] Zkontrolujte, že na žádném servu nechybí.']] },
      en: { t: 'Horns with O-rings', alt: 'An O-ring, a horn and servo 1 on the left, a servo with horns on both sides on the right', cap: 'The O-ring goes between the servo and the horn.',
        need: [['7×', 'servo horn'], ['4×', '8×2 O-ring'], ['4×', 'M3×6 (servo pack)']],
        do: ['Put an O-ring on the horn for the driven side of servos 1 to 4.', 'Fit the horn on the servo and secure it with an M3×6 screw.', 'On servos 2, 3 and 4 add a second horn on the other side, without a ring or a screw.', 'Servos 5 and 6 get their rings later.[1]'],
        warn: 'The ring must not jam between the servo body and the horn.',
        more: ['Building only a follower?', '<p>Skip this stage. The SO-ARM 102 follower also works with an SO-101 leader; LeRobot uses the same type for it, <code>so101_leader</code>.[4]</p>', 'follower-only'],
        fix: [['The leader’s joints feel loose.', 'That is what the O-rings are for.[6] Check that none of the servos is missing one.']] } },
    { id: 'leader-body', stage: 'e3', fig: '29-leader',
      cs: { t: 'Složit tělo leaderu', alt: 'Hotový leader SO-ARM 102 s rukojetí a spouští, vizualizace', cap: 'Hotový leader. Rukojeť a spoušť přidáte v dalších dvou krocích.',
        need: [['28×', 'M3×10'], ['18×', 'M3×16'], ['18×', 'matice M3'], ['4×', 'M2×8'], ['4×', 'matice M2'], ['32×', '2×6 (balení serv)'], ['1×', 'M3×6 (balení serv)'], ['1×', 'O-kroužek 8×2']],
        do: ['Zopakujte kroky od <a href="#holder">Složit držák ramene</a> po <a href="#cable">Připojit desku k servu 1</a>, s díly z PLA+ a servy L.', 'Místo M2×6 použijte všude samořezné šrouby 2×6 z balení serv.[1]', 'V kroku <a href="#wrist">Složit zápěstí</a> dejte pod unašeč serva 5 O-kroužek.', 'Držák kamery a chapadlo vynechte.'],
        more: ['Proč jiné šrouby', '<p>Tabulka v textovém návodu autorů uvádí M2×6 pro obě ruce. Příručka v0.11 ale na stránkách leaderu kreslí 2×6 z balení serv a jen tak souhlasí kusovník: 28× M2×6 a 48× 2×6 na pár.[1,2] Držíme se proto příručky.</p>'],
        fix: [['Sbalené šrouby 2×6 nestačí.', 'Na pár jich je potřeba 48. Kolik jich je v balení vašich serv, jsme neověřili. Spočítejte je, než začnete.']] },
      en: { t: 'Build the leader’s body', alt: 'The finished SO-ARM 102 leader with its handle and trigger, a render', cap: 'The finished leader. You add the handle and trigger in the next two steps.',
        need: [['28×', 'M3×10'], ['18×', 'M3×16'], ['18×', 'M3 nut'], ['4×', 'M2×8'], ['4×', 'M2 nut'], ['32×', '2×6 (servo pack)'], ['1×', 'M3×6 (servo pack)'], ['1×', '8×2 O-ring']],
        do: ['Repeat the steps from <a href="#holder">Assemble the shoulder holder</a> to <a href="#cable">Connect the board to servo 1</a>, with the PLA+ parts and the L servos.', 'Use the 2×6 self-tapping screws from the servo packs wherever it says M2×6.[1]', 'In <a href="#wrist">Assemble the wrist</a> put an O-ring under the horn of servo 5.', 'Leave out the camera holder and the gripper.'],
        more: ['Why different screws', '<p>The table in the authors’ text guide lists M2×6 for both arms. The leader pages of booklet v0.11 show 2×6 screws from the servo pack, and only that matches the bill of materials: 28× M2×6 and 48× 2×6 per pair.[1,2] So we follow the booklet.</p>'],
        fix: [['There aren’t enough 2×6 screws.', 'A pair needs 48. We haven’t checked how many come with your servos. Count them before you start.']] } },
    { id: 'handle', stage: 'e3', fig: '30-handle',
      cs: { t: 'Připevnit rukojeť', alt: 'Držák rukojeti se šroubuje na servo 5, rukojeť se nasazuje shora, na předloktí je spona kabelu', cap: 'Držák jde na servo 5, rukojeť shora na držák.',
        need: [['1×', 'držák rukojeti'], ['1×', 'rukojeť'], ['1×', 'tištěná podložka'], ['1×', 'spona kabelu'], ['4×', 'M3×6 (balení serv)'], ['1×', 'M3×10'], ['1×', '2×6 (balení serv)']],
        do: ['Držák přišroubujte k unašeči serva 5, 4× M3×6.', 'Z druhé strany přidejte podložku a M3×10.', 'Rukojeť nasaďte shora a zajistěte šroubem 2×6.', 'Na předloktí připněte sponu kabelu.[1]'] },
      en: { t: 'Attach the handle', alt: 'The handle mount is screwed to servo 5, the handle goes on from above, a cable clip sits on the forearm', cap: 'The mount goes on servo 5, the handle onto the mount from above.',
        need: [['1×', 'handle mount'], ['1×', 'handle'], ['1×', 'printed washer'], ['1×', 'cable clip'], ['4×', 'M3×6 (servo pack)'], ['1×', 'M3×10'], ['1×', '2×6 (servo pack)']],
        do: ['Screw the mount to the horn of servo 5, 4× M3×6.', 'Add the washer and the M3×10 from the other side.', 'Fit the handle from above and secure it with a 2×6 screw.', 'Snap the cable clip onto the forearm.[1]'] } },
    { id: 'trigger', stage: 'e3', fig: '31-trigger',
      cs: { t: 'Připevnit spoušť', alt: 'Servo 6 se zasouvá do držáku rukojeti zespodu, na něj O-kroužek, unašeč a spoušť, detail kabelu u serva 6', cap: 'Pořadí na hřídeli: O-kroužek, unašeč, spoušť.',
        need: [['1×', 'servo 6'], ['1×', 'spoušť'], ['1×', 'unašeč'], ['1×', 'O-kroužek 8×2'], ['4×', '2×6 (balení serv)'], ['5×', 'M3×6 (balení serv)']],
        do: ['Kabel ze serva 5 zapojte do serva 6 podle detailu.', 'Servo zasuňte zespodu do držáku a přišroubujte 4× 2×6.', 'Nasaďte O-kroužek a unašeč, zajistěte ho 1× M3×6.', 'Na unašeč přišroubujte spoušť, 4× M3×6.[1]'],
        check: ['Pod unašečem každého ze šesti serv je O-kroužek.', 'Všechna serva leaderu jsou na 7,4 V a označená L.', 'Každý kloub jde rukou lehce, spoušť se vrací volně.', 'Na leader padlo 4× M2×8, 29× M3×10, 18× M3×16 a 37 samořezných šroubů 2×6.'] },
      en: { t: 'Attach the trigger', alt: 'Servo 6 slides into the handle mount from below, with an O-ring, a horn and the trigger on it, and a detail of the cable at servo 6', cap: 'Order on the shaft: O-ring, horn, trigger.',
        need: [['1×', 'servo 6'], ['1×', 'trigger'], ['1×', 'servo horn'], ['1×', '8×2 O-ring'], ['4×', '2×6 (servo pack)'], ['5×', 'M3×6 (servo pack)']],
        do: ['Plug the cable from servo 5 into servo 6 as in the detail.', 'Slide the servo into the mount from below and fix it with 4× 2×6.', 'Fit the O-ring and the horn, secure it with 1× M3×6.', 'Screw the trigger to the horn, 4× M3×6.[1]'],
        check: ['There is an O-ring under the horn of each of the six servos.', 'All the leader’s servos are 7.4 V and marked L.', 'Every joint moves easily by hand and nothing blocks the trigger.', 'The leader took 4× M2×8, 29× M3×10, 18× M3×16 and 37 self-tapping 2×6 screws.'] } },
    /* ---------- e4 ---------- */
    { id: 'power', stage: 'e4', pic: 'img/assembly/so101/23-power.svg', parts: ['so102.psu_12v', 'so102.psu_5v', 'so102.clamps'],
      cs: { t: 'Upevnit a zapojit ruce', alt: 'Schéma řídicí desky: zdroj vede do napájecí zdířky, počítač do USB a kabel serv ke kloubu 1', cap: 'Schéma. Skutečné rozložení desky se liší.',
        key: ['zdroj', 'USB k počítači', 'kabel k servu 1', 'propojky na B'],
        need: [['4×', 'svěrka'], ['1×', 'zdroj 12 V'], ['1×', 'zdroj 5 V'], ['2×', 'kabel USB-C']],
        do: ['Každou základnu upevněte ke stolu dvěma svěrkami.', 'Zdroj 12 V zapojte do followeru, zdroj 5 V do leaderu.[1]', 'Obě desky připojte k počítači kabelem USB.', 'Zdroj followeru si nechte na dosah, abyste ho mohli hned vytáhnout.'],
        warn: 'Zdroje mají stejný konektor. Před zapojením zkontrolujte štítek L nebo F.',
        more: ['Jak silné zdroje', '<p>Follower: 12 V, aspoň 5 A. Při 300 g v chapadle autoři naměřili špičku 3,3 A. Leader: 5 V, aspoň 2 A. Oba s konektorem 5,5 × 2,1 mm.[2]</p>'] },
      en: { t: 'Clamp and connect the arms', alt: 'Diagram of the driver board: the supply goes to the power jack, the computer to USB and the servo cable to joint 1', cap: 'Diagram. The layout of your board will differ.',
        key: ['power supply', 'USB to the computer', 'cable to servo 1', 'jumpers on B'],
        need: [['4×', 'clamp'], ['1×', '12 V supply'], ['1×', '5 V supply'], ['2×', 'USB-C cable']],
        do: ['Fix each base to the table with two clamps.', 'Plug the 12 V supply into the follower and the 5 V supply into the leader.[1]', 'Connect both boards to the computer with USB cables.', 'Keep the follower’s supply within reach so you can pull it at once.'],
        warn: 'The two supplies have the same plug. Check the L or F label before you connect one.',
        more: ['How strong the supplies must be', '<p>Follower: 12 V, at least 5 A. The authors measured a 3.3 A peak with 300 g in the gripper. Leader: 5 V, at least 2 A. Both with a 5.5 × 2.1 mm plug.[2]</p>'] } },
    { id: 'calibrate', stage: 'e4', fig: '32-stretched',
      cs: { t: 'Zkalibrovat obě ruce', alt: 'Follower SO-ARM 102 s nataženou rukou, vizualizace', cap: 'Follower s nataženou rukou. Každým kloubem projedete celý rozsah.',
        need: [['', 'porty obou desek']],
        do: ['Spusťte příkaz pro follower, se svým portem.[4]', 'Ruku podržte, klouby dejte doprostřed rozsahu a stiskněte Enter.', 'Každým kloubem projeďte od dorazu k dorazu.[5]', 'Totéž udělejte s leaderem.'],
        code: `lerobot-calibrate \\
  --robot.type=so_arm102_follower \\
  --robot.port=/dev/ttyACM0 \\
  --robot.id=so102_follower

lerobot-calibrate \\
  --teleop.type=so101_leader \\
  --teleop.port=/dev/ttyACM1 \\
  --teleop.id=so101_leader`,
        warn: 'Serva při kalibraci nedrží. Ruku přidržujte, jinak spadne.',
        more: ['Rotace zápěstí a chapadlo', '<p>Směr chapadla followeru plugin otočí sám. U rotace zápěstí počítá s celou otáčkou. ID rukou (<code>so102_follower</code>, <code>so101_leader</code>) nechte v dalších příkazech stejná, jinak se kalibrace nenajde.[4]</p>'] },
      en: { t: 'Calibrate both arms', alt: 'The SO-ARM 102 follower with its arm stretched out, a render', cap: 'The follower with its arm stretched out. You move every joint through its full range.',
        need: [['', 'the ports of both boards']],
        do: ['Run the command for the follower, with your port.[4]', 'Hold the arm, put the joints in the middle of their range and press Enter.', 'Move each joint from stop to stop.[5]', 'Do the same with the leader.'],
        code: `lerobot-calibrate \\
  --robot.type=so_arm102_follower \\
  --robot.port=/dev/ttyACM0 \\
  --robot.id=so102_follower

lerobot-calibrate \\
  --teleop.type=so101_leader \\
  --teleop.port=/dev/ttyACM1 \\
  --teleop.id=so101_leader`,
        warn: 'The servos don’t hold during calibration. Support the arm or it will drop.',
        more: ['Wrist roll and gripper', '<p>The plugin reverses the follower’s gripper by itself. For wrist roll it assumes a full turn. Keep the arm IDs (<code>so102_follower</code>, <code>so101_leader</code>) the same in later commands, or the calibration won’t be found.[4]</p>'] } },
    { id: 'teleop', stage: 'e4', fig: '33-pair',
      cs: { t: 'Rozhýbat ruku', alt: 'Hotový follower s chapadlem vlevo a leader s rukojetí vpravo na stole, před nimi barevné kostky', cap: 'Vlevo follower, vpravo leader. Fotka autorů.',
        need: [['', 'obě zkalibrované ruce']],
        do: ['Z dosahu followeru všechno odkliďte. Dosáhne skoro půl metru od osy základny.', 'Obě ruce dejte do podobné polohy a spusťte příkaz níže.[4]', 'Leaderem hýbejte pomalu, zpočátku jen o kousek.', 'Zkontrolujte, že se obě chapadla otevírají stejně.', 'Program zastavíte klávesami Ctrl+C.'],
        code: `lerobot-teleoperate \\
  --robot.type=so_arm102_follower \\
  --robot.port=/dev/ttyACM0 \\
  --robot.id=so102_follower \\
  --teleop.type=so101_leader \\
  --teleop.port=/dev/ttyACM1 \\
  --teleop.id=so101_leader`,
        warn: 'Když se ruka chová divně, hned vytáhněte zdroj followeru a ruku přidržte.',
        more: ['Follower nedojede do krajů', '<p>Ve výchozím nastavení odpovídá 30° na leaderu 30° na followeru. Má-li leader menší rozsah, přidejte k příkazu <code>--robot.use_degrees=false --teleop.use_degrees=false</code>. Celý rozsah leaderu pak pokryje celý rozsah followeru. Pro nahrávání dat a trénink držte stejné nastavení.[4]</p>'],
        more2: ['Co dál', '<p>Úkoly si můžete vyzkoušet v <a href="{root}sim/robot/?id=so102">simulaci SO-ARM 102</a>. Nahrávání a učení funguje jako u SO-101, jen s typem <code>so_arm102_follower</code>: viz <a href="{root}navody/so101-lerobot-prvni-kroky/">první kroky s LeRobotem</a>.[4]</p>'],
        fix: [['Natažená ruka se prohýbá.', 'S továrním nastavením serv se u autorů špička plně natažené ruky prověsila asi o 50 mm, po doladění regulátoru PID asi o 5 mm. Hotový profil připravují.[7]'], ['Hýbe se špatná ruka.', 'Prohodili jste porty. Zjistěte je znovu příkazem <code>lerobot-find-port</code>.']],
        check: ['Obě ruce drží na stole a v dosahu followeru nic není.', 'Follower opakuje pohyb ve všech šesti kloubech.', 'Víte, jak ruku zastavit: Ctrl+C, nebo vytáhnout zdroj.'] },
      en: { t: 'Make the arm move', alt: 'The finished follower with its gripper on the left and the leader with its handle on the right, coloured blocks in front of them', cap: 'Follower on the left, leader on the right. Photo by the authors.',
        need: [['', 'both calibrated arms']],
        do: ['Clear everything out of the follower’s reach. That is almost half a metre from the base axis.', 'Put both arms in a similar pose and run the command below.[4]', 'Move the leader slowly, and only a little at first.', 'Check that both grippers open together.', 'Press Ctrl+C to stop the program.'],
        code: `lerobot-teleoperate \\
  --robot.type=so_arm102_follower \\
  --robot.port=/dev/ttyACM0 \\
  --robot.id=so102_follower \\
  --teleop.type=so101_leader \\
  --teleop.port=/dev/ttyACM1 \\
  --teleop.id=so101_leader`,
        warn: 'If the arm behaves oddly, pull the follower’s supply at once and support the arm.',
        more: ['The follower doesn’t reach its limits', '<p>By default 30° on the leader is 30° on the follower. If your leader has a smaller range, add <code>--robot.use_degrees=false --teleop.use_degrees=false</code> to the command. The leader’s full range then covers the follower’s full range. Keep the same setting for recording and training.[4]</p>'],
        more2: ['What next', '<p>You can try tasks in the <a href="{root}sim/robot/?id=so102&amp;lang=en">SO-ARM 102 simulation</a>. Recording and training work as on the SO-101, only with the type <code>so_arm102_follower</code>: see <a href="{root}en/guides/so101-lerobot-first-steps/">first steps with LeRobot</a>.[4]</p>'],
        fix: [['The stretched-out arm sags.', 'With stock servo settings the authors saw the tip of the fully extended arm sag about 50 mm, and about 5 mm after tuning the PID controller. They are preparing a ready-made profile.[7]'], ['The wrong arm moves.', 'The ports are swapped. Look them up again with <code>lerobot-find-port</code>.']],
        check: ['Both arms are clamped down and nothing is within the follower’s reach.', 'The follower copies the motion in all six joints.', 'You know how to stop the arm: Ctrl+C, or pull the supply.'] } }
  ],
  trouble: {
    cs: [['Servo v řetězu neodpovídá.', 'Uvolněný kabel odřízne i všechna serva za ním. Zkontrolujte konektory od desky k prvnímu servu, které chybí.'],
      ['Serva se při zátěži restartují.', 'Zdroj followeru musí dát aspoň 5 A na 12 V.[2]'],
      ['K některému šroubu M2 se nedostanete.', 'Autoři o tom vědí.[6] Pomůže dlouhý imbus 1,5 mm s kulovou hlavou (naše poznámka).'],
      ['Stará příručka ukazuje jinou desku.', 'Použijte verzi v0.11. Starší mají desku HAT a jiné díly chapadla.[6]'],
      ['Chyby LeRobotu.', 'Nejčastější hlášky vysvětluje <a href="{root}navody/so101-sestaveni/#troubleshooting">návod k SO-101</a>. Je psaný pro verzi 0.6.1.']],
    en: [['A servo in the chain doesn’t respond.', 'A loose cable cuts off every servo after it too. Check the connectors from the board to the first missing servo.'],
      ['The servos reset under load.', 'The follower’s supply must deliver at least 5 A at 12 V.[2]'],
      ['You can’t reach an M2 screw.', 'The authors know about it.[6] A long 1.5 mm ball-end hex key helps (our note).'],
      ['An older booklet shows a different board.', 'Use version v0.11. Earlier ones show a HAT board and older gripper parts.[6]'],
      ['LeRobot errors.', 'The <a href="{root}en/guides/so101-assembly/#troubleshooting">SO-101 guide</a> explains the most common messages. It is written for version 0.6.1.']]
  },
  about: {
    cs: `<p>Tuto ruku jsme zatím sami nestavěli. Postup, díly, šrouby i obrázky jsou z příručky autorů z Robonine, verze v0.11, příkazy z návodu k jejich pluginu pro LeRobot. Co jsme doplnili sami, je označené <b>naše poznámka</b>. Kde se náš návod a příručka liší, platí příručka.</p>
<p>Návod popisuje pár: follower s paralelním chapadlem a leader s rukojetí, v obou je deska Waveshare Bus Servo Adapter. Follower stavíme první, stejně jako autoři. Odhady času jsou naše, časy tisku jsou z projektů autorů.</p>`,
    en: `<p>We haven’t built this arm ourselves yet. The steps, parts, screws and pictures come from the booklet by Robonine, the authors, version v0.11, and the commands from the instructions for their LeRobot plugin. What we added is marked <b>our note</b>. Where our guide and the booklet differ, the booklet is right.</p>
<p>The guide covers a pair: a follower with a parallel gripper and a leader with a handle, both with a Waveshare Bus Servo Adapter. We build the follower first, as the authors do. The work times are our estimates, the print times come from the authors’ projects.</p>`
  },
  sources: {
    cs: `<ol>
<li>Robonine: <a href="${BLOB}docs/assembly-guide.md">Assembly guide</a> a <a href="${BLOB}docs/SO-ARM102_assembly_A5_v0.11.pdf">příručka v0.11 (PDF)</a>, CC BY 4.0. Ověřeno 27. 12. 2026.</li>
<li>Robonine: <a href="${BLOB}docs/bom.md">Bill of materials</a>. Ověřeno 27. 12. 2026.</li>
<li>Robonine: <a href="${BLOB}docs/printing.md">Printing the parts</a>. Ověřeno 27. 12. 2026.</li>
<li>Robonine: <a href="${PLUGIN}">plugin SO-ARM 102 pro LeRobot</a>, verze 0.1.0a4, Apache-2.0. Ověřeno 27. 12. 2026.</li>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/so101">LeRobot, SO-101</a> (propojky, zápis ID, kalibrace). Ověřeno 27. 12. 2026.</li>
<li>Robonine: <a href="${REPO}#-known-issues">Known issues</a>. Ověřeno 27. 12. 2026.</li>
<li>Robonine: <a href="${BLOB}docs/specifications.md">Specifications and test results</a>. Ověřeno 27. 12. 2026.</li>
</ol>
<p>Ruku navrhlo studio Robonine podle SO-ARM100/101 od TheRobotStudio. Hardware má licenci CERN-OHL-P-2.0. Autoři s námi nejsou spojení a tento návod neschválili.</p>`,
    en: `<ol>
<li>Robonine: <a href="${BLOB}docs/assembly-guide.md">Assembly guide</a> and <a href="${BLOB}docs/SO-ARM102_assembly_A5_v0.11.pdf">booklet v0.11 (PDF)</a>, CC BY 4.0. Checked 27 Dec 2026.</li>
<li>Robonine: <a href="${BLOB}docs/bom.md">Bill of materials</a>. Checked 27 Dec 2026.</li>
<li>Robonine: <a href="${BLOB}docs/printing.md">Printing the parts</a>. Checked 27 Dec 2026.</li>
<li>Robonine: <a href="${PLUGIN}">SO-ARM 102 plugin for LeRobot</a>, version 0.1.0a4, Apache-2.0. Checked 27 Dec 2026.</li>
<li>Hugging Face: <a href="https://huggingface.co/docs/lerobot/so101">LeRobot, SO-101</a> (jumpers, writing IDs, calibration). Checked 27 Dec 2026.</li>
<li>Robonine: <a href="${REPO}#-known-issues">Known issues</a>. Checked 27 Dec 2026.</li>
<li>Robonine: <a href="${BLOB}docs/specifications.md">Specifications and test results</a>. Checked 27 Dec 2026.</li>
</ol>
<p>Robonine designed the arm, building on the SO-ARM100/101 by TheRobotStudio. The hardware is licensed CERN-OHL-P-2.0. The authors are not affiliated with us and have not endorsed this guide.</p>`
  }
};
