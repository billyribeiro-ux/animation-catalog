/**
 * Transit lines draw.
 *
 * A stylised city map viewed from above: paper ground, street grid, a river, parks and flat
 * city blocks. Four metro lines are TubeGeometries whose index draw-range grows with scroll
 * progress, each within its own window, so the network builds up as you scroll. Stations are
 * white discs with coloured rings that bloom (with an ease-out-back overshoot) as the line
 * head passes them; the three interchanges ripple with expanding rings. Everything is a pure
 * function of scroll progress, so scrubbed frames settle cleanly.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const LINE_WINDOWS = [
  [0.02, 0.52], // fraction of scroll where each line draws
  [0.16, 0.66],
  [0.3, 0.8],
  [0.44, 0.94],
];
const LINE_COLORS = [0xd24a35, 0x2b6cb0, 0x2f9e63, 0xe8a02c];
const STATION_PARAMS = [0.05, 0.17, 0.29, 0.41, 0.53, 0.65, 0.77, 0.89, 0.97];
const BLOOM_TIME = 0.07; // scroll fraction a station takes to bloom
const RIPPLE_TIME = 0.3; // scroll fraction an interchange ripple takes
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const networkOut = document.querySelector('[data-network]');
const stationsOut = document.querySelector('[data-stations]');
const xOut = document.querySelector('[data-x]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f3efe4');

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 2, 90);

const v3 = (x, z) => new THREE.Vector3(x, 0, z);

// Ground, grid, river, parks, blocks.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(42, 30),
  new THREE.MeshBasicMaterial({ color: 0xf3efe4 })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
scene.add(ground);

const gridPoints = [];
for (let x = -8; x <= 8; x += 1) gridPoints.push(v3(x, -5.8), v3(x, 5.8));
for (let z = -5.4; z <= 5.4; z += 0.9) gridPoints.push(v3(-8, z), v3(8, z));
const gridGeometry = new THREE.BufferGeometry().setFromPoints(gridPoints);
const grid = new THREE.LineSegments(
  gridGeometry,
  new THREE.LineBasicMaterial({ color: 0xddd6c6, transparent: true, opacity: 0.7 })
);
grid.position.y = 0.01;
scene.add(grid);

const riverCurve = new THREE.CatmullRomCurve3(
  [v3(-9, 3.4), v3(-4, 2.6), v3(0, 3.0), v3(4, 4.2), v3(9, 4.6)],
  false,
  'catmullrom',
  0.4
);
const river = new THREE.Mesh(
  new THREE.TubeGeometry(riverCurve, 60, 0.85, 10),
  new THREE.MeshBasicMaterial({ color: 0xc3d4da, transparent: true, opacity: 0.9 })
);
river.scale.y = 0.04;
river.position.y = 0.02;
scene.add(river);

const parkMaterial = new THREE.MeshBasicMaterial({ color: 0xccd6ba });
[
  [-6.2, -4.2, 2.6, 2.2],
  [5.6, 3.6, 2.4, 1.8],
  [-4.8, 4.6, 2.0, 1.4],
].forEach(([x, z, w, d]) => {
  const park = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), parkMaterial);
  park.position.set(x, 0.015, z);
  scene.add(park);
});

const blockCount = 220;
const blocks = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({ color: 0xe2dbc9 }),
  blockCount
);
const dummy = new THREE.Object3D();
let seed = 7;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < blockCount; i++) {
  dummy.position.set(random() * 15.6 - 7.8, 0.03, random() * 10.8 - 5.4);
  dummy.scale.set(0.5 + random() * 0.5, 0.04 + random() * 0.09, 0.5 + random() * 0.5);
  dummy.updateMatrix();
  blocks.setMatrixAt(i, dummy.matrix);
}
scene.add(blocks);

// District labels drawn to canvas textures.
function makeLabel(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  ctx.font = '600 50px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#a8a093';
  ctx.letterSpacing = '10px';
  ctx.fillText(text, 256, 60);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 0.61),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.85 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}
[['WEST BANK', -6.6, 5.0], ['EAST DOCKS', 6.6, -4.9], ['OLD TOWN', -5.4, -5.0]].forEach(([text, x, z]) => {
  const label = makeLabel(text);
  label.position.x = x;
  label.position.z = z;
  scene.add(label);
});

// Metro lines.
const INTERCHANGES = [
  { pos: v3(-1.4, -2.2), trigger: 2 }, // Meridian × Spine
  { pos: v3(0.3, -0.2), trigger: 2 }, // Spine × Anchor
  { pos: v3(3.6, 1.9), trigger: 2 }, // Riverside × Anchor
];
const LINE_POINTS = [
  [[-7.4, -3.4], [-4.2, -3.2], [-1.4, -2.2], [1.8, -1.6], [4.6, -0.8], [7.4, -0.4]],
  [[-2.2, -5.2], [-1.9, -3.6], [-1.4, -2.2], [0.3, -0.2], [1.2, 1.4], [1.8, 3.2], [2.6, 5.1]],
  [[-7.0, 2.6], [-5.0, 2.2], [-3.2, 1.6], [-1.0, 1.0], [1.4, 1.2], [3.6, 1.9], [5.8, 2.4], [7.6, 2.8]],
  [[-6.6, -1.0], [-4.2, -0.6], [-2.0, -0.4], [0.3, -0.2], [2.0, 0.6], [3.6, 1.9], [5.2, 3.6], [6.4, 5.2]],
];

function closestParam(curve, target) {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const d = curve.getPointAt(t).distanceTo(target);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return { t: best, d: bestD };
}

const lines = [];
LINE_POINTS.forEach((points, li) => {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => v3(x, z)), false, 'catmullrom', 0.5);
  const geometry = new THREE.TubeGeometry(curve, 130, 0.055, 6);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: LINE_COLORS[li] }));
  mesh.position.y = 0.06;
  mesh.geometry.setDrawRange(0, 0);
  scene.add(mesh);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  head.position.y = 0.09;
  head.visible = false;
  scene.add(head);

  const [start, end] = LINE_WINDOWS[li];
  const span = end - start;

  // Stations: white disc + coloured ring, blooming as the head passes.
  const stations = [];
  for (const param of STATION_PARAMS) {
    const pos = curve.getPointAt(param);
    const nearX = INTERCHANGES.some((x) => x.pos.distanceTo(pos) < 0.3);
    if (nearX) continue;
    const group = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.12, 18).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfbf8f0 }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.22, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LINE_COLORS[li] }));
    disc.position.y = 0.05;
    ring.position.y = 0.055;
    group.add(disc, ring);
    group.position.set(pos.x, 0, pos.z);
    group.visible = false;
    scene.add(group);
    stations.push({ group, trigger: start + span * param });
  }

  // Interchange triggers: earliest arrival among the lines that pass here.
  for (const x of INTERCHANGES) {
    const { t, d } = closestParam(curve, x.pos);
    if (d < 0.35) x.trigger = Math.min(x.trigger, start + span * t);
  }

  lines.push({ curve, mesh, head, stations, start, span, indexCount: geometry.index.count });
});

// Interchange markers: big white disc + ink ring + two expanding ripples.
const interchanges = INTERCHANGES.map((x) => {
  const group = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.19, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfbf8f0 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x57503f }));
  disc.position.y = 0.05;
  ring.position.y = 0.055;
  group.add(disc, ring);
  group.position.set(x.pos.x, 0, x.pos.z);
  group.visible = false;
  scene.add(group);

  const rippleGeometry = new THREE.RingGeometry(0.86, 1.0, 40).rotateX(-Math.PI / 2);
  const ripples = [0, 1].map(() => {
    const ripple = new THREE.Mesh(
      rippleGeometry,
      new THREE.MeshBasicMaterial({ color: 0x57503f, transparent: true, opacity: 0 })
    );
    ripple.position.set(x.pos.x, 0.07, x.pos.z);
    ripple.visible = false;
    scene.add(ripple);
    return ripple;
  });
  return { ...x, group, ripples };
});

// Scroll progress, scrubbed onto a plain object.
const progress = { p: 0 };
gsap
  .timeline({
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate(self) {
        progress.p = self.progress;
      },
    },
  })
  .to(progress, { p: 1, ease: 'none', duration: 1 }, 0);

const easeOutBack = (x) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (x - 1) * (x - 1) * (x - 1) + c1 * (x - 1) * (x - 1);
};

let stationTotal = 0;
let stationOnline = 0;
let xOnline = 0;

function updateScene() {
  const p = progress.p;
  stationOnline = 0;
  xOnline = 0;

  for (const line of lines) {
    const frac = Math.max(0, Math.min(1, (p - line.start) / line.span));
    line.mesh.geometry.setDrawRange(0, Math.floor((frac * line.indexCount) / 6) * 6);
    if (frac > 0.005 && frac < 0.995) {
      line.head.visible = true;
      line.head.position.copy(line.curve.getPointAt(frac));
      line.head.position.y = 0.09;
    } else {
      line.head.visible = false;
    }
    for (const s of line.stations) {
      const bloom = Math.max(0, Math.min(1, (p - s.trigger) / BLOOM_TIME));
      s.group.visible = bloom > 0;
      if (bloom > 0) {
        s.group.scale.setScalar(0.4 + 0.6 * easeOutBack(bloom));
        if (bloom >= 1) stationOnline += 1;
      }
    }
  }
  stationTotal = lines.reduce((sum, l) => sum + l.stations.length, 0);

  for (const x of interchanges) {
    const bloom = Math.max(0, Math.min(1, (p - x.trigger) / BLOOM_TIME));
    x.group.visible = bloom > 0;
    if (bloom > 0) x.group.scale.setScalar(0.4 + 0.6 * easeOutBack(bloom));
    if (bloom >= 1) xOnline += 1;
    x.ripples.forEach((ripple, ri) => {
      const phase = Math.max(0, Math.min(1, (p - x.trigger - ri * 0.12) / RIPPLE_TIME));
      ripple.visible = phase > 0 && phase < 1;
      if (ripple.visible) {
        ripple.scale.setScalar(0.25 + phase * 1.4);
        ripple.material.opacity = 0.5 * (1 - phase);
      }
    });
  }

  camera.position.set(p * 1.6, 16.5, 5.0 - p * 0.8);
  camera.lookAt(p * 1.6, 0, -0.4 - p * 0.8);

  networkOut.textContent = `${Math.round(p * 100)}%`;
  stationsOut.textContent = `${stationOnline} / ${stationTotal}`;
  xOut.textContent = `${xOnline} / 3`;
}

updateScene();
renderer.render(scene, camera);

function frame() {
  updateScene();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
