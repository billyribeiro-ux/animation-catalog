/**
 * A flock of paper cranes.
 *
 * The flock is a small boids simulation (separation, alignment, cohesion, a wandering
 * thermal anchor, banking on turns). Each crane is nine flat triangles in one InstancedMesh;
 * the vertex shader flaps the wings from a per-instance phase, so the whole flock is a
 * single draw call. Positions integrate with dt but the wingbeat runs on wall-clock time,
 * so the motion stays alive even at a low frame rate.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CRANES = 64;
const SPEED_MIN = 4.2;
const SPEED_MAX = 7.5;
const SEP_R = 1.5; // separation radius
const SEP_W = 2.4;
const COH_R = 6.5; // cohesion / alignment radius
const COH_W = 0.5;
const ALI_W = 0.85;
const ANCHOR_W = 0.75; // pull toward the wandering thermal
const FLAP_RATE = 7.5; // wingbeat radians per second
const BANK_FACTOR = 0.3;
const PAPER = '#faf6ec';
const TIP_COLOR = '#b3392e';
const FOG_COLOR = '#e6dcc2';
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(hero.clientWidth, hero.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, hero.clientWidth / hero.clientHeight, 0.1, 200);
camera.position.set(0, 6.2, 17);
camera.lookAt(0, 6, -2);

let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// One crane: a flat folded sheet — body diamond, neck and beak, forked tail, two wings.
// aWing marks wing vertices (+1 left, -1 right) so the shader can flap them; aTip is how far
// out on the wing a vertex sits, which drives the red tip.
function craneGeometry() {
  const pos = [];
  const wing = [];
  const tip = [];
  const tri = (a, b, c, w, ta, tb, tc) => {
    pos.push(...a, ...b, ...c);
    wing.push(w, w, w);
    tip.push(ta, tb, tc);
  };
  const mirror = (p) => [-p[0], p[1], p[2]];
  const front = [0, 0.02, 0.32];
  const ridge = [0, 0.15, -0.04];
  const back = [0, 0.06, -0.5];
  const keel = [0, -0.11, -0.05];
  const neckTop = [0, 0.12, 0.42];
  const beak = [0, 0.31, 0.98];
  const tailTip = [0, 0.2, -0.95];
  const shoulder = [0.05, 0.12, 0.02];
  const lead = [0.06, 0.04, 0.3];
  const tipP = [1.1, 0.26, -0.2];
  const midP = [0.4, 0.16, -0.52];
  tri(front, ridge, back, 0, 0, 0, 0);
  tri(front, back, keel, 0, 0, 0, 0);
  tri(front, beak, neckTop, 0, 0, 0, 0);
  tri(ridge, tailTip, back, 0, 0, 0, 0);
  tri(back, tailTip, keel, 0, 0, 0, 0);
  for (const side of [1, -1]) {
    const s = side === 1 ? shoulder : mirror(shoulder);
    const l = side === 1 ? lead : mirror(lead);
    const t = side === 1 ? tipP : mirror(tipP);
    const m = side === 1 ? midP : mirror(midP);
    tri(s, t, m, side, 0.05, 1, 0.5);
    tri(s, l, t, side, 0.1, 0.55, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  geo.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  const phases = new Float32Array(CRANES);
  for (let i = 0; i < CRANES; i++) phases[i] = random() * Math.PI * 2;
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));
  return geo;
}

const craneMaterial = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uTime: { value: 0 },
    uFlapRate: { value: FLAP_RATE },
    uPaper: { value: new THREE.Color(PAPER) },
    uTipColor: { value: new THREE.Color(TIP_COLOR) },
    uFogColor: { value: new THREE.Color(FOG_COLOR) },
    uLight: { value: new THREE.Vector3(0.45, 0.85, 0.3) },
  },
  vertexShader: `
    attribute float aWing;
    attribute float aTip;
    attribute float aPhase;
    uniform float uTime;
    uniform float uFlapRate;
    varying vec3 vNormal;
    varying float vTip;
    varying float vDist;
    void main() {
      vec3 pos = position;
      float depth = 0.55 + 0.45 * sin(uTime * 0.31 + aPhase * 1.7);
      float th = (sin(uTime * uFlapRate + aPhase) * 0.5 + 0.18) * depth * aWing;
      float c = cos(th);
      float s = sin(th);
      pos = vec3(pos.x * c - pos.y * s, pos.x * s + pos.y * c, pos.z);
      vec4 world = modelMatrix * instanceMatrix * vec4(pos, 1.0);
      vec4 mv = viewMatrix * world;
      vNormal = normalize((viewMatrix * instanceMatrix * vec4(normal, 0.0)).xyz);
      vTip = aTip;
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: `
    uniform vec3 uPaper;
    uniform vec3 uTipColor;
    uniform vec3 uFogColor;
    uniform vec3 uLight;
    varying vec3 vNormal;
    varying float vTip;
    varying float vDist;
    void main() {
      float shade = 0.62 + 0.38 * abs(dot(normalize(vNormal), normalize(uLight)));
      vec3 col = uPaper * shade;
      col = mix(col, uTipColor, smoothstep(0.5, 1.0, vTip) * 0.9);
      col = mix(col, uFogColor, smoothstep(12.0, 40.0, vDist) * 0.85);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const flock = new THREE.InstancedMesh(craneGeometry(), craneMaterial, CRANES);
flock.frustumCulled = false;
scene.add(flock);

// Soft clouds give the sky a parallax layer behind the flock.
function cloudCanvas() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = 30 + Math.random() * 196;
    const y = 45 + Math.random() * 40;
    const r = 18 + Math.random() * 34;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c;
}
const cloudTex = new THREE.CanvasTexture(cloudCanvas());
cloudTex.colorSpace = THREE.SRGBColorSpace;
const clouds = [];
for (let i = 0; i < 5; i++) {
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.38 + random() * 0.22, depthWrite: false }));
  sprite.position.set(-50 + i * 24 + random() * 8, 10.5 + random() * 5, -46 - random() * 20);
  sprite.scale.set(30 + random() * 24, 11 + random() * 6, 1);
  scene.add(sprite);
  clouds.push(sprite);
}

// Flock state.
const px = new Float32Array(CRANES);
const py = new Float32Array(CRANES);
const pz = new Float32Array(CRANES);
const vx = new Float32Array(CRANES);
const vy = new Float32Array(CRANES);
const vz = new Float32Array(CRANES);
const pdx = new Float32Array(CRANES);
const pdy = new Float32Array(CRANES);
const pdz = new Float32Array(CRANES);
const bank = new Float32Array(CRANES);
const sizes = new Float32Array(CRANES);
for (let i = 0; i < CRANES; i++) {
  px[i] = (random() - 0.5) * 10;
  py[i] = 5 + (random() - 0.5) * 4;
  pz[i] = -2 + (random() - 0.5) * 10;
  const a = random() * Math.PI * 2;
  vx[i] = Math.cos(a) * 5.5;
  vz[i] = Math.sin(a) * 5.5;
  vy[i] = (random() - 0.5) * 0.8;
  const sp = Math.hypot(vx[i], vy[i], vz[i]);
  pdx[i] = vx[i] / sp;
  pdy[i] = vy[i] / sp;
  pdz[i] = vz[i] / sp;
  sizes[i] = 1.25 + random() * 0.45;
}

const dummy = new THREE.Object3D();

function step(dt, t) {
  const ax = Math.sin(t * 0.13) * 4;
  const ay = 6.2 + Math.sin(t * 0.07) * 1.6;
  const az = -2 + Math.sin(t * 0.053) * 5.5;
  for (let i = 0; i < CRANES; i++) {
    let sepx = 0, sepy = 0, sepz = 0;
    let cohx = 0, cohy = 0, cohz = 0, alix = 0, aliy = 0, aliz = 0, mates = 0;
    for (let j = 0; j < CRANES; j++) {
      if (j === i) continue;
      const dx = px[j] - px[i];
      const dy = py[j] - py[i];
      const dz = pz[j] - pz[i];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < SEP_R * SEP_R && d2 > 0.0001) {
        const inv = 1 / Math.sqrt(d2);
        sepx -= dx * inv;
        sepy -= dy * inv;
        sepz -= dz * inv;
      }
      if (d2 < COH_R * COH_R) {
        cohx += px[j];
        cohy += py[j];
        cohz += pz[j];
        alix += vx[j];
        aliy += vy[j];
        aliz += vz[j];
        mates++;
      }
    }
    if (mates) {
      vx[i] += ((cohx / mates - px[i]) * COH_W + (alix / mates - vx[i]) * ALI_W) * dt;
      vy[i] += ((cohy / mates - py[i]) * COH_W + (aliy / mates - vy[i]) * ALI_W) * dt;
      vz[i] += ((cohz / mates - pz[i]) * COH_W + (aliz / mates - vz[i]) * ALI_W) * dt;
    }
    vx[i] += sepx * SEP_W * dt;
    vy[i] += sepy * SEP_W * dt;
    vz[i] += sepz * SEP_W * dt;
    vx[i] += (ax - px[i]) * ANCHOR_W * dt;
    vy[i] += (ay - py[i]) * ANCHOR_W * dt;
    vz[i] += (az - pz[i]) * ANCHOR_W * dt;
    if (py[i] < 2.6) vy[i] += (2.6 - py[i]) * 1.6 * dt;
    if (py[i] > 10.5) vy[i] -= (py[i] - 10.5) * 1.6 * dt;
    const sp = Math.hypot(vx[i], vy[i], vz[i]);
    const k = Math.min(SPEED_MAX, Math.max(SPEED_MIN, sp)) / Math.max(0.001, sp);
    vx[i] *= k;
    vy[i] *= k;
    vz[i] *= k;
    px[i] += vx[i] * dt;
    py[i] += vy[i] * dt;
    pz[i] += vz[i] * dt;
    const dirx = vx[i] / sp;
    const diry = vy[i] / sp;
    const dirz = vz[i] / sp;
    const yaw = pdz[i] * dirx - pdx[i] * dirz;
    const targetBank = Math.max(-0.55, Math.min(0.55, (yaw / dt) * BANK_FACTOR));
    bank[i] += (targetBank - bank[i]) * Math.min(1, dt * 4);
    dummy.position.set(px[i], py[i], pz[i]);
    dummy.lookAt(px[i] + vx[i], py[i] + vy[i], pz[i] + vz[i]);
    dummy.rotateZ(bank[i]);
    dummy.scale.setScalar(sizes[i]);
    dummy.updateMatrix();
    flock.setMatrixAt(i, dummy.matrix);
    pdx[i] = dirx;
    pdy[i] = diry;
    pdz[i] = dirz;
  }
  flock.instanceMatrix.needsUpdate = true;
}

renderer.render(scene, camera);

let last = 0;
let lastText = '';
renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  const dt = Math.min(0.075, Math.max(0.001, t - last));
  last = t;
  craneMaterial.uniforms.uTime.value = t;
  step(dt, t);
  clouds.forEach((sprite, i) => {
    sprite.position.x += dt * (0.5 + (i % 3) * 0.25);
    if (sprite.position.x > 75) sprite.position.x = -75;
  });
  camera.position.set(Math.sin(t * 0.09) * 1.2, 6.2 + Math.sin(t * 0.06) * 0.5, 17);
  camera.lookAt(0, 6, -2);

  let hvx = 0, hvy = 0, hvz = 0;
  for (let i = 0; i < CRANES; i++) {
    hvx += vx[i];
    hvy += vy[i];
    hvz += vz[i];
  }
  const deg = ((Math.atan2(hvx, hvz) * 180) / Math.PI + 360) % 360;
  const mood = hvy > 0.25 ? 'climbing' : hvy < -0.25 ? 'descending' : 'level';
  const text = `${CRANES} cranes · heading ${String(Math.round(deg)).padStart(3, '0')}° · ${mood}`;
  if (text !== lastText) {
    readout.textContent = text;
    lastText = text;
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = hero.clientWidth / hero.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(hero.clientWidth, hero.clientHeight);
});
