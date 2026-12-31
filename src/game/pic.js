// Live pictures of the fighters: a small camera in front of each face, for the health bars and the results.
import * as THREE from 'three';
const N = 168, V = THREE.Vector3, FOV = 30, SPAN = .58, cam = new THREE.PerspectiveCamera(FOV, 1, .1, 60), _p = new V(), _s = new V(), _q = new THREE.Quaternion(), _t = new V(), _c = new THREE.Color(), TURN = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), .38);
let rt, back;
function setup() {
  rt = new THREE.WebGLRenderTarget(N, N, { samples: 4 }); const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 256; g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(128, 150); g.arc(128, 150, 260, i * .698, i * .698 + .3); g.fill(); }
  back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); back.frustumCulled = false;
}
// r: renderer, lights: the ones that light the world, f: who, el: the canvas it goes to, tint: colour behind them. Call it after the frame is drawn, never before: the shadows of the frame are left alone
export function snap(r, scene, lights, f, el, tint) {
  if (el.busy) return; if (!rt) setup(); const b = f.model.b.head, root = f.root, shown = root.visible, kids = scene.children, own = scene.matrixWorldAutoUpdate, auto = r.shadowMap.autoUpdate, was = r.getRenderTarget(), a0 = r.getClearAlpha(); r.getClearColor(_c); root.updateMatrixWorld(true);
  b.matrixWorld.decompose(_p, _q, _s); if (el.of !== f || !el.q) { el.of = f; el.q = _q.clone(); } else el.q.slerp(_q, .35); // a little late, so turning the head shows
  const k = _s.y, d = SPAN / 2 / Math.tan(FOV * Math.PI / 360) * k; cam.quaternion.copy(el.q).multiply(TURN); _p.addScaledVector(_t.set(0, 1, 0).applyQuaternion(el.q), .16 * k); cam.position.copy(_p).addScaledVector(_t.set(0, 0, 1).applyQuaternion(cam.quaternion), d); cam.near = d * .72; cam.far = d * 8; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  back.quaternion.copy(cam.quaternion); back.position.copy(_p).addScaledVector(_t, -d * 3); back.scale.setScalar(SPAN * k * 4.1); back.updateMatrixWorld(true);
  const rim = f.model.rim.filter(o => o.visible); // the aura would be a ragged blot this close
  try { root.visible = true; for (const o of rim) o.visible = false; scene.children = [...lights, back, root]; scene.matrixWorldAutoUpdate = false; r.shadowMap.autoUpdate = false; r.setClearColor(tint, 1); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); }
  finally { root.visible = shown; for (const o of rim) o.visible = true; scene.children = kids; scene.matrixWorldAutoUpdate = own; r.shadowMap.autoUpdate = auto; r.setClearColor(_c, a0); r.setRenderTarget(was); }
  if (el.width !== N) el.width = el.height = N; const g = el.g ||= el.getContext('2d'), im = el.im ||= g.createImageData(N, N), px = el.px ||= new Uint8Array(N * N * 4); el.busy = true;
  r.readRenderTargetPixelsAsync(rt, 0, 0, N, N, px).then(() => { for (let y = 0; y < N; y++) im.data.set(px.subarray((N - 1 - y) * N * 4, (N - y) * N * 4), y * N * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; g.putImageData(im, 0, 0); }).catch(() => { }).finally(() => { el.busy = false; });
}
