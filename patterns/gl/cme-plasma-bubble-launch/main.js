/**
 * Coronal mass ejection. Scroll scrubs the eruption through three states: tight lime-white
 * loops at the occulted limb, a magnetized plasma blister inflating off the sun, then a
 * particle cloud expanding straight toward the camera. All motion is a function of scrubbed
 * progress, so each captured stop lands exactly on one state.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the eruption lags behind the scroll
const SUN = new THREE.Vector3(-3.0, -2.6, 0);
const SUN_RADIUS = 3.6;
const OCCULTER_RADIUS = 3.05;
const LOOP_ANGLES = [15, 32, 49, 66, 83, 100, 114]; // degrees around the limb
const LOOP_HEIGHTS = [1.4, 0.8, 1.2, 0.6, 1.5, 0.9, 0.5];
const BUBBLE_POS_KEYS = [
  [-0.6, -0.15, 0.4],
  [0.9, 0.2, 1.5],
  [2.2, 0.9, 3.2],
];
const BUBBLE_SCALE_KEYS = [0.14, 1.6, 2.4];
const BUBBLE_FADE_KEYS = [0.45, 0.95, 0.0];
const CLOUD_ORIGIN = new THREE.Vector3(0.2, 0.5, 0.5);
const CLOUD_COUNT = 9000;
const CLOUD_SPREAD_KEYS = [0.03, 0.28, 1.0];
const CLOUD_FADE_KEYS = [0.0, 0.5, 0.9];
const VELOCITY_KEYS = [140, 780, 2100]; // km/s at the three stops
const CLOCK_KEYS = [0, 38, 156]; // minutes after eruption start
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const captions = [...document.querySelectorAll('[data-caption]')];
const velEl = document.querySelector('[data-vel]');
const clockEl = document.querySelector('[data-clock]');
const stageEl = document.querySelector('[data-stage-name]');

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, keys) => {
  const t = clamp01(p) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(t));
  const l = t - i;
  const s = l * l * (3 - 2 * l);
  return keys[i] + (keys[i + 1] - keys[i]) * s;
};
const lerpKeys3 = (p, keys) => {
  const t = clamp01(p) * (keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(t));
  const l = t - i;
  const s = l * l * (3 - 2 * l);
  return [
    keys[i][0] + (keys[i + 1][0] - keys[i][0]) * s,
    keys[i][1] + (keys[i + 1][1] - keys[i][1]) * s,
    keys[i][2] + (keys[i + 1][2] - keys[i][2]) * s,
  ];
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#020403');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0.2, 10);
camera.lookAt(0.5, 0.5, 0);

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([at, col]) => grad.addColorStop(at, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// --- Sun disc, occulter, corona glow ----------------------------------------------------------
const glow = new THREE.Mesh(
  new THREE.PlaneGeometry(16, 16),
  new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(255, 190, 110, 0.50)'], [0.4, 'rgba(255, 140, 60, 0.22)'], [1, 'rgba(255, 120, 40, 0)']]),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
glow.position.set(SUN.x, SUN.y, -0.3);
glow.renderOrder = -1;
scene.add(glow);

const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(SUN_RADIUS, 64),
  new THREE.MeshBasicMaterial({ map: radialTexture([[0, '#fff6d8'], [0.55, '#ffbd5e'], [1, '#ff8a26']]) })
);
sunDisc.position.set(SUN.x, SUN.y, 0);
scene.add(sunDisc);

const occulter = new THREE.Mesh(new THREE.CircleGeometry(OCCULTER_RADIUS, 64), new THREE.MeshBasicMaterial({ color: 0x010302 }));
occulter.position.set(SUN.x, SUN.y, 0.5);
scene.add(occulter);

// --- Tight loops at the limb ------------------------------------------------------------------
const loopsMat = new THREE.MeshBasicMaterial({ color: 0xdcffa8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
const limb = (deg, r = 3.15) => {
  const a = (deg * Math.PI) / 180;
  return new THREE.Vector3(SUN.x + Math.cos(a) * r, SUN.y + Math.sin(a) * r, 0.15);
};
LOOP_ANGLES.forEach((deg, i) => {
  const h = LOOP_HEIGHTS[i];
  const curve = new THREE.CatmullRomCurve3([
    limb(deg - 15),
    limb(deg - 7, 3.15 + h * 0.9),
    limb(deg + 7, 3.15 + h * 0.9),
    limb(deg + 15),
  ]);
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.055, 6, false), loopsMat));
});

// --- The plasma blister: a fresnel-rimmed bubble ----------------------------------------------
const bubbleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uOpacity: { value: 0.0 },
    uInner: { value: new THREE.Color(0x9fd855) },
    uRim: { value: new THREE.Color(0xeaffc4) },
  },
  vertexShader: `
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      vN = normalize(normalMatrix * normal);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vV = -mv.xyz;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    varying vec3 vN;
    varying vec3 vV;
    uniform vec3 uInner;
    uniform vec3 uRim;
    uniform float uOpacity;
    void main() {
      float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      vec3 col = mix(uInner, uRim, f);
      float a = (0.16 + 0.84 * f) * uOpacity;
      gl_FragColor = vec4(col * a, a);
    }
  `,
});
const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), bubbleMat);
scene.add(bubble);

// --- The expelled cloud -----------------------------------------------------------------------
const cloudGeo = new THREE.BufferGeometry();
const cloudPos = new Float32Array(CLOUD_COUNT * 3);
const cloudVel = new Float32Array(CLOUD_COUNT * 3);
for (let i = 0; i < CLOUD_COUNT; i++) {
  const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
  if (v.lengthSq() < 0.001) v.set(0.5, 0.5, 0.5);
  v.normalize().multiplyScalar(0.4 + Math.random() * Math.random() * 1.6);
  v.x += 0.35;
  v.y += 0.25;
  v.z += 0.9;
  cloudVel[i * 3] = v.x;
  cloudVel[i * 3 + 1] = v.y;
  cloudVel[i * 3 + 2] = v.z;
  cloudPos[i * 3] = CLOUD_ORIGIN.x;
  cloudPos[i * 3 + 1] = CLOUD_ORIGIN.y;
  cloudPos[i * 3 + 2] = CLOUD_ORIGIN.z;
}
cloudGeo.setAttribute('position', new THREE.BufferAttribute(cloudPos, 3));
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.6)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const cloudMat = new THREE.PointsMaterial({
  color: 0xdcffae, size: 0.09, map: dotTexture(), transparent: true, opacity: 0,
  blending: THREE.AdditiveBlending, depthWrite: false,
});
const cloud = new THREE.Points(cloudGeo, cloudMat);
cloud.frustumCulled = false;
scene.add(cloud);

// --- Starfield --------------------------------------------------------------------------------
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(1300 * 3);
for (let i = 0; i < 1300; i++) {
  const v = new THREE.Vector3().setFromSphericalCoords(30 + Math.random() * 30, Math.acos(2 * Math.random() - 1), Math.random() * Math.PI * 2);
  if (v.z > -6) v.z = -6 - Math.random() * 20;
  starPos[i * 3] = v.x;
  starPos[i * 3 + 1] = v.y;
  starPos[i * 3 + 2] = v.z;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
scene.add(
  new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xcfd8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, depthWrite: false })
  )
);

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

// --- Frame loop -------------------------------------------------------------------------------
renderer.setAnimationLoop(() => {
  const p = state.p;
  const [bx, by, bz] = lerpKeys3(p, BUBBLE_POS_KEYS);
  bubble.position.set(bx, by, bz);
  bubble.scale.setScalar(Math.max(0.001, ramp(p, BUBBLE_SCALE_KEYS)));
  bubbleMat.uniforms.uOpacity.value = ramp(p, BUBBLE_FADE_KEYS);
  loopsMat.opacity = ramp(p, [0.95, 0.42, 0.15]);
  const spread = ramp(p, CLOUD_SPREAD_KEYS);
  for (let i = 0; i < CLOUD_COUNT; i++) {
    cloudPos[i * 3] = CLOUD_ORIGIN.x + cloudVel[i * 3] * spread * 7;
    cloudPos[i * 3 + 1] = CLOUD_ORIGIN.y + cloudVel[i * 3 + 1] * spread * 7;
    cloudPos[i * 3 + 2] = CLOUD_ORIGIN.z + cloudVel[i * 3 + 2] * spread * 7;
  }
  cloudGeo.attributes.position.needsUpdate = true;
  cloudMat.opacity = ramp(p, CLOUD_FADE_KEYS);
  velEl.textContent = `${String(Math.round(ramp(p, VELOCITY_KEYS))).padStart(4, '0')} km/s`;
  const mins = ramp(p, CLOCK_KEYS);
  clockEl.textContent = `T+${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(Math.floor(mins % 60)).padStart(2, '0')}`;
  stageEl.textContent = p < 0.34 ? 'LOOP SYSTEM' : p < 0.71 ? 'BLISTER RISES' : 'CLOUD RELEASED';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
