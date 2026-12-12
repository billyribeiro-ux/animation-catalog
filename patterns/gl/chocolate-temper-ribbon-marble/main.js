/**
 * Tempered chocolate ribbon on cold marble.
 *
 * Every frame is a pure function of the loop clock: the ribbon is a bent plane that extends
 * from the spout, the pool is a disc whose radius, gloss and set are keyed to the same
 * timeline, and the "knife shine" is a specular band sweeping across the slab once the
 * chocolate has crystallised. Marble veining is procedural fbm streaks.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_T = 8.6;       // seconds of the whole loop
const POUR_T0 = 0.2;      // ribbon starts extending
const POUR_T1 = 2.2;      // ribbon reaches the slab
const LIFT_T0 = 2.3;      // ribbon starts lifting off the pool
const LIFT_T1 = 3.2;      // ribbon fully retracted
const SPREAD_T0 = 1.6;    // pool starts spreading
const SPREAD_T1 = 3.4;    // pool reaches full radius
const SET_T0 = 3.2;       // crystallisation begins (dull to mirror)
const SET_T1 = 5.2;       // fully set
const SWEEP_T0 = 3.6;     // knife-shine streak starts its pass
const SWEEP_T1 = 5.4;     // streak finishes
const POOL_R = 2.05;      // final pool radius
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tempEl = document.querySelector('[data-temp]');
const phaseEl = document.querySelector('[data-phase]');
const veil = document.querySelector('[data-veil]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
renderer.setClearColor(0x0b0705);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0.5, 3.0, 6.6);
camera.lookAt(0, 1.0, 0);

// Warm studio backdrop dome
const domeMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
  varying vec3 vDir;
  void main(){
    vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform float uFade;
  varying vec3 vDir;
  void main(){
    vec3 dir = normalize(vDir);
    vec3 col = mix(vec3(0.034, 0.021, 0.012), vec3(0.008, 0.005, 0.004), clamp(dir.y * 1.8 + 0.5, 0.0, 1.0));
    float glow = pow(max(dot(dir, normalize(vec3(0.05, 0.15, -1.0))), 0.0), 16.0);
    col += vec3(0.34, 0.19, 0.075) * glow * 0.5;
    gl_FragColor = vec4(col * uFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), domeMat));

scene.add(new THREE.DirectionalLight(0xfff1e0, 1.4).translateX(3).translateY(6).translateZ(4));

const uni = {
  uTime: { value: 0 },
  uFade: { value: 1 },
  uGloss: { value: 0.85 },
  uSet: { value: 0 },
  uRad: { value: 0.03 },
  uSpreading: { value: 0 },
  uSweepPos: { value: -9 },
};

const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm3(vec2 p){ float s = 0.0; float a = 0.5; for (int k = 0; k < 3; k++){ s += a * vnoise(p); p = p * 2.13 + 7.7; a *= 0.5; } return s; }
`;

const LIT_TAIL = /* glsl */ `
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 L = normalize(vec3(-0.42, 0.85, 0.5));
  float diff = max(dot(N, L), 0.0) * 0.85 + 0.22 + max(dot(N, normalize(vec3(0.5, 0.3, -0.6))), 0.0) * 0.18;
  gl_FragColor = vec4(col * diff, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

// --- Marble slab -------------------------------------------------------------------------------
const slabMat = new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vN;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vN;
  ${NOISE}
  void main(){
    vec3 N = normalize(vN);
    vec2 p = mix(vWorld.xy * 1.1, vWorld.xz * 1.1, step(0.7, abs(N.y)));
    float warp = fbm3(p * 0.5) * 1.5;
    float n1 = fbm3(p * vec2(1.0, 2.3) + vec2(warp));
    float vein = 1.0 - smoothstep(0.015, 0.09, abs(n1 - 0.5));
    float vein2 = 1.0 - smoothstep(0.02, 0.16, abs(fbm3(p * vec2(1.7, 0.8) + 4.7) - 0.5));
    vec3 col = vec3(0.58, 0.55, 0.49);
    col = mix(col, vec3(0.30, 0.33, 0.36), vein * 0.55 + vein2 * 0.22);
    col *= 0.9 + 0.2 * vnoise(p * 3.0);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 L = normalize(vec3(-0.42, 0.85, 0.5));
    float diff = max(dot(N, L), 0.0) * 0.8 + 0.24;
    float spec = pow(max(dot(N, normalize(L + V)), 0.0), 44.0) * 0.35;
    col = col * diff + vec3(1.0, 0.95, 0.85) * spec;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const slab = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.5, 4.8), slabMat);
slab.position.y = 0;
scene.add(slab);

// Soft contact shadow under the slab
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 128;
shadowCanvas.height = 128;
const sctx = shadowCanvas.getContext('2d');
const grad = sctx.createRadialGradient(64, 64, 8, 64, 64, 62);
grad.addColorStop(0, 'rgba(0,0,0,0.55)');
grad.addColorStop(1, 'rgba(0,0,0,0)');
sctx.fillStyle = grad;
sctx.fillRect(0, 0, 128, 128);
const shadowTex = new THREE.CanvasTexture(shadowCanvas);
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(11.5, 7.5),
  new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -0.45;
scene.add(shadow);

// --- Chocolate pool ----------------------------------------------------------------------------
const poolMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: /* glsl */ `
  uniform float uRad;
  uniform vec2 uPoolCenter;
  varying vec2 vLocal;
  varying vec3 vWorld;
  void main(){
    vLocal = position.xy;
    vec4 world = modelMatrix * vec4(position, 1.0);
    world.xz = uPoolCenter + (world.xz - uPoolCenter) * uRad;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uGloss;
  uniform float uSet;
  uniform float uSpreading;
  uniform float uSweepPos;
  uniform vec2 uSweepDir;
  varying vec2 vLocal;
  varying vec3 vWorld;
  ${NOISE}
  void main(){
    float rN = length(vLocal) / ${POOL_R.toFixed(2)};
    if (rN > 1.0) discard;
    float wob = uSpreading * sin(rN * 14.0 - uTime * 7.0) * 0.09;
    vec3 N = normalize(vec3(vWorld.x * 0.30 + wob, 1.0, vWorld.z * 0.30));
    vec3 base = mix(vec3(0.062, 0.030, 0.013), vec3(0.030, 0.014, 0.007), uSet);
    base *= 0.92 + 0.16 * vnoise(vWorld.xz * 6.0);
    vec3 col = base;
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 L = normalize(vec3(-0.42, 0.85, 0.5));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), mix(14.0, 130.0, uGloss)) * mix(0.5, 3.0, uGloss);
    col += vec3(1.0, 0.86, 0.7) * spec;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    col += vec3(0.28, 0.14, 0.06) * fres * uGloss;
    float sPos = dot(vWorld.xz, uSweepDir);
    float band = exp(-pow((sPos - uSweepPos) * 1.7, 2.0));
    col += vec3(1.0, 0.9, 0.74) * band * uGloss * 0.5 * smoothstep(1.0, 0.55, rN);
    float edge = smoothstep(1.0, 0.965, rN);
    col *= mix(0.55, 1.0, edge);
    col += vec3(0.35, 0.2, 0.1) * (1.0 - smoothstep(0.93, 1.0, rN)) * smoothstep(0.985, 0.96, rN) * uGloss;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
