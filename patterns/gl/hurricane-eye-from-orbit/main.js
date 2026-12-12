/**
 * Hurricane from orbit, drawn entirely in one fragment shader over deep ocean. Scroll
 * scrubs the storm's life so the three stops are three different pictures: a compact,
 * closed spiral under a bright central dense overcast; a giant eye opened wide with a hard
 * convecting eyewall and structured rain bands coiling into it; and a landfall shear that
 * drags the outer bands over a night coastline with city lights. A scripted lightning
 * surge peaks at mid-scroll so one frame is lit by it. The swirl also rotates ambiently.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = true; // shader uniforms read scroll progress directly
const EYE_START = 0.1; // progress where the eye begins to open
const EYE_FULL = 0.48; // progress where the eye is fully open
const SHEAR_START = 0.55; // progress where the coastline slides in
const SHEAR_FULL = 0.92; // progress where landfall shear is complete
const FLASH_PEAK = 0.5; // progress where the scripted lightning surge peaks
const FLASH_WIDTH = 0.16; // width of that surge
// ---------------------------------------------------------------------------------------------

const sm = (a, b, x) => {
  const t = gsap.utils.clamp(0, 1, (x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const stage = document.querySelector('.stage');
const eyeEl = document.querySelector('[data-eye]');
const windEl = document.querySelector('[data-wind]');
const presEl = document.querySelector('[data-pres]');
const stageEl = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // heavy fragment shader under software WebGL
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uEye: { value: 0 },
  uShear: { value: 0 },
  uProgress: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
};

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uEye;
      uniform float uShear;
      uniform float uProgress;
      uniform float uAspect;
      varying vec2 vUv;

      float hashf(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hashf(i);
        float b = hashf(i + vec2(1.0, 0.0));
        float c = hashf(i + vec2(0.0, 1.0));
        float d = hashf(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.55;
        for (int i = 0; i < 4; i++) {
          v += amp * vnoise(p);
          p = p * 2.13 + vec2(11.7, 5.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 sp = vec2(uAspect, 1.0);
        vec2 p = (vUv - 0.5) * sp;
        float t = uTime * 0.001;

        // The cyclone inflates as it intensifies and drags toward the coast.
        float grow = 0.72 + 0.5 * uEye;
        vec2 q = p / grow;
        float outer = smoothstep(0.12, 0.85, length(q));
        q.x += uShear * outer * 0.55 * smoothstep(-0.25, 0.9, q.x);
        float r = max(length(q), 1e-4);
        float ang = atan(q.y, q.x);

        // Scroll winds the storm up: the bands visibly re-coil between stops.
        float rot = t * 0.22;
        float coil = 2.0 + 4.5 * uEye + 1.5 * uShear;
        float spiral = ang + rot + r * coil;

        // Structured rain bands: hard ridges and dark valleys, warped by noise.
        float n = fbm(q * 3.2 + vec2(t * 0.02, -t * 0.014));
        float n2 = fbm(q * 7.3 + vec2(-t * 0.03, t * 0.02));
        float ridge = 0.5 + 0.5 * sin(spiral * 3.0 + r * 6.0 - t * 0.5);
        float ridge2 = 0.5 + 0.5 * sin(spiral * 5.0 - r * 11.0 + t * 0.3);
        float bandShade = smoothstep(0.16, 0.84, ridge * 0.62 + ridge2 * 0.38);
        float extent = smoothstep(1.32, 0.15, r);
        float density = extent * (0.20 + 0.80 * bandShade);
        density *= 0.52 + 0.48 * n;
        density += extent * (n2 - 0.5) * 0.2;

        // Closed storm: a bright central dense overcast hides the centre.
        float closed = smoothstep(0.34, 0.03, r) * (1.0 - uEye);
        density = max(density, closed * (0.62 + 0.38 * n));

        // The eye irises open: clear centre, hard convecting eyewall around it.
        float eyeR = 0.02 + 0.155 * uEye;
        float inside = smoothstep(eyeR, eyeR - 0.05, r);
        float wall = smoothstep(eyeR + 0.075, eyeR, r) * smoothstep(eyeR - 0.085, eyeR, r);
        density *= 1.0 - inside * uEye;
        density = max(density, wall * (0.66 + 0.34 * n) * uEye);

        // Landfall shear thins and stretches the outer bands across the coast.
        density *= 1.0 - 0.6 * smoothstep(0.25, 1.0, q.x) * uShear;
        density = clamp(density, 0.0, 1.0);

        // Lit tops: ridges catch the light, valleys fall to deep slate shadow.
        float shade = 0.32 + 0.68 * bandShade;
        shade *= 0.72 + 0.5 * n;
        float sunSide = clamp(0.55 - 0.5 * (q.x + q.y) / r, 0.0, 1.0);
        vec3 cloudCol = mix(vec3(0.15, 0.19, 0.26), vec3(0.93, 0.96, 1.0), clamp(shade * (0.42 + 0.58 * sunSide), 0.0, 1.0));
        cloudCol += vec3(0.55, 0.65, 0.8) * wall * uEye * (0.55 + 0.45 * n);

        // Deep ocean below.
        float on = fbm(p * 1.6 + vec2(t * 0.008, 0.0));
        vec3 col = mix(vec3(0.008, 0.026, 0.048), vec3(0.016, 0.05, 0.08), on);

        // Night coastline sliding in from the right during landfall.
        float coast = 1.05 - uShear * 0.62 + (fbm(p * 2.4 + 3.3) - 0.5) * 0.14;
        float landM = smoothstep(coast, coast + 0.05, p.x) * step(0.02, uShear);
        col = mix(col, vec3(0.05, 0.066, 0.058) + (n2 - 0.5) * 0.02, landM);

        // Clouds over everything below.
        col = mix(col, cloudCol, density);

        // Lightning: a scripted surge peaks mid-scroll; ambient flickers light smooth
        // patches of dense cloud, so no hard angular seams appear.
        float dp = (uProgress - ${FLASH_PEAK.toFixed(2)}) / ${FLASH_WIDTH.toFixed(2)};
        float flashP = exp(-dp * dp);
        float dq = (uProgress - 0.96) / 0.1;
        float flashQ = exp(-dq * dq) * 0.55;
        float cellT = floor(t * 1.6);
        float strobe = pow(max(0.0, sin(t * 21.0 + cellT * 37.0)), 30.0);
        float glowPatch = smoothstep(0.58, 0.8, fbm(q * 2.6 + vec2(t * 0.4, -t * 0.25)));
        float bolt = clamp(flashP + flashQ + glowPatch * strobe * 0.9, 0.0, 1.4);
        float boltMask = bolt * smoothstep(0.06, 0.22, r) * smoothstep(0.9, 0.28, r) * clamp(density * 1.5, 0.0, 1.0);
        col += vec3(0.80, 0.88, 1.0) * boltMask * 1.7;

        // City lights for scale, round lamps, dimmed under thick cloud.
        vec2 cell = floor(p * vec2(150.0, 84.0));
        vec2 fpt = fract(p * vec2(150.0, 84.0)) - 0.5;
        float lamp = step(0.988, hashf(cell)) * landM * smoothstep(0.15, 0.85, fbm(p * 5.0));
        lamp *= smoothstep(0.3, 0.08, length(fpt));
        float lampPulse = 0.75 + 0.25 * sin(t * 2.0 + hashf(cell + 7.0) * 40.0);
        col += vec3(1.0, 0.72, 0.35) * lamp * lampPulse * (1.0 - density * 0.85);

        float vg = smoothstep(1.55, 0.6, length(p * vec2(0.9, 1.1)));
        col *= 0.6 + 0.4 * vg;
        gl_FragColor = vec4(col, 1.0);
      }`,
  })
);
scene.add(quad);

// Scroll: one timeline scrubs progress; the shader reads it directly.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop((timeMs) => {
  const pr = state.progress;
  uniforms.uTime.value = timeMs;
  uniforms.uProgress.value = pr;
  uniforms.uEye.value = sm(EYE_START, EYE_FULL, pr);
  uniforms.uShear.value = sm(SHEAR_START, SHEAR_FULL, pr);
  renderer.render(scene, camera);

  const eyeKm = String(Math.round(6 + uniforms.uEye.value * 84)).padStart(2, '0');
  const wind = String(Math.round(95 + uniforms.uEye.value * 55 + uniforms.uShear.value * 15)).padStart(3, '0');
  const pres = String(Math.round(1002 - uniforms.uEye.value * 81)).padStart(3, '0');
  const phase = pr < 0.3 ? 'CLOSED SPIRAL · CAT 2' : pr < 0.62 ? 'EYE OPEN · CAT 5' : 'LANDFALL · SHEARING';
  const secs = Math.floor(timeMs / 1000);
  const clock = `T+${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  if (eyeEl.textContent !== eyeKm) eyeEl.textContent = eyeKm;
  if (windEl.textContent !== wind) windEl.textContent = wind;
  if (presEl.textContent !== pres) presEl.textContent = pres;
  if (stageEl.textContent !== phase) stageEl.textContent = phase;
  if (clockEl.textContent !== clock) clockEl.textContent = clock;
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
