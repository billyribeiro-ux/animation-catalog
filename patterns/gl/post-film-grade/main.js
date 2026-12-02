/**
 * Film grade as a custom ShaderPass.
 *
 * A dusk landscape is rendered in HDR by RenderPass. A single ShaderPass then does all the
 * finishing, in the order a colourist would: chromatic aberration on the linear image, tone
 * mapping and the sRGB transfer (this pass writes to the screen, so it owns both), then a
 * filmic tone in display space (S-curve, lifted blacks, cool shadows and warm highlights),
 * animated grain, a vignette and letterbox bars. Scroll scrubs each of those in, the bars
 * first, while the site chrome gives way to the film's own titles and credits.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DUNES = 190; // plane subdivisions per side
const BAR = 0.128; // letterbox height as a fraction of the frame: 2.39:1 inside 16:9
const GRAIN = 0.085; // grain amplitude at full grade
const VIGNETTE = 0.6; // vignette strength at full grade
const ABERRATION = 0.011; // chromatic aberration at the corners, in UV units
const SPLIT = 0.8; // strength of the filmic tone: S-curve, lifted blacks, warm and cool split
const SCRUB_IN = {
  bars: [0.06, 0.4],
  vignette: [0.42, 0.8],
  aberration: [0.44, 0.9],
  grain: [0.5, 0.96],
  tone: [0.46, 0.96],
}; // scroll range in which each part of the grade arrives
const CAMERA_FROM = [-3.5, 3.2, 10];
const CAMERA_TO = [2.4, 2.5, -5];
const LOOK_FROM = [2, 4.2, -30];
const LOOK_TO = [4.2, 4.8, -30];
const SCRUB = 1.2; // seconds the grade and the camera lag behind the scroll
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const cards = [...document.querySelectorAll('[data-card]')];
const masthead = document.querySelector('.masthead');
const bar = document.querySelector('[data-bar]');
const readout = document.querySelector('[data-readout]');

const smooth = (value) => {
  const x = THREE.MathUtils.clamp(value, 0, 1);
  return x * x * (3 - 2 * x);
};
const lerp = (a, b, t) => a + (b - a) * t;

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe39a62, 60, 320);

const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.5, 1200);

// --- The set ---------------------------------------------------------------------------------
const sunDirection = new THREE.Vector3(-0.42, 0.1, -0.9).normalize();

// Sky: a gradient dome that warms towards a low sun.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(600, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: sunDirection },
      uZenith: { value: new THREE.Color('#2b2a5e') },
      uMid: { value: new THREE.Color('#8f5a8e') },
      uHorizon: { value: new THREE.Color('#f3a55e') },
      uGlow: { value: new THREE.Color('#ffd9a0') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      varying vec3 vDirection;
      void main() {
        float h = clamp(vDirection.y, 0.0, 1.0);
        vec3 color = mix(uHorizon, uMid, smoothstep(0.0, 0.2, h));
        color = mix(color, uZenith, smoothstep(0.1, 0.55, h));
        float sun = clamp(dot(vDirection, uSun), 0.0, 1.0);
        color += uGlow * (pow(sun, 24.0) * 0.9 + pow(sun, 5.0) * 0.22);
        color = mix(color, uHorizon * 0.55, 1.0 - smoothstep(-0.2, 0.0, vDirection.y));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }),
);
scene.add(sky);

// The sun itself, emissive enough to hold up as the brightest thing in the frame.
const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(17, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb070').multiplyScalar(4), fog: false }));
sunDisc.position.copy(sunDirection).multiplyScalar(520);
sunDisc.lookAt(0, 0, 0);
scene.add(sunDisc);

// Dunes: a displaced plane. The sand is flat around the set and rises into ridges far away.
const hash = (x, z) => {
  const value = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return value - Math.floor(value);
};
const valueNoise = (x, z) => {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  return lerp(lerp(hash(ix, iz), hash(ix + 1, iz), u), lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
};
const fbm = (x, z) => {
  let sum = 0;
  let amplitude = 0.5;
  for (let octave = 0; octave < 4; octave++) {
    sum += amplitude * valueNoise(x, z);
    x = x * 2.03 + 17.3;
    z = z * 2.01 - 9.1;
    amplitude *= 0.5;
  }
  return sum;
};
const duneHeight = (x, z) => {
  const rise = smooth((Math.hypot(x, z + 20) - 34) / 130);
  const ridges = 1 - Math.abs(2 * fbm(x * 0.012, z * 0.012) - 1);
  const swell = Math.sin(x * 0.021 + z * 0.009 + fbm(x * 0.006, z * 0.006) * 6) * 0.5 + 0.5;
  return (ridges * 9 + swell * 6) * rise;
};
const duneGeometry = new THREE.PlaneGeometry(520, 520, DUNES, DUNES);
duneGeometry.rotateX(-Math.PI / 2);
const position = duneGeometry.attributes.position;
for (let index = 0; index < position.count; index++) {
  position.setY(index, duneHeight(position.getX(index), position.getZ(index)));
}
duneGeometry.computeVertexNormals();
const dunes = new THREE.Mesh(duneGeometry, new THREE.MeshStandardMaterial({ color: 0xb9683f, roughness: 0.95 }));
dunes.receiveShadow = true;
scene.add(dunes);

// The monolith and a few rocks, all casting long shadows away from the sun.
const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.55, metalness: 0.15 });
const monolith = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8, 1.3), rockMaterial);
monolith.position.set(4.2, 3.7, -30);
monolith.castShadow = true;
scene.add(monolith);
for (let index = 0; index < 7; index++) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + Math.random() * 1.1, 0), rockMaterial);
  rock.position.set(-6 + Math.random() * 16, 0.3, -12 - Math.random() * 24);
  rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  rock.castShadow = true;
  scene.add(rock);
}

const sun = new THREE.DirectionalLight(0xffb070, 3.6);
sun.position.copy(monolith.position).addScaledVector(sunDirection, 120);
sun.target.position.copy(monolith.position);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -40;
sun.shadow.camera.right = 40;
sun.shadow.camera.top = 40;
sun.shadow.camera.bottom = -40;
sun.shadow.camera.near = 20;
sun.shadow.camera.far = 260;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0x7a74d8, 0x8a4a2e, 0.9));

// --- Post ------------------------------------------------------------------------------------
// The grade. It is the last pass, so it is the one that tone-maps and encodes to sRGB, and it
// does the filmic part of the work after that, in display space, where grain and vignette belong.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBars: { value: 0 },
    uVignette: { value: 0 },
    uAberration: { value: 0 },
    uGrain: { value: 0 },
    uTone: { value: 0 },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2() },
    uBarSize: { value: BAR },
    uGrainSize: { value: GRAIN },
    uVignetteSize: { value: VIGNETTE },
    uAberrationSize: { value: ABERRATION },
    uSplit: { value: SPLIT },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uBars;
    uniform float uVignette;
    uniform float uAberration;
    uniform float uGrain;
    uniform float uTone;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uBarSize;
    uniform float uGrainSize;
    uniform float uVignetteSize;
    uniform float uAberrationSize;
    uniform float uSplit;

    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec2 fromCentre = uv - 0.5;

      // Chromatic aberration: channels split along the radius, growing with the square of the
      // distance from the centre, so the middle of the frame stays clean.
      vec2 shift = fromCentre * dot(fromCentre, fromCentre) * uAberration * uAberrationSize * 4.0;
      vec3 color = vec3(
        texture2D(tDiffuse, uv + shift).r,
        texture2D(tDiffuse, uv).g,
        texture2D(tDiffuse, uv - shift).b
      );

      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec3 image = gl_FragColor.rgb;
      float luma = dot(image, vec3(0.2126, 0.7152, 0.0722));

      // Filmic tone: a gentle S-curve, lifted blacks, cool shadows and warm highlights.
      vec3 split = mix(vec3(0.9, 0.985, 1.07), vec3(1.07, 1.015, 0.9), smoothstep(0.1, 0.8, luma));
      vec3 film = image * split;
      film = mix(film, film * film * (3.0 - 2.0 * film), 0.4);
      film = film * 0.95 + 0.022;
      image = mix(image, film, uTone * uSplit);

      // Grain, re-seeded about 18 times a second and strongest in the shadows.
      float grain = hash(floor(uv * uResolution) + floor(uTime * 18.0) * 17.13) - 0.5;
      image += grain * uGrain * uGrainSize * (1.15 - luma) * 2.0;

      // Vignette.
      image *= 1.0 - uVignette * uVignetteSize * smoothstep(0.12, 0.62, dot(fromCentre, fromCentre));

      // Letterbox bars, with a one-pixel soft edge.
      float edge = 1.0 / uResolution.y;
      float size = uBars * uBarSize;
      float bars = 1.0 - smoothstep(size - edge, size + edge, uv.y) + smoothstep(1.0 - size - edge, 1.0 - size + edge, uv.y);
      image *= 1.0 - clamp(bars, 0.0, 1.0);

      gl_FragColor = vec4(clamp(image, 0.0, 1.0), 1.0);
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);

// Progress lives on a plain object so one timeline can scrub the grade, the camera and the copy.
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

// The site's masthead steps aside as the bars arrive, and the film's own credits take its place.
timeline.to(masthead, { autoAlpha: 0, duration: SCRUB_IN.bars[1] - SCRUB_IN.bars[0] }, SCRUB_IN.bars[0]);
timeline.to(bar, { autoAlpha: 1, duration: 0.14 }, 0.27);

// Title cards hold for a chapter and crossfade between them.
const HOLD = 0.12; // half-width of a chapter, as a share of the scroll
cards.forEach((card, index) => {
  const centre = index / (cards.length - 1);
  if (index > 0) {
    timeline.fromTo(card, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: HOLD, ease: 'power2.out' }, centre - 2 * HOLD);
  }
  if (index < cards.length - 1) {
    timeline.to(card, { autoAlpha: 0, yPercent: -14, duration: HOLD, ease: 'power2.in' }, centre + HOLD);
  }
});

const from = new THREE.Vector3(...CAMERA_FROM);
const to = new THREE.Vector3(...CAMERA_TO);
const lookFrom = new THREE.Vector3(...LOOK_FROM);
const lookTo = new THREE.Vector3(...LOOK_TO);
const size = new THREE.Vector2();
const look = new THREE.Vector3();

renderer.setAnimationLoop((time) => {
  const progress = state.progress;
  const eased = smooth(progress);

  Object.keys(SCRUB_IN).forEach((part) => {
    const [start, end] = SCRUB_IN[part];
    grade.uniforms['u' + part[0].toUpperCase() + part.slice(1)].value = smooth((progress - start) / (end - start));
  });
  grade.uniforms.uTime.value = time * 0.001;
  renderer.getDrawingBufferSize(size);
  grade.uniforms.uResolution.value.copy(size);

  // A slow dolly towards the monolith while the light goes down.
  camera.position.lerpVectors(from, to, eased);
  look.lerpVectors(lookFrom, lookTo, eased);
  camera.lookAt(look);

  readout.textContent = String(Math.round(eased * 100)).padStart(3, '0');
  composer.render();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
