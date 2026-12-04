/**
 * Subsurface volumetric water shafts with dancing caustic ribbons.
 *
 * One procedural caustic function drives everything: three interfering sine wave trains
 * on a warped domain, sharpened along their zero crossings so they form bright ribbons.
 * The primary ray is marched through the water column between the sandy floor and the
 * surface; each sample accumulates light scaled by a vertical beam profile and the same
 * caustic pattern at a wider scale, which is what makes the shafts above the floor dance
 * in step with the ribbons below them. The floor is shaded with sand and the caustic at
 * full scale, and rays pointing up land on the shimmering underside of the surface.
 * Front-to-back transmittance decays exponentially with distance, which doubles as the
 * water's depth fog, and everything finally sinks into a deep teal backdrop.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RENDER_SCALE = 0.42; // fraction of the viewport rendered; CSS upscales the canvas
const SHAFT_GAIN = 0.35; // brightness of the volumetric shafts
const FLOOR_GAIN = 3.0; // brightness of the caustic ribbons on the sand
const FOG = 0.18; // exponential light decay per world unit of water
const CAUSTIC_SCALE = 0.30; // shaft pattern scale across the floor plane
// STEPS, SURF and FOCAL are constants inside the fragment shader.
// ---------------------------------------------------------------------------------------------

const hero = document.querySelector('.hero');
const canvas = document.querySelector('[data-canvas]');
const depthEl = document.querySelector('[data-depth]');
const tempEl = document.querySelector('[data-temp]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(2, 2) },
  uGain: { value: SHAFT_GAIN },
  uFGain: { value: FLOOR_GAIN },
  uFog: { value: FOG },
  uCScale: { value: CAUSTIC_SCALE },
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
    uniform float uFGain;
    uniform float uFog;
    uniform float uCScale;

    const int STEPS = 36;
    const float SURF = 7.5;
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

    // Bright ribbons where the wave trains cancel: sharpened zero crossings.
    float caustic(vec2 q, float t) {
      vec2 p = q;
      float n = vnoise2(p * 0.9 + vec2(t * 0.30, -t * 0.24));
      p += vec2(n - 0.5, (0.5 - n) * 0.8) * 1.7;
      float a = sin(p.x * 1.7 + t * 1.9) * sin(p.y * 1.3 - t * 1.6);
      float b = sin((p.x + p.y) * 1.1 + t * 1.3) * sin((p.x - p.y * 0.6) * 1.9 - t * 2.3);
      float f = a * b;
      float c = clamp(1.0 - abs(f) * 2.2, 0.0, 1.0);
      float un = vnoise2(p * 2.1 + t * 0.5);
      float cc = c * c;
      return cc * cc * (0.55 + 0.45 * un);
    }

    vec3 acesTone(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      vec3 ro = vec3(sin(uTime * 0.06) * 0.8, 2.3 + sin(uTime * 0.05) * 0.15, 4.0 + sin(uTime * 0.05) * 1.2);
      vec3 fw = normalize(vec3(0.0, -0.22, -1.0));
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);

      // Where the ray ends: the sandy floor, or the underside of the surface.
      float tFloor = 1e4;
      if (rd.y < -0.0005) tFloor = (0.0 - ro.y) / rd.y;
      float tSurf = 1e4;
      if (rd.y > 0.0005) tSurf = (SURF - ro.y) / rd.y;
      float tEnd = min(min(tFloor, tSurf), 22.0);

      // March the water column, accumulating the dancing shafts.
      vec3 col = vec3(0.0);
      float trans = 1.0;
      if (tEnd > 0.0) {
        float dt = min(tEnd, 9.0) / float(STEPS);
        float jit = hash12(gl_FragCoord.xy);
        float t = dt * jit;
        for (int i = 0; i < STEPS; i++) {
          if (t > tEnd) break;
          vec3 p = ro + rd * t;
          float vert = smoothstep(0.0, 1.2, p.y) * smoothstep(SURF, SURF - 3.0, p.y);
          float ca = caustic(p.xz * uCScale + vec2(uTime * 0.10, 0.0), uTime * 1.6);
          float e = vert * ca * dt * uGain;
          col += trans * vec3(0.45, 0.80, 0.85) * e;
          trans *= exp(-dt * uFog);
          t += dt;
        }
      }

      // The landing point.
      vec3 waterDeep = vec3(0.004, 0.050, 0.078);
      if (tFloor < tSurf) {
        vec3 hitF = ro + rd * tFloor;
        float ca = caustic(hitF.xz * 0.55 + vec2(uTime * 0.08, 0.0), uTime * 1.9);
        vec3 sand = mix(vec3(0.22, 0.26, 0.22), vec3(0.36, 0.39, 0.31), fbm2s(hitF.xz * 0.6 + vec2(3.0, 5.0)));
        vec3 floorCol = sand * (0.12 + uFGain * ca * vec3(1.0, 0.98, 0.90));
        col += trans * floorCol;
        col += trans * trans * waterDeep;
      } else {
        vec3 hitS = ro + rd * tSurf;
        float ca = caustic(hitS.xz * 0.4 + vec2(uTime * 0.08, 0.0), uTime * 2.1);
        col += trans * (vec3(0.30, 0.70, 0.80) * (0.30 + 0.8 * ca));
        col += trans * trans * vec3(0.02, 0.10, 0.14);
      }

      col = acesTone(col * 1.15);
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
  depthEl.textContent = '-' + (18.4 + Math.sin(t * 0.25) * 0.4).toFixed(1) + ' M';
  tempEl.textContent = (24.1 + Math.sin(t * 0.18) * 0.1).toFixed(1) + ' \u00B0C';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', layout);
