/**
 * Voronoi crystal cavern. The walls are the cell faces of a 3D Voronoi diagram, raymarched
 * by evaluating iq's two-pass cell/edge distance per step; a bounded sphere keeps the cavern
 * closed, a bubble carved around the camera keeps near walls out of the lens, and a warm
 * point light drifts on a Lissajous path, flickering, catching the flat crystal facets.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2.6; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 56;
const CELL = 1.3; // Voronoi cell size, world units
const WALL = 0.05; // half thickness of the crystal walls
const CAVERN_R = 7.2; // radius of the bounding shell
const LIGHT_INT = 16.0; // intensity of the drifting lantern
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0x04100e, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uAspect: { value: 1 },
  uCam: { value: new THREE.Vector3() },
  uLight: { value: new THREE.Vector3() },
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
    uniform vec3 uCam;
    uniform vec3 uLight;

    const int STEPS = ${MARCH_STEPS};
    const float CELL = ${CELL.toFixed(3)};
    const float WALL = ${WALL.toFixed(3)};
    const float CAVERN_R = ${CAVERN_R.toFixed(3)};
    const float BUBBLE = 1.15;
    const float FLOOR_Y = 2.4;
    const float LIGHT_INT = ${LIGHT_INT.toFixed(2)};

    vec3 hash33(vec3 p) {
      p = fract(p * vec3(0.1031, 0.1030, 0.0973));
      p += dot(p, p.yxz + 33.33);
      return fract((p.xxy + p.yxx) * p.zyx);
    }

    float voronoiEdges(vec3 p) {
      vec3 n = floor(p);
      vec3 f = p - n;
      vec3 mg = vec3(0.0);
      vec3 mr = vec3(0.0);
      float md = 8.0;
      for (int k = -1; k <= 1; k++) {
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec3 g = vec3(float(i), float(j), float(k));
            vec3 r = g + hash33(n + g) - f;
            float d = dot(r, r);
            if (d < md) { md = d; mr = r; mg = g; }
          }
        }
      }
      float ed = 8.0;
      for (int k = -1; k <= 1; k++) {
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec3 g = mg + vec3(float(i), float(j), float(k));
            vec3 r = g + hash33(n + g) - f;
            if (dot(mr - r, mr - r) > 0.0001) {
              ed = min(ed, dot(0.5 * (mr + r), normalize(r - mr)));
            }
          }
        }
      }
      return ed;
    }

    vec2 mapScene(vec3 p) {
      float d = voronoiEdges(p / CELL) * CELL - WALL;
      d = max(d, length(p) - CAVERN_R);
      d = max(d, BUBBLE - length(p - uCam));
      d = max(d, 0.30 - length(p - uLight));
      vec2 res = vec2(d, 1.0);
      float fl = max(p.y + FLOOR_Y, length(p) - (CAVERN_R - 0.4));
      if (fl < res.x) { res = vec2(fl, 2.0); }
      float bulb = length(p - uLight) - 0.11;
      if (bulb < res.x) { res = vec2(bulb, 4.0); }
      return res;
    }

    vec3 calcNormal(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.004;
      return normalize(
        k.xyy * mapScene(p + k.xyy * h).x +
        k.yyx * mapScene(p + k.yyx * h).x +
        k.yxy * mapScene(p + k.yxy * h).x +
        k.xxx * mapScene(p + k.xxx * h).x
      );
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      vec3 ro = uCam;
      vec3 ta = vec3(0.0, -0.35, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.7 + rt * sc.x + up * sc.y);

      float t = 0.1;
      float m = -1.0;
      for (int i = 0; i < STEPS; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.0015 * t) { m = h.y; break; }
        t += h.x * 0.85;
        if (t > 17.0) { break; }
      }

      vec3 bgCol = vec3(0.008, 0.022, 0.026);
      vec3 col = bgCol + vec3(0.55, 0.32, 0.14) *
        pow(max(dot(rd, normalize(uLight - uCam + vec3(0.001))), 0.0), 9.0) * 0.22;
      if (m > -0.5) {
        vec3 pos = ro + rd * t;
        vec3 n = calcNormal(pos);
        vec3 ld = uLight - pos;
        float ldist = max(length(ld), 0.001);
        ld /= ldist;
        float att = LIGHT_INT / (1.0 + 0.38 * ldist * ldist);
        att *= 0.9 + 0.1 * sin(uTime * 6.3) * sin(uTime * 4.1 + 1.7);
        float dif = clamp(dot(n, ld), 0.0, 1.0);
        vec3 hlf = normalize(ld - rd);
        float spe = pow(clamp(dot(n, hlf), 0.0, 1.0), 80.0);
        float fre = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 3.0);
        if (m < 1.5) {
          vec3 base = vec3(0.05, 0.11, 0.12);
          col = base * (vec3(0.20, 0.34, 0.36) + dif * att * vec3(1.0, 0.72, 0.42));
          col += vec3(1.0, 0.72, 0.42) * spe * att * 1.5;
          col += vec3(0.30, 0.85, 0.85) * fre * 0.3;
        } else if (m < 2.5) {
          vec3 base = vec3(0.05, 0.06, 0.06);
          col = base * (vec3(0.18, 0.26, 0.28) + dif * att * vec3(1.0, 0.72, 0.42));
          col += vec3(0.10, 0.16, 0.17) * clamp(n.y, 0.0, 1.0);
          col += vec3(1.0, 0.72, 0.42) * spe * att * 0.4;
        } else {
          col = vec3(1.0, 0.78, 0.45) * 5.0;
        }
        col = mix(col, bgCol, smoothstep(3.5, 13.0, t));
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

// Camera orbits inside the shell; the lantern drifts on a slower Lissajous path.
function updateScene(t) {
  uniforms.uTime.value = t;
  uniforms.uCam.value.set(
    Math.sin(t * 0.05) * 4.6,
    0.45 + Math.sin(t * 0.083) * 0.3,
    Math.cos(t * 0.05) * 4.6
  );
  uniforms.uLight.value.set(
    Math.sin(t * 0.31) * 2.7,
    0.6 + Math.sin(t * 0.23) * 1.1,
    Math.cos(t * 0.27) * 2.7 - 0.6
  );
}

// One synchronous frame so the shaders are compiled before the first capture.
updateScene(0.6);
renderer.render(scene, camera);

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  updateScene(t);
  if (readout) {
    const drift = Math.round((((t * 0.31) % (Math.PI * 2)) / (Math.PI * 2)) * 360);
    readout.textContent = String(drift).padStart(3, '0');
  }
  renderer.render(scene, camera);
});
