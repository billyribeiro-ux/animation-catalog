/**
 * Solar prominence loop field. The photosphere is a fbm-granulated shader sphere with limb
 * darkening and a chromosphere rim. Ten bezier "field line" tubes are anchored to the limb;
 * each one pulses, streams plasma and periodically erupts (a sharp pow-sine flare) on its own
 * clock. A billboard corona with rotating streaks and a faint starfield finish the frame.
 * Everything runs off one clock, so the page loops forever without state.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SUN_RADIUS = 5;
const LOOP_COUNT = 12; // anchored plasma loops along the limb
const PULSE_RANGE = [0.5, 1.05]; // rad/s breathing rate per loop
const FLOW_SPEED = 1.6; // streak flow multiplier along a loop
const ERUPT_PERIOD = [3.5, 8]; // seconds between eruptions of one loop
const SPIN = 0.012; // solar rotation, rad/s; slow enough to keep loops on the visible limb
const STAR_COUNT = 1500;
// ---------------------------------------------------------------------------------------------

const TAU = Math.PI * 2;
const stage = document.querySelector('[data-stage]');
const clockEl = document.querySelector('[data-clock]');
const flareEl = document.querySelector('[data-flare]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#060302');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);

const NOISE_GLSL = /* glsl */ `
  float hashf(vec3 p) {
    p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hashf(i), hashf(i + vec3(1.0, 0.0, 0.0)), f.x),
          mix(hashf(i + vec3(0.0, 1.0, 0.0)), hashf(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
      mix(mix(hashf(i + vec3(0.0, 0.0, 1.0)), hashf(i + vec3(1.0, 0.0, 1.0)), f.x),
          mix(hashf(i + vec3(0.0, 1.0, 1.0)), hashf(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
      f.z);
  }
  float fbm3(vec3 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      s += a * vnoise(p);
      p = p * 2.03 + 17.3;
      a *= 0.5;
    }
    return s;
  }
`;

// The sun: granulated photosphere, limb darkening, chromosphere rim.
const sunMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec3 vNormalW;
    varying vec3 vPosW;
    varying vec3 vPosO;
    void main() {
      vPosO = position;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vPosW = wp.xyz;
      vNormalW = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec3 vNormalW;
    varying vec3 vPosW;
    varying vec3 vPosO;
    ${NOISE_GLSL}
    void main() {
      vec3 n = normalize(vNormalW);
      vec3 view = normalize(cameraPosition - vPosW);
      float mu = clamp(dot(n, view), 0.0, 1.0);
      float gran = fbm3(vPosO * 0.85 + vec3(0.0, uTime * 0.03, uTime * 0.011));
      float cells = fbm3(vPosO * 3.3 - vec3(uTime * 0.05, 0.0, 0.0));
      float m = gran * 0.72 + cells * 0.28;
      vec3 col = mix(vec3(0.32, 0.05, 0.005), vec3(1.0, 0.45, 0.06), smoothstep(0.24, 0.6, m));
      col = mix(col, vec3(1.0, 0.86, 0.55), smoothstep(0.6, 0.8, m));
      col *= 0.5 + 0.62 * pow(mu, 0.55);
      col += vec3(1.0, 0.35, 0.08) * pow(1.0 - mu, 2.2) * 0.9;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const sunGroup = new THREE.Group();
const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_RADIUS, 72, 48), sunMaterial);
sunGroup.add(sun);
scene.add(sunGroup);

// Corona: camera-facing billboard with a rotating streak field. Depth-tested against the sun
// so only the halo outside the silhouette survives.
const coronaMaterial = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec2 p = (vUv - 0.5) * 2.0;
      float d = length(p);
      float ang = atan(p.y, p.x);
      float rays = pow(max(0.0, sin(ang * 6.0 + uTime * 0.16 + sin(ang * 3.0 + uTime * 0.07) * 2.2)), 5.0);
      float glow = exp(-d * 2.3);
      float a = glow * 0.42 + rays * exp(-d * 1.7) * 0.4;
      vec3 col = mix(vec3(1.0, 0.5, 0.12), vec3(1.0, 0.82, 0.55), glow);
      gl_FragColor = vec4(col * a, a);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const corona = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), coronaMaterial);
corona.renderOrder = -1;
scene.add(corona);

