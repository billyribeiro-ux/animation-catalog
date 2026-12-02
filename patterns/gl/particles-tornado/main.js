/**
 * Dust tornado. Twenty thousand tracers each climb the funnel once: radius opens with height,
 * angular speed falls as the column widens, the axis sways and wanders so the funnel writhes,
 * and the top dissolves into the cloud base. A dust skirt drags around the base. Positions are
 * solved in the vertex shader from the wall clock, so the storm never stutters on slow frames.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRACERS = 20000; // particles in the storm
const RISE = 5.2; // seconds for a tracer to climb ground to cloud base
const FUNNEL_H = 8.6; // funnel height, ground to cloud base
const BASE_R = 0.5; // funnel radius at the ground
const TOP_R = 4.3; // funnel radius at the cloud base
const SPIN = 5.4; // angular speed scale at the ground
const SWAY = 1.1; // how far the axis leans and wanders
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#11171a');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(4.6, 2.3, 14);

const plain = new THREE.Mesh(new THREE.CircleGeometry(120, 48), new THREE.MeshBasicMaterial({ color: 0x141008 }));
plain.rotation.x = -Math.PI / 2;
scene.add(plain);

// Cloud base: heavy dark sprites the funnel dissolves into.
function glowTexture(rgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb}, 0.9)`);
  grad.addColorStop(0.45, `rgba(${rgb}, 0.35)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const cloudMap = glowTexture('26, 32, 36');
[[-10, 11.5, -18, 34], [6, 12.5, -22, 42], [18, 10.5, -16, 30]].forEach(([x, y, z, s]) => {
  const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudMap, transparent: true, opacity: 0.85, depthWrite: false }));
  cloud.position.set(x, y, z);
  cloud.scale.setScalar(s);
  scene.add(cloud);
});

const uTime = { value: 0 };
const uPixel = { value: 1 };

// `position.x` carries each tracer's base angle; the flag in aData switches funnel to skirt.
const positions = new Float32Array(TRACERS * 3);
const data = new Float32Array(TRACERS * 4);
let seed = 57;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < TRACERS; i++) {
  const dust = random() < 0.12;
  positions[i * 3] = random() * Math.PI * 2;
  positions[i * 3 + 1] = 0;
  positions[i * 3 + 2] = 0;
  data[i * 4] = random();
  data[i * 4 + 1] = dust ? 0.12 + random() * 0.09 : 0.07 + random() * 0.06;
  data[i * 4 + 2] = dust ? 1 : 0;
  data[i * 4 + 3] = random();
}
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aData', new THREE.BufferAttribute(data, 4));

const material = new THREE.ShaderMaterial({
  uniforms: { uTime, uPixel },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPixel;
    attribute vec4 aData; // phase, size, dust flag, radius jitter
    varying vec3 vColor;
    varying float vFade;
    const float RISE = ${RISE.toFixed(2)};
    const float FUNNEL_H = ${FUNNEL_H.toFixed(2)};
    const float BASE_R = ${BASE_R.toFixed(2)};
    const float TOP_R = ${TOP_R.toFixed(2)};
    const float SPIN = ${SPIN.toFixed(2)};
    const float SWAY = ${SWAY.toFixed(2)};
    void main() {
      float dust = aData.z;
      float u = fract(uTime / RISE + aData.x);
      float y = u * FUNNEL_H;
      float rad = mix(BASE_R, TOP_R, pow(u, 1.45)) * (1.0 + aData.w * 0.16);
      float swayX = (sin(uTime * 0.5) * SWAY + sin(y * 0.5 - uTime * 1.15) * SWAY * 0.6) * (0.18 + 0.82 * u);
      float swayZ = (cos(uTime * 0.42) * SWAY * 0.9 + cos(y * 0.44 - uTime * 0.9) * SWAY * 0.5) * (0.18 + 0.82 * u);
      float ang = position.x - uTime * SPIN * (1.7 - u * 0.9);
      rad += sin(ang * 3.0 + uTime * 1.7) * 0.07;
      vec3 funnel = vec3(cos(ang) * rad + swayX, y, sin(ang) * rad + swayZ);
      float skirtR = 2.0 + aData.w * 4.6;
      float skirtA = position.x * 18.85 + uTime * 0.3;
      vec3 skirt = vec3(cos(skirtA) * skirtR, aData.w * 0.7, sin(skirtA) * skirtR);
      vec3 p = mix(funnel, skirt, dust);
      float cloud = smoothstep(0.82, 1.0, u);
      float coreN = max(0.0, 1.0 - rad / (TOP_R + 0.6));
      vec3 warm = mix(vec3(0.6, 0.38, 0.18), vec3(1.0, 0.8, 0.52), coreN * coreN);
      vColor = mix(warm, vec3(0.4, 0.28, 0.15), dust) * mix(1.0, 0.5, cloud);
      vFade = mix((1.0 - cloud * 0.75) * smoothstep(0.0, 0.05, u), 0.3, dust);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(aData.y * uPixel / -mv.z, 1.1, 14.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vFade;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float a = exp(-dot(uv, uv) * 9.0) * vFade;
      gl_FragColor = vec4(vColor, a);
    }
  `,
});
const storm = new THREE.Points(geometry, material);
storm.frustumCulled = false;
scene.add(storm);

let last = performance.now();
function frame(now) {
  uTime.value = now / 1000;
  const t = uTime.value;
  camera.position.x = 4.6 + Math.sin(t * 0.05) * 0.8;
  camera.position.y = 2.3 + Math.sin(t * 0.08) * 0.15;
  camera.lookAt(0.8, 3.6, 0);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  uPixel.value = renderer.domElement.clientHeight / (2 * Math.tan((camera.fov * Math.PI) / 360));
}
window.addEventListener('resize', resize);
resize();
requestAnimationFrame(frame);
