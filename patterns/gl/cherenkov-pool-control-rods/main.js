/**
 * Cherenkov pool SCRAM. The click starts a wall-clock scram clock; rod positions, the
 * per-channel flare streaks, the cobalt glow and the readouts are all read off the time
 * since that click, so the pass always takes the same 1.3 seconds.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const ROD_FALL = 0.85;    // seconds a rod takes to seat once its clock starts
const ROD_STAGGER = 0.3;  // seconds of stagger spread across the rod grid
const POWER_FALL = [0.5, 1.3]; // window over which reactor power collapses
const GLOW_FLOOR = 0.055; // fraction of the Cherenkov glow that never dies
const ROD_GRID = [6, 4];  // columns and rows of rod channels
const ROD_UP = 2.1;       // withdrawn rod center height
const ROD_DOWN = -0.7;    // seated rod center height
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const powerEl = document.querySelector('[data-power]');
const rodsEl = document.querySelector('[data-rods]');
const statusEl = document.querySelector('[data-status]');
const button = document.querySelector('.scram-btn');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070a0d');
scene.fog = new THREE.Fog('#070a0d', 30, 92);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 160);
camera.position.set(9.5, 6.8, 11.5);
const CAM_LOOK = new THREE.Vector3(0, -1.4, 0);

scene.add(new THREE.HemisphereLight(0x26313a, 0x0a0c0e, 0.32));
const workA = new THREE.SpotLight(0xffd9a0, 1800, 70, 0.55, 0.7, 2);
workA.position.set(7, 9, 8);
workA.target.position.set(0, -1, 0);
scene.add(workA, workA.target);
const workB = new THREE.SpotLight(0xbcc8d8, 900, 70, 0.6, 0.8, 2);
workB.position.set(-8, 8, 9);
workB.target.position.set(0, -1, 0);
scene.add(workB, workB.target);
const poolLight = new THREE.PointLight(0x35c8ff, 400, 30, 2);
poolLight.position.set(0, -1.2, 0);
scene.add(poolLight);
const scramLight = new THREE.PointLight(0xff2a1a, 0, 16, 2);
scramLight.position.set(5.6, 2.4, -3.9);
scene.add(scramLight);

// --- hangar shell -------------------------------------------------------------------------------
const wallMat = new THREE.MeshStandardMaterial({ color: 0x12161b, roughness: 1 });
const backWall = new THREE.Mesh(new THREE.PlaneGeometry(46, 18), wallMat);
backWall.position.set(0, 8, -13);
scene.add(backWall);
const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(34, 18), wallMat);
sideWall.rotation.y = Math.PI / 2;
sideWall.position.set(-16, 8, 0);
scene.add(sideWall);
const crane = new THREE.Mesh(
  new THREE.BoxGeometry(28, 0.55, 0.55),
  new THREE.MeshStandardMaterial({ color: 0x1e2329, roughness: 0.6, metalness: 0.5 })
);
crane.position.set(0, 8.2, -2);
scene.add(crane);
const trolley = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 0.7, 0.9),
  new THREE.MeshStandardMaterial({ color: 0x272d34, roughness: 0.5, metalness: 0.6 })
);
trolley.position.set(-3, 7.6, -2);
scene.add(trolley);
for (const x of [-13, 13]) {
  const lampHead = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.35, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x111214, emissive: 0xffe2b0, emissiveIntensity: 2.2 })
  );
  lampHead.position.set(x, 9.4, -6);
  scene.add(lampHead);
}

// --- deck with pool opening ---------------------------------------------------------------------
const deckMat = new THREE.MeshStandardMaterial({ color: 0x23282e, roughness: 0.9 });
[[0, -0.15, 6.75, 26, 0.3, 6.5], [0, -0.15, -6.75, 26, 0.3, 6.5], [-7.75, -0.15, 0, 10.5, 0.3, 7], [7.75, -0.15, 0, 10.5, 0.3, 7]]
  .forEach(([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), deckMat);
    m.position.set(x, y, z);
    scene.add(m);
  });
const stripeMat = new THREE.MeshStandardMaterial({
  color: 0xd9a832, roughness: 0.7, emissive: 0xd9a832, emissiveIntensity: 0.3,
});
[[0, 0.02, 3.58, 10.3, 0.04, 0.16], [0, 0.02, -3.58, 10.3, 0.04, 0.16], [-5.08, 0.02, 0, 0.16, 0.04, 7], [5.08, 0.02, 0, 0.16, 0.04, 7]]
  .forEach(([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stripeMat);
    m.position.set(x, y, z);
    scene.add(m);
  });
// pool interior
const pitMat = new THREE.MeshStandardMaterial({ color: 0x10161b, roughness: 0.85 });
[[0, -1.6, -3.44, 10, 3.2, 0.16], [0, -1.6, 3.44, 10, 3.2, 0.16], [-4.94, -1.6, 0, 0.16, 3.2, 7], [4.94, -1.6, 0, 0.16, 3.2, 7]]
  .forEach(([x, y, z, w, h, d]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pitMat);
    m.position.set(x, y, z);
    scene.add(m);
  });
const pitFloor = new THREE.Mesh(new THREE.PlaneGeometry(10, 7), pitMat);
pitFloor.rotation.x = -Math.PI / 2;
pitFloor.position.y = -3.2;
scene.add(pitFloor);

// --- the core -----------------------------------------------------------------------------------
const coreMat = new THREE.MeshStandardMaterial({
  color: 0x1c2f38, roughness: 0.5, metalness: 0.3, emissive: 0x2fd8ff, emissiveIntensity: 2.2,
});
const cellX = (i) => (i % ROD_GRID[0] - (ROD_GRID[0] - 1) / 2) * 1.15;
const cellZ = (i) => (Math.floor(i / ROD_GRID[0]) - (ROD_GRID[1] - 1) / 2) * 1.15;
const coreCount = ROD_GRID[0] * ROD_GRID[1];
const core = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 1.5, 0.62), coreMat, coreCount);
const dummy = new THREE.Object3D();
for (let i = 0; i < coreCount; i++) {
  dummy.position.set(cellX(i), -2.4, cellZ(i));
  dummy.updateMatrix();
  core.setMatrixAt(i, dummy.matrix);
}
scene.add(core);

const glowMat = new THREE.MeshBasicMaterial({
  color: 0x35c8ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
});
const coreGlow = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 4.6), glowMat);
coreGlow.position.set(0, -2, 0);
scene.add(coreGlow);

// --- water surface ------------------------------------------------------------------------------
const waterUniforms = { uTime: { value: 0 }, uPower: { value: 1 } };
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(10, 7, 1, 1),
  new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uPower;
      varying vec2 vUv;
      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        float shimmer = vnoise(vUv * vec2(24.0, 17.0) + uTime * 0.35) * 0.6
          + vnoise(vUv * 44.0 - uTime * 0.55) * 0.4;
        vec3 deep = vec3(0.012, 0.085, 0.12);
        vec3 lit = vec3(0.08, 0.5, 0.85);
        vec3 col = mix(deep, lit, uPower * (0.3 + 0.7 * shimmer));
        float a = 0.52 + shimmer * 0.12 * uPower;
        gl_FragColor = vec4(col, a);
      }
    `,
  })
);
water.rotation.x = -Math.PI / 2;
water.position.y = -0.06;
scene.add(water);

// --- rods, housings, flare streaks --------------------------------------------------------------
const rodMat = new THREE.MeshStandardMaterial({ color: 0x191d22, roughness: 0.6, metalness: 0.3 });
const rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.085, 0.085, 4.6, 10), rodMat, coreCount);
const rodDelay = (i) => 0.06 + (i % ROD_GRID[0]) * (ROD_STAGGER / ROD_GRID[0]) + Math.floor(i / ROD_GRID[0]) * 0.045;
for (let i = 0; i < coreCount; i++) {
  dummy.position.set(cellX(i), ROD_UP, cellZ(i));
  dummy.updateMatrix();
  rods.setMatrixAt(i, dummy.matrix);
}
scene.add(rods);
const housingMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.5, metalness: 0.6 });
const housings = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.7, 0.42), housingMat, coreCount);
for (let i = 0; i < coreCount; i++) {
  dummy.position.set(cellX(i), 2.95, cellZ(i));
  dummy.updateMatrix();
  housings.setMatrixAt(i, dummy.matrix);
}
scene.add(housings);

// gantry rails carrying the housings
const railMat = new THREE.MeshStandardMaterial({ color: 0x272d34, roughness: 0.5, metalness: 0.6 });
for (const z of [-2.2, 2.2]) {
  const r = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.18, 0.18), railMat);
  r.position.set(0, 2.62, z);
  scene.add(r);
}
for (const x of [-4.2, 4.2]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.9, 0.22), railMat);
  leg.position.set(x, 2.95, -2.2);
  scene.add(leg);
}

// flare streaks: one additive quad per rod channel
const streakGeo = new THREE.BufferGeometry();
{
  const pos = [];
  const uvs = [];
  const delays = [];
  const idx = [];
  for (let i = 0; i < coreCount; i++) {
    const b = pos.length / 3;
    const x = cellX(i);
    const z = cellZ(i);
    const w = 0.13;
    pos.push(x - w, -2.7, z, x + w, -2.7, z, x + w, 1.0, z, x - w, 1.0, z);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    const d = rodDelay(i);
    for (let k = 0; k < 4; k++) delays.push(d);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  streakGeo.setIndex(idx);
  streakGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  streakGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  streakGeo.setAttribute('aDelay', new THREE.Float32BufferAttribute(delays, 1));
}
const streakUniforms = { uT: { value: -1 } };
const streaks = new THREE.Mesh(streakGeo, new THREE.ShaderMaterial({
  uniforms: streakUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  fog: false,
  vertexShader: /* glsl */ `
    attribute float aDelay;
    varying vec2 vUv;
    varying float vDelay;
    void main() {
      vUv = uv;
      vDelay = aDelay;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uT;
    varying vec2 vUv;
    varying float vDelay;
    void main() {
      float d = clamp((uT - vDelay) / 0.85, 0.0, 1.0);
      float streak = smoothstep(0.0, 0.18, d) * exp(-max(0.0, d - 0.3) * 4.2);
      streak *= 1.0 - smoothstep(0.72, 1.0, vUv.y);
      vec3 col = vec3(0.42, 0.85, 1.0) * streak * 2.3;
      gl_FragColor = vec4(col, streak);
    }
  `,
}));
streaks.frustumCulled = false;
scene.add(streaks);

