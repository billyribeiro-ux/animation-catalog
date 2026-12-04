/**
 * Toroidal volumetric smoke vortex rolling and dissipating in dark space.
 *
 * Rays are marched through a sphere around a torus of major radius RMAJOR. Density is a
 * soft shell around the tube cross-section, broken up by 3D FBM whose domain is animated
 * two ways at once: the cross-section coordinates are rotated at ROLL_SPEED, so the smoke
 * visibly rolls around the inside of the ring, while the whole world domain rotates about
 * the ring's axis at SWIRL_SPEED, which reads as circulation along the ring. A slow
 * life-cycle phase (fract of time over CYCLE) tightens the tube, holds it, then lets it
 * dissipate before the ring re-condenses — the loop is seamless. Lighting is a single
 * key-light gradient estimate: one extra density sample toward the key darkens the smoke
 * that sits behind itself, and front-to-back transmittance leaves the sparse star field
 * visible through thin wisps.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.45; // fraction of the viewport rendered; CSS upscales the canvas
const DENSITY_GAIN = 2.6; // how quickly the smoke accumulates and occludes
const ABSORPTION = 1.3; // how fast light dies inside the smoke
const ROLL_SPEED = 1.6; // how fast the smoke rolls around the tube cross-section
const SWIRL_SPEED = 0.8; // how fast the pattern circulates along the ring
const CYCLE = 9.0; // seconds for the ring to condense, roll and dissipate
const KEY_DIR = [0.5, 0.7, 0.3]; // direction of the key light
// STEPS, RMAJOR and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const reEl = document.querySelector('[data-re]');
const omegaEl = document.querySelector('[data-omega]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uGain: { value: DENSITY_GAIN },
  uAbsorb: { value: ABSORPTION },
  uKey: { value: new THREE.Vector3(...KEY_DIR).normalize() },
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
    uniform float uAbsorb;
    uniform vec3 uKey;

    const int STEPS = 52;
    const float RMAJOR = 1.55;
    const float CYCLE = 9.0;
    const float FOCAL = 1.3;

    float hash13(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.zyx + 31.32);
      return fract((p.x + p.y) * p.z);
    }
    float vnoise3(vec3 x) {
      vec3 i = floor(x);
      vec3 f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      float n000 = hash13(i);
      float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
      float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
      float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
      float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
      float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
      float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
      float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
      return mix(
        mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
        mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
        f.z);
    }
    float fbm3s(vec3 p) {
      float s = 0.0;
      float a = 0.5;
      for (int i = 0; i < 3; i++) {
        s += a * vnoise3(p);
        p = p * 2.23 + vec3(7.3, 11.1, 5.9);
        a *= 0.5;
      }
      return s;
    }

    float hash12(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    vec3 starfield(vec3 rd) {
      vec2 sph = vec2(atan(rd.z, rd.x), asin(clamp(rd.y, -1.0, 1.0)));
      vec3 c = vec3(0.0);
      float sc = 44.0;
      vec2 g = sph * vec2(sc, sc * 0.55);
      vec2 id = floor(g);
      vec2 f = fract(g) - 0.5;
      float h = hash12(id);
      vec2 off = vec2(hash12(id + 3.1), hash12(id + 7.7)) - 0.5;
      float star = smoothstep(0.13, 0.02, length(f + off * 0.75));
      c += vec3(0.62, 0.66, 0.78) * star * pow(h, 110.0);
      return c;
    }

    // Smoke density: a soft shell around the tube, broken by FBM whose domain rolls
    // around the cross-section and circulates along the ring. ph drives the life cycle.
    float smokeDensity(vec3 p, float ph, float life, float tr) {
      vec2 tube = vec2(length(p.xz) - RMAJOR, p.y);
      float tl = length(tube);
      float shell = smoothstep(tr, tr * 0.25, tl);
      float wisp = smoothstep(tr * 2.1, tr * 0.7, tl) * 0.4;
      float rollA = uTime * 1.6 + ph * 2.0;
      float rc = cos(rollA);
      float rs = sin(rollA);
      vec2 rt = vec2(tube.x * rc - tube.y * rs, tube.x * rs + tube.y * rc);
      float sw = uTime * 0.8;
      float sc = cos(sw);
      float ss = sin(sw);
      vec2 xz = vec2(p.x * sc - p.z * ss, p.x * ss + p.z * sc);
      float n = fbm3s(vec3(rt * 2.1, (xz.x + xz.y) * 0.9));
      return clamp((n - 0.34) * 2.6, 0.0, 1.5) * (shell + wisp) * life;
    }

    vec3 acesTone(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      float orb = uTime * 0.07 + 0.6;
      vec3 ro = vec3(cos(orb) * 4.7, 2.0 + sin(uTime * 0.09) * 0.4, sin(orb) * 4.7);
      vec3 ta = vec3(0.0, 0.05, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);
      vec3 key = normalize(uKey);

      // Life cycle: condense, hold and roll, dissipate.
      float ph = fract(uTime / CYCLE);
      float tr = mix(0.95, 0.60, smoothstep(0.0, 0.4, ph));
      float life = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.66, 1.0, ph));

      // March the sphere that encloses the ring.
      float RAD = 3.4;
      float b = dot(ro, rd);
      float cc = dot(ro, ro) - RAD * RAD;
      float disc = b * b - cc;
      float tEnter = 0.0;
      float tExit = -1.0;
      if (disc > 0.0) {
        float sq = sqrt(disc);
        tEnter = max(-b - sq, 0.0);
        tExit = -b + sq;
      }

      vec3 col = vec3(0.0);
      float trans = 1.0;
      if (tExit > tEnter) {
        float dt = (tExit - tEnter) / float(STEPS);
        float jit = hash12(gl_FragCoord.xy);
        float t = tEnter + dt * jit;
        for (int i = 0; i < STEPS; i++) {
          vec3 p = ro + rd * t;
          float d = smokeDensity(p, ph, life, tr);
          if (d > 0.01) {
            float dl = smokeDensity(p + key * 0.45, ph, life, tr);
            float shade = clamp(1.0 - dl * 2.2, 0.0, 1.0);
            vec3 sc = mix(vec3(0.04, 0.045, 0.06), vec3(0.40, 0.42, 0.47), shade);
            col += trans * sc * d * dt * uGain;
            trans *= exp(-d * dt * uAbsorb);
            if (trans < 0.04) break;
          }
          t += dt;
        }
      }
      col += trans * starfield(rd);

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
  reEl.textContent = (2.4 + Math.sin(t * 0.2) * 0.2).toFixed(1) + 'M';
  omegaEl.textContent = (0.31 + Math.sin(t * 0.3) * 0.02).toFixed(2) + ' RAD/S';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
