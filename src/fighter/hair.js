// Strand hair: every strand is an instanced camera-facing ribbon, bent in the vertex shader.
// Guides give each style its silhouette; strands grow from the whole scalp and gather into the tufts of the nearest guide.
// Coordinates are model space (y up, z forward), before SCALE. The meshes hang off the head bone.
import * as THREE from 'three';
import { toon, U } from '../world/toon.js';
const V = THREE.Vector3, RAD = Math.PI / 180, SEG = 12;
const ORIGIN = new V(0, 1.56, -.005), FIT = .90; // head bone in these coordinates, and head size: HEAD0 and HEAD in blender/build_fighter.py
const C = new V(0, 1.735, -.002), R = new V(.117, .127, .124); // skull ellipsoid
const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const hash = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const dirOf = (az, el) => new V(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD)); // az 0 = front, 90 = +x
const scalp = (d, r = 1.10) => d.clone().multiply(R).multiplyScalar(r).add(C);
const hairline = az => { const f = (1 + Math.cos(az * RAD)) / 2, a = Math.abs(((az + 540) % 360) - 180); let lo = -38 + 76 * f ** .8; if (a > 86 && a < 122) lo = Math.max(lo, -2); if (a > 64 && a <= 86) lo = -12; return lo; };

// guide: root az/el, start direction, length, curl (added with t^2), streak flag, sub-tufts
const guide = (az, el, d, len, curl, streak, tufts = 3) => ({ root: dirOf(az, el), d: d.normalize(), len, curl, streak, tufts });
const v = (x, y, z) => new V(x, y, z);
// lock(root az/el, three control points relative to the root, swell in the middle, streak flag, sub-tufts); both() mirrors left and right
const locks = f => { const g = []; f((az, el, a, b, c, fat = 1.6, streak = 0, tufts = 2, solo = 0) => { const A = v(...a), T = v(...c); g.push({ ...guide(az, el, A.clone(), T.length(), v(0, 0, 0), streak, tufts), pts: [A, v(...b), T], fat, solo }); }, h => { h(-1); h(1); }); return g; };
// like lock, but with the middle and tip in model space
const aimed = lock => (az, el, a, m, t, ...o) => { const P = scalp(dirOf(az, el)); lock(az, el, a, v(...m).sub(P).toArray(), v(...t).sub(P).toArray(), ...o); };
// free-flowing hair: lifts at the roots, falls over head, shoulders and back. end: height of the tips, lift: root volume, flick: how far the ends turn out, crest: some locks that rise first
const flow = ({ end: e, lift: l, flick: f, crest, wind, under }) => locks((lock, both) => {
  const to = aimed(lock);
  if (crest) { lock(-4, 62, [-.01, .15, .02], [.00, .30, -.10], [.06, .34, -.36], 2); lock(-44, 58, [-.08, .13, 0], [-.16, .22, -.10], [-.20, .22, -.34], 1.9); lock(38, 60, [.07, .14, 0], [.17, .24, -.10], [.27, .20, -.34], 1.9); lock(176, 76, [.01, .15, -.12], [.03, .22, -.38], [.10, .06, -.72], 2.6); both(s => lock(s * 92, 50, [s * .12, .06, -.05], [s * .22, .02, -.20], [s * .32, -.10, -.44], 2.2)); }
  else { to(180, 72, [0, .05 + l, -.12], [.02 + l * .3, 1.66 + l * 1.2, -.36 - l * .8], [.04 + f * .4, e + .10 + f * .5, -.34 - f], 3); both(s => to(s * 65, 62, [s * .10, .04 + l, -.03], [s * .24, 1.66 + l * 1.3, -.10 - l], [s * (.27 + f * .5) + f * .3, e + .28 + f * .6, -.24 - f * .5], 2.4, s < 0 && !under ? 1 : 0)); }
  both(s => to(s * 125, crest ? 38 : 52, [s * .09, .03 + l * .8, -.10], [s * .24, 1.56 + (wind ? .12 : 0), -.26 - f * .3], [s * (.25 + f * .5) + f * .3, e + .08 + f * .4, -.32 - f], 2.8)); both(s => to(s * 150, 18, [s * .04, -.02, -.10], [s * .13, 1.44, -.28], [s * (.13 + f * .4) + f * .3, e + f * .1, -.30 - f], 2.8));
  to(180, crest ? 28 : 14, [0, -.02 + l * .4, -.13], [.01, 1.42, -.31], [.03, e - .06, -.32 - f], 3); to(180, -20, [0, -.06, -.05], [0, 1.36, -.24], [0, e + .12, -.27 - f * .5], 3, under);
  both(s => to(s * 105, 16, [s * .06, -.05, -.04], [s * .20, 1.50, -.15], [s * (.23 + f * .5), e + .22, -.25 - f * .6], 2.2, under));
  if (wind) { // brushed back off the face, one loose strand
    to(-22, 50, [-.04, .12, .05], [-.17, 1.92, -.04], [-.30, 1.70, -.34], 2); to(18, 50, [.06, .14, .05], [.20, 1.96, -.04], [.38, 1.78, -.38], 2); to(-4, 42, [.02, .06, .07], [.10, 1.80, .15], [.10, 1.58, .12], 1, under, 1);
    both(s => to(s * 78, 24, [s * .08, .01, .01], [s * .21, 1.62, -.08], [s * .31, 1.30, -.28], 2));
  } else { // parted fringe, locks over the front of the shoulders
    to(-24, 50, [-.07, .04 + l * .6, .05], [-.21, 1.76, .08], [-.20, 1.48, .06], 1.4); to(20, 50, [.08, .05 + l * .6, .05], [.22, 1.78, .07], [.21, 1.44, .05], 1.4); to(8, 42, [.05, .04, .05], [.17, 1.78, .11], [.16, 1.56, .09], 1, under, 1);
    both(s => to(s * 78, 22, [s * .07, 0, .03], [s * .20, 1.56, .06], [s * .20, 1.20, .14], 1.6));
  }
});
const cache = {};
const STYLES = {
  // wind-swept to one side, long bangs
  hairA: { n: 16000, locks: 170, w: .0014, ink: .8, push: .15, make: () => [
    [-32, 40, -.55, -.42, .62, .165, .10, -.60, -.05], [-9, 42, -.35, -.05, .80, .180, -.15, -.80, -.10], [14, 42, .30, .10, .80, .150, .35, -.65, -.05, 1], [34, 36, .72, -.10, .52, .150, .25, -.72, -.10],
    [-54, 26, -.80, -.45, .32, .165, .05, -.50, 0], [56, 24, .85, -.40, .25, .155, -.05, -.45, 0], [-80, 14, -.62, -.8, .12, .125, .12, -.2, .1], [80, 14, .62, -.8, .12, .125, -.12, -.2, .1],
    [-24, 58, -.45, .35, .75, .200, -.20, -.75, -.1], [22, 60, .55, .55, .50, .225, .55, -.30, -.25], [-20, 76, -.05, .95, .30, .215, .65, -.15, -.35], [44, 52, .95, .55, .15, .230, .35, -.30, -.30, 1], [-52, 52, -.62, .75, .10, .195, .45, -.05, -.35],
    [60, 74, .65, .90, -.10, .260, .70, -.20, -.40], [180, 78, .30, .95, -.40, .250, .60, -.15, -.40], [94, 46, 1, .40, -.25, .240, .20, -.28, -.40], [-94, 44, -.90, .45, -.30, .200, .15, -.12, -.45],
    [138, 54, .70, .65, -.75, .260, .35, -.28, -.35], [-138, 54, -.45, .65, -.85, .240, .25, -.22, -.45], [108, 20, .90, -.05, -.50, .195, 0, -.32, -.35], [-108, 20, -.85, -.05, -.55, .180, .05, -.32, -.35],
    [150, 22, .50, .05, -.95, .220, .15, -.38, -.25], [-150, 22, -.40, 0, -.95, .210, .05, -.38, -.25], [180, 40, .15, .35, -1, .240, .20, -.36, -.30], [180, 2, .05, -.40, -.9, .190, .05, -.32, .15], [138, -8, .45, -.60, -.65, .165, 0, -.22, .2], [-138, -8, -.45, -.60, -.65, .165, 0, -.22, .2], [165, -26, .2, -.8, -.5, .13, 0, -.1, .15], [-165, -26, -.2, -.8, -.5, .13, 0, -.1, .15],
  ].map(a => guide(a[0], a[1], v(a[2], a[3], a[4]), a[5], v(a[6], a[7], a[8]), a[9])) },
  // lifted flame
  hairB: { n: 16000, locks: 80, w: .0014, ink: .8, push: .15, make: () => { const g = [], r = rng(11); rings(g, r, [[1, 90, 1, .0, .40], [7, 66, 1, .34, .37], [10, 42, .95, .62, .30], [11, 18, .70, .85, .22], [6, -12, -.25, .8, .17, 1]]); temples(g, .15); bangs(g, [[-30, -.55, .185], [6, .12, .125], [32, .60, .160]]); return g; } },
  // gale: side part, a long fringe sweeping across the brow, full crown, smooth layers that curve out to one side
  hairD: { n: 18000, locks: 72, w: .0016, ink: .6, push: .16, clean: .75, flow: 1.2, body: 2.6, make: () => locks((lock, both) => { const to = aimed(lock);
    to(-3, 44, [-.10, .05, .10], [-.03, 1.47, .26], [.085, 1.70, .23], .6, 0, 1, 1); // the one curl in front of the face
    to(-16, 49, [.04, .10, .08], [.15, 1.87, .17], [.23, 1.55, .12], 1.7, 1); to(12, 49, [.06, .09, .07], [.22, 1.90, .10], [.35, 1.54, -.02], 1.8); to(40, 44, [.09, .06, .03], [.27, 1.78, -.02], [.42, 1.44, -.22], 1.8); to(-42, 46, [-.08, .06, .04], [-.22, 1.80, .03], [-.31, 1.50, -.06], 1.7);
    to(0, 70, [.03, .07, -.06], [.08, 1.97, -.32], [.24, 1.66, -.76], 2.6); to(180, 62, [0, .08, -.14], [.04, 1.80, -.46], [.24, 1.38, -.90], 2.8); both(s => to(s * 66, 60, [s * .10, .08, -.04], [s * .27, 1.84, -.20], [s * .37 + .08, 1.47, -.60], 2.4));
    both(s => to(s * 128, 42, [s * .09, .03, -.12], [s * .23, 1.56, -.32], [s * .34 + .14, 1.18, -.76], 2.8)); both(s => to(s * 104, 16, [s * .07, -.03, -.05], [s * .21, 1.50, -.18], [s * .36 + .08, 1.24, -.50], 2.2));
    to(180, 16, [0, -.01, -.14], [.00, 1.36, -.28], [.18, 1.02, -.78], 3); both(s => to(s * 152, 10, [s * .05, -.03, -.11], [s * .13, 1.36, -.26], [s * .22 + .16, .98, -.68], 2.8)); to(180, -20, [0, -.06, -.05], [0, 1.34, -.23], [.10, 1.02, -.38], 2.8);
    both(s => to(s * 80, 14, [s * .05, -.05, .02], [s * .17, 1.52, .05], [s * .15, 1.24, .11], 1.4)); }) },
  // free-flowing to the thighs under a crest of rising spikes, coloured under-layer
  hairC: { n: 32000, locks: 280, w: .00115, ink: .8, push: .24, clean: 1, flow: 1, make: () => flow({ end: .80, lift: .05, flick: .10, crest: 1, under: 1 }) },
  // crown and comet: tall swept crest, forelock, and a layered mane of broad locks that fall, then flick out, over a coloured under-layer
  oldC: { n: 32000, w: .00115, ink: .8, push: .24, clean: 1, old: 1, make: () => locks((lock, both) => {
    // crest, swept towards +x with uneven spikes
    lock(4, 64, [.00, .21, .02], [.06, .42, -.12], [.17, .56, -.42], 3.0); lock(-42, 60, [-.09, .16, .01], [-.12, .31, -.10], [-.05, .45, -.34], 2.6); lock(46, 58, [.10, .14, 0], [.24, .24, -.10], [.38, .31, -.32], 2.6);
    lock(180, 76, [.01, .20, -.13], [.06, .33, -.36], [.16, .38, -.70], 3.0); lock(-88, 52, [-.14, .09, -.03], [-.26, .17, -.16], [-.27, .30, -.40], 2.6); lock(92, 48, [.15, .06, -.04], [.31, .08, -.18], [.47, .11, -.44], 2.6);
    lock(-136, 52, [-.12, .08, -.16], [-.23, .11, -.40], [-.23, .23, -.72], 3.0); lock(138, 50, [.12, .08, -.16], [.27, .06, -.38], [.42, .07, -.68], 3.0); lock(-102, 24, [-.13, .00, -.07], [-.24, -.07, -.21], [-.36, .00, -.44], 2.6); lock(104, 20, [.14, -.02, -.07], [.25, -.16, -.20], [.41, -.17, -.42], 2.6);
    // mane: upper layer, then the longer coloured one below. The upper locks overlap into one sheet that splits at the ends
    lock(176, 32, [0, .06, -.24], [.03, -.36, -.40], [.12, -.60, -.78], 7); lock(-150, 28, [-.09, .05, -.21], [-.16, -.40, -.34], [-.19, -.70, -.64], 6.5); lock(148, 26, [.10, .04, -.20], [.21, -.34, -.33], [.38, -.50, -.66], 6.5);
    lock(-126, 14, [-.13, .00, -.12], [-.25, -.40, -.20], [-.35, -.58, -.46], 5); lock(126, 12, [.13, 0, -.12], [.27, -.38, -.20], [.46, -.52, -.44], 5);
    lock(180, -6, [0, -.06, -.18], [.02, -.72, -.24], [.12, -1.04, -.66], 7, 1); lock(-154, -4, [-.07, -.05, -.17], [-.14, -.72, -.20], [-.12, -1.10, -.54], 6.5); lock(154, -4, [.07, -.05, -.17], [.17, -.64, -.20], [.35, -.90, -.54], 6.5); both(s => lock(s * 124, -6, [s * .10, -.05, -.09], [s * .20, -.48, -.12], [s * .30 + .05, -.76, -.34], 4.5, 1));
    // fringe swept to one side, side locks
    lock(-14, 48, [.05, .09, .10], [.16, .02, .15], [.17, -.13, .08], 1.7); lock(14, 46, [.07, .07, .09], [.17, 0, .12], [.21, -.13, .03], 1.7); lock(40, 42, [.09, .05, .06], [.18, -.01, .07], [.21, -.16, -.02], 1.6);
    lock(-34, 46, [-.05, .08, .08], [-.12, .01, .13], [-.10, -.17, .08], 1.7); lock(-56, 38, [-.08, .05, .05], [-.15, -.03, .07], [-.15, -.22, .03], 1.6); lock(3, 42, [0, .04, .06], [.03, -.03, .09], [.00, -.13, .05], 1.2, 1, 1);
    both(s => lock(s * 82, 10, [s * .05, -.07, .02], [s * .06, -.22, .05], [s * .10, -.38, .09], 1.3, 0, 1)); }) },
};

