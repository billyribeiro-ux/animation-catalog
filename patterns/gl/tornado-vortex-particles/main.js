/**
 * Particle tornado. Every position is a pure function of the clock: funnel motes spin
 * fastest near the ground, rise and widen with height, and the whole axis wanders over the
 * plain. A separate debris cloud orbits flat and fast at the base, a wide soft dust collar
 * hugs the ground, and a dark cloud base caps the column at thirty metres. No physics
 * integration — each frame is evaluated from uTime, so it loops and seeks cleanly.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FUNNEL_COUNT = 16000; // motes in the funnel
const DEBRIS_COUNT = 2600; // chunks in the ground ring
const COLLAR_COUNT = 1500; // wide dust collar at the base
const CLOUD_COUNT = 900; // parent cloud base
const HEIGHT = 30; // funnel height
const BASE_RADIUS = 0.5; // funnel radius at the ground
const TOP_RADIUS = 4.4; // funnel radius at the cloud
const SPIN_BASE = 2.2; // rad/s of tangential velocity at the base
const RISE_RATE = 0.085; // fraction of the funnel climbed per second
const SWAY = 5.0; // how far the axis wanders at the top
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const vtEl = document.querySelector('[data-vt]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x565149, 0.008);
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 300);

// Storm sky: gradient dome under a darker collar of cloud.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(160, 24, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.1, 1.0);
        vec3 col = mix(vec3(0.44, 0.42, 0.37), vec3(0.22, 0.23, 0.25), smoothstep(-0.05, 0.65, h));
        col = mix(col, vec3(0.17, 0.17, 0.18), smoothstep(0.3, 0.95, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(sky);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(340, 340),
  new THREE.MeshStandardMaterial({ color: 0x57503f, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
scene.add(ground);
scene.add(new THREE.HemisphereLight(0x8a8474, 0x35312a, 0.95));
const sun = new THREE.DirectionalLight(0xcabb9a, 0.5);
sun.position.set(-14, 10, 6);
scene.add(sun);

let seed = 4141;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

// Builds one Points cloud: pos is only there to give the draw count a position attribute;
// aSeed and aWob carry everything the vertex shader needs.
function makeCloud(count, vertexShader, fragmentShader, fillSeeds) {
  const pos = new Float32Array(count * 3);
  const aSeed = new Float32Array(count * 4);
  const aWob = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) fillSeeds(aSeed, aWob, i);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 4));
  geo.setAttribute('aWob', new THREE.BufferAttribute(aWob, 4));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader,
    fragmentShader,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  return mat;
}

const baseSeeds = (aSeed, aWob, i) => {
  aSeed[i * 4 + 0] = rnd();
  aSeed[i * 4 + 1] = rnd();
  aSeed[i * 4 + 2] = 0.8 + rnd() * 1.8;
  aSeed[i * 4 + 3] = rnd();
  aWob[i * 4 + 0] = rnd() * 6.28;
  aWob[i * 4 + 1] = rnd();
  aWob[i * 4 + 2] = rnd() * 6.28;
  aWob[i * 4 + 3] = 0.5 + rnd() * 0.5;
};

// Funnel: spin fastest at the ground, rise and widen with height, axis wanders.
const funnelMat = makeCloud(
  FUNNEL_COUNT,
  /* glsl */ `
    attribute vec4 aSeed;
    attribute vec4 aWob;
    uniform float uTime;
    varying float vA;
    varying float vShade;
    void main() {
      float rise = fract(aSeed.y + uTime * (${RISE_RATE.toFixed(4)} + 0.05 * aSeed.w));
      float spin = (1.9 - 1.15 * rise) * (${SPIN_BASE.toFixed(2)} + aSeed.w * 0.9);
      float ang = aSeed.x * 6.2831 + uTime * spin + aWob.z;
      float radius = mix(${BASE_RADIUS.toFixed(2)}, ${TOP_RADIUS.toFixed(2)}, pow(rise, 1.45));
      radius *= 1.0 + 0.2 * sin(ang * 3.0 + uTime * 2.2 + rise * 9.0) + 0.12 * sin(uTime * 3.1 + aWob.x);
      float swayA = sin(uTime * 0.5 + rise * 2.4) * ${SWAY.toFixed(1)} * rise;
      float swayB = cos(uTime * 0.37 + rise * 1.8) * ${SWAY.toFixed(1)} * 0.64 * rise;
      vec3 p = vec3(cos(ang) * radius + swayA, rise * ${HEIGHT.toFixed(1)}, sin(ang) * radius + swayB);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = -mv.z;
      gl_PointSize = min(aSeed.z * (210.0 / max(dist, 4.0)), 12.0);
      vA = aWob.w * smoothstep(0.0, 0.05, rise) * smoothstep(1.0, 0.82, rise);
      vShade = rise;
      gl_Position = projectionMatrix * mv;
    }
  `,
  /* glsl */ `
    varying float vA;
    varying float vShade;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = exp(-d * d * 4.0) * vA * 0.62;
      if (a < 0.005) discard;
      vec3 col = mix(vec3(0.4, 0.38, 0.35), vec3(0.58, 0.58, 0.61), vShade);
      gl_FragColor = vec4(col, a);
    }
  `,
  baseSeeds
);

