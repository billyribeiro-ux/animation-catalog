/**
 * Additive logarithmic spiral galaxy rendered as a custom Three.js Points cloud with
 * differential rotation in the vertex shader, warm core luminosity, and cool blue spiral arms.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const STAR_COUNT = 22000; // total additive star and dust-glow particles
const ARMS = 3; // number of logarithmic spiral arms
const GALAXY_RADIUS = 8.4; // outer disk radius in world units
const SPIRAL_TWIST = 2.65; // logarithmic winding tightness
const ARM_SPREAD = 0.42; // angular dispersion around each arm centerline
const ROTATION_SPEED = 0.58; // differential orbital rate in radians per second
const CORE_COLOR = '#fff3d6'; // incandescent bulge tint
const MID_COLOR = '#ff8b66'; // warm rose-amber transitional disk tint
const OUTER_COLOR = '#4d8bff'; // cool blue-violet outer spiral arms
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const starsOut = document.querySelector('[data-stars]');
const epochOut = document.querySelector('[data-epoch]');
starsOut.textContent = STAR_COUNT.toLocaleString('en-US');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#03040a');

const camera = new THREE.PerspectiveCamera(
  46,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  80
);
camera.position.set(-1.6, 5.8, 10.6);
camera.lookAt(0.45, -0.35, 0);

// Deterministic PRNG + Box-Muller Gaussian for natural galactic density profiles.
let seed = 4219;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const gauss = () => {
  const u = Math.max(1e-6, rand());
  const v = rand();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
};

const positions = new Float32Array(STAR_COUNT * 3);
const colors = new Float32Array(STAR_COUNT * 3);
const sizes = new Float32Array(STAR_COUNT);
const phases = new Float32Array(STAR_COUNT);
const speeds = new Float32Array(STAR_COUNT);

const cCore = new THREE.Color(CORE_COLOR);
const cMid = new THREE.Color(MID_COLOR);
const cOuter = new THREE.Color(OUTER_COLOR);
const cViolet = new THREE.Color('#8a5cff');
const tmpColor = new THREE.Color();

for (let i = 0; i < STAR_COUNT; i++) {
  const isBulge = i < STAR_COUNT * 0.14;
  const isNebula = !isBulge && i < STAR_COUNT * 0.24;

  let r;
  let angle;
  let y;

  if (isBulge) {
    r = Math.pow(rand(), 1.8) * 1.95;
    angle = rand() * Math.PI * 2;
    y = gauss() * 0.42 * Math.exp(-r * 0.65);
  } else {
    const u = rand();
    r = 0.25 + Math.pow(u, 1.48) * (GALAXY_RADIUS - 0.25);
    const armIdx = i % ARMS;
    const armAngle = (armIdx / ARMS) * Math.PI * 2;
    const logSpiral = SPIRAL_TWIST * Math.log(1.0 + r * 1.55);
    const scatter = gauss() * ARM_SPREAD * (0.45 + (r / GALAXY_RADIUS) * 1.05);
    angle = armAngle + logSpiral + scatter;
    y = gauss() * (0.14 + 0.32 * Math.exp(-r * 0.42));
  }

  positions[i * 3] = Math.cos(angle) * r;
  positions[i * 3 + 1] = y;
  positions[i * 3 + 2] = Math.sin(angle) * r;

  const t = Math.min(1, r / GALAXY_RADIUS);
  if (t < 0.34) {
    tmpColor.copy(cCore).lerp(cMid, t / 0.34);
  } else {
    tmpColor.copy(cMid).lerp(cOuter, (t - 0.34) / 0.66);
  }
  if (!isBulge && rand() < 0.24) {
    tmpColor.lerp(cViolet, 0.38);
  }
  const brightness = isNebula ? 0.28 : 0.72 + rand() * 0.52;
  colors[i * 3] = tmpColor.r * brightness;
  colors[i * 3 + 1] = tmpColor.g * brightness;
  colors[i * 3 + 2] = tmpColor.b * brightness;

  if (isNebula) {
    sizes[i] = 28.0 + rand() * 36.0;
  } else if (isBulge) {
    sizes[i] = 5.5 + rand() * 11.0;
  } else {
    sizes[i] = 3.2 + Math.pow(rand(), 3.2) * 15.0;
  }

  phases[i] = rand() * Math.PI * 2;
  // Differential rotation: inner stars swing noticeably faster than outer disk stars.
  speeds[i] = ROTATION_SPEED / (0.55 + r * 0.24);
}

const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

const galaxyUniforms = {
  uTime: { value: 0 },
  uPixelRatio: { value: renderer.getPixelRatio() },
};

const galaxyMaterial = new THREE.ShaderMaterial({
  uniforms: galaxyUniforms,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aPhase;
    attribute float aSpeed;

    uniform float uTime;
    uniform float uPixelRatio;

    varying vec3 vColor;
    varying float vSoft;
    varying float vTwinkle;

    void main() {
      float theta = -uTime * aSpeed;
      float cs = cos(theta);
      float sn = sin(theta);
      vec3 pos = vec3(
        position.x * cs - position.z * sn,
        position.y,
        position.x * sn + position.z * cs
      );

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      float dist = max(1.0, -mvPosition.z);
      gl_PointSize = clamp((aSize * uPixelRatio * 10.5) / dist, 1.4, 72.0);

      vColor = aColor;
      vSoft = smoothstep(14.0, 26.0, aSize);
      vTwinkle = 0.78 + 0.22 * sin(uTime * 3.4 + aPhase);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    varying float vSoft;
    varying float vTwinkle;

    void main() {
      vec2 p = gl_PointCoord - 0.5;
      float d2 = dot(p, p);
      if (d2 > 0.25) discard;

      float starCore = exp(-d2 * 44.0) + 0.34 * exp(-d2 * 10.0);
      float nebulaCloud = exp(-d2 * 9.5) * 0.26;
      float alpha = mix(starCore * vTwinkle, nebulaCloud, vSoft);

      gl_FragColor = vec4(vColor * alpha, alpha);
    }
  `,
});

const galaxyGroup = new THREE.Group();
galaxyGroup.position.set(0.85, 0.25, 0);
galaxyGroup.rotation.z = -0.22;
galaxyGroup.add(new THREE.Points(geometry, galaxyMaterial));

// Luminous galactic core halo billboard for unmistakable central brilliance.
const coreHalo = new THREE.Mesh(
  new THREE.PlaneGeometry(5.6, 5.6),
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvCenter = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        mvCenter.xy += position.xy;
        gl_Position = projectionMatrix * mvCenter;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d2 = dot(p, p);
        float pulse = 0.94 + 0.06 * sin(uTime * 2.1);
        float core = exp(-d2 * 14.0) * 0.95 + exp(-d2 * 3.2) * 0.38;
        vec3 col = mix(vec3(1.0, 0.56, 0.34), vec3(1.0, 0.96, 0.86), exp(-d2 * 8.0));
        gl_FragColor = vec4(col * core * pulse, core);
      }
    `,
  })
);
galaxyGroup.add(coreHalo);
scene.add(galaxyGroup);

// Faint deep-space background starfield for parallax depth.
const bgCount = 1200;
const bgPos = new Float32Array(bgCount * 3);
for (let i = 0; i < bgCount; i++) {
  const th = rand() * Math.PI * 2;
  const ph = Math.acos(2 * rand() - 1);
  const rad = 26 + rand() * 18;
  bgPos[i * 3] = rad * Math.sin(ph) * Math.cos(th);
  bgPos[i * 3 + 1] = rad * Math.cos(ph);
  bgPos[i * 3 + 2] = rad * Math.sin(ph) * Math.sin(th);
}
const bgGeom = new THREE.BufferGeometry();
bgGeom.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
scene.add(
  new THREE.Points(
    bgGeom,
    new THREE.PointsMaterial({ color: 0x7a8bb8, size: 0.09, transparent: true, opacity: 0.55 })
  )
);

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
  ptrY = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.05;
  smY += (ptrY - smY) * 0.05;

  galaxyUniforms.uTime.value = elapsed;
  coreHalo.material.uniforms.uTime.value = elapsed;

  // Gentle orbital drift of the camera reinforces the 3D disk tilt.
  const camAngle = elapsed * 0.18 + smX * 0.25;
  camera.position.x = -1.6 + Math.sin(camAngle) * 1.4;
  camera.position.y = 5.6 + Math.cos(elapsed * 0.22) * 0.55 - smY * 0.7;
  camera.position.z = 10.6 + Math.cos(camAngle) * 0.9;
  camera.lookAt(0.45, -0.35, 0);

  epochOut.textContent = `${(elapsed * 14.8).toFixed(1).padStart(5, '0')} Myr`;

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  galaxyUniforms.uPixelRatio.value = renderer.getPixelRatio();
});
