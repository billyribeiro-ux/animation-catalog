/**
 * Slip casting. Scroll runs one cycle on the bench: the ladle pours cream slip into the
 * mould's reservoir cup, the surplus drains down the side while the plaster drinks and the
 * wall thickens, then the two mould halves split apart to free the damp greenware shell.
 * Every state is a function of scrubbed progress.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the cycle lags behind the scroll
const FILL_KEYS = [0.82, 0.16, 0.16]; // reservoir-cup fill level at the three stops
const WALL_KEYS = [0.2, 4.6, 6.2]; // shell wall-thickness readout, mm
const MOISTURE_KEYS = [96, 81, 22]; // slip moisture readout, %
const SPLIT_KEYS = [0, 0, 1]; // how far the halves have parted at each stop
const SPLIT_DISTANCE = 1.05;
const CUP_X = 1.15; // the reservoir cup sits on the mould's right half and rides with it
const MOLD = { w: 3.6, h: 2.4, d: 2.6, x: 0.5 };
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const wallEl = document.querySelector('[data-wall]');
const moistEl = document.querySelector('[data-moist]');
const stageEl = document.querySelector('[data-stage-name]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, keys) => {
  const t = clamp01(p) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(t));
  const l = t - i;
  const s = l * l * (3 - 2 * l);
  return keys[i] + (keys[i + 1] - keys[i]) * s;
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#eae3d4');
scene.fog = new THREE.Fog('#eae3d4', 12, 26);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.3, 4.0, 6.9);
camera.lookAt(-0.1, 1.35, 0);

const sun = new THREE.DirectionalLight(0xfff1dc, 1.05);
sun.position.set(3, 6, 5);
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xfdf6e8, 0xa8906c, 0.7));

// --- Studio: bench, wall, contact shadows -----------------------------------------------------
const bench = new THREE.Mesh(
  new THREE.PlaneGeometry(46, 16),
  new THREE.MeshStandardMaterial({ color: 0xb98d63, roughness: 0.85, metalness: 0, envMapIntensity: 0.2 })
);
bench.rotation.x = -Math.PI / 2;
scene.add(bench);
const wall = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 14),
  new THREE.MeshStandardMaterial({ color: 0xddd2bd, roughness: 0.95, metalness: 0, envMapIntensity: 0.15 })
);
wall.position.set(0, 5, -8);
scene.add(wall);

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(40, 28, 16, 0.85)');
  grad.addColorStop(1, 'rgba(40, 28, 16, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
function contactShadow(w, h, opacity) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, opacity, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}
const moldShadow = contactShadow(6.2, 4.6, 0.26);
moldShadow.position.set(MOLD.x, 0.012, 0.2);
scene.add(moldShadow);

// --- Materials --------------------------------------------------------------------------------
const plasterBase = new THREE.Color('#e3ddd0');
const plasterDamp = new THREE.Color('#cbbfa8');
const plasterMat = new THREE.MeshStandardMaterial({ color: plasterBase.clone(), roughness: 0.95, metalness: 0, envMapIntensity: 0.35 });
const dampMat = new THREE.MeshStandardMaterial({ color: 0xd6cdbb, roughness: 0.98, metalness: 0, envMapIntensity: 0.25 });
const clayMat = new THREE.MeshStandardMaterial({ color: 0xb2a184, roughness: 0.97, metalness: 0, envMapIntensity: 0.25 });
const clayInnerMat = new THREE.MeshStandardMaterial({ color: 0xa08b70, roughness: 0.98, metalness: 0, envMapIntensity: 0.2, side: THREE.BackSide });
const slipMat = new THREE.MeshStandardMaterial({ color: 0xf4e7c6, roughness: 0.22, metalness: 0, envMapIntensity: 0.9 });
const ladleMat = new THREE.MeshStandardMaterial({ color: 0xb5764f, metalness: 0.85, roughness: 0.35, envMapIntensity: 1.1 });
const seamMat = new THREE.MeshStandardMaterial({ color: 0x776853, roughness: 0.9, metalness: 0, transparent: true });

// --- The two-part plaster mould ---------------------------------------------------------------
const halfGeo = new THREE.BoxGeometry(MOLD.w / 2, MOLD.h, MOLD.d);
const halfL = new THREE.Mesh(halfGeo, [dampMat, plasterMat, plasterMat, plasterMat, plasterMat, plasterMat]);
halfL.position.set(MOLD.x - MOLD.w / 4, MOLD.h / 2, 0);
scene.add(halfL);
const halfR = new THREE.Mesh(halfGeo, [plasterMat, dampMat, plasterMat, plasterMat, plasterMat, plasterMat]);
halfR.position.set(MOLD.x + MOLD.w / 4, MOLD.h / 2, 0);
scene.add(halfR);
const seam = new THREE.Mesh(new THREE.BoxGeometry(0.035, MOLD.h, MOLD.d), seamMat);
seam.position.set(MOLD.x, MOLD.h / 2, 0);
scene.add(seam);

// --- Reservoir cup on top of the mould --------------------------------------------------------
const cup = new THREE.Group();
const cupWall = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.58, 0.34, 28, 1, true), plasterMat);
cupWall.position.y = 0.17;
const cupCavity = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0x7a6a52, roughness: 0.95, metalness: 0, side: THREE.BackSide }));
cupCavity.position.y = 0.16;
const cupFloor = new THREE.Mesh(new THREE.CircleGeometry(0.55, 28), dampMat);
cupFloor.rotation.x = -Math.PI / 2;
cupFloor.position.y = 0.03;
const slipDisc = new THREE.Mesh(new THREE.CircleGeometry(0.52, 28), slipMat);
slipDisc.rotation.x = -Math.PI / 2;
cup.add(cupWall, cupCavity, cupFloor, slipDisc);
cup.position.set(CUP_X, MOLD.h, 0.15);
scene.add(cup);

// --- Ladle and pour stream --------------------------------------------------------------------
const ladle = new THREE.Group();
const crucible = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.66, 24), ladleMat);
const spoutCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.1, 0.28, 0),
  new THREE.Vector3(-0.55, 0.52, 0),
  new THREE.Vector3(-1.25, 0.46, 0),
]);
const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 16, 0.075, 10, false), ladleMat);
ladle.add(crucible, spout);
scene.add(ladle);

const streamGeo = new THREE.CylinderGeometry(0.085, 0.1, 1, 10, 1, true);
streamGeo.translate(0, -0.5, 0);
const streamMat = new THREE.MeshStandardMaterial({ color: 0xf4e7c6, roughness: 0.3, metalness: 0, transparent: true, opacity: 0, envMapIntensity: 0.5 });
const stream = new THREE.Mesh(streamGeo, streamMat);
scene.add(stream);

// Splash droplets at the slip surface
const splash = new THREE.Group();
const droplets = [];
for (let i = 0; i < 5; i++) {
  const d = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), slipMat);
  const a = (i / 5) * Math.PI * 2;
  d.position.set(Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14);
  droplets.push(d);
  splash.add(d);
}
const splashRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 8, 20), slipMat);
splashRing.rotation.x = Math.PI / 2;
splash.add(splashRing);
scene.add(splash);

// --- Drain trickle down the mould face --------------------------------------------------------
const trickleCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(1.72, 2.62, 0.4),
  new THREE.Vector3(1.92, 1.8, 1.34),
  new THREE.Vector3(2.18, 0.9, 1.42),
  new THREE.Vector3(2.34, 0.03, 1.42),
]);
const trickleMat = new THREE.MeshStandardMaterial({ color: 0xe2c188, roughness: 0.35, metalness: 0, transparent: true, opacity: 0, envMapIntensity: 0.4 });
const trickle = new THREE.Mesh(new THREE.TubeGeometry(trickleCurve, 20, 0.06, 8, false), trickleMat);
scene.add(trickle);

// --- The greenware shell, waiting inside the mould --------------------------------------------
const shell = new THREE.Group();
const shellOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.74, 1.8, 28, 1, true), clayMat);
shellOuter.position.y = 0.9;
const shellInner = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.66, 1.74, 28, 1, true), clayInnerMat);
shellInner.position.y = 0.87;
const shellRim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.052, 10, 32), clayMat);
shellRim.rotation.x = Math.PI / 2;
shellRim.position.y = 1.8;
const shellFloor = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 28), clayMat);
shellFloor.position.y = 0.05;
shell.add(shellOuter, shellInner, shellRim, shellFloor);
shell.position.set(MOLD.x, 0, 0);
scene.add(shell);

// --- Scrubbed timeline and captions -----------------------------------------------------------
const state = { p: 0 };
gsap.set(captions[0], { autoAlpha: 1 });
const timeline = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, 0.3);
timeline.fromTo(captions[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.38);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, 0.63);
timeline.fromTo(captions[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.7);

// --- Frame loop: the whole cycle reads off scrubbed progress ----------------------------------
const LIP = new THREE.Vector3(1.0, 3.24, 0.15);
const streamDir = new THREE.Vector3();
const upAxis = new THREE.Vector3(0, -1, 0);
let last = 0;

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
  last = time;
  const p = state.p;

  // Mould halves part on the split ramp; the plaster drinks and darkens as it does.
  const k = ramp(p, SPLIT_KEYS);
  halfL.position.x = MOLD.x - MOLD.w / 4 - k * SPLIT_DISTANCE;
  halfR.position.x = MOLD.x + MOLD.w / 4 + k * SPLIT_DISTANCE;
  halfL.rotation.y = k * 0.04;
  halfR.rotation.y = -k * 0.04;
  seamMat.opacity = 1 - k;
  plasterMat.color.copy(plasterBase).lerp(plasterDamp, ramp(p, [0, 0.55, 0.85]));

  // Cup rides the right half; the slip surface falls as the walls drink.
  const level = ramp(p, FILL_KEYS);
  slipDisc.position.y = 0.05 + level * 0.24;
  cup.position.x = CUP_X + k * SPLIT_DISTANCE;

  // Ladle pours at the first stop, then withdraws; the stream fades with it.
  const streamOn = ramp(p, [1, 0, 0]);
  ladle.position.set(2.35, ramp(p, [3.2, 8.4, 8.4]) + Math.sin(t * 2.1) * 0.02 * streamOn, 0.15);
  ladle.rotation.z = ramp(p, [0.3, 0.1, 0.1]);
  const slipY = MOLD.h + 0.05 + level * 0.24;
  streamDir.set(CUP_X - LIP.x, slipY - LIP.y, 0);
  stream.position.copy(LIP);
  stream.quaternion.setFromUnitVectors(upAxis, streamDir.clone().normalize());
  stream.scale.y = Math.max(0.01, streamDir.length());
  streamMat.opacity = streamOn;
  splash.position.set(CUP_X, slipY, 0.15);
  splash.visible = streamOn > 0.02;
  splashRing.material = slipMat;
  splashRing.scale.setScalar(0.6 + streamOn * 0.4);
  droplets.forEach((d, i) => {
    d.position.y = Math.abs(Math.sin(t * (2.2 + i * 0.37) + i * 2)) * 0.16 * streamOn;
    d.scale.setScalar(Math.max(0.001, streamOn));
  });

  // Surplus drains down the mould side during the middle stop only.
  trickleMat.opacity = ramp(p, [0, 1, 0]);

  wallEl.textContent = `${ramp(p, WALL_KEYS).toFixed(1).padStart(4, '0')} mm`;
  moistEl.textContent = `${Math.round(ramp(p, MOISTURE_KEYS))}%`;
  stageEl.textContent = p < 0.34 ? 'POUR' : p < 0.71 ? 'DRAIN' : 'THE SPLIT';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
