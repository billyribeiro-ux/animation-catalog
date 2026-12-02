/**
 * Halftone shading on a 3D object. The sculpture is lit as usual, but its tone is printed as ink
 * coverage in screen space: dot area follows darkness on a rotated grid, so a second ink at
 * another angle makes a two-colour print that stays registered with the backdrop. Scroll tightens
 * the screen from a coarse poster grid to a fine one while the key light travels around the form.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the press lags behind the scroll
const CELL = [20, 12, 7]; // screen pitch in pixels at each stop
const LIGHT_AZIMUTH = [45, -60, 20]; // key light around the form, in degrees, at each stop
const LIGHT_ELEVATION = 28; // key light height, in degrees
const TURN = [0, 0.8, 1.6]; // radians the sculpture has turned at each stop
const TONES = 5; // tone steps the shading is posterised into before it is printed
const INK_ANGLE = 0.7854; // black plate at 45 degrees
const SPOT_ANGLE = 0.2618; // spot plate at 15 degrees
const PAPER = '#f3ead8';
const INK = '#15130f';
const SPOT = '#ff4fa3';
const DISC = [0.68, 0.5, 0.36]; // backdrop disc: x, y as viewport fractions, radius as a share of the height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lines = [...document.querySelectorAll('.line')];
const pitch = document.querySelector('[data-pitch]');
const grid = document.querySelector('[data-grid]');
const lamp = document.querySelector('[data-light]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.autoClear = false;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0.2, 2.8, 13.5);
camera.lookAt(1.0, 2.4, 0);
camera.updateMatrixWorld();

// Cosine easing between equally spaced stops, so the press rests exactly on each keyframe.
const key = (values, progress) => {
  const scaled = Math.min(values.length - 1, progress * (values.length - 1));
  const index = Math.min(values.length - 2, Math.floor(scaled));
  const blend = (1 - Math.cos((scaled - index) * Math.PI)) / 2;
  return values[index] + (values[index + 1] - values[index]) * blend;
};

// One ink plate, shared by the sculpture and the backdrop so the dots stay registered.
const PLATE = /* glsl */ `
  uniform vec2 uResolution;
  uniform float uCell;
  float plate(vec2 px, float angle, float coverage, float phase) {
    vec2 p = px / uCell;
    float c = cos(angle);
    float s = sin(angle);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + phase;
    float toCentre = length(fract(p) - 0.5) * 2.0;
    float radius = sqrt(clamp(coverage, 0.0, 1.0)) * 0.98; // dot area, not dot radius, follows coverage
    float aa = 1.6 / uCell;
    return (1.0 - smoothstep(radius - aa, radius + aa, toCentre)) * step(0.004, coverage);
  }
`;
const press = { uResolution: { value: new THREE.Vector2(1, 1) }, uCell: { value: CELL[0] } };
const inks = { uPaper: { value: new THREE.Color(PAPER) }, uInk: { value: new THREE.Color(INK) }, uSpot: { value: new THREE.Color(SPOT) } };
renderer.getDrawingBufferSize(press.uResolution.value);

