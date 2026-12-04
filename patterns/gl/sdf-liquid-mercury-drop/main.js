/**
 * Liquid mercury drop. Three spheres are smoothly fused with a polynomial smin and the
 * surface carries a travelling ripple, all raymarched in one shader. Chrome shading samples
 * a procedural studio environment through the reflected ray. The satellite lobe is pulled
 * toward the pointer with a lagging spring, so the blob and its contact shadow stretch to
 * follow the cursor.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 64;
const FUSE = 0.5; // blend radius of the smooth union
const RIPPLE_AMP = 0.026; // surface tension ripple height
const POINTER_REACH = 1.25; // how far the satellite lobe can travel with the pointer
const SPRING = 3.5; // how quickly the lobe catches up, per second
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0xdfe2e6, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: 1 },
  uPointer: { value: new THREE.Vector2(0, 0) },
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
    uniform vec2 uPointer;

    const int STEPS = ${MARCH_STEPS};
    const float FUSE = ${FUSE.toFixed(3)};
    const float RIPPLE_AMP = ${RIPPLE_AMP.toFixed(4)};
    const float POINTER_REACH = ${POINTER_REACH.toFixed(3)};

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    vec3 satPos() {
      return vec3(1.45, -0.05, 0.35)
        + vec3(uPointer.x * POINTER_REACH, uPointer.y * 0.9, 0.0)
        + 0.10 * vec3(sin(uTime * 1.13), sin(uTime * 0.87 + 2.0), sin(uTime * 1.51 + 4.0));
    }

    float mapBlob(vec3 p) {
      float d1 = length(p) - 1.02;
      float d2 = length(p - satPos()) - 0.46;
      float d3 = length(p - (vec3(-1.35, 0.72, -0.35)
        + 0.16 * vec3(sin(uTime * 0.71), 0.0, sin(uTime * 0.53)))) - 0.40;
      float d = smin(d1, d2, FUSE);
      d = smin(d, d3, 0.42);
      float wob = sin(p.x * 3.3 + uTime * 1.6)
        * sin(p.y * 2.9 - uTime * 1.15)
        * sin(p.z * 3.6 + uTime * 0.8);
      return d + wob * RIPPLE_AMP;
    }

    vec3 calcNormal(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.002;
      return normalize(
        k.xyy * mapBlob(p + k.xyy * h) +
        k.yyx * mapBlob(p + k.yyx * h) +
        k.yxy * mapBlob(p + k.yxy * h) +
        k.xxx * mapBlob(p + k.xxx * h)
      );
    }

    vec3 envStudio(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.055, 0.06, 0.07), vec3(0.40, 0.43, 0.47), pow(up, 1.6));
      col += vec3(1.0) * exp(-((up - 0.72) * (up - 0.72)) / 0.0016) * 1.5;
      col += vec3(0.8, 0.85, 0.9) * exp(-((up - 0.44) * (up - 0.44)) / 0.0036) * 0.5;
      col += vec3(1.0, 0.98, 0.95) * pow(max(dot(rd, normalize(vec3(-0.45, 0.6, 0.5))), 0.0), 30.0) * 1.3;
      return col;
    }

    vec3 backdrop(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.63, 0.66, 0.70), vec3(0.90, 0.91, 0.93), pow(up, 1.5));
      col += vec3(1.0) * pow(max(dot(rd, normalize(vec3(-0.45, 0.6, 0.5))), 0.0), 10.0) * 0.2;
      return col;
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      float az = 0.05 * sin(uTime * 0.12);
      vec3 ro = vec3(4.7 * sin(az), 0.35, 4.7 * cos(az));
      vec3 ta = vec3(0.0, 0.15, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.9 + rt * sc.x + up * sc.y);

      float t = 0.3;
      float m = -1.0;
      for (int i = 0; i < STEPS; i++) {
        float d = mapBlob(ro + rd * t);
        if (d < 0.0012 * t) { m = 1.0; break; }
        t += d * 0.9;
        if (t > 14.0) { break; }
      }

      vec3 col;
      if (m < -0.5) {
        col = backdrop(rd);
        if (rd.y < -0.02) {
          float g = (-1.75 - ro.y) / rd.y;
          if (g > 0.0) {
            vec3 gp = ro + rd * g;
            vec2 dv = gp.xz - satPos().xz * 0.35;
            col *= 1.0 - exp(-dot(dv, dv) * 0.55) * 0.5;
          }
        }
      } else {
        vec3 pos = ro + rd * t;
        vec3 n = calcNormal(pos);
        vec3 refl = reflect(rd, n);
        float fre = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 3.0);
        col = envStudio(refl) * (0.55 + 0.45 * fre);
        col += vec3(1.0) * pow(clamp(dot(refl, normalize(vec3(-0.45, 0.6, 0.5))), 0.0, 1.0), 90.0) * 1.2;
        col += vec3(0.9, 0.95, 1.0) * pow(clamp(dot(refl, normalize(vec3(0.6, 0.3, -0.55))), 0.0, 1.0), 40.0) * 0.5;
        col = mix(col, vec3(0.16, 0.17, 0.19), 0.1);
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

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.ty = -(e.clientY / window.innerHeight) * 2 + 1;
});

// One synchronous frame so the shaders are compiled before the first capture.
uniforms.uTime.value = 0.5;
renderer.render(scene, camera);

let last = performance.now();
renderer.setAnimationLoop((ms) => {
  const dt = Math.min(0.1, (ms - last) / 1000);
  last = ms;
  const k = 1 - Math.exp(-dt * SPRING);
  pointer.x += (pointer.tx - pointer.x) * k;
  pointer.y += (pointer.ty - pointer.y) * k;
  uniforms.uTime.value = ms / 1000;
  uniforms.uPointer.value.set(pointer.x, pointer.y);
  renderer.render(scene, camera);
});
