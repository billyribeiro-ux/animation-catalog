/**
 * 3D raymarched aurora curtains rippling vertically across a night sky.
 *
 * Rays are marched through a slab of atmosphere between SLAB_MIN and SLAB_MAX altitude.
 * The aurora lives in an emission function of height: an FBM field of slowly moving
 * weather picks each curtain's base altitude, so the curtains bow and fold; above that
 * base a two-lobe exponential gives the bright green lower hem and the long violet fade
 * upward; and a second, faster FBM across the curtain breaks it into the vertical rays
 * auroras are known for. Colour is keyed to height: green at the hem through teal into
 * violet. Emission is integrated front-to-back so stars stay visible through thin
 * curtains. Rays below the slab hit a dark snowfield that receives a single curtain
 * sample as its green shimmer, and the sky behind carries a hashed star field and a moon.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.5; // fraction of the viewport rendered; CSS upscales the canvas
const AURORA_GAIN = 1.05; // overall curtain brightness
const CURTAIN_BASE = 3.2; // lowest altitude a curtain hem can reach
const CURTAIN_SPREAD = 7.5; // how high the weather can lift the hem
const WEATHER_SPEED = 0.05; // drift of the large-scale curtain weather
const RAY_SPEED = 0.10; // drift of the fast vertical striations
// STEPS, SLAB_MIN, SLAB_MAX and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const kpEl = document.querySelector('[data-kp]');
const pctEl = document.querySelector('[data-pct]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uGain: { value: AURORA_GAIN },
  uBase: { value: CURTAIN_BASE },
  uSpread: { value: CURTAIN_SPREAD },
  uWSpeed: { value: WEATHER_SPEED },
  uRSpeed: { value: RAY_SPEED },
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
    uniform float uGain;
    uniform float uBase;
    uniform float uSpread;
    uniform float uWSpeed;
    uniform float uRSpeed;

    const int STEPS = 48;
    const float SLAB_MIN = 1.8;
    const float SLAB_MAX = 13.0;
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

    // Aurora emission at a point: weather sets the hem altitude, a two-lobe falloff
    // gives hem and fade, and a fast FBM breaks the sheet into vertical rays.
    float curtain(vec3 p) {
      float t = uTime;
      float w = fbm2(vec2(p.x * 0.13 + t * uWSpeed, p.z * 0.21 - t * uWSpeed * 0.4));
      float base = uBase + w * uSpread;
      float h = p.y - base;
      if (h < 0.0) return 0.0;
      float vert = (exp(-h * 0.9) * 0.9 + exp(-h * 0.22) * 0.45) * smoothstep(0.0, 0.22, h);
      float ray = fbm2(vec2(p.x * 1.5 + w * 3.0, p.z * 0.6 + t * uRSpeed)) * 1.9;
      return vert * clamp(ray, 0.0, 1.15);
    }

    vec3 auroraCol(float h) {
      vec3 c = mix(vec3(0.05, 0.92, 0.32), vec3(0.04, 0.60, 0.50), clamp(h * 0.28, 0.0, 1.0));
      c = mix(c, vec3(0.50, 0.18, 0.75), clamp(h * 0.16 - 0.55, 0.0, 1.0));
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
      vec3 ro = vec3(sin(uTime * 0.04) * 0.5, 1.0, 8.0);
      vec3 fw = normalize(vec3(sin(uTime * 0.02) * 0.06, 0.26, -1.0));
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);

      // Slab of atmosphere the curtains live in.
      float tEnter = -1.0;
      float tExit = -1.0;
      if (abs(rd.y) > 0.0002) {
        float ta = (SLAB_MIN - ro.y) / rd.y;
        float tb = (SLAB_MAX - ro.y) / rd.y;
        tEnter = max(min(ta, tb), 0.0);
        tExit = max(ta, tb);
      }
      tExit = min(tExit, tEnter + 40.0);

      vec3 col = vec3(0.0);
      float trans = 1.0;
      if (tExit > tEnter) {
        float dt = (tExit - tEnter) / float(STEPS);
        float jit = hash12(gl_FragCoord.xy);
        float t = tEnter + dt * jit;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * t;
          float d = curtain(p);
          if (d > 0.01) {
            col += trans * auroraCol(p.y - uBase) * d * dt * uGain;
            trans *= exp(-d * dt * 0.25);
            if (trans < 0.04) break;
          }
          t += dt;
        }
      }

      // What is behind: the snowfield below the horizon, stars and moon above it.
      float tG = 1e4;
      if (rd.y < -0.001) tG = (0.0 - ro.y) / rd.y;
      vec3 bg;
      if (tG < 1e3) {
        vec3 hitG = ro + rd * tG;
        float glow = curtain(vec3(hitG.x, 3.5, hitG.z)) * 0.3;
        vec3 ground = vec3(0.012, 0.020, 0.030) * (0.5 + fbm2(hitG.xz * 0.5)) + vec3(0.05, 0.50, 0.28) * glow;
        bg = mix(vec3(0.004, 0.008, 0.014), ground, exp(-tG * 0.06));
      } else {
        bg = starfield(rd);
        vec3 md = normalize(vec3(0.5, 0.45, -1.0));
        float mdd = clamp(dot(rd, md), 0.0, 1.0);
        bg += vec3(0.9, 0.95, 1.0) * (pow(mdd, 1500.0) * 4.0 + pow(mdd, 32.0) * 0.12);
      }
      col += trans * bg;

      col = acesTone(col);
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
  kpEl.textContent = (6.7 + Math.sin(t * 0.22) * 0.5).toFixed(1);
  pctEl.textContent = Math.round(62 + Math.sin(t * 0.15) * 9) + '%';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