const sculpture = new THREE.ShaderMaterial({
  uniforms: { ...press, ...inks, uLight: { value: new THREE.Vector3(0, 1, 0) }, uTones: { value: TONES } },
  vertexShader: /* glsl */ `
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      vNormal = normalize(normalMatrix * normal);
      vView = -view.xyz;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    ${PLATE}
    uniform vec3 uLight;
    uniform vec3 uPaper;
    uniform vec3 uInk;
    uniform vec3 uSpot;
    uniform float uTones;
    varying vec3 vNormal;
    varying vec3 vView;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(vView);
      float tone = clamp(dot(n, normalize(uLight)) * 0.62 + 0.4, 0.0, 1.0);
      tone = floor(tone * uTones + 0.5) / uTones;
      float darkness = 1.0 - tone;
      // Black carries the shadows, the spot ink the midtones and a stipple in the light.
      float black = plate(gl_FragCoord.xy, ${INK_ANGLE}, smoothstep(0.2, 0.9, darkness) * 0.96, 0.0);
      float spot = plate(gl_FragCoord.xy, ${SPOT_ANGLE}, 0.1 + 0.8 * smoothstep(0.0, 0.5, darkness), 0.37);
      // A contour keeps the lit side from dissolving into the paper.
      float contour = 1.0 - smoothstep(0.2, 0.27, abs(dot(n, v)));
      gl_FragColor = vec4(mix(mix(uPaper, uSpot, spot), uInk, max(black, contour)), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

// Three stacked pebbles: one smooth form with every tone from paper white to full black on it.
const stack = new THREE.Group();
stack.position.set(3.3, -0.6, 0);
scene.add(stack);
const pebble = (size, x, y, tilt) => {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 72, 48), sculpture);
  mesh.scale.set(...size);
  mesh.position.set(x, y, 0.1);
  mesh.rotation.z = tilt;
  stack.add(mesh);
};
pebble([1.9, 1.35, 1.6], 0, 1.35, 0);
pebble([1.35, 1.0, 1.15], 0.35, 3.05, -0.18);
pebble([0.85, 0.62, 0.75], 0.75, 4.15, 0.1);

// The backdrop is a full-screen quad printed with the same spot plate, fading out from the centre.
const backdrop = new THREE.Scene();
const backdropMaterial = new THREE.ShaderMaterial({
  uniforms: { ...press, ...inks, uDisc: { value: new THREE.Vector3(...DISC) }, uAspect: { value: camera.aspect } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    ${PLATE}
    uniform vec3 uPaper;
    uniform vec3 uSpot;
    uniform vec3 uDisc;
    uniform float uAspect;
    varying vec2 vUv;
    void main() {
      float disc = 1.0 - smoothstep(uDisc.z * 0.5, uDisc.z, length((vUv - uDisc.xy) * vec2(uAspect, 1.0)));
      gl_FragColor = vec4(mix(uPaper, uSpot, plate(vUv * uResolution, ${SPOT_ANGLE}, disc * 0.86, 0.37)), 1.0);
      #include <colorspace_fragment>
    }
  `,
  depthTest: false,
  depthWrite: false,
});
backdrop.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backdropMaterial));

// One scrubbed timeline drives the press and the copy, so scroll progress is one number for all.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const cell = key(CELL, self.progress);
      pitch.textContent = `${cell.toFixed(0)} px`;
      grid.textContent = `${Math.round(window.innerWidth / cell)} × ${Math.round(window.innerHeight / cell)}`;
      lamp.textContent = `${String(Math.round(key(LIGHT_AZIMUTH, self.progress))).padStart(3, '0')}°`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Copy holds at each stop and crossfades while the press travels.
lines.forEach((line, index) => {
  const stop = index / (lines.length - 1);
  const first = index === 0;
  const last = index === lines.length - 1;
  const shown = first ? 0 : stop - 0.06;
  const hidden = last ? 1 : stop + 0.16;
  timeline
    .fromTo(line, { autoAlpha: 0, yPercent: 10 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.12), ease: 'power2.out' }, first ? 0 : stop - 0.12)
    .to(line, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(line, { autoAlpha: 0, yPercent: -8, duration: 0.07, ease: 'power2.in' }, hidden);
});

const lightWorld = new THREE.Vector3();
const degrees = THREE.MathUtils.degToRad;

renderer.setAnimationLoop(() => {
  press.uCell.value = key(CELL, state.progress);
  stack.rotation.y = key(TURN, state.progress);
  const azimuth = degrees(key(LIGHT_AZIMUTH, state.progress));
  const elevation = degrees(LIGHT_ELEVATION);
  lightWorld.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
  sculpture.uniforms.uLight.value.copy(lightWorld).transformDirection(camera.matrixWorldInverse);
  renderer.clear();
  renderer.render(backdrop, camera);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(press.uResolution.value);
  backdropMaterial.uniforms.uAspect.value = camera.aspect;
});
