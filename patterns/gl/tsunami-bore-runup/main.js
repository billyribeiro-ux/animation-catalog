/**
 * Tsunami drawdown and bore run-up.
 *
 * One shore, two shader planes and a sky dome. The terrain height field is shared between
 * the sand and the water so the waterline follows the reef exactly (the water fragment
 * discards wherever the terrain rises above the surface). A click starts the quake: the sea
 * level drops and bares the glistening flat, a silt-brown bore crest travels across it with
 * spray at the lip, then flood water rises and settles.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SEA_LEVEL = 0.18;    // resting sea level (world units)
const DRAIN_LEVEL = -1.5;  // how far the sea draws down after the quake
const FLOOD_LEVEL = 0.85;  // level the plain settles at after the bore
const DRAIN_T0 = 0.15;     // seconds after click when the drawdown starts
const DRAIN_T1 = 0.95;     // seconds after click when the flat is fully bared
const BORE_T0 = 0.9;       // seconds after click when the bore leaves the reef edge
const BORE_T1 = 2.6;       // seconds after click when the bore reaches the berm
const BORE_START_D = 58;   // seaward distance the bore starts from
const BORE_TRAVEL = 62;    // how far the bore front travels
const BORE_HEIGHT = 3.0;   // crest height of the bore
const FLOOD_T0 = 2.5;      // seconds after click when flood water starts rising
const FLOOD_T1 = 3.6;      // seconds after click when the flood settles
const WAVE_AMP = 0.16;     // ambient wave height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');
const clockEl = document.querySelector('[data-clock]');
const button = document.querySelector('.quake-btn');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.setClearColor(0xdfe5de);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 400);
const CAM_POS = new THREE.Vector3(-24, 6.5, -26);
const CAM_TGT = new THREE.Vector3(8, -0.5, -2);
camera.position.copy(CAM_POS);

const SUN_DIR = new THREE.Vector3(-0.38, 0.42, -0.62).normalize();
const HORIZON = new THREE.Color(0.84, 0.79, 0.62);

const uni = {
  uTime: { value: 0 },
  uLevel: { value: SEA_LEVEL },
  uWet: { value: SEA_LEVEL },
  uBoreFront: { value: 200 },
  uBoreAmp: { value: 0 },
  uBoreHeight: { value: BORE_HEIGHT },
  uSilt: { value: 0 },
  uWave: { value: 1 },
  uHorizon: { value: HORIZON },
  uSunDir: { value: SUN_DIR },
};

// Shared GLSL: hashes, noise, and the terrain height field both planes sample.
const NOISE = /* glsl */ `
float hash21(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float vnoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
             mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm3(vec2 p){ float s = 0.0; float a = 0.5; for (int k = 0; k < 3; k++){ s += a * vnoise(p); p = p * 2.13 + 7.7; a *= 0.5; } return s; }
float terrainH(vec2 p){
  float d = -p.y;                                        // seaward distance
  float h = (vnoise(p * vec2(0.6, 0.14)) - 0.5) * 0.22;  // sand ripple
  float reefBand = smoothstep(4.0, 9.0, d) * (1.0 - smoothstep(30.0, 40.0, d));
  h += reefBand * (fbm3(p * 0.24) - 0.45) * 1.6;         // reef rocks on the flat
  h += (1.0 - smoothstep(-9.0, 6.0, d)) * 3.4;           // beach berm behind the camera side
  h -= smoothstep(38.0, 85.0, d) * 2.4;                  // sea floor falls away
  return h;
}
`;