export const HALO_F = `uniform vec3 uOC; uniform float uVeil,uMx,uTime; varying vec3 vO;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ln(vec2 p){ vec2 i=floor(p),f=fract(p); return mix(mix(hs(i),hs(i+vec2(1.,0.)),f.x),mix(hs(i+vec2(0.,1.)),hs(i+1.),f.x),f.y); }
float vn(vec2 p){ vec2 f=fract(p); return ln(floor(p)+f*f*(3.-2.*f)); }
void main(){ if(uVeil>0.)discard; vec3 c=uOC*1.7;
  if(uMx>.01){ // full ki: energy streams up through the outline, and lightning jumps about in it
    float n=vn(vO.xy*vec2(5.,2.6)-vec2(0.,uTime*9.))*.65+vn(vO.xy*vec2(11.,6.)-vec2(0.,uTime*17.))*.35; vec3 e=mix(uOC*uOC*.6,uOC*2.2,smoothstep(.36,.56,n));
    float j=floor(uTime*15.); vec2 w=vO.xy*2.9+vec2(hs(vec2(j,1.)),hs(vec2(j,2.)))*31.; float r=abs(ln(w)*.68+ln(w*3.1)*.32-.5), b=smoothstep(.040,.018,r)*step(.30,vn(vO.xy*.9+j*3.7)); e=mix(e,vec3(3.),b); c=mix(c,e,uMx); }
  gl_FragColor=vec4(c,0.); }`; // outline aura, colour only. vO: where on the fighter, in metres as seen on screen
