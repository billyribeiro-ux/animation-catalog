/**
 * L-system tree, grown by scroll and swayed by time.
 *
 * The axiom is rewritten six times, a 3D turtle turns the string into ~650 branch segments
 * and they are merged into one BufferGeometry. Each vertex carries its segment's base, axis,
 * radial offset and birth, so the vertex shader can extend branches from their bases, keep
 * thickening them after they reach length, and bend the whole crown with a continuous wind
 * field driven by the clock. Leaf points at the tips blossom in the last third.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ITERATIONS = 6; // rewrite depth; each adds a generation of branches
const ANGLE = (26 * Math.PI) / 180; // turtle turn angle
const LEN0 = 0.42; // trunk segment length before depth falloff
const WIDTH0 = 0.05; // trunk segment radius before depth falloff
const GROWTH_LAG = 0.32; // birth-to-full span of a branch, as a share of the whole growth
const SWAY = 0.05; // crown sway amplitude at full growth
const SCRUB = 0.4; // seconds the growth lags behind the scroll
const TARGET_HEIGHT = 2.7; // world units the finished tree stands
const SEED = 7; // deterministic roll seed
// ---------------------------------------------------------------------------------------------

let seed = SEED;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// --- Rewrite the axiom ------------------------------------------------------------------------
const RULE = { X: 'F[&X][^X][+X]' };
let axiom = 'X';
for (let i = 0; i < ITERATIONS; i++) {
  let next = '';
  for (const ch of axiom) next += RULE[ch] ?? ch;
  axiom = next;
}

// --- Walk it with a 3D turtle -----------------------------------------------------------------
const stack = [];
const H = new THREE.Vector3(0, 1, 0);
const L = new THREE.Vector3(1, 0, 0);
const U = new THREE.Vector3(0, 0, -1);
const pos = new THREE.Vector3();
const tmpN = new THREE.Vector3();
const segments = [];
let depth = 0;

const rotate = (axis, angle) => {
  H.applyAxisAngle(axis, angle);
  L.applyAxisAngle(axis, angle);
  U.applyAxisAngle(axis, angle);
};

for (const ch of axiom) {
  if (ch === 'F') {
    const len = LEN0 * Math.pow(0.86, depth);
    const width = Math.max(0.006, WIDTH0 * Math.pow(0.7, depth));
    const end = pos.clone().addScaledVector(H, len);
    segments.push({ start: pos.clone(), end, width, depth });
    pos.copy(end);
  } else if (ch === '+') {
    rotate(U, ANGLE);
  } else if (ch === '-') {
    rotate(U, -ANGLE);
  } else if (ch === '&') {
    rotate(L, ANGLE);
  } else if (ch === '^') {
    rotate(L, -ANGLE);
  } else if (ch === '[') {
    stack.push({ pos: pos.clone(), H: H.clone(), L: L.clone(), U: U.clone() });
    depth++;
    rotate(H, (rnd() < 0.5 ? -1 : 1) * (0.4 + rnd() * 0.9)); // roll for volume
  } else if (ch === ']' && stack.length) {
    const s = stack.pop();
    pos.copy(s.pos);
    H.copy(s.H);
    L.copy(s.L);
    U.copy(s.U);
    depth--;
  }
}

// Birth per segment: generation plus rank within the generation, so growth sweeps outward.
const maxDepth = segments.reduce((m, s) => Math.max(m, s.depth), 0);
const perDepth = new Array(maxDepth + 1).fill(0);
for (const s of segments) perDepth[s.depth]++;
const rank = new Array(maxDepth + 1).fill(0);
for (const s of segments) {
  s.birth = (s.depth + rank[s.depth]++ / perDepth[s.depth]) / (maxDepth + 1);
}

// Normalise the finished tree to its display height
let maxY = 0;
for (const s of segments) maxY = Math.max(maxY, s.end.y);
const fit = TARGET_HEIGHT / Math.max(maxY, 0.001);

// --- Merge into one geometry ------------------------------------------------------------------
const SIDES = 6;
const vertCount = segments.length * SIDES * 2;
const positions = new Float32Array(vertCount * 3);
const aBase = new Float32Array(vertCount * 3);
const aAxis = new Float32Array(vertCount * 3);
const aLen = new Float32Array(vertCount);
const aAlong = new Float32Array(vertCount);
const aRadial = new Float32Array(vertCount * 3);
const aBirth = new Float32Array(vertCount);
const aDepthN = new Float32Array(vertCount);
const indices = [];

const up = new THREE.Vector3(0, 1, 0);
const side = new THREE.Vector3(1, 0, 0);
let v = 0;
segments.forEach((s, si) => {
  const axis = tmpN.subVectors(s.end, s.start).normalize().clone();
  const n1 = new THREE.Vector3().crossVectors(axis, Math.abs(axis.y) < 0.9 ? up : side).normalize();
  const n2 = new THREE.Vector3().crossVectors(axis, n1);
  for (let ring = 0; ring < 2; ring++) {
    const along = ring;
    const point = along === 0 ? s.start : s.end;
    const radius = along === 0 ? s.width : s.width * 0.62;
    for (let j = 0; j < SIDES; j++) {
      const th = (j / SIDES) * Math.PI * 2;
      const rx = (n1.x * Math.cos(th) + n2.x * Math.sin(th)) * radius;
      const ry = (n1.y * Math.cos(th) + n2.y * Math.sin(th)) * radius;
      const rz = (n1.z * Math.cos(th) + n2.z * Math.sin(th)) * radius;
      const i = v * 3;
      positions[i] = (point.x + rx) * fit;
      positions[i + 1] = (point.y + ry) * fit;
      positions[i + 2] = (point.z + rz) * fit;
      aBase[i] = s.start.x * fit;
      aBase[i + 1] = s.start.y * fit;
      aBase[i + 2] = s.start.z * fit;
      aAxis[i] = axis.x;
      aAxis[i + 1] = axis.y;
      aAxis[i + 2] = axis.z;
      aRadial[i] = rx * fit;
      aRadial[i + 1] = ry * fit;
      aRadial[i + 2] = rz * fit;
      aLen[v] = s.start.distanceTo(s.end) * fit;
      aAlong[v] = along;
      aBirth[v] = s.birth;
      aDepthN[v] = s.depth / maxDepth;
      v++;
    }
  }
  const base = si * SIDES * 2;
  for (let j = 0; j < SIDES; j++) {
    const jn = (j + 1) % SIDES;
    const a = base + j;
    const b = base + jn;
    indices.push(a, b, base + SIDES + jn, a, base + SIDES + jn, base + SIDES + j);
  }
});

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aBase', new THREE.BufferAttribute(aBase, 3));
geometry.setAttribute('aAxis', new THREE.BufferAttribute(aAxis, 3));
geometry.setAttribute('aLen', new THREE.BufferAttribute(aLen, 1));
geometry.setAttribute('aAlong', new THREE.BufferAttribute(aAlong, 1));
geometry.setAttribute('aRadial', new THREE.BufferAttribute(aRadial, 3));
geometry.setAttribute('aBirth', new THREE.BufferAttribute(aBirth, 1));
geometry.setAttribute('aDepthN', new THREE.BufferAttribute(aDepthN, 1));
geometry.setIndex(indices);

const woodVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute vec3 aAxis;
  attribute float aLen;
  attribute float aAlong;
  attribute vec3 aRadial;
  attribute float aBirth;
  attribute float aDepthN;
  uniform float uGrowth;
  uniform float uTime;
  uniform float uSway;
  varying vec3 vN;
  varying float vDepthN;
  varying vec3 vWorld;

  float grow(float b) {
    return smoothstep(b, b + ${GROWTH_LAG.toFixed(2)}, uGrowth * ${(1 + GROWTH_LAG).toFixed(2)});
  }

  void main() {
    float gExt = 0.02 + 0.98 * grow(aBirth);
    float gThick = 0.25 + 0.75 * grow(aBirth * 0.8);
    vec3 axisPt = aBase + aAxis * aLen * aAlong * gExt;
    vec3 p = axisPt + aRadial * gThick;
    float wind = sin(uTime * 1.25 + p.y * 1.9) * 0.6 + sin(uTime * 0.47 + p.y * 0.8 + 1.3) * 0.4;
    p.x += wind * uGrowth * uSway * max(p.y, 0.0);
    p.z += sin(uTime * 0.83 + p.y * 1.3) * uGrowth * uSway * 0.6 * max(p.y, 0.0);
    vN = normalize(aRadial);
    vDepthN = aDepthN;
    vWorld = p;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const woodFragment = /* glsl */ `
  uniform vec3 uLightDir;
  uniform vec3 uCam;
  varying vec3 vN;
  varying float vDepthN;
  varying vec3 vWorld;
  void main() {
    vec3 N = normalize(vN);
    if (!gl_FrontFacing) N = -N;
    float dif = max(dot(N, uLightDir), 0.0);
    vec3 bark = mix(vec3(0.23, 0.17, 0.12), vec3(0.5, 0.4, 0.29), vDepthN);
    vec3 V = normalize(uCam - vWorld);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.22;
    float hemi = 0.55 + 0.45 * N.y;
    vec3 col = bark * (0.3 + 0.75 * dif) * hemi + rim * vec3(0.9, 0.85, 0.7);
    gl_FragColor = vec4(col, 1.0);
  }
`;

