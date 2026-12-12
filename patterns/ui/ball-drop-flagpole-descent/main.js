/**
 * New Year ball drop. A geodesic sphere of glowing panels holds at the top of a flagpole,
 * then descends through a compressed ten-second countdown; at zero it seats in its socket with
 * a bounce, flashes,
 * and bursts into a cloud of sparkles that keeps twinkling over the lit sphere. The whole
 * choreography — descent, countdown numerals, burst — is computed from one clock each frame.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DESCENT = 2.5; // seconds from the top of the pole to the socket
const HOLD = 1.4; // seconds the ball waits at the top before it starts down
const TICK = 0.25; // seconds per countdown numeral (ten ticks compressed)
const TOP_Y = 8.3; // ball centre height at the top of the pole
const SEAT_Y = 1.66; // ball centre height when seated in the socket
const BALL_R = 1.35; // radius of the geodesic sphere
const BURST = 3200; // sparkle particles in the zero-hour burst
const TWINKLE = 1400; // lingering twinkles around the seated ball
const PIXEL_RATIO = 1.5;
// ----------------------------------------------------------------------------------------------

const stageEl = document.querySelector('[data-stage]');
const countEl = document.querySelector('[data-count]');
const labelEl = document.querySelector('[data-countlabel]');
const altEl = document.querySelector('[data-alt]');
const flashEl = document.querySelector('[data-flash]');

const renderer = new THREE.WebGLRenderer({ canvas: stageEl, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, PIXEL_RATIO));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04060e');
scene.fog = new THREE.FogExp2(0x04060e, 0.017);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(3.4, 3.3, 12.6);

scene.add(new THREE.AmbientLight(0x2a3550, 1.1));
const key = new THREE.DirectionalLight(0x9db8ee, 0.55);
key.position.set(6, 12, 8);
scene.add(key);

// Round, deterministic pseudo-random.
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Soft round sprite used by the glow and every sparkle.
const disc = document.createElement('canvas');
disc.width = disc.height = 64;
const dctx = disc.getContext('2d');
const grad = dctx.createRadialGradient(32, 32, 0, 32, 32, 32);
grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.55)');
grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
dctx.fillStyle = grad;
dctx.fillRect(0, 0, 64, 64);
const spriteTex = new THREE.CanvasTexture(disc);

// --- Rooftop, pole, socket --------------------------------------------------------------------
const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f38, metalness: 0.7, roughness: 0.4 });
const darkStone = new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.85 });

const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 9.2, 12), steel);
pole.position.y = 4.95;
scene.add(pole);

const platform = new THREE.Mesh(new THREE.BoxGeometry(7, 0.5, 7), darkStone);
platform.position.y = -0.25;
scene.add(platform);

const pedestal = new THREE.Mesh(new THREE.BoxGeometry(5.2, 8, 5.2), new THREE.MeshBasicMaterial({ color: 0x0a1120 }));
pedestal.position.y = -4.5;
scene.add(pedestal);

const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.58, 0.36, 20), steel);
socket.position.y = 0.18;
scene.add(socket);

const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff6a4a, transparent: true, opacity: 0.9 });
const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), beaconMat);
beacon.position.y = 9.62;
scene.add(beacon);

// --- The ball: geodesic panels, edges, vertex nodes, inner light, halo ------------------------
const ball = new THREE.Group();
scene.add(ball);

const icoGeo = new THREE.IcosahedronGeometry(BALL_R, 1);
const ballMat = new THREE.MeshStandardMaterial({
  color: 0x16324e,
  emissive: 0x9fd8ff,
  emissiveIntensity: 0.25,
  flatShading: true,
  roughness: 0.35,
  metalness: 0.2,
});
ball.add(new THREE.Mesh(icoGeo, ballMat));

const edgeMat = new THREE.LineBasicMaterial({ color: 0xd9f1ff, transparent: true, opacity: 0.35 });
ball.add(new THREE.LineSegments(new THREE.EdgesGeometry(icoGeo), edgeMat));

const nodeMat = new THREE.MeshBasicMaterial({ color: 0x6f89a8 });
const nodePos = [];
const seen = new Set();
const posAttr = icoGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i);
  const y = posAttr.getY(i);
  const z = posAttr.getZ(i);
  const keyStr = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
  if (seen.has(keyStr)) continue;
  seen.add(keyStr);
  nodePos.push([x, y, z]);
}
const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 8), nodeMat, nodePos.length);
const dummy = new THREE.Object3D();
nodePos.forEach(([x, y, z], i) => {
  dummy.position.set(x, y, z);
  dummy.scale.setScalar(1);
  dummy.updateMatrix();
  nodes.setMatrixAt(i, dummy.matrix);
});
ball.add(nodes);

const ballLight = new THREE.PointLight(0xaee2ff, 0.4, 34, 2);
ball.add(ballLight);

const glowMat = new THREE.SpriteMaterial({
  map: spriteTex,
  color: 0x9fd8ff,
  transparent: true,
  opacity: 0.12,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const glowSprite = new THREE.Sprite(glowMat);
glowSprite.scale.set(7.5, 7.5, 1);
ball.add(glowSprite);

const NODE_DIM = new THREE.Color(0x6f89a8);
const NODE_LIT = new THREE.Color(0xffe6b0);

// --- City, windows, stars, beams --------------------------------------------------------------
const cityMat = new THREE.MeshBasicMaterial({ color: 0x0a1120 });
const cityMat2 = new THREE.MeshBasicMaterial({ color: 0x0d1526 });
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
for (let i = 0; i < 55; i++) {
  const bx = (random() * 2 - 1) * 36;
  const bz = -8 - random() * 30;
  if (Math.abs(bx) < 4.5 && bz > -14) continue;
  const bw = 1.8 + random() * 3.4;
  const bh = 2 + random() * 7;
  const block = new THREE.Mesh(boxGeo, random() > 0.5 ? cityMat : cityMat2);
  block.scale.set(bw, bh, bw * (0.7 + random() * 0.6));
  block.position.set(bx, -6 + bh / 2, bz);
  scene.add(block);
}

const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshBasicMaterial({ color: 0x04060c }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -6.05;
scene.add(ground);

// Lit windows: warm points clustered on the building band.
const WIN = 700;
const winPos = new Float32Array(WIN * 3);
const winCol = new Float32Array(WIN * 3);
const warm = [new THREE.Color(0xffd9a0), new THREE.Color(0xfff3d0), new THREE.Color(0x9fd0ff)];
for (let i = 0; i < WIN; i++) {
  winPos[i * 3] = (random() * 2 - 1) * 36;
  winPos[i * 3 + 1] = -5 + random() * 11;
  winPos[i * 3 + 2] = -6.5 - random() * 31;
  const c = warm[Math.floor(random() * warm.length)];
  winCol[i * 3] = c.r;
  winCol[i * 3 + 1] = c.g;
  winCol[i * 3 + 2] = c.b;
}
const winGeo = new THREE.BufferGeometry();
winGeo.setAttribute('position', new THREE.BufferAttribute(winPos, 3));
winGeo.setAttribute('color', new THREE.BufferAttribute(winCol, 3));
const winMat = new THREE.PointsMaterial({
  size: 2.1,
  sizeAttenuation: false,
  vertexColors: true,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
});
scene.add(new THREE.Points(winGeo, winMat));

// Stars.
const STARS = 420;
const starPos = new Float32Array(STARS * 3);
for (let i = 0; i < STARS; i++) {
  const angle = random() * Math.PI * 2;
  const r = 55 + random() * 45;
  const y = 6 + random() * 55;
  starPos[i * 3] = Math.cos(angle) * r;
  starPos[i * 3 + 1] = y;
  starPos[i * 3 + 2] = Math.sin(angle) * r - 20;
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  size: 1.3,
  sizeAttenuation: false,
  color: 0xcfe0ff,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
scene.add(new THREE.Points(starGeo, starMat));

// Searchlight beams sweeping the sky.
function makeBeam(tilt) {
  const geo = new THREE.ConeGeometry(1.15, 17, 20, 1, true);
  geo.translate(0, -8.5, 0);
  geo.rotateX(Math.PI);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xbfd8ff,
    transparent: true,
    opacity: 0.07,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(geo, mat);
  beam.rotation.z = tilt;
  const pivot = new THREE.Group();
  pivot.add(beam);
  pivot.position.set(0, -5.5, -10);
  scene.add(pivot);
  return pivot;
}
const beamA = makeBeam(0.35);
const beamB = makeBeam(-0.3);

// --- Sparkles: the zero-hour burst and the lingering twinkle ----------------------------------
const origin = new THREE.Vector3(0, SEAT_Y, 0);
const burstDir = new Float32Array(BURST * 3);
const burstSpeed = new Float32Array(BURST);
const burstDroop = new Float32Array(BURST);
const burstPos = new Float32Array(BURST * 3);
for (let i = 0; i < BURST; i++) {
  const u = random() * 2 - 1;
  const phi = random() * Math.PI * 2;
  const sq = Math.sqrt(Math.max(0, 1 - u * u));
  burstDir[i * 3] = sq * Math.cos(phi);
  burstDir[i * 3 + 1] = u;
  burstDir[i * 3 + 2] = sq * Math.sin(phi);
  burstSpeed[i] = 0.6 + Math.pow(random(), 2) * 1.9;
  burstDroop[i] = random();
}
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
const burstMat = new THREE.PointsMaterial({
  size: 0.16,
  map: spriteTex,
  color: 0xfff2c4,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const burst = new THREE.Points(burstGeo, burstMat);
burst.visible = false;
scene.add(burst);

function makeTwinkle(count, inner, span, tint) {
  const p = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = random() * 2 - 1;
    const phi = random() * Math.PI * 2;
    const sq = Math.sqrt(Math.max(0, 1 - u * u));
    const r = inner + random() * span;
    p[i * 3] = origin.x + sq * Math.cos(phi) * r;
    p[i * 3 + 1] = origin.y + u * r * 0.8;
    p[i * 3 + 2] = origin.z + sq * Math.sin(phi) * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({
    size: 0.14,
    map: spriteTex,
    color: tint,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const pts = new THREE.Points(g, m);
  pts.visible = false;
  scene.add(pts);
  return pts;
}
const twinkleA = makeTwinkle(TWINKLE / 2, 1.6, 3.0, 0xffe9b8);
const twinkleB = makeTwinkle(TWINKLE / 2, 2.1, 2.6, 0xcfe6ff);

// --- The clock -------------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const flashShown = { done: false };
let lastCount = null;

function updateHud(d, y) {
  let text;
  let label;
  if (d < DESCENT) {
    const n = Math.max(1, Math.ceil((DESCENT - d) / TICK));
    text = String(Math.min(10, n)).padStart(2, '0');
    label = 'Final countdown';
  } else {
    text = '2027';
    label = 'Happy new year';
  }
  if (text !== lastCount) {
    lastCount = text;
    countEl.textContent = text;
    labelEl.textContent = label;
    countEl.animate(
      [{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }],
      { duration: 200, easing: 'ease-out' }
    );
  }
  const alt = Math.max(0, y - SEAT_Y);
  altEl.textContent = d < DESCENT ? `ALT ${alt.toFixed(2)} m` : 'SEATED · 0.00 m';
}

function update(t) {
  const d = Math.max(0, t - HOLD); // descent clock: frozen while the ball holds at the top
  const p = clamp01(d / DESCENT);
  const ps = p * p * (3 - 2 * p);
  const dt = t - (HOLD + DESCENT);

  let y = TOP_Y + (SEAT_Y - TOP_Y) * ps;
  if (dt > 0) y = SEAT_Y - 0.12 * Math.exp(-dt * 7) * Math.abs(Math.sin(dt * 16));
  ball.position.y = y;
  const seated = dt > 0;
  ball.scale.y = seated ? 1 - 0.1 * Math.exp(-dt * 9) : 1;
  ball.scale.x = ball.scale.z = seated ? 1 + 0.05 * Math.exp(-dt * 9) : 1;

  const glow = seated ? 1 : ps;
  ballMat.emissiveIntensity = seated
    ? 1.9 + 1.5 * Math.exp(-dt * 2.2) + 0.16 * Math.sin(t * 5)
    : 0.22 + 1.05 * ps;
  edgeMat.opacity = seated ? 0.95 : 0.3 + 0.6 * ps;
  nodeMat.color.copy(NODE_DIM).lerp(NODE_LIT, glow);
  ballLight.intensity = seated ? 2.6 + 4.5 * Math.exp(-dt * 2.6) : 0.35 + 2.2 * ps;
  glowMat.opacity = seated ? 0.5 + 0.12 * Math.sin(t * 5) : 0.1 + 0.45 * ps;

  if (seated && !flashShown.done) {
    flashShown.done = true;
    flashEl.animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
  }

  // Burst positions and fade.
  const age = Math.max(0, dt);
  if (dt > 0 && age < 3.4) {
    const e = 1 - Math.exp(-age * 1.9);
    for (let i = 0; i < BURST; i++) {
      const r = (0.3 + burstSpeed[i]) * e * 6.2;
      burstPos[i * 3] = origin.x + burstDir[i * 3] * r;
      burstPos[i * 3 + 1] = origin.y + burstDir[i * 3 + 1] * r * 0.85 - 0.4 * age * age * burstDroop[i];
      burstPos[i * 3 + 2] = origin.z + burstDir[i * 3 + 2] * r;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burst.visible = true;
    burstMat.opacity = Math.max(0, 1 - age / 3.2);
  } else {
    burst.visible = false;
  }

  const twBase = clamp01((age - 0.15) / 0.8);
  twinkleA.visible = twinkleB.visible = twBase > 0;
  twinkleA.rotation.y = t * 0.12;
  twinkleB.rotation.y = -t * 0.09 + 1.4;
  twinkleA.material.opacity = twBase * (0.42 + 0.34 * Math.sin(t * 4.6));
  twinkleB.material.opacity = twBase * (0.42 + 0.34 * Math.sin(t * 4.6 + 2.1));

  winMat.opacity = Math.min(
    1,
    (0.52 + 0.15 * Math.sin(t * 5.7) + 0.12 * Math.sin(t * 2.3)) * (seated ? 1.3 : 1)
  );
  beaconMat.opacity = 0.55 + 0.4 * Math.sin(t * 3);
  beamA.rotation.y = t * 0.42;
  beamB.rotation.y = -t * 0.31 + 2.4;

  const lookY = 7.0 - 5.1 * ps;
  camera.position.set(
    3.4 + Math.sin(t * 0.28) * 0.35,
    3.3 + Math.sin(t * 0.4) * 0.15,
    12.6
  );
  camera.lookAt(0, lookY, 0);

  updateHud(d, y);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let t0 = Infinity;
function frame(now) {
  const t = (now - t0) / 1000;
  update(t);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

const fontsReady = Promise.race([
  document.fonts.ready,
  new Promise((resolve) => setTimeout(resolve, 1600)),
]);
fontsReady.then(() => {
  t0 = performance.now();
  update(0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
});
