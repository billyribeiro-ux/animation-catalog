/**
 * Toon shading with outlines. A still life is drawn with a shader that sorts diffuse light into
 * three bands and adds a specular chip and a rim; every mesh is then drawn a second time with its
 * faces flipped and pushed out along its normals in screen space, and that inverted hull is the
 * ink line. Scroll moves the sun through three keyframes: sky, ground, light and drawn shadows.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the daylight lags behind the scroll
const STEPS = 2; // light bands between shadow and full light: 2 gives three tones
const OUTLINE = 3.2; // ink weight in pixels
const RIM = 0.5; // how far the lit-side rim lifts toward white
const SPECULAR = 0.985; // half-vector dot above which the specular chip appears
const INK = '#17131f';
const SHADOW_TINT = '#9e8fc8'; // the darkest band is the base colour times this
const SKY = ['#ffd3b8', '#8ecbff', '#c9b4f6'];
const GROUND = ['#f4dfc3', '#eef0e2', '#e6d6ea'];
const SUN = ['#ff9d3d', '#fff1b8', '#ff8fa8'];
// Per stop: the sun disc on screen (x, y as viewport fractions, left to right across the sky),
// the key light (azimuth and elevation in degrees) and the camera azimuth in degrees.
const SUN_AT = [
  [0.47, 0.17],
  [0.66, 0.1],
  [0.92, 0.16],
];
const LIGHT_AT = [
  [-64, 24],
  [12, 68],
  [70, 22],
];
const CAMERA_AZIMUTH = [-16, -10, -4];
const CLOCK = [400, 730, 1165]; // minutes past midnight shown in the clock
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const lines = [...document.querySelectorAll('.line')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');
const sunDot = document.querySelector('[data-sun]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color(SKY[0]);
scene.background = sky;
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 200);
const target = new THREE.Vector3(0.6, 1.3, 0);

// Cosine easing between equally spaced stops, so the scene rests exactly on each keyframe.
const key = (values, progress) => {
  const scaled = Math.min(values.length - 1, progress * (values.length - 1));
  const index = Math.min(values.length - 2, Math.floor(scaled));
  const blend = (1 - Math.cos((scaled - index) * Math.PI)) / 2;
  return values[index] + (values[index + 1] - values[index]) * blend;
};
const keyColor = (colors, progress, out) => {
  const scaled = Math.min(colors.length - 1, progress * (colors.length - 1));
  const index = Math.min(colors.length - 2, Math.floor(scaled));
  return out.copy(colors[index]).lerp(colors[index + 1], (1 - Math.cos((scaled - index) * Math.PI)) / 2);
};

const SURFACE_VERTEX = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;
const TOON_FRAGMENT = /* glsl */ `
  uniform vec3 uLight;
  uniform vec3 uColor;
  uniform vec3 uShadowTint;
  uniform float uSteps;
  uniform float uRim;
  uniform float uSpecular;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    vec3 l = normalize(uLight);
    // Wrap lighting snapped to a handful of levels: no gradient survives.
    float level = floor(clamp(dot(n, l) * 0.5 + 0.5, 0.0, 1.0) * uSteps + 0.5) / uSteps;
    vec3 color = uColor * mix(uShadowTint, vec3(1.0), level);
    float chip = step(uSpecular, dot(n, normalize(l + v))) * step(0.5, level);
    float rim = smoothstep(0.74, 0.78, 1.0 - max(dot(n, v), 0.0)) * smoothstep(0.2, 0.6, level);
    gl_FragColor = vec4(mix(color, vec3(1.0), max(chip * 0.9, rim * uRim)), 1.0);
    #include <colorspace_fragment>
  }
`;

// Every surface shares one light direction uniform, so the sun only has to be moved once.
const light = { uLight: { value: new THREE.Vector3(0, 1, 0) } };
const surface = (color) =>
  new THREE.ShaderMaterial({
    uniforms: {
      ...light,
      uColor: { value: new THREE.Color(color) },
      uShadowTint: { value: new THREE.Color(SHADOW_TINT) },
      uSteps: { value: STEPS },
      uRim: { value: RIM },
      uSpecular: { value: SPECULAR },
    },
    vertexShader: SURFACE_VERTEX,
    fragmentShader: TOON_FRAGMENT,
  });

