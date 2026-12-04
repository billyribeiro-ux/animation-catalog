/**
 * Raymarched fractal dive. A full-screen triangle marches an 80-step sphere trace through a
 * Menger distance field bounded to an orb, accumulating glow along the ray; scroll scrubs the
 * camera from an outside establishing shot down a spiralling path that lines up with the
 * shell's axis channel and ends inside the hollow core. Rendered at half resolution and
 * scaled by CSS to keep the software rasteriser comfortable.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the dive lags behind the scroll
const RES_SCALE = 0.5; // internal render scale, CSS scales the canvas back up
const STEPS = 80; // march steps, also the HUD readout
const ORB_R = 1.45; // bounding sphere of the fractal
const DIVE = { from: 6.4, to: 0.35 }; // camera distance to the core at progress 0 and 1
const ALIGN_AT = 0.78; // progress at which the path starts lining up with the +x channel
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const depthEl = document.querySelector('[data-depth]');
const glowEl = document.querySelector('[data-glow]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(
  Math.max(2, Math.floor(window.innerWidth * RES_SCALE)),
  Math.max(2, Math.floor(window.innerHeight * RES_SCALE)),
  false
);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uCamPos: { value: new THREE.Vector3(0, 0, DIVE.from) },
  uResolution: {
    value: new THREE.Vector2(
      Math.max(2, Math.floor(window.innerWidth * RES_SCALE)),
      Math.max(2, Math.floor(window.innerHeight * RES_SCALE))
    ),
  },
  uBloom: { value: 0.9 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  depthTest: false,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCamPos;
    uniform vec2 uResolution;
    uniform float uBloom;
    varying vec2 vUv;

    const int STEPS = ${STEPS};
    const float MAX_T = 13.0;
    const float ORB_R = ${ORB_R.toFixed(2)};

    float sdBox(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, vec3(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0);
    }

    float map(vec3 p) {
      float d = sdBox(p, vec3(1.25));
      float s = 1.0;
      for (int m = 0; m < 4; m++) {
        vec3 a = mod(p * s, 2.0) - 1.0;
        s *= 3.0;
        vec3 r = abs(1.0 - 3.0 * abs(a));
        float da = max(r.x, r.y);
        float db = max(r.y, r.z);
        float dc = max(r.z, r.x);
        float c = (min(da, min(db, dc)) - 1.0) / s;
        d = max(d, c);
      }
      return max(d, length(p) - ORB_R);
    }

    vec3 calcNormal(vec3 p) {
      float e = 0.0012;
      float nx = map(p + vec3(e, 0.0, 0.0)) - map(p - vec3(e, 0.0, 0.0));
      float ny = map(p + vec3(0.0, e, 0.0)) - map(p - vec3(0.0, e, 0.0));
      float nz = map(p + vec3(0.0, 0.0, e)) - map(p - vec3(0.0, 0.0, e));
      return normalize(vec3(nx, ny, nz));
    }

    void main() {
      vec2 sc = vUv * 2.0 - 1.0;
      float aspect = uResolution.x / uResolution.y;
      vec3 fw = normalize(-uCamPos);
      vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(rt, fw);
      vec3 rd = normalize(fw * 1.5 + rt * sc.x * aspect + up * sc.y);

      float t = 0.02;
      float glow = 0.0;
      float hit = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 rp = uCamPos + rd * t;
        float d = map(rp);
        glow += exp(-d * 9.0) * 0.016;
        if (d < 0.0012 * t) { hit = 1.0; break; }
        if (t > MAX_T) break;
        t += d * 0.92;
      }

      vec3 bg = vec3(0.016, 0.012, 0.03);
      vec3 col = bg;
      if (hit > 0.5) {
        vec3 p = uCamPos + rd * t;
        vec3 n = calcNormal(p);
        vec3 l1 = normalize(vec3(0.6, 0.9, 0.35));
        vec3 l2 = normalize(vec3(-0.7, -0.3, -0.6));
        float dif = max(dot(n, l1), 0.0);
        float bac = max(dot(n, l2), 0.0);
        float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
        col = vec3(0.1, 0.06, 0.16)
          + vec3(0.62, 0.95, 0.38) * dif * 0.5
          + vec3(0.35, 0.2, 0.5) * bac * 0.3
          + vec3(0.72, 1.0, 0.42) * rim * 0.35;
      }
      col = mix(col, bg, smoothstep(6.0, 13.0, t));
      vec3 halo = vec3(0.55, 1.0, 0.42) * glow * uBloom;
      gl_FragColor = vec4(col + halo, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const state = { p: 0 };
const smoothstepJS = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      state.p = p;
      uniforms.uBloom.value = 0.9 + 0.5 * p;
      gsap.set(fill, { scaleX: p });
      glowEl.textContent = `${(0.9 + 0.5 * p).toFixed(2)}\u00d7`;
    },
  },
}).to(state, { p: 1, duration: 1 }, 0);

renderer.setAnimationLoop((time) => {
  const p = state.p;
  const e = p * p * (3 - 2 * p);
  const radius = DIVE.from + (DIVE.to - DIVE.from) * e;
  const align = smoothstepJS(ALIGN_AT, 1, p);
  const ang = 0.9 + p * 2.6 + (time / 1000) * 0.04;
  let dx = Math.cos(ang) * (1 - align) + align;
  let dy = Math.sin(p * Math.PI) * 0.3 * (1 - align);
  let dz = Math.sin(ang) * (1 - align);
  const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
  uniforms.uCamPos.value.set((dx / len) * radius, (dy / len) * radius, (dz / len) * radius);
  depthEl.textContent = `${radius.toFixed(2)} u`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  const w = Math.max(2, Math.floor(window.innerWidth * RES_SCALE));
  const h = Math.max(2, Math.floor(window.innerHeight * RES_SCALE));
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
});
