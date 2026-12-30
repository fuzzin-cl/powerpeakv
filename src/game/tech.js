// Everything that can sit on a button. A kit is { l: left click, h: right click, s: [Q, E, F, R] }: keys of LIGHT, HEAVY and TECH.
// `cost` energy to start, `cd` seconds before it can be used again, `hold` = keep the key down, `chg` = seconds to pour a full bar of energy into it (the more energy, the stronger), `h` text in the key list, `c` short name for the bar in a fight.
export const SLOTS = ['KeyQ', 'KeyE', 'KeyF', 'KeyR'];
export const LIGHT = {
  fist: { n: 'FISTS', k: 'body', h: 'punch combo, chases', d: 'Four-hit punch combo that closes in and chases. Hits hardest, but only up close.' },
  zap: { n: 'ZAPS', k: 'magic', h: 'zap combo, short to mid range', d: 'Quick lightning from the fingertips, out to mid range. Weaker than fists; the fourth bolt knocks back.' },
};
export const HEAVY = {
  smash: { n: 'SMASH', k: 'body', h: 'smash (+ SPACE / C aims it)', d: 'Overhead blow that launches them through whatever is behind them. SPACE or C aims it up or down.' },
  slash: { n: 'ARC SLASH', k: 'magic', h: 'magical slash (+ SPACE / C turns it)', d: 'A wide crescent of force that flies a short way and cuts everything, buildings included. SPACE or C stands it upright.', cd: .75 },
  ward: { n: 'WARD', k: 'magic', h: 'brief shield, reflects blasts', d: 'Under a second of total protection from every side. Sends blasts and discs back and throws off anyone who punches it.', cost: 10, cd: 1.9 },
};
export const TECH = {
  blast: { n: 'KI BLASTS', k: 'ki', h: 'ki blasts', d: 'Tap for quick homing shots. Hold to charge one big one that sends them flying.', cost: 2.2, hold: 1, chg: 1.5 },
  beam: { n: 'BEAM', k: 'ki', h: 'beam', d: 'Hold to charge, release to fire. Long two-handed beam that carves whatever it touches. More ki: longer, wider, harder. Can clash.', cost: 10, hold: 1, chg: 1.6 },
  disc: { n: 'CUTTING DISC', k: 'ki', h: 'cutting disc', d: 'Hold to grow, release to throw. Spinning blade that slices buildings and splits the ground.', cost: 12, hold: 1, chg: 2 },
  orb: { n: 'CHARGED SPHERE', k: 'ki', h: 'charged sphere', d: 'Hold to grow, release to throw. Slow and enormous. Drags people into the ground with it.', cost: 22, hold: 1, chg: 2.6 },
  volley: { n: 'SCATTER SHOT', k: 'ki', h: 'scatter shot', d: 'Hold to charge, release. A cone of up to 14 blasts at once. Brutal up close.', cost: 14, hold: 1, chg: 1.2 },
  swarm: { n: 'SEEKER SWARM', k: 'ki', h: 'seeker swarm', d: 'Shots fan out sideways, then curve in and chase one rival. Charge it for more of them.', cost: 18, hold: 1, chg: 1.4 },
  guide: { n: 'GUIDED SPHERE', k: 'ki', h: 'steer a sphere', d: 'Hold to charge, release to launch. It follows your aim while you keep moving; press again to blow it up. More ki: flies longer.', cost: 16, cd: 1.5, hold: 1, chg: 1.4 },
  rain: { n: 'SKY RAIN', k: 'ki', h: 'sky rain', d: 'Blasts pour down from the sky around your aim. Charge it for a heavier rain. Stops if you are hit.', cost: 24, hold: 1, chg: 1.6 },
  mine: { n: 'KI MINES', k: 'ki', h: 'leave a ki mine', d: 'Leaves a floating charge that bursts when a rival comes near. Charge it for a bigger one. Up to six at a time.', cost: 10, hold: 1, chg: 1.2 },
  snare: { n: 'BINDING RING', k: 'ki', h: 'binding ring', d: 'Barely hurts, but holds a rival still for a moment, longer when charged. Vanishing breaks it.', cost: 18, hold: 1, chg: 1.2 },
  mouth: { n: 'MOUTH BLAST', k: 'ki', h: 'mouth blast', d: 'Hold to charge, release to fire. Short, very wide beam you can fly with. Blows up where it ends. Can clash.', cost: 10, hold: 1, chg: 1.2 },
  nova: { n: 'FULL NOVA', k: 'ki', h: 'full nova', d: 'Hold to charge, release. Bursts out of you in every direction and wipes out incoming shots.', cost: 24, hold: 1, chg: 1.8 },
  finger: { n: 'PRECISION FINGER BLAST', c: 'FINGER BLAST', k: 'ki', h: 'finger blast', d: 'Hold to charge, release. Instant thin ray that drills through rock and people. A full charge ignores guard.', cost: 9, hold: 1, chg: 1.3 },
  after: { n: 'AFTER IMAGES', k: 'ki', h: 'after images', d: 'Copies of you scatter and flee, and one turns back to throw harmless blows. Breaks every lock on you. Attacking gives you away. Charge it for more copies that last longer.', cost: 22, hold: 1, chg: 1.2 },
  self: { n: 'SELF DESTRUCT', k: 'ki', h: 'self destruct', d: 'Hold: it burns your ki first, then your health, and health counts for far more. Release to blow up. Ignores guard. Give it all your health and you go down with it.', cost: 20, hold: 1, chg: 1.3 },
  blink: { n: 'TELEPORT', k: 'spell', h: 'teleport', cost: 14, cd: 1.4, d: 'Jump far to where you look or move. With a target locked, arrive right behind them.' },
  tk: { n: 'TELEKINESIS', k: 'spell', h: 'lift and throw rubble', hold: 1, cost: 12, cd: 1.2, d: 'Hold to tear boulders from the ground and lift wreckage around you. Release to hurl it all.' },
  veil: { n: 'INVISIBILITY', k: 'spell', h: 'invisibility', cost: 26, cd: 9, d: 'Vanish from sight and break their lock for a few seconds. Attacking or getting hit ends it.' },
  drain: { n: 'DRAIN', k: 'spell', h: 'drain life', hold: 1, cost: 6, cd: 2.5, d: 'Hold to siphon life from someone near: weak damage, and half of it heals you.' },
  web: { n: 'SLOW WEB', k: 'spell', h: 'slow web', cost: 18, cd: 6, d: 'Throw a web that opens into a field of slowness. They must dash to tear free, or teleport out.' },
  ghost: { n: 'SPECTERS', k: 'spell', h: 'summon specters', cost: 26, cd: 8, d: 'Small ghosts chase your enemy through walls. A dash outruns them, any attack destroys them.' },
};
export const PRESETS = {
  body: { n: 'BODY & KI', l: 'fist', h: 'smash', s: ['blast', 'beam', 'disc', 'orb'] }, mage: { n: 'MAGE', l: 'zap', h: 'ward', s: ['blink', 'tk', 'web', 'ghost'] },
  blade: { n: 'SPELLBLADE', l: 'fist', h: 'slash', s: ['blink', 'veil', 'drain', 'disc'] }, storm: { n: 'STORMCALLER', l: 'zap', h: 'slash', s: ['blast', 'beam', 'web', 'tk'] },
};
export const NONE = { n: 'EMPTY', k: 'none', h: 'empty: find a trainer', d: '' }; // a slot nobody has taught you anything for yet
export const NAMES = Object.keys(TECH), usesKi = a => TECH[a?.n]?.k === 'ki', isBeam = a => a?.n === 'beam' || a?.n === 'mouth';
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k), R = Math.random;
export function normKit(k) { // whatever came from storage or another player, made valid
  if (Array.isArray(k)) k = { s: k }; const d = PRESETS.body, s = []; for (let i = 0; i < 4; i++) { const t = k?.s?.[i]; s.push(has(TECH, t) && !s.includes(t) ? t : null); }
  return { l: has(LIGHT, k?.l) ? k.l : d.l, h: has(HEAVY, k?.h) ? k.h : d.h, s: s.map((t, i) => t || (s[i] = [...d.s, ...NAMES].find(x => !s.includes(x)))) };
}
export function randKit() { // for the computer: anything goes, as long as something reaches across a street
  if (R() < .35) { const p = Object.values(PRESETS); return normKit(p[R() * p.length | 0]); }
  const L = [...NAMES]; for (let i = L.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; }
  const s = L.slice(0, 4), far = ['blast', 'beam', 'orb', 'swarm', 'guide', 'rain']; if (!s.some(t => far.includes(t))) s[0] = far[R() * far.length | 0]; return normKit({ l: R() < .5 ? 'fist' : 'zap', h: ['smash', 'slash', 'ward'][R() * 3 | 0], s });
}
export const ready = (f, t) => { const S = TECH[t] || HEAVY[t]; return !(f.scd[t] > 0) && f.ki >= (S.cost || 0); };
