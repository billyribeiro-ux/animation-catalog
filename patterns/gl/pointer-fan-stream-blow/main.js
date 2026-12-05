/**
 * Aimable desk fan. The fan head on the desk tracks the pointer (slewed, so it keeps
 * travelling after the pointer stops) and everything downstream reads the same stream field:
 * a visible plume of particles, a translucent core cone, a pinned curtain simulated as a
 * damped spring lattice, loose papers that lift, tilt and spin when the stream reaches them,
 * and dust motes pushed off their drift. Stream particles are a pure function of the clock
 * and the current aim direction; the cloth and papers integrate with capped sub-steps.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SLEW = 5.5; // how fast the fan head chases the pointer (1/s)
const STREAM_FORCE = 26; // acceleration the stream applies to the curtain
const CONE_SPREAD = 0.2; // how fast the stream cone widens with distance
const BLADE_SPEED = 14; // fan blade revolutions per second-ish
const PAPER_GAIN = 1.6; // how readily a paper commits to the stream
const DUST_COUNT = 320;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutEl = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1116');
scene.fog = new THREE.FogExp2('#0d1116', 0.03);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0.25, 8.6);
camera.lookAt(0, 0.1, 0);

scene.add(new THREE.AmbientLight(0x2a3138, 0.72));
const moon = new THREE.DirectionalLight(0x8fb8e8, 0.75);
moon.position.set(-6, 5, 3);
scene.add(moon);
[-5.4, 5.4].forEach((x) => {
  const lamp = new THREE.PointLight(0xffca8a, 10, 9, 1.8);
  lamp.position.set(x, 1.4, -2.1);
  scene.add(lamp);
});

// --- The room -----------------------------------------------------------------------------------
const matte = (hex, rough = 0.85) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: 0.05 });
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(24, 10), matte(0x14171c));
backWall.position.set(0, 2.2, -2.4);
scene.add(backWall);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), matte(0x0f1114));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.62;
scene.add(floor);
[-5.4, 5.4].forEach((x) => {
  const sconce = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.9), new THREE.MeshStandardMaterial({ color: 0x201408, emissive: 0xffca8a, emissiveIntensity: 1.2 }));
  sconce.position.set(x, 1.4, -2.35);
  scene.add(sconce);
});

const DESK_TOP = -1.32;
const desk = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.26, 3.6), matte(0x2b2119, 0.7));
desk.position.set(0, DESK_TOP - 0.13, 0.4);
scene.add(desk);

// --- The fan --------------------------------------------------------------------------------------
const FAN_POS = new THREE.Vector3(-3.1, DESK_TOP, 0.3);
const fan = new THREE.Group();
fan.position.copy(FAN_POS);
scene.add(fan);
const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.16, 16), matte(0x1a1d22, 0.5));
fan.add(stand);
const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.8, 10), matte(0x23262c, 0.45));
stem.position.y = 0.45;
fan.add(stem);
const headGroup = new THREE.Group();
headGroup.position.y = 0.95;
fan.add(headGroup);
const hub = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 14), matte(0x8d939e, 0.35));
hub.position.z = 0.05;
headGroup.add(hub);
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 10, 36), matte(0x9aa2ac, 0.35));
headGroup.add(ring);
[0.52, 0.3].forEach((r) => {
  const cage = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 30), matte(0x7a828c, 0.4));
  cage.position.z = 0.06;
  headGroup.add(cage);
});
const blades = new THREE.Group();
blades.position.z = 0.09;
for (let i = 0; i < 4; i++) {
  const pivot = new THREE.Group();
  pivot.rotation.z = (i / 4) * Math.PI * 2;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.17, 0.02), new THREE.MeshStandardMaterial({ color: 0xcfe9f2, roughness: 0.4, metalness: 0.2, transparent: true, opacity: 0.9 }));
  blade.position.x = 0.36;
  blade.rotation.y = 0.5;
  pivot.add(blade);
  blades.add(pivot);
}
headGroup.add(blades);

// --- Stream: core cone + particle plume -------------------------------------------------------------
const coneGeo = new THREE.ConeGeometry(1, 1, 24, 1, true);
coneGeo.translate(0, -0.5, 0);
const coneMat = new THREE.MeshBasicMaterial({ color: 0x9fd8e8, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
const streamCone = new THREE.Mesh(coneGeo, coneMat);
scene.add(streamCone);

const PLUME = 560;
const plumeGeo = new THREE.BufferGeometry();
const plumePos = new Float32Array(PLUME * 3);
const plumeSeed = new Float32Array(PLUME * 3);
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < PLUME; i++) {
  plumeSeed[i * 3] = random() * 10; // phase within its life
  plumeSeed[i * 3 + 1] = random() * Math.PI * 2; // spiral phase
  plumeSeed[i * 3 + 2] = 6.5 + random() * 3.5; // speed
}
plumeGeo.setAttribute('position', new THREE.BufferAttribute(plumePos, 3));
const plume = new THREE.Points(
  plumeGeo,
    new THREE.PointsMaterial({ color: 0xd6f2fc, size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
);
scene.add(plume);

// --- Curtain: pinned spring lattice ------------------------------------------------------------------
const curtain = new THREE.Mesh(
  new THREE.PlaneGeometry(1.7, 3.3, 14, 26),
  new THREE.MeshStandardMaterial({ color: 0xe4d8c2, roughness: 0.7, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
);
const CURTAIN_POS = new THREE.Vector3(2.9, 0.55, 0.1);
curtain.position.copy(CURTAIN_POS);
scene.add(curtain);
const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.1, 8), matte(0x33373e, 0.4));
rod.rotation.z = Math.PI / 2;
rod.position.set(2.9, 2.24, 0.1);
scene.add(rod);

const curtainGeo = curtain.geometry;
const curtainRows = 27;
const curtainCols = 15;
const rest = Float32Array.from(curtainGeo.attributes.position.array);
const off = new Float32Array(rest.length);
const offVel = new Float32Array(rest.length);

// --- Papers ------------------------------------------------------------------------------------
const paperCanvas = document.createElement('canvas');
paperCanvas.width = 128;
paperCanvas.height = 160;
{
  const ctx = paperCanvas.getContext('2d');
  ctx.fillStyle = '#e8e0cd';
  ctx.fillRect(0, 0, 128, 160);
  ctx.strokeStyle = '#b9ad92';
  ctx.lineWidth = 1;
  for (let y = 22; y < 150; y += 14) {
    ctx.beginPath();
    ctx.moveTo(10, y);
    ctx.lineTo(118, y + (random() - 0.5) * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6b6455';
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    ctx.moveTo(12, 30 + k * 42);
    ctx.bezierCurveTo(40, 20 + k * 42, 70, 44 + k * 42, 116, 28 + k * 42);
    ctx.stroke();
  }
}
const paperTex = new THREE.CanvasTexture(paperCanvas);
paperTex.colorSpace = THREE.SRGBColorSpace;
const PAPER_REST = [
  [0.1, -0.3],
  [0.85, -0.7],
  [-1.0, -0.85],
  [1.7, 0.05],
  [0.35, -1.15],
];
const papers = PAPER_REST.map(([x, z], i) => {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.75),
    new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.85, side: THREE.DoubleSide })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, DESK_TOP + 0.012, z);
  scene.add(mesh);
  return { mesh, rest: new THREE.Vector3(x, DESK_TOP + 0.012, z), home: new THREE.Vector3(x, DESK_TOP + 0.012, z), blown: new THREE.Vector3(), spin: random() * 0.6, spinV: 0, phase: i * 1.7 };
});

// --- Dust ----------------------------------------------------------------------------------------
const dustGeo = new THREE.BufferGeometry();
const dustBase = new Float32Array(DUST_COUNT * 3);
const dustSeed = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  dustBase[i * 3] = -7 + random() * 14;
  dustBase[i * 3 + 1] = -1.5 + random() * 4;
  dustBase[i * 3 + 2] = -2 + random() * 3.5;
  dustSeed[i] = random() * 100;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dustBase), 3));
const dust = new THREE.Points(
  dustGeo,
    new THREE.PointsMaterial({ color: 0xcfe4ee, size: 0.04, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
);
scene.add(dust);

// --- Aim and the stream field -----------------------------------------------------------------------
const aim = new THREE.Vector3(0, 0.3, 0);
const aimTarget = aim.clone();
const ndc = new THREE.Vector2();
const raycaster = new THREE.Raycaster();
window.addEventListener('pointermove', (event) => {
  ndc.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const t = -camera.position.z / raycaster.ray.direction.z;
  aimTarget.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, t);
  // The fan never blows into its own desk: keep the aim ahead of the head and never
  // steeply below it, so the stream stays visible instead of diving under the desk.
  aimTarget.y = Math.max(aimTarget.y, -0.75);
  aimTarget.x = Math.max(aimTarget.x, FAN_POS.x + 0.55);
});

const mouth = new THREE.Vector3();
const streamDir = new THREE.Vector3(0.45, 0.2, 0).normalize();
const perp1 = new THREE.Vector3();
const perp2 = new THREE.Vector3();
const tmp = new THREE.Vector3();
const rel = new THREE.Vector3();
const dummyHead = new THREE.Object3D();
const DOWN = new THREE.Vector3(0, -1, 0);

function influence(x, y, z) {
  rel.set(x - mouth.x, y - mouth.y, z - mouth.z);
  const proj = rel.dot(streamDir);
  if (proj <= 0.2) return 0;
  tmp.copy(streamDir).multiplyScalar(proj);
  const radial = Math.sqrt(Math.max(0, rel.lengthSq() - tmp.lengthSq()));
  const coneR = 0.45 + proj * CONE_SPREAD;
  const w = Math.max(0, 1 - radial / coneR);
  return (w * w) / (1 + proj * 0.1);
}

// --- Frame loop --------------------------------------------------------------------------------------
let last = 0;
renderer.setAnimationLoop((timeMs) => {
  const elapsed = timeMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (timeMs - last) / 1000));
  last = timeMs;

  // Fan head chases the pointer; the mouth and stream direction follow.
  aim.lerp(aimTarget, 1 - Math.exp(-dt * SLEW));
  headGroup.getWorldPosition(mouth);
  dummyHead.position.copy(mouth);
  dummyHead.lookAt(aim);
  headGroup.quaternion.slerp(dummyHead.quaternion, 1 - Math.exp(-dt * SLEW));
  headGroup.getWorldPosition(mouth);
  headGroup.getWorldDirection(streamDir);
  mouth.addScaledVector(streamDir, 0.8);
  perp1.set(-streamDir.y, streamDir.x, 0).normalize();
  perp2.crossVectors(streamDir, perp1);

  const angleDeg = Math.round((Math.atan2(aim.y - mouth.y, aim.x - mouth.x) * 180) / Math.PI);
  readoutEl.textContent = 'AIM ' + (angleDeg >= 0 ? '+' : '−') + String(Math.abs(angleDeg)).padStart(3, '0') + '° · GUST 100%';

  blades.rotation.z = elapsed * BLADE_SPEED;

  // Core cone from the mouth toward the aim point.
  const len = Math.min(10, mouth.distanceTo(aim) + 2.2);
  streamCone.position.copy(mouth);
  streamCone.quaternion.setFromUnitVectors(DOWN, streamDir);
  streamCone.scale.set(0.34 + len * 0.16, len, 0.34 + len * 0.16);
  coneMat.opacity = 0.085 + 0.025 * Math.sin(elapsed * 7);

  // Plume: pure function of the clock and the current direction.
  for (let i = 0; i < PLUME; i++) {
    const life = 1.0 + (i % 5) * 0.14;
    const age = (elapsed * 0.62 + plumeSeed[i * 3]) % life;
    const d = age * plumeSeed[i * 3 + 2];
    const spread = 0.06 + d * 0.11;
    plumePos[i * 3] = mouth.x + streamDir.x * d + perp1.x * Math.sin(elapsed * 3.1 + plumeSeed[i * 3 + 1]) * spread + perp2.x * Math.cos(elapsed * 2.3 + plumeSeed[i * 3 + 1] * 1.7) * spread;
    const py = mouth.y + streamDir.y * d - d * d * 0.012 + perp1.y * Math.sin(elapsed * 3.1 + plumeSeed[i * 3 + 1]) * spread;
    // A downward aim deflects off the desk and skims its surface instead of diving through it.
    plumePos[i * 3 + 1] = Math.max(py, DESK_TOP + 0.07);
    plumePos[i * 3 + 2] = mouth.z + streamDir.z * d + perp2.z * Math.cos(elapsed * 2.3 + plumeSeed[i * 3 + 1] * 1.7) * spread;
  }
  plumeGeo.attributes.position.needsUpdate = true;

  // Curtain lattice: pinned top rows, stream push, gravity, springs, neighbour smoothing.
  const steps = 2;
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < curtainRows * curtainCols; i++) {
      const row = Math.floor(i / curtainCols);
      const i3 = i * 3;
      if (row < 2) {
        off[i3] = off[i3 + 1] = off[i3 + 2] = 0;
        offVel[i3] = offVel[i3 + 1] = offVel[i3 + 2] = 0;
        continue;
      }
      const wx = CURTAIN_POS.x + rest[i3] + off[i3];
      const wy = CURTAIN_POS.y + rest[i3 + 1] + off[i3 + 1];
      const wz = CURTAIN_POS.z + rest[i3 + 2] + off[i3 + 2];
      const f = influence(wx, wy, wz) * STREAM_FORCE;
      offVel[i3] += (streamDir.x * f + Math.sin(elapsed * 3.4 + wy * 2.1) * 0.35) * h;
      offVel[i3 + 1] += (streamDir.y * f - 3.4) * h;
      offVel[i3 + 2] += (streamDir.z * f + Math.cos(elapsed * 2.7 + wx * 1.7) * 0.3) * h;
      offVel[i3] -= off[i3] * 16 * h;
      offVel[i3 + 1] -= off[i3 + 1] * 16 * h;
      offVel[i3 + 2] -= off[i3 + 2] * 16 * h;
      const damp = Math.exp(-h * 2.4);
      offVel[i3] *= damp;
      offVel[i3 + 1] *= damp;
      offVel[i3 + 2] *= damp;
      off[i3] += offVel[i3] * h;
      off[i3 + 1] += offVel[i3 + 1] * h;
      off[i3 + 2] += offVel[i3 + 2] * h;
    }
    for (let i = 0; i < curtainRows * curtainCols; i++) {
      const row = Math.floor(i / curtainCols);
      const col = i % curtainCols;
      if (row < 2) continue;
      const i3 = i * 3;
      let left = i3;
      let right = i3;
      if (col > 0) left = i3 - 3;
      if (col < curtainCols - 1) right = i3 + 3;
      const up = i3 - curtainCols * 3;
      off[i3] = off[i3] * 0.78 + (off[left] + off[right] + off[up]) * 0.0733;
      off[i3 + 2] = off[i3 + 2] * 0.78 + (off[left + 2] + off[right + 2] + off[up + 2]) * 0.0733;
    }
  }
  const attr = curtainGeo.attributes.position;
  for (let i = 0; i < rest.length; i++) attr.array[i] = rest[i] + off[i];
  attr.needsUpdate = true;
  curtainGeo.computeVertexNormals();

  // Papers: spring between home and a blown target, with spin while the stream holds them.
  papers.forEach((paper) => {
    const f = Math.min(1, influence(paper.rest.x, paper.rest.y, paper.rest.z) * PAPER_GAIN);
    tmp.copy(streamDir).setY(0).normalize().multiplyScalar(2.4);
    paper.blown.copy(paper.home).add(tmp);
    paper.blown.y = DESK_TOP + 0.012 + f * 1.5;
    paper.rest.lerp(f > 0.04 ? paper.blown : paper.home, 1 - Math.exp(-dt * 4.2));
    paper.mesh.position.copy(paper.rest);
    paper.spinV += (f * 9 - paper.spinV) * Math.min(1, dt * 5);
    paper.spin += paper.spinV * dt;
    paper.mesh.rotation.set(-Math.PI / 2 + f * (0.45 + 0.2 * Math.sin(elapsed * 6 + paper.phase)), 0, paper.spin);
  });

  // Dust drifts, and is pushed where the stream reaches.
  const dustAttr = dustGeo.attributes.position;
  for (let i = 0; i < DUST_COUNT; i++) {
    const i3 = i * 3;
    const bx = dustBase[i3] + Math.sin(elapsed * 0.3 + dustSeed[i]) * 0.4;
    const by = dustBase[i3 + 1] + Math.sin(elapsed * 0.22 + dustSeed[i] * 2) * 0.3;
    const bz = dustBase[i3 + 2] + Math.cos(elapsed * 0.26 + dustSeed[i]) * 0.4;
    const f = influence(bx, by, bz) * 2.2;
    dustAttr.array[i3] = bx + streamDir.x * f;
    dustAttr.array[i3 + 1] = Math.max(by + streamDir.y * f + Math.sin(elapsed * 0.4 + i) * 0.1, -1.55);
    dustAttr.array[i3 + 2] = bz + streamDir.z * f;
  }
  dustAttr.needsUpdate = true;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
