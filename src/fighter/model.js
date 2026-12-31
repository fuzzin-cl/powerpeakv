// Fighter rig: loads the Blender mesh, rebuilds an axis-aligned skeleton, applies cel material + ink outline.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, U } from '../world/toon.js';
import { Hair, HALO_F } from './hair.js';
const V = THREE.Vector3, D = Math.PI / 180;
export const SCALE = 1.85, HIP = 1.02 * SCALE;
const PAL = ['skin', 'face', 'shirt', 'jacket', 'trim', 'pants', 'sash', 'boot', 'wrap', 'scarf', 'hair', 'streak'];
export const SKINS = {
  hero: { skin: '#ffd9b8', shirt: '#3a3560', jacket: '#fff3dc', trim: '#ff7a3c', pants: '#3f55a8', sash: '#e8437f', boot: '#4a3b66', wrap: '#fff0e0', scarf: '#ef3f6e', hair: '#1d1b26', streak: '#2c2a3a', eye: '#1fa39a' },
  rival: { skin: '#e9b48c', shirt: '#5a2438', jacket: '#4b3f7a', trim: '#7fe0c8', pants: '#e9dccb', sash: '#35b59a', boot: '#33284a', wrap: '#cfe9e2', scarf: '#2fb7b0', hair: '#1d1b26', streak: '#33284a', eye: '#d8562f' },
  third: { skin: '#8f5b3e', shirt: '#20424a', jacket: '#ffcf4a', trim: '#2b2440', pants: '#5b3f8c', sash: '#ff7a3c', boot: '#2f2a44', wrap: '#f4e2c4', scarf: '#ff9a2e', hair: '#1d1b26', streak: '#3a2638', eye: '#c98a1c' },
  trainer1: { skin: '#e9c09a', shirt: '#eef4e6', jacket: '#7fae86', trim: '#eef4e6', pants: '#5a6a58', sash: '#3f7a50', boot: '#3a3a34', wrap: '#eef4e6', scarf: '#9ad8a6', hair: '#4a3a30', streak: '#5a4a3c', eye: '#3f7a50' },
  trainer2: { skin: '#c98d62', shirt: '#dfeaff', jacket: '#2f6fc0', trim: '#cfe4ff', pants: '#24365e', sash: '#4aa8ff', boot: '#1c2440', wrap: '#dfeaff', scarf: '#4aa8ff', hair: '#8a8fa0', streak: '#b8bcc8', eye: '#2f6fc0' },
  trainer3: { skin: '#8f5b3e', shirt: '#f0e2ff', jacket: '#6a2fa8', trim: '#e8c8ff', pants: '#33184f', sash: '#b45cff', boot: '#22103a', wrap: '#f0e2ff', scarf: '#c47cff', hair: '#1d1b26', streak: '#3a2638', eye: '#b45cff' },
  trainer4: { skin: '#f2cfae', shirt: '#fff8e4', jacket: '#fff3d0', trim: '#ffb020', pants: '#7a4a12', sash: '#ff8a10', boot: '#4a2a08', wrap: '#fff8e4', scarf: '#ffb020', hair: '#ffffff', streak: '#ffe9b0', eye: '#e08a10' },
  light: { skin: '#e2a981', shirt: '#fff0e8', jacket: '#e2553d', trim: '#ffd9c8', pants: '#3a2a30', sash: '#ff7a5c', boot: '#2a1c20', wrap: '#fff0e8', scarf: '#ff7a5c', hair: '#7a2f22', streak: '#a84a34', eye: '#c8442c' }, // teach the left and the right click
  heavy: { skin: '#a8714c', shirt: '#e4fffa', jacket: '#1f7f78', trim: '#b8fff2', pants: '#1c3238', sash: '#35dcc4', boot: '#12242a', wrap: '#e4fffa', scarf: '#35dcc4', hair: '#1c2a30', streak: '#2c4a50', eye: '#1fa898' },
  shell: { skin: '#d9a273', shirt: '#fff4d6', jacket: '#2fa6a0', trim: '#ffd76a', pants: '#e9dcc0', sash: '#ff8a5c', boot: '#8a5a3a', wrap: '#fff4d6', scarf: '#ff8a5c', hair: '#e8e6ea', streak: '#c8c6d2', eye: '#2a7f86' },
  fifth: { skin: '#c98d62', shirt: '#2a2a3c', jacket: '#5fa8d8', trim: '#fff0c4', pants: '#38304e', sash: '#ffb02e', boot: '#241f33', wrap: '#dfe8f0', scarf: '#3b6fd0', hair: '#1d1b26', streak: '#26304a', eye: '#7a4ad0' },
  sixth: { skin: '#ffe2cc', shirt: '#46305e', jacket: '#e58fb4', trim: '#5a2f6a', pants: '#f0e4ee', sash: '#7a4fc0', boot: '#4a2f55', wrap: '#ffe9f2', scarf: '#a65fe0', hair: '#1d1b26', streak: '#3a2440', eye: '#d0487e' },
  seventh: { skin: '#6b4330', shirt: '#e8dcc0', jacket: '#4f8a54', trim: '#f0c860', pants: '#6a4a34', sash: '#d85a3a', boot: '#33261f', wrap: '#e8dcc0', scarf: '#8fc24a', hair: '#1d1b26', streak: '#2f2a22', eye: '#4fae5a' },
  eighth: { skin: '#e2b896', shirt: '#7a2230', jacket: '#3a3a44', trim: '#d8dce4', pants: '#23232c', sash: '#c0c6d2', boot: '#17171d', wrap: '#8a8f9c', scarf: '#d8dce4', hair: '#1d1b26', streak: '#3c3c48', eye: '#c03a3a' },
  ninth: { skin: '#f3c9a4', shirt: '#233b5e', jacket: '#f2f5fb', trim: '#4aa8ff', pants: '#22305a', sash: '#f0c040', boot: '#1a2240', wrap: '#dfe8ff', scarf: '#3f7fe0', hair: '#1d1b26', streak: '#28304a', eye: '#2f8fe0' },
  tenth: { skin: '#7a4a34', shirt: '#fbe9c8', jacket: '#b8472f', trim: '#ffd06a', pants: '#3c2a3a', sash: '#2fa39a', boot: '#2a1c26', wrap: '#ffe9c0', scarf: '#e0603a', hair: '#1d1b26', streak: '#3a2420', eye: '#e0902a' },
  eleventh: { skin: '#ffdcc6', shirt: '#dff5ea', jacket: '#2f9a78', trim: '#f6fff8', pants: '#28443c', sash: '#ff7a9a', boot: '#1c302a', wrap: '#e8fff4', scarf: '#5fd0a0', hair: '#1d1b26', streak: '#20382f', eye: '#2fa37a' },
  twelfth: { skin: '#c08058', shirt: '#1c1a28', jacket: '#8a2f7a', trim: '#ffb6ec', pants: '#2a2038', sash: '#ffd43c', boot: '#17121f', wrap: '#e8c8e4', scarf: '#d050b4', hair: '#1d1b26', streak: '#3a2040', eye: '#c84ab0' },
  thirteenth: { skin: '#eabf98', shirt: '#fff0d0', jacket: '#d88a28', trim: '#5a3414', pants: '#5a4632', sash: '#a83a2a', boot: '#38281a', wrap: '#fff0d0', scarf: '#e8a840', hair: '#1d1b26', streak: '#3a2c1c', eye: '#8a5a20' },
  fourteenth: { skin: '#5e3a2a', shirt: '#d8f0ff', jacket: '#3a5a78', trim: '#9fe8ff', pants: '#e4eaf2', sash: '#e8503a', boot: '#20303f', wrap: '#c8dcec', scarf: '#6fc8e8', hair: '#1d1b26', streak: '#243444', eye: '#4ac0e8' },
  fifteenth: { skin: '#f8d4bc', shirt: '#5a1f2a', jacket: '#f0e8dc', trim: '#c03048', pants: '#8a2438', sash: '#2c2a34', boot: '#2a1820', wrap: '#f4e4dc', scarf: '#e83a50', hair: '#1d1b26', streak: '#40202a', eye: '#b02840' },
  sixteenth: { skin: '#d2a07a', shirt: '#3a4a2a', jacket: '#a8b83c', trim: '#2f3820', pants: '#4a4438', sash: '#ff9a3c', boot: '#26281c', wrap: '#e4e8c4', scarf: '#c8d850', hair: '#1d1b26', streak: '#30341e', eye: '#88a020' },
  fourth: { skin: '#f6cfc0', shirt: '#f1ece2', jacket: '#c8443a', trim: '#ffe08a', pants: '#2f4a44', sash: '#3f8f6a', boot: '#3a2a2a', wrap: '#e6d6c4', scarf: '#5fbf7a', hair: '#1d1b26', streak: '#22342e', eye: '#3a7ad8' },
};
// hair shape + colours per form; without col it is the fighter's own black hair, which does not glow. The first form has no flames, only the outline aura. aura = [inner, outer], pow = the same for energy where aura is too pale
export const FORMS = [
  { name: 'BASE', hair: 'hairA', aura: ['#e8fbff', '#8fe4ff'], pow: ['#38e1ff', '#ff4fb0'] },
  { name: 'AWAKENED', hair: 'hairA', aura: ['#ffffff', '#a3a3ab'], pow: ['#eaf6ff', '#4468e8'] },
  { name: 'LEGENDARY', hair: 'hairB', col: '#ffc21a', streak: '#fff2a6', eye: '#f0a010', aura: ['#fff3a8', '#ffc21a'] },
  { name: 'RED', hair: 'hairF', col: '#e3202c', streak: '#ff9a6a', eye: '#e8283a', aura: ['#ff9a7a', '#e8121f'] },
  { name: 'GOD', hair: 'hairD', col: '#19b8c9', streak: '#e9ffff', eye: '#12d3e6', aura: ['#7df3ff', '#2a8dff'] },
  { name: 'SUPERGOD', hair: 'hairC', col: '#fbf6ff', streak: '#7de9ff', eye: '#b44dff', aura: ['#7df3ff', '#c63dff'] },
];
let src = null;
export async function loadFighter(gltf) { src = gltf; }

