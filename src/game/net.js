// Online play. The host's browser runs the whole fight. Guests send what they press and get back
//  - snapshots: where every fighter and shot is, about 30 times a second
//  - events: every carve, building hit, effect and sound, replayed on their own copy of the same planet
import * as THREE from 'three';
import { orbMesh, C } from '../fx/effects.js';
import { shotMesh, dropShot, takePiece, unseen } from './magic.js';
import { sfx, hook } from './audio.js';
import { Cine } from './cine.js';
import { Clash } from './clash.js';
import { Grab, tell } from './grab.js';
import { mash } from './caught.js';
import { add } from './loot.js';
import { revive } from './stakes.js';
import { show, release } from './pod.js';
import { hostRoom, joinHost, newRoom, isHost, forget } from './p2p.js';
import { normKit, randKit, NAMES } from './tech.js';
import { pack, unpack, apply, settled, toText } from './sync.js';
import { tidy, watchBoards } from './hall.js';
import { mkCode } from '../../server/rooms.js';
import { BIG, setBig, wants } from '../world/size.js';
import { standUp } from '../world/gravity.js';
const V = THREE.Vector3, Q4 = THREE.Quaternion, KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'KeyV', 'KeyG', 'KeyQ', 'KeyE', 'KeyF', 'KeyR'], LASTS = /^(p\.|c\.|topple|shatter|cut|ko|learn|drop|revive|seat|swap|crack|g\.(explode|nature|ghost|unghost))/, SHOT = ['blast', 'disc', 'orb', 'slash', 'rock', 'web', 'ghost'];
const r2 = n => Math.round(n * 100) / 100, r4 = n => Math.round(n * 1e4) / 1e4, v2 = v => [r2(v.x), r2(v.y), r2(v.z)], v4 = v => [r4(v.x), r4(v.y), r4(v.z)], q4 = q => [r4(q.x), r4(q.y), r4(q.z), r4(q.w)], _a = new V(), _q = new Q4(), num = (x, d = 0) => Number.isFinite(x) ? x : d;
const enc = a => a === undefined ? null : typeof a === 'number' ? r4(a) : !a || typeof a !== 'object' ? a : a.isVector3 ? { v: v4(a) } : a.isColor ? { c: a.getHex() } : a.isQuaternion ? { q: q4(a) } : { o: Object.fromEntries(Object.entries(a).filter(([k]) => k !== 't').map(([k, x]) => [k, enc(x)])) };
const dec = a => a === null ? undefined : typeof a !== 'object' ? a : a.v ? new V(...a.v) : 'c' in a ? new THREE.Color(a.c) : a.q ? new Q4(...a.q) : Object.fromEntries(Object.entries(a.o || {}).map(([k, x]) => [k, dec(x)]));
const url = () => location.protocol.replace('http', 'ws') + '//' + location.host + '/wb-ws', token = () => { try { return sessionStorage.wbTok ||= crypto.getRandomValues(new Uint32Array(4)).join('-'); } catch { return 't' + Math.random(); } };
const open = () => new Promise((ok, no) => { const w = new WebSocket(url()), x = setTimeout(() => no(Error('timeout')), 8000); w.onopen = () => { clearTimeout(x); ok(w); }; w.onerror = () => { clearTimeout(x); no(Error('offline')); }; });
// Opened from our own server: its relay carries the game. Opened from a plain web page, or with ?p2p: straight from browser to browser
let isDirect; const direct = () => isDirect ||= (async () => { if (new URLSearchParams(location.search).has('p2p')) return true; if (location.hostname.endsWith('.github.io') || location.hostname.endsWith('.itch.zone')) return true; try { (await open()).close(); return false; } catch { return true; } })();
export const goRoom = (code, take) => { if (!code) setBig(false); const u = new URL(location.href), p = u.searchParams.has('p2p'); u.search = (code ? '?room=' + code : '') + (p ? (code ? '&' : '?') + 'p2p' : '') + (code && take !== undefined ? '&take=' + take : ''); location.href = u; };
// keeps show(list) up to date with every open game. Returns a way to stop
export async function watchGames(show) {
  if (await direct()) return watchBoards(show); let off = false, w; const go = async () => { if (off) return; try { w = await open(); w.onmessage = e => { try { const m = JSON.parse(e.data); if (m.t === 'list') show(m.l.map(tidy).filter(Boolean)); } catch { } }; w.onclose = () => { show([]); setTimeout(go, 5000); }; w.send('{"t":"watch"}'); } catch { setTimeout(go, 10000); } }; go(); return () => { off = true; w?.close(); };
}
export async function makeRoom(pub) { if (await direct()) { const c = mkCode(); newRoom(c, pub); return c; } const w = await open(); return new Promise((ok, no) => { w.onmessage = e => { const m = JSON.parse(e.data); w.close(); m.t === 'made' ? ok(m.code) : no(Error(m.why)); }; w.send(JSON.stringify({ t: 'make', pub, token: token() })); }); }

