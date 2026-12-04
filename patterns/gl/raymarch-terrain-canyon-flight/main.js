/**
 * Procedural FBM canyon terrain flythrough with atmospheric perspective.
 *
 * A scroll-scrubbed flight path guides a raymarched camera down a winding sandstone gorge.
 * Horizontal geological strata, low golden-hour sunlight, river reflection and exponential
 * sun-inscatter haze give strong depth cues across the entire scroll journey.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.65; // internal resolution multiplier for terrain raymarching
const FLIGHT_DISTANCE = 34.0; // world distance flown along the canyon
const SCRUB = 0.65; // seconds the camera eases behind the scroll
const TERRACE_STEPS = 3.1; // stratification frequency of sandstone ledges
const HAZE_DENSITY = 0.021; // exponential atmospheric perspective density
const BANK_ANGLE = 0.34; // camera roll angle when banking through curves
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const altOut = document.querySelector('[data-alt]');
const distOut = document.querySelector('[data-dist]');
const hdgOut = document.querySelector('[data-hdg]');
const fillEl = document.querySelector('[data-fill]');
const pctEl = document.querySelector('[data-pct]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform float uProgress;
  uniform vec2 uRes;
  uniform float uFlightDist;
  uniform float uTerrace;
  uniform float uHaze;
  uniform float uBank;

  mat2 rot2(float a) {
    float c = cos(a);
    float s = sin(a);
    return mat2(c, -s, s, c);
  }

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm2(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise2(p);
      p = m * p * 2.03 + vec2(11.3, 7.1);
      amp *= 0.5;
    }
    return v;
  }

  // Winding canyon river centerline.
  float canyonPath(float z) {
    return sin(z * 0.145) * 4.2 + cos(z * 0.068) * 2.4;
  }

  float terrainHeight(vec2 xz) {
    float cx = canyonPath(xz.y);
    float distRiver = abs(xz.x - cx);

    // Broad terraced gorge walls rising away from the valley floor.
    float wall = smoothstep(1.1, 6.4, distRiver);
    float nMacro = fbm2(xz * 0.085);
    float nDetail = fbm2(xz * 0.34 + vec2(4.2, -1.9));

    float rawH = wall * (4.9 + nMacro * 4.4) + nDetail * (0.28 + wall * 1.15);

    // Smooth sandstone terracing along steep canyon faces.
    float strata = rawH * uTerrace;
    float terraced = (floor(strata) + smoothstep(0.15, 0.88, fract(strata))) / uTerrace;
    float h = mix(rawH, terraced, 0.58 * wall);

    // Flat alluvial floor near river.
    return max(h, 0.16);
  }

  vec3 terrainNormal(vec2 xz, float dist) {
    float eps = max(0.04, dist * 0.0045);
    float hL = terrainHeight(xz - vec2(eps, 0.0));
    float hR = terrainHeight(xz + vec2(eps, 0.0));
    float hD = terrainHeight(xz - vec2(0.0, eps));
    float hU = terrainHeight(xz + vec2(0.0, eps));
    return normalize(vec3(hL - hR, 2.0 * eps, hD - hU));
  }

  float softShadow(vec3 ro, vec3 sunDir) {
    float sh = 1.0;
    float t = 0.45;
    for (int i = 0; i < 12; i++) {
      vec3 p = ro + sunDir * t;
      float h = terrainHeight(p.xz);
      float diff = p.y - h;
      if (diff < 0.0) return 0.18;
      sh = min(sh, 3.2 * diff / t);
      t += max(0.55, diff * 0.55);
    }
    return clamp(sh, 0.18, 1.0);
  }

  vec3 acesTone(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

    float z = uProgress * uFlightDist;
    float x = canyonPath(z);
    float xAhead = canyonPath(z + 5.5);
    float dx = (canyonPath(z + 1.2) - canyonPath(z - 1.2)) * 0.4;

    // Altitude swoops into the gorge at mid-scroll, then climbs to an overlook at the end.
    float alt = 2.65 - sin(uProgress * 3.14159) * 0.95 + smoothstep(0.65, 1.0, uProgress) * 2.55;
    vec3 ro = vec3(x, alt, z);
    vec3 target = vec3(xAhead, alt - 0.55 - smoothstep(0.65, 1.0, uProgress) * 0.45, z + 6.5);

    vec3 fwd = normalize(target - ro);
    vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
    vec3 up = cross(right, fwd);

    // Subtle banked roll aligned with canyon curvature.
    vec2 rUv = rot2(-dx * uBank) * uv;
    vec3 rd = normalize(fwd * 1.48 + right * rUv.x + up * rUv.y);

    // Warm golden-hour low sun ahead and slightly right.
    vec3 sunDir = normalize(vec3(0.46, 0.27 + uProgress * 0.06, 0.84));

    // Sky gradient + solar glow.
    float sunAmt = max(dot(rd, sunDir), 0.0);
    vec3 skyTop = vec3(0.16, 0.25, 0.42);
    vec3 skyHorizon = vec3(0.95, 0.56, 0.34);
    vec3 skyCol = mix(skyHorizon, skyTop, pow(clamp(rd.y * 1.45, 0.0, 1.0), 0.62));
    skyCol += vec3(1.1, 0.68, 0.32) * pow(sunAmt, 7.0) * 0.68;
    skyCol += vec3(1.6, 1.28, 0.85) * pow(sunAmt, 96.0) * 1.3;

    vec3 col = skyCol;

    // Adaptive heightfield raymarch.
    float t = 0.4;
    float maxDist = 58.0;
    bool hit = false;
    for (int i = 0; i < 66; i++) {
      vec3 p = ro + rd * t;
      float h = terrainHeight(p.xz);
      float diff = p.y - h;
      if (diff < 0.014 * t) {
        // One linear refinement step for crisp ridge silhouettes.
        t -= diff * 0.5;
        hit = true;
        break;
      }
      t += max(0.09, diff * 0.46);
      if (t > maxDist) break;
    }

    if (hit) {
      vec3 pos = ro + rd * t;
      vec3 n = terrainNormal(pos.xz, t);

      // Geological strata palette (ochre, deep terracotta, ironstone, sunlit rimrock).
      float band = sin(pos.y * 5.2 + fbm2(pos.xz * 0.28) * 3.0) * 0.5 + 0.5;
      float fineBand = sin(pos.y * 15.0) * 0.5 + 0.5;
      vec3 rockDark = vec3(0.24, 0.085, 0.055);
      vec3 rockMid = vec3(0.66, 0.25, 0.12);
      vec3 rockLight = vec3(0.88, 0.54, 0.28);
      vec3 albedo = mix(rockDark, rockMid, band);
      albedo = mix(albedo, rockLight, fineBand * 0.38);

      // Sun-bleached scree on flatter ledges.
      float flatMask = smoothstep(0.68, 0.92, n.y);
      albedo = mix(albedo, vec3(0.76, 0.5, 0.3), flatMask * 0.48);

      float diffSun = max(dot(n, sunDir), 0.0);
      float sh = softShadow(pos + n * 0.08, sunDir);
      float skyFill = clamp(0.5 + 0.5 * n.y, 0.0, 1.0);
      float bounce = clamp(dot(n, -sunDir) * 0.5 + 0.5, 0.0, 1.0);

      vec3 lit = albedo * (
        vec3(1.62, 0.96, 0.56) * diffSun * sh +
        vec3(0.18, 0.26, 0.44) * skyFill * 0.42 +
        vec3(0.42, 0.16, 0.09) * bounce * 0.2
      );

      // Narrow reflective river ribbon at the canyon bottom.
      if (pos.y < 0.24) {
        vec3 waterN = normalize(vec3(0.0, 1.0, 0.0) + (fbm2(pos.xz * 2.4) - 0.5) * 0.08);
        float fres = pow(1.0 - max(dot(waterN, -rd), 0.0), 4.0);
        vec3 hVec = normalize(sunDir - rd);
        float glint = pow(max(dot(waterN, hVec), 0.0), 48.0);
        vec3 waterCol = mix(vec3(0.06, 0.16, 0.24), skyHorizon * 0.95, 0.3 + fres * 0.7);
        waterCol += vec3(1.6, 1.08, 0.58) * glint * 1.25;
        lit = mix(waterCol, lit, smoothstep(0.18, 0.24, pos.y));
      }

      // Exponential atmospheric perspective with golden sun inscatter.
      float fogAmt = 1.0 - exp(-max(t - 4.0, 0.0) * uHaze);
      vec3 fogCol = mix(vec3(0.48, 0.31, 0.29), vec3(0.98, 0.62, 0.36), pow(sunAmt, 2.8));
      col = mix(lit, fogCol, clamp(fogAmt, 0.0, 0.92));
    }

    col = acesTone(col * 1.04);
    col = pow(col, vec3(1.0 / 2.2));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const uniforms = {
  uProgress: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uFlightDist: { value: FLIGHT_DISTANCE },
  uTerrace: { value: TERRACE_STEPS },
  uHaze: { value: HAZE_DENSITY },
  uBank: { value: BANK_ANGLE },
};

const material = new THREE.ShaderMaterial({
  vertexShader,
  fragmentShader,
  uniforms,
  depthWrite: false,
  depthTest: false,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const width = Math.max(1, Math.round(window.innerWidth * RENDER_SCALE));
  const height = Math.max(1, Math.round(window.innerHeight * RENDER_SCALE));
  renderer.setSize(width, height, false);
  uniforms.uRes.value.set(width, height);
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);

// Starting visibility for the first caption at scroll 0.
gsap.set(captions[0], { autoAlpha: 1, y: 0 });
gsap.set(captions.slice(1), { autoAlpha: 0, y: 20 });

const flight = { progress: 0 };

function updateTelemetry(p) {
  const altM = Math.round(
    265 - Math.sin(p * Math.PI) * 95 + Math.max(0, (p - 0.65) / 0.35) * 255
  );
  const distKm = (p * 14.8).toFixed(1);
  const heading = Math.round((360 + 12 + Math.sin(p * FLIGHT_DISTANCE * 0.145) * 28) % 360);
  altOut.textContent = `${altM} M`;
  distOut.textContent = `${distKm} KM`;
  hdgOut.textContent = `${String(heading).padStart(3, '0')}°`;
  pctEl.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  gsap.set(fillEl, { scaleX: p });
}

const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      updateTelemetry(self.progress);
    },
  },
});

timeline.to(flight, { progress: 1, ease: 'none', duration: 1 }, 0);

// Crossfade the three captions cleanly around 0%, 50%, and 100%.
timeline
  .to(captions[0], { autoAlpha: 0, y: -16, duration: 0.14, ease: 'power2.in' }, 0.18)
  .fromTo(
    captions[1],
    { autoAlpha: 0, y: 20 },
    { autoAlpha: 1, y: 0, duration: 0.14, ease: 'power2.out' },
    0.34
  )
  .to(captions[1], { autoAlpha: 0, y: -16, duration: 0.14, ease: 'power2.in' }, 0.64)
  .fromTo(
    captions[2],
    { autoAlpha: 0, y: 20 },
    { autoAlpha: 1, y: 0, duration: 0.16, ease: 'power2.out' },
    0.8
  );

resize();
updateTelemetry(0);

let lastRendered = -1;
function frame() {
  if (Math.abs(flight.progress - lastRendered) > 0.00005) {
    uniforms.uProgress.value = flight.progress;
    renderer.render(scene, camera);
    lastRendered = flight.progress;
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
