/**
 * Domain-repeat pillars. A single fluted column — cosine-fluted shaft, rounded plinth and
 * capital — is instanced across an infinite xz grid by folding the sample point into its
 * domain cell; each cell hashes its own rotation so the rhythm never quite repeats. A
 * scroll-scrubbed progress value dollies the camera down the concourse while exponential fog,
 * tuned to the exact background colour, recedes the bays into warm haze. One raymarch, no
 * geometry, no post.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2;   // seconds the dolly lags behind the scroll
const RES = 0.5;     // internal render scale (software WebGL budget)
const TRAVEL = 30;   // world units the camera travels over the full scroll
const CELLX = 3.3;   // column spacing across the concourse
const CELLZ = 5.6;   // column spacing down the concourse
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uRes: { value: new THREE.Vector2(renderer.domElement.width, renderer.domElement.height) },
  uProg: { value: 0 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec2 uRes;
    uniform float uProg;
    varying vec2 vUv;

    const float CELLX = 3.3;
    const float CELLZ = 5.6;
    const int STEPS = 66;
    const float MAX_DIST = 30.0;
    const float FOG = 0.0035;   // squared fog falloff toward the haze colour

    float hashf(vec2 v) {
      return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453);
    }

    float sdBox(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
    }

    float sminf(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float columnSDF(vec3 p, float seed) {
      float ang = atan(p.z, p.x);
      float flut = cos(ang * 14.0 + seed * 6.28) * 0.05;
      float shaft = length(p.xz) - (0.62 + flut);
      shaft = max(shaft, abs(p.y - 2.7) - 2.25);
      float base = sdBox(vec3(p.x, p.y - 0.22, p.z), vec3(0.88, 0.24, 0.88)) - 0.05;
      float cap = sdBox(vec3(p.x, p.y - 5.2, p.z), vec3(0.82, 0.28, 0.82)) - 0.05;
      float d = sminf(shaft, base, 0.12);
      return sminf(d, cap, 0.12);
    }

    float mapScene(vec3 p) {
      vec2 id = floor((p.xz + vec2(CELLX, CELLZ) * 0.5) / vec2(CELLX, CELLZ));
      vec2 q = p.xz - id * vec2(CELLX, CELLZ);
      float seed = hashf(id);
      float ra = (seed - 0.5) * 0.9;
      float cr = cos(ra);
      float sr = sin(ra);
      q = mat2(cr, -sr, sr, cr) * q;
      float d = columnSDF(vec3(q.x, p.y, q.y), seed);
      float floorD = p.y + 0.02;
      return min(d, floorD);
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.002;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      float t = uProg;
      vec3 ro = vec3(1.65 + sin(t * 2.1) * 0.3, 1.35, 2.0 - t * 30.0);
      vec3 fw = normalize(vec3(sin(t * 1.5) * 0.18, -0.05, -1.0));
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(fw * 1.4 + rt * uv.x + up * uv.y);

      vec3 haze = vec3(0.788, 0.702, 0.584);
      float travel = 0.05;
      float hit = 0.0;
      float ao = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0012 + travel * 0.0013) {
          hit = 1.0;
          ao = 1.0 - float(i) / float(STEPS);
          break;
        }
        travel += d * 0.8;
        if (travel > MAX_DIST) break;
      }

      vec3 col = haze;
      if (hit > 0.5) {
        vec3 sp = ro + rd * travel;
        vec3 n = mapNormal(sp);
        vec3 lkey = normalize(vec3(-0.38, 0.42, -0.62));
        float dif = clamp(dot(n, lkey), 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 40.0);
        float isFloor = step(sp.y, 0.03);
        vec3 stoneCol = mix(vec3(0.62, 0.55, 0.45), vec3(0.68, 0.6, 0.48), isFloor);
        vec3 shade = stoneCol * (0.34 + dif * vec3(0.85, 0.68, 0.5)) * (0.5 + 0.5 * ao);
        shade += spe * vec3(1.0, 0.85, 0.62) * 0.35 * (1.0 - isFloor) * (0.4 + 0.6 * ao);
        float fogv = exp(-travel * travel * FOG);
        col = mix(haze, shade, fogv);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const driver = { progress: 0 };

const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `bay ${String(1 + Math.floor(self.progress * 23)).padStart(3, '0')} / ∞`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(driver, { progress: 1, ease: 'none', duration: 1 }, 0);

gsap.set(captions, { autoAlpha: 0 });
timeline
  .to(captions[0], { autoAlpha: 1, duration: 0.05 }, 0.02)
  .to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.06 }, 0.2)
  .fromTo(captions[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, immediateRender: false }, 0.4)
  .to(captions[1], { autoAlpha: 0, yPercent: -8, duration: 0.06 }, 0.62)
  .fromTo(captions[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, immediateRender: false }, 0.82);

renderer.setAnimationLoop(() => {
  uniforms.uProg.value = driver.progress;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
});
