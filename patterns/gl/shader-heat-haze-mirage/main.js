/**
 * Rising convective heat-haze UV distortion shimmering over a desert horizon.
 *
 * A procedural fragment shader renders layered desert mesas, rippled sand dunes, a blazing
 * low sun, and an inferior mirage along the salt flat. Upward-advecting multi-octave noise
 * plumes warp UVs strongest near the superheated horizon band and gently attenuate with altitude.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const HAZE_STRENGTH = 0.022; // convective UV distortion amplitude near the hot horizon
const RISE_SPEED = 0.72; // upward speed of rising thermal plumes
const TURBULENCE_SCALE = 11.5; // spatial frequency of shimmering heat columns
const MIRAGE_INTENSITY = 0.85; // visibility of the inverted sky mirage on the desert floor
const SUN_ELEVATION = 0.60; // vertical screen coordinate of the desert sun
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const tempReadout = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uTime: { value: 0 },
    uHaze: { value: HAZE_STRENGTH },
    uRise: { value: RISE_SPEED },
    uScale: { value: TURBULENCE_SCALE },
    uMirage: { value: MIRAGE_INTENSITY },
    uSunY: { value: SUN_ELEVATION },
    uWind: { value: 0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uHaze;
    uniform float uRise;
    uniform float uScale;
    uniform float uMirage;
    uniform float uSunY;
    uniform float uWind;
    varying vec2 vUv;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.53);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    float fbm(vec2 p) {
      float sum = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 4; i++) {
        sum += vnoise(p) * amp;
        p = p * 2.04 + vec2(1.7, 9.2);
        amp *= 0.5;
      }
      return sum;
    }

    // Stepped red-rock desert mesa silhouette profile.
    float mesaHeight(float x) {
      float m1 = smoothstep(0.08, 0.14, x) * (1.0 - smoothstep(0.32, 0.37, x)) * 0.145;
      float m2 = smoothstep(0.55, 0.61, x) * (1.0 - smoothstep(0.76, 0.82, x)) * 0.185;
      float m3 = smoothstep(0.78, 0.84, x) * (1.0 - smoothstep(0.95, 1.01, x)) * 0.115;
      float ridge = (sin(x * 9.0) * 0.012 + sin(x * 23.0 + 1.4) * 0.006);
      return 0.44 + max(m1, max(m2, m3)) + ridge * smoothstep(0.0, 0.08, max(m1, max(m2, m3)));
    }

    // Sweeping mid-ground and foreground desert sand dune ridges.
    float midDune(float x) {
      return 0.35 + sin(x * 5.2 + 0.6) * 0.042 + sin(x * 11.4 - 0.8) * 0.016;
    }

    float foreDune(float x) {
      return 0.22 + sin(x * 3.8 + 2.3) * 0.055 + cos(x * 8.5) * 0.015;
    }

    vec3 desertSky(vec2 uv, float aspect) {
      vec3 zenith   = vec3(0.16, 0.32, 0.56);
      vec3 midSky   = vec3(0.74, 0.52, 0.38);
      vec3 horizonC = vec3(1.00, 0.78, 0.46);
      vec3 col = mix(horizonC, midSky, smoothstep(0.42, 0.72, uv.y));
      col = mix(col, zenith, smoothstep(0.66, 1.0, uv.y));

      // Blazing low desert sun + atmospheric dust halo.
      vec2 sunPos = vec2(0.54, uSunY);
      vec2 d = (uv - sunPos) * vec2(aspect, 1.0);
      float r = length(d);
      float disc = 1.0 - smoothstep(0.068, 0.082, r);
      float glow = exp(-r * 3.8) * 0.75 + exp(-r * 1.4) * 0.28;
      col += vec3(1.0, 0.76, 0.42) * glow;
      col = mix(col, vec3(1.0, 0.98, 0.88), disc);

      // High faint wispy cirrus bands.
      float cloud = fbm(vec2(uv.x * 5.5 + uTime * 0.025, uv.y * 16.0));
      float cloudMask = smoothstep(0.56, 0.82, cloud) * smoothstep(0.56, 0.75, uv.y) * (1.0 - smoothstep(0.84, 0.98, uv.y));
      col = mix(col, vec3(1.0, 0.88, 0.72), cloudMask * 0.28);

      return col;
    }

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 uv = vUv;

      // Convective thermal plumes rise rapidly from the superheated salt flat (~y = 0.38..0.46).
      float horizonY = 0.44;
      float heatBand = exp(-abs(uv.y - horizonY) * 6.2) * 0.9 + smoothstep(0.75, 0.25, uv.y) * 0.38;

      // Two layered rising wave fields (broad convective columns + tight high-frequency shimmer).
      vec2 p1 = vec2(uv.x * uScale + uWind * 0.35, uv.y * uScale * 1.5 - uTime * uRise * 2.2);
      vec2 p2 = vec2(uv.x * uScale * 2.3 - uTime * 0.35, uv.y * uScale * 3.1 - uTime * uRise * 3.8);

      float n1 = fbm(p1) - 0.5;
      float n2 = vnoise(p2) - 0.5;
      float shimmerWave = sin(uv.y * 65.0 - uTime * 9.5 + n1 * 8.0) * 0.28;

      vec2 warp = vec2(
        (n1 * 0.95 + n2 * 0.65 + shimmerWave * 0.35) * uHaze * heatBand * 1.45,
        (n2 * 0.85 - n1 * 0.55) * uHaze * heatBand * 0.95
      );

      vec2 wUv = uv + warp;

      // Sample sky and distant mesas through the heat-warped UVs.
      vec3 col = desertSky(wUv, aspect);

      // Far red-rock mesas strongly distorted by rising heat plumes.
      float mh = mesaHeight(wUv.x);
      float inMesa = 1.0 - smoothstep(mh - 0.005, mh + 0.005, wUv.y);
      if (inMesa > 0.001) {
        float strata = sin(wUv.y * 130.0 + fbm(wUv * 12.0) * 4.0) * 0.5 + 0.5;
        vec3 mesaBase = mix(vec3(0.46, 0.22, 0.16), vec3(0.68, 0.36, 0.22), strata * 0.55);
        // Atmospheric perspective washes the distant mesas into warm golden dust.
        vec3 mesaHazed = mix(mesaBase, vec3(0.95, 0.68, 0.42), 0.38 + (1.0 - smoothstep(0.44, 0.62, wUv.y)) * 0.28);
        col = mix(col, mesaHazed, inMesa);
      }

      // Sun-baked salt flat / desert basin floor with flickering inferior sky mirage.
      float floorTop = 0.44;
      float onFlat = 1.0 - smoothstep(floorTop - 0.006, floorTop + 0.006, wUv.y);
      if (onFlat > 0.001) {
        vec3 saltSand = mix(vec3(0.84, 0.56, 0.34), vec3(0.62, 0.34, 0.20), smoothstep(0.44, 0.28, wUv.y));
        // Inferior mirage: refracted inverted sky + sun shimmer pooling right under the horizon.
        float mirageZone = smoothstep(0.32, 0.435, uv.y) * (1.0 - smoothstep(0.435, 0.452, uv.y));
        float mirageBreakup = smoothstep(0.28, 0.72, fbm(vec2(uv.x * 16.0, uv.y * 45.0 - uTime * uRise * 3.2)));
        vec2 reflUv = vec2(wUv.x, floorTop + (floorTop - wUv.y) * 2.2 + n1 * 0.05);
        vec3 mirageSky = desertSky(reflUv, aspect) * vec3(1.06, 1.02, 0.96);
        vec3 flatCol = mix(saltSand, mirageSky, mirageZone * (0.45 + 0.55 * mirageBreakup) * uMirage);
        col = mix(col, flatCol, onFlat);
      }

      // Midground sunlit dune ridge (milder heat warp than the far horizon).
      vec2 midUv = uv + warp * 0.48;
      float md = midDune(midUv.x);
      float inMid = 1.0 - smoothstep(md - 0.004, md + 0.004, midUv.y);
      if (inMid > 0.001) {
        float slope = cos(midUv.x * 5.2 + 0.6);
        float ripples = sin(midUv.x * 90.0 + midUv.y * 140.0 + fbm(midUv * 18.0) * 3.0) * 0.04;
        vec3 duneLit = vec3(0.82, 0.47, 0.24) + ripples;
        vec3 duneShd = vec3(0.42, 0.19, 0.12) + ripples * 0.5;
        vec3 duneCol = mix(duneShd, duneLit, smoothstep(-0.6, 0.7, slope));
        col = mix(col, duneCol, inMid);
      }

      // Foreground shadowed sculptural dune anchoring the bottom composition.
      vec2 foreUv = uv + warp * 0.18;
      float fd = foreDune(foreUv.x);
      float inFore = 1.0 - smoothstep(fd - 0.004, fd + 0.004, foreUv.y);
      if (inFore > 0.001) {
        float fSlope = cos(foreUv.x * 3.8 + 2.3);
        float fRip = sin(foreUv.x * 135.0 + foreUv.y * 180.0) * 0.025;
        vec3 fLit = vec3(0.56, 0.27, 0.14) + fRip;
        vec3 fShd = vec3(0.18, 0.08, 0.06);
        vec3 fCol = mix(fShd, fLit, smoothstep(-0.35, 0.85, fSlope) * smoothstep(0.05, 0.26, foreUv.y));
        col = mix(col, fCol, inFore);
      }

      // Faint bright heat-haze veil shimmering right across the horizon line.
      float veil = exp(-abs(uv.y - horizonY) * 14.0) * (0.14 + 0.10 * (n1 + 0.5));
      col += vec3(1.0, 0.82, 0.52) * veil;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

let windTarget = 0;
let windCurrent = 0;
window.addEventListener('pointermove', (event) => {
  windTarget = (event.clientX / window.innerWidth - 0.5) * 2.0;
});

function renderAt(seconds) {
  windCurrent += (windTarget - windCurrent) * 0.05;
  material.uniforms.uTime.value = seconds;
  material.uniforms.uWind.value = windCurrent;

  const temp = (51.8 + Math.sin(seconds * 1.7) * 0.9 + Math.cos(seconds * 0.6) * 0.4).toFixed(1);
  tempReadout.textContent = `${temp} °C`;

  renderer.render(scene, camera);
}

renderAt(1.2);

const t0 = performance.now();
function frame(now) {
  renderAt((now - t0) / 1000 + 1.2);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  renderer.setSize(w, h);
  material.uniforms.uResolution.value.set(w, h);
});
