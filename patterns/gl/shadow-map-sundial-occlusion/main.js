/**
 * A sundial whose shadow-map shadow sweeps with the sun.
 *
 * Scroll drives one scrubbed timeline: it moves a directional light along a dawn-to-dusk
 * arc while a soft PCF shadow map throws the gnomon's shadow across real hour lines, and
 * keys the sun colour, sky gradient and a clock readout to the same progress. The canvas
 * is transparent so the sky lives behind it as a DOM gradient; the light stone terrace is
 * the only lit surface, which keeps the moving shadow the unmistakable subject.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the sky lags behind the scroll
const SHADOW_MAP = 1024; // shadow map resolution
const SHADOW_SOFTNESS = 3; // PCF radius
const MIN_ELEVATION = 0.16; // sun height fraction at dawn and dusk
const SUN_DISTANCE = 30; // how far the light rides on its arc
const ARC_SOUTH = -0.42; // how far south of vertical the arc leans
const DAY_START = 6; // hours the dawn stop reads
const DAY_SPAN = 14; // hours from dawn stop to dusk stop
const SKY_KEYS = [
  { top: [24, 32, 58], bot: [168, 104, 82] },
  { top: [116, 156, 188], bot: [208, 224, 230] },
  { top: [58, 40, 66], bot: [188, 100, 72] },
];
const SUN_TINTS = [
  [255, 158, 92],
  [255, 243, 226],
  [255, 148, 88],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const skyEl = document.querySelector('[data-sky]');
const clockEl = document.querySelector('[data-clock]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(5.2, 3.3, 7.4);
camera.lookAt(0, 0.7, 0);

// The dial and its terrace.
const terrace = new THREE.Mesh(
  new THREE.CylinderGeometry(5.6, 5.85, 0.5, 72),
  new THREE.MeshStandardMaterial({ color: 0xc9c0ae, roughness: 0.85 })
);
terrace.position.y = -0.25;
terrace.receiveShadow = true;
scene.add(terrace);
const ring = new THREE.Mesh(
  new THREE.RingGeometry(2.6, 2.75, 64),
  new THREE.MeshStandardMaterial({ color: 0x7a6f5c, roughness: 0.8 })
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.005;
ring.receiveShadow = true;
scene.add(ring);

const plinth = new THREE.Mesh(
  new THREE.CylinderGeometry(0.95, 1.05, 0.4, 48),
  new THREE.MeshStandardMaterial({ color: 0xb3a893, roughness: 0.75 })
);
plinth.position.y = 0.2;
plinth.castShadow = true;
plinth.receiveShadow = true;
scene.add(plinth);

// Dial face with real hour lines, drawn to a canvas texture.
const dialCv = document.createElement('canvas');
dialCv.width = 512;
dialCv.height = 512;
const dc = dialCv.getContext('2d');
dc.fillStyle = '#2b3038';
dc.fillRect(0, 0, 512, 512);
dc.strokeStyle = '#d3aa5e';
dc.lineWidth = 6;
dc.beginPath();
dc.arc(256, 256, 238, 0, Math.PI * 2);
dc.stroke();
dc.strokeStyle = 'rgba(211, 170, 94, 0.45)';
dc.lineWidth = 2;
dc.beginPath();
dc.arc(256, 256, 172, 0, Math.PI * 2);
dc.stroke();
const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
dc.textAlign = 'center';
dc.textBaseline = 'middle';
for (let h = 0; h < 12; h++) {
  const ang = (h / 12) * Math.PI * 2;
  const sin = Math.sin(ang);
  const cos = Math.cos(ang);
  dc.strokeStyle = '#d3aa5e';
  dc.lineWidth = 4;
  dc.beginPath();
  dc.moveTo(256 + sin * 182, 256 - cos * 182);
  dc.lineTo(256 + sin * 224, 256 - cos * 224);
  dc.stroke();
  dc.fillStyle = '#d3aa5e';
  dc.font = '500 32px Georgia, serif';
  dc.fillText(numerals[h], 256 + sin * 146, 256 - cos * 146);
}
dc.fillStyle = '#d3aa5e';
dc.beginPath();
dc.arc(256, 256, 24, 0, Math.PI * 2);
dc.fill();
const dialTex = new THREE.CanvasTexture(dialCv);
dialTex.colorSpace = THREE.SRGBColorSpace;
dialTex.anisotropy = 4;
const dialSide = new THREE.MeshStandardMaterial({ color: 0x8d8471, roughness: 0.7 });
const dial = new THREE.Mesh(
  new THREE.CylinderGeometry(0.88, 0.92, 0.16, 64),
  [dialSide, new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.6 }), dialSide]
);
dial.position.y = 0.48;
dial.castShadow = true;
dial.receiveShadow = true;
scene.add(dial);

// The gnomon: a brass blade rising from the dial centre.
const blade = new THREE.Shape();
blade.moveTo(0, 0);
blade.lineTo(0.55, 0);
blade.lineTo(0, 0.8);
blade.closePath();
const gnomonGeo = new THREE.ExtrudeGeometry(blade, { depth: 0.05, bevelEnabled: false });
gnomonGeo.translate(0, 0, -0.025);
const gnomon = new THREE.Mesh(
  gnomonGeo,
  new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 0.85, roughness: 0.35 })
);
gnomon.rotation.y = -Math.PI / 2;
gnomon.position.y = 0.565;
gnomon.castShadow = true;
scene.add(gnomon);

// The sun: one shadow-casting directional light plus a visible disc and glow.
const sun = new THREE.DirectionalLight(0xffffff, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
sun.shadow.camera.left = -7;
sun.shadow.camera.right = 7;
sun.shadow.camera.top = 7;
sun.shadow.camera.bottom = -7;
sun.shadow.camera.near = 5;
sun.shadow.camera.far = 70;
sun.shadow.radius = SHADOW_SOFTNESS;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.target.position.set(0, 0.5, 0);
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x9db4c4, 0x4c463a, 0.5));

const discCv = document.createElement('canvas');
discCv.width = 128;
discCv.height = 128;
const dctx = discCv.getContext('2d');
const dgrad = dctx.createRadialGradient(64, 64, 6, 64, 64, 64);
dgrad.addColorStop(0, 'rgba(255, 248, 232, 1)');
dgrad.addColorStop(0.4, 'rgba(255, 226, 176, 0.85)');
dgrad.addColorStop(1, 'rgba(255, 200, 130, 0)');
dctx.fillStyle = dgrad;
dctx.fillRect(0, 0, 128, 128);
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
  map: new THREE.CanvasTexture(discCv),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
sunSprite.scale.setScalar(11);
scene.add(sunSprite);

// One progress value drives the sun, the sky, the clock and the rail together.
const sunState = { p: 0 };
const sunDir = new THREE.Vector3();
const mixKey = (a, b, c, p) => {
  const pair = p < 0.5 ? [a, b, p * 2] : [b, c, (p - 0.5) * 2];
  return pair[0].map((v, i) => v + (pair[1][i] - v) * pair[2]);
};
const two = (v) => String(v).padStart(2, '0');

const apply = (p) => {
  const a = p * Math.PI;
  const elev = MIN_ELEVATION + (1 - MIN_ELEVATION) * Math.sin(a);
  sunDir.set(-Math.cos(a), elev, ARC_SOUTH).normalize();
  sun.position.copy(sunDir).multiplyScalar(SUN_DISTANCE);
  const tint = mixKey(SUN_TINTS[0], SUN_TINTS[1], SUN_TINTS[2], p);
  sun.color.setRGB(tint[0] / 255, tint[1] / 255, tint[2] / 255);
  sun.intensity = 2.3 + Math.sin(a) * 0.7;
  sunSprite.position.copy(sunDir).multiplyScalar(42);
  sunSprite.material.color.setRGB(tint[0] / 255, tint[1] / 255, tint[2] / 255);

  const sky = mixKey(SKY_KEYS[0].top.concat(SKY_KEYS[0].bot), SKY_KEYS[1].top.concat(SKY_KEYS[1].bot), SKY_KEYS[2].top.concat(SKY_KEYS[2].bot), p);
  skyEl.style.background = `linear-gradient(180deg, rgb(${Math.round(sky[0])}, ${Math.round(sky[1])}, ${Math.round(sky[2])}) 0%, rgb(${Math.round(sky[3])}, ${Math.round(sky[4])}, ${Math.round(sky[5])}) 58%)`;

  const hours = DAY_START + p * DAY_SPAN;
  const hh = Math.floor(hours);
  clockEl.textContent = `${two(hh)}:${two(Math.floor((hours - hh) * 60))} · SUN ${String(Math.round(elev * 68)).padStart(2, '0')}°`;
  fill.style.transform = `scaleX(${p})`;
};
apply(0);

// One timeline carries the sun and the captions, so scroll progress maps to one moment
// for all of them. Its total duration is 1 by construction.
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      sunState.p = self.progress;
    },
  },
});
timeline.to(sunState, { p: 1, ease: 'none', duration: 1 }, 0);

// Captions hold while the sun is on a stop and crossfade while it travels.
const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: first ? 0.12 : 0.1, ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: Math.max(0.01, hidden - shown) }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

renderer.setAnimationLoop(() => {
  apply(sunState.p);
  renderer.render(scene, camera);
});
renderer.render(scene, camera); // synchronous first frame

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
