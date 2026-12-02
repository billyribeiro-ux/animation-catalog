/**
 * Long dramatic shadows. One scroll-scrubbed timeline drives a plain progress value; the
 * render loop turns that progress into the sun's altitude and compass bearing, so the hard
 * shadows of the monoliths stretch from roughly twice their height to roughly eight times it
 * while the key reddens, the hemisphere dims and the sky dome deepens toward a last ember.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.2; // seconds the sun lags behind the scroll
const ELEV_START = 30; // sun altitude in degrees at the top of the page
const ELEV_END = 7; // sun altitude in degrees at the bottom
const AZ_START = -34; // sun compass bearing in degrees at the top
const AZ_END = -16; // sun compass bearing in degrees at the bottom
const SUN_DISTANCE = 60; // how far the directional light sits from its target
const SKY_ZENITH = '#1c2338';
const SKY_HORIZON = '#c4693c';
const SUN_GLOW = '#ffd9ae';
// ---------------------------------------------------------------------------------------------

const DEG = Math.PI / 180;
const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-caption]')];
const readout = document.querySelector('[data-readout]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY_HORIZON);
scene.fog = new THREE.FogExp2(SKY_HORIZON, 0.0085);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);

const sand = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x77573f, roughness: 1, metalness: 0 })
);
sand.receiveShadow = true;
scene.add(sand);

const rockMaterial = new THREE.MeshStandardMaterial({ color: 0x2a201a, roughness: 0.85, metalness: 0.05 });
const MONOLITHS = [
  [-7.5, 5.2, -12, 1.6],
  [-2.5, 6.4, -14.5, 2.1],
  [2.8, 4.4, -11, 1.4],
  [7.2, 5.6, -13.5, 1.8],
  [-11.5, 3.6, -9, 1.2],
  [11.5, 4.2, -10, 1.4],
  [0.2, 3.2, -8, 1],
];
for (const [x, height, z, width] of MONOLITHS) {
  const stone = new THREE.Mesh(new THREE.BoxGeometry(width, height, width * 0.72), rockMaterial);
  stone.position.set(x, height / 2, z);
  stone.rotation.y = ((x * 13) % 7) * 0.09;
  stone.castShadow = true;
  stone.receiveShadow = true;
  scene.add(stone);
}
for (const [x, size, z] of [[-4.8, 0.7, -3.5], [4.2, 0.5, -2], [9, 0.9, -4.5], [-9.5, 0.6, -2.5]]) {
  const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(size, 0), rockMaterial);
  rock.position.set(x, size * 0.55, z);
  rock.rotation.set(x * 2, z * 2, 0);
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
}

// Low sun. The shadow camera is wide, because at seven degrees a six-metre monolith throws a
// shadow nearly fifty metres long and the frustum has to hold all of it.
const sun = new THREE.DirectionalLight(0xffb877, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -58;
sun.shadow.camera.right = 58;
sun.shadow.camera.top = 58;
sun.shadow.camera.bottom = -58;
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 180;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.03;
sun.target.position.set(0, 0, -8);
scene.add(sun, sun.target);

const hemi = new THREE.HemisphereLight(0x3d4a6b, 0x2a1a12, 0.5);
scene.add(hemi);

// Sky dome. It is a raw shader written in display colours, and its horizon tone equals the
// fog tone, so the ground fades into the sky with no seam.
const displayColor = (hex) => new THREE.Color(hex).convertLinearToSRGB();
const skyUniforms = {
  uZenith: { value: displayColor(SKY_ZENITH) },
  uHorizon: { value: displayColor(SKY_HORIZON) },
  uSun: { value: displayColor(SUN_GLOW) },
  uSunDir: { value: new THREE.Vector3(0, 0.3, -1) },
  uGlow: { value: 0.5 },
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(180, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDirection;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uSun;
      uniform vec3 uSunDir;
      uniform float uGlow;
      void main() {
        vec3 dir = normalize(vDirection);
        float up = clamp(dir.y, 0.0, 1.0);
        vec3 colour = mix(uHorizon, uZenith, pow(up, 0.58));
        float alignment = max(dot(dir, normalize(uSunDir)), 0.0);
        colour += uSun * (pow(alignment, 110.0) * 1.35 + pow(alignment, 6.0) * uGlow);
        gl_FragColor = vec4(colour, 1.0);
      }
    `,
  })
);
scene.add(sky);

// Progress lives on a plain object so ScrollTrigger can scrub it like any other value.
const move = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      readout.textContent = `${Math.round(ELEV_START + (ELEV_END - ELEV_START) * self.progress)}°`;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(move, { progress: 1, ease: 'none', duration: 1 }, 0);

const sunColorHigh = new THREE.Color('#ffb877');
const sunColorLow = new THREE.Color('#ff5e2c');
const sunDirection = new THREE.Vector3();

// Caption windows on the same 0-1 progress scale the camera already uses.
const captionWindows = [
  { show: [-1, 0.02], hide: [0.26, 0.34] },
  { show: [0.38, 0.48], hide: [0.62, 0.7] },
  { show: [0.74, 0.84], hide: [9, 10] },
];
const ramp = (p, a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));

renderer.setAnimationLoop(() => {
  const p = move.progress;
  const elevation = (ELEV_START + (ELEV_END - ELEV_START) * p) * DEG;
  const azimuth = (AZ_START + (AZ_END - AZ_START) * p) * DEG;
  sunDirection.set(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth)
  );
  sun.position.copy(sunDirection).multiplyScalar(SUN_DISTANCE).add(sun.target.position);
  sun.color.lerpColors(sunColorHigh, sunColorLow, p);
  sun.intensity = 3.1 - 0.9 * p;
  hemi.intensity = 0.5 - 0.22 * p;
  skyUniforms.uSunDir.value.copy(sunDirection);
  skyUniforms.uGlow.value = 0.5 + 0.45 * p;

  camera.position.set(0, 2.6 + 0.5 * p, 11.5 - 2.5 * p);
  camera.lookAt(0, 2.2, -9);

  captions.forEach((caption, index) => {
    const [inA, inB] = captionWindows[index].show;
    const [outA, outB] = captionWindows[index].hide;
    const alpha = ramp(p, inA, inB) * (1 - ramp(p, outA, outB));
    caption.style.opacity = alpha.toFixed(3);
    caption.style.visibility = alpha > 0.001 ? 'visible' : 'hidden';
  });

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
