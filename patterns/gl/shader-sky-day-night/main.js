/**
 * Sky shader, day to night. Scroll scrubs one 0-1 uniform: the sun's screen height falls
 * from noon to below the horizon, the zenith and horizon colours travel blue, amber, violet,
 * navy in keyed mixes, stars and a crescent moon fade in, clouds re-tint with the sun, and
 * a lit window appears in the hills after dark. One full-screen fragment shader, no
 * geometry, no lights — rendered into a fixed 16:9 buffer that CSS scales up.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const BUFFER_W = 960;
const BUFFER_H = 540;
const SCRUB = 1.0; // seconds the sky lags behind the scroll
const DAY_START = 6.5; // hours shown at progress 0
const DAY_END = 19.5; // hours shown at progress 1
const SUN_ELEV_START = 65; // degrees at progress 0
const SUN_ELEV_END = -30; // degrees at progress 1
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(BUFFER_W, BUFFER_H, false);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const state = { progress: 0 };

const uniforms = {
  uRes: { value: new THREE.Vector2(BUFFER_W, BUFFER_H) },
  uTime: { value: 0 },
  uDay: { value: 0 },
};

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision highp float;

  varying vec2 vUv;

  uniform vec2 uRes;
  uniform float uTime;
  uniform float uDay;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * vnoise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    float aspect = uRes.x / uRes.y;
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    vec3 rd = normalize(vec3(p.x, p.y, -1.0));

    float t = uDay;
    float sunHeight = 0.36 - 0.82 * smoothstep(0.05, 0.8, t);
    vec3 sunDir = normalize(vec3(-0.18, sunHeight, -1.0));
    float cosA = dot(rd, sunDir);

    float dayToDusk = smoothstep(0.12, 0.42, t);
    float duskToNight = smoothstep(0.42, 0.78, t);

    // keyed zenith and horizon colours
    vec3 zenith = mix(
      mix(vec3(0.12, 0.36, 0.68), vec3(0.19, 0.14, 0.34), dayToDusk),
      vec3(0.016, 0.03, 0.09),
      duskToNight
    );
    vec3 horizon = mix(
      mix(vec3(0.50, 0.72, 0.90), vec3(0.98, 0.56, 0.32), dayToDusk),
      vec3(0.05, 0.08, 0.16),
      duskToNight
    );

    float up = clamp(rd.y, 0.0, 1.0);
    vec3 col = mix(horizon, zenith, pow(up, 0.5));

    // warm bloom the sun drags along the horizon: weak at noon, strongest at dusk
    float mie = pow(max(cosA, 0.0), 8.0);
    float bloomW = 0.08 + 0.75 * dayToDusk * (1.0 - duskToNight * 0.85);
    col += vec3(1.0, 0.45, 0.2) * mie * bloomW;

    // the sun itself, sinking below the horizon line
    float disc = smoothstep(0.99870, 0.99905, cosA);
    float sunUp = smoothstep(-0.06, 0.02, sunHeight);
    vec3 sunCol = mix(vec3(1.0, 0.98, 0.9), vec3(1.0, 0.5, 0.22), dayToDusk);
    col += sunCol * disc * sunUp * 1.35;
    col += sunCol * pow(max(cosA, 0.0), 220.0) * sunUp * 0.55;

    // stars fade in with the night
    vec2 sp = p * 42.0;
    vec2 cellId = floor(sp);
    vec2 sf = fract(sp) - 0.5;
    float sh = hash12(cellId);
    vec2 offs = vec2(hash12(cellId + 7.3), hash12(cellId + 3.9)) - 0.5;
    float star = (1.0 - smoothstep(0.0, 0.07, length(sf - offs * 0.8))) * step(0.94, sh);
    float twinkle = 0.5 + 0.5 * sin(uTime * (1.0 + sh * 4.0) + sh * 60.0);
    col += vec3(0.85, 0.9, 1.0) * star * twinkle * duskToNight * smoothstep(0.0, 0.25, p.y);

    // a crescent moon rising as the sun sinks
    vec2 moonPos = vec2(0.3, 0.16 + 0.18 * duskToNight);
    float md = length(p - moonPos);
    float moonDisc = 1.0 - smoothstep(0.058, 0.062, md);
    float bite = smoothstep(0.052, 0.058, length(p - moonPos - vec2(0.024, 0.016)));
    col += vec3(0.85, 0.88, 0.96) * moonDisc * bite * duskToNight * 1.2;
    col += vec3(0.5, 0.58, 0.75) * exp(-md * 9.0) * duskToNight * 0.22;

    // clouds re-tint with the sun, sparse and airy at noon
    vec2 q = p * vec2(2.4, 5.2) + vec2(uTime * 0.012, 0.0);
    float warp = fbm(q * 1.6 + 4.7);
    float cl = fbm(q + warp * 0.4);
    float mask = smoothstep(0.55, 0.8, cl) * smoothstep(-0.02, 0.15, p.y) * (1.0 - smoothstep(0.5, 0.75, p.y));
    vec3 cloudCol = mix(
      mix(vec3(0.92, 0.95, 1.0), vec3(1.0, 0.62, 0.45), dayToDusk),
      vec3(0.10, 0.13, 0.22),
      duskToNight
    );
    col = mix(col, cloudCol, mask * mix(mix(0.45, 0.8, dayToDusk), 0.75, duskToNight));

    // hills, and one lit window after dark
    float ridgeA = -0.34 + fbm(vec2(p.x * 1.6 + 3.0, 1.2)) * 0.10;
    float ridgeB = -0.42 + fbm(vec2(p.x * 2.2 - 5.0, 7.4)) * 0.08;
    col = mix(col, vec3(0.07, 0.10, 0.09), 1.0 - smoothstep(ridgeA - 0.003, ridgeA + 0.003, p.y));
    col = mix(col, vec3(0.03, 0.05, 0.045), 1.0 - smoothstep(ridgeB - 0.003, ridgeB + 0.003, p.y));
    float wl = exp(-length((p - vec2(-0.34, -0.37)) * vec2(1.4, 1.0)) * 26.0);
    col += vec3(1.0, 0.72, 0.35) * wl * duskToNight * 0.8;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// One timeline spans the whole scroll range: progress 0-1 plus the caption windows.
gsap.set(captions[0], { autoAlpha: 1 });

const timeline = gsap.timeline({
  defaults: { ease: 'none' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});

timeline.to(state, { progress: 1, duration: 1 }, 0);
timeline.to(captions[0], { autoAlpha: 0, yPercent: -12, duration: 0.08, ease: 'power2.in' }, 0.26);
timeline.fromTo(captions[1], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.36);
timeline.to(captions[1], { autoAlpha: 0, yPercent: -12, duration: 0.08, ease: 'power2.in' }, 0.6);
timeline.fromTo(captions[2], { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.08, ease: 'power2.out' }, 0.72);

let shown = '';

function frame(timeMs) {
  const t = timeMs / 1000;
  uniforms.uTime.value = t;
  uniforms.uDay.value = state.progress;

  const hours = DAY_START + state.progress * (DAY_END - DAY_START);
  const hh = String(Math.floor(hours) % 24).padStart(2, '0');
  const mm = String(Math.floor((hours % 1) * 60)).padStart(2, '0');
  const elev = Math.round(SUN_ELEV_START + state.progress * (SUN_ELEV_END - SUN_ELEV_START));
  const text = `${hh}:${mm} · sun ${elev < 0 ? '−' : '+'}${String(Math.abs(elev)).padStart(2, '0')}°`;
  if (text !== shown) {
    shown = text;
    readout.textContent = text;
  }

  renderer.render(scene, camera);
}

renderer.render(scene, camera); // one synchronous frame before the loop starts
renderer.setAnimationLoop(frame);