function rings(g, r, defs) { defs.forEach(([n, el, up, out, len, back], k) => { for (let i = 0; i < n; i++) { const az = 360 * (i + .5 * (k % 2)) / n + (r() - .5) * 14, o = dirOf(az, 0); if (back && o.z > -.1) continue; g.push(guide(az, el, v(o.x * out, up, o.z * out - .22), len * (.86 + r() * .28), v(-o.x * .18, up > 0 ? .12 : -.3, -o.z * .18 - .30), r() < .15)); } }); }
function bangs(g, l) { for (const [az, x, len] of l) g.push(guide(az, 40, v(x, .22, .8), len, v(x * .35, -1, -.10), 0, 3)); }
function temples(g, len) { for (const s of [-1, 1]) g.push(guide(s * 76, 4, v(s * .45, -.75, .12), len, v(-s * .1, -.25, .1), 0, 2), guide(s * 104, 12, v(s * .7, .25, -.75), len * 1.3, v(-s * .1, .15, -.3), 0, 2)); }

// The style's big guides only set the flow. The hair itself is many small locks, each blending the guides around its root, with its own length and lean
function split(big, count, r, rv, body = 1.5) {
  const out = [], M = Math.round(count * 1.75);
  for (let i = 0; i < M; i++) {
    const y = 1 - 2 * (i + .5) / M, a = i * 2.39996323, root = new V(Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y)).addScaledVector(rv(), .05).normalize();
    if (Math.asin(root.y) / RAD < hairline(Math.atan2(root.x, root.z) / RAD) - 3) continue;
    const base = scalp(root), g = { root, base, d: new V(), c1: new V(), c2: new V(), tip: new V(), len: 0, tufts: r() < .4 ? 2 : 1, fat: body }, near = big.map(b => [1 - root.dot(b.root), b]).sort((p, q) => p[0] - q[0]).slice(0, 4), off = new V(); let sum = 0;
    for (const [e, b] of near) { const w = Math.exp((near[0][0] - e) / .014), f = b.fat || 1; sum += w; off.copy(base).sub(b.base); g.len += b.len * w; g.d.addScaledVector(b.d, w);
      g.c1.addScaledVector(b.c1, w).addScaledVector(off, w * Math.max(.95, f * .3)); g.c2.addScaledVector(b.c2, w).addScaledVector(off, w * .74 * f); g.tip.addScaledVector(b.tip, w).addScaledVector(off, w * Math.min(1.5, .5 * f)); }
    g.len /= sum; g.d.normalize(); for (const p of [g.c1, g.c2, g.tip]) p.divideScalar(sum);
    const k = .74 + .34 * r(), j = rv(); g.c1.lerp(base, 1 - k); g.c2.lerp(base, 1 - k).addScaledVector(j, g.len * .035); g.tip.lerp(base, 1 - k).addScaledVector(j, g.len * .06).addScaledVector(rv(), g.len * .05); g.len *= k; g.streak = near[0][1].streak; out.push(g);
  }
  return out;
}
STYLES.hairF = { ...STYLES.hairB, n: 18000, locks: 190 }; // the same flame, split finer
STYLES.oldA = { ...STYLES.hairA, old: 1 }; STYLES.oldB = { ...STYLES.hairB, n: 18000, old: 1 };
// Settings > Hair. 0: original, the guides themselves are the locks (`old`), 1: free-flowing, split into many small locks
export const HAIRS = ['Original', 'Free-flowing']; const ORIG = { hairA: 'oldA', hairB: 'oldB', hairF: 'oldB', hairD: 'oldB', hairC: 'oldC' }; let kind = 0;
const pick = n => kind ? n : ORIG[n], ready = () => { for (const k in ORIG) build(pick(k)); }; // built up front, so transforming mid-fight never stalls
export function setHair(k, fighters = []) { if (k === kind) return; kind = k; if (Object.keys(cache).length) ready(); for (const f of fighters) f.model.hair.style(f.model.hair.name); }
function build(name) {
  if (cache[name]) return cache[name]; const S = STYLES[name], big = S.make(), r = rng(97), rows = [], q = new V(), rv = () => new V(r() - .5, r() - .5, r() - .5).multiplyScalar(2);
  for (const g of big) { g.base = scalp(g.root); g.c1 = g.base.clone().addScaledVector(g.d, g.len / 3); g.c2 = g.base.clone().addScaledVector(g.d, g.len * 2 / 3).addScaledVector(g.curl, g.len / 3); g.tip = g.base.clone().addScaledVector(g.d, g.len).addScaledVector(g.curl, g.len); if (g.pts) [g.c1, g.c2, g.tip].forEach((p, k) => p.copy(g.base).add(g.pts[k])); }
  const O = S.old, G = O ? big : split(big.filter(g => !g.solo), S.locks, r, rv, S.body).concat(big.filter(g => g.solo)); G.forEach((g, i) => { g.sh = hash(i + 3); g.sub = [...Array(g.tufts)].map((_, k) => ({ at: rv().multiplyScalar(O ? .035 : .02), off: rv().multiplyScalar(k ? (O ? .10 : .06) * g.len : 0), k: k ? O ? .68 + r() * .26 : .74 + r() * .2 : 1 })); });
  const clear = (p, k) => { q.copy(p).sub(C).divide(R); const l = q.length(); if (l < k) p.copy(q.multiplyScalar(k / l).multiply(R).add(C)); };
  for (let i = 0; rows.length < S.n && i < S.n * 6; i++) {
    const y = 1 - 2 * ((i * .7548776662) % 1), a = i * 2.39996323, d = new V(Math.sin(a) * Math.sqrt(1 - y * y), y, Math.cos(a) * Math.sqrt(1 - y * y)), az = Math.atan2(d.x, d.z) / RAD, el = Math.asin(y) / RAD;
    if (el < hairline(az) + (r() - .3) * 5) continue;
    let g = null, bd = 9; for (const c of G) { const e = 1 - d.dot(c.root) + r() * (O ? .012 : .0025) - (c.solo ? .004 : 0); if (e < bd) { bd = e; g = c; } }
    const p0 = scalp(d), off = p0.clone().sub(g.base); let s = g.sub[0]; bd = 9; for (const c of g.sub) { const e = c.at.distanceTo(off) + r() * .008; if (e < bd) { bd = e; s = c; } }
    const stray = !g.solo && r() < (S.clean ? .0015 : .035), k = s.k * (S.clean ? 1 - (g.solo ? .08 : S.flow ? .24 : .34) * r() ** 2.2 : .93 + r() * .07) * (stray ? .8 : 1), loose = rv().multiplyScalar(stray ? g.len * .07 : g.len * .005);
    const at = (p, w, o) => p0.clone().lerp(p.clone().addScaledVector(off, w).addScaledVector(s.off, o), k);
    const p1 = at(g.c1, O ? .95 * Math.max(1, (g.fat || 1) * .32) : .95, .1), p2 = at(g.c2, S.clean ? .74 * (g.fat || 1) : O ? .46 : .7, .55).addScaledVector(loose, 1.5), p3 = at(g.tip, S.clean ? .03 : .015, 1).add(loose); p1.addScaledVector(d, .012); clear(p1, 1.19); clear(p2, 1.20); clear(p3, 1.15);
    const n = off.clone().addScaledVector(g.d, -off.dot(g.d)).normalize().multiplyScalar(.9).add(d).normalize(), kind = g.streak ? 1 : 0;
    rows.push([p0, S.w * (.7 + r() * .6), p1, p2, p3, n, r(), kind, g.sh, g.len]);
  }
  for (let i = rows.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [rows[i], rows[j]] = [rows[j], rows[i]]; } // random order, so drawing fewer thins evenly
  const g = new THREE.InstancedBufferGeometry(), uv = [], idx = [];
  for (let i = 0; i <= SEG; i++) { uv.push(-1, i / SEG, 1, i / SEG); if (i < SEG) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const m = uv.length / 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m * 3).fill(1), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const put = (k, n, f) => g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap(f)), n));
  put('aP0', 4, x => [...x[0].toArray(), x[1]]); put('aP1', 3, x => x[2].toArray()); put('aP2', 3, x => x[3].toArray()); put('aP3', 3, x => x[4].toArray()); put('aN', 4, x => [...x[5].toArray(), x[6]]); put('aK', 3, x => [x[7], x[8], x[9]]);
  g.instanceCount = rows.length; g.userData.n = rows.length; Object.assign(g.userData, { ink: S.ink || 1, push: S.push || .10, clean: S.clean || 0, flow: S.flow || 0, old: O || 0 });
  const t = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(idx); t.instanceCount = Math.ceil(rows.length * .1); g.userData.thin = t; return cache[name] = g; // thin: a tenth of the strands, plenty for the outline aura
}
let capGeo = null;
function cap() { // dark under-layer so no skin shows between strands
  if (capGeo) return capGeo; const p = [], n = [], u = [], ix = [], A = 40, E = 10;
  for (let j = 0; j <= E; j++) for (let i = 0; i < A; i++) { const az = 360 * i / A, lo = hairline(az) + 1, d = dirOf(az, lo + (90 - lo) * j / E); p.push(...scalp(d, j ? 1.115 : 1.02).toArray()); n.push(...d.toArray()); u.push(0, 0); }
  for (let j = 0; j < E; j++) for (let i = 0; i < A; i++) { const a = j * A + i, b = j * A + (i + 1) % A; ix.push(a, b + A, b, a, a + A, b + A); }
  capGeo = new THREE.BufferGeometry(); capGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); capGeo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); capGeo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); capGeo.setIndex(ix); return capGeo;
}

