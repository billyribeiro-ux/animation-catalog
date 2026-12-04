/**
 * Escher staircase loop. Twenty-two treads are domain-repeated around a ring; each tread sits
 * one rise higher than the last, and the vertical jump where the ring closes is buried inside
 * a corner tower, so the flight reads as climbing forever. The domain rotates continuously,
 * which makes the whole staircase appear to ascend endlessly. The camera is orthographic and
 * the shading is a flat two-tone lithograph: bone treads, a darker tower and a red column.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 64;
const TREADS = 22; // treads around the ring
const RISE = 0.155; // climb per tread, world units
const RING_R = 2.3; // radius of the stair centreline
const CLIMB = 0.5; // rotation rate, radians per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0xedeae0, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: 1 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform float uTime;
    uniform float uAspect;

    const int STEPS = ${MARCH_STEPS};
    const float TWO_PI = 6.28318530718;
    const float N_STEPS = ${TREADS.toFixed(1)};
    const float RISE = ${RISE.toFixed(4)};
    const float RING_R = ${RING_R.toFixed(3)};
    const float CLIMB = ${CLIMB.toFixed(3)};
    const float PITCH = TWO_PI * RING_R / N_STEPS;

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdRoundBox(vec3 p, vec3 b, float r) {
      vec3 q = abs(p) - b + r;
      return length(max(q, vec3(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
    }

    float sdStairs(vec3 q) {
      float ang = atan(q.x, q.z);
      float u = (ang / TWO_PI + 0.5) * N_STEPS;
      float si = floor(u);
      float fu = fract(u) - 0.5;
      float h = (si - N_STEPS * 0.5) * RISE;
      float rad = length(q.xz) - RING_R;
      vec3 lp = vec3(rad, q.y - h, fu * PITCH);
      return sdRoundBox(lp, vec3(0.32, RISE * 0.5, PITCH * 0.5), 0.02);
    }

    vec2 mapScene(vec3 p) {
      vec3 q = p;
      q.xz *= rot2(uTime * CLIMB);
      vec2 res = vec2(sdStairs(q), 1.0);
      float co = max(length(q.xz) - 0.52, abs(q.y) - 1.9);
      if (co < res.x) { res = vec2(co, 3.0); }
      float tw = sdRoundBox(q - vec3(0.0, 0.0, -(RING_R + 0.15)), vec3(0.78, 2.15, 0.78), 0.04);
      if (tw < res.x) { res = vec2(tw, 2.0); }
      return res;
    }

    vec3 calcNormal(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.003;
      return normalize(
        k.xyy * mapScene(p + k.xyy * h).x +
        k.yyx * mapScene(p + k.yyx * h).x +
        k.yxy * mapScene(p + k.yxy * h).x +
        k.xxx * mapScene(p + k.xxx * h).x
      );
    }

    float calcAO(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 4; i++) {
        float hh = 0.02 + 0.13 * float(i) / 3.0;
        float dd = mapScene(p + n * hh).x;
        occ += (hh - dd) * sca;
        sca *= 0.8;
      }
      return clamp(1.0 - 1.8 * occ, 0.0, 1.0);
    }

    vec3 backdrop(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      return mix(vec3(0.885, 0.865, 0.83), vec3(0.965, 0.955, 0.925), pow(up, 1.3));
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0) * 3.1;
      vec3 fw = normalize(vec3(0.42, -0.58, 0.70));
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 ro = -fw * 16.0 + rt * sc.x + up * sc.y;
      vec3 rd = fw;

      float t = 8.0;
      float m = -1.0;
      for (int i = 0; i < STEPS; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.0016 * t) { m = h.y; break; }
        t += h.x * 0.9;
        if (t > 26.0) { break; }
      }

      vec3 col;
      if (m < -0.5) {
        col = backdrop(rd);
        if (rd.y < -0.02) {
          float g = (-2.95 - ro.y) / rd.y;
          if (g > 0.0) {
            vec3 gp = ro + rd * g;
            col *= 1.0 - exp(-dot(gp.xz, gp.xz) * 0.24) * 0.3;
          }
        }
      } else {
        vec3 pos = ro + rd * t;
        vec3 n = calcNormal(pos);
        float ao = calcAO(pos, n);
        vec3 keyDir = normalize(vec3(-0.45, 0.78, 0.44));
        float dif = clamp(dot(n, keyDir) * 0.8 + 0.2, 0.0, 1.0);
        float fil = clamp(dot(n, normalize(vec3(0.5, 0.2, -0.7))), 0.0, 1.0);
        vec3 albedo;
        if (m < 1.5) { albedo = vec3(0.92, 0.90, 0.86); }
        else if (m < 2.5) { albedo = vec3(0.84, 0.81, 0.76); }
        else { albedo = vec3(0.78, 0.22, 0.16); }
        col = albedo * (0.28 + 0.72 * dif + 0.12 * fil) * (0.45 + 0.55 * ao);
      }
      col = pow(col, vec3(0.4545));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(Math.max(2, Math.round(w / RES_DIV)), Math.max(2, Math.round(h / RES_DIV)), false);
  uniforms.uAspect.value = w / h;
}
window.addEventListener('resize', resize);
resize();

// One synchronous frame so the shaders are compiled before the first capture.
uniforms.uTime.value = 0.5;
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  uniforms.uTime.value = ms / 1000;
  renderer.render(scene, camera);
});
