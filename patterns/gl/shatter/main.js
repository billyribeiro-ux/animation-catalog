/**
 * Fracture étude. One faceted form is built as convex shards in a single merged geometry: for
 * every face of an icosahedron we emit a four-sided chunk (the outer triangle plus three faces
 * meeting at an inner point), tagged with its own centre, outward direction, spin axis, random
 * seed and delay. A custom vertex shader displaces each shard from one scroll-scrubbed value —
 * shards near the impact side break first — and the inner vertices glow ember, so opening
 * seams read as heat escaping. Scrolling back heals the form.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the fracture lags behind the scroll
const SHARD_RADIUS = 2.2; // radius of the whole, unbroken form
const SHARD_DETAIL = 2; // icosahedron subdivision: 20 * 4^detail shards
const EXPLODE = 3.4; // how far shards travel outward at full progress
const SPIN_RANGE = 2.6; // maximum radians a shard can turn while breaking free
const FALL = 1.0; // how far shards sag once free
const DELAY_SPREAD = 0.35; // stagger window across the form
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-phase]')];
const integrity = document.querySelector('[data-integrity]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ebe6dd');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);

// --- Build the shard geometry -----------------------------------------------------------------
const source = new THREE.IcosahedronGeometry(SHARD_RADIUS, SHARD_DETAIL);
const srcPos = source.getAttribute('position');
const shardCount = srcPos.count / 3;
const vertsPerShard = 12; // four triangles, three vertices each
const total = shardCount * vertsPerShard;
const position = new Float32Array(total * 3);
const center = new Float32Array(total * 3);
const dir = new Float32Array(total * 3);
const axis = new Float32Array(total * 3);
const rand = new Float32Array(total);
const delay = new Float32Array(total);
const inner = new Float32Array(total);

const IMPACT = new THREE.Vector3(-0.5, 0.35, 0.8).normalize(); // shards facing the opening camera break first
const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();
const cen = new THREE.Vector3();
const out = new THREE.Vector3();
const ax = new THREE.Vector3();
const rnd = new THREE.Vector3();
const write = (arr, at, v) => {
  arr[at] = v.x;
  arr[at + 1] = v.y;
  arr[at + 2] = v.z;
};

for (let f = 0; f < shardCount; f++) {
  const i0 = f * 3;
  va.fromBufferAttribute(srcPos, i0);
  vb.fromBufferAttribute(srcPos, i0 + 1);
  vc.fromBufferAttribute(srcPos, i0 + 2);
  cen.copy(va).add(vb).add(vc).multiplyScalar(1 / 3);
  out.copy(cen).normalize();
  rnd.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
  ax.copy(out).cross(rnd);
  if (ax.lengthSq() < 1e-4) ax.set(0, 1, 0);
  ax.normalize();
  const seed = Math.random();
  const hold = ((out.dot(IMPACT) + 1) / 2) * DELAY_SPREAD + seed * 0.06;

  const la = va.clone().sub(cen);
  const lb = vb.clone().sub(cen);
  const lc = vc.clone().sub(cen);
  const ld = va.clone().add(vb).add(vc).multiplyScalar(0.24).sub(cen); // inner point at 72% of the centroid radius

  let base = f * vertsPerShard;
  const emit = (v, glow) => {
    write(position, base * 3, v);
    write(center, base * 3, cen);
    write(dir, base * 3, out);
    write(axis, base * 3, ax);
    rand[base] = seed;
    delay[base] = hold;
    inner[base] = glow;
    base += 1;
  };
  emit(la, 0); emit(lb, 0); emit(lc, 0); // outer face
  emit(la, 0); emit(lb, 0); emit(ld, 1); // three walls; the inner vertex carries the ember
  emit(lb, 0); emit(lc, 0); emit(ld, 1);
  emit(lc, 0); emit(la, 0); emit(ld, 1);
}
source.dispose();

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
geometry.setAttribute('shardCenter', new THREE.BufferAttribute(center, 3));
geometry.setAttribute('shardDir', new THREE.BufferAttribute(dir, 3));
geometry.setAttribute('shardAxis', new THREE.BufferAttribute(axis, 3));
geometry.setAttribute('shardRand', new THREE.BufferAttribute(rand, 1));
geometry.setAttribute('shardDelay', new THREE.BufferAttribute(delay, 1));
geometry.setAttribute('shardInner', new THREE.BufferAttribute(inner, 1));
geometry.computeVertexNormals();

const material = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uProgress: { value: 0 },
    uExplode: { value: EXPLODE },
    uSpin: { value: SPIN_RANGE },
    uFall: { value: FALL },
    uBase: { value: new THREE.Color('#45403a') },
    uEmber: { value: new THREE.Color('#ff4a1c') },
  },
  vertexShader: `
    attribute vec3 shardCenter;
    attribute vec3 shardDir;
    attribute vec3 shardAxis;
    attribute float shardRand;
    attribute float shardDelay;
    attribute float shardInner;
    uniform float uProgress;
    uniform float uExplode;
    uniform float uSpin;
    uniform float uFall;
    varying vec3 vNormal;
    varying vec3 vView;
    varying float vInner;
    vec3 spun(vec3 v, float angle) {
      float c = cos(angle);
      float s = sin(angle);
      return v * c + cross(shardAxis, v) * s + shardAxis * dot(shardAxis, v) * (1.0 - c);
    }
    void main() {
      float local = clamp((uProgress - shardDelay) / 0.55, 0.0, 1.0);
      float pr = local * local * (3.0 - 2.0 * local);
      float angle = pr * (shardRand * 2.0 - 1.0) * uSpin;
      vec3 world = shardCenter + spun(position, angle) + shardDir * (pr * pr * uExplode);
      world.y -= pr * pr * shardRand * uFall;
      vNormal = normalMatrix * spun(normal, angle);
      vInner = shardInner * pr;
      vec4 mv = modelViewMatrix * vec4(world, 1.0);
      vView = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uBase;
    uniform vec3 uEmber;
    uniform float uProgress;
    varying vec3 vNormal;
    varying vec3 vView;
    varying float vInner;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(vView);
      float diff = max(dot(n, normalize(vec3(0.45, 0.85, 0.55))), 0.0);
      float back = max(dot(n, normalize(vec3(-0.5, -0.2, -0.6))), 0.0);
      vec3 col = uBase * (0.34 + 0.72 * diff + 0.18 * back);
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      col += vec3(0.16, 0.13, 0.10) * rim;
      col += uEmber * vInner * (0.35 + uProgress * 1.5);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const form = new THREE.Mesh(geometry, material);
form.position.set(1.0, 1.1, 0); // right of centre, so the bottom-left headline stays clear
form.frustumCulled = false;
scene.add(form);

// Soft contact shadow drawn as a radial gradient on a ground plane.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 256;
{
  const g = shadowCanvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grad.addColorStop(0, 'rgba(46, 36, 26, 0.6)');
  grad.addColorStop(1, 'rgba(46, 36, 26, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
}
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(30, 30),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, opacity: 0.32, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(1.0, -3.4, 0);
scene.add(shadow);

// One scrubbed value drives shards, camera and readout alike.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const text = `${Math.round((1 - self.progress) * 100)}%`;
      if (integrity.textContent !== text) integrity.textContent = text;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  if (first) {
    timeline.set(caption, { autoAlpha: 1, yPercent: 0 }, 0);
  } else {
    timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, stop - 0.12);
    timeline.to(caption, { autoAlpha: 1, duration: Math.max(0.001, hidden - shown) }, shown);
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -12, duration: 0.07, ease: 'power2.in' }, hidden);
});

const ease = (t) => t * t * (3 - 2 * t);

renderer.setAnimationLoop(() => {
  const p = state.progress;
  material.uniforms.uProgress.value = p;
  const e = ease(p);
  const angle = -0.55 + e * 1.15;
  const radius = 7.8 + p * 1.6;
  camera.position.set(1.0 + Math.sin(angle) * radius, 2.8 + e * 1.3, Math.cos(angle) * radius);
  camera.lookAt(1.0, 1.1, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
