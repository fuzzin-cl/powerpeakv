// The techniques that can sit on the four attack keys. `cost` energy to start, `hold` = keep the key down.
export const SLOTS = ['KeyQ', 'KeyE', 'KeyF', 'KeyR'], BASIC = ['blast', 'beam', 'disc', 'orb'];
export const TECH = {
  blast: { n: 'KI BLASTS', s: 'Hold for rapid fire', d: 'Quick homing shots. Cheap, weak, never stop.', cost: 2.2 },
  beam: { n: 'BEAM', s: 'Hold to keep firing', d: 'Long two-handed beam that carves whatever it touches. Can clash.', cost: 10, hold: 1 },
  disc: { n: 'CUTTING DISC', s: 'Hold to grow, release to throw', d: 'Spinning blade that slices buildings and splits the ground.', cost: 12, hold: 1 },
  orb: { n: 'CHARGED SPHERE', s: 'Hold to grow, release to throw', d: 'Slow and enormous. Drags people into the ground with it.', cost: 22, hold: 1 },
  mouth: { n: 'MOUTH BLAST', s: 'Hold, up to 2 seconds', d: 'Short, very wide beam you can fly with. Blows up where it ends. Can clash.', cost: 10, hold: 1 },
  nova: { n: 'FULL NOVA', s: 'Hold to charge, release', d: 'Bursts out of you in every direction and wipes out incoming shots.', cost: 24, hold: 1 },
  finger: { n: 'PRECISION FINGER BLAST', s: 'Hold to charge, release', d: 'Instant thin ray that drills through rock and people. A full charge ignores guard.', cost: 9, hold: 1 },
  after: { n: 'AFTER IMAGES', s: 'Tap', d: 'Leaves copies of you behind and breaks every lock on you. Attacking gives you away.', cost: 22 },
  self: { n: 'SELF DESTRUCT', s: 'Hold until it goes off', d: 'Hits harder the more health you have left. Ignores guard. You go down with it.', cost: 20, hold: 1 },
};
export const NAMES = Object.keys(TECH), isBeam = a => a?.n === 'beam' || a?.n === 'mouth';
export const goodKit = k => Array.isArray(k) && k.length === 4 && new Set(k).size === 4 && k.every(n => NAMES.includes(n)) ? [...k] : [...BASIC];
export function randomKit() { // for the computer: anything goes, as long as something reaches across a street
  const L = [...NAMES]; for (let i = L.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; }
  const k = L.slice(0, 4); if (!k.some(n => ['blast', 'beam', 'orb'].includes(n))) k[0] = 'blast'; return k;
}
