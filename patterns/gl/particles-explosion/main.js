/**
 * Explosion burst on a fixed fuse. Every fragment's position is a pure function of the time
 * since the last detonation: an outward impulse slowed by drag, then gravity, with the colour
 * cooling from white to ember red. Embers rise instead of falling. A ground shockwave ring, a
 * flash sprite and a pulsing point light are keyed off the same clock, so the burst loops
 * forever and any captured instant shows a designed stage of it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PERIOD = 1.9; // seconds between detonations
const DRAG = 3.4; // how quickly the shell fragments shed speed; higher = tighter ball
const SHELLS = 12000; // bright break-up fragments
const EMBERS = 6000; // slow sparks that rise and cool
const MOTES = 2400; // ambient harbour dust, always on screen
const BURST_Y = 8.5; // burst altitude
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0c12');

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 3.4, 16);

// Harbour: dark water that catches the flash, a silhouette skyline behind the burst.
const water = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 180),
  new THREE.MeshStandardMaterial({ color: 0x0a111c, roughness: 0.3, metalness: 0.6 })
);
water.rotation.x = -Math.PI / 2;
water.position.z = -30;
scene.add(water);
const silhouette = new THREE.MeshBasicMaterial({ color: 0x07080c });
[[-34, 6.4, -38, 6], [-24, 4.2, -42, 5], [-15, 8, -40, 7], [-5, 5.2, -44, 6], [4, 6.8, -41, 6], [14, 4.4, -43, 7], [24, 6, -39, 5], [33, 4.8, -41, 6]].forEach(([x, h, z, w]) => {
  const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), silhouette);
  block.position.set(x, h / 2, z);
  scene.add(block);
});
scene.add(new THREE.HemisphereLight(0x24303f, 0x05070b, 0.65));
const burstLight = new THREE.PointLight(0xffb36a, 6, 90, 2);
burstLight.position.set(0, BURST_Y, -12);
scene.add(burstLight);

function glowTexture(rgb) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, `rgba(${rgb}, 1)`);
  grad.addColorStop(0.35, `rgba(${rgb}, 0.32)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const uTime = { value: 0 };
const uPixel = { value: 1 };

// Shells and embers share one draw call; the `kind` flag switches gravity for buoyancy.
const TOTAL = SHELLS + EMBERS;
const dirs = new Float32Array(TOTAL * 3);
const data = new Float32Array(TOTAL * 4);
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
for (let i = 0; i < TOTAL; i++) {
  const ember = i >= SHELLS;
  const th = random() * Math.PI * 2;
  const cp = 2 * random() - 1;
  const sp = Math.sqrt(Math.max(0, 1 - cp * cp));
  dirs[i * 3] = Math.cos(th) * sp;
  dirs[i * 3 + 1] = cp * 0.8 + 0.2;
  dirs[i * 3 + 2] = Math.sin(th) * sp;
  data[i * 4] = ember ? DRAG * (0.5 + random() * 0.9) : DRAG * (5.2 + random() * 3.4);
  data[i * 4 + 1] = ember ? 0.05 + random() * 0.05 : 0.09 + random() * 0.07;
  data[i * 4 + 2] = ember ? 1 : 0;
  data[i * 4 + 3] = random();
}
const burstGeometry = new THREE.BufferGeometry();
burstGeometry.setAttribute('position', new THREE.BufferAttribute(dirs, 3));
burstGeometry.setAttribute('aData', new THREE.BufferAttribute(data, 4));
const burstMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime, uPixel },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPixel;
    attribute vec4 aData; // speed, size, kind (0 shell, 1 ember), seed
    varying vec3 vColor;
    varying float vFade;
    const float PERIOD = ${PERIOD.toFixed(2)};
    const float DRAG = ${DRAG.toFixed(2)};
    void main() {
      float bt = mod(uTime, PERIOD);
      float r = aData.x * (1.0 - exp(-DRAG * bt)) / DRAG;
      vec3 p = normalize(position) * r;
      p.y += aData.z * (2.2 * bt - 0.75 * bt * bt) - (1.0 - aData.z) * 1.15 * bt * bt;
      float shellFade = (1.0 - smoothstep(0.4, 1.45, bt)) * smoothstep(0.0, 0.06, bt);
      float emberFade = (1.0 - smoothstep(0.85, 1.8, bt)) * smoothstep(0.0, 0.12, bt);
      vFade = mix(shellFade, emberFade, aData.z);
      vec3 shellCol = mix(vec3(1.0, 0.96, 0.85), vec3(1.0, 0.45, 0.12), clamp(bt * 1.35, 0.0, 1.0));
      vColor = mix(shellCol, vec3(1.0, 0.55, 0.18), aData.z) + vec3(1.0, 0.9, 0.7) * exp(-bt * 8.0);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(aData.y * (1.0 + bt * 0.5) * uPixel / -mv.z, 1.0, 22.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vFade;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float a = exp(-dot(uv, uv) * 12.0) * vFade;
      gl_FragColor = vec4(vColor, a);
    }
  `,
});
const burst = new THREE.Points(burstGeometry, burstMaterial);
burst.position.set(0, BURST_Y, -12);
burst.frustumCulled = false;
scene.add(burst);

// Ambient dust, so no frame is ever empty between bursts.
const motePositions = new Float32Array(MOTES * 3);
const moteData = new Float32Array(MOTES * 4);
for (let i = 0; i < MOTES; i++) {
  motePositions[i * 3] = (random() * 2 - 1) * 24;
  motePositions[i * 3 + 1] = random() * 15;
  motePositions[i * 3 + 2] = -28 + random() * 34;
  moteData[i * 4] = random();
  moteData[i * 4 + 1] = 0.05 + random() * 0.04;
}
const moteGeometry = new THREE.BufferGeometry();
moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
moteGeometry.setAttribute('aData', new THREE.BufferAttribute(moteData, 4));
const moteMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime, uPixel, uColor: { value: new THREE.Color(0x2c3540) } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime;
    uniform float uPixel;
    attribute vec4 aData;
    varying float vFade;
    void main() {
      vec3 p = position + vec3(sin(uTime * 0.22 + aData.x * 6.28) * 0.8, sin(uTime * 0.14 + aData.x * 9.4) * 0.5, cos(uTime * 0.18 + aData.x * 4.2) * 0.8);
      vFade = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * 0.7 + aData.x * 12.0));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = clamp(aData.y * uPixel / -mv.z, 1.0, 6.0);
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying float vFade;
    void main() {
      vec2 uv = gl_PointCoord - 0.5;
      float a = exp(-dot(uv, uv) * 12.0) * vFade * 0.5;
      gl_FragColor = vec4(uColor, a);
    }
  `,
});
const motes = new THREE.Points(moteGeometry, moteMaterial);
motes.frustumCulled = false;
scene.add(motes);

// Flash, lingering core and the ground shockwave ring, all keyed off the same fuse clock.
const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255, 244, 224'), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false }));
flash.position.copy(burst.position);
scene.add(flash);
const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('255, 170, 90'), blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false }));
core.position.copy(burst.position);
core.scale.setScalar(7);
scene.add(core);
const shock = new THREE.Mesh(
  new THREE.RingGeometry(0.96, 1, 72),
  new THREE.MeshBasicMaterial({ color: 0xffc488, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
);
shock.rotation.x = -Math.PI / 2;
shock.position.set(0, 0.05, -12);
scene.add(shock);

let last = performance.now();
function frame(now) {
  uTime.value = now / 1000;
  const t = uTime.value;
  const bt = t % PERIOD;
  const pulse = Math.exp(-bt * 8);
  flash.material.opacity = Math.min(1, 1.5 * pulse);
  flash.scale.setScalar(4 + 24 * pulse);
  core.material.opacity = 0.08 + 0.5 * Math.exp(-bt * 2.4);
  shock.material.opacity = 0.5 * Math.exp(-bt * 2.7);
  shock.scale.setScalar(1 + 30 * (1 - Math.exp(-bt * 2.1)));
  burstLight.intensity = 6 + 150 * pulse;
  camera.position.x = Math.sin(t * 0.06) * 1.1;
  camera.lookAt(0, 6.2, -10);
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
