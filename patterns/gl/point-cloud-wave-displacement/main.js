/**
 * Point cloud wave displacement.
 *
 * 40,000 points sit on a flat grid; the vertex shader heaves them along y with four layered
 * sine waves (two travelling diagonals, a cross swell and a radial ripple from the centre).
 * Elevation drives both the point colour — an ink → terracotta → cream ramp — and the sprite
 * size, while distance from the camera fades far points into the ground. All motion is GPU
 * side; the CPU only advances time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID = 200; // points per side → GRID * GRID = 40,000 points
const EXTENT = 19; // world units the grid spans
const WAVE_HEIGHT = 1.45; // metres-ish of vertical travel
const RIPPLE = 0.55; // strength of the radial ripple from the centre
const POINT_SIZE = 2.4; // sprite size in pixels at reference depth
const COLORS = {
  trough: '#1e2430',
  mid: '#c96a3e',
  crest: '#f2e5cf',
};
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const timeOut = document.querySelector('[data-time]');
const crestOut = document.querySelector('[data-crest]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0c0d10');
scene.fog = new THREE.Fog('#0c0d10', 14, 30);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);
camera.position.set(0, 6.2, 12.5);

const geometry = new THREE.BufferGeometry();
const count = GRID * GRID;
const positions = new Float32Array(count * 3);
const randoms = new Float32Array(count);
let seed = 91;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
let index = 0;
for (let ix = 0; ix < GRID; ix++) {
  for (let iz = 0; iz < GRID; iz++) {
    positions[index * 3] = (ix / (GRID - 1) - 0.5) * EXTENT;
    positions[index * 3 + 1] = 0;
    positions[index * 3 + 2] = (iz / (GRID - 1) - 0.5) * EXTENT;
    randoms[index] = rnd();
    index++;
  }
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));

const material = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uHeight: { value: WAVE_HEIGHT },
    uRipple: { value: RIPPLE },
    uSize: { value: POINT_SIZE * renderer.getPixelRatio() },
    uTrough: { value: new THREE.Color(COLORS.trough) },
    uMid: { value: new THREE.Color(COLORS.mid) },
    uCrest: { value: new THREE.Color(COLORS.crest) },
  },
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uHeight;
    uniform float uRipple;
    uniform float uSize;
    uniform vec3 uTrough;
    uniform vec3 uMid;
    uniform vec3 uCrest;

    attribute float aRandom;

    varying vec3 vColor;
    varying float vFade;

    // Four layered sine waves: two travelling diagonals, a cross swell, a radial ripple.
    float wave(vec2 p, float t) {
      float w1 = sin(p.x * 0.52 + t * 1.05);
      float w2 = sin(p.y * 0.78 - t * 0.82 + p.x * 0.24);
      float w3 = sin((p.x * 0.42 + p.y * 0.58) + t * 0.62);
      float dist = length(p);
      float w4 = sin(dist * 1.15 - t * 1.75) * exp(-dist * 0.1) * uRipple;
      return (w1 * 0.36 + w2 * 0.3 + w3 * 0.34 + w4);
    }

    void main() {
      vec3 p = position;
      float w = wave(p.xz, uTime);
      w *= 0.92 + aRandom * 0.16; // slight per-point phase scatter keeps the surface grainy
      p.y = w * uHeight;

      // Elevation → colour ramp: ink troughs, terracotta mid, cream crests.
      float k = clamp((w + 1.35) / 2.7, 0.0, 1.0);
      vColor = k < 0.5 ? mix(uTrough, uMid, k * 2.0) : mix(uMid, uCrest, (k - 0.5) * 2.0);

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vFade = smoothstep(26.0, 9.0, -mv.z);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uSize * (8.5 / -mv.z), 1.0, 6.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec3 vColor;
    varying float vFade;

    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float alpha = smoothstep(0.5, 0.3, d) * mix(0.25, 1.0, vFade);
      gl_FragColor = vec4(vColor * mix(0.3, 1.0, vFade), alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
});

const cloud = new THREE.Points(geometry, material);
scene.add(cloud);

const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  material.uniforms.uTime.value = t;

  camera.position.x = Math.sin(t * 0.06) * 2.6;
  camera.position.y = 6.2 + Math.sin(t * 0.045) * 0.5;
  camera.lookAt(0, 0.4, 0);

  timeOut.textContent = `${t.toFixed(1)}s`;
  crestOut.textContent = `+${(WAVE_HEIGHT * (0.36 + 0.3 + RIPPLE)).toFixed(2)}`;

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uSize.value = POINT_SIZE * renderer.getPixelRatio();
});