// --- scram lamp ---------------------------------------------------------------------------------
const lampMat = new THREE.MeshStandardMaterial({
  color: 0x2a0f0c, roughness: 0.4, emissive: 0xff2a1a, emissiveIntensity: 0,
});
const lampPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), railMat);
lampPost.position.set(5.6, 1.15, -3.9);
scene.add(lampPost);
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), lampMat);
lamp.position.set(5.6, 2.42, -3.9);
scene.add(lamp);
const lampGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,60,40,0.9)');
    grad.addColorStop(1, 'rgba(180,20,10,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })(),
  blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, fog: false,
}));
lampGlow.scale.setScalar(1.6);
lampGlow.position.copy(lamp.position);
scene.add(lampGlow);

// --- the scram ----------------------------------------------------------------------------------
let scramT = null;
button.addEventListener('click', () => {
  if (scramT === null) scramT = performance.now() / 1000;
});

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
let rodsShown = 0;
let powerShown = 100;
let statusShown = '';

function renderFrame(now) {
  const time = now / 1000;
  const t = scramT === null ? -1 : time - scramT;

  let power = 1 + 0.02 * Math.sin(time * 1.7);
  if (t >= 0) {
    power = GLOW_FLOOR + (1 - GLOW_FLOOR) * (1 - smoothstep(POWER_FALL[0], POWER_FALL[1], t));
  }

  let sum = 0;
  for (let i = 0; i < coreCount; i++) {
    let d = 0;
    if (t >= 0) d = Math.min(1, Math.max(0, (t - rodDelay(i)) / ROD_FALL));
    sum += d;
    const e = d * d;
    dummy.position.set(cellX(i), ROD_UP + (ROD_DOWN - ROD_UP) * e, cellZ(i));
    dummy.updateMatrix();
    rods.setMatrixAt(i, dummy.matrix);
  }
  rods.instanceMatrix.needsUpdate = true;

  waterUniforms.uTime.value = time;
  waterUniforms.uPower.value = power;
  glowMat.opacity = 0.38 * power;
  coreMat.emissiveIntensity = 0.15 + 2.4 * power;
  poolLight.intensity = 40 + 430 * power;
  streakUniforms.uT.value = t;

  const alarm = t >= 0;
  lampMat.emissiveIntensity = alarm ? 2.4 : 0;
  lampGlow.material.opacity = alarm ? 0.75 : 0;
  scramLight.intensity = alarm ? 130 : 0;

  const rodPct = Math.round((sum / coreCount) * 100);
  const powPct = power * 100;
  if (rodPct !== rodsShown) {
    rodsShown = rodPct;
    rodsEl.textContent = `${rodPct}% IN`;
  }
  const powText = `${powPct.toFixed(1)}%`;
  if (powText !== powerShown) {
    powerShown = powText;
    powerEl.textContent = powText;
  }
  const status = alarm ? (rodPct >= 100 ? 'SUBCRITICAL' : 'SCRAM') : 'CRITICAL';
  if (status !== statusShown) {
    statusShown = status;
    statusEl.textContent = status;
    statusEl.classList.toggle('warn', alarm);
  }

  camera.lookAt(CAM_LOOK);
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(renderFrame);
renderFrame(performance.now());

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
