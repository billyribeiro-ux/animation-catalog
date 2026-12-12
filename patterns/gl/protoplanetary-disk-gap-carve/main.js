/**
 * Protoplanetary disk gap carve.
 *
 * One Points cloud of backlit amber dust orbits a newborn star with Keplerian shear
 * (omega = KEPLER * r^-1.5), so the inner disk visibly leads the outer one and the two-arm
 * spiral wound into the brightness keeps winding on its own clock. Scroll progress grows
 * two planets: as each one's mass rises, a dark annular gap opens along its orbit — grains
 * near the gap are pushed toward its walls, where their density piles up and brightens
 * under additive blending, while the gap itself reads black against the lit disk.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DUST_COUNT = 24000;    // grains in the disk
const DISK_IN = 1.5;         // inner edge of the dust
const DISK_OUT = 8.4;        // outer edge
const KEPLER = 1.1;          // angular-speed constant: omega = KEPLER * r^-1.5
const SPIRAL_TIGHT = 2.6;    // winding of the two spiral arms
const PLANET_A_R = 3.4;      // orbit radius of world A
const PLANET_B_R = 6.3;      // orbit radius of world B
const GAP_A = 0.85;          // full-mass half width of gap A
const GAP_B = 1.05;          // full-mass half width of gap B
const PUSH = 0.55;           // how far grains are shoved toward the gap walls
const GROW_A = [0.06, 0.48]; // scroll window over which world A grows (fully carved by mid-scroll)
const GROW_B = [0.30, 0.96]; // scroll window over which world B grows (only begun at mid-scroll)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const numA = document.querySelector('[data-mass-a]');
const numB = document.querySelector('[data-mass-b]');
const fillA = document.querySelector('[data-fill-a]');
const fillB = document.querySelector('[data-fill-b]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050403');

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 8.6, 13.6);
camera.lookAt(0.6, -0.6, 0);

// Deterministic dust field.
let seed = 20261212;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const geo = new THREE.BufferGeometry();
const pos = new Float32Array(DUST_COUNT * 3);
const aRadius = new Float32Array(DUST_COUNT);
const aTheta = new Float32Array(DUST_COUNT);
const aY = new Float32Array(DUST_COUNT);
const aSize = new Float32Array(DUST_COUNT);
const aTint = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  const r = Math.sqrt(DISK_IN * DISK_IN + (DISK_OUT * DISK_OUT - DISK_IN * DISK_IN) * rand());
  const th = rand() * Math.PI * 2;
  aRadius[i] = r;
  aTheta[i] = th;
  aY[i] = (rand() + rand() - 1) * 0.16 * (0.5 + r / DISK_OUT);
  aSize[i] = 0.028 + rand() * 0.042;
  aTint[i] = Math.min(1, Math.max(0, (r - DISK_IN) / (DISK_OUT - DISK_IN) + (rand() - 0.5) * 0.25));
  pos[i * 3] = Math.cos(th) * r;
  pos[i * 3 + 1] = aY[i];
  pos[i * 3 + 2] = Math.sin(th) * r;
}
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('aRadius', new THREE.BufferAttribute(aRadius, 1));
geo.setAttribute('aTheta', new THREE.BufferAttribute(aTheta, 1));
geo.setAttribute('aY', new THREE.BufferAttribute(aY, 1));
geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));
geo.setAttribute('aTint', new THREE.BufferAttribute(aTint, 1));

const uniforms = {
  uTime: { value: 0 },
  uMassA: { value: 0 },
  uMassB: { value: 0 },
  uGapA: { value: GAP_A },
  uGapB: { value: GAP_B },
  uScale: { value: 600 },
};
const dustMat = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    uniform float uTime;
    uniform float uMassA;
    uniform float uMassB;
    uniform float uGapA;
    uniform float uGapB;
    uniform float uScale;
    attribute float aRadius;
    attribute float aTheta;
    attribute float aY;
    attribute float aSize;
    attribute float aTint;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      float r = aRadius;
      float theta = aTheta + uTime * ${KEPLER.toFixed(2)} * pow(r, -1.5);
      float dA = r - ${PLANET_A_R.toFixed(1)};
      float gA = uMassA * (1.0 - smoothstep(uGapA * 0.5, uGapA * 1.3, abs(dA)));
      float dB = r - ${PLANET_B_R.toFixed(1)};
      float gB = uMassB * (1.0 - smoothstep(uGapB * 0.5, uGapB * 1.3, abs(dB)));
      r += (dA < 0.0 ? -1.0 : 1.0) * gA * ${PUSH.toFixed(2)};
      r += (dB < 0.0 ? -1.0 : 1.0) * gB * ${PUSH.toFixed(2)};
      float g = max(gA, gB);
      float arm = 0.62 + 0.38 * sin(2.0 * theta - ${SPIRAL_TIGHT.toFixed(1)} * log(r));
      float alpha = (1.0 - 0.94 * g) * arm;
      alpha *= smoothstep(1.15, 1.75, r);
      alpha *= 1.0 - smoothstep(7.1, 8.4, r);
      alpha *= 0.85 + 0.15 * sin(uTime * 2.3 + aTheta * 7.0);
      vAlpha = alpha;
      vec3 col = mix(vec3(1.0, 0.87, 0.63), vec3(0.78, 0.38, 0.14), aTint);
      col = mix(col, vec3(1.0, 0.96, 0.86), smoothstep(3.4, 1.5, r) * 0.55);
      vColor = col;
      vec4 mv = modelViewMatrix * vec4(cos(theta) * r, aY, sin(theta) * r, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(aSize * uScale / -mv.z, 1.0, 8.0);
    }`,
  fragmentShader: `
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float d2 = dot(q, q);
      if (d2 > 1.0) discard;
      float a = vAlpha * pow(1.0 - d2, 2.1);
      gl_FragColor = vec4(vColor * (0.8 + 0.85 * (1.0 - d2)), a);
    }`,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
scene.add(new THREE.Points(geo, dustMat));

function makeGlow(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, col]) => gr.addColorStop(at, col));
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const glowTex = makeGlow([
  [0, 'rgba(255, 246, 228, 1)'],
  [0.3, 'rgba(255, 178, 92, 0.5)'],
  [1, 'rgba(255, 140, 60, 0)'],
]);

scene.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3dd' })));
const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.9 }));
coreGlow.scale.setScalar(3.4);
scene.add(coreGlow);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.28 }));
halo.scale.setScalar(9.5);
scene.add(halo);

function makePlanet(tint, glowTint) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.55, metalness: 0.15, emissive: new THREE.Color(glowTint), emissiveIntensity: 0 });
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 2), mat);
  group.add(body);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: glowTint, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  glow.scale.setScalar(1.5);
  group.add(glow);
  group.userData = { body, glow, mat };
  scene.add(group);
  return group;
}
const planetA = makePlanet('#b98a5e', '#ffb066');
const planetB = makePlanet('#8f7f6a', '#ffd9a0');

scene.add(new THREE.AmbientLight(0xfff2e0, 0.4));
const key = new THREE.DirectionalLight(0xfff1e0, 1.9);
key.position.set(4, 6, 3);
scene.add(key);

const seg = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const smooth = (x) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

function placePlanet(group, orbit, phase, t, mass) {
  const a = phase + t * KEPLER * Math.pow(orbit, -1.5);
  group.position.set(Math.cos(a) * orbit, 0, Math.sin(a) * orbit);
  const show = mass > 0.02;
  group.userData.body.visible = show;
  group.userData.glow.visible = show;
  const s = 0.45 + 0.75 * mass;
  group.userData.body.scale.setScalar(show ? s : 0.001);
  group.userData.mat.emissiveIntensity = mass * 1.5;
  group.userData.glow.material.opacity = mass * 0.5;
}

function update(t) {
  const p = progress.value;
  const mA = smooth(seg(p, GROW_A[0], GROW_A[1]));
  const mB = smooth(seg(p, GROW_B[0], GROW_B[1]));
  uniforms.uTime.value = t;
  uniforms.uMassA.value = mA;
  uniforms.uMassB.value = mB;
  uniforms.uGapA.value = GAP_A * (0.35 + 0.65 * mA);
  uniforms.uGapB.value = GAP_B * (0.35 + 0.65 * mB);
  placePlanet(planetA, PLANET_A_R, 0.8, t, mA);
  placePlanet(planetB, PLANET_B_R, 2.6, t, mB);
  halo.material.opacity = 0.26 + 0.05 * Math.sin(t * 1.7);
  numA.textContent = mA.toFixed(2);
  numB.textContent = mB.toFixed(2);
  fillA.style.transform = `scaleX(${mA.toFixed(3)})`;
  fillB.style.transform = `scaleX(${mB.toFixed(3)})`;
}

const progress = { value: 0 };
function readScroll() {
  const doc = document.documentElement;
  const max = Math.max(1, doc.scrollHeight - window.innerHeight);
  progress.value = Math.min(1, Math.max(0, (window.scrollY || doc.scrollTop || 0) / max));
}
window.addEventListener('scroll', readScroll, { passive: true });

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  // Pan the disk right so the copy block and the rail keep clear dark space around them.
  camera.setViewOffset(w, h, -0.06 * w, -0.26 * h, w, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)));
}
window.addEventListener('resize', onResize);
onResize();

function frame(nowMs) {
  update(nowMs / 1000);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// The first captured frame must already show the composed disk, so paint one synchronously.
readScroll();
update(0);
renderer.render(scene, camera);
requestAnimationFrame(frame);
