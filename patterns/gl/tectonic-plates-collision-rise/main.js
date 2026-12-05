/**
 * Two tectonic plates drift together as you scroll, and the seam buckles a mountain
 * range upward.
 *
 * The terrain is one displaced plane driven entirely in a vertex shader: each half slides
 * toward the seam with progress while a ridged-multifractal heightfield grows and widens
 * around the collision line. Normals are rebuilt from finite differences of the same
 * height function, so lighting, snow lines and fog follow the fold as it rises.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the scene lags behind the scroll
const RISE = 4.4; // metres the range can lift at full collision
const RIDGE_WIDTH = 5.2; // half-width of the orogen at 100%
const SHIFT = 2.0; // how far each plate slides toward the seam
const CONVERGENCE = 64; // kilometres shown at 100% in the readout
const SUN_DIR = [-0.52, 0.3, 0.42]; // low evening sun
// ---------------------------------------------------------------------------------------------

const NOISE = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + a0.y * x0.y;
  g.yz = a0.yz * x12.xz + h.yx * x12.yw;
  return 130.0 * dot(m, g);
}
`;

const terrainVert = /* glsl */ `
uniform float uProgress;
uniform float uShift;
uniform float uRise;
uniform float uRidgeWidth;
varying vec3 vNormal;
varying vec3 vPos;
varying float vDist;
varying float vH;
${NOISE}
float ridged(vec2 p) {
  float v = 0.0;
  float a = 0.55;
  float w = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(snoise(p));
    n = n * n;
    n *= w;
    w = clamp(n * 1.6, 0.0, 1.0);
    v += n * a;
    a *= 0.5;
    p = p * 2.13 + 11.7;
  }
  return v;
}
float heightAt(float x, float z) {
  float amp = uRise * (0.3 + 0.7 * uProgress);
  float halfW = mix(1.4, uRidgeWidth, uProgress);
  float env = exp(-(x * x) / (halfW * halfW));
  float base = ridged(vec2(x * 0.5 + 4.2, z * 0.33));
  float detail = ridged(vec2(x * 1.9, z * 1.4 + 7.0));
  float hgt = amp * env * (0.2 + 0.85 * base) + amp * 0.45 * env * detail;
  hgt += 0.22 * snoise(vec2(x * 0.18, z * 0.18));
  float trench = exp(-(x * x) / 1.2) * (1.0 - smoothstep(0.05, 0.5, uProgress));
  hgt -= 0.8 * trench;
  return hgt;
}
void main() {
  vec3 p = position;
  float side = sign(p.x);
  p.x -= side * uShift * uProgress * smoothstep(0.0, 2.5, abs(p.x));
  float e = 0.28;
  float hgt = heightAt(p.x, p.z);
  float hx = heightAt(p.x + e, p.z);
  float hz = heightAt(p.x, p.z + e);
  p.y += hgt;
  vNormal = normalize(vec3(hgt - hx, e, hgt - hz));
  vH = hgt;
  vPos = p;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vDist = -mv.z;
  gl_Position = projectionMatrix * mv;
}
`;

