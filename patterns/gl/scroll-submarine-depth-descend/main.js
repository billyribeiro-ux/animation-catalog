/**
 * Submarine descent. Scroll scrubs a dive from the surface to the midnight zone: water and
 * fog grade through five colour stops together, god rays and daylight die out with depth,
 * marine snow and jellyfish sit at fixed depths the submarine passes, and the submarine's
 * lamps come on once the water swallows the light. Every frame is a pure function of scroll
 * progress and the clock, so scrubbing, jumps and captures all land exactly.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.35; // seconds the dive lags behind the scroll
const MAX_DEPTH = 940; // metres reached at the bottom of the track
const METRES_PER_UNIT = 12; // world units are tall: 1 unit = 12 m
const GLOW_DEPTH = 260; // depth where the submarine's lamps ramp up
const SNOW_COUNT = 2200; // marine-snow particles
const JELLY = [
  // depth (m), x, z, phase — one entry per jellyfish
  [310, -3.5, -1.0, 0.0],
  [365, 3.2, 0.5, 1.3],
  [420, -1.2, -2.0, 2.1],
  [475, 4.4, 1.2, 3.6],
  [530, 0.6, -0.6, 4.4],
];
const WATER_STOPS = [
  // progress / colour pairs the whole water column grades through
  [0.0, '#2e9bb5'],
  [0.2, '#175f80'],
  [0.45, '#0a3352'],
  [0.72, '#041827'],
  [1.0, '#010610'],
];
const ZONES = [
  [0, 'SUNLIGHT ZONE'],
  [200, 'TWILIGHT ZONE'],
  [760, 'MIDNIGHT ZONE'],
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const depthEl = document.querySelector('[data-depth]');
const zoneEl = document.querySelector('[data-zone]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const captions = [...document.querySelectorAll('[data-caption]')];

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(WATER_STOPS[0][1]);
scene.fog = new THREE.FogExp2(WATER_STOPS[0][1], 0.024);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 220);

const sun = new THREE.DirectionalLight(0xeaf6ff, 2.4);
sun.position.set(4, 18, 6);
scene.add(sun);
const ambient = new THREE.AmbientLight(0x8fc6d8, 0.5);
scene.add(ambient);

// Water grading: one function both the background and the fog read, so they never split.
const gradeWater = (() => {
  const stops = WATER_STOPS.map(([p, hex]) => [p, new THREE.Color(hex)]);
  const out = new THREE.Color();
  return (p) => {
    for (let i = 1; i < stops.length; i++) {
      if (p <= stops[i][0] || i === stops.length - 1) {
        const [p0, c0] = stops[i - 1];
        const [p1, c1] = stops[i];
        const t = THREE.MathUtils.clamp((p - p0) / Math.max(1e-5, p1 - p0), 0, 1);
        return out.copy(c0).lerp(c1, t);
      }
    }
    return out.copy(stops[stops.length - 1][1]);
  };
})();

// --- The submarine ----------------------------------------------------------------------------
const sub = new THREE.Group();
const hullMat = new THREE.MeshStandardMaterial({ color: 0xc27a2c, metalness: 0.35, roughness: 0.42 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x23262b, metalness: 0.4, roughness: 0.5 });
const lampMat = new THREE.MeshStandardMaterial({ color: 0x2a2018, emissive: 0xffd9a0, emissiveIntensity: 0.15, roughness: 0.4 });

const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 2.4, 6, 24), hullMat);
hull.rotation.z = Math.PI / 2;
sub.add(hull);
const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.52, 16), darkMat);
tower.position.set(-0.15, 0.78, 0);
sub.add(tower);
const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.72, 8), darkMat);
scope.position.set(-0.15, 1.28, 0);
sub.add(scope);
const scopeArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 8), darkMat);
scopeArm.rotation.z = Math.PI / 2;
scopeArm.position.set(-0.02, 1.6, 0);
sub.add(scopeArm);
const tail = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.0, 20), hullMat);
tail.rotation.z = Math.PI / 2;
tail.position.x = -2.3;
sub.add(tail);
const finH = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.95), darkMat);
finH.position.set(-1.75, 0.05, 0);
sub.add(finH);
const finV = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.06), darkMat);
finV.position.set(-1.75, 0.42, 0);
sub.add(finV);
const prop = new THREE.Group();
for (let i = 0; i < 3; i++) {
  const pivot = new THREE.Group();
  pivot.rotation.x = (i / 3) * Math.PI * 2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.15), darkMat);
  blade.position.y = 0.32;
  pivot.add(blade);
  prop.add(pivot);
}
prop.position.x = -2.95;
sub.add(prop);
for (let i = 0; i < 5; i++) {
  const port = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 12), lampMat);
  port.position.set(-1 + i * 0.5, 0.08, 0.6);
  sub.add(port);
}
const headLamp = new THREE.SpotLight(0xfff0d0, 0, 30, 0.55, 0.7, 1.5);
headLamp.position.set(1.8, -0.05, 0);
sub.add(headLamp);
sub.add(headLamp.target);
headLamp.target.position.set(7, -2.6, 0);
const cabinGlow = new THREE.PointLight(0xffd9a0, 0, 9, 1.8);
cabinGlow.position.set(0, 0.9, 0);
sub.add(cabinGlow);
scene.add(sub);

// --- God rays near the surface -----------------------------------------------------------------
const rayMat = new THREE.MeshBasicMaterial({
  color: 0xbfeaff,
  transparent: true,
  opacity: 0.11,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});
for (let i = 0; i < 7; i++) {
  const ray = new THREE.Mesh(new THREE.PlaneGeometry(1.3 + (i % 3) * 0.5, 26), rayMat);
  ray.position.set(-9 + i * 3 + (i % 2) * 1.4, -6, -4 + (i % 4));
  ray.rotation.y = i * 1.7;
  ray.rotation.z = (i % 2 ? 1 : -1) * 0.06;
  scene.add(ray);
}

// --- Marine snow: positions are a pure function of the clock -----------------------------------
const snowGeo = new THREE.BufferGeometry();
const snowPos = new Float32Array(SNOW_COUNT * 3);
const snowBase = new Float32Array(SNOW_COUNT * 3);
const snowOff = new Float32Array(SNOW_COUNT);
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < SNOW_COUNT; i++) {
  snowBase[i * 3] = -12 + random() * 24;
  snowBase[i * 3 + 2] = -9 + random() * 18;
  snowOff[i] = random() * 89;
}
snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snow = new THREE.Points(
  snowGeo,
  new THREE.PointsMaterial({ color: 0xcfe8f2, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false })
);
scene.add(snow);

// Bioluminescent clusters that only exist deep.
const motePos = [];
[[640, -3, 1], [760, 3.4, -1.4], [880, -1.6, 2.2]].forEach(([depth, cx, cz]) => {
  for (let i = 0; i < 30; i++) {
    motePos.push(cx + (random() - 0.5) * 3.6, -depth / METRES_PER_UNIT + (random() - 0.5) * 3, cz + (random() - 0.5) * 3.6);
  }
});
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(motePos), 3));
const moteMat = new THREE.PointsMaterial({
  color: 0x59f2d6,
  size: 0.14,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
scene.add(new THREE.Points(moteGeo, moteMat));

// --- Jellyfish at fixed depths ------------------------------------------------------------------
const jellies = JELLY.map(([depth, x, z, phase]) => {
  const group = new THREE.Group();
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0xff9ad5,
    emissive: 0xc4539e,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.4,
    side: THREE.DoubleSide,
    depthWrite: false,
    roughness: 0.6,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  group.add(dome);
  const tenMat = new THREE.MeshStandardMaterial({
    color: 0xef8fc8,
    emissive: 0x8f2f7a,
    emissiveIntensity: 0.4,
    transparent: true,
    opacity: 0.5,
    roughness: 0.7,
  });
  for (let i = 0; i < 7; i++) {
    const tentacle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.006, 1.35, 5), tenMat);
    const a = (i / 7) * Math.PI * 2;
    tentacle.position.set(Math.cos(a) * 0.33, -0.66, Math.sin(a) * 0.33);
    tentacle.rotation.set(Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16);
    group.add(tentacle);
  }
  group.position.set(x, -depth / METRES_PER_UNIT, z);
  group.userData = { dome, phase, baseY: group.position.y, drift: phase };
  scene.add(group);
  return group;
});

// --- Scroll rig ---------------------------------------------------------------------------------
gsap.set(captions[0], { autoAlpha: 1 });
gsap.set(captions.slice(1), { autoAlpha: 0 });

const state = { p: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const depth = Math.round(self.progress * MAX_DEPTH);
      depthEl.textContent = '−' + String(depth).padStart(3, '0');
      let zone = ZONES[0][1];
      for (const [from, name] of ZONES) if (depth >= from) zone = name;
      zoneEl.textContent = zone;
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, 0.1);
timeline.fromTo(
  captions[1],
  { autoAlpha: 0, yPercent: 12 },
  { autoAlpha: 1, yPercent: 0, duration: 0.06, ease: 'power2.out', immediateRender: false },
  0.22
);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, 0.44);
timeline.fromTo(
  captions[2],
  { autoAlpha: 0, yPercent: 12 },
  { autoAlpha: 1, yPercent: 0, duration: 0.06, ease: 'power2.out', immediateRender: false },
  0.58
);

// --- Frame loop ---------------------------------------------------------------------------------
renderer.setAnimationLoop((timeMs) => {
  const elapsed = timeMs / 1000;
  const p = state.p;
  const depth = p * MAX_DEPTH;

  const water = gradeWater(p);
  scene.background.copy(water);
  scene.fog.color.copy(water);
  scene.fog.density = 0.024 + p * 0.022;

  const daylight = 1 - THREE.MathUtils.smoothstep(p, 0.02, 0.3);
  sun.intensity = 2.4 * daylight;
  ambient.intensity = 0.06 + 0.5 * (1 - THREE.MathUtils.smoothstep(p, 0.02, 0.55));
  rayMat.opacity = 0.11 * (1 - THREE.MathUtils.smoothstep(p, 0.02, 0.2));
  moteMat.opacity = THREE.MathUtils.smoothstep(p, 0.55, 0.7) * (0.55 + 0.3 * Math.sin(elapsed * 2.2));

  const lamp = THREE.MathUtils.smoothstep(depth, GLOW_DEPTH, GLOW_DEPTH + 200);
  lampMat.emissiveIntensity = 0.15 + 2.4 * lamp;
  headLamp.intensity = 110 * lamp;
  cabinGlow.intensity = 7 * lamp;

  const bob = Math.sin(elapsed * 0.8) * 0.18;
  sub.position.set(-2 + p * 5, 2 - p * 80 + bob, 0);
  sub.rotation.z = -0.14;
  sub.rotation.x = Math.sin(elapsed * 0.5) * 0.05;
  prop.rotation.x = elapsed * 9;

  camera.position.set(6.4, sub.position.y + 1.5, 10.5);
  camera.lookAt(sub.position.x - 0.6, sub.position.y + 0.2, 0);

  for (let i = 0; i < SNOW_COUNT; i++) {
    const i3 = i * 3;
    const speed = 0.35 + (i % 7) * 0.06;
    snowPos[i3] = snowBase[i3] + Math.sin(elapsed * 0.5 + i) * 0.5;
    snowPos[i3 + 1] = 4 - ((elapsed * speed + snowOff[i]) % 89);
    snowPos[i3 + 2] = snowBase[i3 + 2];
  }
  snowGeo.attributes.position.needsUpdate = true;

  jellies.forEach((jelly) => {
    const { dome, phase, baseY, drift } = jelly.userData;
    jelly.position.y = baseY + Math.sin(elapsed * 0.3 + drift) * 1.2 + Math.sin(elapsed * 0.13 + drift * 2) * drift * 0.02;
    const s = 1 + Math.sin(elapsed * 1.5 + phase) * 0.1;
    dome.scale.set(s, 1 - (s - 1) * 1.3, s);
    jelly.rotation.y = Math.sin(elapsed * 0.2 + phase) * 0.3;
  });

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
