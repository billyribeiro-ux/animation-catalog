/**
 * Hologram material. The globe is drawn additively with depth writes off, so front and back faces
 * add together instead of hiding each other. Its intensity is a Fresnel edge, a latitude and
 * longitude grid, scanlines that climb the surface and a brighter sweep; every few seconds a
 * glitch band shears the vertices and the projection flickers. Self-running.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FRESNEL = 2.4; // exponent: a higher value keeps the glow closer to the silhouette
const GRID = [18, 9]; // longitude and latitude lines
const SCAN_DENSITY = 30; // scanlines per world unit
const SCAN_SPEED = 4; // radians per second the scanlines climb
const SWEEP_EVERY = 7.1; // seconds between bright sweeps
const GLITCH_EVERY = 2.3; // seconds between glitch bands
const GLITCH_LENGTH = 0.22; // seconds a glitch band lasts
const SPIN = 0.24; // radians per second the globe turns
const FLICKER = 0.22; // depth of the dips in brightness
const COLOR = '#63f3ff';
const HOT = '#e2fbff';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const sweepFill = document.querySelector('[data-sweep]');
const signal = document.querySelector('[data-signal]');
const orbitReadout = document.querySelector('[data-orbit]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(new THREE.Color('#050911'), 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 2.9, 13);
camera.lookAt(1.5, 2.7, 0);
camera.updateMatrixWorld();

const GLOBE_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uGlitch;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vLocal;
  varying vec2 vUv;
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  void main() {
    // The glitch: a thin band of latitude shears sideways for a moment.
    float bandY = fract(uTime * 0.31) * 6.0 - 3.0;
    float inBand = (1.0 - smoothstep(0.0, 0.3, abs(position.y - bandY))) * uGlitch;
    float shear = (hash(vec2(floor(position.y * 9.0), floor(uTime * 12.0))) - 0.5) * 0.9 * inBand;
    vec4 view = modelViewMatrix * vec4(position + vec3(shear, 0.0, shear * 0.3), 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -view.xyz;
    vLocal = position;
    vUv = uv;
    gl_Position = projectionMatrix * view;
  }
`;
const GLOBE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uFlicker;
  uniform vec3 uColor;
  uniform vec3 uHot;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vLocal;
  varying vec2 vUv;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    // Fresnel: nothing in the middle, everything at the silhouette. abs() keeps the far side.
    float fresnel = pow(1.0 - abs(dot(n, v)), ${FRESNEL.toFixed(2)});
    vec2 cell = abs(fract(vUv * vec2(${GRID[0].toFixed(1)}, ${GRID[1].toFixed(1)})) - 0.5);
    float grid = 1.0 - smoothstep(0.03, 0.07, min(cell.x, cell.y));
    float scan = 0.62 + 0.38 * sin(vLocal.y * ${SCAN_DENSITY.toFixed(1)} - uTime * ${SCAN_SPEED.toFixed(2)});
    float sweep = smoothstep(0.22, 0.0, abs(fract(uTime / ${SWEEP_EVERY.toFixed(3)}) * 6.0 - 1.4 - vLocal.y));
    float side = gl_FrontFacing ? 1.0 : 0.45;
    float glow = (0.05 + 0.42 * grid + 0.75 * fresnel) * scan * side * uFlicker + sweep * 0.35;
    gl_FragColor = vec4(mix(uColor, uHot, clamp(fresnel + sweep * 0.5, 0.0, 1.0)), glow);
    #include <colorspace_fragment>
  }
`;

const color = new THREE.Color(COLOR);
const hot = new THREE.Color(HOT);
const hologram = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uGlitch: { value: 0 },
    uFlicker: { value: 1 },
    uColor: { value: color },
    uHot: { value: hot },
  },
  vertexShader: GLOBE_VERTEX,
  fragmentShader: GLOBE_FRAGMENT,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
});

const CENTER = new THREE.Vector3(2.5, 3.3, 0);
const globe = new THREE.Mesh(new THREE.SphereGeometry(2.1, 96, 64), hologram);
globe.position.copy(CENTER);
scene.add(globe);

// One tilted orbit with a thin path and three satellites, all additive so they never occlude.
const additive = (tint, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
const orbit = new THREE.Group();
orbit.position.copy(CENTER);
orbit.rotation.set(0.45, 0, 0.2);
scene.add(orbit);
orbit.add(new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.012, 6, 160), additive(color, 0.45)));
const satellites = Array.from({ length: 3 }, () => {
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), additive(hot));
  orbit.add(dot);
  return dot;
});

// The emitter: a dark plinth, two bright rings and a beam that fades as it rises.
const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 0.16, 64), new THREE.MeshBasicMaterial({ color: '#0b1720' }));
plinth.position.set(CENTER.x, 0.08, 0);
const ring = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.5, 64), additive(color));
ring.rotation.x = -Math.PI / 2;
ring.position.set(CENTER.x, 0.17, 0);
const rim = new THREE.Mesh(new THREE.RingGeometry(1.84, 1.88, 64), additive(color, 0.5));
rim.rotation.x = -Math.PI / 2;
rim.position.set(CENTER.x, 0.17, 0);
const beam = new THREE.Mesh(
  new THREE.CylinderGeometry(1.15, 1.45, 1.1, 48, 1, true),
  new THREE.ShaderMaterial({
    uniforms: { uColor: { value: color } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec2 vUv;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -view.xyz;
        vUv = uv;
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec2 vUv;
      void main() {
        float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 1.6);
        gl_FragColor = vec4(uColor, mix(0.42, 0.04, vUv.y) * (0.25 + 0.75 * edge));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
);
beam.position.set(CENTER.x, 0.71, 0);
scene.add(plinth, ring, rim, beam);

renderer.setAnimationLoop((time) => {
  const seconds = time * 0.001;
  const cycle = seconds % GLITCH_EVERY;
  const glitch = cycle < GLITCH_LENGTH ? Math.sin((cycle / GLITCH_LENGTH) * Math.PI) : 0;
  // A slow beat of two sines reads as an unstable feed; each glitch dips it further.
  const flicker = 1 - FLICKER * (0.5 + 0.5 * Math.sin(seconds * 19.3) * Math.sin(seconds * 7.1 + 1.3)) - glitch * 0.35;
  hologram.uniforms.uTime.value = seconds;
  hologram.uniforms.uGlitch.value = glitch;
  hologram.uniforms.uFlicker.value = flicker;
  globe.rotation.y = seconds * SPIN;
  satellites.forEach((dot, index) => {
    const angle = seconds * 0.9 + (index / satellites.length) * Math.PI * 2;
    dot.position.set(Math.cos(angle) * 2.9, Math.sin(angle) * 2.9, 0);
  });
  ring.scale.setScalar(1 + Math.sin(seconds * 2.2) * 0.02);
  sweepFill.style.transform = `scaleX(${((seconds % SWEEP_EVERY) / SWEEP_EVERY).toFixed(4)})`;
  signal.textContent = `${Math.round(flicker * 100)} %`;
  orbitReadout.textContent = `ORBIT ${(seconds % 100).toFixed(3).padStart(6, '0')}`;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
