/**
 * Branching 3D lightning. Each strike grows a polyline by recursive midpoint displacement
 * between a cloud point and a tower top, throws a couple of dimmer branches off the channel,
 * and renders it as thick additive line segments (a crisp core under a wide halo) that bloom.
 * A restrike schedule fires two to four times per flash, rebuilding the geometry each time;
 * the flash drives a point light and a sky-brightness uniform in sync. Between strikes the
 * scene idles with drifting cloud sprites, blinking windows and a red beacon.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

// --- Tunables ---------------------------------------------------------------------------------
const BOLT_OCTAVES = 6; // midpoint-displacement depth of the main channel
const ROUGHNESS = 0.16; // initial jitter as a share of the channel length
const BRANCH_COUNT = 3; // branches thrown per strike
const RESTRIKES = [2, 4]; // min/max restrikes per flash
const STRIKE_GAP = [0.55, 0.8]; // seconds between flashes — a fast, repeating storm
const DECAY = 1.7; // per-second decay of the flash envelope
const CORE_WIDTH = 3.0; // px of the bright core
const HALO_WIDTH = 10.0; // px of the wide halo under the core
const BLOOM_STRENGTH = 0.55;
const BLOOM_THRESHOLD = 0.42;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const countEl = document.querySelector('[data-count]');
const chargeEl = document.querySelector('[data-charge]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1); // bloom under software WebGL: keep it at one
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(4, 7, 30);
camera.lookAt(0, 7, -10);

// Storm sky that brightens with the flash.
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: { uFlash: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uFlash;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y, -0.2, 1.0);
      vec3 col = mix(vec3(0.1, 0.13, 0.2), vec3(0.03, 0.045, 0.08), smoothstep(-0.1, 0.7, h));
      col += vec3(0.16, 0.1, 0.05) * smoothstep(0.25, -0.1, h) * 0.7;
      col += vec3(0.55, 0.65, 0.9) * uFlash * (0.28 + 0.5 * smoothstep(0.9, 0.0, abs(vDir.y - 0.4)));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), skyMat));

let seed = 991;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// City: dark boxes with a few dim warm windows; nothing here may cross the bloom threshold.
const towers = [];
const cityGroup = new THREE.Group();
const towerGeo = new THREE.BoxGeometry(1, 1, 1);
const towerMat = new THREE.MeshLambertMaterial({ color: 0x131a28 });
for (let i = 0; i < 14; i++) {
  const w = 2 + rnd() * 3;
  const h = 2 + rnd() * 9;
  const d = 2 + rnd() * 3;
  const x = -26 + i * 4 + (rnd() - 0.5) * 3;
  const z = -10 - rnd() * 16;
  const mesh = new THREE.Mesh(towerGeo, towerMat);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, h / 2, z);
  cityGroup.add(mesh);
  towers.push(new THREE.Vector3(x, h, z));
}
scene.add(cityGroup);

const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff5a5a });
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), beaconMat);
const tallest = towers.reduce((a, b) => (b.y > a.y ? b : a));
beacon.position.set(tallest.x, tallest.y + 0.2, tallest.z);
scene.add(beacon);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), new THREE.MeshLambertMaterial({ color: 0x0a0f18 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

scene.add(new THREE.HemisphereLight(0x2a3550, 0x090c12, 0.85));

// Cloud sprites near the top of the frame.
const cloudCanvas = document.createElement('canvas');
cloudCanvas.width = 128;
cloudCanvas.height = 64;
const cctx = cloudCanvas.getContext('2d');
for (let i = 0; i < 9; i++) {
  const gx = 14 + rnd() * 100;
  const gy = 14 + rnd() * 36;
  const gr = 16 + rnd() * 22;
  const grad = cctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
  grad.addColorStop(0, 'rgba(160, 175, 205, 0.5)');
  grad.addColorStop(1, 'rgba(160, 175, 205, 0)');
  cctx.fillStyle = grad;
  cctx.fillRect(0, 0, 128, 64);
}
const cloudTex = new THREE.CanvasTexture(cloudCanvas);
const clouds = [];
for (let i = 0; i < 6; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0x39435a, transparent: true, opacity: 0.85, depthWrite: false }));
  sprite.scale.set(26 + rnd() * 18, 8 + rnd() * 5, 1);
  sprite.position.set(-30 + i * 12 + rnd() * 6, 17 + rnd() * 3, -14 - rnd() * 10);
  scene.add(sprite);
  clouds.push(sprite);
}

// Lightning: crisp core line + wide halo line, rebuilt per restrike.
const boltGeo = new LineSegmentsGeometry();
const coreMat = new LineMaterial({
  color: 0xdfeaff,
  linewidth: CORE_WIDTH,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const haloMat = new LineMaterial({
  color: 0x6fa8ff,
  linewidth: HALO_WIDTH,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
coreMat.resolution.set(window.innerWidth, window.innerHeight);
haloMat.resolution.set(window.innerWidth, window.innerHeight);
const coreLine = new LineSegments2(boltGeo, coreMat);
const haloLine = new LineSegments2(boltGeo, haloMat);
coreLine.frustumCulled = false;
haloLine.frustumCulled = false;
scene.add(haloLine);
scene.add(coreLine);

const flashLight = new THREE.PointLight(0xbfd4ff, 0, 90, 2);
scene.add(flashLight);

function jagged(a, b, roughness, octaves) {
  let pts = [a.clone(), b.clone()];
  let offset = a.distanceTo(b) * roughness;
  for (let o = 0; o < octaves; o++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const dir = p1.clone().sub(p0).normalize();
      const jitter = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5);
      jitter.addScaledVector(dir, -jitter.dot(dir));
      if (jitter.lengthSq() < 1e-6) jitter.set(0, 0.2, 1);
      jitter.normalize().multiplyScalar(offset * (0.55 + rnd() * 0.9));
      next.push(mid.add(jitter));
    }
    next.push(pts[pts.length - 1]);
    pts = next;
    offset *= 0.5;
  }
  return pts;
}

function rebuildBolt() {
  const from = new THREE.Vector3(-8 + rnd() * 16, 16 + rnd() * 3, -12 - rnd() * 8);
  const target = towers[Math.floor(rnd() * towers.length)];
  const to = target.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 0.6));
  const main = jagged(from, to, ROUGHNESS, BOLT_OCTAVES);
  const segments = [];
  const push = (poly) => {
    for (let i = 0; i < poly.length - 1; i++) {
      segments.push(poly[i].x, poly[i].y, poly[i].z, poly[i + 1].x, poly[i + 1].y, poly[i + 1].z);
    }
  };
  push(main);
  for (let b = 0; b < BRANCH_COUNT; b++) {
    const idx = Math.floor(main.length * (0.3 + rnd() * 0.45));
    const at = main[idx];
    const rest = main[main.length - 1].clone().sub(at);
    const dir = rest.normalize().add(new THREE.Vector3((rnd() - 0.5) * 1.4, -0.3 - rnd() * 0.5, (rnd() - 0.5) * 1.4)).normalize();
    const branch = jagged(at, at.clone().addScaledVector(dir, rest.length() * (0.3 + rnd() * 0.3)), 0.22, 4);
    push(branch);
  }
  boltGeo.setPositions(segments);
  flashLight.position.copy(main[Math.floor(main.length * 0.55)]);
}

// Restrike schedule: energy spikes per restrike and decays exponentially.
let nextStrike = 0.6;
let restrikes = [];
let energy = 0;
let strikes = 0;
let lastNow = 0;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2), BLOOM_STRENGTH, 0.55, BLOOM_THRESHOLD);
composer.addPass(bloom);
composer.addPass(new OutputPass());

function frame(now) {
  const t = now / 1000;
  const dt = Math.min(0.1, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;

  if (t >= nextStrike) {
    const n = RESTRIKES[0] + Math.floor(rnd() * (RESTRIKES[1] - RESTRIKES[0] + 1));
    restrikes = [];
    for (let i = 0; i < n; i++) restrikes.push({ at: t + i * (0.06 + rnd() * 0.1), fresh: true, until: 0 });
    strikes += 1;
    countEl.textContent = String(strikes);
    nextStrike = t + STRIKE_GAP[0] + rnd() * (STRIKE_GAP[1] - STRIKE_GAP[0]);
  }

  let regenerate = false;
  restrikes = restrikes.filter((r) => {
    if (r.fresh && t >= r.at) {
      r.fresh = false;
      r.until = r.at + 0.7;
      energy += 0.8 + rnd() * 0.35;
      regenerate = true;
    }
    return t < r.until;
  });
  energy *= Math.exp(-dt * DECAY);
  if (regenerate) rebuildBolt();

  const env = Math.min(energy, 1);
  coreMat.opacity = env;
  haloMat.opacity = env * 0.32;
  flashLight.intensity = env * 55;
  skyMat.uniforms.uFlash.value = env * 0.38;
  chargeEl.textContent = env > 0.05 ? `${Math.round(env * 100)}%` : 'idle';

  // Ambient life between strikes.
  beacon.visible = Math.sin(t * 2.4) > -0.2;
  clouds.forEach((c, i) => {
    c.position.x += dt * (0.12 + i * 0.02);
    if (c.position.x > 42) c.position.x = -42;
  });

  composer.render();
  requestAnimationFrame(frame);
}

rebuildBolt();
composer.render(); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  coreMat.resolution.set(window.innerWidth, window.innerHeight);
  haloMat.resolution.set(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
