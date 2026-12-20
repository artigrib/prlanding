// sim/core — language and UI strings of the shared engine (cs default, en second; like assets/i18n.js for sims:
// ?lang=cs|en, else the visitor's saved choice pr-lang, else Czech).

export function pickLang(search = location.search) {
  const q = /[?&]lang=(cs|en)\b/.exec(search);
  if (q) return q[1];
  try { const s = localStorage.getItem('pr-lang'); if (s === 'cs' || s === 'en') return s; } catch (e) { /* private mode */ }
  return 'cs';
}

export const STRINGS = {
  cs: {
    joints: 'Klouby', home: 'Výchozí poloha', play: 'Ukázat pohyb', stop: 'Zastavit', view: 'Pohled', reset: 'Znovu',
    loading: 'Načítám simulaci…', engine: 'Fyzikální jádro MuJoCo', model: 'Model robota',
    level: { S1: 'S1 · Kinematika', S2: 'S2 · Fyzika', S3: 'S3 · Úlohy' },
    levelHint: { S1: 'Klouby a jejich rozsahy, bez fyziky.', S2: 'Fyzika MuJoCo: hmotnosti, serva, kontakty.', S3: 'Fyzika MuJoCo. Mise a nahrávání ukázek jsou na vlastní stránce.' },
    tasks: 'Mise a LeRobot', keys: 'Klávesy: ↑ ↓ vybrat kloub, ← → pohnout, 1–9 kloub, G chapadlo, H výchozí poloha, mezerník ukázka. Funguje i gamepad.', driveKeys: 'Jízda: W/S vpřed a vzad, A/D zatáčení (gamepad: levá páčka).', omniKeys: 'Q/E jízda bokem (gamepad: levá páčka jede i bokem, pravá zatáčí).',
    pick: 'Vyberte robota', none: 'Model nenalezen', noWebGL: 'Prohlížeč nepodporuje WebGL, simulace se nezobrazí.',
    failed: 'Simulaci se nepodařilo načíst', kit: 'Stránka stavebnice', source: 'Zdroj modelu', licence: 'licence',
    title: 'Simulace', other: 'Další modely'
  },
  en: {
    joints: 'Joints', home: 'Home pose', play: 'Show motion', stop: 'Stop', view: 'View', reset: 'Restart',
    loading: 'Loading the simulation…', engine: 'MuJoCo physics engine', model: 'Robot model',
    level: { S1: 'S1 · Kinematics', S2: 'S2 · Physics', S3: 'S3 · Tasks' },
    levelHint: { S1: 'Joints and their ranges, no physics.', S2: 'MuJoCo physics: masses, servos, contacts.', S3: 'MuJoCo physics. Missions and demo recording are on a page of their own.' },
    tasks: 'Missions and LeRobot', keys: 'Keys: ↑ ↓ pick a joint, ← → move it, 1–9 joint, G gripper, H home pose, space demo. A gamepad works too.', driveKeys: 'Driving: W/S forward and back, A/D steer (gamepad: left stick).', omniKeys: 'Q/E strafe sideways (gamepad: left stick drives and strafes, right stick turns).',
    pick: 'Pick a robot', none: 'Model not found', noWebGL: 'This browser has no WebGL, the simulation cannot be shown.',
    failed: 'The simulation could not be loaded', kit: 'Kit page', source: 'Model source', licence: 'licence',
    title: 'Simulation', other: 'Other models'
  }
};
