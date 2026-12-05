/**
 * Weather toggle. A night street crosses three sections — clear, rain, snow — and the scroll
 * position is decoded into three weights that drive everything at once: the rain-sheet and
 * snow-particle systems, the fog range and colour, the ground wetness (roughness) and whiteness,
 * and the star and moon opacity. Each weather holds pure through most of its section and blends
 * quickly at the boundaries. The particles never settle, so the gate captures immediately.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const HOLD = 0.24; // share of every segment held pure at each end before the weather blends
const RAIN_COUNT = 750; // rain sheet segments
const SNOW_COUNT = 850; // snowflakes
const WEATHERS = [
  { name: 'Clear', fog: '#0d1016', fogNear: 26, fogFar: 170 },
  { name: 'Rain', fog: '#151a24', fogNear: 10, fogFar: 62 },
  { name: 'Snow', fog: '#414c5c', fogNear: 12, fogFar: 78 },
];
// ---------------------------------------------------------------------------------------------

const smooth = (x) => x * x * (3 - 2 * x);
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
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fog = new THREE.Fog(WEATHERS[0].fog, WEATHERS[0].fogNear, WEATHERS[0].fogFar);
scene.fog = fog;
scene.background = new THREE.Color(WEATHERS[0].fog);
const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 5, 20);
camera.lookAt(0, 4, -14);

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Wet street: roughness drops in the rain so the lamp light smears across it.
const groundMat = new THREE.MeshStandardMaterial({ color: '#1b2028', roughness: 0.9 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), groundMat);
ground.geometry.rotateX(-Math.PI / 2);
scene.add(ground);

// Two ranks of dark blocks lining the street.
const buildings = [];
for (let i = 0; i < 34; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  buildings.push({
    x: side * (10 + rnd() * 30),
    z: 10 - rnd() * 84,
    w: 4 + rnd() * 6,
    d: 6 + rnd() * 7,
    h: 6 + rnd() * 20,
  });
}
const buildingMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: '#12151d', roughness: 0.9 }),
  buildings.length
);
const dummy = new THREE.Object3D();
buildings.forEach((b, i) => {
  dummy.position.set(b.x, b.h / 2, b.z);
  dummy.scale.set(b.w, b.h, b.d);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  buildingMesh.setMatrixAt(i, dummy.matrix);
});
buildingMesh.frustumCulled = false;
scene.add(buildingMesh);

// Lit windows on the faces that look onto the street.
const windows = [];
const WINDOW_TINTS = ['#ffc27a', '#ffc27a', '#ffc27a', '#f2e2c4', '#a9c4e8', '#252a34'];
buildings.forEach((b) => {
  const count = 4 + Math.floor(rnd() * 6);
  const sideSign = Math.sign(b.x);
  for (let i = 0; i < count; i++) {
    windows.push({
      x: b.x - sideSign * (b.w / 2 + 0.06),
      y: 1.2 + rnd() * Math.max(0.5, b.h - 1.9),
      z: b.z - b.d / 2 + 0.4 + rnd() * (b.d - 0.8),
      rotY: sideSign > 0 ? -Math.PI / 2 : Math.PI / 2,
      tint: WINDOW_TINTS[Math.floor(rnd() * WINDOW_TINTS.length)],
    });
  }
});
const windowMesh = new THREE.InstancedMesh(
  new THREE.PlaneGeometry(0.55, 0.8),
  new THREE.MeshBasicMaterial({ color: '#ffffff' }),
  windows.length
);
const windowTint = new THREE.Color();
windows.forEach((w, i) => {
  dummy.position.set(w.x, w.y, w.z);
  dummy.scale.setScalar(1);
  dummy.rotation.set(0, w.rotY, 0);
  dummy.updateMatrix();
  windowMesh.setMatrixAt(i, dummy.matrix);
  windowMesh.setColorAt(i, windowTint.set(w.tint));
});
windowMesh.frustumCulled = false;
scene.add(windowMesh);

// Street lamps: pole, glowing head, and a real point light that the wet ground can catch.
// Placed so no pole crosses the caption columns on screen (left captions ~x 77-530,
// right caption ~x 800-1200): the near pole stands right of centre, the rest recede.
[[3.2, 2], [-3.2, -12], [3.2, -16], [-3.2, -22]].forEach(([x, z]) => {
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 5.4, 8),
    new THREE.MeshStandardMaterial({ color: '#1c2028', roughness: 0.7 })
  );
  pole.position.set(x, 2.7, z);
  scene.add(pole);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffd9a4' }));
  head.position.set(x, 5.5, z);
  scene.add(head);
  const light = new THREE.PointLight('#ffb46a', 65, 30, 2);
  light.position.set(x, 5.3, z);
  scene.add(light);
});

scene.add(new THREE.AmbientLight('#40506a', 0.35));
const moonlight = new THREE.DirectionalLight('#8fa8d8', 0.35);
moonlight.position.set(30, 50, -20);
scene.add(moonlight);

// Moon and stars only belong to the clear section.
const moon = new THREE.Mesh(
  new THREE.CircleGeometry(3.4, 28),
  new THREE.MeshBasicMaterial({ color: '#e6edff', transparent: true, opacity: 0, fog: false })
);
moon.position.set(24, 34, -70);
moon.lookAt(camera.position);
scene.add(moon);

const starPos = new Float32Array(340 * 3);
for (let i = 0; i < 340; i++) {
  const az = rnd() * Math.PI * 2;
  const el = 0.12 + rnd() * 1.35;
  starPos[i * 3] = Math.cos(az) * Math.cos(el) * 190;
  starPos[i * 3 + 1] = Math.sin(el) * 190;
  starPos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * 190;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: '#dfe8ff',
  size: 1.6,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  fog: false,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

// Rain: short vertical line segments falling fast, additive so they catch the lamp glow.
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_COUNT * 6);
const dropLen = new Float32Array(RAIN_COUNT);
const dropSpeed = new Float32Array(RAIN_COUNT);
for (let i = 0; i < RAIN_COUNT; i++) {
  const x = (rnd() - 0.5) * 68;
  const y = rnd() * 26;
  const z = 16 - rnd() * 76;
  dropLen[i] = 0.55 + rnd() * 0.55;
  dropSpeed[i] = 24 + rnd() * 10;
  rainPos[i * 6] = x;
  rainPos[i * 6 + 1] = y;
  rainPos[i * 6 + 2] = z;
  rainPos[i * 6 + 3] = x;
  rainPos[i * 6 + 4] = y + dropLen[i];
  rainPos[i * 6 + 5] = z;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMat = new THREE.LineBasicMaterial({
  color: '#9fb6d4',
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
rain.visible = false;
scene.add(rain);

// Snow: soft round flakes drifting down with a sway.
function softDisc() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.8)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowBaseX = new Float32Array(SNOW_COUNT);
const snowSeed = new Float32Array(SNOW_COUNT);
const snowSpeed = new Float32Array(SNOW_COUNT);
for (let i = 0; i < SNOW_COUNT; i++) {
  snowBaseX[i] = (rnd() - 0.5) * 68;
  snowPos[i * 3] = snowBaseX[i];
  snowPos[i * 3 + 1] = rnd() * 26;
  snowPos[i * 3 + 2] = 16 - rnd() * 76;
  snowSeed[i] = rnd();
  snowSpeed[i] = 1.2 + rnd() * 1.2;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowMat = new THREE.PointsMaterial({
  color: '#ffffff',
  size: 0.32,
  map: softDisc(),
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const snow = new THREE.Points(snowGeo, snowMat);
snow.frustumCulled = false;
snow.visible = false;
scene.add(snow);

const FOG_COLS = WEATHERS.map((w) => new THREE.Color(w.fog));
const GROUND_COLS = [new THREE.Color('#1b2028'), new THREE.Color('#10141b'), new THREE.Color('#e6ebf1')];
const mixTemp = new THREE.Color();
const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
const mix3 = (list, w0, w1, w2) =>
  mixTemp.copy(list[0]).multiplyScalar(w0).add(tmpA.copy(list[1]).multiplyScalar(w1)).add(tmpB.copy(list[2]).multiplyScalar(w2));

// One timeline spans the track: progress 0-1 plus the caption fades.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

captions.forEach((caption, index) => {
  const stop = index / (captions.length - 1);
  const first = index === 0;
  const last = index === captions.length - 1;
  if (first) gsap.set(caption, { autoAlpha: 1 });
  else
    timeline.fromTo(
      caption,
      { autoAlpha: 0, yPercent: 18 },
      { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' },
      Math.max(0.02, stop - 0.1)
    );
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -14, duration: 0.07, ease: 'power2.in' }, stop + 0.14);
});

let weatherName = WEATHERS[0].name;
let last = 0;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.08, (now - last) / 1000 || 0.016);
  last = now;
  const time = now / 1000;
  const p = state.progress;
  const blend = sectionProgress(p, 3, HOLD);
  const f = blend.f;
  const wClear = blend.i === 0 ? 1 - f : 0;
  const wRain = blend.i === 0 ? f : blend.i === 1 ? 1 - f : 0;
  const wSnow = blend.i === 1 ? f : 0;

  // Fog, background and ground wetness ride the same weights.
  fog.color.copy(FOG_COLS[0]).multiplyScalar(wClear);
  fog.color.add(tmpA.copy(FOG_COLS[1]).multiplyScalar(wRain));
  fog.color.add(tmpB.copy(FOG_COLS[2]).multiplyScalar(wSnow));
  fog.near = WEATHERS[0].fogNear * wClear + WEATHERS[1].fogNear * wRain + WEATHERS[2].fogNear * wSnow;
  fog.far = WEATHERS[0].fogFar * wClear + WEATHERS[1].fogFar * wRain + WEATHERS[2].fogFar * wSnow;
  scene.background.copy(fog.color);
  mix3(GROUND_COLS, wClear, wRain, wSnow);
  groundMat.color.copy(mixTemp);
  groundMat.roughness = 0.9 * wClear + 0.22 * wRain + 0.5 * wSnow;

  // Sky bodies only in the clear section.
  moon.material.opacity = wClear * 0.95;
  starMat.opacity = wClear * (0.55 + 0.2 * Math.sin(time * 2.2));

  // Rain sheets.
  rainMat.opacity = wRain * 0.42;
  rain.visible = wRain > 0.02;
  if (rain.visible) {
    const pos = rainGeo.attributes.position;
    for (let i = 0; i < RAIN_COUNT; i++) {
      let y = pos.getY(i * 2) - dropSpeed[i] * dt;
      if (y < 0) y += 26;
      pos.setY(i * 2, y);
      pos.setY(i * 2 + 1, y + dropLen[i]);
    }
    pos.needsUpdate = true;
  }

  // Snowfall.
  snowMat.opacity = wSnow * 0.95;
  snow.visible = wSnow > 0.02;
  if (snow.visible) {
    const pos = snowGeo.attributes.position;
    for (let i = 0; i < SNOW_COUNT; i++) {
      let y = pos.getY(i) - snowSpeed[i] * dt;
      let x = pos.getX(i) + Math.sin(time * 0.9 + snowSeed[i] * 8) * 0.8 * dt;
      if (y < 0.2) {
        y += 26;
        x = snowBaseX[i];
      }
      pos.setX(i, x);
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  const name = wRain >= wClear && wRain >= wSnow ? WEATHERS[1].name : wSnow >= wClear ? WEATHERS[2].name : WEATHERS[0].name;
  if (name !== weatherName) {
    weatherName = name;
    readout.textContent = name;
  }

  // A barely-there handheld sway keeps the street alive.
  camera.position.x = Math.sin(time * 0.22) * 0.18;
  camera.position.y = 5 + Math.sin(time * 0.31) * 0.08;
  camera.lookAt(0, 4, -14);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
