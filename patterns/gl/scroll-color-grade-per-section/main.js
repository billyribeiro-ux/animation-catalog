/**
 * Color grade per section. The scene renders once through a composer; a single shader pass
 * re-grades the whole frame per scroll section — per-channel gain, shadow lift, saturation,
 * contrast and exposure — holding each named look pure through most of its section and
 * crossfading while the camera drifts between stops.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the grade lags behind the scroll
const HOLD = 0.3; // share of every segment held pure at each end before the crossfade
const VIGNETTE = 0.34; // lens vignette strength inside the grade pass
const GRADES = [
  { name: 'Kodachrome', tint: [1.07, 0.99, 0.86], lift: [0.05, 0.028, 0.0], saturation: 1.08, contrast: 1.06, exposure: 1.06 },
  { name: 'Teal & Orange', tint: [1.12, 1.0, 0.82], lift: [0.0, 0.05, 0.085], saturation: 1.18, contrast: 1.1, exposure: 1.04 },
  { name: 'Bleach Bypass', tint: [1.0, 1.02, 1.0], lift: [0.0, 0.0, 0.0], saturation: 0.32, contrast: 1.4, exposure: 1.12 },
  { name: 'Silver Noir', tint: [0.9, 0.95, 1.1], lift: [0.012, 0.014, 0.032], saturation: 0.0, contrast: 1.16, exposure: 1.04 },
];
// ---------------------------------------------------------------------------------------------

const smooth = (x) => x * x * (3 - 2 * x);
// Pure value at each section key; the crossfade lives in the middle of the segment between keys.
function sectionProgress(t, count, hold) {
  const x = Math.min(Math.max(t, 0), 1) * (count - 1);
  const i = Math.min(count - 2, Math.floor(x));
  const local = x - i;
  const f = local <= hold ? 0 : local >= 1 - hold ? 1 : smooth((local - hold) / (1 - 2 * hold));
  return { i, f };
}

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0e0f13');
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 140);
camera.position.set(0, 2, 8.5);

// The gallery room: floor, three walls, three plinths with a sculpture on each.
const wallMaterial = new THREE.MeshStandardMaterial({ color: '#212329', roughness: 0.95 });
const floor = new THREE.Mesh(new THREE.CircleGeometry(46, 48), new THREE.MeshStandardMaterial({ color: '#191b20', roughness: 0.85 }));
floor.geometry.rotateX(-Math.PI / 2);
scene.add(floor);
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(64, 30), wallMaterial);
backWall.position.set(0, 10, -18);
scene.add(backWall);
const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(50, 30), wallMaterial);
leftWall.position.set(-18, 10, -2);
leftWall.rotation.y = Math.PI / 2;
scene.add(leftWall);
const rightWall = leftWall.clone();
rightWall.position.x = 18;
rightWall.rotation.y = -Math.PI / 2;
scene.add(rightWall);

const plinthMaterial = new THREE.MeshStandardMaterial({ color: '#2a2c33', roughness: 0.7 });
[[-3.4, 1.1], [0, 1.55], [3.4, 0.9]].forEach(([x, h]) => {
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.35, h, 1.35), plinthMaterial);
  plinth.position.set(x, h / 2, -2.4);
  scene.add(plinth);
});

const knot = new THREE.Mesh(
  new THREE.TorusKnotGeometry(0.52, 0.17, 180, 24),
  new THREE.MeshStandardMaterial({ color: '#c9cdd8', metalness: 0.78, roughness: 0.24 })
);
knot.position.set(0, 2.5, -2.4);
scene.add(knot);
const orb = new THREE.Mesh(
  new THREE.SphereGeometry(0.58, 32, 24),
  new THREE.MeshStandardMaterial({ color: '#b4552c', roughness: 0.42 })
);
orb.position.set(-3.4, 1.72, -2.4);
scene.add(orb);
const shard = new THREE.Mesh(
  new THREE.IcosahedronGeometry(0.66, 0),
  new THREE.MeshStandardMaterial({ color: '#33363f', roughness: 0.35, metalness: 0.35, flatShading: true })
);
shard.position.set(3.4, 1.5, -2.4);
shard.rotation.set(0.4, 0.7, 0.1);
scene.add(shard);

scene.add(new THREE.AmbientLight('#8b90a0', 0.62));
const keyLight = new THREE.DirectionalLight('#fff1df', 1.85);
keyLight.position.set(6, 10, 7);
scene.add(keyLight);
const gelA = new THREE.PointLight('#ff9a5a', 62, 32, 2);
gelA.position.set(-7.5, 4.6, 1.5);
scene.add(gelA);
const gelB = new THREE.PointLight('#6f9dff', 42, 32, 2);
gelB.position.set(7.5, 5.2, -5);
scene.add(gelB);

// The grade pass runs on the whole frame before tone mapping and the sRGB encode.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uLift: { value: new THREE.Vector3(0, 0, 0) },
    uSaturation: { value: 1 },
    uContrast: { value: 1 },
    uExposure: { value: 1 },
    uVignette: { value: VIGNETTE },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uTint;
    uniform vec3 uLift;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uExposure;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure;
      c = c * uTint + uLift * (1.0 - min(c, vec3(1.0)));
      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(luma), c, uSaturation);
      c = (c - 0.5) * uContrast + 0.5;
      float d = distance(vUv, vec2(0.5));
      c *= 1.0 - uVignette * smoothstep(0.4, 0.9, d);
      gl_FragColor = vec4(clamp(c, vec3(0.0), vec3(2.0)), 1.0);
    }
  `,
};
const composer = new EffectComposer(renderer);
composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
composer.setSize(window.innerWidth, window.innerHeight);
composer.addPass(new RenderPass(scene, camera));
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);
composer.addPass(new OutputPass());

// One timeline spans the whole track: scene progress 0-1 plus every caption fade.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Captions hold with their grade (pure through most of the section) and swap during the crossfade.
captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) gsap.set(caption, { autoAlpha: 1 });
  else timeline.fromTo(caption, { autoAlpha: 0, yPercent: 18 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, stop - 0.095);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -16, duration: 0.05, ease: 'power2.in' }, stop + 0.095);
});

let gradeName = GRADES[0].name;
renderer.setAnimationLoop(() => {
  const p = state.progress;
  const blend = sectionProgress(p, GRADES.length, HOLD);
  const a = GRADES[blend.i];
  const b = GRADES[Math.min(blend.i + 1, GRADES.length - 1)];
  const f = blend.f;
  const u = gradePass.uniforms;
  u.uTint.value.set(
    a.tint[0] + (b.tint[0] - a.tint[0]) * f,
    a.tint[1] + (b.tint[1] - a.tint[1]) * f,
    a.tint[2] + (b.tint[2] - a.tint[2]) * f
  );
  u.uLift.value.set(
    a.lift[0] + (b.lift[0] - a.lift[0]) * f,
    a.lift[1] + (b.lift[1] - a.lift[1]) * f,
    a.lift[2] + (b.lift[2] - a.lift[2]) * f
  );
  u.uSaturation.value = a.saturation + (b.saturation - a.saturation) * f;
  u.uContrast.value = a.contrast + (b.contrast - a.contrast) * f;
  u.uExposure.value = a.exposure + (b.exposure - a.exposure) * f;
  const name = f < 0.5 ? a.name : b.name;
  if (name !== gradeName) {
    gradeName = name;
    readout.textContent = name;
  }
  camera.position.z = 8.5 - p * 1.7;
  camera.position.y = 2 + Math.sin(p * Math.PI) * 0.18;
  camera.lookAt(0, 1.7, -2.4);
  knot.rotation.y = 0.4 + p * 1.1;
  knot.rotation.x = 0.3 + Math.sin(p * Math.PI) * 0.35;
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