poolMat.uniforms.uPoolCenter = { value: new THREE.Vector2(0.7, 0.1) };
poolMat.uniforms.uSweepDir = { value: new THREE.Vector2(0.8, 0.6).normalize() };
const pool = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 120), poolMat);
pool.rotation.x = -Math.PI / 2;
pool.position.set(0.7, 0.27, 0.1);
scene.add(pool);

// --- Falling ribbon ----------------------------------------------------------------------------
const ribbonMat = new THREE.ShaderMaterial({
  uniforms: uni,
  side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vN;
  void main(){
    vec3 p = position;
    p.x += sin(p.y * 0.85 + 0.6) * 0.22;
    p.z += p.y * p.y * 0.045 + sin(p.x * 2.2) * 0.05;
    vN = normalize(vec3(-sin(p.y * 0.85 + 0.6) * 0.19, 0.3, 1.0));
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uGloss;
  uniform float uTime;
  uniform float uFade;
  varying vec3 vWorld;
  varying vec3 vN;
  void main(){
    vec3 N = normalize(vN);
    vec3 col = vec3(0.16, 0.08, 0.035);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 L = normalize(vec3(-0.42, 0.85, 0.5));
    float diff = 0.6 + 0.5 * abs(dot(N, L));
    float spec = pow(max(abs(dot(N, normalize(L + V))), 0.0), 70.0) * 2.2 * uGloss;
    float fres = pow(1.0 - abs(dot(N, V)), 2.0);
    float stripe = 0.5 + 0.5 * sin(vWorld.y * 8.0 - uTime * 6.0);
    col = col * diff + vec3(1.0, 0.84, 0.66) * spec + vec3(0.45, 0.24, 0.12) * fres;
    col += vec3(0.55, 0.34, 0.16) * stripe * 0.3;
    gl_FragColor = vec4(col * uFade, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const ribbonGeo = new THREE.PlaneGeometry(1.8, 2.2, 18, 40);
ribbonGeo.translate(0, -1.1, 0); // origin at the top edge, hangs downward
const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
ribbon.position.set(0.7, 3.55, 0.1);
scene.add(ribbon);

// Spout vessel above
const pot = new THREE.Mesh(
  new THREE.CylinderGeometry(0.72, 0.5, 1.15, 28),
  new THREE.MeshStandardMaterial({ color: 0x7a4a2a, metalness: 0.9, roughness: 0.35 }),
);
pot.position.set(0.7, 3.62, 0.1);
pot.rotation.z = 0.08;
scene.add(pot);

// --- Loop clock --------------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const easeOutC = (t) => { const x = clamp01(t); return 1 - Math.pow(1 - x, 3); };

function loopState(t) {
  const pour = easeOutC((t - POUR_T0) / (POUR_T1 - POUR_T0));
  const lift = smooth01((t - LIFT_T0) / (LIFT_T1 - LIFT_T0));
  const spread = easeOutC((t - SPREAD_T0) / (SPREAD_T1 - SPREAD_T0));
  const set = smooth01((t - SET_T0) / (SET_T1 - SET_T0));
  const sweep = clamp01((t - SWEEP_T0) / (SWEEP_T1 - SWEEP_T0));
  const fade = Math.max(smooth01(t / 0.35), 1 - smooth01((t - 7.9) / 0.65));
  const spreading = (t > SPREAD_T0 && t < SPREAD_T1 && spread < 0.985) ? 1 : 0;
  return {
    ribbonScale: 0.04 + 0.96 * pour * (1 - lift),
    ribbonY: 3.55 - 1.05 * pour,
    rad: 0.03 + 0.97 * spread * (1 - 0.035 * set),
    gloss: 0.25 + 0.75 * set,
    set,
    sweepPos: -3.6 + 7.2 * sweep,
    spreading,
    fade,
  };
}

function phaseLabel(t) {
  if (t < POUR_T1) return 'POURING';
  if (t < SPREAD_T1) return 'SPREADING';
  if (t < SWEEP_T1) return 'CRYSTALLISING';
  return 'SET · KNIFE SHINE';
}

// --- Frame loop --------------------------------------------------------------------------------
renderer.setAnimationLoop((ms) => {
  const t = (ms / 1000) % LOOP_T;
  uni.uTime.value = t;
  const s = loopState(t);

  uni.uRad.value = s.rad;
  uni.uGloss.value = s.gloss;
  uni.uSet.value = s.set;
  uni.uSpreading.value = s.spreading;
  uni.uSweepPos.value = s.sweepPos;
  uni.uFade.value = s.fade;

  ribbon.scale.y = s.ribbonScale;
  ribbon.position.y = s.ribbonY;
  ribbon.position.x = 0.7 + Math.sin(t * 2.1) * 0.05;

  const temp = 31.5 - 4.7 * s.set;
  tempEl.textContent = `${temp.toFixed(1)} °C`;
  phaseEl.textContent = phaseLabel(t);
  veil.style.opacity = String(1 - s.fade);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
