/**
 * Torchlit cave flight. A single fullscreen quad raymarches a wandering tunnel:
 * the camera glides forward with scroll progress while a flickering point light
 * (the torch) rides just ahead of it, sweeping warm light over the rock,
 * stalactites and stalagmites. The flame flickers on the wall clock, so the
 * page is never fully settled even when the scroll stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.5;        // internal render scale (software WebGL budget); CSS upscales
const TRAVEL = 62.0;    // metres of cave flown between scroll 0 and 100%
const FLICKER = 1.0;    // overall torch flicker speed multiplier
// In the shader: MAX_STEPS = 64 raymarch steps, STEP_SCALE = 0.65 of the SDF distance.
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uProgress;
uniform float uTravel;
uniform float uFlicker;

const int MAX_STEPS = 64;
const float STEP_SCALE = 0.65;
const float MAX_DIST = 44.0;
const float SURF = 0.0022;

float hash1(float n) {
  return fract(sin(n * 127.1) * 43758.5453123);
}

vec2 pathCenter(float z) {
  return vec2(sin(z * 0.14) * 1.45, cos(z * 0.10) * 1.05 + sin(z * 0.047) * 0.55);
}

float tunnelRadius(float z) {
  return 3.05 + sin(z * 0.21) * 0.5 + sin(z * 0.37 + 2.2) * 0.28;
}

float rockBump(vec3 p) {
  float b = sin(p.x * 2.1 + p.z * 0.8) * 0.5;
  b += sin(p.y * 2.6 - p.z * 1.1 + 1.3) * 0.3;
  b += sin((p.x + p.y) * 3.4 + p.z * 1.9) * 0.2;
  return b;
}

float sdCappedCone(vec3 p, float h, float r1, float r2) {
  vec2 q = vec2(length(p.xz), p.y);
  vec2 k1 = vec2(r2, h);
  vec2 k2 = vec2(r2 - r1, 2.0 * h);
  vec2 ca = vec2(q.x - min(q.x, (q.y < 0.0) ? r1 : r2), abs(q.y) - h);
  vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}

float sceneMap(vec3 p, out float id) {
  id = 0.0;
  vec2 c = pathCenter(p.z);
  float r = tunnelRadius(p.z);
  // The camera marches inside the cavity, so the field must be positive in open
  // air and fall to zero at the rock (distance to the wall measured from within);
  // a negative-inside SDF would break the march on its first step at t = 0.
  float wall = r + 0.12 + 0.11 * rockBump(p * 1.4) - length(p.xy - c);

  float cellZ = floor(p.z / 4.4 + 0.5);
  float zc = cellZ * 4.4;
  float h1 = hash1(cellZ * 7.13);
  float h2 = hash1(cellZ * 3.71);
  vec2 cc = pathCenter(zc);
  float rc = tunnelRadius(zc);

  float lenA = 1.0 + h1 * 1.7;
  float topY = cc.y + rc - 0.2;
  vec3 qa = vec3(p.x - (cc.x + (h1 - 0.5) * 2.1), (p.y - (topY - lenA * 0.5)) / 0.9, p.z - zc);
  float stal = sdCappedCone(qa, lenA * 0.5, 0.02, 0.3 + h2 * 0.22) * 0.85;

  if (h2 > 0.5) {
    float lenB = 0.5 + h1 * 1.1;
    float botY = cc.y - rc + 0.2;
    vec3 qb = vec3(p.x - (cc.x + (h2 - 0.5) * 2.1), (p.y - (botY + lenB * 0.5)) / 0.9, p.z - zc);
    stal = min(stal, sdCappedCone(qb, lenB * 0.5, 0.26 + h1 * 0.18, 0.02) * 0.85);
  }

  if (stal < wall) id = 1.0;
  return min(wall, stal);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.035, -0.035);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

float calcAO(vec3 p, vec3 n) {
  float junk;
  float occ = (0.5 - sceneMap(p + n * 0.4, junk) / 0.4) * 0.55;
  occ += (0.5 - sceneMap(p + n * 1.1, junk) / 1.1) * 0.45;
  return clamp(1.0 - occ, 0.06, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  float camZ = 2.0 + uProgress * uTravel;
  vec2 cNow = pathCenter(camZ);
  vec2 cNext = pathCenter(camZ + 2.6);

  vec3 ro = vec3(cNow.x * 0.82, cNow.y * 0.82 + 0.12 + sin(uTime * 0.5) * 0.05, camZ);
  vec3 fwd = normalize(vec3((cNext.x - cNow.x) * 0.42, (cNext.y - cNow.y) * 0.42, 1.0));
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 rd = normalize(
    fwd * 1.45 +
    right * (uv.x + sin(uTime * 0.21) * 0.06) +
    up * (uv.y + cos(uTime * 0.17) * 0.03));

  vec3 torchPos = ro + fwd * 1.15 + right * 0.52 + up * (-0.32);
  float flick = uFlicker * (0.74 + 0.16 * sin(uTime * 11.0) + 0.1 * sin(uTime * 23.7 + 1.7) + 0.07 * sin(uTime * 5.1 + 3.0));

  float t = 0.0;
  float id = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 pos = ro + rd * t;
    float d = sceneMap(pos, id);
    if (d < SURF * (1.0 + t * 0.5) || t > MAX_DIST) break;
    t += d * STEP_SCALE;
  }

  vec3 bgCol = vec3(0.005, 0.004, 0.006);
  vec3 col;
  if (t > MAX_DIST) {
    col = bgCol;
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    float strata = 0.5 + 0.5 * sin(pos.y * 2.6 + rockBump(pos * 1.8) * 1.2);
    vec3 alb = mix(vec3(0.24, 0.175, 0.135), vec3(0.38, 0.3, 0.23), strata);
    if (id > 0.5) alb = mix(alb, vec3(0.4, 0.35, 0.28), 0.55);

    vec3 ld = torchPos - pos;
    float dist2 = max(dot(ld, ld), 0.02);
    float att = flick * 26.0 / (1.0 + dist2 * 0.55);
    ld *= inversesqrt(dist2);
    float dif = max(dot(n, ld), 0.0);
    vec3 hv = normalize(ld - rd);
    float spe = pow(max(dot(n, hv), 0.0), 24.0) * 0.3;
    float ao = calcAO(pos, n);

    vec3 torchCol = vec3(1.0, 0.52, 0.20);
    col = alb * (torchCol * dif * att + vec3(0.05, 0.058, 0.075) * (0.5 + 0.5 * n.y)) * ao;
    col += torchCol * spe * att * 0.06;
  }

  float fog = 1.0 - exp(-t * 0.06);
  col = mix(col, bgCol, fog);

  // Flame glow billboard at the torch position.
  vec3 toT = torchPos - ro;
  float proj = max(dot(toT, rd), 0.001);
  vec3 perp = toT - rd * proj;
  col += vec3(1.0, 0.45, 0.14) * (flick * 0.5 / (1.0 + dot(perp, perp) * 14.0)) * smoothstep(0.0, 2.0, proj);

  gl_FragColor = vec4(col, 1.0);
}
`;

const VERT = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uResolution: { value: new THREE.Vector2(2, 2) },
  uTime: { value: 0 },
  uProgress: { value: 0 },
  uTravel: { value: TRAVEL },
  uFlicker: { value: FLICKER },
};

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms })
);
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(window.innerWidth * RES));
  const h = Math.max(2, Math.round(window.innerHeight * RES));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
window.addEventListener('resize', resize);
resize();

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});

// Scroll drives the flight directly (no smoothing lag) so each stop frames an exact spot.
ScrollTrigger.create({
  trigger: '[data-track]',
  start: 'top top',
  end: 'bottom bottom',
  onUpdate(self) {
    uniforms.uProgress.value = self.progress;
    readout.textContent = String(Math.round(self.progress * TRAVEL)).padStart(3, '0') + ' m';
    gsap.set(fill, { scaleX: self.progress });
  },
});

// Captions hold at each stop and crossfade while the camera travels. The first
// one is set visible immediately so the page opens on a title.
const captions = [...document.querySelectorAll('[data-caption]')];
const stops = [0, 0.5, 1];
const captionTl = gsap.timeline({
  scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: true },
});
captions.forEach((caption, index) => {
  const stop = stops[index];
  const first = index === 0;
  const last = index === captions.length - 1;
  const hidden = last ? 1 : stop + 0.16;
  if (first) {
    gsap.set(caption, { autoAlpha: 1 });
    captionTl.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, hidden);
  } else {
    const shown = stop - 0.08;
    captionTl
      .fromTo(
        caption,
        { autoAlpha: 0, yPercent: 14 },
        { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' },
        stop - 0.14
      )
      .to(caption, { autoAlpha: 1, duration: Math.max(0.02, hidden - shown) }, shown);
    if (!last) captionTl.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.06, ease: 'power2.in' }, hidden);
  }
});

// Render one frame synchronously so the very first capture is never blank.
renderer.render(scene, camera);
