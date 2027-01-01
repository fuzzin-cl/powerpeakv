// Everything that can sit on a button. A kit is { l: left click, h: right click, s: [Q, E, F, R] }: keys of LIGHT, HEAVY and TECH.
// `cost` energy to start, `cd` seconds before it can be used again, `hold` = keep the key down, `chg` = seconds to pour a full bar of energy into it (the more energy, the stronger), `clash` = can lock with the same kind of attack coming the other way, `h` text in the key list, `c` short name for the bar in a fight.
export const SLOTS = ['KeyQ', 'KeyE', 'KeyF', 'KeyR'];
export const LIGHT = {
  fist: { n: 'FISTS', k: 'body', h: 'punch combo, chases', d: 'Punch combo that closes in. Can clash with punches and smashes.', clash: 1 },
  zap: { n: 'ZAPS', k: 'magic', h: 'zap combo, short to mid range', d: 'Lightning combo, close to mid range. Weaker than fists.' },
};
export const HEAVY = {
  smash: { n: 'SMASH', k: 'body', h: 'smash (+ SPACE / C aims it)', d: 'Heavy hit that drives them into the ground, deeper in higher forms. SPACE sends them up instead, C straight down. Can clash with punches and smashes.', clash: 1 },
  slash: { n: 'ARC SLASH', k: 'magic', h: 'magical slash (+ SPACE / C turns it)', d: 'Wide cutting wave, short range. SPACE or C turns it upright.', cd: .75 },
  ward: { n: 'WARD', k: 'magic', h: 'brief shield, reflects blasts', d: 'Brief shield that sends blasts back.', cost: 10, cd: 1.9 },
};
export const TECH = {
  blast: { n: 'KI BLASTS', k: 'ki', h: 'ki blasts', d: 'Quick homing shots. Hold to keep firing.', cost: 2.2 },
  beam: { n: 'BEAM', k: 'ki', h: 'beam', d: 'Hold to charge, release to fire a long beam that carves whatever it touches. Hold again while it fires to make it last until your energy is gone. Whoever it holds can mash to break out. Can clash with another beam.', clash: 1, cost: 10, cd: 6, hold: 1, chg: 1.6 },
  disc: { n: 'CUTTING DISC', k: 'ki', h: 'cutting disc', d: 'Hold to charge, release to throw. Cuts through buildings. Keep pressing to throw more.', cost: 12, hold: 1, chg: 2 },
  orb: { n: 'CHARGED SPHERE', k: 'ki', h: 'charged sphere', d: 'Hold to charge, release to throw. Big and slow. Keep pressing to throw more.', cost: 22, hold: 1, chg: 2.6 },
  volley: { n: 'SCATTER SHOT', k: 'ki', h: 'scatter shot', d: 'Hold to charge, release to fire 6 to 14 blasts at once. Keep pressing to fire more.', cost: 14, hold: 1, chg: 1.2 },
  swarm: { n: 'SEEKER SWARM', k: 'ki', h: 'seeker swarm', d: 'Shots that chase one opponent. Charge for more of them. Keep pressing to send more.', cost: 18, hold: 1, chg: 1.4 },
  guide: { n: 'GUIDED SPHERE', k: 'ki', h: 'steer a sphere', d: 'Hold to charge, release to launch. Steer by looking, press again to blow it up.', cost: 16, cd: 1.5, hold: 1, chg: 1.4 },
  rain: { n: 'SKY RAIN', k: 'ki', h: 'sky rain', d: 'Blasts fall where you aim. Charge for more. Keep pressing to go on. Getting hit stops it.', cost: 24, hold: 1, chg: 1.6 },
  mine: { n: 'KI MINES', k: 'ki', h: 'leave a ki mine', d: 'Leaves a mine that bursts near opponents. Up to six. Charge for bigger ones. Keep pressing to leave more.', cost: 10, hold: 1, chg: 1.2 },
  snare: { n: 'BINDING RING', k: 'ki', h: 'binding ring', d: 'Holds an opponent still for a moment, longer the more you charge. Vanish breaks it. Keep pressing to throw more.', cost: 18, hold: 1, chg: 1.2 },
  mouth: { n: 'MOUTH BLAST', k: 'ki', h: 'mouth blast', d: 'Hold to charge, release to fire a short, very wide beam. Hold again while it fires to make it last longer. Whoever it holds can mash to break out. Can clash with another beam.', clash: 1, cost: 10, cd: 5, hold: 1, chg: 1.2 },
  nova: { n: 'FULL NOVA', k: 'ki', h: 'full nova', d: 'Hold to charge, release to blast all around you. Clears shots. Keep pressing to blast again.', cost: 24, hold: 1, chg: 1.8 },
  finger: { n: 'PRECISION FINGER BLAST', c: 'FINGER BLAST', k: 'ki', h: 'finger blast', d: 'Hold to charge, release for an instant ray. Full charge ignores guard. Keep pressing to fire again.', cost: 9, hold: 1, chg: 1.3 },
  grab: { n: 'GRAB', k: 'ki', h: 'grab, steer, press again to throw', cost: 12, cd: 6, d: 'Seize someone close, guard or not. You fly them where you look, SHIFT for full speed, into walls and through the ground. Press again to hurl them on. They mash to break free: win that and you keep them longer.' },
  after: { n: 'AFTER IMAGES', k: 'ki', h: 'after images', d: 'Copies of you scatter and break locks. Attacking gives you away.', cost: 22, hold: 1, chg: 1.2 },
  self: { n: 'SELF DESTRUCT', k: 'ki', h: 'self destruct', d: 'Hold to burn your ki, then your health, which counts for far more. Release to blow up. Ignores guard. Give all your health and you go down with it.', cost: 20, hold: 1, chg: 1.3 },
  blink: { n: 'TELEPORT', k: 'spell', h: 'teleport', cost: 14, cd: 1.4, d: 'Teleport where you look or move. Locked on: behind them.' },
  tk: { n: 'TELEKINESIS', k: 'spell', h: 'lift and throw rubble', hold: 1, cost: 12, cd: 1.2, d: 'Hold to lift rubble, release to throw it.' },
  veil: { n: 'INVISIBILITY', k: 'spell', h: 'invisibility', cost: 26, cd: 9, d: 'Invisible for a few seconds. Attacking or getting hit ends it.' },
  drain: { n: 'DRAIN', k: 'spell', h: 'drain life', hold: 1, cost: 6, cd: 2.5, d: 'Hold to drain health from someone near. Half of it heals you.' },
  web: { n: 'SLOW WEB', k: 'spell', h: 'slow web', cost: 18, cd: 6, d: 'A field that slows. Dash or teleport to get out.' },
  ghost: { n: 'SPECTERS', k: 'spell', h: 'summon specters', cost: 26, cd: 8, d: 'Ghosts that chase through walls. Any attack destroys them.' },
};
export const ALL = { ...TECH, ...LIGHT, ...HEAVY }, slotOf = t => Object.hasOwn(LIGHT, t) ? 'l' : 'h'; // l or h: where a basic attack goes
export const PRESETS = {
  body: { n: 'BODY & KI', l: 'fist', h: 'smash', s: ['blast', 'beam', 'grab', 'orb'] }, mage: { n: 'MAGE', l: 'zap', h: 'ward', s: ['blink', 'tk', 'web', 'ghost'] },
  blade: { n: 'SPELLBLADE', l: 'fist', h: 'slash', s: ['blink', 'veil', 'drain', 'disc'] }, storm: { n: 'STORMCALLER', l: 'zap', h: 'slash', s: ['blast', 'beam', 'web', 'tk'] },
};
// battle royale: everybody starts with these two, in the common version, and two empty keys. A key with nothing on it is null in kit.s
export const START = ['blast', 'beam'], startKit = () => ({ l: 'fist', h: 'smash', s: [...START, null, null] }), startRar = () => Object.fromEntries([...START, 'fist', 'smash'].map(t => [t, 1]));
// battle royale only: damage of the two everybody starts with, on top of the rarity. Below 1, so that what is learned from a trainer is clearly better. The beam loses more: it hardly misses and holds its target
export const EXTRA = { blast: .8, beam: .7 };
export const known = f => f.kit.s.filter(Boolean), free = f => { for (let i = 0; i < 4; i++) if (!f.kit.s[i]) return i; return -1; }; // what somebody can do, and their first empty key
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
