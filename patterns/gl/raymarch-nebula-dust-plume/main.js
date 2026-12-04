/**
 * Volumetric FBM nebula plume with emission shading.
 *
 * Each camera ray is marched through a bounding box that holds the plume. Density is a
 * domain-warped FBM: one short FBM field displaces the sample point before a second FBM
 * reads the dust, so the plume curls instead of looking like flat wallpaper. A Gaussian
 * envelope along the plume axis and along depth keeps the volume to a ridge. Shading is
 * emissive: dense cores go magenta, thin wisps go cyan, and a point star buried in the
 * plume adds an inverse-square scatter term that brightens the dust around it. Energy is
 * integrated front-to-back so background stars remain visible through thin gas. The star
 * field behind is a hashed cell grid on the ray direction with per-star twinkle.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.45; // fraction of the viewport rendered; CSS upscales the canvas
const COVERAGE = 0.42; // FBM threshold below which there is no dust
const WARP = 1.15; // strength of the domain warp that curls the plume
const NOISE_SCALE = 0.85; // spatial frequency of the dust
const GAIN = 1.1; // emission gain; higher makes the plume brighter and denser
const ABSORPTION = 1.4; // how fast the plume hides what is behind it
const DRIFT = 0.035; // speed the dust patterns drift with
const STAR_POS = [-2.1, 1.2, -2.4]; // world position of the buried illuminating star
// STEPS and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const raEl = document.querySelector('[data-ra]');
const decEl = document.querySelector('[data-dec]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uStarPos: { value: new THREE.Vector3(...STAR_POS) },
  uCoverage: { value: COVERAGE },
  uWarp: { value: WARP },
  uNScale: { value: NOISE_SCALE },
  uGain: { value: GAIN },
  uAbsorb: { value: ABSORPTION },
  uDrift: { value: DRIFT },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec3 uStarPos;
    uniform float uCoverage;
    uniform float uWarp;
    uniform float uNScale;
    uniform float uGain;
    uniform float uAbsorb;
    uniform float uDrift;

    const int STEPS = 44;
    const float FOCAL = 1.3;

    float hash12(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    float vnoise2(vec2 x) {
      vec2 i = floor(x);
      vec2 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash12(i);
      float b = hash12(i + vec2(1.0, 0.0));
      float c = hash12(i + vec2(0.0, 1.0));
      float d = hash12(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    float fbm2(vec2 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        s += a * vnoise2(p);
        p = p * 2.23 + vec2(7.3, 11.1);
        a *= 0.5;
      }
      return s;
    }
    float fbm2s(vec2 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        s += a * vnoise2(p);
        p = p * 2.23 + vec2(7.3, 11.1);
        a *= 0.5;
      }
      return s;
    }

    float plumeDensity(vec3 p) {
      vec2 q = p.xy * uNScale + vec2(p.z * 0.45, -p.z * 0.32);
      q += vec2(uTime * uDrift, -uTime * uDrift * 0.72);
      float w = fbm2s(q * 1.35 + vec2(3.7, 9.1));
      float f = fbm2(q + vec2((w - 0.5) * uWarp, (0.5 - w) * uWarp * 0.8));
      float axis = exp(-(p.x * p.x * 0.085 + p.y * p.y * 0.14));
      float depthFade = exp(-p.z * p.z * 0.012);
      return clamp((f - uCoverage) * 2.4, 0.0, 1.6) * axis * depthFade;
    }

    vec3 plumeColor(float d, float r) {
      float m = clamp(d * 1.1, 0.0, 1.0);
      vec3 c = mix(vec3(0.24, 0.04, 0.34), vec3(1.15, 0.14, 0.50), m);
      c = mix(c, vec3(0.10, 0.80, 0.85), clamp(0.85 - m + r * 0.05, 0.0, 1.0) * 0.7);
      return c;
    }

    vec3 starfield(vec3 rd) {
      vec2 sph = vec2(atan(rd.z, rd.x), asin(clamp(rd.y, -1.0, 1.0)));
      vec3 c = vec3(0.0);
      for (int i = 0; i < 2; i++) {
        float fi = float(i);
        float sc = mix(26.0, 52.0, fi * 0.5);
        vec2 g = sph * vec2(sc, sc * 0.55);
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float h = hash12(id + fi * 17.17);
        vec2 off = vec2(hash12(id + 3.1 + fi), hash12(id + 7.7 + fi)) - 0.5;
        float star = smoothstep(0.14, 0.02, length(f + off * 0.75));
        float tw = 0.7 + 0.3 * sin(uTime * (1.5 + h * 2.0) + h * 40.0);
        c += vec3(0.85, 0.92, 1.0) * star * pow(h, 90.0) * mix(1.0, 0.6, fi * 0.5) * tw;
      }
      return c;
    }

    vec3 acesTone(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(sin(uTime * 0.05) * 0.8, cos(uTime * 0.04) * 0.5, 7.0);
      vec3 fw = normalize(-ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);

      vec3 col = starfield(rd);

      // The buried star: a small bright core with a wide halo.
      vec3 sd = normalize(uStarPos - ro);
      float cd = clamp(dot(rd, sd), 0.0, 1.0);
      col += vec3(0.80, 0.92, 1.0) * (pow(cd, 1400.0) * 5.0 + pow(cd, 70.0) * 0.20 + pow(cd, 9.0) * 0.045);

      // Bounding box of the plume volume.
      vec3 bmin = vec3(-8.0, -4.8, -6.5);
      vec3 bmax = vec3(8.0, 4.8, 6.5);
      vec3 rdo = vec3(
        abs(rd.x) < 1e-5 ? 1e-5 : rd.x,
        abs(rd.y) < 1e-5 ? 1e-5 : rd.y,
        abs(rd.z) < 1e-5 ? 1e-5 : rd.z);
      vec3 inv = 1.0 / rdo;
      vec3 tb0 = (bmin - ro) * inv;
      vec3 tb1 = (bmax - ro) * inv;
      vec3 tsm = min(tb0, tb1);
      vec3 tbg = max(tb0, tb1);
      float tEnter = max(max(max(tsm.x, tsm.y), tsm.z), 0.0);
      float tExit = min(min(min(tbg.x, tbg.y), tbg.z), 30.0);

      float trans = 1.0;
      if (tExit > tEnter) {
        float dt = (tExit - tEnter) / float(STEPS);
        float jit = hash12(gl_FragCoord.xy);
        float t = tEnter + dt * jit;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * t;
          float d = plumeDensity(p);
          if (d > 0.01) {
            vec3 dp = p - uStarPos;
            float scatter = 1.0 / (1.0 + dot(dp, dp) * 0.30);
            vec3 sc = plumeColor(d, length(p.xy)) + vec3(0.62, 0.78, 1.0) * scatter;
            col += trans * d * dt * uGain * sc;
            trans *= exp(-d * dt * uAbsorb);
            if (trans < 0.04) break;
          }
          t += dt;
        }
      }
      col = acesTone(col * 0.85);
      col = pow(col, vec3(1.0 / 2.2));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function layout() {
  const w = Math.max(2, hero.clientWidth);
  const h = Math.max(2, hero.clientHeight);
  renderer.setSize(Math.max(2, Math.round(w * RENDER_SCALE)), Math.max(2, Math.round(h * RENDER_SCALE)), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
}
layout();

const start = performance.now();
function draw(nowMs) {
  uniforms.uTime.value = (nowMs - start) / 1000;
  renderer.render(scene, camera);
}
draw(start); // one synchronous frame so the page is never blank while shaders compile

function frame(nowMs) {
  draw(nowMs);
  const t = (nowMs - start) / 1000;
  const sec = Math.floor(t * 4) % 60;
  raEl.textContent = '20h 59m ' + String(sec).padStart(2, '0') + 's';
  decEl.textContent = '+44\u00B0 31\u2032 ' + String(Math.floor(Math.sin(t * 0.4) * 20 + 20)).padStart(2, '0') + '\u2033';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
