/**
 * Surface flow: twenty-two thousand points ride longitude flow lines just above a dark
 * sphere. Scroll scrubs the circulation, drifts the palette from ice blue toward ember and
 * glides the camera from a wide orbit into a close pass. Every particle position is a pure
 * function of the scrubbed progress, so the scene settles the moment scrolling stops.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1;      // seconds the flow lags behind the scroll
const COUNT = 22000;    // particles in the flow shell
const CORE_R = 2.0;     // radius of the dark core
const SHELL_MIN = 2.16; // inner radius of the flow shell
const SHELL_MAX = 2.55; // outer radius of the flow shell
const LOOPS = 2.1;      // times a particle circles the sphere over the full scroll
const WOBBLE = 0.16;    // latitude wobble while a particle travels
const POINT_SIZE = 4.5; // base point size at 720p
const LAT_BAND = 1.25;  // how far from the poles particles are seeded, in radians
const FOV = 42;
const ORBIT_FROM = { lon: -0.85, radius: 6.3, height: 1.0 };
const ORBIT_TO = { lon: 0.55, radius: 4.4, height: 1.6 };
const BG = '#05070c';
const CORE = '#0a0e15';
const RIM = '#3a72b4';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 200);

let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// The dark core: a fresnel rim is all that separates it from the background.
const core = new THREE.Mesh(
  new THREE.SphereGeometry(CORE_R, 48, 32),
  new THREE.ShaderMaterial({
    uniforms: {
      uBase: { value: new THREE.Color(CORE) },
      uRim: { value: new THREE.Color(RIM) },
      uPower: { value: 2.2 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uBase;
      uniform vec3 uRim;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), uPower);
        gl_FragColor = vec4(uBase + uRim * fresnel, 1.0);
      }
    `,
  })
);
scene.add(core);

// The flow shell. The `position` attribute stores each particle's seed: latitude, longitude
// and speed factor; the vertex shader builds the orbital position from the scrubbed progress.
const flowGeo = new THREE.BufferGeometry();
const flowSeed = new Float32Array(COUNT * 3);
const flowRand = new Float32Array(COUNT * 2);
for (let i = 0; i < COUNT; i++) {
  flowSeed[i * 3] = (random() * 2 - 1) * LAT_BAND;
  flowSeed[i * 3 + 1] = random() * Math.PI * 2;
  flowSeed[i * 3 + 2] = 0.7 + random() * 0.75;
  flowRand[i * 2] = random();
  flowRand[i * 2 + 1] = random();
}
flowGeo.setAttribute('position', new THREE.BufferAttribute(flowSeed, 3));
flowGeo.setAttribute('aRand', new THREE.BufferAttribute(flowRand, 2));
const flowMat = new THREE.ShaderMaterial({
  uniforms: {
    uProgress: { value: 0 },
    uLoops: { value: LOOPS },
    uWobble: { value: WOBBLE },
    uSize: { value: POINT_SIZE },
    uPx: { value: renderer.getPixelRatio() },
  },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec2 aRand;
    uniform float uProgress;
    uniform float uLoops;
    uniform float uWobble;
    uniform float uSize;
    uniform float uPx;
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float lat = position.x + sin(uProgress * 12.56637 * (0.35 + aRand.y * 0.4) + position.y * 5.0) * uWobble;
      float lon = position.y + uProgress * 6.28318 * uLoops * position.z;
      float radius = ${SHELL_MIN.toFixed(3)} + aRand.x * ${(SHELL_MAX - SHELL_MIN).toFixed(3)};
      vec3 orbital = vec3(cos(lat) * cos(lon), sin(lat), cos(lat) * sin(lon)) * radius;
      vec4 mv = modelViewMatrix * vec4(orbital, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = max(1.0, uSize * uPx * (0.7 + aRand.y * 0.6) * (5.5 / max(1.0, -mv.z)));
      vec3 cool = vec3(0.34, 0.58, 1.0);
      vec3 ember = vec3(1.0, 0.55, 0.26);
      float drive = clamp(uProgress * 0.7 + (position.z - 0.7) * 0.5 + smoothstep(-1.0, 1.0, lat) * 0.25, 0.0, 1.0);
      vColor = mix(cool, ember, drive);
      vAlpha = 0.16 + 0.4 * aRand.y;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float disc = smoothstep(0.5, 0.02, d);
      disc *= disc;
      if (disc < 0.02) discard;
      gl_FragColor = vec4(vColor, disc * vAlpha);
    }
  `,
});
const flow = new THREE.Points(flowGeo, flowMat);
flow.frustumCulled = false;
scene.add(flow);

// A sparse far star field for depth.
const starGeo = new THREE.BufferGeometry();
const STAR_COUNT = 800;
const starPos = new Float32Array(STAR_COUNT * 3);
for (let i = 0; i < STAR_COUNT; i++) {
  const y = random() * 2 - 1;
  const angle = random() * Math.PI * 2;
  const flat = Math.sqrt(1 - y * y);
  const r = 30 + random() * 40;
  starPos[i * 3] = flat * Math.cos(angle) * r;
  starPos[i * 3 + 1] = y * r;
  starPos[i * 3 + 2] = flat * Math.sin(angle) * r;
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({
  color: 0x93a4c2,
  size: 1.5,
  sizeAttenuation: false,
  transparent: true,
  opacity: 0.7,
  depthWrite: false,
});
starMat.fog = false;
scene.add(new THREE.Points(starGeo, starMat));

// Scroll scrubs the flow. One tween of duration 1 so progress maps to the whole track.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

renderer.setAnimationLoop(() => {
  const p = move.progress;
  flowMat.uniforms.uProgress.value = p;
  const lon = ORBIT_FROM.lon + (ORBIT_TO.lon - ORBIT_FROM.lon) * p;
  const radius = ORBIT_FROM.radius + (ORBIT_TO.radius - ORBIT_FROM.radius) * p;
  const height = ORBIT_FROM.height + (ORBIT_TO.height - ORBIT_FROM.height) * p;
  camera.position.set(Math.cos(lon) * radius, height, Math.sin(lon) * radius);
  camera.lookAt(0, 0.15, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  flowMat.uniforms.uPx.value = renderer.getPixelRatio();
});