function faceCanvas() { const c = document.createElement('canvas'); c.width = c.height = 512; return c; }
export function drawFace(c, expr, eye) {
  const g = c.getContext('2d'); g.clearRect(0, 0, 512, 512); g.lineCap = g.lineJoin = 'round'; const ink = '#2b1b33', fierce = expr !== 'calm', shout = expr === 'shout', hurt = expr === 'hurt';
  for (const s of [-1, 1]) {
    g.save(); g.translate(256 + s * 94, 262); g.scale(s * 1.10, 1.02); // +x = outer side
    if (hurt) { g.strokeStyle = ink; g.lineWidth = 13; g.beginPath(); g.moveTo(44, -26); g.lineTo(-30, 4); g.lineTo(42, 30); g.stroke(); }
    else {
      const top = fierce ? -34 : -48, inn = fierce ? -8 : -38; // lid heights
      g.beginPath(); g.moveTo(-46, inn + 10); g.quadraticCurveTo(-20, inn - 16, 8, top - 8); g.quadraticCurveTo(42, top - 6, 54, -8); g.quadraticCurveTo(48, 34, 22, 47); g.quadraticCurveTo(-14, 54, -34, 38); g.quadraticCurveTo(-46, 18, -46, inn + 10); g.closePath();
      g.fillStyle = '#fffdfa'; g.fill(); g.save(); g.clip();
      const ic = new THREE.Color(eye), dk = ic.clone().multiplyScalar(.42), lt = ic.clone().lerp(new THREE.Color(1, 1, 1), .45), r = shout ? 25 : 31, ih = shout ? 34 : 46;
      g.fillStyle = '#' + dk.getHexString(); g.beginPath(); g.ellipse(2, 2, r + 4, ih + 4, 0, 0, 7); g.fill(); const gr = g.createLinearGradient(0, -40, 0, 46); gr.addColorStop(.25, '#' + dk.getHexString()); gr.addColorStop(.5, '#' + ic.getHexString()); gr.addColorStop(1, '#' + lt.getHexString()); g.fillStyle = gr; g.beginPath(); g.ellipse(2, 2, r, ih, 0, 0, 7); g.fill();
      g.fillStyle = '#1b1026'; g.beginPath(); g.ellipse(2, 0, r * .42, ih * .48, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(70,45,110,.38)'; g.fillRect(-60, top - 14, 130, 24);
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-s * 11 + 2, -14, 11, 14, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(s * 11 + 2, 24, 6, 7, 0, 0, 7); g.fill(); g.restore();
      g.fillStyle = ink; g.beginPath(); g.moveTo(-50, inn + 14); g.quadraticCurveTo(-22, inn - 22, 8, top - 20); g.quadraticCurveTo(46, top - 20, 68, -20); g.quadraticCurveTo(60, -12, 55, -2); g.quadraticCurveTo(44, top + 6, 8, top - 2); g.quadraticCurveTo(-18, inn - 6, -50, inn + 14); g.fill();
      g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(44, 26); g.quadraticCurveTo(30, 48, 2, 50); g.stroke();
      g.strokeStyle = 'rgba(190,95,90,.75)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-26, inn - 26); g.quadraticCurveTo(10, top - 34, 46, top - 14); g.stroke();
    }
    g.strokeStyle = ink; g.lineWidth = 15; g.beginPath(); // brow
    if (hurt) { g.moveTo(-34, -78); g.quadraticCurveTo(10, -72, 50, -48); } else if (fierce) { g.moveTo(-50, -46); g.quadraticCurveTo(6, -78, 58, -88); } else { g.moveTo(-40, -76); g.quadraticCurveTo(10, -98, 56, -80); } g.stroke(); g.restore();
  }
  g.strokeStyle = 'rgba(178,92,88,.9)'; g.lineWidth = 5; g.beginPath(); g.moveTo(262, 352); g.lineTo(254, 366); g.stroke();
  g.strokeStyle = ink; g.lineWidth = 7;
  if (shout || hurt) { g.fillStyle = '#7a2038'; g.beginPath(); g.moveTo(214, 410); g.quadraticCurveTo(256, 400, 298, 410); g.quadraticCurveTo(292, 462, 256, 466); g.quadraticCurveTo(220, 462, 214, 410); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.fillRect(224, 409, 64, 11); g.fillStyle = '#ff7d8c'; g.beginPath(); g.ellipse(256, 456, 20, 9, 0, 0, 7); g.fill(); }
  else if (fierce) { g.beginPath(); g.moveTo(224, 424); g.quadraticCurveTo(256, 418, 290, 414); g.stroke(); } else { g.beginPath(); g.moveTo(228, 418); g.quadraticCurveTo(256, 430, 288, 414); g.stroke(); }
  g.strokeStyle = 'rgba(240,120,110,.55)'; g.lineWidth = 5; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(256 + s * 120 + i * 13 - 13, 326); g.lineTo(256 + s * 120 + i * 13 - 20, 340); g.stroke(); }
}

