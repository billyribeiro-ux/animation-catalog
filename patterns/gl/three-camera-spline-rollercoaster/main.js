/**
 * First-person camera on a closed Catmull-Rom spline.
 *
 * The camera sits just above the rail tube and is oriented along the curve tangent, so the
 * ride follows the track exactly. Banking is derived from the curve's own curvature: the
 * difference of the tangents just ahead and just behind gives a turn vector, its component
 * along the track's right axis is rolled into the camera's up vector, and the roll eases so
 * the bank swings in and out of turns instead of snapping.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_POINTS = [
  [0, 6, 22], [10, 2.6, 15], [13.5, 8, 3], [9, 3.2, -9], [15.5, 9.5, -18],
  [5.5, 5.5, -24.5], [-6.5, 10.5, -20], [-12.5, 4, -9.5], [-8.5, 8.5, 0.5],
  [-14, 3.2, 10.5], [-7.5, 6.8, 18],
];
const LAP_SECONDS = 17; // one full circuit
const FOV = 76;
const RIDE_HEIGHT = 0.55; // camera sits this far above the rail, along the banked up vector
const BANK_GAIN = 4.6; // radians of bank per unit of sampled curvature
const BANK_MAX = 0.9; // clamp so hairpins never roll past vertical-ish
const BANK_EASE = 2.6; // how fast the bank swings in (per second)
const SPEED_GAIN = 11; // display multiplier so the readout reads like a real coaster
const RING_COUNT = 8;
const SLEEPER_COUNT = 300;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const speedEl = document.querySelector('[data-speed]');
const lapEl = document.querySelector('[data-lap]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#0a1024', 0.014);

const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 400);

// Dusk gradient dome behind everything.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(180, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float h = clamp(normalize(vDir).y, 0.0, 1.0);
        vec3 col = mix(vec3(0.19, 0.13, 0.19), vec3(0.028, 0.052, 0.12), pow(h, 0.75));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })
);
scene.add(sky);

const curve = new THREE.CatmullRomCurve3(
  TRACK_POINTS.map((p) => new THREE.Vector3(...p)),
  true,
  'centripetal'
);
curve.arcLengthDivisions = 600;
const trackLength = curve.getLength();

// The rail itself, plus sleepers instanced along it.
const rail = new THREE.Mesh(
  new THREE.TubeGeometry(curve, 420, 0.22, 10, true),
  new THREE.MeshStandardMaterial({ color: '#4a566b', roughness: 0.4, metalness: 0.6 })
);
scene.add(rail);

const sleepers = new THREE.InstancedMesh(
  new THREE.BoxGeometry(1.6, 0.09, 0.34),
  new THREE.MeshStandardMaterial({ color: '#2c3542', roughness: 0.7, metalness: 0.3 }),
  SLEEPER_COUNT
);
const dummy = new THREE.Object3D();
const scratch = new THREE.Vector3();
for (let i = 0; i < SLEEPER_COUNT; i++) {
  const s = i / SLEEPER_COUNT;
  curve.getPointAt(s, dummy.position);
  curve.getTangentAt(s, scratch);
  dummy.lookAt(dummy.position.clone().add(scratch));
  dummy.updateMatrix();
  sleepers.setMatrixAt(i, dummy.matrix);
}
scene.add(sleepers);

// Glowing gates the camera passes through.
const ringMaterial = new THREE.MeshStandardMaterial({
  color: '#0c2a33',
  emissive: '#5fd8ff',
  emissiveIntensity: 2.2,
  roughness: 0.4,
});
for (let i = 0; i < RING_COUNT; i++) {
  const s = (i / RING_COUNT + 0.06) % 1;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.09, 8, 44), ringMaterial);
  curve.getPointAt(s, ring.position);
  curve.getTangentAt(s, scratch);
  ring.lookAt(ring.position.clone().add(scratch));
  scene.add(ring);
}

// Stalagmite spires below the circuit, and stars above.
let seed = 23;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const spireMaterial = new THREE.MeshStandardMaterial({ color: '#1a2338', roughness: 0.9 });
for (let i = 0; i < 16; i++) {
  const angle = random() * Math.PI * 2;
  const distance = 26 + random() * 24;
  const height = 8 + random() * 16;
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6 + random() * 1.6, height, 6), spireMaterial);
  spire.position.set(Math.cos(angle) * distance, -8 + height / 2, Math.sin(angle) * distance);
  scene.add(spire);
}

const starCount = 2400;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
  const theta = random() * Math.PI * 2;
  const y = 0.08 + random() * 0.92;
  const radius = 130 + random() * 40;
  const horizontal = Math.sqrt(1 - y * y);
  starPositions[i * 3] = Math.cos(theta) * horizontal * radius;
  starPositions[i * 3 + 1] = y * radius;
  starPositions[i * 3 + 2] = Math.sin(theta) * horizontal * radius;
}
const starGeometry = new THREE.BufferGeometry();
starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
scene.add(
  new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      color: '#9fb4d8',
      size: 1.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    })
  )
);

scene.add(new THREE.HemisphereLight('#3d4f7c', '#141018', 1.0));
scene.add(new THREE.DirectionalLight('#bcd0ff', 1.2).translateX(20).translateY(30).translateZ(10));
const glow = new THREE.PointLight('#ff9d5c', 60, 70, 2);
glow.position.set(0, 4, 0);
scene.add(glow);

// Ride state.
const pos = new THREE.Vector3();
const ahead = new THREE.Vector3();
const behind = new THREE.Vector3();
const tangent = new THREE.Vector3();
const turnVec = new THREE.Vector3();
const right = new THREE.Vector3();
const upVec = new THREE.Vector3();
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const lookTarget = new THREE.Vector3();
let bank = 0;
let lastMs = 0;

const arcSpeed = trackLength / LAP_SECONDS;

renderer.setAnimationLoop((ms) => {
  const dt = lastMs ? Math.min(0.05, (ms - lastMs) / 1000) : 0.016;
  lastMs = ms;
  const s = ((ms / 1000) / LAP_SECONDS) % 1;

  curve.getPointAt(s, pos);
  curve.getPointAt((s + 0.006) % 1, ahead);
  curve.getPointAt((s - 0.006 + 1) % 1, behind);
  tangent.copy(ahead).sub(behind).normalize();
  turnVec.copy(ahead).sub(pos).normalize().sub(behind.clone().sub(pos).normalize());

  right.crossVectors(tangent, WORLD_UP).normalize();
  const bankTarget = THREE.MathUtils.clamp(-turnVec.dot(right) * BANK_GAIN, -BANK_MAX, BANK_MAX);
  bank += (bankTarget - bank) * Math.min(1, dt * BANK_EASE);

  upVec.copy(WORLD_UP).applyAxisAngle(tangent, bank);
  camera.position.copy(pos).addScaledVector(upVec, RIDE_HEIGHT);
  camera.up.copy(upVec);
  lookTarget.copy(pos).addScaledVector(tangent, 3);
  camera.lookAt(lookTarget);

  const kmh = Math.round(arcSpeed * (1.15 - tangent.y * 1.35) * SPEED_GAIN);
  speedEl.textContent = String(kmh);
  lapEl.textContent = String(Math.round(s * 100)).padStart(2, '0') + '%';
  fill.style.transform = 'scaleX(' + s.toFixed(4) + ')';

  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
