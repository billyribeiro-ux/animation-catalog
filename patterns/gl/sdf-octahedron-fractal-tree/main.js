/**
 * Octahedron fractal tree. A kaleidoscopic IFS: each iteration folds space with abs(),
 * rotates it and scales it, then an octahedron seeds the terminal distance. Scroll progress
 * drives the fold scale, branch spread and fold angle, so a single bronze solid unfolds into
 * a five-iteration tree while the camera orbits and pulls back. Metallic shading samples a
 * procedural studio environment.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RES_DIV = 2; // internal render scale; CSS stretches the canvas back up
const MARCH_STEPS = 80;
const ITERATIONS = 5; // fold depth of the IFS
const FOLD_SCALE = 1.62; // per-iteration zoom at full unfold
const BRANCH = 1.2; // branch spread at full unfold
const FOLD_ANGLE = 0.72; // fold rotation at full unfold, radians
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const track = document.querySelector('[data-track]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setClearColor(0x0d0b08, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uProgress: { value: 0 },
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
    uniform float uProgress;
    uniform float uAspect;

    const int STEPS = ${MARCH_STEPS};
    const int ITER = ${ITERATIONS};
    const float FOLD_SCALE = ${FOLD_SCALE.toFixed(3)};
    const float BRANCH = ${BRANCH.toFixed(3)};
    const float FOLD_ANGLE = ${FOLD_ANGLE.toFixed(3)};

    mat2 rot2(float a) {
      float c = cos(a);
      float s = sin(a);
      return mat2(c, -s, s, c);
    }

    float sdOcta(vec3 p, float s) {
      p = abs(p);
      return (p.x + p.y + p.z - s) * 0.57735027;
    }

    float dFractal(vec3 p, float unf) {
      float sc = mix(1.03, FOLD_SCALE, unf);
      float spread = BRANCH * unf;
      float ang = FOLD_ANGLE * unf;
      p.xz *= rot2(0.4 + unf * 2.2);
      p.xy *= rot2(-0.1 + unf * 0.55);
      vec3 q = p;
      float scale = 1.0;
      for (int i = 0; i < ITER; i++) {
        q = abs(q);
        q.xy *= rot2(ang);
        q.yz *= rot2(ang * 0.6);
        q = q * sc - vec3(spread);
        scale *= sc;
      }
      return sdOcta(q, mix(2.1, 2.85, unf)) / scale;
    }

    vec2 mapScene(vec3 p) {
      float unf = uProgress;
      float d = dFractal(p, unf);
      d = max(d, length(p) - (2.5 + 0.9 * unf));
      return vec2(d, 1.0);
    }

    vec3 calcNormal(vec3 p) {
      const vec2 k = vec2(1.0, -1.0);
      const float h = 0.002;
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
        float hh = 0.02 + 0.14 * float(i) / 3.0;
        float dd = mapScene(p + n * hh).x;
        occ += (hh - dd) * sca;
        sca *= 0.8;
      }
      return clamp(1.0 - 1.6 * occ, 0.0, 1.0);
    }

    vec3 envMetal(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.035, 0.03, 0.024), vec3(0.16, 0.135, 0.1), pow(up, 1.5));
      col += vec3(0.9, 0.72, 0.45) * smoothstep(0.6, 0.7, up) * smoothstep(0.88, 0.76, up) * 0.8;
      col += vec3(1.0, 0.85, 0.6) * pow(max(dot(rd, normalize(vec3(-0.5, 0.6, 0.4))), 0.0), 26.0) * 1.1;
      return col;
    }

    vec3 backdrop(vec3 rd) {
      float up = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      vec3 col = mix(vec3(0.03, 0.024, 0.018), vec3(0.105, 0.085, 0.062), pow(up, 1.6));
      col += vec3(0.55, 0.38, 0.2) * pow(max(dot(rd, normalize(vec3(-0.5, 0.55, 0.4))), 0.0), 12.0) * 0.35;
      return col;
    }

    void main() {
      vec2 sc = (vUv * 2.0 - 1.0) * vec2(uAspect, 1.0);
      float unf = uProgress;
      float az = -0.55 + unf * 2.05;
      float el = 0.3 - unf * 0.2;
      float rad = 4.4 + unf * 1.7;
      vec3 ta = vec3(0.0, 0.15 + 0.3 * unf, 0.0);
      vec3 ro = ta + rad * vec3(sin(az) * cos(el), sin(el), cos(az) * cos(el));
      vec3 fw = normalize(ta - ro);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.8 + rt * sc.x + up * sc.y);

      vec3 keyDir = normalize(vec3(-0.5, 0.62, 0.45));
      float t = 0.4;
      float m = -1.0;
      for (int i = 0; i < STEPS; i++) {
        vec2 h = mapScene(ro + rd * t);
        if (h.x < 0.0012 * t) { m = h.y; break; }
        t += h.x * 0.85;
        if (t > 14.0) { break; }
      }

      vec3 col = backdrop(rd);
      if (m > -0.5) {
        vec3 pos = ro + rd * t;
        vec3 n = calcNormal(pos);
        float ao = calcAO(pos, n);
        float dif = clamp(dot(n, keyDir), 0.0, 1.0);
        vec3 refl = reflect(rd, n);
        float fre = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 4.0);
        vec3 base = vec3(0.42, 0.3, 0.16);
        col = base * (0.18 + 1.1 * dif * vec3(1.0, 0.9, 0.72));
        col *= 0.35 + 0.65 * ao;
        col += envMetal(refl) * (0.34 + 0.6 * fre);
        col += vec3(1.0, 0.85, 0.6) * pow(clamp(dot(refl, keyDir), 0.0, 1.0), 48.0) * 0.9;
        float fog = 1.0 - exp(-0.0012 * t * t);
        col = mix(col, backdrop(rd), fog);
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
renderer.render(scene, camera);

renderer.setAnimationLoop(() => {
  const span = Math.max(1, track.offsetHeight - window.innerHeight);
  const progress = Math.min(1, Math.max(0, window.scrollY / span));
  uniforms.uProgress.value = progress;
  if (readout) readout.textContent = String(Math.round(progress * 100)).padStart(3, '0');
  if (fill) fill.style.transform = `scaleX(${progress})`;
  renderer.render(scene, camera);
});