// ---- poses. Euler degrees per bone, authored as if arms hang straight down; +Z is forward
const m = (a) => [a[0], -a[1], -a[2]];
const P = (o) => { const r = {}; for (const k in o) { if (k === 'armU' || k === 'armL' || k === 'legU' || k === 'legL' || k === 'foot' || k === 'hand') { r[k + '_L'] = o[k]; r[k + '_R'] = m(o[k]); } else r[k] = o[k]; } return r; };
// casting poses come from Skybreaker's rig: s = arm [forward, twist, out], e = elbow, h = leg, k = knee, a = ankle, sp/ch/hd = spine, chest, head
const CAST = o => { const r = { spine: o.sp || Z0, chest: o.ch || Z0, neck: (o.hd || Z0).map(v => v * .4), head: (o.hd || Z0).map(v => v * .6) }; for (const [S, s] of [['L', 1], ['R', -1]]) { const a = o['s' + S], h = o['h' + S]; r['armU_' + S] = [-a[0], s * a[1], s * a[2]]; r['armL_' + S] = [-o['e' + S], 0, 0]; r['hand_' + S] = [o.open?.includes(S) ? -62 : 0, 0, 0]; r['legU_' + S] = [-h[0], s * h[1], s * h[2]]; r['legL_' + S] = [o['k' + S], 0, 0]; r['foot_' + S] = [o['a' + S] || 0, 0, 0]; } if (o.open) r.open = 1; return r; }, Z0 = [0, 0, 0];
const BEAM = CAST({ sL: [84, 0, -14], sR: [84, 0, -14], eL: 12, eR: 12, hL: [36, 4, 12], hR: [-16, 6, 14], kL: 62, kR: 24, aL: 20, aR: 36, ch: [8, 0, 0], sp: [6, 0, 0], hd: [-10, 0, 0], open: 'LR' });
export const POSES = {
  stand: P({ _hips: -.026, armU: [6, 0, 14], armL: [-22, 0, 0], legU: [-4, 0, 7], legL: [8, 0, 0], foot: [-4, 0, 0], chest: [-3, 0, 0] }),
  idle: P({ hips: [6, -28, 0], chest: [8, 6, 0], head: [-8, 22, 0], armU_L: [-48, 0, 24], armL_L: [-88, 0, -10], armU_R: [-14, 0, -30], armL_R: [-112, 0, 10], legU_L: [-34, 0, 10], legL_L: [46, 0, 0], legU_R: [6, 0, -14], legL_R: [38, 0, 0], foot: [18, 0, 0] }),
  fly: P({ hips: [0, 0, 0], chest: [-10, 0, 0], neck: [-22, 0, 0], head: [-34, 0, 0], armU: [26, 0, 16], armL: [-14, 0, 0], legU_L: [4, 0, 4], legU_R: [-22, 0, -4], legL_L: [10, 0, 0], legL_R: [52, 0, 0], foot: [48, 0, 0] }),
  dash: P({ chest: [-6, 12, 0], neck: [-24, 0, 0], head: [-38, -8, 0], armU_R: [-172, 0, -8], armL_R: [-6, 0, 0], armU_L: [28, 0, 12], armL_L: [-40, 0, 0], legU_L: [6, 0, 3], legU_R: [2, 0, -3], legL_L: [6, 0, 0], legL_R: [22, 0, 0], foot: [58, 0, 0] }),
  charge: CAST({ sL: [-16, 0, 44], sR: [-16, 0, 44], eL: 74, eR: 74, hL: [14, 14, 22], hR: [8, 14, 22], kL: 34, kR: 40, ch: [-10, 0, 0], hd: [-14, 0, 0], sp: [6, 0, 0] }),
  blastL: CAST({ sR: [-30, 0, 32], sL: [90, 0, 4], eR: 80, eL: 6, hR: [30, 4, 8], hL: [-12, 6, 10], kR: 50, kL: 26, aR: 24, aL: 34, ch: [0, -26, 0], sp: [0, -14, 0], hd: [0, 34, 0], open: 'L' }),
  blastR: CAST({ sL: [-30, 0, 32], sR: [90, 0, 4], eL: 80, eR: 6, hL: [30, 4, 8], hR: [-12, 6, 10], kL: 50, kR: 26, aL: 24, aR: 34, ch: [0, 26, 0], sp: [0, 14, 0], hd: [0, -34, 0], open: 'R' }),
  beamCharge: CAST({ sL: [52, 0, -44], sR: [-22, 0, 16], eL: 78, eR: 92, hL: [58, 10, 14], hR: [-4, 10, 20], kL: 84, kR: 46, aL: 10, aR: 24, sp: [10, -24, 0], ch: [10, -36, 0], hd: [-12, 56, 0], open: 'LR' }), // coiled back, ball held at the hip
  beamFire: BEAM,
  discCharge: CAST({ sR: [172, 0, 20], sL: [40, 0, 40], eR: 16, eL: 60, hL: [30, 4, 8], hR: [-10, 6, 10], kL: 54, kR: 22, aL: 24, aR: 34, ch: [-4, -28, 0], sp: [0, -12, 0], hd: [0, 30, 0], open: 'R' }),
  discThrow: CAST({ sR: [60, 0, -30], sL: [-40, 0, 34], eR: 4, eL: 60, hL: [34, 4, 8], hR: [-18, 6, 10], kL: 50, kR: 18, aL: 24, aR: 36, ch: [14, 40, 0], sp: [6, 18, 0], hd: [-10, -40, 0], open: 'R' }),
  orbCharge: CAST({ sL: [168, 0, 16], sR: [168, 0, 16], eL: 10, eR: 10, hL: [18, 6, 10], hR: [-6, 6, 12], kL: 40, kR: 26, aL: 30, aR: 36, ch: [-12, 0, 0], sp: [-6, 0, 0], hd: [-20, 0, 0], open: 'LR' }),
  orbThrow: CAST({ sL: [58, 0, 10], sR: [62, 0, 8], eL: 6, eR: 6, hL: [30, 4, 8], hR: [-24, 6, 10], kL: 40, kR: 20, aL: 30, aR: 40, ch: [26, 0, 0], sp: [16, 0, 0], hd: [-24, 0, 0], open: 'LR' }),
  mouthCharge: CAST({ sL: [-24, 0, 40], sR: [-24, 0, 40], eL: 72, eR: 72, hL: [34, 8, 16], hR: [-6, 8, 18], kL: 54, kR: 38, aL: 14, aR: 24, ch: [-16, 0, 0], sp: [-10, 0, 0], hd: [-24, 0, 0] }),
  mouthFire: CAST({ sL: [-52, 0, 34], sR: [-52, 0, 34], eL: 20, eR: 20, hL: [36, 6, 14], hR: [-22, 6, 16], kL: 56, kR: 22, aL: 18, aR: 36, ch: [16, 0, 0], sp: [12, 0, 0], hd: [-22, 0, 0], open: 'LR' }),
  grab: CAST({ sL: [80, 0, 22], sR: [80, 0, 22], eL: 18, eR: 18, hL: [38, 4, 10], hR: [-22, 6, 12], kL: 50, kR: 26, aL: 20, aR: 36, ch: [14, 0, 0], sp: [8, 0, 0], hd: [-18, 0, 0], open: 'LR' }),
  grabHold: CAST({ sR: [112, 0, -6], sL: [-22, 0, 34], eR: 6, eL: 82, hL: [22, 6, 14], hR: [-14, 6, 16], kL: 34, kR: 20, aL: 14, aR: 24, ch: [-6, 18, 0], sp: [0, 8, 0], hd: [4, -20, 0] }),
  grabRam: CAST({ sL: [104, 0, -8], sR: [104, 0, -8], eL: 14, eR: 14, hL: [10, 4, 8], hR: [-16, 4, 8], kL: 16, kR: 46, aL: 40, aR: 44, ch: [8, 0, 0], sp: [4, 0, 0], hd: [-34, 0, 0] }),
  novaCharge: CAST({ sL: [62, 0, -46], sR: [62, 0, -46], eL: 104, eR: 104, hL: [78, 6, 10], hR: [62, 6, 10], kL: 104, kR: 96, aL: 20, aR: 26, ch: [26, 0, 0], sp: [16, 0, 0], hd: [18, 0, 0] }), // curled up around it
  novaFire: CAST({ sL: [14, 0, 92], sR: [14, 0, 92], eL: 6, eR: 6, hL: [6, 10, 26], hR: [-14, 10, 26], kL: 26, kR: 34, aL: 36, aR: 36, ch: [-20, 0, 0], sp: [-10, 0, 0], hd: [-22, 0, 0], open: 'LR' }),
  fingerAim: Object.assign(CAST({ sL: [-18, 0, 34], sR: [90, 0, 4], eL: 84, eR: 2, hL: [14, 4, 8], hR: [-6, 6, 10], kL: 28, kR: 20, aL: 24, aR: 30, ch: [0, 26, 0], sp: [0, 14, 0], hd: [0, -36, 0] }), { point: 1 }),
  fingerFire: Object.assign(CAST({ sL: [-26, 0, 38], sR: [104, 0, 8], eL: 84, eR: 14, hL: [18, 4, 8], hR: [-14, 6, 10], kL: 30, kR: 22, aL: 24, aR: 34, ch: [-8, 22, 0], sp: [-4, 12, 0], hd: [4, -32, 0] }), { point: 1 }),
  punchR: P({ hips: [12, 44, 0], chest: [8, 34, 0], head: [-10, -66, 0], armU_R: [-94, 24, 0], armL_R: [-2, 0, 0], armU_L: [22, 0, 26], armL_L: [-124, 0, 0], legU_L: [-46, 0, 8], legL_L: [44, 0, 0], legU_R: [28, 0, -8], legL_R: [20, 0, 0], foot: [14, 0, 0] }),
  punchL: P({ hips: [12, -44, 0], chest: [8, -34, 0], head: [-10, 66, 0], armU_L: [-94, -24, 0], armL_L: [-2, 0, 0], armU_R: [22, 0, -26], armL_R: [-124, 0, 0], legU_R: [-46, 0, -8], legL_R: [44, 0, 0], legU_L: [28, 0, 8], legL_L: [20, 0, 0], foot: [14, 0, 0] }),
  guard: P({ hips: [14, -16, 0], chest: [16, 0, 0], head: [6, 14, 0], armU: [-84, -26, 0], armL: [-108, 0, 0], legU: [-40, 0, 12], legL: [70, 0, 0], foot: [10, 0, 0] }),
  hurt: P({ hips: [-16, 14, 0], chest: [-20, -12, 0], head: [-26, 10, 0], armU: [28, 0, 58], armL: [-34, 0, 0], legU_L: [-30, 0, 10], legL_L: [40, 0, 0], legU_R: [8, 0, -14], legL_R: [30, 0, 0], foot: [24, 0, 0] }),
  tumble: P({ hips: [16, 0, 0], chest: [22, 0, 0], head: [24, 0, 0], armU: [-74, 0, 34], armL: [-14, 0, 0], legU_L: [-54, 0, 14], legL_L: [30, 0, 0], legU_R: [-34, 0, -20], legL_R: [18, 0, 0], foot: [30, 0, 0] }),
  ko: P({ hips: [0, 0, 0], chest: [-4, 0, 0], head: [-8, 34, 0], armU: [-14, 0, 74], armL: [-20, 0, 0], legU_L: [-8, 0, 20], legL_L: [6, 0, 0], legU_R: [-30, 0, -12], legL_R: [60, 0, 0], foot: [40, 0, 0] }),
  kick: P({ hips: [-18, 70, 0], chest: [-4, 0, -14], head: [0, -54, 0], armU: [-10, 0, 52], armL: [-70, 0, 0], legU_R: [-96, -20, -30], legL_R: [4, 0, 0], legU_L: [8, 0, 6], legL_L: [30, 0, 0], foot: [36, 0, 0] }),
  smashUp: P({ hips: [-22, 0, 0], chest: [-24, 0, 0], head: [6, 0, 0], armU: [-168, 0, -10], armL: [-46, 0, 0], legU: [14, 0, 12], legL: [62, 0, 0], foot: [30, 0, 0] }),
  smash: P({ hips: [38, 0, 0], chest: [32, 0, 0], head: [-34, 0, 0], armU: [-58, 0, -12], armL: [-8, 0, 0], legU_L: [-60, 0, 12], legL_L: [60, 0, 0], legU_R: [10, 0, -14], legL_R: [40, 0, 0], foot: [20, 0, 0] }),
};
const FIX = { L: new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), -Math.PI / 4), R: new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), Math.PI / 4) }, FIXI = { L: FIX.L.clone().invert(), R: FIX.R.clone().invert() };
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _a = new V(), _b = new V(), _p3 = new V(), Z3 = [0, 0, 0];