// Debris ring: flat, fast orbit, chunks hopping off the ground.
const debrisMat = makeCloud(
  DEBRIS_COUNT,
  /* glsl */ `
    attribute vec4 aSeed;
    attribute vec4 aWob;
    uniform float uTime;
    varying float vA;
    void main() {
      float orb = aSeed.x * 6.2831 + uTime * (1.6 + aSeed.w * 1.2);
      float r = mix(2.5, 11.0, fract(aSeed.y)) + sin(uTime * 0.7 + aSeed.y * 20.0) * 0.6;
      float y = 0.25 + abs(sin(uTime * (1.2 + aSeed.w * 1.4) + aSeed.y * 40.0)) * (0.4 + aSeed.w * 1.4);
      vec3 p = vec3(cos(orb) * r, y, sin(orb) * r);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = -mv.z;
      gl_PointSize = min(aSeed.z * (240.0 / max(dist, 4.0)), 9.0);
      vA = aWob.w;
      gl_Position = projectionMatrix * mv;
    }
  `,
  /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = exp(-d * d * 5.0) * vA * 0.85;
      if (a < 0.005) discard;
      gl_FragColor = vec4(vec3(0.33, 0.27, 0.21), a);
    }
  `,
  (aSeed, aWob, i) => {
    baseSeeds(aSeed, aWob, i);
    aWob[i * 4 + 3] = 0.6 + rnd() * 0.4;
  }
);

// Dust collar: wide, very soft, slow — the skirt the funnel drags across the plain.
const collarMat = makeCloud(
  COLLAR_COUNT,
  /* glsl */ `
    attribute vec4 aSeed;
    attribute vec4 aWob;
    uniform float uTime;
    varying float vA;
    void main() {
      float orb = aSeed.x * 6.2831 + uTime * 0.5;
      float r = mix(2.0, 13.0, fract(aSeed.y));
      vec3 p = vec3(cos(orb) * r, 0.05 + fract(aSeed.y * 7.3) * 0.9, sin(orb) * r);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = -mv.z;
      gl_PointSize = min(aSeed.z * (340.0 / max(dist, 4.0)), 42.0);
      vA = aWob.w;
      gl_Position = projectionMatrix * mv;
    }
  `,
  /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = exp(-d * d * 3.0) * vA;
      if (a < 0.005) discard;
      gl_FragColor = vec4(vec3(0.42, 0.37, 0.29), a);
    }
  `,
  (aSeed, aWob, i) => {
    baseSeeds(aSeed, aWob, i);
    aWob[i * 4 + 3] = 0.04 + rnd() * 0.08;
  }
);

// Cloud base: broad dark cap the funnel hangs from.
const cloudMat = makeCloud(
  CLOUD_COUNT,
  /* glsl */ `
    attribute vec4 aSeed;
    attribute vec4 aWob;
    uniform float uTime;
    varying float vA;
    void main() {
      float orb = aSeed.x * 6.2831 + uTime * 0.06;
      float r = pow(fract(aSeed.y), 0.6) * 16.0;
      vec3 p = vec3(cos(orb) * r, 22.5 + fract(aSeed.y * 5.1) * 4.5, sin(orb) * r);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float dist = -mv.z;
      gl_PointSize = min(aSeed.z * (300.0 / max(dist, 4.0)), 60.0);
      vA = aWob.w;
      gl_Position = projectionMatrix * mv;
    }
  `,
  /* glsl */ `
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = exp(-d * d * 3.5) * vA * 0.26;
      if (a < 0.005) discard;
      gl_FragColor = vec4(vec3(0.18, 0.18, 0.2), a);
    }
  `,
  (aSeed, aWob, i) => {
    baseSeeds(aSeed, aWob, i);
    aWob[i * 4 + 3] = 0.16 + rnd() * 0.14;
  }
);

const materials = [funnelMat, debrisMat, collarMat, cloudMat];

function frame(now) {
  const t = now / 1000;
  for (const m of materials) m.uniforms.uTime.value = t;
  const az = 0.4 + t * 0.03;
  camera.position.set(Math.sin(az) * 22, 8.5 + Math.sin(t * 0.12) * 0.9, Math.cos(az) * 22);
  camera.lookAt(0, 10.5, 0);
  vtEl.textContent = `${Math.round(62 + 12 * Math.sin(t * 0.21))} m/s`;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

materials.forEach((m) => (m.uniforms.uTime.value = 0.001));
renderer.render(scene, camera); // first frame synchronously
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
