/**
 * Bucket-wheel strip mine — a scroll-scrubbed tour of an open-cast lignite excavator.
 * Scroll moves the camera between three framings — the wheel biting the coal face, the
 * shuttle belts streaming coal, and a wide shot of the whole colossus crawling on track
 * pads — while the machine itself runs continuously on the clock: wheel spin, belt chunks,
 * falling coal, dust and the slow creep are all pure functions of time, so the scene never
 * freezes between captured frames and scrub is instant so each stop shows exactly its shot.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 700; // scroll track height in viewport heights
const WHEEL_SPEED = 1.05; // radians per second the bucket wheel turns
const BELT_SPEED = 0.3; // fraction of a belt travelled per second
const CREEP_SPEED = 0.55; // metres per second the machine crawls along the bench
const CHUNK_COUNT = 420;
const PAD_COUNT = 150;
const DUST_COUNT = 1800;
const CAMERA_OFFSETS = [
  [-11.0, 9.4, 14.5],
  [-2.5, 11.2, 4.2],
  [-9.0, 8.0, 17.0],
];
const TARGET_OFFSETS = [
  [0, 5.9, -7.0],
  [10.5, 10.2, 0.35],
  [-2.0, 5.0, -3.5],
];
const FOV_KEYS = [52, 48, 46];
const BELT_A = [[0, 8.43, -5.4], [0, 8.43, 1.2]];
const BELT_B = [[0.5, 10.21, 0.35], [10.6, 11.61, 0.35]];
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const stageLabel = document.querySelector('[data-stage]');
const tonnesEl = document.querySelector('[data-tonnes]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#c09a66');
scene.fog = new THREE.FogExp2('#c09a66', 0.0075);

const camera = new THREE.PerspectiveCamera(FOV_KEYS[0], window.innerWidth / window.innerHeight, 0.1, 400);

// World: the lignite terrace.
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(500, 200),
  new THREE.MeshStandardMaterial({ color: 0x63503a, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const wallCanvas = document.createElement('canvas');
wallCanvas.width = wallCanvas.height = 512;
const wctx = wallCanvas.getContext('2d');
wctx.fillStyle = '#181410';
wctx.fillRect(0, 0, 512, 512);
for (let i = 0; i < 110; i++) {
  const x = Math.random() * 512;
  const wid = 2 + Math.random() * 9;
  wctx.fillStyle = Math.random() > 0.5 ? 'rgba(0, 0, 0, 0.28)' : 'rgba(120, 96, 60, 0.10)';
  wctx.fillRect(x, 0, wid, 512);
}
wctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
wctx.fillRect(0, 170, 512, 14);
wctx.fillRect(0, 350, 512, 10);
const wallTex = new THREE.CanvasTexture(wallCanvas);
wallTex.colorSpace = THREE.SRGBColorSpace;
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
wallTex.repeat.set(6, 1.4);
const wall = new THREE.Mesh(
  new THREE.BoxGeometry(400, 26, 6),
  new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 })
);
wall.position.set(0, 13, -13);
scene.add(wall);
const farRidge = new THREE.Mesh(
  new THREE.BoxGeometry(400, 14, 5),
  new THREE.MeshStandardMaterial({ color: 0x1d1812, roughness: 1 })
);
farRidge.position.set(0, 7, -34);
scene.add(farRidge);
const stepA = new THREE.Mesh(new THREE.BoxGeometry(30, 2.4, 7), new THREE.MeshStandardMaterial({ color: 0x4a3b29, roughness: 1 }));
stepA.position.set(-30, 1.2, 15);
scene.add(stepA);
const stepB = new THREE.Mesh(new THREE.BoxGeometry(34, 2.4, 7), new THREE.MeshStandardMaterial({ color: 0x4a3b29, roughness: 1 }));
stepB.position.set(34, 1.2, 17);
scene.add(stepB);

// Low gold sun as a soft sprite above the ridge.
const sunCanvas = document.createElement('canvas');
sunCanvas.width = sunCanvas.height = 256;
const sctx = sunCanvas.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 6, 128, 128, 128);
sgrad.addColorStop(0, 'rgba(255, 236, 190, 0.95)');
sgrad.addColorStop(0.35, 'rgba(255, 200, 130, 0.4)');
sgrad.addColorStop(1, 'rgba(255, 190, 110, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);
const sunTex = new THREE.CanvasTexture(sunCanvas);
sunTex.colorSpace = THREE.SRGBColorSpace;
const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, color: 0xffe2ae, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
sun.scale.set(90, 90, 1);
sun.position.set(-110, 42, -120);
scene.add(sun);

scene.add(new THREE.DirectionalLight(0xffd7a2, 1.5).translateX(-48).translateY(34).translateZ(30));
scene.add(new THREE.DirectionalLight(0xfff1dc, 0.8).translateX(20).translateY(24).translateZ(40));
scene.add(new THREE.HemisphereLight(0xdcc39a, 0x241c12, 0.65));

// The machine. `machine` creeps along +x; `upper` carries everything above the crawlers.
const steel = new THREE.MeshStandardMaterial({ color: 0x4b4e53, metalness: 0.25, roughness: 0.55 });
const dark = new THREE.MeshStandardMaterial({ color: 0x24262a, metalness: 0.2, roughness: 0.6 });
const ochre = new THREE.MeshStandardMaterial({ color: 0xb5791f, metalness: 0.15, roughness: 0.5 });
const coal = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.9 });
const lignite = new THREE.MeshStandardMaterial({ color: 0x4a3a24, roughness: 0.85 });

const machine = new THREE.Group();
scene.add(machine);
const upper = new THREE.Group();
machine.add(upper);

const crawlerBase = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.4, 6.2), dark);
crawlerBase.position.set(0, 2.1, 0);
machine.add(crawlerBase);
const deck = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.3, 5.6), steel);
deck.position.set(0, 2.95, 0);
machine.add(deck);

const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 3.4, 5.4), steel);
body.position.set(0, 4.8, 0.3);
upper.add(body);
const house = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.5, 3.0), ochre);
house.position.set(2.2, 7.3, 1.0);
upper.add(house);
const counterweight = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 4.2), dark);
counterweight.position.set(-3.9, 5.2, 0.3);
upper.add(counterweight);
const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 1.2), steel);
pylon.position.set(0, 6.9, 0.6);
upper.add(pylon);

// Main boom with its four chords, cross bars and belt.
for (const y of [8.75, 7.25]) {
  for (const x of [-0.72, 0.72]) {
    const chord = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 8.4), steel);
    chord.position.set(x, y, -2.85);
    upper.add(chord);
  }
}
for (let i = 0; i < 6; i++) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.14, 0.14), dark);
  bar.position.set(0, 8.0, 0.5 - i * 1.4);
  upper.add(bar);
}
const boomBelt = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 6.8), coal);
boomBelt.position.set(0, 8.22, -2.1);
upper.add(boomBelt);

// Bucket wheel: ring, spokes, hub, motor, and twelve ochre buckets on a spinner.
const wheelGroup = new THREE.Group();
wheelGroup.position.set(0, 7.2, -7.0);
wheelGroup.rotation.y = Math.PI / 2;
upper.add(wheelGroup);
const spinner = new THREE.Group();
wheelGroup.add(spinner);
const ring = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.38, 10, 40), dark);
spinner.add(ring);
for (let i = 0; i < 6; i++) {
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 9.2, 0.24), steel);
  spoke.rotation.z = (i * Math.PI) / 3;
  spinner.add(spoke);
}
const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.4, 16), ochre);
hub.rotation.x = Math.PI / 2;
spinner.add(hub);
const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.4, 14), dark);
motor.rotation.x = Math.PI / 2;
motor.position.set(0, 0, 2.8);
wheelGroup.add(motor);
const buckets = [];
for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI * 2;
  const bucket = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.3, 1.9), ochre);
  bucket.position.set(Math.cos(angle) * 4.6, Math.sin(angle) * 4.6, 0);
  bucket.rotation.z = angle;
  spinner.add(bucket);
  buckets.push(bucket);
}

// Discharge boom with its belt and support leg.
const discharge = new THREE.Mesh(new THREE.BoxGeometry(11.2, 1.1, 1.2), steel);
discharge.position.set(5.55, 10.2, 0.35);
discharge.rotation.z = 0.138;
upper.add(discharge);
const dischargeBelt = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.12, 1.5), coal);
dischargeBelt.position.set(5.46, 10.84, 0.35);
dischargeBelt.rotation.z = 0.138;
upper.add(dischargeBelt);
const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.7, 0.5), dark);
leg.position.set(7.5, 4.85, 0.35);
upper.add(leg);

// Coal rubble pile at the dig spot.
const rubble = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.6, 24), coal);
rubble.scale.z = 0.7;
rubble.position.set(0, 1.3, -8.6);
machine.add(rubble);

// Track pads: instanced, sliding around an oval under the machine.
const padGeo = new THREE.BoxGeometry(1.0, 0.55, 1.6);
const pads = new THREE.InstancedMesh(padGeo, dark, PAD_COUNT);
pads.frustumCulled = false;
machine.add(pads);
const padPhase = new Float32Array(PAD_COUNT);
for (let i = 0; i < PAD_COUNT; i++) padPhase[i] = (i / PAD_COUNT) * Math.PI * 2;

// Coal chunks: most ride the two belts, some spill off the wheel.
const chunks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lignite, CHUNK_COUNT);
chunks.frustumCulled = false;
machine.add(chunks);
const chunkData = [];
let seedValue = 11;
const seedRandom = () => {
  seedValue = (seedValue * 16807) % 2147483647;
  return seedValue / 2147483647;
};
for (let i = 0; i < CHUNK_COUNT; i++) {
  const r = seedRandom();
  chunkData.push({
    lane: r < 0.55 ? 0 : r < 0.85 ? 1 : 2,
    phase: seedRandom(),
    s: 0.28 + seedRandom() * 0.3,
    rot: seedRandom() * Math.PI,
    j1: seedRandom() - 0.5,
    j2: seedRandom() - 0.5,
    j3: seedRandom() - 0.5,
  });
}

// Gold dust hanging around the dig.
const dustSeed = new Float32Array(DUST_COUNT * 4);
for (let i = 0; i < DUST_COUNT * 4; i++) dustSeed[i] = seedRandom();
const dustPos = new Float32Array(DUST_COUNT * 3);
const dustSize = new Float32Array(DUST_COUNT);
const dustAlpha = new Float32Array(DUST_COUNT);
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
dustGeo.setAttribute('aAlpha', new THREE.BufferAttribute(dustAlpha, 1));
const dustTexCanvas = document.createElement('canvas');
dustTexCanvas.width = dustTexCanvas.height = 64;
const dctx = dustTexCanvas.getContext('2d');
const dgrad = dctx.createRadialGradient(32, 32, 2, 32, 32, 32);
dgrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
dgrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
dctx.fillStyle = dgrad;
dctx.fillRect(0, 0, 64, 64);
const dustTex = new THREE.CanvasTexture(dustTexCanvas);
const dust = new THREE.Points(
  dustGeo,
  new THREE.ShaderMaterial({
    uniforms: { uMap: { value: dustTex }, uColor: { value: new THREE.Color(1.0, 0.78, 0.42) } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying float vA;
      void main() {
        vA = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * (500.0 / -mv.z), 1.0, 26.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      varying float vA;
      void main() {
        float a = texture2D(uMap, gl_PointCoord).a * vA;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
dust.frustumCulled = false;
scene.add(dust);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

const dwell = (progress) => {
  const scaled = progress * (captions.length - 1);
  const segment = Math.min(captions.length - 2, Math.floor(scaled));
  const local = scaled - segment;
  return (segment + local * local * (3 - 2 * local)) / (captions.length - 1);
};

const cameraPath = new THREE.CatmullRomCurve3(CAMERA_OFFSETS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const targetPath = new THREE.CatmullRomCurve3(TARGET_OFFSETS.map((stop) => new THREE.Vector3(...stop)), false, 'centripetal');
const fovCurve = new THREE.CatmullRomCurve3(FOV_KEYS.map((fov) => new THREE.Vector3(fov, 0, 0)), false, 'centripetal');
const camPos = new THREE.Vector3();
const camTgt = new THREE.Vector3();
const dummy = new THREE.Object3D();

function updatePads(t) {
  const omega = CREEP_SPEED / 4.9;
  for (let i = 0; i < PAD_COUNT; i++) {
    const th = padPhase[i] + t * omega;
    dummy.position.set(Math.cos(th) * 4.9, 0.55, Math.sin(th) * 2.8);
    dummy.rotation.set(0, Math.atan2(-Math.sin(th) * 4.9, Math.cos(th) * 2.8), 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    pads.setMatrixAt(i, dummy.matrix);
  }
  pads.instanceMatrix.needsUpdate = true;
}

function updateChunks(t) {
  for (let i = 0; i < CHUNK_COUNT; i++) {
    const c = chunkData[i];
    dummy.rotation.set(c.rot, c.rot * 1.3, 0);
    dummy.scale.setScalar(c.s);
    if (c.lane === 0) {
      const u = (t * BELT_SPEED + c.phase) % 1;
      dummy.position.set(c.j1 * 0.5, BELT_A[0][1], -5.4 + 6.6 * u + c.j2 * 0.4);
    } else if (c.lane === 1) {
      const u = (t * BELT_SPEED + c.phase) % 1;
      dummy.position.set(0.5 + 10.1 * u + c.j1 * 0.3, 10.21 + 1.4 * u + c.j2 * 0.06, 0.35 + c.j3 * 0.4);
    } else {
      const age = (t * 0.87 + c.phase) % 1.15;
      const k = age / 1.15;
      dummy.position.set(c.j1 * 3.2 + age * 0.8, 2.8 - 2.5 * age * age, -8.2 + c.j3 * 1.6);
      dummy.scale.setScalar(c.s * (1 - Math.min(1, Math.max(0, (k - 0.72) / 0.28))));
    }
    dummy.updateMatrix();
    chunks.setMatrixAt(i, dummy.matrix);
  }
  chunks.instanceMatrix.needsUpdate = true;
}

function updateDust(t) {
  for (let i = 0; i < DUST_COUNT; i++) {
    const a = dustSeed[i * 4];
    const b = dustSeed[i * 4 + 1];
    const c = dustSeed[i * 4 + 2];
    const y = (t * 0.35 + a * 4.2) % 4.2;
    dustPos[i * 3] = (b - 0.5) * 16 + Math.sin(t * 0.5 + a * 9.0) * 0.8;
    dustPos[i * 3 + 1] = 0.6 + y;
    dustPos[i * 3 + 2] = -8 + (c - 0.5) * 7;
    dustSize[i] = 0.05 + c * 0.12;
    dustAlpha[i] = 0.28 * (1 - y / 4.6) * (0.5 + 0.5 * b);
  }
  dustGeo.attributes.position.needsUpdate = true;
  dustGeo.attributes.aSize.needsUpdate = true;
  dustGeo.attributes.aAlpha.needsUpdate = true;
}

let lastTonnes = -1;
let lastStage = '';

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  const p = dwell(state.progress);

  machine.position.x = t * CREEP_SPEED;
  upper.rotation.z = Math.sin(t * 0.7) * 0.006;
  upper.position.y = Math.sin(t * 1.1) * 0.05;
  spinner.rotation.z = -t * WHEEL_SPEED;
  updatePads(t);
  updateChunks(t);
  updateDust(t);

  const tonnes = Math.floor(4180 + state.progress * 640 + t * 1.7);
  if (tonnes !== lastTonnes) {
    tonnesEl.textContent = tonnes.toLocaleString('en-US') + ' t';
    lastTonnes = tonnes;
  }
  const stageName = state.progress < 0.33 ? 'BITE' : state.progress < 0.66 ? 'RUN' : 'CREEP';
  if (stageName !== lastStage) {
    stageLabel.textContent = stageName;
    lastStage = stageName;
  }

  cameraPath.getPointAt(p, camPos);
  camera.position.copy(camPos).add(machine.position);
  targetPath.getPointAt(p, camTgt);
  camTgt.add(machine.position);
  camera.lookAt(camTgt);
  camera.fov = fovCurve.getPointAt(p).x;
  camera.updateProjectionMatrix();

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Warm pass and one synchronous frame so the first capture already shows the machine.
updatePads(0);
updateChunks(0);
updateDust(0);
camera.position.set(...CAMERA_OFFSETS[0]);
camera.lookAt(...TARGET_OFFSETS[0]);
renderer.render(scene, camera);