// light the face like a smooth egg, so nose and eye sockets do not break the cel shading into blotches
function roundNormals(g, head) { const p = g.attributes.position, n = g.attributes.normal, c = _a.copy(head); c.y += .135; for (let i = 0; i < p.count; i++) { _b.fromBufferAttribute(p, i).sub(c); _b.y *= .7; _b.normalize().multiplyScalar(4).add(_p3.fromBufferAttribute(n, i)).normalize(); n.setXYZ(i, _b.x, _b.y, _b.z); } }

// one normal per point in space, however many faces meet there, so a fattened copy of the mesh has no cracks
const SOFT = {};
function softNormals(g, key) {
  if (SOFT[key]) return SOFT[key]; const p = g.attributes.position, n = g.attributes.normal, m = new Map(), at = i => Math.round(p.getX(i) * 2000) + ',' + Math.round(p.getY(i) * 2000) + ',' + Math.round(p.getZ(i) * 2000), o = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = at(i), s = m.get(k) || [0, 0, 0]; s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); m.set(k, s); }
  for (let i = 0; i < p.count; i++) { const s = m.get(at(i)), l = Math.hypot(...s) || 1; for (let j = 0; j < 3; j++) o[i * 3 + j] = s[j] / l; } return SOFT[key] = new THREE.BufferAttribute(o, 3);
}
// the outline aura: a fattened copy of the body in one flat colour, pushed behind it so only the rim shows. uOut: how much, uOW: width, uMx: full ki, where it swells, licks upward and fills with lightning
const HALO = { vertexShader: `#include <common>
#include <skinning_pars_vertex>
uniform float uTime,uOut,uOW,uMx; varying vec3 vO;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 q=modelViewMatrix*vec4(transformed,1.); vec3 n=normalize(normalMatrix*objectNormal),y=normalize(mat3(modelViewMatrix)*vec3(0.,1.,0.)); float k=max(uOW,-q.z*.0045)*uOut*(.85+.30*sin(position.y*13.-uTime*8.+position.x*8.)+.20*sin(position.y*29.-uTime*14.-position.z*17.))*(1.+.7*max(0.,dot(n,y)));
k*=1.+uMx*(.8+.2*sin(uTime*7.)); float lick=pow(.5+.5*sin(position.x*15.+position.z*11.+position.y*5.-uTime*9.),3.)*(.6+.4*sin(position.x*31.-uTime*13.));
q.xyz+=n*k+y*(uMx*uOut*.28*lick*max(0.,.35+dot(n,y)));
vO=q.xyz-modelViewMatrix[3].xyz; { float d=length(q.xyz); q.xyz*=max(d+.46,length(modelViewMatrix[3].xyz)+.6)/d; } // behind the whole body, or a raised fist's outline would cover the chest
 gl_Position=projectionMatrix*q; }`, fragmentShader: HALO_F };
