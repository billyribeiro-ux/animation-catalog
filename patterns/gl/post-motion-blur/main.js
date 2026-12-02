/**
 * Velocity-style motion blur. Rings and debris stream toward the camera through a night
 * tunnel while a post pass smears the finished frame radially from the vanishing point.
 * The tunnel speed pulses between cruise and peak; the smear length follows a smoothed
 * copy of that speed, so it lags behind like a shutter responding to acceleration, and
 * slow moments resolve back to a crisp frame.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// --- Tunables ---------------------------------------------------------------------------------
const SPEED_MIN = 7; // cruising speed of the tunnel
const SPEED_MAX = 36; // peak speed at the crest of the pulse
const PULSE = 0.55; // radians per second of the speed pulse
const BLUR_STRENGTH = 0.22; // longest smear, as a fraction of the screen radius
const BLUR_LAG = 3.5; // how fast the blur follows speed, per second
const RINGS = 16;
const RING_GAP = 4.2;
const DEBRIS = 140;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const speedReadout = document.querySelector('[data-speed]');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#050914');
scene.fog = new THREE.FogExp2('#050914', 0.05);

const camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 120);
camera.position.set(0, 0.4, 6);
camera.lookAt(0, 0.4, -12);

// The tunnel: alternating cyan and amber rings, plus a cloud of thin debris streaks.
const ringGeo = new THREE.TorusGeometry(3.4, 0.07, 8, 64);
const rings = [];
for (let index = 0; index < RINGS; index++) {
  const ring = new THREE.Mesh(
    ringGeo,
    new THREE.MeshBasicMaterial({ color: index % 2 === 0 ? 0x56e8ff : 0xff7a3d })
  );
  ring.position.z = -index * RING_GAP;
  scene.add(ring);
  rings.push(ring);
}
const TUNNEL_LEN = RINGS * RING_GAP;

const debrisGeo = new THREE.BoxGeometry(0.08, 0.08, 2.4);
const debrisMesh = new THREE.InstancedMesh(
  debrisGeo,
  new THREE.MeshBasicMaterial({ color: 0x9fd8ff }),
  DEBRIS
);
const dummy = new THREE.Object3D();
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const debris = [];
for (let index = 0; index < DEBRIS; index++) {
  const angle = random() * Math.PI * 2;
  const radius = 0.9 + random() * 2.6;
  debris.push({
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    z: -random() * TUNNEL_LEN,
    factor: 1 + random() * 0.2,
  });
}
scene.add(debrisMesh);

// Radial zoom blur: symmetric taps along the ray from the screen centre.
const VelocityBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAmount: { value: 0 },
    uStrength: { value: BLUR_STRENGTH },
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
    uniform float uAmount;
    uniform float uStrength;
    varying vec2 vUv;
    void main() {
      vec2 dir = (vUv - 0.5) * uAmount * uStrength;
      vec4 sum = texture2D(tDiffuse, vUv);
      for (int i = 1; i <= 6; i++) {
        float t = float(i) / 6.0;
        sum += texture2D(tDiffuse, vUv + dir * t);
        sum += texture2D(tDiffuse, vUv - dir * t);
      }
      gl_FragColor = sum / 13.0;
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const blurPass = new ShaderPass(VelocityBlurShader);
composer.addPass(blurPass);
composer.addPass(new OutputPass());

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

let blur = 0.5; // start mid-pulse so the first frame already carries motion
let last = null;

renderer.setAnimationLoop((time) => {
  const t = time / 1000;
  const dt = last === null ? 0.016 : Math.min(0.05, t - last);
  last = t;

  // Speed pulses; the blur follows a smoothed copy so it lags like a shutter.
  const pulse = 0.5 + 0.5 * Math.sin(t * PULSE + 2.6);
  const speed = SPEED_MIN + (SPEED_MAX - SPEED_MIN) * pulse * pulse;
  blur += (speed / SPEED_MAX - blur) * (1 - Math.exp(-dt * BLUR_LAG));
  blurPass.uniforms.uAmount.value = blur;
  speedReadout.textContent = `${String(Math.round(speed)).padStart(2, '0')} u/s`;

  const travel = speed * dt;
  rings.forEach((ring) => {
    ring.position.z += travel;
    if (ring.position.z > 8) ring.position.z -= TUNNEL_LEN;
    ring.rotation.z += dt * 0.4;
  });
  for (let index = 0; index < DEBRIS; index++) {
    const streak = debris[index];
    streak.z += travel * streak.factor;
    if (streak.z > 8) streak.z -= TUNNEL_LEN;
    dummy.position.set(streak.x, streak.y, streak.z);
    dummy.updateMatrix();
    debrisMesh.setMatrixAt(index, dummy.matrix);
  }
  debrisMesh.instanceMatrix.needsUpdate = true;

  composer.render();
});