// --- Terrain ----------------------------------------------------------------------------------
const terrainMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: /* glsl */ `
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vH;
  ${NOISE}
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    float h = terrainH(world.xz);
    world.y = h;
    vWorld = world.xyz;
    vH = h;
    float e = 0.55;
    float hx = terrainH(world.xz + vec2(e, 0.0));
    float hz = terrainH(world.xz + vec2(0.0, e));
    vNormal = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e));
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uLevel;
  uniform float uWet;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform float uTime;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vH;
  ${NOISE}
  void main(){
    float rock = smoothstep(4.0, 9.0, -vWorld.z) * (1.0 - smoothstep(30.0, 40.0, -vWorld.z));
    vec3 sand = vec3(0.70, 0.58, 0.34) * (0.9 + 0.2 * vnoise(vWorld.xz * 1.4));
    vec3 rockC = vec3(0.20, 0.185, 0.165) * (0.8 + 0.5 * fbm3(vWorld.xz * 0.7));
    vec3 col = mix(sand, rockC, clamp(rock * 1.3, 0.0, 1.0));
    float wetM = (1.0 - smoothstep(0.02, 0.24, vH - uWet)) * 0.8;
    col = mix(col, vec3(0.15, 0.11, 0.065), wetM);
    float diff = max(dot(vNormal, normalize(uSunDir)), 0.0) * 0.95 + 0.28;
    col *= diff;
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 H = normalize(normalize(uSunDir) + V);
    float glint = pow(max(dot(vNormal, H), 0.0), 60.0) * wetM * (0.4 + 0.6 * vnoise(vWorld.xz * 9.0 + uTime));
    col += vec3(1.0, 0.95, 0.8) * glint * 0.9;
    col = mix(col, uHorizon, smoothstep(60.0, 115.0, length(vWorld.xz - cameraPosition.xz)));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const terrain = new THREE.Mesh(new THREE.PlaneGeometry(200, 150, 150, 100), terrainMat);
terrain.rotation.x = -Math.PI / 2;
terrain.position.z = -12;
scene.add(terrain);

// --- Water ------------------------------------------------------------------------------------
const waterMat = new THREE.ShaderMaterial({
  uniforms: uni,
  vertexShader: /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform float uBoreFront;
  uniform float uBoreAmp;
  uniform float uBoreHeight;
  uniform float uWave;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vWaterY;
  varying float vTerr;
  ${NOISE}
  float waterSurface(vec2 wp){
    float d = -wp.y;
    float bd = d - uBoreFront;
    float bore = uBoreAmp * uBoreHeight * exp(-bd * bd * 0.010);
    float chop = uBoreAmp * (vnoise(vec2(wp.x * 0.5, bd * 0.4) + uTime * 1.4) - 0.5) * 0.7 * exp(-bd * bd * 0.003);
    float waves = (sin(wp.x * 0.33 + uTime * 1.15) + sin(wp.x * 0.14 - uTime * 0.8) * 0.55
                 + sin(d * 0.23 + uTime * 0.95) * 0.75) * ${WAVE_AMP.toFixed(2)} * uWave;
    return uLevel + bore + chop * 0.45 + waves;
  }
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    float y = waterSurface(world.xz);
    world.y = y;
    vWorld = world.xyz;
    vWaterY = y;
    vTerr = terrainH(world.xz);
    float e = 0.55;
    float yx = waterSurface(world.xz + vec2(e, 0.0));
    float yz = waterSurface(world.xz + vec2(0.0, e));
    vNormal = normalize(vec3(-(yx - y) / e, 1.0, -(yz - y) / e));
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform float uBoreFront;
  uniform float uBoreAmp;
  uniform float uBoreHeight;
  uniform float uSilt;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying float vWaterY;
  varying float vTerr;
  ${NOISE}
  void main(){
    if (vTerr > vWaterY + 0.03) discard;
    float depth = max(vWaterY - vTerr, 0.0);
    float bd = (-vWorld.z) - uBoreFront;
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 col = mix(vec3(0.02, 0.50, 0.45), vec3(0.006, 0.075, 0.14), clamp(depth * 0.55, 0.0, 1.0));
    float siltM = uSilt * exp(-bd * bd * 0.0035) + uSilt * 0.3 * smoothstep(2.0, 20.0, -bd) * exp(-bd * bd * 0.0007);
    col = mix(col, vec3(0.28, 0.18, 0.07), clamp(siltM, 0.0, 1.0));
    float lip = uBoreAmp * smoothstep(uBoreHeight * 0.30, uBoreHeight * 0.85, vWaterY - uLevel);
    float shore = (1.0 - smoothstep(0.04, 0.34, depth)) * (0.4 + 0.6 * vnoise(vWorld.xz * vec2(1.7, 1.2) + uTime * 0.8));
    float foam = max(lip, shore * (1.0 - clamp(siltM, 0.0, 1.0) * 0.45));
    col = mix(col, vec3(0.93, 0.96, 0.94), clamp(foam, 0.0, 1.0));
    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float glint = pow(max(dot(vNormal, H), 0.0), 70.0) * (0.35 + 0.65 * vnoise(vWorld.xz * 7.0 + uTime * 0.6));
    col += vec3(1.0, 0.92, 0.72) * glint * (1.25 - clamp(siltM, 0.0, 1.0) * 0.55);
    col = mix(col, uHorizon, smoothstep(60.0, 115.0, length(vWorld.xz - cameraPosition.xz)));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(190, 120, 170, 108), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.z = -12;
water.position.y = -0.02;
scene.add(water);

// --- Sky dome ---------------------------------------------------------------------------------
const skyMat = new THREE.ShaderMaterial({
  uniforms: uni,
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
  varying vec3 vDir;
  void main(){
    vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform vec3 uSunDir;
  uniform vec3 uHorizon;
  varying vec3 vDir;
  void main(){
    vec3 dir = normalize(vDir);
    vec3 top = vec3(0.19, 0.42, 0.62);
    float up = clamp(dir.y * 2.3, 0.0, 1.0);
    vec3 col = mix(uHorizon, top, pow(up, 0.8));
    col = mix(uHorizon * 0.92, col, smoothstep(-0.12, 0.03, dir.y));
    float sun = pow(max(dot(dir, normalize(uSunDir)), 0.0), 80.0) * 0.85 + pow(max(dot(dir, normalize(uSunDir)), 0.0), 7.0) * 0.28;
    col += vec3(1.0, 0.85, 0.58) * sun;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 32, 16), skyMat);
scene.add(sky);

// --- Spray at the bore crest -------------------------------------------------------------------
const SPRAY_COUNT = 240;
const sprayPos = new Float32Array(SPRAY_COUNT * 3);
const spraySeed = new Float32Array(SPRAY_COUNT * 2);
for (let i = 0; i < SPRAY_COUNT; i++) {
  spraySeed[i * 2] = Math.random();
  spraySeed[i * 2 + 1] = 0.6 + Math.random() * 0.8;
  sprayPos[i * 3] = -44 + Math.random() * 88;
  sprayPos[i * 3 + 1] = 0;
  sprayPos[i * 3 + 2] = 0;
}
const sprayGeo = new THREE.BufferGeometry();
sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
const sprayMat = new THREE.ShaderMaterial({
  uniforms: { uAmp: { value: 0 } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  vertexShader: /* glsl */ `
  uniform float uAmp;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = (2.2 + 2.6 * fract(position.x * 0.31)) * uAmp * (140.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uAmp;
  void main(){
    float dd = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, dd) * uAmp * 0.85;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0, 0.99, 0.95), a);
  }`,
});
const spray = new THREE.Points(sprayGeo, sprayMat);
spray.frustumCulled = false;
scene.add(spray);

// --- Sequence ----------------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const easeOutQ = (t) => { const x = clamp01(t); return 1 - (1 - x) * (1 - x); };

let clickTime = -1;

function phaseState(e) {
  let level = SEA_LEVEL;
  let wet = SEA_LEVEL;
  let boreFront = 200;
  let boreAmp = 0;
  let silt = 0;
  let wave = 1;
  let shake = 0;
  if (e >= 0) {
    level = SEA_LEVEL + (DRAIN_LEVEL - SEA_LEVEL) * smooth01((e - DRAIN_T0) / (DRAIN_T1 - DRAIN_T0));
    if (e > FLOOD_T0) {
      const flood = smooth01((e - FLOOD_T0) / (FLOOD_T1 - FLOOD_T0));
      level = DRAIN_LEVEL + (FLOOD_LEVEL - DRAIN_LEVEL) * flood;
      wave = Math.max(0.32, 1 - flood * 0.7);
    }
    wet = Math.max(SEA_LEVEL, level);
    const run = easeOutQ((e - BORE_T0) / (BORE_T1 - BORE_T0));
    boreFront = BORE_START_D - BORE_TRAVEL * run;
    boreAmp = smooth01((e - BORE_T0) / 0.25) * (1 - smooth01((e - BORE_T1 - 0.1) / 0.4));
    silt = boreAmp;
    shake = Math.pow(Math.max(0, 1 - e / 0.55), 2) * 0.34;
  }
  return { level, wet, boreFront, boreAmp, silt, wave, shake };
}

function phaseLabel(e) {
  if (e < 0) return 'SLACK WATER · SEA +0.2 M';
  if (e < 0.9) return 'QUAKE · SEA DRAWING DOWN';
  if (e < 1.3) return 'REEF BARE · SEA −1.5 M';
  if (e < BORE_T1) return 'BORE RUNNING · CREST +3.0 M';
  if (e < FLOOD_T1) return 'FLOODING · SETTLING';
  return 'STILL WATER · PLAIN FLOODED';
}

button.addEventListener('click', () => {
  clickTime = clock;
});

// --- Frame loop --------------------------------------------------------------------------------
let clock = 0;
let prev = 0;

renderer.setAnimationLoop((ms) => {
  const now = ms / 1000;
  clock = now;
  uni.uTime.value = now;
  const e = clickTime >= 0 ? now - clickTime : -1;
  const s = phaseState(e);

  uni.uLevel.value = s.level;
  uni.uWet.value = s.wet;
  uni.uBoreFront.value = s.boreFront;
  uni.uBoreAmp.value = s.boreAmp;
  uni.uSilt.value = s.silt;
  uni.uWave.value = s.wave;
  sprayMat.uniforms.uAmp.value = s.boreAmp;

  // crest spray follows the bore front
  for (let i = 0; i < SPRAY_COUNT; i++) {
    const ph = spraySeed[i * 2];
    const spd = spraySeed[i * 2 + 1];
    const t = (now * 0.9 * spd + ph * 7.0) % 1;
    sprayPos[i * 3 + 1] = BORE_HEIGHT * 0.85 - 0.2 + t * 2.6 - t * t * 3.0;
    sprayPos[i * 3 + 2] = -s.boreFront + (ph - 0.5) * 3.6 + t * 1.6;
  }
  sprayGeo.attributes.position.needsUpdate = true;

  camera.position.set(
    CAM_POS.x + Math.sin(now * 47.0) * s.shake,
    CAM_POS.y + Math.sin(now * 61.0 + 1.7) * s.shake * 0.7,
    CAM_POS.z + Math.sin(now * 53.0) * s.shake * 0.5,
  );
  camera.lookAt(CAM_TGT);

  phaseEl.textContent = phaseLabel(e);
  clockEl.textContent = e >= 0 ? `T+${e.toFixed(1)}S` : 'T−IDLE';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