// Prominence loops: quadratic beziers over the limb, drawn as additive tubes.
const timedMaterials = [sunMaterial, coronaMaterial];
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const sphToVec = (lat, lon, r) =>
  new THREE.Vector3(
    Math.cos(lat) * Math.sin(lon) * r,
    Math.sin(lat) * r,
    Math.cos(lat) * Math.cos(lon) * r
  );

for (let i = 0; i < LOOP_COUNT; i++) {
  const lat = -0.72 + (1.44 * i) / (LOOP_COUNT - 1) + (rnd() - 0.5) * 0.18;
  const lon = (rnd() - 0.5) * 2.0;
  const anchorA = sphToVec(lat, lon, SUN_RADIUS * 1.005);
  // Footprints sit apart along the same latitude circle, so each loop reads as a classic
  // side-on arch: two feet on the limb, apex pushed radially out.
  const span = 0.45 + rnd() * 0.55;
  const anchorB = sphToVec(lat, lon + span, SUN_RADIUS * 1.005);
  const mid = anchorA.clone().add(anchorB).multiplyScalar(0.5);
  const height = 0.9 + rnd() * 1.7;
  const ctrl = mid.normalize().multiplyScalar(SUN_RADIUS + height);
  const curve = new THREE.QuadraticBezierCurve3(anchorA.clone(), ctrl, anchorB.clone());
  const period = ERUPT_PERIOD[0] + rnd() * (ERUPT_PERIOD[1] - ERUPT_PERIOD[0]);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpeed: { value: PULSE_RANGE[0] + rnd() * (PULSE_RANGE[1] - PULSE_RANGE[0]) },
      uPhase: { value: rnd() * TAU },
      uErupt: { value: TAU / period },
      uFlow: { value: FLOW_SPEED },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeed;
      uniform float uPhase;
      uniform float uErupt;
      uniform float uFlow;
      varying vec2 vUv;
      void main() {
        float pulse = 0.55 + 0.45 * sin(uTime * uSpeed + uPhase);
        float flare = pow(max(0.0, sin(uTime * uErupt + uPhase * 3.1)), 22.0) * 1.6;
        float foot = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
        float stream = 0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * uFlow * (1.0 + uSpeed) + uPhase * 9.0);
        float body = sin(vUv.y * 3.14159265);
        float a = foot * (pulse * 0.6 + flare) * (0.45 + 0.55 * stream) * body * 1.15;
        vec3 col = mix(vec3(1.0, 0.62, 0.3), vec3(1.0, 0.3, 0.38), vUv.y);
        col += vec3(1.0, 0.55, 0.15) * flare * 0.5;
        gl_FragColor = vec4(col * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 40, 0.1 + rnd() * 0.08, 5, false),
    material
  );
  timedMaterials.push(material);
  sunGroup.add(tube);
}

// Starfield.
{
  const positions = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 70 + rnd() * 50;
    const theta = rnd() * TAU;
    const phi = Math.acos(rnd() * 2 - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const stars = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
    new THREE.PointsMaterial({
      size: 1.5,
      sizeAttenuation: false,
      color: 0xfff3e2,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    })
  );
  scene.add(stars);
}

const cameraBase = new THREE.Vector3(1.4, 0.6, 16.8);
const lookAt = new THREE.Vector3(-2.4, 0.3, 0);

renderer.render(scene, camera); // one synchronous frame so the first capture is never blank

const FLARE_CLASSES = ['B2.1', 'C1.7', 'C4.2', 'M1.1', 'B9.8', 'C3.0'];

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  for (const material of timedMaterials) material.uniforms.uTime.value = t;
  sunGroup.rotation.y = t * SPIN;
  corona.quaternion.copy(camera.quaternion);
  camera.position.set(
    cameraBase.x + Math.sin(t * 0.05) * 0.5,
    cameraBase.y + Math.sin(t * 0.041) * 0.3,
    cameraBase.z
  );
  camera.lookAt(lookAt);
  renderer.render(scene, camera);

  const total = t;
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(Math.floor(total % 60)).padStart(2, '0');
  const ds = String(Math.floor((total * 10) % 10));
  clockEl.textContent = `T+${mm}:${ss}.${ds}`;
  flareEl.textContent = FLARE_CLASSES[Math.floor(total / 2.5) % FLARE_CLASSES.length];
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
