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
    levelHint: { S1: 'Klouby a jejich rozsahy, bez fyziky.', S2: 'Fyzika MuJoCo: hmotnosti, serva, kontakty.', S3: 'Fyzika MuJoCo. Mise a nahrávání ukázek jsou na vlastní stránce.',
      still: 'Klouby a jejich rozsahy, bez fyziky. Mise a nahrávání ukázek jsou na vlastní stránce.' },
    tasks: 'Mise a LeRobot', keys: 'Další klávesy: 1–9 vybrat kloub, pak ← → otočit, Esc pustit. Shift jemně, H výchozí poloha, P ukázka pohybu. Funguje i gamepad.',
    keysCar: 'Další klávesy: Shift pomalu, H zpět na start. Funguje i gamepad.', homeCar: 'Zpět na start',
    pick: 'Vyberte robota', none: 'Model nenalezen', noWebGL: 'Prohlížeč nepodporuje WebGL, simulace se nezobrazí.',
    failed: 'Simulaci se nepodařilo načíst', kit: 'Stránka stavebnice', source: 'Zdroj modelu', licence: 'licence',
    title: 'Simulace', other: 'Další modely'
  },
  en: {
    joints: 'Joints', home: 'Home pose', play: 'Show motion', stop: 'Stop', view: 'View', reset: 'Restart',
    loading: 'Loading the simulation…', engine: 'MuJoCo physics engine', model: 'Robot model',
    level: { S1: 'S1 · Kinematics', S2: 'S2 · Physics', S3: 'S3 · Tasks' },
    levelHint: { S1: 'Joints and their ranges, no physics.', S2: 'MuJoCo physics: masses, servos, contacts.', S3: 'MuJoCo physics. Missions and demo recording are on a page of their own.',
      still: 'Joints and their ranges, no physics. Missions and demo recording are on a page of their own.' },
    tasks: 'Missions and LeRobot', keys: 'More keys: 1–9 pick a joint, then ← → turn it, Esc lets go. Shift for fine moves, H home pose, P demo motion. A gamepad works too.',
    keysCar: 'More keys: Shift for slow, H back to the start. A gamepad works too.', homeCar: 'Back to the start',
    pick: 'Pick a robot', none: 'Model not found', noWebGL: 'This browser has no WebGL, the simulation cannot be shown.',
    failed: 'The simulation could not be loaded', kit: 'Kit page', source: 'Model source', licence: 'licence',
    title: 'Simulation', other: 'Other models'
  }
};
