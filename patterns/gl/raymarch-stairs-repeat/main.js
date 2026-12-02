/**
 * The infinite staircase, raymarched.
 *
 * One tread-and-balustrade pair is repeated by domain repetition along the climb axis:
 * shift x back into a single step span and subtract the accumulated rise from y, and every
 * copy collapses onto the same local box. The camera follows the treads — its height jumps
 * one rise per step, the way a walker does — so it climbs forever without leaving the
 * geometry. Distance haze eats the summit, which is what sells "infinite".
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_SCALE = 0.55; // internal render size vs stage size (software WebGL budget)
const MAX_STEPS = 72; // raymarch steps per pixel
const STEP_W = 1.35; // tread depth along the climb axis
const RISE = 0.42; // height gained per step
const SPEED = 2.1; // world units per second the camera climbs
const FOG_DENSITY = 0.028; // how fast distance melts into the horizon
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const altEl = document.querySelector('[data-alt]');
const stepsEl = document.querySelector('[data-steps]');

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
    const float STEP_W = ${STEP_W.toFixed(3)};
    const float RISE = ${RISE.toFixed(3)};
    const float SPEED = ${SPEED.toFixed(3)};
    const float FOG_DENSITY = ${FOG_DENSITY.toFixed(4)};
    const float WIDTH = 2.4;

    float hash1(float n) {
      return fract(sin(n * 127.1) * 43758.5453);
    }

    float sdBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b + r;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    // One step: a tread box plus the balustrade wall that rides on its far edge.
    // mod() folds x into the step span and the rise lifts the copy to its floor.
    float map(vec3 p) {
      float id = floor(p.x / STEP_W);
      vec3 q = p;
      q.x = mod(p.x, STEP_W) - STEP_W * 0.5;
      q.y -= id * RISE;
      float tread = sdBox(q - vec3(0.0, -0.35, -WIDTH * 0.5), vec3(STEP_W * 0.5, 0.35, WIDTH * 0.5), 0.02);
      float wall = sdBox(q - vec3(0.0, 0.62, -WIDTH - 0.1), vec3(STEP_W * 0.5, 0.62, 0.1), 0.015);
      return min(tread, wall);
    }

    vec3 normalAt(vec3 p) {
      vec2 e = vec2(0.004, -0.004);
      return normalize(
        e.xyy * map(p + e.xyy) +
        e.yyx * map(p + e.yyx) +
        e.yxy * map(p + e.yxy) +
        e.xxx * map(p + e.xxx));
    }

    float shadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float m = 0.06;
      for (int i = 0; i < 20; i++) {
        float d = map(ro + rd * m);
        res = min(res, 12.0 * d / m);
        m += clamp(d, 0.08, 1.2);
        if (res < 0.05 || m > 12.0) break;
      }
      return clamp(res, 0.0, 1.0);
    }

    vec3 skyColor(vec3 rd) {
      vec3 sky = mix(vec3(0.99, 0.92, 0.8), vec3(0.62, 0.76, 0.9), pow(max(rd.y, 0.0), 0.55));
      sky += vec3(1.05, 0.8, 0.5) * pow(max(1.0 - abs(rd.y), 0.0), 6.0) * 0.25;
      return sky;
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y;
      float t = uTime;

      float camX = t * SPEED;
      float stepId = floor(camX / STEP_W);
      float bob = sin(t * 5.0) * 0.018 + sin(t * 2.5) * 0.012;
      vec3 ro = vec3(camX, (stepId + 0.5) * RISE + 1.55 + bob, 1.45 + sin(t * 0.4) * 0.1);
      vec3 ta = vec3(camX + 6.0, ro.y - 0.55, -1.15);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.5 + rt * uv.x + up * uv.y);

      float march = 0.0;
      float hit = 0.0;
      for (int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * march;
        float d = map(p);
        if (d < 0.002 + march * 0.0015) { hit = 1.0; break; }
        march += d * 0.95;
        if (march > 60.0) break;
      }

      vec3 col = skyColor(rd);
      if (hit > 0.5) {
        vec3 p = ro + rd * march;
        vec3 n = normalAt(p);
        float id = floor(p.x / STEP_W);
        float tone = 0.94 + 0.05 * hash1(id);
        vec3 base = vec3(0.78, 0.75, 0.7) * tone;
        if (n.y < 0.4) base *= 0.82;                                   // risers in shade
        if (p.z < -WIDTH + 0.05) base = vec3(0.72, 0.6, 0.47) * tone;  // sandstone balustrade

        vec3 sun = normalize(vec3(-0.45, 0.5, 0.45));
        float dif = max(dot(n, sun), 0.0);
        float sh = shadow(p + n * 0.02, sun);
        float amb = 0.35 + 0.3 * n.y;
        float ao = clamp(map(p + n * 0.3) / 0.3, 0.0, 1.0);
        vec3 lin = vec3(1.3, 1.05, 0.8) * dif * sh + vec3(0.5, 0.6, 0.75) * amb;
        col = base * lin * ao;

        col = mix(vec3(0.94, 0.88, 0.78), col, exp(-march * FOG_DENSITY));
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
  const climbed = t * SPEED;
  if (altEl) altEl.textContent = (climbed * (RISE / STEP_W)).toFixed(1).padStart(7, '0');
  if (stepsEl) stepsEl.textContent = String(Math.floor(climbed / STEP_W)).padStart(4, '0');
  renderer.render(scene, camera);
});
