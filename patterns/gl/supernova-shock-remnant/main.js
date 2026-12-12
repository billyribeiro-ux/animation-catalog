/**
 * Core-collapse supernova, told in one loop.
 *
 * Fourteen thousand particles are strung along pre-baked filament curves, so the remnant
 * reads as lacework instead of a diffuse cloud. A fresnel shell is the outrunning light
 * front, a billboard shader draws the star (steady, imploding, then the cooling remnant),
 * and a dome shader provides faint nebula haze and stars so no frame is empty. All motion
 * is a pure function of the loop clock; the shock flash is a DOM overlay keyed to the same
 * clock.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LOOP_T = 10.5;       // seconds of the full cycle
const STEADY_END = 1.0;    // steady blue burn until here
const COLLAPSE_END = 1.9;  // implosion completes; the shock breaks out here
const SHELL_T = 1.4;       // seconds the shell takes to cross the frame
const LACE_T0 = 0.4;       // ejecta lace starts growing after the burst
const LACE_T1 = 3.0;       // lace fully grown after the burst
const FILAMENTS = 26;      // filament curves in the remnant
const LACE_R = 6.5;        // remnant radius
const STAR_POS = new THREE.Vector3(2.8, 0.15, 0);
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const actEl = document.querySelector('[data-act]');
const flashEl = document.querySelector('[data-flash]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.setClearColor(0x04050a);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
camera.position.set(0, 0.2, 11);
camera.lookAt(1.2, 0.4, 0);

const uni = {
  uTime: { value: 0 },
  uStarBright: { value: 1 },
  uStarScale: { value: 2.6 },
  uHeat: { value: 1 },
  uShellR: { value: 0.01 },
  uShellGain: { value: 0 },
  uGrow: { value: 0.02 },
  uGain: { value: 0 },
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

// --- Deep space dome: haze + stars ---------------------------------------------------------------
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
  varying vec3 vDir;
  ${NOISE}
  void main(){
    vec3 dir = normalize(vDir);
    vec3 col = vec3(0.010, 0.011, 0.016);
    vec2 hp = dir.xz * 2.6 + vec2(dir.y * 1.4);
    float hz = smoothstep(0.48, 0.78, fbm3(hp + 3.7));
    vec3 hazeCol = mix(vec3(0.05, 0.012, 0.05), vec3(0.01, 0.05, 0.05), fbm3(hp * 0.7 + 11.0));
    col += hazeCol * hz * 0.85;
    vec2 sp = hp * 9.0;
    vec2 cell = floor(sp);
    vec2 f = fract(sp);
    float h = hash21(cell);
    vec2 starPos = vec2(0.2 + 0.6 * hash21(cell + 1.3), 0.2 + 0.6 * hash21(cell + 2.7));
    float star = step(0.984, h) * smoothstep(0.20, 0.03, length(f - starPos));
    col += vec3(0.8, 0.85, 1.0) * star * (0.5 + 0.6 * hash21(cell + 4.1));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(80, 32, 24), domeMat));

// --- The star: billboard glow ---------------------------------------------------------------------
const starMat = new THREE.ShaderMaterial({
  uniforms: uni,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  vertexShader: /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform float uStarBright;
  uniform float uHeat;
  uniform float uTime;
  varying vec2 vUv;
  ${NOISE}
  void main(){
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ang = atan(p.y, p.x);
    float edgeFade = smoothstep(1.03, 0.8, r);
    // boiling limb: the rim wanders slowly, so the disc edge never reads as a flat circle
    float wob = (fbm3(vec2(cos(ang), sin(ang)) * 3.2 + uTime * 0.22) - 0.5) * 0.10
              + sin(ang * 9.0 + uTime * 0.8) * 0.015 + sin(ang * 5.0 - uTime * 0.5) * 0.022;
    float rim = 0.52 + wob;
    float disc = smoothstep(rim, rim - 0.1, r);
    // photosphere: white-hot centre cooling to a blue limb, with slow granulation
    float limbT = smoothstep(0.0, rim, r);
    float gran = 0.88 + 0.24 * fbm3(p * 3.2 + uTime * 0.15);
    vec3 blue = vec3(0.55, 0.7, 1.0);
    vec3 cool = mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.6, 0.85), 1.0 - uHeat);
    vec3 col = mix(cool, blue * 1.3, pow(limbT, 2.2)) * mix(1.6, 0.8, limbT) * gran * disc;
    // prominences: bright plasma arcs hugging the rim where it bulges outward
    float bulge = smoothstep(0.015, 0.1, wob + 0.055);
    float prom = exp(-max(0.0, r - rim) * 14.0) * smoothstep(-0.012, 0.02, r - rim * 0.97) * bulge;
    col += mix(vec3(1.0, 0.82, 0.9), blue, 0.35) * prom * 1.4 * (1.0 - disc * 0.55);
    // corona plus a broad halo beyond the limb
    float outR = max(0.0, r - rim);
    col += blue * (exp(-outR * 5.0) * 0.6 + exp(-outR * 1.5) * 0.38) * (1.0 - disc);
    // diffraction rays from the disc edge outward
    float cross = exp(-abs(p.x) * 16.0) * exp(-abs(p.y) * 2.6) + exp(-abs(p.y) * 16.0) * exp(-abs(p.x) * 2.6);
    vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.7071;
    float diag = exp(-abs(q.x) * 22.0) * exp(-abs(q.y) * 3.6) + exp(-abs(q.y) * 22.0) * exp(-abs(q.x) * 3.6);
    col += cool * (cross * 0.85 + diag * 0.35) * smoothstep(rim * 0.85, rim * 1.15, r) * exp(-max(0.0, r - rim) * 1.8) * 1.1;
    col *= edgeFade;
    float a = clamp(max(col.r, max(col.g, col.b)) * 0.85, 0.0, 1.0);
    a = max(a, disc * 0.95) * edgeFade;
    gl_FragColor = vec4(col * uStarBright, a);
  }`,
});
const star = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), starMat);
star.renderOrder = 4;
scene.add(star);

// --- Shock shell: fresnel light front --------------------------------------------------------------
const shellMat = new THREE.ShaderMaterial({
  uniforms: uni,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  blending: THREE.AdditiveBlending,
  side: THREE.FrontSide,
  vertexShader: /* glsl */ `
  varying vec3 vN;
  varying vec3 vWorld;
  void main(){
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uShellGain;
  varying vec3 vN;
  varying vec3 vWorld;
  void main(){
    vec3 V = normalize(cameraPosition - vWorld);
    float ndv = abs(dot(normalize(vN), V));
    float band = pow(1.0 - ndv, 1.2);    // wide, thick shock front instead of a thin rim
    float face = pow(ndv, 3.5);          // soft light filling the sphere behind the front
    vec3 col = mix(vec3(0.82, 0.9, 1.0), vec3(0.98, 0.72, 1.0), band * 0.3);
    vec3 c = col * band * 3.6 + vec3(0.85, 0.9, 1.0) * face * 0.5;
    float a = clamp((band * 0.9 + face * 0.4) * uShellGain, 0.0, 1.0);
    gl_FragColor = vec4(c * uShellGain, a);
  }`,
});
const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), shellMat);
shell.position.copy(STAR_POS);
shell.renderOrder = 3;
scene.add(shell);

