/**
 * Gerstner ocean. A plane is displaced in the vertex shader by six trochoidal waves: each
 * vertex rises and shifts sideways in a circle, which sharpens crests and flattens troughs.
 * The normal and the surface Jacobian come out of the same sum, and the Jacobian says where
 * the surface folds, which is where foam goes. Scroll sails the camera forward and raises
 * the sea state. The fragment pass adds fine ripples, Fresnel sky, sun glitter and foam.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the sea lags behind the scroll
const TRAVEL = 150; // world units sailed across the track
const DRIFT = 1.6; // units per second sailed even where the scroll rests
const SEA_STATE = [0.32, 0.84]; // steepness scale at the start and the end of the scroll
const WAVES = [ // [heading in degrees, steepness Q, wavelength in world units]
  [8, 0.3, 46], [-24, 0.26, 27], [31, 0.22, 16], [-13, 0.16, 9], [47, 0.1, 5.5], [-61, 0.06, 3.2],
];
const SEGMENTS = 224; // plane subdivisions per side
const CAMERA = [0, 5.2, 0]; // fixed camera position
const LOOK = [0, 2.6, -80]; // fixed look-at point, lifted so the horizon sits above centre
const FOV = 55;
const SUN = [-0.34, 0.17, -1]; // direction toward the sun, low and left of the bow
const DETAIL = 0.38; // strength of the fine ripple normals
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const titles = [...document.querySelectorAll('.title')];
const state = document.querySelector('[data-state]');
const swell = document.querySelector('[data-swell]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 1500);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK);

const sun = new THREE.Vector3(...SUN).normalize();
const horizon = new THREE.Vector3(1.0, 0.6, 0.36); // peach at the horizon
const zenith = new THREE.Vector3(0.15, 0.2, 0.44); // indigo overhead
const sunColour = new THREE.Vector3(1.0, 0.86, 0.66);

// Sky: a dome shaded by direction, with a soft halo and a tight disc for the sun.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(700, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uSun: { value: sun }, uHorizon: { value: horizon }, uZenith: { value: zenith }, uSunColour: { value: sunColour } },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      uniform vec3 uSunColour;
      varying vec3 vWorld;
      void main() {
        vec3 dir = normalize(vWorld - cameraPosition);
        float up = clamp(dir.y, 0.0, 1.0);
        vec3 colour = mix(uHorizon, uZenith, pow(up, 0.45));
        float toward = max(dot(dir, uSun), 0.0);
        colour += uSunColour * (pow(toward, 12.0) * 0.55 + smoothstep(0.9993, 0.9997, toward) * 1.2);
        gl_FragColor = vec4(colour, 1.0);
      }
    `,
  }),
);
scene.add(sky);

const shared = {
  uTime: { value: 0 },
  uTravel: { value: 0 },
  uState: { value: SEA_STATE[0] },
  uSun: { value: sun },
  uSunColour: { value: sunColour },
  uHorizon: { value: horizon },
  uZenith: { value: zenith },
  uCamera: { value: camera.position },
  uDeep: { value: new THREE.Vector3(0.012, 0.07, 0.11) },
  uShallow: { value: new THREE.Vector3(0.05, 0.32, 0.36) },
  uDetail: { value: DETAIL },
  // x: heading x, y: heading z, z: steepness, w: wavelength. 0 degrees runs toward the camera.
  uWaves: { value: WAVES.map(([heading, steepness, wavelength]) => {
    const angle = (heading * Math.PI) / 180;
    return new THREE.Vector4(Math.sin(angle), Math.cos(angle), steepness, wavelength);
  }) },
};

const ocean = new THREE.Mesh(
  new THREE.PlaneGeometry(520, 520, SEGMENTS, SEGMENTS).rotateX(-Math.PI / 2),
  new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTravel;
      uniform float uState;
      uniform vec4 uWaves[6];
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vFoam;
      varying float vHeight;

      void main() {
        vec2 xz = position.xz + vec2(0.0, uTravel);
        vec3 offset = vec3(0.0);
        vec3 alongX = vec3(1.0, 0.0, 0.0);
        vec3 alongZ = vec3(0.0, 0.0, 1.0);
        for (int i = 0; i < 6; i++) {
          vec2 heading = uWaves[i].xy;
          float steepness = uWaves[i].z * uState;
          float k = 6.2831853 / uWaves[i].w;
          float speed = sqrt(9.8 / k); // deep-water dispersion
          float phase = k * dot(heading, xz) - k * speed * uTime;
          float amplitude = steepness / k;
          float s = sin(phase);
          float c = cos(phase);
          // Trochoidal motion: up by sine, sideways by cosine.
          offset.xz += heading * amplitude * c;
          offset.y += amplitude * s;
          alongX.x -= steepness * heading.x * heading.x * s;
          alongX.z -= steepness * heading.x * heading.y * s;
          alongX.y += steepness * heading.x * c;
          alongZ.x -= steepness * heading.x * heading.y * s;
          alongZ.z -= steepness * heading.y * heading.y * s;
          alongZ.y += steepness * heading.y * c;
        }
        vec3 displaced = vec3(position.x, 0.0, position.z) + offset;
        vWorld = displaced;
        vNormal = normalize(cross(alongZ, alongX));
        vHeight = offset.y;
        // The Jacobian of the horizontal mapping drops toward zero where a crest folds.
        vFoam = 1.0 - (alongX.x * alongZ.z - alongZ.x * alongX.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uState;
      uniform vec3 uSun;
      uniform vec3 uSunColour;
      uniform vec3 uHorizon;
      uniform vec3 uZenith;
      uniform vec3 uCamera;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform float uDetail;
      varying vec3 vWorld;
      varying vec3 vNormal;
      varying float vFoam;
      varying float vHeight;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
      }

      void main() {
        // Fine ripples ride on the big waves and break up the sun glitter.
        vec2 detail = vWorld.xz * 1.9 + vec2(uTime * 0.7, uTime * 0.4);
        vec3 normal = normalize(vNormal + vec3((noise(detail) - 0.5) * uDetail, 0.0, (noise(detail + 19.7) - 0.5) * uDetail));
        vec3 view = normalize(uCamera - vWorld);
        vec3 reflected = reflect(-view, normal);
        float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(normal, view), 0.0), 5.0);

        vec3 water = mix(uDeep, uShallow, smoothstep(-2.0, 2.4, vHeight));
        vec3 skyColour = mix(uHorizon, uZenith, pow(clamp(reflected.y, 0.0, 1.0), 0.5));
        float toward = max(dot(reflected, uSun), 0.0);
        vec3 colour = mix(water, skyColour, fresnel) + uSunColour * (pow(toward, 14.0) * 0.5 + pow(toward, 480.0) * 4.0);

        // Foam where the surface folds, broken up so it reads as streaks. The fold is
        // weighted by the sea state, so a calm sea stays glassy and a rough one whitens.
        float breakup = noise(vWorld.xz * 1.3 + vec2(uTime * 0.2));
        float foam = smoothstep(0.12, 0.5, vFoam * uState * 1.6 + breakup * 0.2 - 0.08);
        colour = mix(colour, vec3(0.9, 0.95, 0.95), foam);

        // Aerial perspective into the horizon colour.
        colour = mix(colour, uHorizon, smoothstep(50.0, 230.0, length(vWorld.xz - uCamera.xz)));
        gl_FragColor = vec4(colour, 1.0);
      }
    `,
  }),
);
scene.add(ocean);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
// One timeline spans 0 to 1 and drives the captions; the scene reads the same progress.
const timeline = gsap.timeline({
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
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

// Titles hold at each stop and crossfade while the vessel travels.
const stopAt = (index) => index / (titles.length - 1);
titles.forEach((title, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === titles.length - 1;
  const shown = first ? 0 : stop - 0.08;
  const hidden = last ? 1 : stop + 0.17;
  timeline
    .fromTo(title, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: shown - (first ? 0 : stop - 0.13), ease: 'power2.out' }, first ? 0 : stop - 0.13)
    .to(title, { autoAlpha: 1, duration: hidden - shown }, shown);
  if (!last) timeline.to(title, { autoAlpha: 0, yPercent: -10, duration: 0.08, ease: 'power2.in' }, hidden);
});

const lerp = THREE.MathUtils.lerp;
renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  shared.uTime.value = seconds;
  shared.uTravel.value = move.progress * TRAVEL + seconds * DRIFT;
  shared.uState.value = lerp(SEA_STATE[0], SEA_STATE[1], move.progress);
  state.textContent = String(Math.round(lerp(2, 6, move.progress)));
  swell.textContent = `${lerp(1.1, 3.6, move.progress).toFixed(1)} m`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