const woodMat = new THREE.ShaderMaterial({
  vertexShader: woodVertex,
  fragmentShader: woodFragment,
  uniforms: {
    uGrowth: { value: 0 },
    uTime: { value: 0 },
    uSway: { value: SWAY },
    uLightDir: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() },
    uCam: { value: null },
  },
});
const tree = new THREE.Mesh(geometry, woodMat);
tree.frustumCulled = false;

const stage = document.querySelector('.stage');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ece7dc');
scene.fog = new THREE.FogExp2('#ece7dc', 0.075);
scene.add(tree);

const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 60);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(12, 48),
  new THREE.MeshStandardMaterial({ color: 0xd9d2bf, roughness: 1 }),
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.01;
scene.add(ground);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a5c, 0.9));
scene.add(new THREE.DirectionalLight(0xfff2e0, 1.6).translateX(4).translateY(8).translateZ(3));

// --- Leaves -----------------------------------------------------------------------------------
const tips = segments.filter((s) => s.depth >= 4);
const leafCount = tips.length;
const leafPos = new Float32Array(leafCount * 3);
const leafBirth = new Float32Array(leafCount);
const leafTint = new Float32Array(leafCount);
tips.forEach((s, i) => {
  leafPos.set([s.end.x * fit, s.end.y * fit, s.end.z * fit], i * 3);
  leafBirth[i] = s.birth + 0.08;
  leafTint[i] = rnd();
});
const leafGeometry = new THREE.BufferGeometry();
leafGeometry.setAttribute('position', new THREE.BufferAttribute(leafPos, 3));
leafGeometry.setAttribute('aBirth', new THREE.BufferAttribute(leafBirth, 1));
leafGeometry.setAttribute('aTint', new THREE.BufferAttribute(leafTint, 1));

const leafMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    attribute float aBirth;
    attribute float aTint;
    uniform float uGrowth;
    uniform float uTime;
    uniform float uSway;
    uniform float uPr;
    varying float vA;
    varying float vTint;
    void main() {
      vec3 p = position;
      float wind = sin(uTime * 1.25 + p.y * 1.9) * 0.6 + sin(uTime * 0.47 + p.y * 0.8 + 1.3) * 0.4;
      p.x += wind * uGrowth * uSway * max(p.y, 0.0);
      p.z += sin(uTime * 0.83 + p.y * 1.3) * uGrowth * uSway * 0.6 * max(p.y, 0.0);
      vA = smoothstep(aBirth, aBirth + 0.2, uGrowth * 1.1);
      vTint = aTint;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = (2.5 + 2.5 * aTint) * vA * uPr * (10.0 / max(1.0, -mv.z));
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    varying float vTint;
    void main() {
      float a = smoothstep(0.5, 0.12, length(gl_PointCoord - 0.5)) * vA;
      vec3 col = mix(vec3(0.62, 0.76, 0.5), vec3(0.9, 0.63, 0.68), vTint);
      gl_FragColor = vec4(col, a * 0.9);
    }
  `,
  uniforms: {
    uGrowth: { value: 0 },
    uTime: { value: 0 },
    uSway: { value: SWAY },
    uPr: { value: renderer.getPixelRatio() },
  },
  transparent: true,
  depthWrite: false,
});
const leaves = new THREE.Points(leafGeometry, leafMat);
leaves.frustumCulled = false;
scene.add(leaves);

// --- Scroll -----------------------------------------------------------------------------------
const state = { p: 0, cx: 3.2, cy: 1.7, cz: 4.3, ly: 1.0 };
const ageEl = document.querySelector('[data-age]');
const heightEl = document.querySelector('[data-height]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readoutEl.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fillEl, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { p: 1, ease: 'none', duration: 1 }, 0);
timeline.to(state, { cx: 2.3, cy: 2.25, cz: 3.4, ly: 1.5, ease: 'none', duration: 1 }, 0);

const clock = new THREE.Clock();
woodMat.uniforms.uCam.value = camera.position;

function frame() {
  const t = clock.getElapsedTime();
  woodMat.uniforms.uGrowth.value = state.p;
  woodMat.uniforms.uTime.value = t;
  leafMat.uniforms.uGrowth.value = state.p;
  leafMat.uniforms.uTime.value = t;
  ageEl.textContent = String(Math.round(state.p * 34));
  heightEl.textContent = (TARGET_HEIGHT * Math.min(1, state.p * 1.25)).toFixed(1);
  camera.position.set(state.cx, state.cy, state.cz);
  camera.lookAt(0, state.ly, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  leafMat.uniforms.uPr.value = renderer.getPixelRatio();
});
