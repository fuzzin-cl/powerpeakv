// The planet seen from straight above: the round minimap in a fight, and the globe on the map screen. Both are the same picture,
// drawn flat on to a disc (orthographic), so zooming out from a street to the whole planet is one smooth movement.
import * as THREE from 'three';
import { K } from '../world/size.js';
import { R0, CITY_R, CITY_N, BLOCK, STREET, ARENA, ARENA_D, APRON, faceDir } from '../world/heightfield.js';
import { mate, arenas } from './stakes.js';
import { moon, sun, MOON_R, SUN_R, onMoon, height } from '../world/gravity.js';
const V = THREE.Vector3, N = 256, INK = '#241a38', _p = new V(), _q = new V(), _d = [0, 0, 0], POLE = new V(0, 1, 0);
export const CITIES = ['PORT SOLEN', 'MIRAVEL', 'KESTON', 'ORANDA', 'TAVISH', 'BRANNOCK', 'ILVARA', 'SUNDREY'].slice(0, CITY_N);
const FS = /*glsl*/`
varying vec2 v; uniform samplerCube uHeight,uDry,uScar; uniform mat3 uB,uCity[${CITY_N}],uArena; uniform float uR,uGone,uRound,uPix;
float H(vec3 d){ return textureCube(uHeight,d).r; }
void main(){
 vec2 s=v*2.-1.,p=s*uR; float rr=length(p),px=uR*uPix; vec3 col=mix(vec3(.13,.10,.25),vec3(.20,.15,.38),smoothstep(.0,1.4,length(s-vec2(-.5,.6))));
 vec2 c=floor(s*38.); float h1=fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5); if(h1>.965)col=mix(col,vec3(1.,.96,.86),smoothstep(.16,.05,length(fract(s*38.)-.5))*(.5+.5*fract(h1*91.)));
 if(uGone<.5&&rr<${R0}.*1.06){
  if(rr>${R0}.)col=mix(col,vec3(.55,.86,1.),pow(1.-(rr/${R0}.-1.)/.06,1.6)*.75);
  else {
   vec3 dir=uB*vec3(p,sqrt(max(0.,${R0 * R0}.-rr*rr)))/${R0}.; vec2 hb=textureCube(uHeight,dir).rg; float h=hb.x,bio=hb.y,dry=textureCube(uDry,dir).r,scar=textureCube(uScar,dir).r;
   float e=max(4.,uR/110.),sl=(H(normalize(dir+uB*vec3(-.7,.7,0.)*e/${R0}.))-h)/e; // light from the top left
   col=mix(vec3(.94,.80,.52),mix(vec3(.66,.82,.38),vec3(.38,.67,.34),smoothstep(.46,.62,bio)),smoothstep(.31,.37,bio)); col=mix(vec3(.98,.90,.66),col,step(4.,h)); col=mix(col,vec3(.64,.58,.71),smoothstep(56.,64.,h)); col=mix(col,vec3(.97,.98,1.),smoothstep(96.,104.,h));
   if(h>0.)col*=1.-clamp(sl*.55,-.16,.30); else { vec3 sea=h<-36.?vec3(.17,.44,.74):h<-14.?vec3(.25,.58,.84):vec3(.45,.79,.92); col=mix(sea,vec3(.66,.54,.46)*(1.-clamp(sl*.4,-.2,.3)),smoothstep(.3,.6,dry)); }
   float fw=max(fwidth(h),1e-4); col=mix(col,vec3(.15,.13,.28),(1.-smoothstep(.7,1.5,abs(h)/fw))*.8*smoothstep(12.,3.,fw));
   for(int i=0;i<${CITY_N};i++){ vec3 q=uCity[i]*dir; if(q.z<.9)continue; vec2 t=q.xy/q.z*${R0}.; float l=length(t); if(l<${CITY_R}.){ col=vec3(.97,.90,.80); vec2 g=abs(fract(t/${BLOCK}.+.5)-.5)*${BLOCK}.; float st=min(g.x,g.y); col=mix(col,vec3(.62,.60,.72),(1.-smoothstep(${STREET / 2}-px*.5,${STREET / 2}+px*.5,st))*smoothstep(9.,3.,px)); } col=mix(col,vec3(.15,.13,.28),(1.-smoothstep(px*.8,px*1.8,abs(l-${CITY_R}.)))*.8); }
   { vec3 q=uArena*dir; if(q.z>.8){ vec2 t=q.xy/q.z*${ARENA_D}.; float m=max(abs(t.x),abs(t.y)),l=length(t); if(m<${ARENA + APRON}.)col=m<${ARENA}.?vec3(.96,.97,1.):vec3(.44,.56,.86); if(m<${ARENA}.){ vec2 g=abs(fract(t/48.+.5)-.5)*48.; if(min(g.x,g.y)<px*.7&&px<6.)col=vec3(.82,.86,.95); if(abs(l-52.)<max(3.,px)||m>${ARENA - 16}.&&m<${ARENA - 9}.)col=vec3(.27,.30,.50); if(l<12.)col=vec3(.95,.72,.36); } if(abs(m-${ARENA + APRON}.)<px*1.2)col=vec3(.15,.13,.28); } }
   if(scar>.04){ col=mix(col,vec3(.36,.26,.34),smoothstep(.10,.22,scar)*.92); col=mix(col,vec3(.98,.50,.20),smoothstep(.58,.66,scar)); col=mix(col,vec3(1.,.84,.42),smoothstep(.80,.88,scar)); }
   float far=clamp(uR/${R0}.,0.,1.); col*=1.-.34*far*smoothstep(.55,1.,rr/${R0}.); col=mix(col,vec3(.15,.13,.28),smoothstep(px*2.6,px*1.4,${R0}.-rr));
  }
 }
 gl_FragColor=vec4(col,uRound>.5?1.-smoothstep(1.-uPix*2.,1.,length(s)):1.);
}`;
export class PlanetMap {
  constructor(renderer, planet, frames, cities, G) {
    this.r = renderer; this.planet = planet; this.frames = frames; this.cities = cities; this.G = G; this.scar = [...Array(6)].map(() => new Uint8Array(N * N)); this.scarT = 0; this.scarred = false;
    this.tex = new THREE.CubeTexture(this.scar.map(a => new THREE.DataTexture(a, N, N, THREE.RedFormat, THREE.UnsignedByteType))); Object.assign(this.tex, { format: THREE.RedFormat, type: THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
    const { u, e, n } = planet.arena, val = value => ({ value }); this.u = { uHeight: val(planet.heightTex), uDry: val(planet.dryTex), uScar: val(this.tex), uB: val(new THREE.Matrix3()), uCity: val(frames.map(f => f.m)), uArena: val(new THREE.Matrix3().set(e.x, e.y, e.z, n.x, n.y, n.z, u.x, u.y, u.z)), uR: val(400), uGone: val(0), uRound: val(1), uPix: val(.01) };
    this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FS })); this.q.frustumCulled = false; this.sc.add(this.q); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.arenaUp = u.clone();
  }
  // every cut into the ground leaves its mark, darker and then glowing the deeper it goes
  carve(op) {
    if (op.thin || this.planet.broken) return; const L = op.b ? op.a.distanceTo(op.b) : 0, n = Math.min(24, Math.ceil(L / Math.max(6, op.R)));
    for (let k = 0; k <= n; k++) {
      const p = _p.copy(op.a); if (n) p.lerp(op.b, k / n); const l = p.length(); if (l < 200) continue; const x = p.x / l, y = p.y / l, z = p.z / l, g = R0 + Math.max(0, this.planet.h0(x, y, z)), off = Math.abs(l - g); if (off >= op.R) continue;
      const rr = Math.max(4.5, Math.sqrt(op.R * op.R - off * off)), top = .25 + .75 * Math.min(1, (g - l + op.R) / 130), a = rr / R0 * 1.15;
      for (let f = 0; f < 6; f++) { // only the texels around it
        const ax = f >> 1, c = (ax === 0 ? x : ax === 1 ? y : z) * (f & 1 ? -1 : 1); if (c < .4) continue; const u = f === 0 ? -z / c : f === 1 ? z / c : f === 5 ? -x / c : x / c, w = f === 2 ? z / c : f === 3 ? -z / c : -y / c, s = a * 2.2 / c + 2 / N, lo = t => Math.max(0, Math.floor(((t - s) * .5 + .5) * N)), hi = t => Math.min(N - 1, Math.ceil(((t + s) * .5 + .5) * N));
        for (let j = lo(w); j <= hi(w); j++) for (let i = lo(u); i <= hi(u); i++) { faceDir(f, (i + .5) / N * 2 - 1, (j + .5) / N * 2 - 1, _d); const d = Math.acos(Math.min(1, _d[0] * x + _d[1] * y + _d[2] * z)) / a; if (d >= 1) continue; const v = 255 * Math.min(1, (1 - d) * 5) * (.24 + (top - .24) * (1 - d * d)), q = j * N + i; if (v > this.scar[f][q]) { this.scar[f][q] = v; this.scarred = true; } }
      }
    }
  }
  upload() { const t = performance.now(); if (this.scarred && t - this.scarT > 250) { this.scarT = t; this.scarred = false; this.tex.needsUpdate = true; } }
  // b: { r, f, u } right, forward and up of the picture, o: what is in the middle, R: how many units from the middle to the edge
  basis(b, R, pix, gone, round) { const U = this.u; U.uB.value.set(b.r.x, b.f.x, b.u.x, b.r.y, b.f.y, b.u.y, b.r.z, b.f.z, b.u.z); U.uR.value = R; U.uPix.value = 2 / pix; U.uGone.value = gone ? 1 : 0; U.uRound.value = round ? 1 : 0; this.upload(); }
  draw() { const r = this.r, ac = r.autoClear; r.autoClear = false; r.render(this.sc, this.cam); r.autoClear = ac; }
  // where a point in the world falls, in -1..1, and how far it is towards you
  at(p, b, R) { _q.copy(p).sub(b.o); return { x: _q.dot(b.r) / R, y: -_q.dot(b.f) / R, z: _q.dot(b.u) }; }
  hidden(q, R) { return q.z < 0 && Math.hypot(q.x, q.y) * R < R0 && !this.planet.broken; } // round the back
  // things that stand on it: buildings, what is left of the planet, the moon and the sun
  things(g, b, R, k, onM, round_) { // round_: the minimap, where the moon overhead would only cover the streets
    const P = this.planet, round = (q, rad, fill, w = 2) => { g.beginPath(); g.arc(q.x * k, q.y * k, Math.max(3, rad / R * k), 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };
    if (P.broken) for (const f of [...P.frags].sort((a, c) => a.c.dot(b.u) - c.c.dot(b.u))) { // jagged pieces, the far ones darker
      const q = this.at(f.c, b, R), s = f.R * .56 / R * k, n = 9, far = THREE.MathUtils.clamp(.62 + f.c.dot(b.u) / 3200 / K, .34, 1), rk = i => .74 + .30 * Math.abs(Math.sin(i * 2.7 + f.i * 1.9)), shape = z => { g.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + f.i; g.lineTo(q.x * k + Math.cos(a) * s * rk(i) * z, q.y * k + Math.sin(a) * s * rk(i) * z); } g.closePath(); }, c = (r, u, l) => `rgb(${r * far | 0},${u * far | 0},${l * far | 0})`;
      shape(1); g.lineJoin = 'round'; g.lineWidth = Math.max(3, s * .10); g.strokeStyle = INK; g.stroke(); g.fillStyle = c(255, 140, 60); g.fill(); shape(.84); g.fillStyle = c(150, 104, 100); g.fill(); g.save(); g.clip(); g.translate(-s * .22, -s * .22); shape(.70); g.fillStyle = c(192, 140, 116); g.fill(); g.restore(); }
    else if (R < 760 && !onM) this.cities.each(_p.copy(b.u).multiplyScalar(R0), R * 1.05, it => { const q = this.at(it.p, b, R); if (q.z < 0 || Math.hypot(q.x, q.y) > 1.42) return; const f = this.frames[it.cityI], e = f ? f.e : P.arena.e, ex = e.dot(b.r), ey = -e.dot(b.f), s = Math.max(1.2, it.W / R * k * .92); g.save(); g.translate(q.x * k, q.y * k); g.rotate(Math.atan2(ey, ex)); g.fillStyle = it.t > 8 ? it.t === 10 ? '#4f8f4a' : '#c8443c' : it.spire ? '#6f86cf' : it.H > 40 ? '#e0647c' : it.H > 22 ? '#ee8f6a' : '#5f9fc4'; g.fillRect(-s, -s, s * 2, s * 2); g.restore(); });
    if (P.moonHealth > .05 && (onM || R > 620 || !round_)) { const q = this.at(moon.c, b, R); if (!this.hidden(q, R)) { round(q, MOON_R, '#7ccf56'); if (R < 300) for (const it of moon.props) if (it.alive && it.r) { const w = this.at(it.p, b, R); if (w.z > (onM ? 0 : q.z)) round(w, it.r, it.col, 1.5); } } }
    { const q = this.at(sun.c, b, R); if (!this.hidden(q, R)) round(q, SUN_R, '#ffc83d'); }
  }
  arrow(g, x, y, a, s, col, al = 1) { g.save(); g.globalAlpha = al; g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .74, s * .78); g.lineTo(0, s * .38); g.lineTo(-s * .74, s * .78); g.closePath(); g.lineJoin = 'round'; g.lineWidth = s * .55; g.strokeStyle = INK; g.stroke(); g.fillStyle = col; g.fill(); g.restore(); }
  prizes(L) { if (this.G.mode !== 'royale') return []; const o = this.G.trainers.L.filter(t => t.kind && t.kind !== 'art' && t.on); if (L.some(f => f && mate(f))) for (const d of arenas(this.G)) o.push({ p: d.p, css: '#9af4ff', kind: 'pad' }); return o; } // battle royale: supply drops and what the beaten left behind
  halo(g, x, y, r, w) { g.beginPath(); g.arc(x, y, r, 0, 7); g.lineWidth = w * 2; g.strokeStyle = INK; g.stroke(); g.lineWidth = w; g.strokeStyle = '#ffd23d'; g.stroke(); }
  gem(g, x, y, s, col) { g.save(); g.translate(x, y); g.beginPath(); g.moveTo(0, -s * 1.3); g.lineTo(s, 0); g.lineTo(0, s * 1.3); g.lineTo(-s, 0); g.closePath(); g.lineJoin = 'round'; g.lineWidth = s * .7; g.strokeStyle = INK; g.stroke(); g.fillStyle = col; g.fill(); g.restore(); }
  heading(f, b) { return Math.atan2(f.f.dot(b.r), f.f.dot(b.f)); }
  // ---- the round one in the corner. v: whose view, me: who it follows, spots: [{ f, p, a, ally, lock }] everyone else it may show
  mini(v, me, right, spots, dt) {
    const e = v.mm ||= v.hud.querySelector('#mm'), on = me && spots; if (v.mmOn !== !!on) { v.mmOn = !!on; e.style.opacity = on ? 1 : 0; } if (!on) return;
    const T = document.body.classList.contains('touch'), D = T ? 84 * Math.min(1, this.G.set.ui) | 0 : this.G.split ? 128 : Math.min(190, Math.max(128, innerHeight * .22)) * (this.G.set.ui || 1) | 0, dpr = Math.min(2, devicePixelRatio), W = Math.round(D * dpr); if (e.width !== W) { e.width = e.height = W; e.style.width = e.style.height = D + 'px'; v.mmR = 0; } const at = [v.x, v.W, innerHeight, T, D].join(); if (v.mmR !== at || !v.mmB) { v.mmR = at; v.mmB = e.getBoundingClientRect(); }
    const M = onMoon(me.p) && this.planet.moonHealth > .05, b = v.mmV ||= { r: new V(1, 0, 0), f: new V(), u: new V(), o: new V() }; b.o.copy(M ? moon.c : _q.set(0, 0, 0)); if (_p.copy(me.p).sub(b.o).lengthSq() > 1) b.u.copy(_p).normalize(); _p.copy(right).addScaledVector(b.u, -right.dot(b.u)); if (_p.lengthSq() > .02) b.r.copy(_p); b.r.addScaledVector(b.u, -b.r.dot(b.u)).normalize(); b.f.crossVectors(b.u, b.r);
    const want = M ? 105 : this.planet.broken ? 800 * K : Math.min(1350, 240 + Math.max(0, height(me.p) - 20) * 1.1 + me.v.length() * .7); v.mmZ = v.mmZ ? v.mmZ + (want - v.mmZ) * (1 - Math.exp(-2.5 * dt)) : want; const R = v.mmZ;
    const r = this.r, B = v.mmB; this.basis(b, R, D * r.getPixelRatio(), this.planet.broken || M, true); r.setRenderTarget(null); r.setViewport(B.left, innerHeight - B.bottom, D, D); this.draw(); r.setViewport(0, 0, r.domElement.width / r.getPixelRatio(), r.domElement.height / r.getPixelRatio());
    const g = v.mmG ||= e.getContext('2d'), k = W / 2, s = W / 24; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W); g.translate(k, k); g.save(); g.beginPath(); g.arc(0, 0, k - 2, 0, 7); g.clip(); this.things(g, b, R, k, M, true); g.restore();
    g.beginPath(); g.arc(0, 0, k - 2.5 * dpr, 0, 7); g.lineWidth = 5 * dpr; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(0, 0, k - 5.6 * dpr, 0, 7); g.lineWidth = 1.6 * dpr; g.strokeStyle = '#fff6e4'; g.stroke();
    { const a = Math.atan2(b.r.y, b.f.y), q = k - 8 * dpr; if (Math.hypot(b.r.y, b.f.y) > .05 && !M) { const x = Math.sin(a) * q, y = -Math.cos(a) * q; g.beginPath(); g.arc(x, y, 7 * dpr, 0, 7); g.fillStyle = INK; g.fill(); g.fillStyle = '#ffe36b'; g.font = `800 ${10 * dpr}px "Trebuchet MS",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', x, y + dpr * .5); } }
    for (const t of this.prizes([me])) { const q = this.at(t.p, b, R), l = Math.hypot(q.x, q.y), rim = 1 - 11 * dpr / k, out = l > rim || q.z < 0 && !M && !this.planet.broken && l > 1e-4; if (out && (t.kind === 'loot' || t.kind === 'art')) continue; const z = out ? rim / l : 1; this.gem(g, q.x * z * k, q.y * z * k, s * .62, t.css); }
    for (const o of spots) { // out of range they wait on the rim, pointing the way
      const q = this.at(o.p, b, R), l = Math.hypot(q.x, q.y), rim = 1 - 15 * dpr / k, c = o.ally ? '#7de9ff' : '#ff4f7d'; if (l > rim || q.z < 0 && !M && !this.planet.broken && l > 1e-4) { /* or round the far side of the planet */ if (o.bounty) this.halo(g, q.x / l * rim * k, q.y / l * rim * k, s * 1.2, 2 * dpr); this.arrow(g, q.x / l * rim * k, q.y / l * rim * k, Math.atan2(q.x, -q.y), s * .8, c, o.a); continue; } const x = q.x * k, y = q.y * k;
      if (o.bounty) this.halo(g, x, y, s * 1.45, 2.4 * dpr); if (o.lock) { g.globalAlpha = o.a; g.beginPath(); g.arc(x, y, s * 1.7, 0, 7); g.lineWidth = 2 * dpr; g.strokeStyle = '#fff'; g.stroke(); g.globalAlpha = 1; } this.arrow(g, x, y, this.heading(o.f, b), s, c, o.a);
      const dh = height(o.p) - height(me.p); if (Math.abs(dh) > 30) { g.globalAlpha = o.a; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 2.5 * dpr; const h = dh > 0 ? -1 : 1, t = s * .5, cx = x + s * 1.5; g.beginPath(); g.moveTo(cx, y + h * t); g.lineTo(cx + t, y - h * t * .6); g.lineTo(cx - t, y - h * t * .6); g.closePath(); g.stroke(); g.fill(); g.globalAlpha = 1; } // above or below you
    }
    this.arrow(g, 0, 0, this.heading(me, b), s * 1.15, '#ffe36b');
  }
  // ---- the map screen: north is up. s: { lat, lon, R }
  look(d, s) { s.lat = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1)); s.lon = Math.atan2(d.x, d.z); }
  standing() { const n = this.frames.map(() => 0), t = this.frames.map(() => 0); for (const i of this.cities.items) if (i.cityI !== undefined) { t[i.cityI]++; if (i.alive) n[i.cityI]++; } return n.map((x, i) => t[i] ? x / t[i] : 0); }
  globe(e, s, people) {
    const D = e.clientWidth, dpr = Math.min(1.5, devicePixelRatio), W = Math.round(Math.min(1000, D * dpr)); if (W < 8) return; if (e.width !== W) e.width = e.height = W; const cl = Math.cos(s.lat), b = this.gb ||= { r: new V(), f: new V(), u: new V(), o: new V() }; b.u.set(Math.sin(s.lon) * cl, Math.sin(s.lat), Math.cos(s.lon) * cl); b.r.crossVectors(POLE, b.u).normalize(); b.f.crossVectors(b.u, b.r);
    if (!this.rt) this.rt = new THREE.WebGLRenderTarget(W, W, { depthBuffer: false }); if (this.rt.width !== W) this.rt.setSize(W, W); if (this.px?.length !== W * W * 4) { this.px = new Uint8Array(W * W * 4); this.img = new ImageData(W, W); }
    const r = this.r, was = r.getRenderTarget(); this.basis(b, s.R, W, this.planet.broken, false); r.setRenderTarget(this.rt); this.draw(); r.readRenderTargetPixels(this.rt, 0, 0, W, W, this.px); r.setRenderTarget(was); for (let y = 0; y < W; y++) this.img.data.set(this.px.subarray((W - 1 - y) * W * 4, (W - y) * W * 4), y * W * 4);
    const g = this.gg ||= e.getContext('2d'), k = W / 2, z = W / D; g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(this.img, 0, 0); g.translate(k, k); this.things(g, b, s.R, k, false);
    const boxes = [], fs = 13 * z; g.font = `800 ${fs}px "Trebuchet MS",sans-serif`; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const label = (q, t, col, gap, sure) => { const w = g.measureText(t).width, x = q.x * k, y = q.y * k; for (const [dx, dy] of [[gap, 0], [-gap - w, 0], [-w / 2, gap + fs * .4], [-w / 2, -gap - fs * .4], [gap, fs * 1.2], [gap, -fs * 1.2], [gap, fs * 2.4], [gap, -fs * 2.4]]) { const B = [x + dx, y + dy - fs * .55, x + dx + w, y + dy + fs * .55]; if (!(sure && dy > fs * 2.3) && (B[0] < -k + 4 || B[2] > k - 4 || B[1] < -k + 4 || B[3] > k - 4 || boxes.some(o => o[0] < B[2] && o[2] > B[0] && o[1] < B[3] && o[3] > B[1]))) continue; boxes.push(B); g.lineWidth = 4.5 * z; g.strokeStyle = INK; g.strokeText(t, B[0], y + dy); g.fillStyle = col; g.fillText(t, B[0], y + dy); return; } };
    const L = []; for (const o of people) { const q = this.at(o.p, b, s.R); if (!this.hidden(q, s.R) && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) { L.push([q, o]); boxes.push([q.x * k - 8 * z, q.y * k - 8 * z, q.x * k + 8 * z, q.y * k + 8 * z]); } }
    const T = []; for (const t of this.prizes(this.G.views.map(v => v.me))) { const q = this.at(t.p, b, s.R); if (this.hidden(q, s.R) || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) continue; this.gem(g, q.x * k, q.y * k, 6 * z, t.css); T.push([q, t]); }
    for (const [q, o] of [...L].reverse()) if (o.bounty) this.halo(g, q.x * k, q.y * k, 13 * z, 2.4 * z); for (const [q, o] of [...L].reverse()) this.arrow(g, q.x * k, q.y * k, this.heading(o.f, b), 9 * z, o.mine ? '#ffe36b' : o.ally ? '#7de9ff' : '#ff4f7d', o.a); for (const [q, o] of L) label(q, o.n + (o.bounty ? '  BOUNTY' : ''), o.mine ? '#ffe36b' : o.ally ? '#7de9ff' : '#ffb3c4', 13 * z); for (const [q, t] of T) if (t.kind !== 'loot' && t.kind !== 'art') label(q, t.kind === 'pad' ? 'REVIVE' : 'SUPPLY', t.css, 11 * z);
    if (!this.planet.broken) { const up = this.standing(); [[this.arenaUp, 'ARENA', ARENA], ...this.frames.map((f, i) => [f.u, CITIES[i] + (up[i] < .995 ? '  ' + Math.round(up[i] * 100) + '%' : ''), CITY_R])].forEach(([d, t, rad]) => { const q = this.at(_p.copy(d).multiplyScalar(R0), b, s.R); if (q.z > 120 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) label(q, t, '#fff', Math.min(rad / s.R * k * .8, W * .2) + 5 * z); }); }
    for (const [c, t, rad] of [[moon.c, 'MOON', MOON_R], [sun.c, 'SUN', SUN_R]]) { if (t === 'MOON' && this.planet.moonHealth < .05) continue; const q = this.at(c, b, s.R); if (!this.hidden(q, s.R) && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) label(q, t, '#ffe9a8', Math.max(3, rad / s.R * k) + 6 * z); }
  }
}
