/**
 * Falling dominoes, raymarched.
 *
 * The line is one box repeated along x by domain repetition. Each tile's angle is keyed to
 * a travelling wavefront: standing ahead of it, easing over behind it, with a small tremble
 * in the last moments before contact. The rotation pivots on the tile's bottom leading
 * edge, so tiles topple the way real ones do, and because every fallen tile shares the
 * same angle the line stays parallel slabs instead of interpenetrating. The camera tracks
 * the front, which is what makes the run read as endless.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.58; // internal render size vs stage size (software WebGL budget)
const MAX_STEPS = 72; // raymarch steps per pixel
const WAVE = 2.6; // speed of the falling front, world units per second
const SPACING = 0.72; // gap between tile centres along the line
const TILT = 1.25; // resting angle of a fallen tile, radians
const TREMBLE = 0.018; // pre-fall shiver amplitude, radians
const HEIGHT = 1.05; // tile height
const HALF_D = 0.5; // half the tile's depth across the line
const THICK = 0.11; // tile thickness
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const frontEl = document.querySelector('[data-front]');
const tilesEl = document.querySelector('[data-tiles]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uResolution: { value: new THREE.Vector2(2, 2) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec2 uResolution;

    const int MAX_STEPS = ${MAX_STEPS};
    const float WAVE = ${WAVE.toFixed(3)};
    const float SPACING = ${SPACING.toFixed(3)};
    const float TILT = ${TILT.toFixed(3)};
    const float TREMBLE = ${TREMBLE.toFixed(4)};
    const float HEIGHT = ${HEIGHT.toFixed(3)};
    const float HALF_D = ${HALF_D.toFixed(3)};
    const float THICK = ${THICK.toFixed(3)};

    float hash1(float n) {
      return fract(sin(n * 127.1) * 43758.5453);
    }

    float sdBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    // Tile angle from the travelling wavefront: standing ahead, eased over behind,
    // with a tremble in the final moments before contact.
    float tileAngle(float id, float x0) {
      float front = x0 - id * SPACING;
      float f = clamp((front + 0.45) / 1.7, 0.0, 1.0);
      f = f * f * (3.0 - 2.0 * f);
      float ang = f * TILT;
      ang += TREMBLE * sin(uTime * 34.0 + id * 2.7) * exp(-abs(front) * 1.6);
      return ang;
    }

    float dominoField(vec3 p, float x0) {
      float id = floor(p.x / SPACING + 0.5);
      vec3 q = p;
      q.x -= id * SPACING;
      float ang = tileAngle(id, x0);
      // pivot on the bottom leading edge, then measure the standing box
      vec3 r = q - vec3(THICK * 0.5, 0.0, 0.0);
      float c = cos(ang);
      float s = sin(ang);
      r.xy = mat2(c, s, -s, c) * r.xy;
      return sdBox(r - vec3(-THICK * 0.5, HEIGHT * 0.5, 0.0), vec3(THICK * 0.5, HEIGHT * 0.5, HALF_D), 0.012);
    }

    float map(vec3 p, float x0) {
      return min(dominoField(p, x0), p.y);
    }

    vec3 normalAt(vec3 p, float x0) {
      vec2 e = vec2(0.003, -0.003);
      return normalize(
        e.xyy * map(p + e.xyy, x0) +
        e.yyx * map(p + e.yyx, x0) +
        e.yxy * map(p + e.yxy, x0) +
        e.xxx * map(p + e.xxx, x0));
    }

    float shadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float m = 0.05;
      for (int i = 0; i < 20; i++) {
        float d = map(ro + rd * m, WAVE * uTime + 9.0);
        res = min(res, 12.0 * d / m);
        m += clamp(d, 0.06, 1.0);
        if (res < 0.05 || m > 10.0) break;
      }
      return clamp(res, 0.0, 1.0);
    }

    vec3 skyColor(vec3 rd) {
      return mix(vec3(0.99, 0.93, 0.82), vec3(0.72, 0.81, 0.9), pow(max(rd.y, 0.0), 0.5));
    }

    // Pip pattern for the upper half of a tile face: one, two or three dots.
    float pipField(vec2 fc, float id) {
      float n = floor(hash1(id * 3.17) * 2.99) + 1.0;
      float d;
      if (n < 1.5) {
        d = length(fc - vec2(0.0, 0.3));
      } else if (n < 2.5) {
        d = min(length(fc - vec2(0.0, 0.42)), length(fc - vec2(0.0, 0.18)));
      } else {
        d = min(min(length(fc - vec2(0.14, 0.44)), length(fc - vec2(0.0, 0.3))), length(fc - vec2(-0.14, 0.16)));
      }
      return d - 0.05;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
      float t = uTime;
      float x0 = WAVE * t + 9.0;

      vec3 ro = vec3(x0 - 1.6 + sin(t * 0.3) * 0.4, 1.35 + sin(t * 0.8) * 0.06, 3.4 + sin(t * 0.5) * 0.25);
      vec3 ta = vec3(x0 + 0.8, 0.4, -0.2);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.4 + rt * uv.x + up * uv.y);

      float march = 0.0;
      float hit = 0.0;
      for (int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * march;
        float d = map(p, x0);
        if (d < 0.002 + march * 0.0015) { hit = 1.0; break; }
        march += d * 0.9;
        if (march > 40.0) break;
      }

      vec3 sun = normalize(vec3(-0.35, 0.7, 0.6));
      vec3 col = skyColor(rd);
      if (hit > 0.5) {
        vec3 p = ro + rd * march;
        float dFloor = p.y;
        float dDom = dominoField(p, x0);
        if (dFloor < dDom) {
          // Floor: warm paper, one soft AO blob at each tile base, real sun shadow.
          float sh = shadow(p + vec3(0.0, 0.02, 0.0), sun);
          float lx = p.x - floor(p.x / SPACING + 0.5) * SPACING;
          float blob = exp(-(lx * lx * 14.0 + p.z * p.z * 9.0));
          vec3 lin = vec3(1.25, 1.1, 0.9) * (0.7 * sh) + vec3(0.55, 0.6, 0.7) * 0.5;
          col = vec3(0.88, 0.83, 0.74) * lin * (1.0 - 0.25 * blob);
          col = mix(vec3(0.98, 0.9, 0.78), col, exp(-march * 0.05));
        } else {
          // Tile: rebuild its local frame for pips and the centre groove.
          float id = floor(p.x / SPACING + 0.5);
          vec3 q = p;
          q.x -= id * SPACING;
          float ang = tileAngle(id, x0);
          vec3 r = q - vec3(THICK * 0.5, 0.0, 0.0);
          float c = cos(ang);
          float s = sin(ang);
          r.xy = mat2(c, s, -s, c) * r.xy;
          r -= vec3(-THICK * 0.5, HEIGHT * 0.5, 0.0);

          vec3 n = normalAt(p, x0);
          float sh = shadow(p + n * 0.02, sun);
          float dif = max(dot(n, sun), 0.0);
          float fre = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
          vec3 lin = vec3(1.25, 1.08, 0.88) * dif * sh + vec3(0.55, 0.6, 0.7) * 0.5;

          vec3 base = vec3(0.93, 0.9, 0.84) * (0.96 + 0.04 * hash1(id));
          float pip = pipField(vec2(r.z, r.y), id);
          float onFace = step(THICK * 0.5 - 0.012, abs(r.x));
          float pipM = (1.0 - smoothstep(0.0, 0.014, pip)) * onFace;
          base = mix(base, vec3(0.72, 0.28, 0.16), pipM);
          base *= 1.0 - smoothstep(0.02, 0.006, abs(r.y)) * 0.22;

          col = base * lin;
          col += vec3(1.0, 0.9, 0.8) * fre * 0.12;
          col = mix(vec3(0.98, 0.9, 0.78), col, exp(-march * 0.045));
        }
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function resize() {
  const w = Math.max(2, Math.round(stage.clientWidth * RES_SCALE));
  const h = Math.max(2, Math.round(stage.clientHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
}
new ResizeObserver(resize).observe(stage);
resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  uniforms.uTime.value = t;
  const front = WAVE * t + 9.0;
  if (frontEl) frontEl.textContent = front.toFixed(1).padStart(7, '0');
  if (tilesEl) tilesEl.textContent = String(Math.floor(front / SPACING)).padStart(4, '0');
  renderer.render(scene, camera);
});
