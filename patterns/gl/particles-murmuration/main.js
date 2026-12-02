/**
 * Starling murmuration. Twelve thousand agents integrate a simple steering rule on the CPU:
 * a swirling wind field plus attraction to a roaming anchor, with flight speed clamped to a
 * narrow band. Positions and headings stream into a point cloud whose fragment shader draws
 * each bird as a short dash aligned to its velocity, so the flock reads as one moving mass.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 12000; // starlings in the flock
const FLOW = 1.6; // strength of the swirling wind field that deforms the flock
const PULL = 0.85; // how hard each bird chases the roaming anchor
const SPEED_MIN = 2.2; // slowest flight speed; keeps the mass alive
const SPEED_MAX = 4.8; // fastest flight speed; keeps the edges crisp
const ANCHOR_RATE = 1; // how quickly the flock's core wanders across the sky
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const birdsEl = document.querySelector('[data-birds]');
const speedEl = document.querySelector('[data-speed]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#171021');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 3.6, 16.5);

// Dusk sky: one big gradient quad far behind everything, with a warm band at the horizon.
const sky = new THREE.Mesh(
  new THREE.PlaneGeometry(460, 260),
  new THREE.ShaderMaterial({
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vec3 top = vec3(0.06, 0.045, 0.1);
        vec3 mid = vec3(0.23, 0.12, 0.21);
        vec3 low = vec3(0.37, 0.18, 0.17);
        vec3 col = mix(low, mid, smoothstep(0.14, 0.52, vUv.y));
        col = mix(col, top, smoothstep(0.48, 0.95, vUv.y));
        float glow = pow(max(0.0, 1.0 - abs(vUv.x - 0.5) * 1.7), 2.0) * exp(-abs(vUv.y - 0.3) * 5.5);
        col += vec3(0.5, 0.24, 0.08) * glow * 0.85;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
sky.position.set(0, 32, -110);
scene.add(sky);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(560, 240), new THREE.MeshBasicMaterial({ color: 0x0d0913 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

function glowTexture(rgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb}, 0.85)`);
  grad.addColorStop(0.4, `rgba(${rgb}, 0.28)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('245, 233, 212'), transparent: true, opacity: 0.85, depthWrite: false }));
moon.position.set(-30, 40, -105);
moon.scale.setScalar(26);
scene.add(moon);

// The flock: positions and velocities live in typed arrays; the shader only reads them.
const positions = new Float32Array(COUNT * 3);
const headings = new Float32Array(COUNT * 3);
const sizes = new Float32Array(COUNT);
let seed = 19;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => (random() + random() + random() + random() - 2) * 0.75;
for (let i = 0; i < COUNT; i++) {
  positions[i * 3] = gauss() * 2.6;
  positions[i * 3 + 1] = 5 + gauss() * 1.4;
  positions[i * 3 + 2] = gauss() * 2.6;
  const angle = random() * Math.PI * 2;
  headings[i * 3] = Math.cos(angle) * 3.2;
  headings[i * 3 + 1] = (random() - 0.5) * 1.4;
  headings[i * 3 + 2] = Math.sin(angle) * 3.2;
  sizes[i] = 0.1 + random() * 0.08;
}
const geometry = new THREE.BufferGeometry();
const positionAttr = new THREE.BufferAttribute(positions, 3);
const headingAttr = new THREE.BufferAttribute(headings, 3);
geometry.setAttribute('position', positionAttr);
geometry.setAttribute('aHeading', headingAttr);
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

const material = new THREE.ShaderMaterial({
  uniforms: { uPixel: { value: 1 }, uColor: { value: new THREE.Color('#161020') } },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute vec3 aHeading;
    attribute float aSize;
    uniform float uPixel;
    varying float vAngle;
    varying float vShade;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vec4 clip = projectionMatrix * mv;
      vec4 ahead = projectionMatrix * modelViewMatrix * vec4(position + aHeading, 1.0);
      vec2 dir = ahead.xy / ahead.w - clip.xy / clip.w;
      vAngle = atan(dir.y, dir.x);
      vShade = clamp(0.5 + aHeading.y * 0.16, 0.28, 1.0);
      gl_PointSize = clamp(aSize * uPixel / -mv.z, 1.3, 6.0);
      gl_Position = clip;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying float vAngle;
    varying float vShade;
    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float c = cos(vAngle);
      float s = sin(vAngle);
      p = mat2(c, s, -s, c) * p;
      float d = length(vec2(p.x / 0.52, p.y / 0.15));
      float a = smoothstep(1.0, 0.45, d) * 0.95;
      gl_FragColor = vec4(uColor * vShade, a);
    }
  `,
});
const flock = new THREE.Points(geometry, material);
flock.frustumCulled = false;
scene.add(flock);

// Steering: wind field + anchor pull, speed clamped. Integrated in wall-clock sub-steps so a
// slow render loop (software WebGL) still moves the flock at the right pace.
function integrate(dt, t) {
  const ax = Math.sin(t * 0.31 * ANCHOR_RATE) * 7.5;
  const ay = 5 + Math.sin(t * 0.47 * ANCHOR_RATE) * 1.9;
  const az = Math.cos(t * 0.23 * ANCHOR_RATE) * 4.5;
  for (let i = 0; i < COUNT; i++) {
    const ix = i * 3;
    const iy = ix + 1;
    const iz = ix + 2;
    const px = positions[ix];
    const py = positions[iy];
    const pz = positions[iz];
    const fx = Math.sin(py * 0.55 + t * 0.7) + 0.5 * Math.sin(pz * 0.8 - t * 0.4);
    const fy = Math.sin(pz * 0.6 + t * 0.5) + 0.5 * Math.sin(px * 0.7 + t * 0.6);
    const fz = Math.sin(px * 0.5 - t * 0.6) + 0.5 * Math.sin(py * 0.7 + t * 0.3);
    let vx = headings[ix] + (fx * FLOW + (ax - px) * PULL) * dt;
    let vy = headings[iy] + (fy * FLOW + (ay - py) * PULL) * dt;
    let vz = headings[iz] + (fz * FLOW + (az - pz) * PULL) * dt;
    if (py < 1.4) vy += 5 * dt;
    const speed = Math.sqrt(vx * vx + vy * vy + vz * vz) || 0.001;
    const wanted = speed < SPEED_MIN ? SPEED_MIN : speed > SPEED_MAX ? SPEED_MAX : speed;
    const k = wanted / speed;
    vx *= k;
    vy *= k;
    vz *= k;
    headings[ix] = vx;
    headings[iy] = vy;
    headings[iz] = vz;
    positions[ix] = px + vx * dt;
    positions[iy] = py + vy * dt;
    positions[iz] = pz + vz * dt;
  }
}

birdsEl.textContent = COUNT.toLocaleString('en-US');
let lastReadout = 0;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  const steps = Math.max(1, Math.min(3, Math.round(dt / 0.02)));
  const sdt = dt / steps;
  for (let s = 0; s < steps; s++) integrate(sdt, t - (steps - 1 - s) * sdt);
  positionAttr.needsUpdate = true;
  headingAttr.needsUpdate = true;
  if (now - lastReadout > 280) {
    lastReadout = now;
    const sq = headings[0] * headings[0] + headings[1] * headings[1] + headings[2] * headings[2];
    speedEl.textContent = `${Math.sqrt(sq).toFixed(1)} m/s`;
  }
  camera.position.x = Math.sin(t * 0.07) * 0.9;
  camera.position.y = 3.6 + Math.sin(t * 0.11) * 0.25;
  camera.lookAt(0, 4.7, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  material.uniforms.uPixel.value = renderer.domElement.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