const PARS = /*glsl*/`
attribute vec4 aP0,aN; attribute vec3 aP1,aP2,aP3,aK; uniform vec3 uLag; uniform float uFlut,uWide,uHT,uFlow;
vec3 hP,hT,hN;
void strand(float t){ float u=1.-t; hP=u*u*u*aP0.xyz+3.*u*u*t*aP1+3.*u*t*t*aP2+t*t*t*aP3; hT=u*u*(aP1-aP0.xyz)+2.*u*t*(aP2-aP1)+t*t*(aP3-aP2);
  float len=min(aK.z*4.,1.2+aK.z*1.4), ph=aK.y*40.; vec3 w=vec3(sin(uHT*3.1+ph-t*2.5),.6*sin(uHT*4.3+ph*1.7-t*3.),sin(uHT*2.7+ph*2.3-t*2.))+.35*sin(uHT*vec3(9.,11.,10.)+aN.w*30.*(1.-step(.01,uFlow))-t*4.);
  vec3 mv=(uLag*(uFlow>0.?.90+.20*fract(aK.y*7.):.85+.3*aN.w)+w*uFlut)*len; vec3 d0=hP-aP0.xyz; hP+=mv*t*t; hT+=mv*t*.667;
  if(uFlow>0.){ vec3 d=hP-aP0.xyz; hP=aP0.xyz+d*clamp(length(d0)/max(length(d),.01),.3,1.6); hP+=vec3(sin(t*8.+ph),0.,cos(t*6.5+ph*1.3))*.02*uFlow*smoothstep(.15,.6,t)*min(1.,aK.z*1.5); } // swing without stretching, plus a loose wave
  vec3 c=vec3(0.,1.735,-.002), r=vec3(.117,.127,.124), q=(hP-c)/r; float l=length(q), m=mix(1.09,1.15,min(1.,t*4.)); if(l<m)hP=c+q*r*(m/l);
  hT=normalize(hT); hN=normalize(aN.xyz-hT*dot(aN.xyz,hT)); }
// widen the ribbon in view space. k: extra ink width, returns view position
vec4 ribbon(float side,float t,float k){ vec4 q=modelViewMatrix*vec4(hP,1.); float s=length(modelViewMatrix[0].xyz); bool per=projectionMatrix[2][3]<-.5;
  vec3 T=normalize(mat3(modelViewMatrix)*hT), S=cross(T,per?normalize(-q.xyz):vec3(0.,0.,1.)); S/=max(length(S),.05);
  float w=aP0.w*s*uWide*(1.1*pow(max(0.,1.-t),.55)+.03); if(per)w=max(w,-q.z*.0011/projectionMatrix[1][1]*(1.-.5*t)); q.xyz+=S*side*(w+k)+T*k*.7*step(.99,t); return q; }`;