export class Net {
  static async join(code) { // resolves once the room has told us which planet to build
    code = code.toUpperCase(); let back = false; try { back = sessionStorage.wbBack === code; delete sessionStorage.wbBack; } catch { } const w = await direct() ? isHost(code) ? await hostRoom(code, token()) : await joinHost(code, back) : await open(), n = new Net(); n.w = w; return new Promise((ok, no) => {
      w.onmessage = e => { if (n.you === undefined) { const m = JSON.parse(e.data); if (m.t === 'closed') return no(Error(m.why)); if (m.t !== 'hello') return; if (!!m.big !== BIG) { n.off = true; n.you = -1; setBig(m.big); try { sessionStorage.wbBack = m.code; } catch { } return void location.reload(); } Object.assign(n, { you: m.you, code: m.code, seed: m.seed, base: m.base }); n.host = m.you === 0; n.guest = !n.host; ok(n); } else n.msg(e.data); };
      w.onclose = () => { if (n.you === undefined) no(Error('offline')); else n.lost(n.why || 'The connection was lost.'); }; w.send(JSON.stringify({ t: 'join', code, token: token() }));
    });
  }
  constructor() { this.players = []; this.ev = []; this.snaps = []; this.q = []; this.depth = 0; this.w8 = 0; this.clock = 0; this.sent = 0; this.live = false; this.keys = {}; this.known = new Set(); this.shots = new Map(); this.age = 0; this.sid = 0; this.early = []; this.kits = {}; this.joins = new Map(); this.jn = null; this.info = null; this.pub = false; this.duo = null; this.asks = {}; }
  get every() { const n = this.players.length; return n > 8 ? .06 : n > 4 ? .044 : .028; } // seconds between snapshots: fewer with many guests, to spare the host's upload
  ctl(m) { if (this.w.readyState === 1) this.w.send(JSON.stringify(m)); }
  toHost(m) { if (this.w.readyState === 1) this.w.send('h' + JSON.stringify(m)); } toAll(m) { if (this.w.readyState === 1) this.w.send('a' + JSON.stringify(m)); }
  lost(why) { if (this.off) return; this.off = true; this.G ? this.G.ui.netLost(why) : 0; }
  toOne(i, m) { if (this.w.readyState === 1) this.w.send('o' + i.toString(17) + JSON.stringify(m)); }
  leave() { this.off = true; forget(this.code); this.ctl({ t: 'leave' }); setTimeout(() => goRoom(''), 400); }
  attach(G) { this.G = G; if (this.host) this.tap(); else G.cities.mirror = G.planet.mirror = true; if (this.guest) G.planet.onCarve = null; this.ctl({ t: 'ready' }); this.sendKit(); if (this.host) setInterval(() => this.report(), 1000); for (const m of this.early.splice(0)) this.msg(m); }
  msg(t) {
    if (!this.G) { if (t.includes('"t":"reload"')) return this.reload(JSON.parse(t).big); this.early.push(t); return; } const c = t[0]; try {
      if (c === 'a') { const m = JSON.parse(t.slice(1)); if (m.duo !== undefined) { this.duo = m.duo; this.G.ui.lobby(); } else if (m.start) { if (m.start.cast.some(c => c.p === this.you)) this.G.ui.netStart(m.start); } else if (m.lobby) { this.jn = null; this.G.ui.show(); } else if (m.no) { this.jn = null; this.G.ui.refused(m.no); } else if (m.sy !== undefined) this.receive(m); else if (this.jn?.buf && m.s) this.jn.buf.push(m); else if (this.live && m.s) { this.snaps.push(m); this.age = 0; for (const e of m.e) this.q.push([m.w, e]); } return; }
      if (c === 'g') return this.fromGuest(parseInt(t[1], 17), JSON.parse(t.slice(2))); const m = JSON.parse(t); if (m.t === 'room') { this.players = m.players; this.pend = m.pend; this.pub = m.pub; this.info = m.info; this.x = m.x; if (this.host) { this.duos(undefined, true); this.dropped(); } this.sendKit(); this.G.ui.lobby(); if (this.early2 !== undefined && this.info) { const k = this.early2; delete this.early2; if (this.info.run) this.want(k); } } else if (m.t === 'reload') this.reload(m.big); else if (m.t === 'closed') { this.why = m.why; this.lost(m.why || 'The room was closed.'); }
    } catch (e) { console.error(e); }
  }
  reload(big) { this.off = true; setBig(big); try { sessionStorage.wbBack = this.code || new URLSearchParams(location.search).get('room').toUpperCase(); } catch { } setTimeout(() => location.reload(), this.host ? 500 : 0); }
  sendKit() { if (this.guest && this.G) this.toHost({ kit: this.G.ui.kit }); } // the host hands everyone's techniques out with the start signal
  // ---- host
  start(mode, diff) { this.nm = mode; // a wrecked planet cannot be handed to somebody new, so then everyone gets a fresh one
    const G = this.G, on = this.players.filter(p => p.on && p.ready), dirty = G.planet.removed > 0 || G.planet.moonHealth < 1 || G.moon.items.some(i => !i.alive) || G.cities.items.some(i => !i.alive) || G.doom.state; if (wants(mode) !== BIG || dirty && (G.doom.state || on.some(p => p.i && !this.known.has(p.cid)))) return this.fresh(mode, diff); const cast = [], ids = on.map(p => p.i), n = ids.length, N = /^royale/.test(mode) ? wants(mode) ? 16 : 8 : mode === 'coop' ? Math.max(4, Math.min(12, n * 2)) : Math.max(4, mode === 'team' ? n + n % 2 : n); // how many fight. Whatever players do not fill, the computer does
    if (mode.startsWith('royale2')) { this.duos(mode); for (let k = 0, b = 0; k < N; k++) { const p = ids.find(i => this.duo.p[i] === k); if (p === undefined) while (ids.includes(b)) b++; cast.push(p === undefined ? { i: b++, team: k >> 1, ai: true, kit: randKit() } : { i: p, p, team: k >> 1, ai: false, kit: normKit(p ? this.kits[p] : G.ui.kit) }); } }
    else ids.forEach((i, k) => cast.push({ i, p: i, team: mode === 'team' ? k % 2 : mode === 'coop' ? 0 : k, ai: false, kit: normKit(i ? this.kits[i] : G.ui.kit) })); if (mode !== 'versus') for (let i = 0; cast.length < N; i++) if (!ids.includes(i)) { const a = cast.filter(c => !c.team).length; cast.push({ i, team: mode === 'team' ? (a < N / 2 ? 0 : 1) : mode === 'coop' ? 1 : cast.length, ai: true, kit: randKit() }); }
    if (new Set(cast.map(c => c.team)).size < 2) return; cast.sort((a, b) => a.team - b.team); on.forEach(p => this.known.add(p.cid)); const m = this.match = { mode, diff, cast, spin: Math.random() * 1e9 | 0 }; this.toAll({ start: m }); this.ctl({ t: 'began' }); G.ui.netStart(m);
  }
  // ---- duos: who sits where. Places 0 and 1 are the first pair, 2 and 3 the second, and so on; whatever nobody sits on is the computer's. The host keeps it and tells everyone
  duos(mode = this.G?.ui.nmode, again) {
    if (!this.host || !this.G) return; const was = JSON.stringify(this.duo); if (!mode?.startsWith('royale2')) this.duo = null; else {
      if (!this.places) { this.places = {}; try { const s = JSON.parse(sessionStorage.wbDuo); if (s.c === this.code) this.places = s.p; } catch { } } // the page may have been reloaded for a new planet
      const P = this.places, N = wants(mode) ? 16 : 8, all = this.players.map(p => p.i), full = new Set(), late = []; for (const i of all) if (P[i] >= 0 && P[i] < N && !full.has(P[i])) full.add(P[i]); else late.push(i);
      for (const i of late) { let k = 0; while (full.has(k)) k++; full.add(P[i] = k); } for (const i in this.asks) if (!all.includes(+i) || !all.includes(this.asks[i])) delete this.asks[i];
      this.duo = { n: N, p: Object.fromEntries(all.map(i => [i, P[i]])), a: { ...this.asks } }; try { sessionStorage.wbDuo = JSON.stringify({ c: this.code, p: P }); } catch { }
    } if (again && this.duo || JSON.stringify(this.duo) !== was) { this.toAll({ duo: this.duo }); this.G.ui.lobby(); }
  }
  sit(k) { if (this.host) this.move(0, k); else this.toHost({ pl: k }); } // a click on a place in the lobby
  move(i, k) { // an empty place is taken at once. Somebody else's: they are asked, and trade by picking yours in return
    const P = this.places, A = this.asks, D = this.duo; if (!D || !(i in D.p) || !(k >= 0 && k < D.n)) return; const o = this.players.find(p => p.i !== i && P[p.i] === k), settle = (...L) => { for (const x in A) if (L.includes(+x) || L.includes(A[x])) delete A[x]; };
    if (P[i] === k) delete A[i]; else if (!o) { P[i] = k; settle(i); } else if (A[o.i] === i) { P[o.i] = P[i]; P[i] = k; settle(i, o.i); } else if (A[i] === o.i) delete A[i]; else if (o.on) A[i] = o.i; this.duos();
  }
  fresh(mode, diff) { this.ctl({ t: 'reseed', pend: { mode, diff }, big: wants(mode) }); }
  dropped() { const G = this.G; if (this.live && G.phase !== 'menu') for (const f of G.fighters) if (f.eye && !this.players.some(p => p.i === f.seat && p.on)) this.give(f, -1); for (const i of this.joins.keys()) if (!this.players.some(p => p.i === i && p.on)) this.joins.delete(i); if (this.pend && this.players.every(p => p.on && p.ready) && (this.players.length > 1 || this.pend.mode !== 'versus') && !this.live) { const p = this.pend; this.pend = null; setTimeout(() => this.start(p.mode, p.diff), 600); } }
  begin() { this.live = true; this.jn = null; this.joins.clear(); document.body.classList.remove('entering'); this.ev = []; this.snaps = []; this.q = []; this.clock = this.w8 = 0; this.sent = -1; this.age = 0; for (const s of this.shots.values()) dropShot(this.G, s.m); this.shots.clear(); this.keys = {}; this.crackOk = new Set(); }
  rec(k, a) { if (this.live && !this.depth) this.ev.push([k, ...a.map(enc)]); }
  quiet(f) { this.depth++; try { return f(); } finally { this.depth--; } }
  tap() { // note every call that changes the world or draws something. Calls made inside such a call are not noted: the guest's copy makes them again
    const G = this.G, wrap = (o, n, k) => { const f = o[n]; o[n] = (...a) => { this.rec(k, a); this.depth++; try { return f.apply(o, a); } finally { this.depth--; } }; };
    const ball = G.planet.ball; G.planet.ball = (p, r, m) => { p = p.clone().fromArray(v4(p)); r = r4(r); m = r4(m); if (this.live && !this.mute) this.ev.push(['p.ball', enc(p), r, m]); ball.call(G.planet, p, r, m); }; for (const n of ['capsule', 'slab']) wrap(G.planet, n, 'p.' + n); for (const n of ['blast', 'slice', 'wake']) wrap(G.cities, n, 'c.' + n); for (const n of ['star', 'glint', 'arc', 'column', 'clear', 'dust', 'rubble', 'spark', 'flash', 'fireball', 'shell', 'ring', 'groundRing', 'heat', 'explode']) wrap(G.fx, n, 'f.' + n); wrap(G.fx.sparks, 'spawn', 'sparks'); wrap(G.fx.rocks, 'spawn', 'rocks'); for (const n of ['explode', 'nature', 'impact', 'shake', 'banner', 'ghost', 'unghost']) wrap(G, n, 'g.' + n);
    const c = G.cities, tp = c.topple, sh = c.shatter, cu = c.cutPiece; c.topple = (it, d) => { if (this.live && !this.mute) this.ev.push(['topple', it.id, enc(d)]); this.quiet(() => tp.call(c, it, d)); }; c.shatter = (s, p, n, o, v) => { if (s.id !== undefined) this.rec('shatter', [s.id, n, o, v]); this.quiet(() => sh.call(c, s, p, n, o, v)); }; c.cutPiece = (s, p, a, n, it) => { if (s.id !== undefined) this.rec('cut', [s.id, a, n]); this.quiet(() => cu.call(c, s, p, a, n, it)); };
    for (const [o, n] of [[c, 'update'], [G.doom, 'cut']]) { const f = o[n]; o[n] = (...a) => { this.mute = n === 'cut'; try { return this.quiet(() => f.apply(o, a)); } finally { this.mute = false; } }; } const ko = G.onKO; G.onKO = (f, by) => { this.rec('ko', [G.fighters.indexOf(f), G.fighters.indexOf(by)]); this.quiet(() => ko(f, by)); };
    hook.sfx = (n, k, at) => this.rec('sfx', [n, k, at ? _a.set(at.x, at.y, at.z) : null]);
  }
  tapFighter(f) { if (f.tapped) return; f.tapped = true; const s = f.shk; f.shk = (k, soft) => { this.rec('shk', [this.G.fighters.indexOf(f), k, soft]); this.quiet(() => s.call(f, k, soft)); }; }
  fromGuest(i, m) {
    const G = this.G, f = G.fighters.find(f => f.seat === i && f.eye); if (m.want !== undefined) return this.wanted(i, m.want | 0); if (m.in) return this.enter(i); if (m.pl !== undefined) return this.move(i, m.pl | 0); if (m.kit) { this.kits[i] = normKit(m.kit); return; } if (m.c) { this.crackOk?.add(i); return; } if (!f || !this.live) return; if (Array.isArray(m.sw)) return G.arrange(f, m.sw[0], m.sw[1]); if (m.z) f.transform(); else if (m.p) { if (G.clash?.has(f)) G.clash.press(f); else if (f.caught > 0) mash(f); }
    else if (Array.isArray(m.k)) { const [bits, look, eye, dist, tg, locked, van] = m.k, K = this.keys[i] ||= { now: 0, hit: 0 }; K.now = bits | 0; K.hit |= K.now; if (van & 1) K.van = true; const l = _a.set(num(look?.[0]), num(look?.[1]), num(look?.[2])); if (l.lengthSq() > .5) f.eye.look.copy(l).normalize(); f.eye.p.set(num(eye?.[0]), num(eye?.[1]), num(eye?.[2])); if (f.eye.p.distanceTo(f.p) > 120) f.eye.p.copy(f.p); f.eye.dist = Math.min(80, Math.max(0, num(dist, 11))); const t = G.fighters[tg | 0]; f.target = tg >= 0 && t && t.team !== f.team && !unseen(t, f) ? t : null; f.locked = !!locked && !!f.target; }
  }
  driveGuests() { const G = this.G; for (const f of G.fighters) if (f.eye) { const K = this.keys[f.seat] || { now: 0, hit: 0 }, b = K.now | K.hit; K.hit = 0; G.drive(f, c => b >> KEYS.indexOf(c) & 1, b >> 13 & 1, b >> 14 & 1, f.eye.look); if (K.van) { K.van = false; f.in.vanish = true; } } }
  hostStep(dt) { // after the tick
    if (!this.live) return; this.clock += dt; if (this.clock - this.sent < this.every) return; this.sent = this.clock; const G = this.G, P = G.planet, c = G.clash, n = G.cine;
    const s = G.fighters.map(f => { const a = f.act, B = f.beam, O = f.orb, D = f.hd, I = f.in, fl = (f.shown ? 1 : 0) | (f.grounded ? 2 : 0) | (I.charge ? 4 : 0) | (f.guarding ? 8 : 0) | (B.visible ? 16 : 0) | (O.visible ? 32 : 0) | (D.visible ? 64 : 0) | (a?.go ? 128 : 0) | (a?.aura ? 256 : 0) | (I.dash ? 512 : 0) | (f.locked ? 1024 : 0) | (f.dry !== undefined && G.time - f.dry < .3 ? 2048 : 0) | (f.pod ? 4096 : 0), L = f.vis || {};
      return [v2(f.root.position), q4(f.q), v2(f.tow || f.v), v4(f.f), r2(f.hp), r2(f.ki), r2(f.rage), f.tier, r2(Math.min(99, f.stun)), r2(Math.min(99, f.launch)), f.hits, r2(f.dealt || 0), r2(f.hitT), Math.round(f.total), f.best, r2(f.cruise), r2(f.burst || 0), fl, L.pose || 'idle', L.sharp || 11, L.run ? 1 : 0, r2(f.runT), f.model.expr.match(/^[a-z]*/)[0], a ? a.n : 0, a ? r2(a.k || 0) : 0, G.fighters.indexOf(f.target), B.visible ? [v2(B.position), q4(B.quaternion), r2(B.u.uLen.value), r2(B.u.uW.value)] : 0, O.visible ? [v2(O.position), r2(O.scale.x)] : 0, D.visible ? [v2(D.position), q4(D.quaternion), r2(D.scale.x)] : 0, f.ward || f.veil || f.web ? [r2(f.ward), r2(f.veil), r2(f.web)] : 0, [f.kit.h, ...f.kit.s].map(k => r2(f.scd[k] || 0)), a?.n === 'self' ? [r2(a.paid), r2(a.dmg)] : 0, f.caught > 0 ? r2(1 + f.esc) : 0]; });
    this.toAll({ w: r4(this.clock), t: r4(G.time), ph: G.phase, s, h: [P.removed, r4(P.boiled)], o: G.shots.map(o => [o.nid ||= ++this.sid, SHOT.indexOf(o.k), G.fighters.indexOf(o.own), v2(o.m.position), r2(o.m.scale.x), o.k === 'blast' || o.k === 'orb' ? 0 : q4(o.m.quaternion), o.deb || 0]), c: c ? [G.fighters.indexOf(c.a), G.fighters.indexOf(c.b), c.type, r4(c.k), r2(c.t), v2(c.mid), v4(c.dir), r2(c.L || 0), c.ball ? r2(c.ball.scale.x) : 0] : 0, n: n ? [G.fighters.indexOf(n.f), r2(n.t), n.fired ? 1 : 0, n.side] : 0, f: P.broken ? P.frags.map(f => [v2(f.off), q4(f.q)]) : 0, e: this.ev }); this.ev = []; this.hand();
  }
  get waiting() { return this.live && this.host && this.G.doom.ready && this.players.some(p => p.i && p.on && (this.joins.has(p.i) || this.G.fighters.some(f => f.seat === p.i && f.eye)) && !this.crackOk?.has(p.i)); }
  // ---- players who come in while a fight is on: one of the computer's fighters becomes theirs
  get open() { const G = this.G; return this.live && ['fight', 'ready'].includes(G.phase) && !G.doom.state; } // once the planet breaks up there is no more getting in
  free(f) { const F = this.G.fighters, held = x => [...this.joins.values()].some(j => F[j.fi] === x); return f.seat < 0 && f.hp > 0 && !held(f) && (this.match.mode !== 'coop' || !f.team || F.filter(x => x.team && x.hp > 0 && !held(x)).length > 1); } // TOGETHER: they come over to the players' side, but somebody has to be left to fight
  wanted(i, fi) { const F = this.G.fighters; if (this.joins.has(i) || !this.live || F.some(f => f.seat === i)) return; const f = this.open && (F[fi] && this.free(F[fi]) ? F[fi] : F.filter(f => this.free(f)).sort((a, b) => b.hp - a.hp)[0]); if (!f) return this.toOne(i, { no: 'No place is free in this fight. You are in the next one.' }); this.joins.set(i, { fi: F.indexOf(f), at: performance.now(), sent: false }); this.report(); }
  hand() { // right after a snapshot, so nothing is waiting to be sent that the copy already has in it
    const G = this.G, now = performance.now(); for (const [i, j] of this.joins) {
      if (now - j.at > 60000) { this.joins.delete(i); continue; } if (j.sent) continue; if (!this.open) { this.joins.delete(i); this.toOne(i, { no: 'The planet is breaking up. You are in the next fight.' }); continue; } if (!settled(G)) { if (now - j.at < 1500) continue; G.planet.drain(); }
      j.sent = true; this.toOne(i, { sy: 0 }); const f = G.fighters[j.fi]; pack(G, this.match, j.fi, i, this.match.mode === 'coop' ? 0 : f.team).then(async b => { const t = toText(b), N = Math.ceil(t.length / 40000); for (let k = 0; k < N && this.joins.get(i) === j; k++) { this.toOne(i, { sy: 1, k, n: N, d: t.slice(k * 40000, (k + 1) * 40000) }); await new Promise(r => setTimeout(r, 40)); } }).catch(e => { console.error(e); this.joins.delete(i); this.toOne(i, { no: 'Could not join this fight. You are in the next one.' }); });
    }
  }
  enter(i) { const j = this.joins.get(i), G = this.G; if (!j) return; this.joins.delete(i); if (!this.live) return; const p = this.players.find(p => p.i === i); if (p) this.known.add(p.cid); this.give(G.fighters[j.fi], i); }
  give(f, i) { // the host says whose fighter it is from now on: a player's (i) or the computer's (-1)
    const G = this.G, fi = G.fighters.indexOf(f), kit = i >= 0 && G.mode !== 'royale' ? JSON.stringify(normKit(this.kits[i])) : '', team = i >= 0 && this.match.mode === 'coop' ? 0 : f.team; this.rec('seat', [fi, i, kit, team]); this.quiet(() => this.seat(fi, i, kit, team));
    if (i < 0) { f.eye = null; G.toAI(f); } else { const k = G.ais.findIndex(a => a.f === f); if (k >= 0) G.ais.splice(k, 1); for (const n in f.in) if (typeof f.in[n] === 'boolean') f.in[n] = false; f.pow = f.tough = 1; delete this.keys[i]; f.eye = { p: f.p.clone(), look: f.f.clone(), dist: 11 }; } this.report();
  }
  seat(fi, i, kit, team) { // on every side
    const G = this.G, f = G.fighters[fi]; if (!f) return; f.seat = i; f.bot = i < 0; f.study = null; f.team = team; if (kit) { f.kit = normKit(JSON.parse(kit)); f.scd = {}; f.rel = Object.fromEntries(NAMES.map(t => [t, true])); G.mine(f, () => G.ui.keys(f.kit, G.views[0])); }
    for (const x of G.fighters) if (x.target && x.target !== x && x.target.team === x.team) { x.target = null; if (!x.bot) x.locked = false; } if (f === G.me) G.say('YOU ARE ' + f.name, document.pointerLockElement || G.ui.free ? '' : 'click to fight', 2200); else if (i < 0) G.say(f.name + ' LEFT', 'the computer takes over', 1500); else G.say('', 'A PLAYER TAKES OVER ' + f.name, 1800);
  }
  report() { // the host tells the room, and through it the public lobby, what is going on
    const G = this.G; if (!this.host || !G || this.off) return; const run = this.live && G.phase !== 'over', open = this.open, i = { run: run ? 1 : 0, mode: this.live ? this.match.mode : G.ui.nmode, diff: this.live ? this.match.diff : G.ui.diff, cast: run ? G.fighters.map(f => [f.slot, f.seat, f.team, f.hp > 0 ? 1 : 0, open && this.free(f) ? 1 : 0]) : [] }, s = JSON.stringify(i); if (s !== this.told) { this.told = s; this.ctl({ t: 'info', i }); }
  }
  // ---- guest
  want(fi) { if (this.jn || this.live) return; this.jn = {}; this.toHost({ want: fi }); this.G.ui.lobby(); }
  receive(m) { // the host's copy of the world, in pieces. Snapshots that come in meanwhile are kept
    if (!m.sy) { this.jn = { buf: [], got: [] }; return; } const j = this.jn; if (!j?.got) return; j.got[m.k] = m.d; j.k = (m.k + 1) / m.n; this.G.ui.lobby(); if (m.k < m.n - 1) return;
    unpack(j.got.join('')).then(w => { if (this.jn !== j) return; const G = this.G; apply(G, w, c => G.ui.netStart(c)); G.phase = 'fight'; G.say('JOINING THE FIGHT', '', 0); this.jn = { wait: performance.now() }; document.body.classList.add('entering'); this.snaps = j.buf.slice(-1); const at = this.snaps[0]?.w; for (const s of j.buf) for (const e of s.e) if (s.w === at || LASTS.test(e[0])) this.q.push([s.w, e]); }).catch(e => { console.error(e); this.jn = null; this.leave(); });
  }
  settle() { const P = this.G.planet; if (P.dirty.size > 6 && performance.now() - this.jn.wait < 20000) return; this.jn = null; document.body.classList.remove('entering'); this.toHost({ in: 1 }); } // the ground is drawn: now the fighter can be ours
  sendKeys() { const G = this.G, f = G.me, k = G.views[0].key; let b = 0; KEYS.forEach((c, i) => k(c) > .4 && (b |= 1 << i)); if (k('m0')) b |= 1 << 13; if (k('m2')) b |= 1 << 14; const van = f.in.vanish ? 1 : 0; f.in.vanish = false; if (G.phase !== 'fight') b = 0; this.toHost({ k: [b, v4(G.cs.look), v2(G.cam.position), r2(G.cs.dist), G.fighters.indexOf(f.target), f.locked ? 1 : 0, van] }); }
  step(dt) { // move the playback clock and return how much game time went by
    if (this.jn?.wait) this.settle();
    const G = this.G, S = this.snaps; this.age += dt; document.body.classList.toggle('stall', this.age > 2.5); if (!S.length) return 0; const last = S[S.length - 1], want = last.w - this.every * 2; if (!this.w8 || Math.abs(want - this.w8) > .6) this.w8 = want; else this.w8 += dt + (want - this.w8) * Math.min(1, dt * 3); this.w8 = Math.min(this.w8, last.w); while (S.length > 2 && S[1].w <= this.w8) S.shift();
    const A = S[0], B = S[1] || A, k = B === A ? 1 : THREE.MathUtils.clamp((this.w8 - A.w) / (B.w - A.w), 0, 1), t = A.t + (B.t - A.t) * k, d = Math.min(.1, Math.max(0, t - G.time)); G.setTime(t); const N = k > .5 ? B : A; if (N.ph !== G.phase && G.phase === 'ready' && N.ph === 'fight') { G.phase = 'fight'; if (!G.fighters.some(f => f.pod)) { G.say('FIGHT!', '', 700); sfx('boom', .3); } }
    while (this.q.length && this.q[0][0] <= this.w8) { const e = this.q.shift()[1]; try { this.play(e); } catch (x) { console.error('event', e[0], x); } } G.planet.removed = N.h[0]; G.planet.boiled = N.h[1];
    if (G.planet.broken && A.f && B.f) { G.planet.frags.forEach((f, i) => { f.off.fromArray(A.f[i][0]).lerp(_a.fromArray(B.f[i][0]), k); f.q.fromArray(A.f[i][1]).slerp(_q.fromArray(B.f[i][1]), k); }); G.planet.drift(0); }
    if (G.doom.state !== 'cut') this.scenes(N, dt); G.fighters.forEach((f, i) => A.s[i] && this.pose(f, A.s[i], B.s[i], N.s[i], k, d || dt * .001)); this.shoot(A, B, N, k); return d;
  }
  pose(f, a, b, n, k, dt) {
    const G = this.G, me = f === G.me, jump = _a.fromArray(a[0]).distanceTo(f.p.clone().fromArray(b[0])) > 60 && !(n[17] & 512) && !n[9]; if (jump) k = k > .5 ? 1 : 0; f.p.fromArray(a[0]).lerp(_a.fromArray(b[0]), k); standUp(f.p, f.up, f.f, dt); f.q.fromArray(a[1]).slerp(_q.fromArray(b[1]), k); f.v.fromArray(n[2]); f.f.fromArray(n[3]); if (n[4] < f.hp - 1) f.model.uni.uFlash.value = Math.max(f.model.uni.uFlash.value, .8);
    f.hp = n[4]; f.hpS += (f.hp - f.hpS) * Math.min(1, dt * 2.5); f.ki = n[5]; f.rage = n[6]; if (n[7] !== f.tier) { f.setTier(n[7], true); f.model.uni.uFlash.value = 1; } [f.stun, f.launch, f.hits, f.dealt, f.hitT, f.total, f.best, f.cruise, f.burst] = n.slice(8, 17); const fl = n[17]; f.shown = !!(fl & 1); [f.ward, f.veil, f.web] = n[29] || [0, 0, 0]; [f.kit.h, ...f.kit.s].forEach((t, i) => f.scd[t] = n[30][i]); f.caught = n[32] ? 1 : 0; f.esc = n[32] ? n[32] - 1 : 0; f.grounded = !!(fl & 2); f.guarding = !!(fl & 8); if (!me) { f.in.charge = !!(fl & 4); f.in.dash = !!(fl & 512); f.locked = !!(fl & 1024); f.target = G.fighters[n[25]] || null; } if (fl & 2048) f.dry = G.time; f.act = n[23] ? { n: n[23], k: n[24], go: !!(fl & 128), aura: !!(fl & 256), pose: n[18], t: 1, paid: n[31]?.[0], dmg: n[31]?.[1] } : null;
    f.root.position.copy(f.p); f.root.quaternion.copy(f.q); f.model.setPose(n[18]); f.model.face(n[22] || 'calm'); f.model.update(dt, G.time, { sharp: n[19], run: n[20], runT: n[21] }); f.root.updateMatrixWorld(true); f.model.cloth(dt, f.up, G.time); f.glow(dt, !!(fl & 4)); if (fl & 4096) { f.pod ||= {}; show(G, f, dt); } else if (f.pod) release(G, f, !!this.jn); f.dress();
    const B = n[26], O = n[27], D = n[28]; f.beam.visible = !!B; if (B) f.beam.set(new V().fromArray(B[0]), new V(0, 0, 1).applyQuaternion(_q.fromArray(B[1])), B[2], B[3]); f.orb.visible = !!O; if (O) { f.orb.position.fromArray(O[0]); f.orb.scale.setScalar(O[1]); } f.hd.visible = !!D; if (D) { f.hd.position.fromArray(D[0]); f.hd.quaternion.fromArray(D[1]); f.hd.scale.setScalar(D[2]); }
  }
  shoot(A, B, N, k) {
    const G = this.G, seen = new Set(), was = new Map(A.o.map(o => [o[0], o])); for (const o of B.o) { const own = G.fighters[o[2]]; if (!own) continue; seen.add(o[0]); let s = this.shots.get(o[0]); if (!s) { const at = new V().fromArray(o[3]), m = o[6] && takePiece(G, at, 40, 20) || shotMesh(G, SHOT[o[1]], own); m.frustumCulled = false; m.position.copy(at); m.scale.setScalar(m.userData.piece ? 1 : o[4]); G.scene.add(m); if (o[1] < 3) G.fx.trail(m, own.pa, own.pb, o[1] === 1 ? .2 : o[1] === 2 ? .85 : .62, o[1] === 2 ? .3 : .22); this.shots.set(o[0], s = { m, k: SHOT[o[1]] }); } const p = was.get(o[0]) || o; s.m.position.fromArray(p[3]).lerp(_a.fromArray(o[3]), k); if (!s.m.userData.piece) s.m.scale.setScalar(o[6] ? 2.5 : o[4]); if (o[5]) s.m.quaternion.fromArray(o[5]); }
    for (const [id, s] of this.shots) if (!seen.has(id)) { dropShot(G, s.m); this.shots.delete(id); }
  }
  scenes(N, dt) { // transformation close-up and clashes: only their cameras run here
    const G = this.G, F = G.fighters, n = N.n, c = N.c; if (n && !G.cine) { G.cine = Object.assign(Object.create(Cine.prototype), { G, f: F[n[0]], t: 0, side: n[3], fired: false }); document.body.classList.add('cine'); G.say('', ''); } if (n) { G.cine.t = Math.max(G.cine.t + dt, n[1]); G.cine.fired = !!n[2]; } else if (G.cine) { G.cine.end(); G.cine = null; }
    if (c && !G.clash) { const a = F[c[0]], b = F[c[1]], x = G.clash = Object.assign(Object.create((c[2] === 'grab' ? Grab : Clash).prototype), { G, a, b, type: c[2], tier: Math.max(a.tier, b.tier), mid: new V(), dir: new V() }); x.ui = x.has(G.me); x.press = () => this.toHost({ p: 1 }); x.L = c[7]; x.begin?.(); if (x.ui) document.body.classList.add('clash'); if (c[8]) { x.ball = orbMesh(a.pa, b.pb, true); x.ball.frustumCulled = false; G.scene.add(x.ball); } }
    if (c) { const x = G.clash; x.k = c[3]; x.t = c[4]; x.mid.fromArray(c[5]); x.dir.fromArray(c[6]); if (x.L !== c[7]) { x.L = c[7]; x.note?.(); } if (x.ball) { x.ball.position.copy(x.mid); x.ball.scale.setScalar(c[8]); } } else if (G.clash) { G.clash.end(); G.clash = null; }
  }
  play([k, ...raw]) {
    const G = this.G, F = G.fighters, a = raw.map(dec), n = k.slice(2), I = G.cities.items, own = (o, L) => L.includes(n) && o[n](...a);
    if (k.startsWith('f.')) return own(G.fx, ['star', 'glint', 'arc', 'column', 'clear', 'dust', 'rubble', 'spark', 'flash', 'fireball', 'shell', 'ring', 'groundRing', 'heat', 'explode']); if (k.startsWith('p.')) return own(G.planet, ['ball', 'capsule', 'slab']); if (k.startsWith('c.')) return own(G.cities, ['blast', 'slice', 'wake']); if (k.startsWith('g.')) return n === 'banner' ? G.say(...a) : own(G, ['explode', 'nature', 'impact', 'shake', 'ghost', 'unghost']);
    switch (k) {
      case 'sparks': return G.fx.sparks.spawn(a[0]); case 'rocks': return G.fx.rocks.spawn(a[0]); case 'shk': return F[a[0]].shk(a[1], a[2]); case 'sfx': return sfx(a[0], a[1], a[2] || null);
      case 'topple': if (I[a[0]]?.alive) G.cities.topple(I[a[0]], a[1]); return; case 'shatter': case 'cut': { const it = I[a[0]], s = it && G.cities.take(it); if (!s) return; s.gen = 1; return k === 'cut' ? G.cities.cutPiece(s, s.parts, a[1], a[2], it) : G.cities.shatter(s, s.parts, a[1], a[2], a[3]); }
      case 'ko': F[a[0]].hp = 0; return G.onKO(F[a[0]], F[a[1]] || F[a[0]]); case 'learn': return G.trainers.learn(F[a[0]], G.trainers.L[a[1]], a[2]); case 'drop': return add(G.trainers, ...a); case 'revive': return revive(G, F[a[0]], F[a[1]]); case 'seat': return this.seat(a[0], a[1], a[2], a[3]); case 'swap': return G.swapKeys(F[a[0]], a[1], a[2]); case 'grab': return tell(G, F[a[0]], F[a[1]], a[2], a[3]); case 'crack': return G.doom.begin(a[0]); case 'cutaway': return G.doom.startCut(a[0]); case 'won': if (F[a[0]] === G.me || F[a[1]] === G.me) G.say(F[a[0]] === G.me ? 'CLASH WON' : 'CLASH LOST', '', 800); return;
    }
  }
}
