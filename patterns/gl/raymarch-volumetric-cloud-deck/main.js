/**
 * Raymarched volumetric cloud deck.
 *
 * A fullscreen fragment shader marches each camera ray through a slab of air between
 * y = 0 and DECKH. Cloud density is a height-profiled FBM field: coverage is the FBM
 * value minus a threshold, shaped by a profile that fades the deck out at its floor and
 * ceiling. Each dense sample fires a short secondary march toward the sun to accumulate
 * optical depth, which gives self-shadowing and the silver rim where thin cloud sits
 * between the eye and the low sun. Energy is integrated front-to-back with Beer's-law
 * transmittance and a forward-scatter phase term, so the side of the frame toward the
 * sun glows. The camera drifts forward while the wind slides the noise domain, which
 * keeps the deck in slow motion as a self-running hero loop.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS upscales the canvas
const COVERAGE = 0.46; // FBM threshold below which the air is clear
const GAIN = 2.2; // density multiplier; higher makes thicker cloud
const EXTINCTION = 2.4; // how fast light dies inside cloud
const WIND_X = 0.11; // cloud drift speed along x
const WIND_Z = 0.08; // cloud drift speed along z
const SUN_DIR = [-0.28, 0.17, -0.94]; // direction of the low golden sun
// STEPS, LIGHT_STEPS, DECKH and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const hdEl = document.querySelector('[data-hd]');
const gsEl = document.querySelector('[data-gs]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uSunDir: { value: new THREE.Vector3(...SUN_DIR).normalize() },
  uCoverage: { value: COVERAGE },
  uGain: { value: GAIN },
  uExt: { value: EXTINCTION },
  uNScale: { value: 0.9 },
  uWind: { value: new THREE.Vector2(WIND_X, WIND_Z) },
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
    uniform vec3 uSunDir;
    uniform float uCoverage;
    uniform float uGain;
    uniform float uExt;
    uniform float uNScale;
    uniform vec2 uWind;

    const int STEPS = 52;
    const int LIGHT_STEPS = 4;
    const float DECKH = 1.7;
    const float FOCAL = 1.35;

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

    float cloudDensity(vec3 p) {
      float prof = smoothstep(0.0, 0.5, p.y) * smoothstep(DECKH, DECKH * 0.42, p.y);
      if (prof < 0.004) return 0.0;
      vec2 q = p.xz * uNScale + uWind * uTime;
      float f = fbm2(q);
      float cov = clamp((f - uCoverage) * 3.2, 0.0, 1.0);
      return cov * prof;
    }

    vec3 acesTone(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(0.0, 2.45 + sin(uTime * 0.10) * 0.12, uTime * 0.55);
      vec3 fw = normalize(vec3(0.0, -0.19, -1.0));
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);
      vec3 sun = normalize(uSunDir);
      float mu = clamp(dot(rd, sun), 0.0, 1.0);

      // Sky: cool zenith into a warm horizon, a sun glow and a small disc.
      float hf = pow(clamp(1.0 - max(rd.y, 0.0), 0.0, 1.0), 2.2);
      vec3 sky = mix(vec3(0.03, 0.06, 0.16), vec3(1.05, 0.44, 0.15), hf);
      sky = mix(sky, vec3(0.16, 0.10, 0.10), smoothstep(0.0, -0.28, rd.y));
      sky += vec3(1.6, 0.75, 0.28) * pow(mu, 6.0) * 1.05;
      sky += vec3(4.0, 2.6, 1.3) * smoothstep(0.9992, 0.9997, mu);

      // Slab the cloud deck lives in, entered only by rays pointing down.
      float tEnter = -1.0;
      float tExit = -1.0;
      if (rd.y < -0.0002) {
        float ta = (0.0 - ro.y) / rd.y;
        float tb = (DECKH - ro.y) / rd.y;
        tEnter = max(min(ta, tb), 0.0);
        tExit = max(ta, tb);
      }
      tExit = min(tExit, tEnter + 34.0);

      vec3 col = vec3(0.0);
      float trans = 1.0;
      if (tExit > tEnter) {
        float dt = (tExit - tEnter) / float(STEPS);
        float jit = hash12(gl_FragCoord.xy);
        float t = tEnter + dt * jit;
        float phase = 0.42 + 3.4 * pow(mu, 7.0);
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * t;
          float dens = cloudDensity(p);
          if (dens > 0.004) {
            float sum = 0.0;
            for (int j = 0; j < LIGHT_STEPS; j++) {
              float ls = 0.6 * (float(j) + 0.7);
              sum += cloudDensity(p + sun * ls) * ls;
            }
            float lit = 0.62 * exp(-sum * 1.3) + 0.38 * exp(-sum * 0.25);
            float amb = 0.16 + 0.26 * clamp(p.y / DECKH, 0.0, 1.0);
            vec3 sc = vec3(1.55, 0.78, 0.42) * phase * lit + vec3(0.38, 0.48, 0.66) * amb;
            float e = dens * dt * uGain;
            col += trans * e * sc;
            trans *= exp(-e * uExt);
            if (trans < 0.03) break;
          }
          t += dt;
        }
      }
      col += trans * sky;
      col = acesTone(col * 1.1);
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
  hdEl.textContent = String(Math.floor((214 + t * 0.35) % 360)).padStart(3, '0') + '\u00B0';
  gsEl.textContent = Math.round(486 + Math.sin(t * 0.2) * 3) + ' KT';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
