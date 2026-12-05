/**
 * Torchlit cave flight. A single fullscreen quad raymarches a wandering tunnel:
 * the camera glides forward with scroll progress while a flickering point light
 * (the torch) rides just ahead of it, raking warm light over high-relief rock,
 * stalactites and stalagmites that fall away into darkness. The flame flickers on
 * the wall clock, so the page is never fully settled even when the scroll stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RES = 0.62;       // internal render scale (software WebGL budget); CSS upscales
const TRAVEL = 62.0;    // metres of cave flown between scroll 0 and 100%
const FLICKER = 1.0;    // overall torch flicker speed multiplier
// In the shader: MAX_STEPS = 64 raymarch steps, STEP_SCALE = 0.7 of the SDF distance.
// ---------------------------------------------------------------------------------------------

const FRAG = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uProgress;
uniform float uTravel;
uniform float uFlicker;

const int MAX_STEPS = 64;
const float STEP_SCALE = 0.7;
const float MAX_DIST = 34.0;
const float SURF = 0.0016;

float hash1(float n) {
  return fract(sin(n * 127.1) * 43758.5453123);
}

vec2 pathCenter(float z) {
  return vec2(sin(z * 0.14) * 1.45, cos(z * 0.10) * 1.05 + sin(z * 0.047) * 0.55);
}

float tunnelRadius(float z) {
  return 2.55 + sin(z * 0.21) * 0.42 + sin(z * 0.37 + 2.2) * 0.25;
}

float rockBump(vec3 p) {
  float b = sin(p.x * 1.7 + p.z * 0.9) * sin(p.y * 1.9 - p.z * 0.6) * 0.55;
  b += sin(p.x * 4.3 + p.y * 3.1 - p.z * 2.2) * 0.28;
  b += sin(p.y * 6.7 + p.z * 4.1 + 1.3) * sin(p.x * 5.3 - p.z * 3.7) * 0.17;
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
  float wall = r + 0.16 + 0.24 * rockBump(p * 1.15) - length(p.xy - c);

  float cellZ = floor(p.z / 4.4 + 0.5);
  float zc = cellZ * 4.4;
  float h1 = hash1(cellZ * 7.13);
  float h2 = hash1(cellZ * 3.71);
  vec2 cc = pathCenter(zc);
  float rc = tunnelRadius(zc);

  float lenA = 1.4 + h1 * 2.1;
  float topY = cc.y + rc - 0.15;
  vec3 qa = vec3(p.x - (cc.x + (h1 - 0.5) * 3.2), (p.y - (topY - lenA * 0.5)) / 0.9, p.z - zc);
  float stal = sdCappedCone(qa, lenA * 0.5, 0.03, 0.34 + h2 * 0.3) * 0.85;

  if (h2 > 0.35) {
    float lenB = 0.7 + h1 * 1.3;
    float botY = cc.y - rc + 0.15;
    vec3 qb = vec3(p.x - (cc.x + (h2 - 0.5) * 2.6), (p.y - (botY + lenB * 0.5)) / 0.9, p.z - zc);
    stal = min(stal, sdCappedCone(qb, lenB * 0.5, 0.3 + h1 * 0.2, 0.03) * 0.85);
  }

  if (stal < wall) id = 1.0;
  return min(wall, stal);
}

vec3 calcNormal(vec3 p) {
  const vec2 e = vec2(0.03, -0.03);
  float junk;
  return normalize(
    e.xyy * sceneMap(p + e.xyy, junk) +
    e.yyx * sceneMap(p + e.yyx, junk) +
    e.yxy * sceneMap(p + e.yxy, junk) +
    e.xxx * sceneMap(p + e.xxx, junk));
}

float calcAO(vec3 p, vec3 n) {
  float junk;
  float occ = (0.5 - sceneMap(p + n * 0.35, junk) / 0.35) * 0.6;
  occ += (0.5 - sceneMap(p + n * 1.0, junk) / 1.0) * 0.4;
  return clamp(1.0 - occ, 0.05, 1.0);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
  float camZ = 2.0 + uProgress * uTravel;
  vec2 cNow = pathCenter(camZ);
  vec2 cNext = pathCenter(camZ + 2.6);

  vec3 ro = vec3(cNow.x * 0.75, cNow.y * 0.75 + 0.1 + sin(uTime * 0.5) * 0.05, camZ);
  vec3 fwd = normalize(vec3((cNext.x - cNow.x) * 0.45, (cNext.y - cNow.y) * 0.45, 1.0));
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = normalize(cross(fwd, right) + right * sin(uTime * 0.13) * 0.04);
  vec3 rd = normalize(
    fwd * 1.5 +
    right * (uv.x + sin(uTime * 0.21) * 0.06) +
    up * (uv.y + cos(uTime * 0.17) * 0.03));

  vec3 torchPos = ro + fwd * 1.15 + right * 0.52 + up * (-0.34);
  torchPos += up * (sin(uTime * 9.3) * 0.03 + sin(uTime * 21.7) * 0.02);
  float flick = uFlicker * (0.78 + 0.14 * sin(uTime * 11.0) + 0.1 * sin(uTime * 23.7 + 1.7) + 0.06 * sin(uTime * 5.1 + 3.0));

  float t = 0.0;
  float id = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    vec3 pos = ro + rd * t;
    float d = sceneMap(pos, id);
    if (d < SURF * (1.0 + t * 0.35) || t > MAX_DIST) break;
    t += d * STEP_SCALE;
  }

  vec3 bgCol = vec3(0.012, 0.008, 0.006);
  vec3 col;
  if (t > MAX_DIST) {
    col = bgCol;
  } else {
    vec3 pos = ro + rd * t;
    vec3 n = calcNormal(pos);
    float strata = sin(pos.y * 3.1 + rockBump(pos * 2.1) * 2.0) * 0.5 + 0.5;
    float speck = (0.5 + 0.5 * sin(pos.x * 9.7 + pos.y * 6.3) * sin(pos.y * 8.9 - pos.z * 7.1)) * 0.12;
    vec3 alb = mix(vec3(0.16, 0.115, 0.085), vec3(0.30, 0.23, 0.165), strata) * (0.86 + speck);
    if (id > 0.5) alb = mix(alb, vec3(0.34, 0.28, 0.21), 0.5);

    vec3 ld = torchPos - pos;
    float dist2 = max(dot(ld, ld), 0.02);
    float att = flick * 34.0 / (1.0 + dist2 * 0.8);
    ld *= inversesqrt(dist2);
    float dif = max(dot(n, ld), 0.0);
    vec3 hv = normalize(ld - rd);
    float spe = pow(max(dot(n, hv), 0.0), 26.0) * 0.35;
    float ao = calcAO(pos, n);

    vec3 torchCol = vec3(1.0, 0.55, 0.22);
    col = alb * (torchCol * dif * att + vec3(0.06, 0.066, 0.092) * (0.4 + 0.6 * n.y)) * ao;
    col += torchCol * spe * att * 0.05;
  }

  float fog = 1.0 - exp(-t * 0.055);
  col = mix(col, bgCol, fog);

  // Flame billboard at the torch: a tight hot core and a modest warm halo.
  vec3 toT = torchPos - ro;
  float proj = dot(toT, rd);
  if (proj > 0.0) {
    vec3 perp = toT - rd * proj;
    float d2 = dot(perp, perp);
    col += vec3(1.0, 0.5, 0.16) * (flick * 0.32 / (1.0 + d2 * 26.0));
    col += vec3(1.0, 0.85, 0.5) * (flick * 0.9 / (1.0 + d2 * 160.0));
  }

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
