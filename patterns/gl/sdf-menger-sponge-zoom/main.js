/**
 * Menger sponge zoom. A scroll-scrubbed progress value drives an exponential zoom that
 * magnifies the sponge around the centre of its front face hole, so the camera dives through
 * nested cubic cavities that each contain the same holes again — the fractal's self-similarity
 * makes the zoom read as endless. All geometry is one distance-estimated raymarch in a
 * fullscreen fragment shader.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.3;   // seconds the zoom lags behind the scroll
const RES = 0.45;    // internal render scale (software WebGL budget)
const LEVELS = 2.5;  // powers of three the zoom spans over the full scroll
const ROLLA = 0.55;  // radians the view rolls around the dive axis over the zoom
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

    const int ITER = 5;         // fractal depth; must cover the zoom span with headroom
    const float ZLEVELS = 2.5;  // must mirror the JS LEVELS tunable
    const int STEPS = 70;
    const float MAX_DIST = 40.0;
    const float FOG = 0.032;    // depth fog falloff along the ray

    float sdBox(vec3 p, vec3 b) {
      vec3 q = abs(p) - b;
      return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
    }

    float sponge(vec3 q) {
      float d = sdBox(q, vec3(1.0));
      float s = 1.0;
      for (int m = 0; m < ITER; m++) {
        vec3 a = mod(q * s, 2.0) - 1.0;
        s *= 3.0;
        vec3 r = abs(1.0 - 3.0 * abs(a));
        float da = max(r.x, r.y);
        float db = max(r.y, r.z);
        float dc = max(r.z, r.x);
        float c = (min(da, min(db, dc)) - 1.0) / s;
        d = max(d, c);
      }
      return d;
    }

    // Magnify the sponge around a pivot on the front face centre hole: points are pulled
    // INTO fractal space (divided by the zoom), so the region around the pivot grows and the
    // camera dives through cavities that each contain the same holes again.
    float mapScene(vec3 p) {
      float zoom = pow(3.0, uProg * ZLEVELS);
      float ra = uProg * 0.55;
      float cr = cos(ra);
      float sr = sin(ra);
      vec3 anchor = vec3(0.045, 0.03, 1.0);
      vec3 q = p - anchor;
      q.xy = mat2(cr, -sr, sr, cr) * q.xy;
      q /= zoom;
      return sponge(q) * zoom;
    }

    vec3 mapNormal(vec3 p) {
      vec2 e = vec2(1.0, -1.0) * 0.0012;
      return normalize(
        e.xyy * mapScene(p + e.xyy) +
        e.yyx * mapScene(p + e.yyx) +
        e.yxy * mapScene(p + e.yxy) +
        e.xxx * mapScene(p + e.xxx));
    }

    void main() {
      vec2 uv = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);

      vec3 ro = vec3(0.14, 0.1, 3.08);
      // dive slightly angled toward the tunnel wall, so the nested holes sweep across the
      // frame at every zoom level instead of receding down an empty shaft
      vec3 fwb = normalize(vec3(-0.42, -0.16, -1.0));
      vec3 rtb = normalize(cross(vec3(0.0, 1.0, 0.0), fwb));
      vec3 upb = cross(fwb, rtb);
      vec3 rd = normalize(fwb * 1.0 + rtb * uv.x + upb * uv.y);

      vec3 bg = vec3(0.02, 0.03, 0.052);
      float travel = 0.02;
      float hit = 0.0;
      float ao = 0.0;
      for (int i = 0; i < STEPS; i++) {
        vec3 sp = ro + rd * travel;
        float d = mapScene(sp);
        if (d < 0.0006 + travel * 0.001) {
          hit = 1.0;
          ao = 1.0 - float(i) / float(STEPS);
          break;
        }
        travel += d * 0.85;
        if (travel > MAX_DIST) break;
      }

      vec3 col = bg;
      if (hit > 0.5) {
        vec3 sp = ro + rd * travel;
        vec3 n = mapNormal(sp);
        vec3 lkey = normalize(vec3(-0.35, 0.6, 0.72));
        vec3 lfill = normalize(vec3(0.55, -0.55, -0.4));
        float dif = clamp(dot(n, lkey), 0.0, 1.0);
        float bnc = clamp(dot(n, lfill), 0.0, 1.0);
        float spe = pow(clamp(dot(reflect(rd, n), lkey), 0.0, 1.0), 34.0);
        float fre = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 3.0);
        vec3 albedo = vec3(0.5, 0.54, 0.6);
        vec3 keyCol = vec3(1.2, 0.92, 0.62);
        vec3 filCol = vec3(0.25, 0.42, 0.52);
        vec3 shade = albedo * (0.14 * ao + dif * keyCol * 0.85 + bnc * filCol * 0.4);
        shade += spe * keyCol * 1.4 * (0.3 + 0.7 * ao);
        shade += fre * vec3(0.35, 0.75, 0.8) * 0.4;
        float fogv = exp(-travel * FOG);
        col = mix(bg, shade, fogv);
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
      readout.textContent = `×${Math.pow(3, self.progress * LEVELS).toFixed(1)}`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(driver, { progress: 1, ease: 'none', duration: 1 }, 0);

gsap.set(captions, { autoAlpha: 0 });
timeline
  .to(captions[0], { autoAlpha: 1, duration: 0.05 }, 0.02)
  .to(captions[0], { autoAlpha: 0, yPercent: -8, duration: 0.06 }, 0.18)
  .fromTo(captions[1], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, immediateRender: false }, 0.36)
  .to(captions[1], { autoAlpha: 0, yPercent: -8, duration: 0.06 }, 0.6)
  .fromTo(captions[2], { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, immediateRender: false }, 0.8);

renderer.setAnimationLoop(() => {
  uniforms.uProg.value = driver.progress;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(Math.round(window.innerWidth * RES), Math.round(window.innerHeight * RES), false);
  uniforms.uRes.value.set(renderer.domElement.width, renderer.domElement.height);
});