export const strands = { k: 1 }; // share of the strands that is drawn: a tenth in Graphics > Super low. Fewer are drawn wider
export class Hair {
  // bone: head bone, uni: the model's palette / flash / glow uniforms
  constructor(bone, uni) {
    this.bone = bone; this.u = { uLag: { value: new V() }, uFlut: { value: .006 }, uHT: { value: 0 }, uFlow: { value: 0 }, uOld: { value: 0 } }; const inkW = { value: 1 }, push = { value: .1 }, clean = { value: 0 }, wide = { value: 1 }, wideS = { value: 1 }, uniforms = { ...uni, ...this.u, uWide: wide, uInkW: inkW, uPush: push, uClean: clean }, FP = 'varying vec4 vH; varying vec3 vT; uniform vec3 uPal[12]; uniform float uFlash,uGlow,uClean,uVeil;';
    this.mat = toon({
      side: THREE.DoubleSide, uniforms, vpars: PARS + 'varying vec4 vH; varying vec3 vT;', fpars: FP,
      vmain: `strand(uv.y); { vec4 q=ribbon(uv.x,uv.y,0.); mat3 m=mat3(modelViewMatrix); float s2=dot(m[0],m[0]); transformed=(q.xyz-modelViewMatrix[3].xyz)*m/s2; transformedNormal=normalize(m*hN); vH=vec4(uv.y,aN.w,aK.x,aK.y); vT=normalize(mat3(modelMatrix)*hT); }`,
      color: `float t=vH.x,sd=vH.y; HT=1.-uClean; bool st=vH.z>.5||fract(sd*37.)>.985+uClean||uClean>.9&&t>.80+.14*sd; col=uPal[st?11:10]; if(uClean>.5&&uClean<.9&&!st)col=mix(col,uPal[11],.34*smoothstep(.72,1.05,t+.06*sd)); edge=0.; vec3 base=col, V=normalize(cameraPosition-vW), T=normalize(vT); float ab=abs(vU.x); N=normalize(N+T*(ab-.5)*.30);
col*=mix(vec3(.50,.46,.62),vec3(1.),smoothstep(-.05,.42,t+sd*.12)); col*=.90+.18*vH.w; float f=fract(sd*7.); col*=f<.16?vec3(.60,.56,.72):f<.40?vec3(.84,.82,.90):vec3(1.); if(f>.86)col=min(col*1.16+.03,vec3(1.)); if(uClean>.5)col=mix(base*mix(vec3(.62,.58,.76),vec3(1.),smoothstep(0.,.22,t)),col,uClean<.9?.22:.38);
vec3 H=normalize(uSun+V); float th=dot(T,H), sp=sqrt(max(0.,1.-th*th)); float hi=step(.968+.018*fract(sd*13.)+.016*ab*ab,sp)*step(.05,dot(N,H))*smoothstep(.12,.2,t); hi=mix(hi,smoothstep(.90,.915,dot(N,H)+(mix(vH.w,sd,step(.9,uClean))-.5)*.05),uClean); if(uClean<.9&&uClean>.5)hi*=.45; col=mix(col,min(col*1.35+.17,vec3(1.)),hi*.85);
glow=uGlow*.45; hdr=uGlow*.28*hi; if(uFlash>0.){ col=mix(col,vec3(1.),uFlash); glow=max(glow,uFlash); } if(uVeil>0.){ if(fract(sd*53.)>.22)discard; col=vec3(.66,.93,1.); glow=1.; edge=0.; hdr=.15; }` });
    this.ink = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...uniforms, uStyle: U.uStyle }, vertexShader: PARS + 'varying float vS,vE; uniform float uInkW,uPush,uOld; void main(){ vS=aK.x; vE=uv.y*(1.-uOld); strand(uv.y); float z=-(modelViewMatrix*vec4(hP,1.)).z, k=clamp(z*.0016,.010,.09)*uInkW; vec4 q=ribbon(uv.x,uv.y,k*mix(1.-smoothstep(.25,.9,uv.y),1.-.85*uv.y*uv.y,uOld)); q.xyz+=normalize(q.xyz)*(uPush+k); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float vS,vE; uniform vec3 uPal[12]; uniform float uVeil,uStyle; void main(){ if(uVeil>0.||uStyle>1.5&&uStyle<2.5)discard; vec3 c=uPal[vS>.5?11:10]; gl_FragColor=vec4(mix((c*vec3(.20,.15,.26)+vec3(.06,.03,.09))*(uStyle>.5?.4:1.),c*vec3(.66,.64,.78),smoothstep(.3,.7,vE)),0.); }' });
    const halo = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms, vertexShader: PARS + `varying vec3 vO; uniform float uOut,uOW,uTime,uMx; void main(){ strand(uv.y); float z=-(modelViewMatrix*vec4(hP,1.)).z, k=max(uOW,z*.0045)*uOut*(.85+.30*sin(hP.y*13.-uTime*8.+hP.x*8.)+.20*sin(hP.y*29.-uTime*14.-hP.z*17.))*(1.-(uFlow>0.?1.:.8)*uv.y*uv.y)*(1.+uMx*(.8+.2*sin(uTime*7.))); vec4 q=ribbon(uv.x,uv.y,k); vO=q.xyz-modelViewMatrix[3].xyz; { float d=length(q.xyz); q.xyz*=max(d+.46,length(modelViewMatrix[3].xyz)+.6)/d; } gl_Position=projectionMatrix*q; }`, fragmentShader: HALO_F });
    // shadows: fewer, wider strands, pushed away from the light so hair does not speckle itself
    this.depth = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...this.u, uWide: wideS }, vertexShader: PARS + 'void main(){ strand(uv.y); vec4 q=ribbon(uv.x,uv.y,0.); q.z-=1.5; gl_Position=projectionMatrix*q; }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
    this.capMat = toon({ side: THREE.DoubleSide, uniforms: uni, fpars: 'uniform vec3 uPal[12]; uniform float uFlash,uGlow,uVeil;', color: 'if(uVeil>0.)discard; col=uPal[10]*vec3(.46,.42,.58); edge=0.; glow=uGlow*.45; if(uFlash>0.){ col=mix(col,vec3(1.),uFlash); glow=max(glow,uFlash); }' });
    this.group = new THREE.Group(); this.group.scale.setScalar(FIT); this.group.position.copy(ORIGIN).multiplyScalar(-FIT); bone.add(this.group);
    ready();
    const g = build(pick('hairA')), wp = new V(), lod = (_, __, cam) => { const G = this.a.geometry, d = this.bone.getWorldPosition(wp).distanceTo(cam.position) * Math.tan(cam.fov * RAD / 2), k = Math.max(.05, strands.k * Math.min(1, Math.max(.12, 5 / d))); G.instanceCount = Math.ceil(G.userData.n * k); wide.value = 1 / Math.sqrt(k); inkW.value = G.userData.ink; push.value = G.userData.push; clean.value = G.userData.clean; };
    this.a = new THREE.Mesh(g, this.mat); this.o = new THREE.Mesh(g, this.ink); this.cap = new THREE.Mesh(cap(), this.capMat); for (const m of [this.a, this.o, this.cap]) { m.frustumCulled = false; this.group.add(m); }
    this.rim = new THREE.Mesh(g.userData.thin, halo); this.rim.frustumCulled = false; this.group.add(this.rim);
    this.a.onBeforeRender = this.o.onBeforeRender = lod; this.a.castShadow = this.a.receiveShadow = this.cap.receiveShadow = true; this.a.customDepthMaterial = this.depth; this.a.onBeforeShadow = () => { const G = this.a.geometry; G.instanceCount = Math.ceil(G.userData.n * .3 * strands.k); wideS.value = 1.9 / Math.sqrt(strands.k); };
    this.L = new V(); this.S = new V(); this.last = null; this.rise = 0;
  }
  style(n) { this.name = n; const g = build(pick(n)); this.a.geometry = this.o.geometry = g; this.rim.geometry = g.userData.thin; this.u.uFlow.value = g.userData.flow; this.u.uOld.value = g.userData.old; }
  // damped spring in world space: hair trails the motion of the crown, overshoots, settles
  update(dt, t, up, charge) {
    const p = this.bone.localToWorld(_p.set(0, .28, 0)), h = Math.min(dt, .033); if (!this.last || this.last.distanceTo(p) > 60) { this.last = p.clone(); this.L.set(0, 0, 0); this.S.set(0, 0, 0); } if (h <= 0) return;
    const w = _w.copy(p).sub(this.last).divideScalar(Math.max(dt, .001)), sp = w.length(); this.last.copy(p); this.rise += ((charge ? 1 : 0) - this.rise) * Math.min(1, h * 6);
    const F = this.u.uFlow.value, q = this.bone.getWorldQuaternion(_q); // flowing styles swing wider and slower, and hang towards the planet however the head is tilted
    w.multiplyScalar(sp > .01 ? -(F ? .34 : .15) * (1 - Math.exp(-sp / 45)) / sp : 0).addScaledVector(up, this.rise * (F ? .09 : .07)); if (F) w.addScaledVector(up, -.32).add(_a.set(0, .32, 0).applyQuaternion(q));
    for (let i = 0; i < 2; i++) { const k = h / 2; this.S.addScaledVector(_a.copy(w).sub(this.L), (F ? 65 : 170) * k).multiplyScalar(Math.exp(-(F ? 6 : 11) * k)); this.L.addScaledVector(this.S, k); } this.L.clampLength(0, F ? .36 : .2);
    const l = this.u.uLag.value.copy(this.L).applyQuaternion(q.invert()); if (F) l.z = Math.min(l.z, .03); // never forwards through the body
    this.u.uFlut.value = (.005 + .016 * Math.min(1, sp / 120) + .016 * this.rise) * (F ? .8 : 1); this.u.uHT.value = (this.u.uHT.value + h * (1 + 2.2 * Math.min(1, sp / 120) + 2.5 * this.rise)) % 6283;
  }
}
const _p = new V(), _w = new V(), _a = new V(), _q = new THREE.Quaternion();
