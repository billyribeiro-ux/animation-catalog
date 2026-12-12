/**
 * Flyball governor hunting on its throttle.
 *
 * The machine is built from primitives: a spinning assembly carries two hinged arms with
 * brass balls, their links drive a sleeve on the spindle, and the sleeve (through a rod) sets
 * a butterfly valve in a duct. The physics is the real feedback loop — speed flies the balls
 * out, the dropped sleeve closes the throttle, power sags, the balls fall, the throttle opens
 * again — so the hunting cycle you see is the arithmetic, not a keyframe.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const POWER = 60;        // torque the throttle delivers at t = 1
const LOAD = 12;         // constant load torque
const INERTIA = 3.6;     // flywheel inertia
const BALL_LAG = 5.0;    // how fast the arms track their equilibrium angle
const THROTTLE_LAG = 1.9; // how fast the valve follows the sleeve
const ARM_LEN = 1.5;     // hinge to ball centre
const TH_MIN = 0.22;     // arms-at-rest angle (radians from vertical)
const TH_MAX = 1.12;     // arms fully wide
const IDLE_W = 1.4;      // idle spindle speed
const PIVOT_Y = 4.3;     // hinge height
const SPIN_SCALE = 1.1;  // visual spin per unit of engine speed
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const rpmEl = document.querySelector('[data-rpm]');
const mechEl = document.querySelector('[data-mech]');
const button = document.querySelector('.valve-btn');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.setClearColor(0x101216);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(2.2, 3.3, 5.2);
camera.lookAt(-1.6, 2.4, 0);

scene.add(new THREE.DirectionalLight(0xbfd0e0, 1.1).translateX(4).translateY(6).translateZ(2));
const rim = new THREE.PointLight(0xffb46a, 40, 14, 2);
rim.position.set(-3, 2.6, 3.2);
scene.add(rim);

const brass = new THREE.MeshStandardMaterial({ color: 0xc59a45, metalness: 1, roughness: 0.3 });
const steel = new THREE.MeshStandardMaterial({ color: 0x9aa2ac, metalness: 1, roughness: 0.32 });
const iron = new THREE.MeshStandardMaterial({ color: 0x454a51, metalness: 0.75, roughness: 0.55 });

// --- Boiler plate backdrop (procedural) --------------------------------------------------------
const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
`;
const plateMat = new THREE.ShaderMaterial({
  uniforms: { uMode: { value: 0 }, uTint: { value: new THREE.Color(0x23262b) }, uFall: { value: 9.0 } },
  vertexShader: /* glsl */ `
  varying vec3 vWorld;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uMode;
  uniform vec3 uTint;
  uniform float uFall;
  varying vec3 vWorld;
  ${NOISE}
  void main(){
    vec2 p = mix(vWorld.xz, vWorld.xy, uMode);
    float cell = 3.4;
    vec2 c = p / cell;
    vec2 id = floor(c);
    vec2 f = fract(c);
    float seam = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
    float seamLine = 1.0 - smoothstep(0.012, 0.045, seam);
    float rd = length(f - 0.5) * cell;
    float rivet = 1.0 - smoothstep(0.12, 0.19, rd);
    float rivHi = smoothstep(0.05, 0.10, rd) * (1.0 - smoothstep(0.13, 0.19, rd));
    vec3 col = uTint * (0.92 + 0.16 * (hash21(id) - 0.5));
    col *= 1.0 - seamLine * 0.45;
    col *= 1.0 - rivet * 0.4;
    col += rivHi * 0.06;
    float fade = uMode > 0.5
      ? (0.55 + 0.45 * smoothstep(15.0, 3.0, p.y))
      : (1.0 - smoothstep(7.0, 26.0, length(p - vec2(0.0, 6.0))));
    col *= fade;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const wall = new THREE.Mesh(new THREE.PlaneGeometry(64, 30), plateMat);
wall.material.uniforms.uMode.value = 1;
wall.position.set(0, 10, -9);
scene.add(wall);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 50), plateMat.clone());
floor.material.uniforms = {
  uMode: { value: 0 },
  uTint: { value: new THREE.Color(0x1b1e23) },
  uFall: { value: 9.0 },
};
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.01;
scene.add(floor);

// --- Governor ----------------------------------------------------------------------------------
const cyl = (r, h, seg = 20) => new THREE.CylinderGeometry(r, r, h, seg);

const basePlate = new THREE.Mesh(cyl(1.7, 0.26, 36), iron);
basePlate.position.y = 0.13;
scene.add(basePlate);
const pedestal = new THREE.Mesh(cyl(0.4, 1.5, 24), brass);
pedestal.position.y = 1.02;
scene.add(pedestal);
const collar = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.07, 10, 28), brass);
collar.rotation.x = Math.PI / 2;
collar.position.y = 1.78;
scene.add(collar);

const spin = new THREE.Group();
scene.add(spin);

const spindle = new THREE.Mesh(cyl(0.11, PIVOT_Y - 1.7 + 0.3, 14), steel);
spindle.position.y = (PIVOT_Y + 1.7) / 2;
spin.add(spindle);
const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), brass);
cap.position.y = PIVOT_Y + 0.16;
spin.add(cap);
const crossPin = new THREE.Mesh(cyl(0.05, 0.56, 10), steel);
crossPin.rotation.z = Math.PI / 2;
crossPin.position.y = PIVOT_Y;
spin.add(crossPin);

const arms = [];
for (let i = 0; i < 3; i++) {
  const holder = new THREE.Group();
  holder.rotation.y = (i / 3) * Math.PI * 2;
  const arm = new THREE.Group();
  arm.position.y = PIVOT_Y;
  const shaftGeo = cyl(0.045, ARM_LEN, 10);
  shaftGeo.translate(0, -ARM_LEN / 2, 0);
  arm.add(new THREE.Mesh(shaftGeo, steel));
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.48, 24, 18), brass);
  ball.position.y = -ARM_LEN;
  arm.add(ball);
  holder.add(arm);
  spin.add(holder);
  arms.push({ holder, arm });
}

const sleeve = new THREE.Mesh(cyl(0.3, 0.55, 24), brass);
scene.add(sleeve);
const sleeveRing = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.05, 8, 28), steel);
sleeveRing.rotation.x = Math.PI / 2;
sleeve.add(sleeveRing);
const sleeveArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.06), steel);
sleeveArm.position.set(-0.51, 0, 0);
sleeve.add(sleeveArm);

const links = [];
for (let i = 0; i < 3; i++) {
  const linkGeo = cyl(0.032, 1, 8);
  linkGeo.translate(0, -0.5, 0);
  const link = new THREE.Mesh(linkGeo, steel);
  spin.add(link);
  links.push(link);
}

// A single counterweight breaks the assembly's rotational symmetry, so the spin itself
// reads as motion between frames.
const counterweight = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.22, 0.16), brass);
counterweight.position.set(0.6, 3.3, 0);
spin.add(counterweight);
const cwRod = new THREE.Mesh(cyl(0.03, 0.62, 8), steel);
cwRod.rotation.z = Math.PI / 2;
cwRod.position.set(0.3, 3.3, 0);
spin.add(cwRod);

// Throttle duct with a butterfly valve
const duct = new THREE.Group();
duct.position.set(-1.15, 1.15, 0.35);
const ductLen = 1.4;
const ductTop = new THREE.Mesh(new THREE.BoxGeometry(ductLen, 0.07, 0.86), iron);
ductTop.position.y = 0.43;
duct.add(ductTop);
const ductBot = ductTop.clone();
ductBot.position.y = -0.43;
duct.add(ductBot);
const ductSideA = new THREE.Mesh(new THREE.BoxGeometry(ductLen, 0.92, 0.07), iron);
ductSideA.position.z = 0.43;
duct.add(ductSideA);
const ductSideB = ductSideA.clone();
ductSideB.position.z = -0.43;
duct.add(ductSideB);
for (const ex of [-ductLen / 2, ductLen / 2]) {
  const flange = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 24), iron);
  flange.rotation.y = Math.PI / 2;
  flange.position.x = ex;
  duct.add(flange);
}
const discGeo = cyl(0.46, 0.045, 28);
discGeo.rotateZ(Math.PI / 2);
const throttleDisc = new THREE.Mesh(discGeo, brass);
duct.add(throttleDisc);
const discShaft = new THREE.Mesh(cyl(0.028, 0.95, 8), steel);
duct.add(discShaft);
const bellCrank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), iron);
bellCrank.position.set(ductLen / 2 - 0.08, 0.5, 0);
duct.add(bellCrank);
scene.add(duct);

// Vertical rod from the sleeve arm down to the bell crank
const rod = new THREE.Mesh(cyl(0.028, 1, 8), steel);
scene.add(rod);

// --- Feedback loop physics ---------------------------------------------------------------------
let w = IDLE_W;      // engine speed
let th = 0.26;       // ball angle from vertical
let throttle = 0.16; // valve opening 0..1
let engaged = false;

function physics(dt) {
  if (engaged) {
    w += ((POWER * throttle - LOAD) / INERTIA) * dt;
  } else {
    w += (IDLE_W - w) * Math.min(1, 0.8 * dt);
  }
  const thEq = Math.min(TH_MAX, Math.max(TH_MIN, Math.atan((w * w * ARM_LEN) / 9.8)));
  th += (thEq - th) * Math.min(1, BALL_LAG * dt);
  const sleeveN = (th - TH_MIN) / (TH_MAX - TH_MIN);
  const tTarget = engaged
    ? Math.max(0.06, Math.min(1, 1.3 - 2.2 * sleeveN))
    : 0.16;
  throttle += (tTarget - throttle) * Math.min(1, THROTTLE_LAG * dt);
  return sleeveN;
}

button.addEventListener('click', () => {
  engaged = true;
  w += 0.8; // a small opening kick
});

// --- Frame loop --------------------------------------------------------------------------------
const DOWN = new THREE.Vector3(0, -1, 0);
const dirV = new THREE.Vector3();
let prev = 0;

renderer.setAnimationLoop((ms) => {
  const now = ms / 1000;
  const dt = Math.min(0.05, Math.max(0.001, now - prev));
  prev = now;
  const h = dt / 2;
  const sleeveN = (physics(h), physics(h));

  spin.rotation.y += w * SPIN_SCALE * dt;
  for (const a of arms) a.arm.rotation.x = th;

  const sleeveY = 2.55 - sleeveN * 1.05;
  sleeve.position.y = sleeveY;
  const bz = ARM_LEN * Math.sin(th);
  const by = PIVOT_Y - ARM_LEN * Math.cos(th);

  for (let i = 0; i < links.length; i++) {
    const phi = (i / links.length) * Math.PI * 2;
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const link = links[i];
    const topX = -bz * sinPhi;
    const topZ = -bz * cosPhi;
    const botX = -0.3 * sinPhi;
    const botZ = -0.3 * cosPhi;
    link.position.set(topX, by - 0.15, topZ);
    dirV.set(botX - topX, sleeveY + 0.1 - (by - 0.15), botZ - topZ);
    link.scale.y = Math.max(0.05, dirV.length());
    link.quaternion.setFromUnitVectors(DOWN, dirV.normalize());
  }

  const rodLen = Math.max(0.2, sleeveY - 1.55);
  rod.scale.y = rodLen;
  rod.position.set(-0.55, 1.65 + rodLen / 2, 0.3);

  throttleDisc.rotation.y = 1.5 * (1 - throttle);

  rpmEl.textContent = String(Math.round(w * 72)).padStart(3, '0');
  mechEl.textContent = `SLEEVE ${String(Math.round(sleeveN * 100)).padStart(2, '0')}% · THROTTLE ${String(Math.round(throttle * 100)).padStart(2, '0')}%`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
