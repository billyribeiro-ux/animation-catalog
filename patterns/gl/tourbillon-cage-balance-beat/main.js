/**
 * Tourbillon macro loop.
 *
 * The cage rotates once per minute while the balance wheel inside it snaps to and fro at
 * 2.2 Hz, the pallet fork rocks on the same beat, the escape wheel steps one tooth per beat
 * and the hairspring breathes with the balance. The guilloche plate is procedural shader
 * bands; jewels, blued screws and polished steel carry an environment map.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const CAGE_RPM = 1.0;        // cage revolutions per minute (authentic 60 s turn)
const BALANCE_HZ = 2.2;      // balance oscillations per second
const BALANCE_AMP = 4.71;    // balance swing amplitude, radians each side (270 degrees)
const ESCAPE_TEETH = 15;     // teeth on the escape wheel
const PLATE_R = 4.6;         // guilloche plate radius
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.setClearColor(0x0b0908);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0.55, 1.35, 2.35);
camera.lookAt(0, 0.52, 0);

scene.add(new THREE.DirectionalLight(0xe8ecf2, 0.85).translateX(2).translateY(5).translateZ(3));
const warm = new THREE.PointLight(0xffd9a0, 25, 11, 2);
warm.position.set(-2.5, 1.6, 2.5);
scene.add(warm);

const steel = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 1, roughness: 0.16 });
const brass = new THREE.MeshStandardMaterial({ color: 0xc8a84b, metalness: 1, roughness: 0.28 });
const blued = new THREE.MeshStandardMaterial({ color: 0x24499e, metalness: 0.9, roughness: 0.25 });
const ruby = new THREE.MeshStandardMaterial({ color: 0x8a1024, metalness: 0.3, roughness: 0.08, emissive: 0x30040a });

// --- Guilloche plate ---------------------------------------------------------------------------
const plateMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
  varying vec2 vP;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vP = world.xz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  varying vec2 vP;
  void main(){
    float r = length(vP);
    float ang = atan(vP.y, vP.x);
    float wavy = sin(ang * 22.0 + sin(r * 10.0) * 1.1);
    float band = 0.5 + 0.5 * sin(r * 18.0 + wavy * 1.6);
    vec3 col = vec3(0.36, 0.33, 0.28) * mix(0.82, 1.04, band);
    float shade = 0.72 + 0.28 * smoothstep(-1.0, 1.0, dot(normalize(vP + vec2(0.001, 0.0)), vec2(-0.55, -0.8)));
    col *= shade;
    col += vec3(0.5, 0.46, 0.38) * pow(band, 7.0) * 0.08;
    col *= mix(0.4, 1.0, smoothstep(2.2, 2.55, r));
    col *= 1.0 - smoothstep(${(PLATE_R - 0.5).toFixed(1)}, ${(PLATE_R + 0.2).toFixed(1)}, r) * 0.6;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const plate = new THREE.Mesh(new THREE.CircleGeometry(PLATE_R, 128), plateMat);
plate.rotation.x = -Math.PI / 2;
scene.add(plate);

const apertureRim = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.09, 10, 72), steel);
apertureRim.rotation.x = Math.PI / 2;
apertureRim.position.y = 0.04;
scene.add(apertureRim);

// Blued screws on the plate
const screwHeadGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16);
const screwSlotGeo = new THREE.BoxGeometry(0.11, 0.012, 0.025);
for (let i = 0; i < 8; i++) {
  const a = (i / 8) * Math.PI * 2 + 0.4;
  const r = 3.0 + (i % 3) * 0.55;
  const screw = new THREE.Mesh(screwHeadGeo, blued);
  screw.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r);
  screw.rotation.y = a * 2.0;
  scene.add(screw);
  const slot = new THREE.Mesh(screwSlotGeo, new THREE.MeshStandardMaterial({ color: 0x0a1030, roughness: 0.5 }));
  slot.position.set(Math.cos(a) * r, 0.058, Math.sin(a) * r);
  slot.rotation.y = a * 2.0;
  scene.add(slot);
}

// --- Tourbillon group: the cage turns, everything below rides with it --------------------------
const tourb = new THREE.Group();
tourb.position.y = 0;
scene.add(tourb);

const cageRing = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.055, 10, 80), steel);
cageRing.rotation.x = Math.PI / 2;
cageRing.position.y = 0.72;
tourb.add(cageRing);
for (let i = 0; i < 3; i++) {
  const arm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.055, 0.1), steel);
  arm.position.y = 0.72;
  arm.rotation.y = (i / 3) * Math.PI * 2;
  tourb.add(arm);
}
const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.25, 16), steel);
hub.position.y = 0.72;
tourb.add(hub);
const bridge = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.07, 8, 32, Math.PI * 0.6), steel);
bridge.rotation.x = Math.PI / 2;
bridge.rotation.z = Math.PI * 0.2;
bridge.position.y = 0.86;
tourb.add(bridge);
const cageJewel = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), ruby);
cageJewel.position.y = 0.92;
tourb.add(cageJewel);

// --- Balance wheel oscillates inside the cage ---------------------------------------------------
const balance = new THREE.Group();
tourb.add(balance);
const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.075, 10, 64), brass);
rim.rotation.x = Math.PI / 2;
rim.position.y = 0.55;
balance.add(rim);
for (const rot of [0, Math.PI / 2]) {
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.06), brass);
  spoke.position.y = 0.55;
  spoke.rotation.y = rot;
  balance.add(spoke);
}
const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 10), steel);
staff.position.y = 0.55;
balance.add(staff);
const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 18), steel);
hubCap.position.y = 0.55;
balance.add(hubCap);
const balanceJewel = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), ruby);
balanceJewel.position.y = 0.93;
balance.add(balanceJewel);
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  const timing = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), brass);
  timing.position.set(Math.cos(a) * 0.95, 0.55, Math.sin(a) * 0.95);
  balance.add(timing);
}

// Hairspring: a flat spiral tube that breathes with the swing
const springPts = [];
for (let i = 0; i <= 80; i++) {
  const t = i / 80;
  const rr = 0.09 + 0.6 * t;
  const a = t * Math.PI * 6.2;
  springPts.push(new THREE.Vector3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
}
const spring = new THREE.Mesh(
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(springPts), 100, 0.011, 6, false),
  blued,
);
spring.position.y = 0.66;
balance.add(spring);

// --- Escape wheel steps one tooth per beat ------------------------------------------------------
const escape = new THREE.Group();
escape.position.y = 0.18;
const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 24), steel);
wheel.rotation.x = Math.PI / 2;
escape.add(wheel);
const toothGeo = new THREE.BoxGeometry(0.09, 0.05, 0.06);
for (let i = 0; i < ESCAPE_TEETH; i++) {
  const a = (i / ESCAPE_TEETH) * Math.PI * 2;
  const tooth = new THREE.Mesh(toothGeo, steel);
  tooth.position.set(Math.cos(a) * 0.56, 0, Math.sin(a) * 0.56);
  tooth.rotation.y = -a;
  escape.add(tooth);
}
const escapeJewel = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), ruby);
escapeJewel.position.y = 0.1;
escape.add(escapeJewel);
tourb.add(escape);

// --- Pallet fork rocks with ruby jewels ----------------------------------------------------------
const pallet = new THREE.Group();
pallet.position.set(0, 0.36, 1.05);
const lever = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.85), steel);
lever.position.z = -0.32;
pallet.add(lever);
for (const sx of [-0.07, 0.07]) {
  const jewelBox = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.07, 0.11), ruby);
  jewelBox.position.set(sx, 0.01, -0.72);
  pallet.add(jewelBox);
}
const palletJewel = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), ruby);
palletJewel.position.y = 0.09;
pallet.add(palletJewel);
tourb.add(pallet);

// --- Backdrop -----------------------------------------------------------------------------------
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 36),
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){
      vUv = uv;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
    fragmentShader: /* glsl */ `
    varying vec2 vUv;
    void main(){
      float d = distance(vUv, vec2(0.5, 0.42));
      vec3 col = mix(vec3(0.045, 0.037, 0.028), vec3(0.010, 0.009, 0.008), smoothstep(0.05, 0.62, d));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }),
);
backdrop.position.set(0, 4, -6.5);
scene.add(backdrop);

// --- Frame loop ---------------------------------------------------------------------------------
const TWO_PI = Math.PI * 2;

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;

  tourb.rotation.y = (t / 60) * TWO_PI * CAGE_RPM;
  const swing = Math.sin(t * TWO_PI * BALANCE_HZ);
  balance.rotation.y = BALANCE_AMP * swing;
  spring.scale.setScalar(1 + 0.12 * swing);
  pallet.rotation.y = 0.28 * Math.tanh(3.0 * swing);
  escape.rotation.y = Math.floor(t * 2 * BALANCE_HZ) * ((TWO_PI / ESCAPE_TEETH));

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
