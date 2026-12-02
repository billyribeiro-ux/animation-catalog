/**
 * X-ray fresnel look.
 *
 * Every specimen carries one additive shader: brightness is driven by the fresnel term
 * pow(1 - |N·V|, power), so surfaces that turn away from the eye glow and surfaces that
 * face it stay almost transparent. Additive blending makes overlapping shells shine
 * through each other, which is what sells the x-ray. Scroll orbits the camera around the
 * specimen while the rim power is keyed along the same progress, and a scan ring sweeps
 * up through the form.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
THREE.ColorManagement.enabled = false;

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;            // seconds the orbit lags behind the scroll
const POWER_KEYS = [3.4, 1.2, 2.8]; // fresnel power keyed along the scroll
const RIM_INTENSITY = 1.35;   // overall rim brightness
const ORBIT_FROM = -40;       // orbit start angle, degrees
const ORBIT_TO = 205;         // orbit end angle, degrees
const ORBIT_RADIUS = 4.5;
const SCAN_FROM = -1.5;       // scan ring start height
const SCAN_TO = 1.6;          // scan ring end height
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x04070c, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#04070c');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 60);

const xrayUniforms = {
  uPower: { value: POWER_KEYS[0] },
  uIntensity: { value: RIM_INTENSITY },
};
const xrayMat = new THREE.ShaderMaterial({
  uniforms: xrayUniforms,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  depthTest: false,
  vertexShader: /* glsl */ `
    varying vec3 vN;
    varying vec3 vV;
    varying float vY;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = -normalize(mv.xyz);
      vY = (modelMatrix * vec4(position, 1.0)).y;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uPower;
    uniform float uIntensity;
    varying vec3 vN;
    varying vec3 vV;
    varying float vY;
    void main() {
      float ndv = abs(dot(normalize(vN), normalize(vV)));
      float fr = pow(1.0 - ndv, uPower);
      vec3 rim = vec3(0.45, 0.85, 1.0) * fr * uIntensity;
      vec3 fill = mix(vec3(0.02, 0.10, 0.16), vec3(0.05, 0.16, 0.22), vY * 0.25 + 0.5) * (0.10 + 0.16 * ndv);
      gl_FragColor = vec4(rim + fill, 1.0);
    }
  `,
});

// The specimens: one hero knot and two companions, all sharing the rim material.
const hero = new THREE.Mesh(new THREE.TorusKnotGeometry(1.05, 0.4, 200, 32), xrayMat);
hero.position.set(0, 0.1, 0);
scene.add(hero);
const icosa = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), xrayMat);
icosa.position.set(-2.35, -0.5, 0.5);
scene.add(icosa);
const orb = new THREE.Mesh(new THREE.SphereGeometry(0.58, 48, 32), xrayMat);
orb.position.set(2.4, 0.55, -0.35);
scene.add(orb);

// Scan ring that sweeps up through the specimen as the scroll advances.
const ringMat = new THREE.MeshBasicMaterial({
  color: '#59d8ff',
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  depthTest: false,
  side: THREE.DoubleSide,
});
const ring = new THREE.Mesh(new THREE.RingGeometry(1.28, 1.33, 96), ringMat);
ring.rotation.x = -Math.PI / 2;
scene.add(ring);

// Polar grid floor for the lab-bench feel.
const grid = new THREE.PolarGridHelper(3.4, 12, 5, 64, 0x1c3a4a, 0x122531);
grid.position.y = -1.8;
grid.material.transparent = true;
grid.material.opacity = 0.5;
grid.material.depthWrite = false;
scene.add(grid);

// Scroll scrubs one progress value: orbit angle, rim power and scan ring all key off it.
const state = { progress: 0 };
const smooth01 = (x) => x * x * (3 - 2 * x);
const powerCurve = new THREE.CatmullRomCurve3(
  POWER_KEYS.map((v) => new THREE.Vector3(v, 0, 0)),
  false,
  'centripetal'
);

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
timeline.to(state, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = smooth01(state.progress);
  const deg = ORBIT_FROM + (ORBIT_TO - ORBIT_FROM) * p;
  const th = (deg * Math.PI) / 180;
  camera.position.set(
    Math.sin(th) * ORBIT_RADIUS,
    0.85 + Math.sin(p * Math.PI) * 0.5,
    Math.cos(th) * ORBIT_RADIUS
  );
  camera.lookAt(0, -0.05, 0);
  xrayUniforms.uPower.value = powerCurve.getPointAt(p).x;
  ring.position.y = SCAN_FROM + (SCAN_TO - SCAN_FROM) * p;
  ringMat.opacity = 0.3 * Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
  const shown = ((Math.round(deg) % 360) + 360) % 360;
  readout.textContent = 'γ ' + xrayUniforms.uPower.value.toFixed(2) + ' · θ ' + shown + '°';
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