// The ink line: the same geometry with back faces only, pushed out along the screen-space normal
// in clip space. Scaling the push by w keeps the line the same weight at any depth.
const outline = new THREE.ShaderMaterial({
  uniforms: {
    uInk: { value: new THREE.Color(INK) },
    uWeight: { value: OUTLINE },
    uResolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    uniform float uWeight;
    uniform vec2 uResolution;
    void main() {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      clip.xy += normalize(normalMatrix * normal).xy * clip.w * uWeight * 2.0 / uResolution;
      gl_Position = clip;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uInk;
    void main() {
      gl_FragColor = vec4(uInk, 1.0);
      #include <colorspace_fragment>
    }
  `,
  side: THREE.BackSide,
});
renderer.getDrawingBufferSize(outline.uniforms.uResolution.value);

const group = new THREE.Group();
scene.add(group);

// Each object is two meshes sharing one geometry: the shaded surface and its outline hull.
// Only smooth forms are used: the hull breaks apart along hard edges.
const draw = (geometry, color, x, lift, z, turn = 0) => {
  for (const mesh of [new THREE.Mesh(geometry, surface(color)), new THREE.Mesh(geometry, outline)]) {
    mesh.position.set(x, lift, z);
    mesh.rotation.y = turn;
    group.add(mesh);
  }
};
draw(new THREE.TorusGeometry(1, 0.42, 36, 72), '#e8b23a', 1.5, 1.42, -0.3, -0.55);
draw(new THREE.SphereGeometry(0.8, 48, 32), '#e8502e', 2.9, 0.8, 1.9);
const profile = [
  [0.001, 0], [0.62, 0], [0.8, 0.1], [0.95, 0.65], [0.98, 1.25], [0.8, 1.95], [0.54, 2.4],
  [0.5, 2.72], [0.64, 2.94], [0.64, 3], [0.5, 3], [0.42, 2.86], [0.4, 2.6],
].map(([x, y]) => new THREE.Vector2(x, y));
draw(new THREE.LatheGeometry(profile, 64), '#2f8f83', 4.6, 0, 0.9, -0.3);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: GROUND[0] }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const sun = new THREE.Mesh(new THREE.CircleGeometry(2.6, 56), new THREE.MeshBasicMaterial({ color: SUN[0] }));
const sunRim = new THREE.Mesh(new THREE.CircleGeometry(2.78, 56), new THREE.MeshBasicMaterial({ color: INK }));
scene.add(sun, sunRim);

// Drawn shadows: one flat ellipse per object, stretched away from the light.
const shadowGeometry = new THREE.CircleGeometry(1, 40);
const shadowMaterial = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0.16, depthWrite: false });
const shadows = [];
const shadow = (x, z, radius, height) => {
  const pivot = new THREE.Group();
  pivot.position.set(x, 0.012, z);
  const blob = new THREE.Mesh(shadowGeometry, shadowMaterial);
  blob.rotation.x = -Math.PI / 2;
  pivot.add(blob);
  group.add(pivot);
  shadows.push({ pivot, blob, radius, height });
};
shadow(1.5, -0.3, 0.6, 1.4);
shadow(2.9, 1.9, 0.8, 0.8);
shadow(4.6, 0.9, 0.95, 3);

const skyColors = SKY.map((color) => new THREE.Color(color));
const groundColors = GROUND.map((color) => new THREE.Color(color));
const sunColors = SUN.map((color) => new THREE.Color(color));
const ray = new THREE.Vector3();
const lightWorld = new THREE.Vector3();
const degrees = THREE.MathUtils.degToRad;

const update = (progress) => {
  // The camera drifts a few degrees around the still life.
  const azimuth = degrees(key(CAMERA_AZIMUTH, progress));
  camera.position.set(target.x + Math.sin(azimuth) * 13, target.y + 1.13, Math.cos(azimuth) * 13);
  camera.lookAt(target);
  camera.updateMatrixWorld();

  // The sun disc is placed from a screen position so it can be composed against the copy.
  const sunX = key(SUN_AT.map(([x]) => x), progress);
  const sunY = key(SUN_AT.map(([, y]) => y), progress);
  ray.set(sunX * 2 - 1, 1 - sunY * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  sun.position.copy(camera.position).addScaledVector(ray, 70);
  sunRim.position.copy(camera.position).addScaledVector(ray, 70.6);

  // The key light sits on the sun's side but always in front of the objects.
  const lightAzimuth = degrees(key(LIGHT_AT.map(([azimuth]) => azimuth), progress));
  const lightElevation = degrees(key(LIGHT_AT.map(([, elevation]) => elevation), progress));
  lightWorld.set(
    Math.sin(lightAzimuth) * Math.cos(lightElevation),
    Math.sin(lightElevation),
    Math.cos(lightAzimuth) * Math.cos(lightElevation),
  );
  light.uLight.value.copy(lightWorld).transformDirection(camera.matrixWorldInverse);

  keyColor(skyColors, progress, sky);
  keyColor(groundColors, progress, ground.material.color);
  keyColor(sunColors, progress, sun.material.color);

  // Shadows stretch away from the light and shorten as it climbs.
  const reach = Math.min(5.5, 1 / Math.tan(lightElevation));
  shadows.forEach(({ pivot, blob, radius, height }) => {
    pivot.rotation.y = Math.atan2(-lightWorld.x, -lightWorld.z);
    const length = THREE.MathUtils.clamp(height * reach * 0.5, radius, radius * 3.2);
    blob.scale.set(radius, length, 1);
    blob.position.z = -(length - radius * 0.6);
  });
};

// One scrubbed timeline drives the scene and the copy, so scroll progress is one number for all.
const state = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const minutes = Math.round(key(CLOCK, self.progress));
      readout.textContent = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      gsap.set(fill, { scaleX: self.progress });
      gsap.set(sunDot, { x: -6 + 108 * self.progress, y: -54 * Math.sin(self.progress * Math.PI) });
    },
  },
});
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

// Copy holds at each stop and crossfades while the sun travels.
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

renderer.setAnimationLoop(() => {
  update(state.progress);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(outline.uniforms.uResolution.value);
});
