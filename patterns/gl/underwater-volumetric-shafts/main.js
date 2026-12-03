/**
 * Underwater volumetric light shafts. Five additive, sheared planes carry the shafts: they
 * anchor at the rippling surface, sway more the deeper they go, and flicker with the wave
 * focus. The sandy floor lights up in bands aligned with each shaft (plus cheap moving
 * caustics), the surface itself ripples overhead, and dust motes drift through the columns.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SHAFT_COUNT = 5;
const SURFACE_Y = 7; // height of the water surface
const FLOOR_Y = -6; // height of the sandy floor
const LEAN = 2.9; // how far a shaft drifts sideways between surface and floor
const SWAY_X = 1.1; // slow sway amplitude at the floor
const SWAY_Z = 0.6; // secondary sway amplitude
const DUST_COUNT = 1500;
const FOG_RATE = 0.028; // floor haze falloff
const SHAFTS = [
  { x: -8.5, w: 2.4, phase: 0.0 },
  { x: -4.2, w: 1.4, phase: 1.7 },
  { x: 0.4, w: 3.0, phase: 3.1 },
  { x: 4.6, w: 1.7, phase: 4.4 },
  { x: 8.8, w: 2.1, phase: 5.6 },
];
const FOG_COLOR = [0.027, 0.141, 0.18]; // #07242e, matches the page background
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sunEl = document.querySelector('[data-sun]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07242e');

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);

const NOISE_GLSL = /* glsl */ `
  float fhash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float fnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = fhash(i);
    float b = fhash(i + vec2(1.0, 0.0));
    float c = fhash(i + vec2(0.0, 1.0));
    float d = fhash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }
`;

// --- Sandy floor: caustics plus one bright band under each shaft -------------------------------
const span = SURFACE_Y - FLOOR_Y;
const floorMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uShaftX: { value: SHAFTS.map((s) => s.x) },
    uSway: { value: new Array(SHAFT_COUNT).fill(0) },
    uGlow: { value: new Array(SHAFT_COUNT).fill(0.8) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vW;
    varying float vDist;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vW = wp.xyz;
      vec4 mv = viewMatrix * wp;
      vDist = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    ${NOISE_GLSL}
    uniform float uTime;
    uniform float uShaftX[${SHAFT_COUNT}];
    uniform float uSway[${SHAFT_COUNT}];
    uniform float uGlow[${SHAFT_COUNT}];
    varying vec3 vW;
    varying float vDist;
    void main() {
      vec3 sand = vec3(0.72, 0.62, 0.44);
      vec2 q = vW.xz * 0.4;
      float ca = pow(0.5 + 0.5 * sin(q.x * 2.3 + uTime * 0.9) * sin(q.y * 1.9 - uTime * 0.75), 5.0);
      ca += pow(0.5 + 0.5 * sin((q.x + q.y) * 1.4 - uTime * 1.15) * sin((q.x - q.y) * 2.6 + uTime * 0.85), 7.0);
      ca *= 0.55;
      vec3 col = sand * (0.3 + 0.34 * ca);
      for (int i = 0; i < ${SHAFT_COUNT}; i++) {
        float cx = uShaftX[i] + ${(2.9).toFixed(2)} + uSway[i];
        float band = exp(-pow((vW.x - cx) / 1.35, 2.0));
        col += vec3(0.62, 0.85, 0.95) * band * uGlow[i] * (0.85 + 0.3 * ca);
      }
      float fogF = 1.0 - exp(-pow(vDist * ${FOG_RATE.toFixed(3)}, 1.4));
      col = mix(col, vec3(${FOG_COLOR.join(', ')}), clamp(fogF, 0.0, 1.0));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y;
scene.add(floor);

// --- Shafts: one merged geometry of sheared additive planes ------------------------------------
const posArr = [];
const uvArr = [];
const shaftIdx = [];
const phaseArr = [];
const idxArr = [];
SHAFTS.forEach((s, i) => {
  const base = posArr.length / 3;
  posArr.push(
    s.x - s.w / 2, SURFACE_Y, -2,
    s.x + s.w / 2, SURFACE_Y, -2,
    s.x - s.w / 2, FLOOR_Y, -2,
    s.x + s.w / 2, FLOOR_Y, -2
  );
  uvArr.push(0, 1, 1, 1, 0, 0, 1, 0);
  shaftIdx.push(i, i, i, i);
  phaseArr.push(s.phase, s.phase, s.phase, s.phase);
  idxArr.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
});
const shaftGeo = new THREE.BufferGeometry();
shaftGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(posArr), 3));
shaftGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvArr), 2));
shaftGeo.setAttribute('aShaft', new THREE.BufferAttribute(new Float32Array(shaftIdx), 1));
shaftGeo.setAttribute('aPhase', new THREE.BufferAttribute(new Float32Array(phaseArr), 1));
shaftGeo.setIndex(idxArr);

const shaftMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTime: { value: 0 },
    uSway: { value: new Array(SHAFT_COUNT).fill(0) },
    uGlow: { value: new Array(SHAFT_COUNT).fill(0.8) },
  },
  vertexShader: /* glsl */ `
    attribute float aShaft;
    attribute float aPhase;
    uniform float uSway[${SHAFT_COUNT}];
    uniform float uGlow[${SHAFT_COUNT}];
    uniform float uLean;
    varying vec2 vUv;
    varying float vPhase;
    varying float vGlow;
    void main() {
      int i = int(aShaft + 0.5);
      float hNorm = clamp((position.y + 6.0) / 13.0, 0.0, 1.0);
      vec3 p = position;
      p.x += (uSway[i] + uLean) * (1.0 - hNorm);
      vUv = uv;
      vPhase = aPhase;
      vGlow = uGlow[i];
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    varying float vPhase;
    varying float vGlow;
    void main() {
      float edge = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
      float core = smoothstep(0.2, 0.5, vUv.x) * smoothstep(0.8, 0.5, vUv.x);
      float vert = mix(0.45, 1.0, vUv.y);
      float flick = 0.7 + 0.3 * sin(uTime * 1.9 + vPhase * 3.3) * sin(uTime * 0.7 + vPhase * 2.1);
      float a = edge * vert * flick * vGlow;
      vec3 col = vec3(0.66, 0.88, 0.98) * (0.7 + core * 0.7);
      gl_FragColor = vec4(col, a);
    }
  `,
});
const shafts = new THREE.Mesh(shaftGeo, shaftMat);
shafts.frustumCulled = false;
scene.add(shafts);

// --- Rippling surface seen from below ----------------------------------------------------------
const surfGeo = new THREE.PlaneGeometry(160, 160, 56, 56);
surfGeo.rotateX(Math.PI / 2); // face downward, lying in XZ
const surfMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    uniform float uTime;
    varying float vB;
    void main() {
      vec3 p = position;
      float w1 = sin(p.x * 0.55 + uTime * 1.1) * 0.5 + sin(p.z * 0.4 - uTime * 0.8) * 0.5;
      float w2 = sin((p.x + p.z) * 0.9 + uTime * 1.7);
      p.y += w1 * 0.22 + w2 * 0.1;
      vB = (0.5 + 0.5 * sin(p.x * 1.3 + uTime * 1.4) * sin(p.z * 1.1 - uTime * 1.1)) * (0.6 + 0.4 * w2);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vB;
    void main() {
      vec3 col = mix(vec3(0.05, 0.24, 0.3), vec3(0.55, 0.85, 0.88), vB);
      gl_FragColor = vec4(col, 0.26 + 0.34 * vB);
    }
  `,
});
const surface = new THREE.Mesh(surfGeo, surfMat);
surface.position.y = SURFACE_Y;
surface.frustumCulled = false;
scene.add(surface);

// --- Dust motes ---------------------------------------------------------------------------------
const dustPos = new Float32Array(DUST_COUNT * 3);
const dustSeed = new Float32Array(DUST_COUNT);
for (let i = 0; i < DUST_COUNT; i++) {
  dustPos[i * 3 + 0] = (Math.random() - 0.5) * 44;
  dustPos[i * 3 + 1] = FLOOR_Y + Math.random() * span;
  dustPos[i * 3 + 2] = -14 + Math.random() * 32;
  dustSeed[i] = Math.random();
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
const dustMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    attribute float aSeed;
    uniform float uTime;
    varying float vA;
    void main() {
      vec3 p = position;
      p.x += sin(uTime * 0.14 + aSeed * 40.0) * 1.1;
      p.y += sin(uTime * 0.1 + aSeed * 24.0) * 0.7;
      p.z += cos(uTime * 0.12 + aSeed * 31.0) * 1.0;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = -mv.z;
      gl_PointSize = (1.2 + aSeed * 1.8) * (60.0 / max(dist, 3.0));
      vA = 0.16 + 0.12 * sin(uTime * 0.9 + aSeed * 50.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.2, d) * vA;
      if (a < 0.004) discard;
      gl_FragColor = vec4(vec3(0.72, 0.9, 0.95), a);
    }
  `,
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
scene.add(dust);

// Sway and glow are computed on the CPU so the floor bands and the shaft planes stay in sync.
function updateShafts(t) {
  const sway = shaftMat.uniforms.uSway.value;
  const glow = shaftMat.uniforms.uGlow.value;
  SHAFTS.forEach((s, i) => {
    sway[i] = Math.sin(t * 0.33 + s.phase) * SWAY_X + Math.sin(t * 0.21 + s.phase * 2.3) * SWAY_Z;
    glow[i] = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.phase * 1.3) * Math.sin(t * 0.53 + s.phase));
  });
  floorMat.uniforms.uTime.value = t;
  floorMat.uniforms.uSway.value = sway;
  floorMat.uniforms.uGlow.value = glow;
  shaftMat.uniforms.uTime.value = t;
  shaftMat.uniforms.uSway.value = sway;
  shaftMat.uniforms.uGlow.value = glow;
  surfMat.uniforms.uTime.value = t;
  dustMat.uniforms.uTime.value = t;
}

function frame(now) {
  const t = now / 1000;
  updateShafts(t);
  camera.position.set(1.6 + Math.sin(t * 0.05) * 1.6, 0.7 + Math.sin(t * 0.08) * 0.2, 14.5);
  camera.lookAt(-0.6, 1.4, -4);
  sunEl.textContent = `${(34 + 4 * Math.sin(t * 0.11)).toFixed(1)}°`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

updateShafts(0);
camera.position.set(1.6, 0.7, 14.5);
camera.lookAt(-0.6, 1.4, -4);
renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
