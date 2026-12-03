/**
 * Meteor shower. Meteors spawn on a slab of sky, streak diagonally with a brightening-then
 * flaring head, and leave two fading traces: a short hot trail of recent head positions, and
 * a lingering smoke of slow puffs that drift, grow and dissolve after the meteor is gone.
 * Twinkling stars and a ridge silhouette finish the scene; the canvas stays transparent so
 * the CSS sky gradient shows through.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const POOL = 14; // concurrent meteor slots
const TRAIL = 22; // recorded head positions per meteor trail
const SPAWN_EVERY = [0.25, 0.7]; // seconds between meteors
const SPEED = [8, 14]; // world units per second
const DURATION = [0.8, 1.5]; // seconds aloft
const FLARE_AT = 0.72; // fraction of lifetime where the head flares up
const SMOKE_COUNT = 6000;
const SMOKE_RATE = 90; // puffs per second per burning meteor
const SMOKE_LIFE = [2.2, 3.5]; // seconds
const STAR_COUNT = 1200;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readoutActive = document.querySelector('[data-active]');

const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(DPR);
renderer.setClearColor(0x000000, 0);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 0.6, 10);
camera.lookAt(0, 2.4, -12);

function radialTexture(inner, mid) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// --- twinkling stars ---------------------------------------------------------------------------
const starPhase = new Float32Array(STAR_COUNT);
const starPos = new Float32Array(STAR_COUNT * 3);
let seed = 19;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < STAR_COUNT; i++) {
  const v = new THREE.Vector3(random() * 2 - 1, random() * 1.2 - 0.15, random() * 2 - 1)
    .normalize()
    .multiplyScalar(34 + random() * 22);
  starPos[i * 3] = v.x;
  starPos[i * 3 + 1] = Math.max(v.y, -2 + random() * 4);
  starPos[i * 3 + 2] = v.z - 10;
  starPhase[i] = random();
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
const starMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute float aPhase;
    uniform float uTime;
    varying float vA;
    void main() {
      vA = 0.5 + 0.5 * sin(uTime * (0.5 + fract(aPhase * 7.31) * 1.6) + aPhase * 40.0);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = (1.1 + fract(aPhase * 3.17) * 2.3) * (300.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float m = smoothstep(0.5, 0.08, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(vec3(0.78, 0.84, 0.95), m * (0.35 + 0.6 * vA));
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const stars = new THREE.Points(starGeo, starMat);
stars.frustumCulled = false;
scene.add(stars);

// --- meteors ------------------------------------------------------------------------------------
const meteors = [];
for (let i = 0; i < POOL; i++) {
  meteors.push({
    active: false,
    t0: 0,
    dur: 1,
    pos: new THREE.Vector3(),
    dir: new THREE.Vector3(),
    speed: 10,
    trail: new Float32Array(TRAIL * 3),
    trailCount: 0,
    smokeAcc: 0,
  });
}

const headGeo = new THREE.BufferGeometry();
const headPos = new Float32Array(POOL * 3);
const headSize = new Float32Array(POOL);
const headAlpha = new Float32Array(POOL);
const headColor = new Float32Array(POOL * 3);
headGeo.setAttribute('position', new THREE.BufferAttribute(headPos, 3).setUsage(THREE.DynamicDrawUsage));
headGeo.setAttribute('aSize', new THREE.BufferAttribute(headSize, 1).setUsage(THREE.DynamicDrawUsage));
headGeo.setAttribute('aAlpha', new THREE.BufferAttribute(headAlpha, 1).setUsage(THREE.DynamicDrawUsage));
headGeo.setAttribute('aColor', new THREE.BufferAttribute(headColor, 3).setUsage(THREE.DynamicDrawUsage));
const headMat = new THREE.ShaderMaterial({
  uniforms: { uMap: { value: radialTexture('rgba(255,255,255,1)', 'rgba(255,200,140,0.5)') } },
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aAlpha;
    attribute vec3 aColor;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vAlpha = aAlpha;
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (360.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
      if (a < 0.004) discard;
      gl_FragColor = vec4(vColor, a);
      #include <colorspace_fragment>
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const heads = new THREE.Points(headGeo, headMat);
heads.frustumCulled = false;
scene.add(heads);

const TRAIL_SEGS = POOL * (TRAIL - 1);
const trailGeo = new THREE.BufferGeometry();
const trailPosArr = new Float32Array(TRAIL_SEGS * 2 * 3);
const trailColArr = new Float32Array(TRAIL_SEGS * 2 * 3);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPosArr, 3).setUsage(THREE.DynamicDrawUsage));
trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColArr, 3).setUsage(THREE.DynamicDrawUsage));
const trails = new THREE.LineSegments(
  trailGeo,
  new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
);
trails.frustumCulled = false;
scene.add(trails);

// --- smoke ---------------------------------------------------------------------------------------
const smokeGeo = new THREE.BufferGeometry();
const smokePos = new Float32Array(SMOKE_COUNT * 3);
const smokeSize = new Float32Array(SMOKE_COUNT);
const smokeAlpha = new Float32Array(SMOKE_COUNT);
const smokeColor = new Float32Array(SMOKE_COUNT * 3);
const smokeVel = new Float32Array(SMOKE_COUNT * 3);
const smokeAge = new Float32Array(SMOKE_COUNT).fill(1e9);
const smokeLife = new Float32Array(SMOKE_COUNT).fill(1);
for (let i = 0; i < SMOKE_COUNT; i++) smokePos[i * 3 + 1] = -999;
smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3).setUsage(THREE.DynamicDrawUsage));
smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(smokeSize, 1).setUsage(THREE.DynamicDrawUsage));
smokeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(smokeAlpha, 1).setUsage(THREE.DynamicDrawUsage));
smokeGeo.setAttribute('aColor', new THREE.BufferAttribute(smokeColor, 3).setUsage(THREE.DynamicDrawUsage));
const smokeMat = new THREE.ShaderMaterial({
  uniforms: { uMap: { value: radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0.28)') } },
  vertexShader: /* glsl */ `
    attribute float aSize;
    attribute float aAlpha;
    attribute vec3 aColor;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      vAlpha = aAlpha;
      vColor = aColor;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * (360.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    varying float vAlpha;
    varying vec3 vColor;
    void main() {
      float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
      if (a < 0.004) discard;
      gl_FragColor = vec4(vColor, a);
      #include <colorspace_fragment>
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const smoke = new THREE.Points(smokeGeo, smokeMat);
smoke.frustumCulled = false;
scene.add(smoke);
let smokeCursor = 0;

function headEnvelope(u) {
  let env;
  if (u < 0.06) env = u / 0.06;
  else if (u < FLARE_AT) env = 1;
  else env = Math.max(0, 1 - (u - FLARE_AT) / (1 - FLARE_AT));
  return env * (1 + 1.1 * Math.exp(-(((u - FLARE_AT) / 0.05) ** 2)));
}

function spawnMeteor(t) {
  const m = meteors.find((slot) => !slot.active);
  if (!m) return;
  const side = random() < 0.5 ? -1 : 1;
  const slope = 0.32 + random() * 0.36; // 18-38 degrees below horizontal
  const runX = Math.cos(Math.asin(slope));
  m.dir.set(runX * side, -slope, 0).normalize();
  m.pos.set(
    -side * (3 + random() * 8),
    3.2 + random() * 5.2,
    -6 - random() * 8
  );
  m.speed = SPEED[0] + random() * (SPEED[1] - SPEED[0]);
  m.dur = DURATION[0] + random() * (DURATION[1] - DURATION[0]);
  m.t0 = t;
  m.trailCount = 0;
  m.smokeAcc = 0;
  m.active = true;
}

function writeTrail(meteorIndex, env) {
  const m = meteors[meteorIndex];
  const n = m.trailCount;
  if (n < 2) return 0;
  let segs = 0;
  for (let i = 0; i < n - 1; i++) {
    const slot = meteorIndex * (TRAIL - 1) + i;
    if (slot >= TRAIL_SEGS) break;
    const f = i / (n - 1); // 0 = newest, 1 = oldest
    const fade = env * (1 - f);
    if (fade <= 0.01) continue;
    const a = i * 3;
    const b = (i + 1) * 3;
    const o = slot * 6;
    trailPosArr[o] = m.trail[a];
    trailPosArr[o + 1] = m.trail[a + 1];
    trailPosArr[o + 2] = m.trail[a + 2];
    trailPosArr[o + 3] = m.trail[b];
    trailPosArr[o + 4] = m.trail[b + 1];
    trailPosArr[o + 5] = m.trail[b + 2];
    const rHot = 1.0, gHot = 0.92, bHot = 0.78;
    const rCold = 0.62, gCold = 0.26, bCold = 0.1;
    const mixv = 1 - f;
    const vr = (rCold + (rHot - rCold) * mixv) * fade;
    const vg = (gCold + (gHot - gCold) * mixv) * fade;
    const vb = (bCold + (bHot - bCold) * mixv) * fade;
    trailColArr[o] = vr; trailColArr[o + 1] = vg; trailColArr[o + 2] = vb;
    trailColArr[o + 3] = vr * 0.7; trailColArr[o + 4] = vg * 0.7; trailColArr[o + 5] = vb * 0.7;
    segs++;
  }
  return segs;
}

function spawnSmoke(m, env) {
  const i = smokeCursor;
  smokeCursor = (smokeCursor + 1) % SMOKE_COUNT;
  smokePos[i * 3] = m.pos.x + (random() * 2 - 1) * 0.08;
  smokePos[i * 3 + 1] = m.pos.y + (random() * 2 - 1) * 0.08;
  smokePos[i * 3 + 2] = m.pos.z + (random() * 2 - 1) * 0.08;
  smokeVel[i * 3] = m.dir.x * 0.12 + (random() * 2 - 1) * 0.1;
  smokeVel[i * 3 + 1] = m.dir.y * 0.12 + 0.05 + (random() * 2 - 1) * 0.1;
  smokeVel[i * 3 + 2] = (random() * 2 - 1) * 0.1;
  smokeAge[i] = 0;
  smokeLife[i] = SMOKE_LIFE[0] + random() * (SMOKE_LIFE[1] - SMOKE_LIFE[0]);
  const glow = 0.25 + env * 0.55;
  smokeColor[i * 3] = 0.44 * glow;
  smokeColor[i * 3 + 1] = 0.42 * glow;
  smokeColor[i * 3 + 2] = 0.42 * glow;
}

let spawnTimer = 0.4;
const clock = new THREE.Clock();

function frame() {
  const rawDt = Math.min(clock.getDelta(), 0.3);
  const steps = Math.max(1, Math.ceil(rawDt / 0.05));
  const sub = rawDt / steps;
  const t = clock.getElapsedTime();
  starMat.uniforms.uTime.value = t;

  // spawn
  spawnTimer -= rawDt;
  if (spawnTimer <= 0) {
    spawnMeteor(t);
    spawnTimer = SPAWN_EVERY[0] + random() * (SPAWN_EVERY[1] - SPAWN_EVERY[0]);
  }

  // meteors
  trailPosArr.fill(0);
  let live = 0;
  meteors.forEach((m, mi) => {
    if (!m.active) {
      headAlpha[mi] = 0;
      return;
    }
    const age = t - m.t0;
    const u = age / m.dur;
    if (u >= 1 || m.pos.y < 0.2) {
      m.active = false;
      headAlpha[mi] = 0;
      return;
    }
    live++;
    // advance in wall-clock sub-steps so slow renderers still cover the right distance
    for (let k = 0; k < steps; k++) m.pos.addScaledVector(m.dir, m.speed * sub);
    // record the head into the trail ring buffer
    if (m.trailCount < TRAIL) {
      m.trail.set([m.pos.x, m.pos.y, m.pos.z], m.trailCount * 3);
      m.trailCount++;
    } else {
      m.trail.copyWithin(0, 3);
      m.trail.set([m.pos.x, m.pos.y, m.pos.z], (TRAIL - 1) * 3);
    }
    const env = headEnvelope(u);
    headPos[mi * 3] = m.pos.x;
    headPos[mi * 3 + 1] = m.pos.y;
    headPos[mi * 3 + 2] = m.pos.z;
    headSize[mi] = 0.42 + env * 0.4;
    headAlpha[mi] = Math.min(1, env);
    headColor[mi * 3] = 1.0;
    headColor[mi * 3 + 1] = 0.72 + env * 0.2;
    headColor[mi * 3 + 2] = 0.42 + env * 0.4;
    m.smokeAcc += SMOKE_RATE * rawDt * Math.min(1, env + 0.3);
    while (m.smokeAcc >= 1) {
      m.smokeAcc -= 1;
      spawnSmoke(m, env);
    }
    writeTrail(mi, Math.min(1, env + 0.25));
  });
  headGeo.getAttribute('position').needsUpdate = true;
  headGeo.getAttribute('aSize').needsUpdate = true;
  headGeo.getAttribute('aAlpha').needsUpdate = true;
  headGeo.getAttribute('aColor').needsUpdate = true;
  trailGeo.getAttribute('position').needsUpdate = true;
  trailGeo.getAttribute('color').needsUpdate = true;

  // smoke
  for (let i = 0; i < SMOKE_COUNT; i++) {
    if (smokeAge[i] >= smokeLife[i]) {
      if (smokeAlpha[i] !== 0) smokeAlpha[i] = 0;
      continue;
    }
    smokeAge[i] += sub;
    const u = smokeAge[i] / smokeLife[i];
    if (u >= 1) {
      smokeAlpha[i] = 0;
      continue;
    }
    const damp = 1 - 0.6 * sub;
    smokeVel[i * 3] *= damp;
    smokeVel[i * 3 + 1] *= damp;
    smokeVel[i * 3 + 2] *= damp;
    smokePos[i * 3] += smokeVel[i * 3] * sub;
    smokePos[i * 3 + 1] += smokeVel[i * 3 + 1] * sub;
    smokePos[i * 3 + 2] += smokeVel[i * 3 + 2] * sub;
    smokeAlpha[i] = 0.5 * Math.min(1, smokeAge[i] / 0.15) * (1 - u);
    smokeSize[i] = 0.14 + u * 0.6;
  }
  smokeGeo.getAttribute('position').needsUpdate = true;
  smokeGeo.getAttribute('aSize').needsUpdate = true;
  smokeGeo.getAttribute('aAlpha').needsUpdate = true;
  smokeGeo.getAttribute('aColor').needsUpdate = true;

  renderer.render(scene, camera);
  readoutActive.textContent = String(live).padStart(2, '0');
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.render(scene, camera); // one synchronous frame before the loop starts
requestAnimationFrame(frame);
