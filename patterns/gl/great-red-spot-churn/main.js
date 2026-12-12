/**
 * Great Red Spot churn — a full-bleed fragment shader of Jupiter's south tropical zone.
 * Zonal jets advect the cloud decks at latitude-dependent speeds, the Great Red Spot is a
 * rotating vortex whose swirl also drags the band sampling around its rim, and scroll scrubs
 * a churn parameter: band edges wrinkle, the rim peels turbulent streaks, and the smaller
 * ovals shear into elongated filaments. The vortex never stops turning, so every captured
 * frame is alive; scrub is instant so each scroll stop shows exactly its own weather.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_VH = 520; // scroll track height in viewport heights
const SPOT_CENTER = [0.615, 0.415]; // uv position of the Great Red Spot
const SPOT_SIZE = [0.15, 0.102]; // half-width and half-height of the storm oval
const SPOT_DRIFT = 0.25; // how far upstream the Spot wanders at mid-churn, uv widths
const JET = 0.03; // base zonal jet speed, uv widths per second
// ---------------------------------------------------------------------------------------------

const stageEl = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const windEl = document.querySelector('[data-wind]');
const jetEl = document.querySelector('[data-jet]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stageEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uChurn: { value: 0 },
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  uSpot: { value: new THREE.Vector2(...SPOT_CENTER) },
  uSpotSize: { value: new THREE.Vector2(...SPOT_SIZE) },
  uJet: { value: JET },
};

const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform float uChurn;
      uniform vec2 uRes;
      uniform vec2 uSpot;
      uniform vec2 uSpotSize;
      uniform float uJet;
      varying vec2 vUv;

      float h21(vec2 p) {
        p = fract(p * vec2(233.34, 851.73));
        p += dot(p, p + 23.45);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = h21(i);
        float b = h21(i + vec2(1.0, 0.0));
        float c = h21(i + vec2(0.0, 1.0));
        float d = h21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * vnoise(p);
          p = p * 2.04 + vec2(31.7, 17.3);
          amp *= 0.5;
        }
        return v;
      }
      float jetAt(float lat) {
        return uJet * (0.5 + 0.5 * sin(lat * 9.7 + 1.1) + 0.4 * sin(lat * 4.3 - 0.6));
      }
      float wrapDelta(float a, float b) {
        float d = a - b;
        return d - floor(d + 0.5);
      }
      vec3 bandColour(float lat, float xw) {
        float edge = fbm(vec2(xw * 2.6, lat * 9.0) + uTime * 0.03) - 0.5;
        float w = 0.008 + uChurn * 0.05;
        float lb = lat + edge * w;
        float s1 = sin(lb * 15.0 + 1.4 * sin(lb * 5.1));
        float s2 = sin(lb * 6.3 + 0.9);
        vec3 zone = mix(vec3(0.94, 0.87, 0.72), vec3(0.83, 0.66, 0.46), smoothstep(-0.7, 0.7, s2));
        vec3 belt = mix(zone, vec3(0.64, 0.46, 0.30), smoothstep(0.15, 0.95, s1) * 0.55);
        float streak = vnoise(vec2(xw * 7.0 - uTime * (0.02 + 0.05 * s2), lb * 60.0));
        return belt * (0.93 + 0.12 * streak);
      }
      void main() {
        float aspect = uRes.x / uRes.y;
        float lat = vUv.y;
        float xw = vUv.x * aspect;

        // The vortex: bands are sampled through its swirl so latitudes appear dragged
        // around the rim.
        vec2 rel = vec2(xw - uSpot.x * aspect, lat - uSpot.y);
        vec2 er = rel / uSpotSize;
        float dc2 = dot(er, er);
        float dc = sqrt(dc2);
        float swirl = exp(-dc2 * 0.55);
        float ang = uTime * (0.30 + 0.55 * uChurn) * swirl + (1.4 + 2.6 * uChurn) * swirl * 0.4;
        float ca = cos(ang);
        float sa = sin(ang);
        vec2 rot = vec2(ca * er.x - sa * er.y, sa * er.x + ca * er.y);
        float dragMask = exp(-dc2 * 0.35);
        float latW = mix(lat, uSpot.y + rot.y * uSpotSize.y, dragMask);
        float xwW = mix(xw, uSpot.x * aspect + rot.x * uSpotSize.x, dragMask);
        vec3 col = bandColour(latW, xwW + uTime * jetAt(latW));

        if (dc < 2.2) {
          float sq = (dc - 1.16) / 0.20;
          float collar = exp(-sq * sq);
          col = mix(col, vec3(0.97, 0.93, 0.82), collar * 0.5);
          float wob = fbm(rot * 2.4 + uTime * 0.10);
          float ringK = dc + 0.18 * wob - 0.09;
          vec3 inner = mix(vec3(0.78, 0.42, 0.24), vec3(0.50, 0.19, 0.11), smoothstep(0.0, 0.85, ringK));
          inner = mix(inner, vec3(0.88, 0.56, 0.32), smoothstep(0.75, 1.10, ringK));
          float detail = fbm(vec2(rot.x * 5.0 + uTime * 0.15, rot.y * 5.0));
          inner *= 0.88 + 0.24 * detail;
          float mask = 1.0 - smoothstep(0.92, 1.05, dc);
          col = mix(col, inner, mask);
          float rsq = (dc - 1.30) / 0.45;
          float rim = exp(-rsq * rsq);
          float streak = fbm(vec2(rot.x * 8.5, rot.y * 2.3) + vec2(uTime * 0.05, uTime * 0.35));
          col += vec3(0.93, 0.70, 0.44) * (uChurn * rim * pow(streak, 2.4) * 0.95);
        }

        // Smaller ovals race with their own jets and shear into streaks as churn rises.
        for (int k = 0; k < 3; k++) {
          float fk = float(k);
          float oy = 0.16 + 0.31 * fk;
          float ox = fract(0.16 + 0.33 * fk + uTime * jetAt(oy) * 0.9);
          float rr = 0.055 - 0.012 * fk;
          vec2 orr = vec2(wrapDelta(vUv.x, ox) * aspect, lat - oy);
          float stretch = 1.0 + 3.4 * uChurn * (0.45 + 0.55 * h21(vec2(fk + 1.0, 3.0)));
          vec2 ee = orr / vec2(rr * stretch, rr * 0.62);
          float od = length(ee);
          float om = (1.0 - smoothstep(0.68, 1.0, od)) * smoothstep(1.1, 1.6, dc);
          vec3 oc = mix(vec3(0.97, 0.93, 0.82), vec3(0.85, 0.72, 0.54), smoothstep(0.15, 1.0, od));
          col = mix(col, oc, om * 0.85);
        }

        col *= 1.0 - 0.26 * pow(abs(lat - 0.47) * 2.1, 2.4);
        col *= 1.0 - 0.20 * pow(distance(vUv, vec2(0.5, 0.47)) * 1.30, 2.2);
        col += (h21(vUv * uRes + fract(uTime) * 61.7) - 0.5) * 0.035;
        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }`,
  })
);
scene.add(quad);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const state = { progress: 0 };
const timeline = gsap.timeline({
  defaults: { duration: 1 },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(caption, { autoAlpha: 0, yPercent: 12 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(caption, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -10, duration: 0.07, ease: 'power2.in' }, hidden);
});

let lastWind = -1;
let lastJet = -1;

renderer.setAnimationLoop((timeMs) => {
  const t = timeMs / 1000;
  uniforms.uTime.value = t;
  uniforms.uChurn.value = state.progress;
  // As churn rises the storm wanders upstream and settles back — it sits clear of the
  // right-hand copy panel at the middle stop and returns to its berth at the last one.
  uniforms.uSpot.value.set(SPOT_CENTER[0] - SPOT_DRIFT * Math.sin(state.progress * Math.PI), SPOT_CENTER[1]);

  const wind = Math.round(296 + state.progress * 188);
  if (wind !== lastWind) {
    windEl.textContent = wind + ' km/h';
    lastWind = wind;
  }
  const jet = Math.round(42 + state.progress * 66);
  if (jet !== lastJet) {
    jetEl.textContent = jet + ' m/s';
    lastJet = jet;
  }

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

// One synchronous frame so the very first capture already shows the planet.
renderer.render(scene, camera);
