/**
 * Raymarched Mandelbulb. A fullscreen fragment shader sphere-traces the classic power-8
 * escape-time distance estimator while the camera orbits the bulb and a slow cosine cycle
 * carries it in toward the lobes and back out. Shading is a distance-field gradient normal,
 * a two-tap ambient occlusion and an iteration-count glow that rims the deep crevices.
 *
 * Rendered at reduced internal resolution and scaled by CSS to fit the software WebGL budget.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const POWER = 8; // exponent of the Mandelbulb
const FRACTAL_ITER = 5; // escape-time iterations inside the distance estimator
const STEPS = 52; // sphere-tracing steps per ray
const ORBIT_RATE = 0.21; // rad/s of the camera orbit
const ZOOM_CYCLE = 17.5; // seconds for one in-and-out breath
const DIST_NEAR = 1.62; // camera distance at the closest zoom
const DIST_FAR = 3.4; // camera distance at the widest framing
const RES_SCALE = 0.4; // internal render scale before CSS upscales
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const zoomEl = document.querySelector('[data-zoom]');
const azEl = document.querySelector('[data-az]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
const size = () => ({
  w: Math.max(2, Math.round(window.innerWidth * RES_SCALE)),
  h: Math.max(2, Math.round(window.innerHeight * RES_SCALE)),
});
renderer.setSize(size().w, size().h, false);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(size().w, size().h) },
  },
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
    uniform vec2 uRes;

    float bulbDE(vec3 pos) {
      vec3 z = pos;
      float dr = 1.0;
      float r = 0.0;
      for (int i = 0; i < ${FRACTAL_ITER}; i++) {
        r = length(z);
        if (r > 2.2) break;
        float theta = acos(clamp(z.z / max(r, 1e-5), -1.0, 1.0));
        float phi = atan(z.y, z.x);
        dr = pow(r, ${(POWER - 1).toFixed(1)}) * ${POWER.toFixed(1)} * dr + 1.0;
        float zr = pow(r, ${POWER.toFixed(1)});
        theta *= ${POWER.toFixed(1)};
        phi *= ${POWER.toFixed(1)};
        z = zr * vec3(sin(theta) * cos(phi), sin(phi) * sin(theta), cos(theta)) + pos;
      }
      return 0.5 * log(max(r, 1e-5)) * r / dr;
    }

    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.0013, -0.0013);
      float d1 = bulbDE(p + e.xyy);
      float d2 = bulbDE(p + e.yyx);
      float d3 = bulbDE(p + e.yxy);
      float d4 = bulbDE(p + e.xxx);
      return normalize(e.xyy * d1 + e.yyx * d2 + e.yxy * d3 + e.xxx * d4);
    }

    void main() {
      vec2 sc = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
      float az = 0.6 + uTime * ${ORBIT_RATE.toFixed(3)};
      float el = 0.3 + 0.22 * sin(uTime * 0.09);
      float breath = 0.5 - 0.5 * cos(uTime * ${(2 * Math.PI / ZOOM_CYCLE).toFixed(4)});
      float dist = mix(${DIST_FAR.toFixed(2)}, ${DIST_NEAR.toFixed(2)}, breath);
      vec3 ro = dist * vec3(cos(el) * cos(az), sin(el), cos(el) * sin(az));
      vec3 fw = normalize(-ro);
      vec3 ri = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, ri);
      vec3 rd = normalize(fw * 1.6 + ri * sc.x + up * sc.y);

      float t = 0.0;
      bool hit = false;
      float steps = 0.0;
      for (int i = 0; i < ${STEPS}; i++) {
        vec3 p = ro + rd * t;
        float d = bulbDE(p);
        if (d < 0.0009 * t + 0.0006) {
          hit = true;
          break;
        }
        t += d * 0.85;
        steps += 1.0;
        if (t > 7.0) break;
      }

      vec3 col;
      if (hit) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        float aoNear = clamp(bulbDE(p + n * 0.07) / 0.07, 0.0, 1.0);
        float aoFar = clamp(bulbDE(p + n * 0.32) / 0.32, 0.0, 1.0);
        float ao = 0.2 + 0.8 * (0.6 * aoNear + 0.4 * aoFar);
        vec3 L1 = normalize(vec3(0.6, 0.7, 0.4));
        float d1 = max(dot(n, L1), 0.0);
        vec3 R = reflect(rd, n);
        float rim = pow(max(dot(R, normalize(vec3(-0.5, 0.4, -0.6))), 0.0), 6.0);
        vec3 base = mix(vec3(0.16, 0.1, 0.24), vec3(0.78, 0.66, 0.55), d1);
        col = base * (0.28 + 0.8 * d1) * ao;
        col += vec3(0.45, 0.6, 0.95) * rim * 0.7 * ao;
        col += vec3(0.16, 0.1, 0.3) * ao * 0.35;
      } else {
        float h = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
        col = mix(vec3(0.015, 0.015, 0.03), vec3(0.08, 0.06, 0.14), pow(h, 1.6));
      }

      // iteration-count glow rims the silhouette and the deep crevices
      col += vec3(0.22, 0.3, 0.6) * pow(steps / ${STEPS}.0, 2.2) * 0.32;
      col = col / (1.0 + col * 0.5);
      float vig = smoothstep(1.7, 0.4, length(vUv - 0.5));
      col *= 0.7 + 0.3 * vig;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function frame(now) {
  const t = now / 1000;
  material.uniforms.uTime.value = t;
  const breath = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / ZOOM_CYCLE);
  zoomEl.textContent = `${(DIST_FAR / (DIST_FAR + (DIST_NEAR - DIST_FAR) * breath)).toFixed(2)}×`;
  azEl.textContent = `${String(Math.round((((0.6 + t * ORBIT_RATE) * 57.29578) % 360 + 360) % 360)).padStart(3, '0')}°`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const s = size();
  renderer.setSize(s.w, s.h, false);
  material.uniforms.uRes.value.set(s.w, s.h);
});
