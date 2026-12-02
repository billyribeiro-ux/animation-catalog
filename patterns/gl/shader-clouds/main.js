/**
 * fBm cloud deck.
 *
 * Five octaves of value noise stack into an fBm, and that field is used twice as a domain warp
 * before the final sample, which is what folds the edges like cumulus. A second sample taken a
 * step toward the sun gives the local slope, so the deck is lit from one side. Scroll flies
 * across the deck and warms the grade from dawn indigo to gold; a slow drift keeps it alive.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the deck lags behind the scroll
const TRAVEL = 7; // noise units flown across the track
const DRIFT = 0.03; // units per second flown even where the scroll rests
const SCALE = 2.6; // spatial size of the deck; higher gives smaller clouds
const OCTAVES = 5; // noise octaves per field
const DAWN = [0x3f4c8c, 0xf3b8a2]; // sky at the top and at the horizon when the page loads
const NOON = [0x6aa6dc, 0xfde2b0]; // the same two colours at the end of the track
const LIT = 0xfff7ec; // cloud faces turned toward the sun
const SHADE = 0x8f8fb4; // cloud faces turned away from it
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const flown = document.querySelector('[data-flown]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.75));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

// The shader is art-directed in display space, so colours are passed as raw components.
const colour = (hex) => new THREE.Vector3(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);

// A 2x2 plane in an orthographic camera fills the viewport exactly.
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTime: { value: 0 },
  uTravel: { value: 0 },
  uGrade: { value: 0 },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uScale: { value: SCALE },
  uZenithA: { value: colour(DAWN[0]) },
  uHorizonA: { value: colour(DAWN[1]) },
  uZenithB: { value: colour(NOON[0]) },
  uHorizonB: { value: colour(NOON[1]) },
  uLit: { value: colour(LIT) },
  uShade: { value: colour(SHADE) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  defines: { OCTAVES },
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uTravel;
    uniform float uGrade;
    uniform float uAspect;
    uniform float uScale;
    uniform vec3 uZenithA;
    uniform vec3 uHorizonA;
    uniform vec3 uZenithB;
    uniform vec3 uHorizonB;
    uniform vec3 uLit;
    uniform vec3 uShade;
    varying vec2 vUv;

    const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }

    // Fractional Brownian motion: octaves of noise, each smaller, turned and half as loud.
    float fbm(vec2 p) {
      float sum = 0.0;
      float amplitude = 0.53;
      for (int i = 0; i < OCTAVES; i++) {
        sum += amplitude * noise(p);
        p = TURN * p * 2.03 + 17.0;
        amplitude *= 0.5;
      }
      return sum;
    }

    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * uScale;
      p.y += uTravel; // the deck streams toward the viewer as the scroll advances
      float t = uTime * 0.02;

      // Warp the domain twice through the field itself: that is what folds the edges.
      vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - vec2(t * 0.7, 0.0)));
      vec2 r = vec2(fbm(p + 2.4 * q + vec2(1.7, 9.2) + 0.13 * t), fbm(p + 2.4 * q + vec2(8.3, 2.8) - 0.11 * t));
      vec2 w = p + 2.0 * r;
      float f = fbm(w);
      float toward = fbm(w + vec2(0.1, -0.14)); // a step toward the sun gives the local slope

      // Sky and sun, graded from dawn to noon by the scroll.
      vec3 zenith = mix(uZenithA, uZenithB, uGrade);
      vec3 horizon = mix(uHorizonA, uHorizonB, uGrade);
      vec3 sky = mix(horizon, zenith, smoothstep(0.0, 1.0, vUv.y));
      vec2 sun = mix(vec2(0.8, 0.26), vec2(0.62, 0.5), uGrade);
      sky += uLit * 0.55 * exp(-length((vUv - sun) * vec2(uAspect, 1.0)) * 3.0);

      // Cloud: density from the warped field, lit on the side that faces the sun.
      float density = smoothstep(0.4, 0.74, f);
      float slope = clamp((toward - f) * 8.0, -1.0, 1.0);
      vec3 cloud = mix(uShade, uLit, 0.5 + 0.5 * slope);
      cloud = mix(cloud, horizon, 0.2 * (1.0 - density)); // thin edges take the sky
      vec3 colour = mix(sky, cloud, density * 0.96);
      colour = mix(colour, zenith, 0.3 * smoothstep(0.6, 1.0, vUv.y)); // the far deck recedes

      gl_FragColor = vec4(colour, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

// Progress lives on a plain object so one timeline can scrub the flight and every chapter.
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

// Chapters hold at each stop and crossfade while the aircraft flies on.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
chapters.forEach((chapter, index) => {
  const centre = index / (chapters.length - 1);
  if (index > 0) {
    timeline.fromTo(chapter, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < chapters.length - 1) {
    timeline.to(chapter, { autoAlpha: 0, yPercent: -10, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});

renderer.setAnimationLoop((time) => {
  uniforms.uTime.value = time / 1000;
  uniforms.uTravel.value = state.progress * TRAVEL + time * 0.001 * DRIFT;
  uniforms.uGrade.value = state.progress;
  flown.textContent = String(Math.round(state.progress * 2400)).padStart(4, '0') + ' km';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  renderer.setSize(window.innerWidth, window.innerHeight);
});