// --- Burst bloom: additive halo that swells with the shell so the flash reads as blinding ----------
const burstMat = new THREE.ShaderMaterial({
  uniforms: uni,
  transparent: true,
  depthWrite: false,
  toneMapped: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
  }`,
  fragmentShader: /* glsl */ `
  uniform float uShellGain;
  varying vec2 vUv;
  void main(){
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float g = exp(-r * 3.6) + 0.25 * exp(-r * 1.4);
    vec3 col = mix(vec3(0.82, 0.9, 1.0), vec3(1.0), exp(-r * 5.0)) * g * uShellGain;
    float a = clamp(g * uShellGain * 0.42, 0.0, 1.0) * smoothstep(1.0, 0.65, r);
    gl_FragColor = vec4(col, a);
  }`,
});
const burstGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), burstMat);
burstGlow.renderOrder = 1;
scene.add(burstGlow);

// --- Ejecta lacework: particles strung on filament curves -----------------------------------------
const PALETTE = [
  new THREE.Color(0xff4fa3), // magenta
  new THREE.Color(0x35d2c8), // teal
  new THREE.Color(0xff8a4a), // ember
  new THREE.Color(0x9fc6ff), // ice blue
];
const COUNT = 14000;
const positions = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT);
let ptr = 0;
let seedState = 7;
const srand = () => {
  seedState = (seedState * 16807) % 2147483647;
  return seedState / 2147483647;
};
const dir = new THREE.Vector3();
const perp1 = new THREE.Vector3();
const perp2 = new THREE.Vector3();
for (let f = 0; f < FILAMENTS; f++) {
  dir.set(srand() * 2 - 1, srand() * 1.6 - 0.7, srand() * 2 - 1).normalize();
  perp1.set(-dir.z, 0.2, dir.x).normalize();
  perp2.crossVectors(dir, perp1).normalize();
  const phase = srand() * Math.PI * 2;
  const phase2 = srand() * Math.PI * 2;
  const color = PALETTE[f % PALETTE.length];
  const per = Math.floor(COUNT / FILAMENTS);
  for (let i = 0; i < per && ptr < COUNT; i++) {
    const t = i / per;
    const along = 0.25 + 0.75 * t;
    const w1 = Math.sin(t * 9.0 + phase) * 0.24 * t;
    const w2 = Math.cos(t * 7.0 + phase2) * 0.17 * t;
    const j = 0.05;
    positions[ptr * 3] = (dir.x * along + perp1.x * w1 + perp2.x * w2 + (srand() - 0.5) * j);
    positions[ptr * 3 + 1] = (dir.y * along + perp1.y * w1 + perp2.y * w2 + (srand() - 0.5) * j);
    positions[ptr * 3 + 2] = (dir.z * along + perp1.z * w1 + perp2.z * w2 + (srand() - 0.5) * j);
    colors[ptr * 3] = color.r;
    colors[ptr * 3 + 1] = color.g;
    colors[ptr * 3 + 2] = color.b;
    seeds[ptr] = srand();
    ptr++;
  }
}
const laceGeo = new THREE.BufferGeometry();
laceGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
laceGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
laceGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
const laceMat = new THREE.ShaderMaterial({
  uniforms: uni,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  vertexShader: /* glsl */ `
  uniform float uGrow;
  uniform vec3 uStarPos;
  attribute vec3 aColor;
  attribute float aSeed;
  varying vec3 vColor;
  varying float vSeed;
  void main(){
    vColor = aColor;
    vSeed = aSeed;
    vec3 world = uStarPos + position * uGrow * ${(LACE_R).toFixed(2)};
    vec4 mv = viewMatrix * vec4(world, 1.0);
    gl_PointSize = (0.7 + 1.5 * aSeed) * (95.0 / max(1.0, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`,
  fragmentShader: /* glsl */ `
  uniform float uTime;
  uniform float uGain;
  varying vec3 vColor;
  varying float vSeed;
  void main(){
    float dd = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.04, dd) * uGain * (0.5 + 0.5 * sin(uTime * (1.5 + vSeed * 2.5) + vSeed * 40.0));
    if (a < 0.01) discard;
    gl_FragColor = vec4(vColor * 1.15, a);
  }`,
});
laceMat.uniforms.uStarPos = { value: STAR_POS };
const lace = new THREE.Points(laceGeo, laceMat);
lace.renderOrder = 2;
lace.frustumCulled = false;
scene.add(lace);

// --- Loop clock ------------------------------------------------------------------------------------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth01 = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
const easeOutC = (t) => { const x = clamp01(t); return 1 - Math.pow(1 - x, 3); };

function loopState(t) {
  const pulse = 0.3 * Math.sin(t * 3.9) + 0.08 * Math.sin(t * 9.3);
  let bright = 1.5 + pulse;
  let scale = 12.5 + 0.9 * Math.sin(t * 3.9);
  let heat = 1;
  let shellR = 0.01;
  let shellGain = 0;
  let grow = 0.02;
  let gain = 0;
  let flash = 0;
  if (t < STEADY_END) {
    // act I: the giant fills the frame (disc ~63% of frame height)
  } else if (t < COLLAPSE_END) {
    // act II: the star dims and slips inward but stays huge
    const c = smooth01((t - STEADY_END) / (COLLAPSE_END - STEADY_END));
    bright = 1.5 - 0.4 * c;
    scale = 12.5 - 3.5 * c;
    heat = 1 - 0.15 * c;
  } else {
    const dt = t - COLLAPSE_END;
    bright = 3.6 * Math.exp(-dt * 1.4) + 1.4;
    scale = 1.6;
    heat = 1 - smooth01((dt - 1.0) / 4.0);
    shellR = 0.35 + 5.4 * easeOutC(Math.min(1, dt / SHELL_T)) + Math.max(0, dt - SHELL_T) * 1.2;
    shellGain = 3.2 * Math.exp(-dt * 0.85) + 2.6 * Math.exp(-dt * 4.5);
    // a violent initial shove throws the lace halfway out in <1 s; the drift finishes the remnant
    grow = 0.02 + 0.98 * (0.52 * easeOutC(Math.min(1, dt / 0.8)) + 0.48 * easeOutC((dt - LACE_T0) / LACE_T1))
         + Math.max(0, dt - LACE_T1) * 0.02;
    gain = 1.15 * smooth01(dt / 0.35);
    flash = Math.exp(-dt * 4.0);
  }
  return { bright, scale, heat, shellR, shellGain, grow, gain: Math.min(1.35, gain * 1.2), flash };
}

function actLabel(t) {
  if (t < STEADY_END) return 'ACT I — STEADY BURN';
  if (t < COLLAPSE_END) return 'ACT II — COLLAPSE';
  if (t < COLLAPSE_END + SHELL_T) return 'ACT III — SHOCK BREAKOUT';
  return 'ACT IV — REMNANT';
}

renderer.setAnimationLoop((ms) => {
  const t = (ms / 1000) % LOOP_T;
  uni.uTime.value = t;
  const s = loopState(t);

  uni.uStarBright.value = s.bright;
  uni.uStarScale.value = s.scale;
  uni.uHeat.value = s.heat;
  uni.uShellR.value = s.shellR;
  uni.uShellGain.value = s.shellGain;
  uni.uGrow.value = s.grow;
  uni.uGain.value = s.gain;

  star.position.copy(STAR_POS);
  star.scale.setScalar(s.scale);
  star.quaternion.copy(camera.quaternion);
  shell.scale.setScalar(Math.max(0.01, s.shellR));
  burstGlow.position.copy(STAR_POS);
  burstGlow.scale.setScalar(Math.max(2.2, s.shellR * 1.9));
  burstGlow.quaternion.copy(camera.quaternion);

  flashEl.style.opacity = String(Math.min(0.85, s.flash));
  actEl.textContent = actLabel(t);

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
