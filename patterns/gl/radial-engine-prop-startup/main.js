/**
 * Radial engine startup, fired by one click on the Start plate.
 *
 * A vintage nine-cylinder radial sits cold on the dawn apron, propeller still. Clicking
 * Start lurches the crank through its kick-over, the engine catches, all nine cylinders
 * light in a stagger, RPM climbs until the blades melt into a blurred disc, and the
 * airframe rolls forward and parks, running. All clocks are seconds; the at-rest page is
 * still, so the gate settles before it presses, and the final running pose holds.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CATCH_AT = 1.0;     // seconds after Start when the engine catches
const RUN_RPM = 1180;     // plateau revolutions per minute
const KICK_ANGLE = 2.6;   // radians of the starter's kick-over
const KICK_DUR = 1.25;    // seconds the starter's kick-over takes
const TAXI_AT = 1.25;     // seconds after Start when the airframe begins to roll
const TAXI_ROLL = 1.7;    // how far the airframe rolls before parking
const TAXI_DUR = 0.9;     // seconds the taxi roll takes
const TAXI_DRIFT = -0.22; // sideways drift while rolling, a little to one side
const TAXI_YAW = -0.45;   // nose-out yaw so the linen fuselage shows behind disc
const CAM_YAW = 0.66;     // radians the camera swings open while the airframe taxis
// ---------------------------------------------------------------------------------------------

const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe9cfa2, 9, 30);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const CAM = new THREE.Vector3(0.5, 1.3, 6.8);
const LOOK = new THREE.Vector3(0.8, 0.9, 0);
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.copy(CAM);
camera.lookAt(LOOK);

// --- Sky and apron -----------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    uZenith: { value: new THREE.Color('#9cb7cb') },
    uHorizon: { value: new THREE.Color('#e9cfa2') },
    uSunDir: { value: new THREE.Vector3(-0.62, 0.1, 0.45).normalize() },
  },
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 uZenith;
    uniform vec3 uHorizon;
    uniform vec3 uSunDir;
    varying vec3 vDir;
    void main() {
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 col = mix(uHorizon, uZenith, smoothstep(0.02, 0.5, h));
      float s = max(dot(normalize(vDir), uSunDir), 0.0);
      col += vec3(1.0, 0.85, 0.6) * (pow(s, 24.0) * 0.85 + pow(s, 5.0) * 0.22);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 12), skyMat);
sky.renderOrder = -1;
scene.add(sky);

function apronTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#b5a892';
  g.fillRect(0, 0, 512, 512);
  let seed = 11;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 2400; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(70, 62, 50, 0.28)' : 'rgba(232, 224, 205, 0.3)';
    g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2);
  }
  g.strokeStyle = 'rgba(60, 54, 44, 0.4)';
  g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo(i * 128, 0);
    g.lineTo(i * 128, 512);
    g.stroke();
    g.beginPath();
    g.moveTo(0, i * 128);
    g.lineTo(512, i * 128);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  return tex;
}

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(44, 40),
  new THREE.MeshStandardMaterial({ map: apronTexture(), roughness: 1, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

function softShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(28, 22, 15, 0.45)');
  grad.addColorStop(1, 'rgba(28, 22, 15, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(4.2, 3),
  new THREE.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2;

// --- Airframe -----------------------------------------------------------------------------------
const AF = new THREE.Group();
AF.position.set(1.35, 0, 0);
scene.add(AF);
// the ground shadow travels with the airframe so the roll reads against the apron
AF.add(shadow);
shadow.position.set(-0.2, 0.012, -0.2);
const ENG = new THREE.Group();
ENG.position.y = 1.1;
AF.add(ENG);

const darkMetal = new THREE.MeshStandardMaterial({ color: 0x383b3f, metalness: 0.6, roughness: 0.5, envMapIntensity: 0.8 });
const finMetal = new THREE.MeshStandardMaterial({ color: 0x4a4e52, metalness: 0.7, roughness: 0.4, envMapIntensity: 1 });
const linenMat = new THREE.MeshStandardMaterial({ color: 0xe3d3ae, roughness: 0.9, metalness: 0, envMapIntensity: 0.25 });

function oilCowlTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#33362b';
  g.fillRect(0, 0, 256, 256);
  let seed = 17;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < 60; i++) {
    g.globalAlpha = 0.1 + rnd() * 0.25;
    g.fillStyle = rnd() > 0.35 ? '#171a14' : '#565b48';
    const x = rnd() * 256;
    g.fillRect(x, rnd() * 60, 1.5 + rnd() * 4, 120 + rnd() * 190);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const crankcase = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.72, 24), darkMetal);
crankcase.rotation.x = Math.PI / 2;
ENG.add(crankcase);
const rearCase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 20), darkMetal);
rearCase.rotation.x = Math.PI / 2;
rearCase.position.z = -0.5;
ENG.add(rearCase);

// nine cylinder heads, radial number one at top dead center
const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 210, 140, 0.95)');
  grad.addColorStop(0.45, 'rgba(255, 140, 50, 0.5)');
  grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
})();

const headGlows = [];
for (let i = 0; i < 9; i++) {
  const a = Math.PI / 2 + (i * Math.PI * 2) / 9;
  const dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  const head = new THREE.Group();
  head.position.copy(dir).multiplyScalar(0.62);
  head.position.z = 0.18;
  head.rotation.z = a - Math.PI / 2;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.185, 0.42, 14), finMetal);
  barrel.position.y = 0.21;
  head.add(barrel);
  for (let f = 0; f < 4; f++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.028, 14), finMetal);
    fin.position.y = 0.1 + f * 0.07;
    head.add(fin);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.1, 14), darkMetal);
  cap.position.y = 0.46;
  head.add(cap);
  const rocker = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.16), darkMetal);
  rocker.position.y = 0.54;
  head.add(rocker);
  const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.22, 8), darkMetal);
  stub.position.set(-0.15, 0.28, 0.06);
  stub.rotation.z = 0.9;
  head.add(stub);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  glow.position.set(-0.3, 0.34, 0.12);
  glow.scale.set(0.22, 0.22, 1);
  head.add(glow);
  headGlows.push(glow);
  ENG.add(head);
}

// cowl ring with oil streaks
const cowl = new THREE.Mesh(
  new THREE.CylinderGeometry(0.88, 0.82, 0.62, 28, 1, true),
  new THREE.MeshStandardMaterial({
    map: oilCowlTexture(),
    roughness: 0.4,
    metalness: 0.3,
    side: THREE.DoubleSide,
    envMapIntensity: 0.8,
  })
);
cowl.rotation.x = Math.PI / 2;
cowl.position.z = 0.5;
ENG.add(cowl);
const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.035, 10, 40), finMetal);
rim.position.z = 0.81;
ENG.add(rim);

// spinner and propeller
const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.27, 0.55, 20), new THREE.MeshStandardMaterial({
  color: 0xb9bcc2,
  metalness: 0.9,
  roughness: 0.22,
  envMapIntensity: 1.2,
}));
spinner.rotation.x = Math.PI / 2;
spinner.position.z = 1.1;
ENG.add(spinner);

const woodMat = new THREE.MeshStandardMaterial({ color: 0x7d5330, roughness: 0.62, metalness: 0, envMapIntensity: 0.4 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xb98a4a, metalness: 0.85, roughness: 0.3, envMapIntensity: 1 });
const tipMat = brassMat.clone();
tipMat.transparent = true;
const prop = new THREE.Group();
prop.position.z = 1.03;
const bladeGeo = new THREE.BoxGeometry(0.14, 1.35, 0.045);
bladeGeo.translate(0, 0.7, 0);
const blades = [];
for (const side of [0, Math.PI]) {
  const blade = new THREE.Mesh(bladeGeo, woodMat.clone());
  blade.material.transparent = true;
  blade.rotation.z = side;
  blade.rotation.x = side === 0 ? 0.3 : -0.3;
  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.05), tipMat);
  tip.position.y = 1.32;
  blade.add(tip);
  prop.add(blade);
  blades.push(blade);
}
prop.rotation.z = 0.6;
ENG.add(prop);

// ghosted earlier blade positions, visible while the starter kicks the prop over
const ghostMat = new THREE.MeshStandardMaterial({
  color: 0x8a6642,
  roughness: 0.6,
  metalness: 0,
  envMapIntensity: 0.3,
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
for (const off of [-0.35, -0.7]) {
  for (const b of blades) {
    const ghost = b.clone();
    ghost.traverse((o) => { if (o.isMesh) o.material = ghostMat; });
    ghost.rotation.z = b.rotation.z + off;
    prop.add(ghost);
  }
}

// blur disc the blades melt into
function discTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  let seed = 23;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const body = g.createRadialGradient(128, 128, 16, 128, 128, 126);
  body.addColorStop(0, 'rgba(134, 116, 94, 0)');
  body.addColorStop(0.55, 'rgba(134, 116, 94, 0.18)');
  body.addColorStop(1, 'rgba(164, 138, 106, 0.36)');
  g.fillStyle = body;
  g.beginPath();
  g.arc(128, 128, 126, 0, Math.PI * 2);
  g.fill();
  for (let r = 22; r < 126; r += 1.5) {
    g.strokeStyle = `rgba(84, 72, 58, ${0.1 + rnd() * 0.26})`;
    g.lineWidth = 1 + rnd() * 2.6;
    const a0 = rnd() * 6.28;
    g.beginPath();
    g.arc(128, 128, r, a0, a0 + 1.6 + rnd() * 3.6);
    g.stroke();
  }
  for (let i = 0; i < 44; i++) {
    const a = rnd() * 6.28;
    const r0 = 26 + rnd() * 30;
    g.strokeStyle = `rgba(124, 106, 82, ${0.08 + rnd() * 0.2})`;
    g.lineWidth = 1 + rnd() * 2;
    g.beginPath();
    g.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
    const a1 = a + (rnd() - 0.5) * 0.12;
    g.lineTo(128 + Math.cos(a1) * (118 + rnd() * 8), 128 + Math.sin(a1) * (118 + rnd() * 8));
    g.stroke();
  }
  g.strokeStyle = 'rgba(172, 144, 106, 0.85)';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(128, 128, 124, 0, Math.PI * 2);
  g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const discMat = new THREE.MeshBasicMaterial({
  map: discTexture(),
  transparent: true,
  opacity: 0,
  depthWrite: false,
  side: THREE.DoubleSide,
});
const disc = new THREE.Mesh(new THREE.CircleGeometry(1.44, 48), discMat);
disc.position.z = 1.02;
ENG.add(disc);

// doped linen deck and fuselage behind the cowl, wheels, struts
const deck = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.5, 1.4), linenMat);
deck.position.set(0, 0.68, -1.05);
AF.add(deck);
const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 1.6, 12), linenMat);
fuselage.rotation.x = Math.PI / 2;
fuselage.position.set(0, 0.35, -1.7);
AF.add(fuselage);

const wheels = [];
for (const side of [-1, 1]) {
  const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), darkMetal);
  strut.position.set(side * 0.42, 0.42, -0.6);
  strut.rotation.z = side * 0.2;
  AF.add(strut);
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 14), darkMetal);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(side * 0.5, 0.17, -0.6);
  AF.add(wheel);
  wheels.push(wheel);
}

// wooden chocks on the apron at the start spot: the airframe strains against them on the
// kick-over, then rolls back and leaves them behind
for (const side of [-1, 1]) {
  const chock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.15), woodMat);
  chock.rotation.y = side * 0.14;
  chock.position.set(1.35 + side * 0.5, 0.05, -0.38);
  scene.add(chock);
}

// faint dust the wheels kick up while rolling, riding with the airframe
const taxiDust = new THREE.Sprite(new THREE.SpriteMaterial({
  map: softShadow(),
  color: 0xcbb89a,
  transparent: true,
  opacity: 0,
  depthWrite: false,
}));
taxiDust.position.set(-0.2, 0.3, -1.1);
taxiDust.scale.set(1.4, 1.1, 1);
AF.add(taxiDust);

// --- Lights --------------------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight(0xcfd8de, 0x8a7a63, 0.55));
const sunL = new THREE.DirectionalLight(0xffd9a8, 2.2);
sunL.position.set(-5, 4, 6);
scene.add(sunL);

// --- The run --------------------------------------------------------------------------------------
const run = { rpm: 0, kick: 0, roll: 0, t: 0, on: false };
let propAngle = 0.6;
let lastRoll = 0;
let lastKick = 0;
let wheelRot = 0;
let runTl = null;
let lastRead = '';

function start() {
  if (run.on) return;
  run.on = true;
  run.t = 0;
  const tl = gsap.timeline();
  runTl = tl;
  tl.to(run, { kick: KICK_ANGLE, duration: KICK_DUR, ease: 'power2.inOut' }, 0)
    .to(run, { rpm: RUN_RPM, duration: 1.0, ease: 'power2.out' }, CATCH_AT)
    .to(run, { roll: TAXI_ROLL, duration: TAXI_DUR, ease: 'power2.out' }, TAXI_AT);
}

document.querySelector('.start').addEventListener('click', () => {
  if (!run.on) {
    start();
    return;
  }
  // shut down, return to the chocked pose, then restart
  if (runTl) runTl.kill();
  readout.textContent = 'SHUTTING DOWN · MAG OFF';
  gsap.to(run, {
    rpm: 0,
    duration: 1.1,
    ease: 'power2.out',
    onComplete: () => {
      run.on = false;
      run.kick = 0;
      run.roll = 0;
      run.t = 0;
      lastRoll = 0;
      lastKick = 0;
      propAngle = 0.6;
      AF.position.z = 0;
      readout.textContent = 'MAGNETO OFF · PROP CHOCKED';
      gsap.delayedCall(0.4, start);
    },
  });
});

gsap.from('[data-rise]', { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.09, ease: 'power2.out', delay: 0.1 });

// --- Frame loop ------------------------------------------------------------------------------------
const clock = new THREE.Clock();

function update() {
  const dt = Math.min(0.05, clock.getDelta());
  if (run.on) run.t += dt;
  propAngle += ((run.rpm / 60) * Math.PI * 2) * dt;
  prop.rotation.z = propAngle + run.kick;
  const kickRate = Math.abs(run.kick - lastKick) / Math.max(dt, 0.0001);
  lastKick = run.kick;

  const melt = sstep(240, 720, run.rpm);
  const bladeOp = 1 - 0.85 * melt;
  for (const blade of blades) blade.material.opacity = bladeOp;
  tipMat.opacity = bladeOp;
  // early smear: ghosts of where the blades just were, fading as the disc takes over
  ghostMat.opacity = Math.min(0.45, kickRate * 0.35 + run.rpm * 0.0002);
  discMat.opacity = melt;

  // exhaust: staggered first fires at the catch, then a steady stagger flicker
  for (let i = 0; i < 9; i++) {
    const fireAt = CATCH_AT + i * 0.055;
    const spike = run.on && run.t > fireAt && run.t < fireAt + 0.2 ? 1 : 0;
    const steady = run.rpm > 120
      ? 0.28 + 0.42 * Math.pow(0.5 + 0.5 * Math.sin(run.t * 21 + i * 2.4), 2)
      : 0;
    const o = run.on ? Math.min(1, steady + spike * 0.9) : 0;
    headGlows[i].material.opacity = o;
    const s = 0.22 * (1 + spike * 1.3 + (run.rpm > 120 ? 0.15 : 0));
    headGlows[i].scale.set(s, s, 1);
  }

  // taxi roll back off the chocks, wheel spin, dust, vibration
  const dRoll = run.roll - lastRoll;
  lastRoll = run.roll;
  wheelRot -= dRoll / 0.17;
  for (const wheel of wheels) wheel.rotation.x = wheelRot;
  const frac = Math.min(1, run.roll / TAXI_ROLL);
  // straining against the chocks before the catch, then rolling away
  const jerk = run.on && run.roll < 0.01 ? 1 - sstep(CATCH_AT, CATCH_AT + 0.35, run.t) : 0;
  AF.position.z = -run.roll + 0.06 * Math.sin(run.t * 18) * jerk;
  AF.position.x = 1.35 + TAXI_DRIFT * frac + 0.09 * Math.sin(run.t * 37) * jerk;
  AF.position.y = (run.roll > 0.01 && run.roll < TAXI_ROLL ? 0.008 * Math.sin(run.t * 13) : 0)
    + 0.04 * Math.abs(Math.sin(run.t * 13)) * jerk;
  AF.rotation.z = 0.06 * Math.sin(run.t * 26) * jerk;
  AF.rotation.y = TAXI_YAW * frac;
  taxiDust.material.opacity = run.roll > 0.01 && run.roll < TAXI_ROLL ? 0.3 : 0;
  ENG.position.y = 1.1 + (run.rpm > 150 ? 0.005 * Math.sin(run.t * 90) : 0);

  // live readout, quantized so the parked pose is stable
  if (run.on) {
    const rpmTxt = String(Math.round(run.rpm / 10) * 10).padStart(4, '0');
    let s;
    if (run.t >= TAXI_AT + 0.6) s = `RUNNING · ${rpmTxt} RPM · OIL 62 PSI`;
    else if (run.t >= CATCH_AT + 0.5) s = `RUNNING · ${rpmTxt} RPM · ROLLING`;
    else if (run.t >= CATCH_AT) s = `CATCH · ALL NINE FIRING · ${rpmTxt} RPM`;
    else s = `CRANKING · AIR START · ${rpmTxt} RPM`;
    if (s !== lastRead) {
      lastRead = s;
      readout.textContent = s;
    }
  }

  // swing the camera open as the airframe taxis, revealing the oil-streaked cowl and the
  // linen fuselage behind the disc, with the apron grid sliding beneath
  const cyy = Math.sin(CAM_YAW * frac);
  const ccc = Math.cos(CAM_YAW * frac);
  camera.position.set(
    LOOK.x + (CAM.x - LOOK.x) * ccc + (CAM.z - LOOK.z) * cyy,
    CAM.y,
    LOOK.z - (CAM.x - LOOK.x) * cyy + (CAM.z - LOOK.z) * ccc
  );
  camera.lookAt(LOOK);
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(update);
update();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
