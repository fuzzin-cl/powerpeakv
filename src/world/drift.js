// Small things in the air around the camera: petals and leaves over land, fireflies at night, embers deep down. All motion happens in the shader.
import * as THREE from 'three';
import { U } from './toon.js';
import { R0 } from './heightfield.js';
export class Drift {
  constructor(n = 600) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.n = g.instanceCount = n;
    let s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; g.setAttribute('aS', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, rnd), 4));
    this.u = { uDeep: { value: 0 }, uUp: { value: new THREE.Vector3(0, 1, 0) } }; const { uTime, uSpace, uNight, uKey, uAmb, uHeight, uKeyK } = U;
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime, uSpace, uNight, uKey, uAmb, uHeight, uKeyK, ...this.u },
      vertexShader: /*glsl*/`attribute vec4 aS; uniform float uTime,uSpace,uNight,uDeep; uniform vec3 uUp; uniform samplerCube uHeight; varying vec2 vQ; varying vec4 vS; varying float vK;
void main(){ vQ=position.xy; vS=aS; float B=56.,t=uTime; bool ember=uDeep>.5, fly=!ember&&aS.w<uNight*.45; vK=ember?2.:fly?1.:0.;
 vec3 a=normalize(cross(uUp,vec3(.31,.2,.93))),b=cross(uUp,a); vec3 wind=ember?uUp*(3.+aS.x*5.):fly?vec3(0.):(a*3.4+b*1.3-uUp*(.7+aS.x*.6));
 vec3 p=aS.xyz*B+wind*t+(a*sin(t*(.5+aS.y)+aS.x*40.)+b*cos(t*(.4+aS.z)+aS.y*40.)+uUp*sin(t*.9+aS.z*40.)*.6)*(fly?2.2:1.1);
 p=cameraPosition+mod(p-cameraPosition,B)-B*.5; vec3 d=normalize(p); float h=texture(uHeight,d).r,alt=length(p)-${R0}.-h,cd=distance(p,cameraPosition);
 float sz=ember?.05+.06*aS.w:fly?.055:.10+.07*aS.w; sz*=smoothstep(B*.5,B*.36,cd)*smoothstep(1.5,5.,cd)*(1.-smoothstep(.0,.3,uSpace));
 if(!ember)sz*=step(3.,h)*step(.3,alt)*smoothstep(fly?12.:46.,fly?7.:30.,alt)*(fly?1.:step(aS.w,.62)); if(fly)sz*=.35+.65*smoothstep(-.2,.7,sin(t*(1.2+aS.x)+aS.y*50.));
 vec2 q=position.xy; vec4 v=viewMatrix*vec4(p,1.); if(vK<.5){ float r=t*(1.+aS.x*2.)+aS.y*30.; q.y*=.62*(.35+.65*abs(sin(r*1.3))); q=mat2(cos(r),sin(r),-sin(r),cos(r))*q; } v.xy+=q*sz; gl_Position=projectionMatrix*v; if(sz<.004)gl_Position=vec4(2.,2.,2.,1.); }`,
      fragmentShader: /*glsl*/`varying vec2 vQ; varying vec4 vS; varying float vK; uniform vec3 uKey,uAmb; uniform float uKeyK,uTime;
void main(){ float l=length(vQ); if(l>1.)discard; vec3 c; if(vK>1.5)c=mix(vec3(1.9,1.35,.6),vec3(1.7,.5,.16),l); else if(vK>.5)c=mix(vec3(2.2,2.2,1.2),vec3(.9,1.25,.35),smoothstep(.2,1.,l));
 else { if(abs(vQ.y)>1.-vQ.x*vQ.x)discard; c=vS.w<.36?mix(vec3(1.,.66,.78),vec3(1.,.86,.90),vQ.x*.5+.5):vS.w<.5?vec3(.62,.80,.34):vec3(.97,.78,.40); c*=mix(uAmb*.75,min(uKey,vec3(1.)),.72*uKeyK); } gl_FragColor=vec4(c,0.); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false;
  }
  update(up, deep, on) { this.mesh.visible = on; this.u.uUp.value.copy(up); this.u.uDeep.value = deep; }
}
