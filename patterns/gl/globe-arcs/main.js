/**
 * Wireframe globe with animated arcs. A fibonacci point cloud plus a latitude/longitude
 * graticule form the sphere; an opaque inner sphere hides the far side. Twelve pooled arcs
 * spawn between fixed hubs and random destinations, each a great circle lifted off the
 * surface: the line draws itself in, holds with a glowing comet head, fades, and respawns
 * elsewhere. Everything runs on its own clock — the page needs no input.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const R = 2.05; // globe radius
const POINTS = 8000; // points in the shell
const ARC_COUNT = 12; // pooled arcs
const ARC_SEGMENTS = 60; // vertices per arc curve
const GROW = 0.7; // seconds an arc spends drawing itself
const HOLD = 1.1; // seconds the finished arc holds with its comet head
const FADE = 0.7; // seconds the arc takes to fade out
const SPIN = 0.05; // globe spin, radians per second
const TILT = -0.16; // axial tilt, radians
// ----------------------------------------------------------------------------------------------

const HUBS = [
  [38.72, -9.14], // Lisbon
  [1.35, 103.82], // Singapore
  [40.71, -74.01], // New York
];

const stage = document.querySelector('.stage');
const routesEl = document.querySelector('[data-routes]');
const rateEl = document.querySelector('[data-rate]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.15, 6.7);

const tiltGroup = new THREE.Group();
tiltGroup.rotation.z = TILT;
scene.add(tiltGroup);
const globe = new THREE.Group();
tiltGroup.add(globe);

function latLon(latDeg, lonDeg, out) {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  return out.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
}

// Opaque inner sphere: hides the far-side points and lines without any transparency sorting.
const occluder = new THREE.Mesh(
  new THREE.SphereGeometry(R * 0.955, 48, 32),
  new THREE.MeshBasicMaterial({ color: 0x0c1728 })
);
globe.add(occluder);

// Fibonacci-distributed point shell.
const shell = new Float32Array(POINTS * 3);
const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < POINTS; i++) {
  const y = 1 - (i / (POINTS - 1)) * 2;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = golden * i;
  shell[i * 3] = Math.cos(theta) * ring * R;
  shell[i * 3 + 1] = y * R;
  shell[i * 3 + 2] = Math.sin(theta) * ring * R;
}
const shellGeometry = new THREE.BufferGeometry();
shellGeometry.setAttribute('position', new THREE.BufferAttribute(shell, 3));
globe.add(
  new THREE.Points(
    shellGeometry,
    new THREE.PointsMaterial({ color: 0x8fa9c9, size: 0.019, transparent: true, opacity: 0.8 })
  )
);

// Graticule: latitude circles and meridian half-circles as one line-segment batch.
const grid = [];
for (let lat = -75; lat <= 75; lat += 15) {
  const angle = (lat * Math.PI) / 180;
  const ring = R * Math.cos(angle);
  const y = R * Math.sin(angle);
  for (let i = 0; i < 72; i++) {
    const a1 = (i / 72) * Math.PI * 2;
    const a2 = ((i + 1) / 72) * Math.PI * 2;
    grid.push(Math.cos(a1) * ring, y, Math.sin(a1) * ring, Math.cos(a2) * ring, y, Math.sin(a2) * ring);
  }
}
for (let lon = 0; lon < 360; lon += 15) {
  const phi = (lon * Math.PI) / 180;
  for (let i = 0; i < 48; i++) {
    const t1 = (i / 48) * Math.PI;
    const t2 = ((i + 1) / 48) * Math.PI;
    grid.push(
      Math.sin(t1) * Math.cos(phi) * R, Math.cos(t1) * R, Math.sin(t1) * Math.sin(phi) * R,
      Math.sin(t2) * Math.cos(phi) * R, Math.cos(t2) * R, Math.sin(t2) * Math.sin(phi) * R
    );
  }
}
const gridGeometry = new THREE.BufferGeometry();
gridGeometry.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3));
globe.add(
  new THREE.LineSegments(
    gridGeometry,
    new THREE.LineBasicMaterial({ color: 0x2e425f, transparent: true, opacity: 0.5 })
  )
);

// Hub markers with a breathing pulse.
const hubVectors = HUBS.map(([lat, lon]) => latLon(lat, lon, new THREE.Vector3()));
const hubSpots = new Float32Array(hubVectors.length * 3);
hubVectors.forEach((hub, i) => {
  hubSpots[i * 3] = hub.x * R;
  hubSpots[i * 3 + 1] = hub.y * R;
  hubSpots[i * 3 + 2] = hub.z * R;
});
const hubGeometry = new THREE.BufferGeometry();
hubGeometry.setAttribute('position', new THREE.BufferAttribute(hubSpots, 3));
const hubMaterial = new THREE.PointsMaterial({
  color: 0x7ee8f2,
  size: 0.07,
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
});
globe.add(new THREE.Points(hubGeometry, hubMaterial));

// --- Arcs -------------------------------------------------------------------------------------
const COLOR_A = new THREE.Color('#38d5e0');
const COLOR_B = new THREE.Color('#ffb454');
const tint = new THREE.Color();
const samplePoint = new THREE.Vector3();

// Point on the lifted great circle between two unit vectors a and b at parameter t.
function arcPoint(a, b, height, t, out) {
  const angle = a.angleTo(b);
  const s = Math.sin(angle);
  if (s < 1e-4) return out.copy(a).multiplyScalar(R);
  const w1 = Math.sin((1 - t) * angle) / s;
  const w2 = Math.sin(t * angle) / s;
  return out
    .set(a.x * w1 + b.x * w2, a.y * w1 + b.y * w2, a.z * w1 + b.z * w2)
    .normalize()
    .multiplyScalar(R * (1 + height * Math.sin(Math.PI * t)));
}

const arcs = [];
for (let i = 0; i < ARC_COUNT; i++) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((ARC_SEGMENTS + 1) * 3), 3));
  geometry.setDrawRange(0, 0);
  const material = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const line = new THREE.Line(geometry, material);
  globe.add(line);
  arcs.push({ line, geometry, material, from: new THREE.Vector3(), to: new THREE.Vector3(), height: 0.2, age: 0 });
}

function spawnArc(arc) {
  const hub = hubVectors[Math.floor(Math.random() * hubVectors.length)];
  const lat = (Math.random() * 2 - 1) * 1.05;
  const lon = Math.random() * Math.PI * 2;
  const destination = arc.to.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
  arc.from.copy(hub);
  arc.height = 0.16 + arc.from.angleTo(destination) * 0.16;
  const positionAttribute = arc.geometry.attributes.position;
  const colorAttribute = arc.geometry.attributes.color;
  for (let i = 0; i <= ARC_SEGMENTS; i++) {
    const t = i / ARC_SEGMENTS;
    arcPoint(arc.from, arc.to, arc.height, t, samplePoint);
    positionAttribute.setXYZ(i, samplePoint.x, samplePoint.y, samplePoint.z);
    tint.copy(COLOR_A).lerp(COLOR_B, t);
    colorAttribute.setXYZ(i, tint.r, tint.g, tint.b);
  }
  positionAttribute.needsUpdate = true;
  colorAttribute.needsUpdate = true;
  arc.material.opacity = 1;
  arc.geometry.setDrawRange(0, 0);
}

// Comet heads: one point per arc, parked at the centre (inside the occluder) when idle.
const headSpots = new Float32Array(ARC_COUNT * 3);
const headGeometry = new THREE.BufferGeometry();
headGeometry.setAttribute('position', new THREE.BufferAttribute(headSpots, 3));
const headMaterial = new THREE.PointsMaterial({
  color: 0xffd9a0,
  size: 0.085,
  transparent: true,
  opacity: 0.95,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const heads = new THREE.Points(headGeometry, headMaterial);
globe.add(heads);

const LIFE = GROW + HOLD + FADE;
arcs.forEach((arc) => {
  arc.age = Math.random() * LIFE * 1.2 - 1;
  spawnArc(arc);
});

const clock = new THREE.Clock();
let events = 8420;

renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  globe.rotation.y += dt * SPIN;
  hubMaterial.size = 0.06 + 0.02 * (0.5 + 0.5 * Math.sin(t * 2.4));

  let live = 0;
  arcs.forEach((arc, i) => {
    arc.age += dt;
    if (arc.age > LIFE) {
      arc.age = -Math.random() * 1.2;
      spawnArc(arc);
    }
    if (arc.age < 0) {
      arc.line.visible = false;
      headSpots[i * 3] = 0;
      headSpots[i * 3 + 1] = 0;
      headSpots[i * 3 + 2] = 0;
      return;
    }
    arc.line.visible = true;
    let headT = -1;
    if (arc.age < GROW) {
      const e = 1 - (1 - arc.age / GROW) ** 3;
      arc.geometry.setDrawRange(0, Math.max(2, Math.round(e * (ARC_SEGMENTS + 1))));
      headT = e;
    } else if (arc.age < GROW + HOLD) {
      arc.geometry.setDrawRange(0, ARC_SEGMENTS + 1);
      headT = 1;
    } else {
      arc.material.opacity = Math.max(0, 1 - (arc.age - GROW - HOLD) / FADE);
    }
    if (headT >= 0) {
      live++;
      arcPoint(arc.from, arc.to, arc.height, headT, samplePoint);
      headSpots[i * 3] = samplePoint.x;
      headSpots[i * 3 + 1] = samplePoint.y;
      headSpots[i * 3 + 2] = samplePoint.z;
    } else {
      headSpots[i * 3] = 0;
      headSpots[i * 3 + 1] = 0;
      headSpots[i * 3 + 2] = 0;
    }
  });
  headGeometry.attributes.position.needsUpdate = true;

  events += dt * (140 + live * 16);
  routesEl.textContent = String(live);
  rateEl.textContent = Math.round(events).toLocaleString('en-US');

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
