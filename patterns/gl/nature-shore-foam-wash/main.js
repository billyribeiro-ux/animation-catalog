/**
 * Shore foam wash. One fullscreen fragment shader paints the whole scene: a sandy shore seen
 * obliquely, a swash pulse that runs the waterline up the sand and draws it back, a foam band
 * at the leading edge and bubble lace that lingers on the sand while it dries. Every frame is
 * a pure function of the clock, so the wash loops and seeks without any state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 7.4; // seconds for one full swash cycle (run up, hold, draw back)
const SWASH = 0.17; // reach of the swash, in screen heights
const FOAM = 0.058; // width of the foam band at the waterline
const WETSPAN = 0.12; // how far above the front the sand stays dark and wet
const SHORE_LINE = 0.1; // mean height of the resting waterline
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera();

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uPeriod: { value: PERIOD },
  uSwash: { value: SWASH },
  uFoam: { value: FOAM },
  uWet: { value: WETSPAN },
  uShore: { value: SHORE_LINE },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;
    uniform float uPeriod;
    uniform float uSwash;
    uniform float uFoam;
    uniform float uWet;
    uniform float uShore;

    float hash21(vec2 q) {
      q = fract(q * vec2(127.32, 311.71));
      q += dot(q, q + 41.37);
      return fract(q.x * q.y * 951.31);
    }
    float vnoise(vec2 q) {
      vec2 i = floor(q);
      vec2 f = fract(q);
      vec2 s = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, s.x), mix(c, d, s.x), s.y);
    }
    float fbm3(vec2 q) {
      float v = 0.0;
      float amp = 0.55;
      for (int i = 0; i < 3; i++) {
        v += amp * vnoise(q);
        q = q * 2.07 + vec2(13.7, 5.1);
        amp *= 0.5;
      }
      return v;
    }
    float fbm4(vec2 q) {
      float v = 0.0;
      float amp = 0.55;
      for (int i = 0; i < 4; i++) {
        v += amp * vnoise(q);
        q = q * 2.03 + vec2(17.3, 9.2);
        amp *= 0.5;
      }
      return v;
    }
    float pulseAt(float t) {
      float ph = fract(t / uPeriod);
      float up = smoothstep(0.0, 0.30, ph);
      float down = 1.0 - smoothstep(0.44, 0.98, ph);
      return up * down;
    }

    void main() {
      vec2 p = vec2((vUv.x - 0.5) * uAspect, vUv.y - 0.5);
      float t = uTime;

      // Resting waterline, the sweep profile of the front, and the swash pulse itself.
      float sweep = 0.80 + 0.20 * sin(p.x * 3.6 + 2.0);
      float shore = uShore + 0.06 * sin(p.x * 2.3 + 1.3) + 0.030 * sin(p.x * 5.3 + 4.1);
      float sw = pulseAt(t);
      // Recent high-water envelope: each pass keeps the sand wet for a while.
      float env = sw;
      env = max(env, pulseAt(t - 0.60) * 0.90);
      env = max(env, pulseAt(t - 1.20) * 0.78);
      env = max(env, pulseAt(t - 1.80) * 0.64);
      env = max(env, pulseAt(t - 2.40) * 0.50);
      float edge = shore - uSwash * sw * sweep;
      float wetFront = shore - uSwash * env * sweep + 0.015;

      // Sand: dry above, darkened below the recent high-water front, sheen at the front.
      float grain = fbm3(p * vec2(42.0, 38.0) + 3.7);
      vec3 dry = mix(vec3(0.912, 0.835, 0.655), vec3(0.845, 0.745, 0.545), grain);
      float wetK = clamp((wetFront - p.y) / uWet, 0.0, 1.0);
      wetK = wetK * wetK * (3.0 - 2.0 * wetK);
      vec3 sandCol = mix(dry, vec3(0.575, 0.470, 0.330), wetK * 0.78);
      sandCol += vec3(0.85, 0.92, 1.0) * (exp(-max(0.0, wetFront - p.y) * 110.0) * 0.10) * step(edge, p.y);

      // Water: shallow over the visible sand, deepening away from the edge.
      float depth = edge - p.y;
      float depthC = max(depth, 0.0);
      float shallowT = smoothstep(0.0, 0.30, depthC);
      float wn = fbm3(p * vec2(8.0, 13.0) + vec2(0.0, t * 0.10));
      vec3 waterCol = mix(vec3(0.435, 0.760, 0.710), vec3(0.085, 0.400, 0.480), shallowT);
      waterCol += (wn - 0.5) * 0.09;
      float wAlpha = mix(0.50, 0.97, smoothstep(0.0, 0.10, depthC));
      vec3 underCol = mix(dry, vec3(0.575, 0.470, 0.330), max(wetK, 0.35) * 0.78);
      float waterMask = 1.0 - smoothstep(-0.004, 0.004, p.y - edge);
      vec3 col = mix(sandCol, mix(underCol, waterCol, wAlpha), waterMask);

      // Foam band at the leading edge, bubble lace trailing inside the wash,
      // and lace drying onto the sand during the draw-back.
      float fn = fbm4(p * vec2(26.0, 20.0) + vec2(t * 0.045, -t * 0.03));
      float envFoam = (1.0 - smoothstep(0.0, uFoam + 0.025, depth)) * smoothstep(-0.006, 0.008, depth);
      float foamTex = smoothstep(0.26, 0.72, fn + (1.0 - smoothstep(0.0, uFoam, depth)) * 0.38);
      float foam = envFoam * foamTex;
      float laceN = vnoise(p * vec2(84.0, 60.0) + vec2(t * 0.04, 7.7));
      float laceBand = (1.0 - smoothstep(uFoam * 1.2, uFoam * 3.4, depth)) * smoothstep(-0.004, 0.006, depth);
      float lace = smoothstep(0.70, 0.87, laceN) * laceBand * 0.85;
      float sandLace = smoothstep(0.72, 0.90, vnoise(p * vec2(64.0, 48.0) + 19.3))
        * wetK * wetK * (1.0 - sw) * 0.5 * smoothstep(-0.004, 0.004, p.y - edge);
      col = mix(col, vec3(0.975, 0.995, 0.985), clamp(foam + lace + sandLace, 0.0, 1.0));

      // Sparkles further out, warm morning tint, gentle vignette.
      float sp = smoothstep(0.87, 0.96, vnoise(p * vec2(150.0, 110.0) + t * 1.2)) * smoothstep(0.06, 0.22, depthC);
      col += sp * 0.30 * vec3(1.0, 0.98, 0.90) * (0.55 + 0.45 * sin(t * 5.0 + p.x * 30.0));
      col *= mix(vec3(1.0), vec3(1.06, 1.00, 0.93), smoothstep(-0.25, 0.55, p.y) * 0.55);
      float vig = 1.0 - 0.20 * dot(p, p);
      gl_FragColor = vec4(col * vig, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

let phase = '';
function draw(t) {
  uniforms.uTime.value = t;
  const ph = (t % PERIOD) / PERIOD;
  const next = ph < 0.3 ? 'running up' : ph < 0.44 ? 'at full reach' : 'drawing back';
  if (next !== phase) {
    phase = next;
    phaseEl.textContent = next;
  }
  renderer.render(scene, camera);
}

const start = performance.now();
draw(0); // one synchronous frame so the first capture never lands on a blank canvas

function frameLoop() {
  draw((performance.now() - start) / 1000);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
});