const terrainFrag = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uFogColor;
varying vec3 vNormal;
varying vec3 vPos;
varying float vDist;
varying float vH;
${NOISE}
void main() {
  vec3 nrm = normalize(vNormal);
  float slope = 1.0 - nrm.y;
  vec3 moss = vec3(0.33, 0.38, 0.24);
  vec3 rock = vec3(0.44, 0.40, 0.36);
  vec3 snow = vec3(0.90, 0.92, 0.95);
  vec3 col = mix(moss, rock, smoothstep(0.3, 1.5, vH));
  float snowLine = 1.9 + 0.5 * snoise(vPos.xz * 0.16);
  float snowy = smoothstep(snowLine, snowLine + 0.55, vH) * (1.0 - smoothstep(0.16, 0.5, slope));
  col = mix(col, snow, snowy);
  float dif = max(dot(nrm, uSunDir), 0.0);
  vec3 light = vec3(1.0, 0.72, 0.48) * (0.25 + 1.05 * dif) + vec3(0.36, 0.34, 0.46) * (0.35 + 0.35 * nrm.y);
  col *= light;
  col = mix(col, uFogColor, smoothstep(22.0, 78.0, vDist));
  gl_FragColor = vec4(col, 1.0);
}
`;

const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const skyFrag = /* glsl */ `
uniform vec3 uSunDir;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  vec3 col = mix(vec3(0.86, 0.57, 0.40), vec3(0.16, 0.17, 0.27), smoothstep(0.02, 0.5, d.y));
  col = mix(vec3(0.42, 0.33, 0.36), col, smoothstep(-0.25, 0.02, d.y));
  float sunDot = max(dot(d, uSunDir), 0.0);
  col += vec3(1.0, 0.62, 0.35) * pow(sunDot, 30.0) * 0.9;
  col += vec3(0.9, 0.5, 0.3) * pow(sunDot, 3.5) * 0.22;
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.NoToneMapping;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 200);

const sunDir = new THREE.Vector3(...SUN_DIR).normalize();
const fogColor = new THREE.Color(0.86, 0.57, 0.4);

const uniforms = {
  uProgress: { value: 0 },
  uShift: { value: SHIFT },
  uRise: { value: RISE },
  uRidgeWidth: { value: RIDGE_WIDTH },
  uSunDir: { value: sunDir },
  uFogColor: { value: fogColor },
};

const terrain = new THREE.Mesh(
  new THREE.PlaneGeometry(52, 34, 150, 104).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms,
    vertexShader: terrainVert,
    fragmentShader: terrainFrag,
  })
);
scene.add(terrain);

const sky = new THREE.Mesh(
  new THREE.SphereGeometry(92, 28, 18),
  new THREE.ShaderMaterial({
    uniforms: { uSunDir: { value: sunDir } },
    vertexShader: skyVert,
    fragmentShader: skyFrag,
    side: THREE.BackSide,
    depthWrite: false,
  })
);
scene.add(sky);

// Camera keyframes: survey from above, arrive at eye level under the crest.
const CAM_A = new THREE.Vector3(0.5, 21, 27);
const CAM_B = new THREE.Vector3(-3.4, 5.0, 17.5);
const LOOK_A = new THREE.Vector3(0, 0.5, 0);
const LOOK_B = new THREE.Vector3(0, 3.6, -1.5);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const captions = [...document.querySelectorAll('[data-caption]')];
gsap.set(captions, { autoAlpha: 0, y: 26 });
gsap.set(captions[0], { autoAlpha: 1, y: 0 }); // the first caption is on screen at scroll 0
timeline
  .to(captions[0], { autoAlpha: 0, y: -18, duration: 0.06, ease: 'power2.in' }, 0.26)
  .to(captions[1], { autoAlpha: 1, y: 0, duration: 0.08, ease: 'power2.out' }, 0.4)
  .to(captions[1], { autoAlpha: 0, y: -18, duration: 0.06, ease: 'power2.in' }, 0.64)
  .to(captions[2], { autoAlpha: 1, y: 0, duration: 0.1, ease: 'power2.out' }, 0.8);

function apply(progress) {
  uniforms.uProgress.value = progress;
  const k = progress * progress * (3 - 2 * progress);
  camera.position.lerpVectors(CAM_A, CAM_B, k);
  const look = new THREE.Vector3().lerpVectors(LOOK_A, LOOK_B, k);
  camera.lookAt(look);
  readout.textContent = `CONV ${(progress * CONVERGENCE).toFixed(1)} KM · CREST ${String(
    Math.round(180 + progress * progress * 2450)
  ).padStart(4, '0')} M`;
}

apply(0);
renderer.render(scene, camera);

renderer.setAnimationLoop(() => {
  apply(move.progress);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