// the same rig without a fighter behind it: poses a cloned body
export function puppet(root, of) { const b = {}, cur = {}; root.traverse(o => { if (o.isBone) { b[o.name] = o; if (of.cur[o.name]) cur[o.name] = of.cur[o.name].clone(); } }); return Object.assign(Object.create(Model.prototype), { b, cur, pose: of.pose, hipY: of.hipY, uni: { uFlash: { value: 0 } }, finger: {}, open() {} }); }

export class Model {
  constructor(skin = 'hero') {
    this.skin = SKINS[skin]; this.root = new THREE.Group(); this.inner = new THREE.Group(); this.inner.scale.setScalar(SCALE); this.root.add(this.inner);
    const sc = src.scene; sc.updateMatrixWorld(true); const groups = {}, names = ['body', 'fist', 'open']; let oldSk = null;
    sc.traverse(o => { if (o.isSkinnedMesh) { oldSk ||= o.skeleton; let n = o; while (n && !names.includes(n.name.split('_')[0])) n = n.parent; if (n) (groups[n.name.split('_')[0]] ||= []).push(o); } });
    // axis-aligned copy of the skeleton
    this.b = {}; const wp = {}; oldSk.bones.forEach(b => { wp[b.name] = b.getWorldPosition(new V()); const n = new THREE.Bone(); n.name = b.name; this.b[b.name] = n; });
    const bones = oldSk.bones.map(b => { const n = this.b[b.name], p = this.b[b.parent?.name]; n.position.copy(wp[b.name]); if (p) { n.position.sub(wp[b.parent.name]); p.add(n); } else this.inner.add(n); return n; });
    this.inner.position.y = 0; this.hip0 = this.b.hips.position.clone(); this.b.hips.position.set(0, 0, 0); this.off = wp.hips.clone();
    this.pal = PAL.map(k => new THREE.Color(this.skin[k] || '#ffffff')); this.pal[1] = this.pal[0]; this.canvas = faceCanvas(); this.faceTex = new THREE.CanvasTexture(this.canvas); this.faceTex.flipY = false; this.faceTex.anisotropy = 8;
    this.uni = { uPal: { value: this.pal }, uFace: { value: this.faceTex }, uFlash: { value: 0 }, uGlow: { value: 0 }, uRim: { value: new THREE.Color() }, uRimK: { value: 0 }, uVeil: { value: 0 }, uTime: U.uTime, uOut: { value: 0 }, uOW: { value: .11 }, uMx: { value: 0 }, uOC: { value: new THREE.Color() } }; this.rim = [];
    this.mat = toon({
      uniforms: this.uni, vpars: 'attribute float aPal; varying float vP;', vmain: 'vP=aPal;', fpars: 'varying float vP; uniform vec3 uPal[12],uRim; uniform sampler2D uFace; uniform float uFlash,uGlow,uRimK,uVeil;',
      color: `int id=int(vP+.5); col=uPal[id]; edge=.35; if(id<2){ SH=vec3(.86,.64,.74); RO=.56; HT=.4; } else if(id==7||id==4){ RO=.36; } else { RO=.80; HT=.6; float wv=sin(vL.x*70.+vL.y*22.)*sin(vL.y*70.-vL.z*22.); N=bump(vW,N,wv*.006*smoothstep(26.,7.,distance(vW,cameraPosition))+tri(vL*.35,normalize(vLN)).g*.09); } SH*=1.+.55*uNight; if(id==1){ N=normalize(N+normalize(cameraPosition-vW)*.35+normalize(vW)*.25); vec4 t=texture2D(uFace,vU); col=mix(col,t.rgb/max(t.a,.01),t.a); glow=.12+t.a*.45; }
vec3 V=normalize(cameraPosition-vW);
float rim=step(.66,1.-dot(N,V))*step(.0,dot(N,uSun)); if(id!=1)col=mix(col,min(col*1.2+.12,vec3(1.)),rim*.7); if(uRimK>0.){ float q=uRimK*smoothstep(.38,.62,1.-dot(N,V)); col=mix(col,uRim,q); glow=max(glow,q); hdr=q*.4; } float kr=smoothstep(.55,.80,1.-dot(N,V))*smoothstep(-.35,.45,dot(N,uSun))*uKeyK; if(id!=1)RF=vec4(min(col*uKey*1.2+uKey*.22,vec3(1.)),kr*(.35+.35*uNight)); if(uFlash>0.){ col=mix(col,vec3(1.),uFlash); glow=max(glow,uFlash); hdr=max(hdr,.02); } if(uVeil>0.){ if(abs(dot(N,V))>.52)discard; col=vec3(.66,.93,1.); glow=1.; edge=0.; hdr=.15; RF=vec4(0.); }` });
    this.ink = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...this.uni, uStyle: U.uStyle }, vertexShader: `#include <common>
#include <skinning_pars_vertex>
attribute float aPal; varying float vP; uniform float uStyle;
void main(){ vP=aPal;
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vec4 q=modelViewMatrix*vec4(transformed,1.); float k=clamp(-q.z*.0016,.012,.09)*(aPal>.5&&aPal<1.5?.7:1.)*(uStyle>2.5?1.2:uStyle>.5&&uStyle<1.5?1.5:1.); q.xyz+=normalize(normalMatrix*objectNormal)*k; gl_Position=projectionMatrix*q; }`, fragmentShader: 'varying float vP; uniform vec3 uPal[12]; uniform float uVeil,uStyle; void main(){ if(uVeil>0.||uStyle>1.5&&uStyle<2.5)discard; gl_FragColor=vec4((uPal[int(vP+.5)]*vec3(.20,.15,.26)+vec3(.06,.03,.09))*(uStyle>.5?.4:1.),0.); }' });
    this.halo = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: this.uni, ...HALO });
    const inv = bones.map(b => new THREE.Matrix4().makeTranslation(wp[b.name].clone().negate())); this.sk = new THREE.Skeleton(bones, inv); this.mesh = {};
    for (const n in groups) {
      const gs = groups[n].map(o => { const g = o.geometry.clone(); for (const k in g.attributes) if (!['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].includes(k)) g.deleteAttribute(k); const id = PAL.indexOf(o.material.name.split('.')[0]); if (id === 1) roundNormals(g, wp.head); g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id), 1)); return g; });
      const g = mergeGeometries(gs), mk = mat => { const s = new THREE.SkinnedMesh(g, mat); s.bind(this.sk, new THREE.Matrix4()); s.frustumCulled = false; this.inner.add(s); return s; };
      const a = mk(this.mat), o = mk(this.ink); a.castShadow = a.receiveShadow = true; this.mesh[n] = [a, o];
      const h = new THREE.BufferGeometry(); for (const k of ['position', 'skinIndex', 'skinWeight']) h.setAttribute(k, g.attributes[k]); h.setAttribute('normal', softNormals(g, n)); h.setIndex(g.index); const hg = new THREE.Group(), s = mk(this.halo); this.inner.add(hg); s.geometry = h; hg.add(s); this.rim.push(s); this.mesh[n].push(hg); // in a group: the hand swap and the aura each switch their own
    }
    { // pointing finger, shown with the fist. The arm hangs 45 degrees out in the rest pose
      const g = new THREE.CapsuleGeometry(.0125, .075, 4, 10).rotateZ(-Math.PI / 4).translate(-.105, -.090, .022); g.setAttribute('aPal', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1));
      this.finger = new THREE.Group(); this.finger.scale.setScalar(1.17); /* HAND in blender/build_fighter.py */ this.finger.visible = false; for (const mt of [this.mat, this.ink, this.halo]) { const o = new THREE.Mesh(g, mt); o.frustumCulled = false; this.finger.add(o); if (mt === this.halo) this.rim.push(o); } this.b.hand_R.add(this.finger); }
    this.hair = new Hair(this.b.head, this.uni); this.rim.push(this.hair.rim); this.outline(0);
    this.cur = {}; for (const k in this.b) this.cur[k] = new THREE.Quaternion(); this.hipY = 0; this.scarf = null; this.expr = ''; this.blink = 2; this.setForm(0); this.setPose('stand'); this.open(false);
  }
  open(v) { if (this.isOpen === v) return; this.isOpen = v; for (const o of this.mesh.fist) o.visible = !v; for (const o of this.mesh.open) o.visible = v; }
  outline(k, max = 0) { this.uni.uOut.value = k; this.uni.uMx.value = max; for (const o of this.rim) o.visible = k > .05; }
  setForm(i) { const f = FORMS[i]; this.form = i; this.hair.style(f.hair); this.pal[10].set(f.col || this.skin.hair); this.pal[11].set(f.streak || this.skin.streak); this.eye = f.eye || this.skin.eye; this.uni.uGlow.value = f.col ? .55 + i * .08 : 0; this.expr = ''; }
  face(e) { const k = e + this.eye; if (k === this.expr) return; this.expr = k; drawFace(this.canvas, e, this.eye); this.faceTex.needsUpdate = true; }
  setPose(n) { this.pose = n; }
  update(dt, t, { sharp = 12, run = 0, runT = 0, sway = 1 } = {}) {
    const ps = POSES[this.pose], k = 1 - Math.exp(-sharp * dt); this.open(!!ps.open); this.finger.visible = !!ps.point;
    for (const n in this.b) {
      if (n.startsWith('scarf')) continue; let r = ps[n] || Z3, x = r[0], y = r[1], z = r[2];
      if (run) { const s = Math.sin(runT), c = Math.sin(runT + Math.PI); if (n === 'legU_L') x = -12 + s * -52; else if (n === 'legU_R') x = -12 + c * -52; else if (n === 'legL_L') x = 48 + Math.cos(runT) * -42; else if (n === 'legL_R') x = 48 + Math.cos(runT + Math.PI) * -42; else if (n === 'armU_L') { x = s * 46; z = 14; } else if (n === 'armU_R') { x = c * 46; z = -14; } else if (n.startsWith('armL')) x = -92; else if (n === 'hips') { x = 14; y = s * 9; } else if (n === 'chest') { x = 8; y = -s * 16; } else if (n === 'head') { x = -16; y = s * 7; } }
      else if (sway) { const w = Math.sin(t * 2.1) * sway; if (n === 'chest') x += w * 1.8; else if (n.startsWith('armU')) z += (n.endsWith('L') ? 1 : -1) * w * 2; else if (n.startsWith('legL')) x += Math.sin(t * 1.7 + (n.endsWith('L') ? 0 : 1)) * 2.5 * sway; }
      _q.setFromEuler(_e.set(x * D, y * D, z * D, 'YXZ')); const s = n.slice(-1); if (n.startsWith('armU')) _q.multiply(FIX[s]); else if (n.startsWith('armL') || n.startsWith('hand')) _q.premultiply(FIXI[s]).multiply(FIX[s]);
      this.cur[n].slerp(_q, k); this.b[n].quaternion.copy(this.cur[n]);
    }
    this.hipY += (((ps._hips || 0) + (run ? Math.abs(Math.cos(runT)) * .05 : 0)) - this.hipY) * k; this.b.hips.position.y = this.hipY;
    if (this.uni.uFlash.value > 0) this.uni.uFlash.value = Math.max(0, this.uni.uFlash.value - dt * 5);
  }
  // cloth tail: verlet chain in world space
  cloth(dt, up, t) {
    this.hair.update(dt, t, up, /harge/.test(this.pose));
    const B = [0, 1, 2, 3, 4].map(i => this.b['scarf' + i]), L = .155 * SCALE; B[0].parent.getWorldPosition(_a); this.root.updateMatrixWorld(true); const head = B[0].getWorldPosition(new V());
    if (!this.scarf || this.scarf[0].p.distanceTo(head) > 60) this.scarf = [0, 1, 2, 3, 4, 5].map(i => { const p = head.clone().addScaledVector(up, -i * L * .5); return { p, o: p.clone() }; });
    const S = this.scarf; S[0].p.copy(head); const back = _b.set(0, 0, -1).applyQuaternion(this.root.quaternion).clone(); const h = Math.min(dt, .033);
    for (let i = 1; i < 6; i++) { const s = S[i], v = _a.copy(s.p).sub(s.o).multiplyScalar(.90); s.o.copy(s.p); s.p.add(v).addScaledVector(up, (-9 + Math.sin(t * 5 + i * 1.1) * 7) * h * h * 4).addScaledVector(back, (15 + Math.sin(t * 3.3 + i) * 8) * h * h * 4); }
    for (let k = 0; k < 4; k++) for (let i = 1; i < 6; i++) { const a = S[i - 1].p, b = S[i].p, d = _a.copy(b).sub(a), l = d.length() || 1; b.copy(a).addScaledVector(d, L / l); }
    for (let i = 0; i < 5; i++) { B[i].parent.getWorldQuaternion(_p); const rest = _a.set(0, -.22, -.975).normalize().applyQuaternion(_p), dir = _b.copy(S[i + 1].p).sub(S[i].p).normalize(); _q.setFromUnitVectors(rest, dir).multiply(_p); B[i].quaternion.copy(_p.invert().multiply(_q)); B[i].updateMatrixWorld(true); }
  }
  mouth(out) { return this.b.head.localToWorld(out.set(0, .0585, .135)); }
  bonePos(n, out) { return this.b[n].getWorldPosition(out); }
}
