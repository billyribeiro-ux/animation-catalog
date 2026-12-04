/**
 * Twist ribbon helix. A straight vertical band is rotated around its own axis in proportion
 * to height — the classic SDF twist deformation — which turns it into an endless screw. A
 * scroll-scrubbed progress value orbits and climbs the coil; the twist phase advances with the
 * climb, so the ribbon visibly screws past on the way up. Shading keys an iridescent rim to
 * the Fresnel term, so the steel changes hue at grazing angles. One raymarch, bounding-torus
 * acceleration, no post.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.15;   // seconds the climb lags behind the scroll
const RES = 0.5;      // internal render scale (software WebGL budget)
const RISE = 16;      // world units the camera climbs over the full scroll
const TWIST = 1.35;   // radians of ribbon rotation per world unit of height
const BANDW = 0.66;   // ribbon width
const BANDT = 0.17;   // ribbon thickness
const COILR = 2.6;    // coil radius
const PHASEADV = 0.5; // how much the twist phase advances with the climb (0 = still coil)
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

    const float TWIST = 1.35;
    const float BANDW = 0.66;
    const float BANDT = 0.17;
    const float COILR = 2.6;
    const int STEPS = 72;
    const float MAX_DIST = 14.0;
    const float TAU = 6.28318530718;

    float mapScene(vec3 p) {
      // cylindrical shell bound around the coil: the ribbon is infinite in y, so the bound
      // must not involve height — a safe under-estimate for far rays at every altitude
      float bd = abs(length(p.xz) - COILR) - (BANDW * 0.75);
      if (bd > 0.7) return bd * 0.75;
      float tw = p.y * TWIST + uProg * 16.0 * TWIST * 0.5;
      float c = cos(tw);
      float s = sin(tw);
      vec2 rq = mat2(c, -s, s, c) * p.xz;
      vec2 b = abs(vec2(rq.x - COILR, rq.y)) - vec2(BANDW, BANDT) * 0.5;
      float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
      return d / (1.0 + TWIST * length(p.xz));
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.0018;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      float t = uProg;
      float yaw = 0.85 + t * 1.15;
      vec3 ro = vec3(cos(yaw) * 4.6, t * 16.0, sin(yaw) * 4.6);
      vec3 fw = normalize(vec3(-cos(yaw) * 4.6, 0.9, -sin(yaw) * 4.6));
      vec3 rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
      vec3 up = cross(fw, rt);
      vec3 rd = normalize(fw * 1.4 + rt * uv.x + up * uv.y);

      vec3 bg = vec3(0.05, 0.045, 0.11);
      float travel = 0.05;
      float hit = 0.0;
      float ao = 0.0;
      vec3 sp = ro;
      for (int i = 0; i < STEPS; i++) {
        sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0014) {
          hit = 1.0;
          ao = 1.0 - float(i) / float(STEPS);
          break;
        }
        travel += d * 0.85;
        if (travel > MAX_DIST) break;
      }

      vec3 col = bg;
      if (hit > 0.5) {
        vec3 n = mapNormal(sp);
        vec3 lkey = normalize(vec3(0.45, 0.6, 0.55));
        float dif = clamp(dot(n, lkey), 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 70.0);
        float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.2);
        float huev = 0.62 + 0.38 * sin(fre * 5.5 + sp.y * 0.5 + sp.y * TWIST * 0.25);
        vec3 irid = 0.5 + 0.5 * cos(TAU * (huev + vec3(0.0, 0.33, 0.67)));
        vec3 albedo = mix(vec3(0.82, 0.83, 0.88), irid, 0.3 + 0.55 * fre);
        vec3 shade = albedo * (0.16 + dif * vec3(0.95, 0.98, 1.1)) * (0.45 + 0.55 * ao);
        shade += spe * vec3(1.25, 1.3, 1.4) * 1.5 * (0.3 + 0.7 * ao);
        shade += fre * irid * 0.75;
        float fogv = exp(-travel * 0.16);
        col = mix(bg + vec3(0.015, 0.02, 0.045), shade, fogv);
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
      readout.textContent = `${(self.progress * 16).toFixed(1).padStart(5, '0')} m`;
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
