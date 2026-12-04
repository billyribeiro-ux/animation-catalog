/**
 * Scroll-scrubbed wireframe globe. The globe spins with scroll while great-circle arcs
 * draw themselves city to city; when an arc completes, its row in the route list lights.
 * Occlusion comes from a dark sphere just under the line work, so the far side reads dim.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.8; // seconds the globe lags behind the scroll
const SPIN = 2.6; // radians the globe turns over the full scroll
const TILT = 0.26; // axial tilt, radians
const ARC_LIFT = 0.5; // how high arcs bow above the surface
const FIRST_ARC = 0.14; // scroll progress the first route starts drawing
const ARC_STEP = 0.115; // scroll gap between route starts
const ARC_SPAN = 0.24; // scroll span of one route drawing
const SEGMENTS = 72; // vertices per arc
// ---------------------------------------------------------------------------------------------

const CITIES = {
  SFO: [37.6, -122.4], JFK: [40.6, -73.8], LHR: [51.5, -0.45], DXB: [25.2, 55.3],
  SIN: [1.35, 103.8], NRT: [35.7, 139.7], SYD: [-33.9, 151.2], GRU: [-23.4, -46.5],
  CPT: [-33.9, 18.4], KEF: [64.0, -22.6],
};
const ROUTES = [['SFO', 'NRT'], ['JFK', 'LHR'], ['SIN', 'SYD'], ['DXB', 'CPT'], ['GRU', 'JFK'], ['KEF', 'SFO']];

const stage = document.querySelector('.stage');
const badges = [...document.querySelectorAll('[data-route]')];
const litEl = document.querySelector('[data-lit]');
const pctEl = document.querySelector('[data-pct]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#05080f');
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.3, 7.6);
camera.lookAt(0, 0, 0);

const R = 2;
const globe = new THREE.Group();
globe.rotation.x = TILT;
scene.add(globe);

// Dark core so the far-side line work falls behind the surface.
globe.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.984, 48, 32), new THREE.MeshBasicMaterial({ color: 0x0c1a2e })));

// Latitude and meridian rings.
const ringMat = new THREE.LineBasicMaterial({ color: 0x44698f, transparent: true, opacity: 0.62 });
const circle = (radius, y) => {
  const pts = [];
  for (let a = 0; a <= 72; a++) {
    const th = (a / 72) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(th) * radius, y, Math.sin(th) * radius));
  }
  return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
};
for (let lat = -60; lat <= 60; lat += 20) {
  const rad = (lat * Math.PI) / 180;
  globe.add(circle(Math.cos(rad) * R, Math.sin(rad) * R));
}
for (let m = 0; m < 12; m++) {
  const ry = (m / 12) * Math.PI;
  const pts = [];
  for (let a = 0; a <= 72; a++) {
    const th = (a / 72) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(th) * R * Math.cos(ry), Math.sin(th) * R, -Math.cos(th) * R * Math.sin(ry)));
  }
  globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
}

const toVec = ([lat, lon], r) => {
  const p = ((90 - lat) * Math.PI) / 180;
  const t = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t));
};

// City markers plus a soft halo.
const cityPts = Object.values(CITIES).map((c) => toVec(c, R * 1.005));
const dots = new THREE.Points(
  new THREE.BufferGeometry().setFromPoints(cityPts),
  new THREE.PointsMaterial({ color: 0xffd9a8, size: 5.5, sizeAttenuation: false })
);
const halos = new THREE.Points(
  new THREE.BufferGeometry().setFromPoints(cityPts),
  new THREE.PointsMaterial({ color: 0xffc780, size: 18, sizeAttenuation: false, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false })
);
globe.add(dots, halos);

// Arcs: nlerp between city vectors, bowed outward at midpoints, drawn as additive tubes so
// they read at any pixel ratio (line primitives are always 1px).
const TUBE_SEGMENTS = 48;
const TUBE_RADIAL = 6;
const arcSamples = [];
const arcs = ROUTES.map(([a, b]) => {
  const va = toVec(CITIES[a], 1);
  const vb = toVec(CITIES[b], 1);
  const angle = va.angleTo(vb);
  const lift = ARC_LIFT * (0.35 + angle / Math.PI);
  const pts = [];
  for (let i = 0; i < SEGMENTS; i++) {
    const t = i / (SEGMENTS - 1);
    const v = new THREE.Vector3().lerpVectors(va, vb, t).normalize();
    v.multiplyScalar(R * 1.005 * (1 + Math.sin(t * Math.PI) * lift));
    pts.push(v);
  }
  arcSamples.push(pts);
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), TUBE_SEGMENTS, 0.013, TUBE_RADIAL, false);
  geo.setDrawRange(0, 0);
  const tube = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  globe.add(tube);
  return geo;
});

// One additive packet per route riding the head of its arc.
const packetPos = new Float32Array(ROUTES.length * 3).fill(999);
const packetGeo = new THREE.BufferGeometry();
packetGeo.setAttribute('position', new THREE.BufferAttribute(packetPos, 3));
globe.add(new THREE.Points(packetGeo, new THREE.PointsMaterial({ color: 0xffe2b8, size: 8, sizeAttenuation: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })));
const tmp = new THREE.Vector3();

const move = { progress: 0 };
const tmpAttr = packetGeo.getAttribute('position');

function render() {
  const p = move.progress;
  globe.rotation.y = -1.15 + p * SPIN;
  ROUTES.forEach((_, k) => {
    const s = FIRST_ARC + k * ARC_STEP;
    const t = Math.min(1, Math.max(0, (p - s) / ARC_SPAN));
    arcs[k].setDrawRange(0, Math.floor(t * TUBE_SEGMENTS) * TUBE_RADIAL * 6);
    const px = k * 3;
    if (t > 0.01 && t < 0.999) {
      tmp.copy(arcSamples[k][Math.round(t * (SEGMENTS - 1))]);
      tmpAttr.array[px] = tmp.x;
      tmpAttr.array[px + 1] = tmp.y;
      tmpAttr.array[px + 2] = tmp.z;
    } else {
      tmpAttr.array[px + 1] = 999;
    }
  });
  tmpAttr.needsUpdate = true;
  renderer.render(scene, camera);
}

gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      let lit = 0;
      ROUTES.forEach((_, k) => {
        if (p >= FIRST_ARC + k * ARC_STEP + ARC_SPAN) lit++;
        badges[k].classList.toggle('lit', p >= FIRST_ARC + k * ARC_STEP + ARC_SPAN * 0.96);
      });
      litEl.textContent = `${String(lit).padStart(2, '0')} / ${String(ROUTES.length).padStart(2, '0')}`;
      pctEl.textContent = `${String(Math.round(p * 100)).padStart(3, '0')}%`;
    },
  },
}).to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

render();
renderer.setAnimationLoop(render);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  render();
});
