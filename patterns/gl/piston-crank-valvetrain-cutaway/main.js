/**
 * A cutaway inline-four driven by scroll: scroll progress is crank angle over 1,350
 * degrees. Pistons ride real slider-crank kinematics with throws paired a half-turn apart,
 * connecting rods articulate between crank pins and wrist pins, cam lobes turn at half
 * speed and crack the valves on centred pulses, and combustion flashes fire in the
 * 1-3-4-2 order with a point light following the charge.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the engine lags behind the scroll
const CRANK_TOTAL_DEG = 1350; // crank degrees across the full scroll
const CRANK_R = 0.2; // crank throw radius (metres-ish, scene units)
const ROD_L = 0.8; // connecting rod length
const VALVE_WINDOW = 115; // half-width of the valve lift pulse, degrees
const EX_CENTER = 270; // exhaust valve lift centre, cycle degrees
const IN_CENTER = 450; // intake valve lift centre, cycle degrees
const CYL_X = [-1.65, -0.55, 0.55, 1.65];
const OFF_DEG = [0, 540, 180, 360]; // firing order 1-3-4-2
const CAMERA_STOPS = [
  [4.4, 1.6, 5.2],
  [-4.3, 1.2, 4.3],
  [0.8, 2.7, 6.5],
];
const TARGET_STOPS = [
  [0.1, 0.55, 0],
  [-0.4, 0.6, 0],
  [0, 0.6, 0],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#101114');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 80);
const cameraPath = new THREE.CatmullRomCurve3(CAMERA_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_STOPS.map((s) => new THREE.Vector3(...s)), false, 'centripetal');
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();

const alloy = new THREE.MeshStandardMaterial({ color: '#b9bfc9', metalness: 0.85, roughness: 0.35 });
const steelOil = new THREE.MeshStandardMaterial({ color: '#4c525c', metalness: 1, roughness: 0.22 });
const iron = new THREE.MeshStandardMaterial({ color: '#262a30', metalness: 0.4, roughness: 0.62 });
const brass = new THREE.MeshStandardMaterial({ color: '#b98a44', metalness: 1, roughness: 0.35 });
const boreGlass = new THREE.MeshStandardMaterial({
  color: '#9fb2c8',
  metalness: 0.9,
  roughness: 0.12,
  transparent: true,
  opacity: 0.16,
  side: THREE.DoubleSide,
  depthWrite: false,
});

// Studio backdrop.
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 40),
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - vec2(0.5, 0.42);
        float r = length(p * vec2(1.3, 1.8));
        vec3 col = mix(vec3(0.050, 0.053, 0.062), vec3(0.020, 0.021, 0.026), smoothstep(0.0, 0.9, r));
        col += vec3(0.055, 0.058, 0.07) * exp(-r * r * 3.0) * 0.5;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
backdrop.position.set(0, 0.5, -18);
scene.add(backdrop);

// Block: back wall, crankcase, bearing stands.
const block = new THREE.Group();
const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.6, 1.75, 0.08), iron);
backWall.position.set(0, 0.6, -0.62);
const caseFloor = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.1, 1.0), iron);
caseFloor.position.set(0, -0.6, 0);
block.add(backWall, caseFloor);
for (let i = 0; i < 5; i++) {
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.55), iron);
  stand.position.set(-2.2 + i * 1.1, -0.28, 0);
  block.add(stand);
}
scene.add(block);

// Crankshaft: one shaft, four throws, a flywheel and a pulley.
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 6.6, 14), steelOil);
shaft.rotation.z = Math.PI / 2;
scene.add(shaft);
const throws = [];
for (let i = 0; i < 4; i++) {
  const g = new THREE.Group();
  g.position.x = CYL_X[i];
  const webA = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.24), steelOil);
  webA.position.x = -0.16;
  const webB = webA.clone();
  webB.position.x = 0.16;
  const weight = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.5), steelOil);
  weight.position.y = -0.34;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 12), steelOil);
  pin.rotation.z = Math.PI / 2;
  pin.position.y = CRANK_R;
  g.add(webA, webB, weight, pin);
  scene.add(g);
  throws.push(g);
}
const flywheel = new THREE.Group();
const flyDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.1, 28), alloy);
flyDisc.rotation.z = Math.PI / 2;
flywheel.add(flyDisc);
flywheel.position.x = 3.3;
scene.add(flywheel);
const pulley = new THREE.Group();
const pulleyDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 20), brass);
pulleyDisc.rotation.z = Math.PI / 2;
pulley.add(pulleyDisc);
pulley.position.x = -3.3;
scene.add(pulley);

// Pistons, rods, glass bores.
function springGeometry() {
  const pts = [];
  const turns = 5;
  const seg = 44;
  const r = 0.048;
  const h = 0.14;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg;
    pts.push(new THREE.Vector3(Math.cos(u * turns * Math.PI * 2) * r, u * h - h / 2, Math.sin(u * turns * Math.PI * 2) * r));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0095, 5, false);
}
const springGeo = springGeometry();
const pistons = [];
const rods = [];
for (let i = 0; i < 4; i++) {
  const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.35, 28, 1, true), boreGlass);
  bore.position.set(CYL_X[i], 0.745, 0);
  scene.add(bore);

  const piston = new THREE.Group();
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.36, 24), alloy);
  const ringA = new THREE.Mesh(new THREE.CylinderGeometry(0.318, 0.318, 0.018, 24), iron);
  ringA.position.y = 0.1;
  const ringB = ringA.clone();
  ringB.position.y = 0.03;
  const wristPin = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 10), steelOil);
  wristPin.rotation.x = Math.PI / 2;
  wristPin.position.y = -0.08;
  piston.add(crown, ringA, ringB, wristPin);
  piston.position.set(CYL_X[i], 1, 0);
  scene.add(piston);
  pistons.push(piston);

  const rod = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1, 0.06), steelOil);
  rod.scale.y = ROD_L;
  const bigEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 14), steelOil);
  bigEnd.rotation.x = Math.PI / 2;
  rod.add(bigEnd);
  scene.add(rod);
  rods.push(rod);
}

// Valves with springs, and cam lobes on two shafts.
function makeValve(x, z) {
  const g = new THREE.Group();
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.02, 0.055, 16), steelOil);
  head.position.y = 1.34;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), alloy);
  stem.position.y = 1.4775;
  const retainer = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 10), brass);
  retainer.position.y = 1.585;
  const spring = new THREE.Mesh(springGeo, steelOil);
  spring.position.y = 1.41;
  g.add(head, stem, retainer, spring);
  g.position.set(x, 0, z);
  scene.add(g);
  return {
    setLift(L) {
      g.position.y = -L * 0.09;
      const compress = 1 - L * 0.4;
      spring.scale.y = compress;
      spring.position.y = 1.41 + 0.07 * (compress - 1) + 0.07;
    },
  };
}
function makeLobe(x, z) {
  const g = new THREE.Group();
  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), steelOil);
  egg.scale.set(0.6, 1.45, 0.75);
  egg.position.y = 0.055;
  g.add(egg);
  g.position.set(x, 1.72, z);
  scene.add(g);
  return { setAngle(a) { g.rotation.x = a; } };
}
const exhaustValves = [];
const intakeValves = [];
const exhaustLobes = [];
const intakeLobes = [];
for (let i = 0; i < 4; i++) {
  exhaustValves.push(makeValve(CYL_X[i] + 0.15, -0.18));
  intakeValves.push(makeValve(CYL_X[i] - 0.15, 0.18));
  exhaustLobes.push(makeLobe(CYL_X[i] + 0.15, -0.18));
  intakeLobes.push(makeLobe(CYL_X[i] - 0.15, 0.18));
}
const camA = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6.4, 12), steelOil);
camA.rotation.z = Math.PI / 2;
camA.position.set(0, 1.72, -0.18);
const camB = camA.clone();
camB.position.z = 0.18;
scene.add(camA, camB);

// Combustion flashes: additive sprites, one per cylinder.
function sparkTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 240, 210, 1)');
  grad.addColorStop(0.25, 'rgba(255, 170, 80, 0.85)');
  grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const sparkTex = sparkTexture();
const sparks = [];
for (let i = 0; i < 4; i++) {
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: sparkTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })
  );
  sprite.scale.set(0.6, 0.6, 1);
  sprite.position.set(CYL_X[i], 1.3, 0);
  scene.add(sprite);
  sparks.push(sprite);
}
const flameLight = new THREE.PointLight('#ff9a4a', 0, 6, 2);
scene.add(flameLight);

scene.add(new THREE.HemisphereLight('#3a4048', '#0e0f12', 0.5));
const keyLight = new THREE.DirectionalLight('#fff0dd', 1.15);
keyLight.position.set(4, 6, 5);
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight('#8fb0d8', 0.55);
rimLight.position.set(-5, 2.5, -4);
scene.add(rimLight);

// Scroll: one timeline scrubs a single progress value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold on a stop and crossfade while the engine turns.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

// Dwell easing: linger on each of the three framings.
const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const DEG = 180 / Math.PI;
const pulse = (c, center, width) => {
  let d = Math.abs(c - center);
  d = Math.min(d, 720 - d);
  return d < width ? 0.5 * (1 + Math.cos((Math.PI * d) / width)) : 0;
};

renderer.setAnimationLoop(() => {
  const pr = dwell(state.progress);
  const theta = (pr * CRANK_TOTAL_DEG * Math.PI) / 180;
  const cycleDeg = (((theta * 2 * DEG) % 720) + 720) % 720;
  let maxFlame = 0;
  let flameIdx = 0;
  for (let i = 0; i < 4; i++) {
    const ti = theta + (i === 0 || i === 3 ? 0 : Math.PI);
    const s = Math.sin(ti);
    const pinY = CRANK_R * Math.cos(ti);
    const pinZ = CRANK_R * s;
    const dy = Math.sqrt(ROD_L * ROD_L - CRANK_R * CRANK_R * s * s);
    const yp = pinY + dy;
    pistons[i].position.y = yp + 0.08;
    rods[i].position.set(CYL_X[i], (yp + pinY) / 2, pinZ / 2);
    rods[i].rotation.x = Math.atan2(-pinZ, dy);
    throws[i].rotation.x = ti;

    const cd = (((cycleDeg + OFF_DEG[i]) % 720) + 720) % 720;
    exhaustValves[i].setLift(pulse(cd, EX_CENTER, VALVE_WINDOW));
    intakeValves[i].setLift(pulse(cd, IN_CENTER, VALVE_WINDOW));
    exhaustLobes[i].setAngle((((cd - EX_CENTER) / 2 + 180) * Math.PI) / 180);
    intakeLobes[i].setAngle((((cd - IN_CENTER) / 2 + 180) * Math.PI) / 180);

    const dFire = Math.min(cd, 720 - cd);
    const flame = Math.exp(-Math.pow(dFire / 26, 2));
    sparks[i].material.opacity = Math.min(1, flame * 1.2);
    if (flame > maxFlame) {
      maxFlame = flame;
      flameIdx = i;
    }
  }
  flywheel.rotation.x = theta;
  pulley.rotation.x = theta;
  flameLight.position.set(CYL_X[flameIdx], 1.25, 0);
  flameLight.intensity = 110 * maxFlame;

  cameraPath.getPointAt(pr, camPos);
  targetPath.getPointAt(pr, camTgt);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);
  renderer.render(scene, camera);

  const deg = String(Math.round(pr * CRANK_TOTAL_DEG)).padStart(4, '0');
  const text = maxFlame > 0.35 ? `${deg}° · IGNITION ${flameIdx + 1}` : `${deg}° · COMPRESSION`;
  if (readout.textContent !== text) readout.textContent = text;
  fill.style.transform = `scaleX(${pr})`;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
