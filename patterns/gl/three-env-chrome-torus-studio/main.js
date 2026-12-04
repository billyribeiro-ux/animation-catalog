/**
 * Studio-lit chrome torus reflecting procedural softbox light panels.
 *
 * Instead of loading an external HDR file, a dedicated virtual studio scene populated with
 * six bright HDR softbox panels (warm champagne key, cool ice-blue rim, overhead ceiling bank,
 * and bounce cards) is prefiltered into a crisp PMREM environment map. Rotating both the
 * torus sculpture and `scene.environmentRotation` sweeps clean architectural light-panel
 * reflections across the specular chrome curvature.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CHROME_ROUGHNESS = 0.035; // mirror polish of the outer chrome torus
const ENV_INTENSITY = 1.38; // brightness multiplier for the procedural softbox IBL
const ENV_ROTATION_SPEED = 0.42; // radians per second that the softbox rig orbits around the torus
const TORUS_SPIN_SPEED = 0.48; // radians per second of sculptural torus tumble
const SOFTBOX_SIGMA = 0.012; // PMREM prefilter blur radius (smaller = crisper panel edges)
const WARMUP_TIME = 0.7; // starting offset so frame 0 opens at a balanced 3/4 angle
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const yawEl = document.querySelector('[data-yaw]');

const initW = Math.max(1, stage.clientWidth || window.innerWidth);
const initH = Math.max(1, stage.clientHeight || window.innerHeight);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(initW, initH);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(36, initW / initH, 0.1, 100);
camera.position.set(0, 0.35, 8.2);
camera.lookAt(0.45, 0.0, 0);

// Build procedural studio softbox environment and bake with PMREMGenerator
function buildSoftboxEnvironment() {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x06070a);

  // Dark matte studio enclosure so dark reflection bands contrast sharply with white softboxes
  const room = new THREE.Mesh(
    new THREE.BoxGeometry(30, 22, 30),
    new THREE.MeshBasicMaterial({ color: 0x090b10, side: THREE.BackSide })
  );
  studio.add(room);

  const addSoftbox = (w, h, pos, lookAt, rgb) => {
    const col = new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]);
    // Softbox bright diffuser face
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    panel.position.set(...pos);
    panel.lookAt(...lookAt);
    studio.add(panel);

    // Subtle dark studio grid frame around the softbox for architectural reflection edges
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.5, h + 0.5),
      new THREE.MeshBasicMaterial({ color: 0x050608, side: THREE.DoubleSide })
    );
    frame.position.copy(panel.position).addScaledVector(
      new THREE.Vector3(...lookAt).sub(panel.position).normalize(),
      -0.08
    );
    frame.lookAt(...lookAt);
    studio.add(frame);
  };

  // 1. Overhead studio ceiling bank
  addSoftbox(14, 4.2, [0, 9.5, 1.0], [0, 0, 0], [4.2, 4.25, 4.5]);
  // 2. Tall warm champagne key softbox on left
  addSoftbox(4.8, 11.5, [-10.5, 1.8, 5.2], [0, 0, 0], [3.9, 3.35, 2.65]);
  // 3. Tall cool ice-cyan rim softbox on right
  addSoftbox(4.6, 11.0, [10.5, 2.2, -3.5], [0, 0, 0], [2.2, 3.25, 4.6]);
  // 4. Crisp white frontal strip kicker
  addSoftbox(11.0, 1.8, [1.5, 5.2, 10.5], [0, 0, 0], [3.5, 3.6, 3.8]);
  // 5. Rear horizontal accent strip
  addSoftbox(13.0, 2.4, [-2.0, -2.5, -10.5], [0, 0, 0], [2.8, 3.0, 3.4]);
  // 6. Soft low bounce reflector card beneath
  addSoftbox(12.0, 5.5, [0, -8.5, 4.0], [0, 0, 0], [1.1, 1.2, 1.45]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(studio, SOFTBOX_SIGMA);
  pmrem.dispose();
  return envRT.texture;
}

scene.environment = buildSoftboxEnvironment();
scene.environmentIntensity = ENV_INTENSITY;

// Seamless tone-mapped studio cyclorama dome (zero horizon seam)
const backdropMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uTop: { value: new THREE.Color(0x0c0f16) },
    uCenter: { value: new THREE.Color(0x1b202b) },
    uBottom: { value: new THREE.Color(0x07080b) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uTop;
    uniform vec3 uCenter;
    uniform vec3 uBottom;
    varying vec3 vDir;
    void main() {
      float h = vDir.y;
      vec3 col = mix(uBottom, uCenter, smoothstep(-0.55, 0.08, h));
      col = mix(col, uTop, smoothstep(0.08, 0.72, h));
      float glow = exp(-length(vDir.xy - vec2(0.12, 0.04)) * 2.6) * 0.14;
      gl_FragColor = vec4(col + vec3(0.11, 0.13, 0.18) * glow, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(38, 28, 20), backdropMat));

// Subtle physical studio overhead softbox bar framing the deep background
const bgSoftbox = new THREE.Mesh(
  new THREE.PlaneGeometry(7.2, 0.18),
  new THREE.MeshBasicMaterial({ color: 0x6f7d99, transparent: true, opacity: 0.42 })
);
bgSoftbox.position.set(1.1, 3.55, -5.5);
scene.add(bgSoftbox);

// Hero chrome torus + precision inner gimbal ring
const sculpture = new THREE.Group();
sculpture.position.set(0.95, 0.05, 0);
scene.add(sculpture);

const chromeMat = new THREE.MeshPhysicalMaterial({
  color: 0xf4f6fa,
  metalness: 1.0,
  roughness: CHROME_ROUGHNESS,
  clearcoat: 0.35,
  clearcoatRoughness: 0.03,
  envMapIntensity: 1.0,
});

const brushedChromeMat = new THREE.MeshStandardMaterial({
  color: 0xd8dfe9,
  metalness: 1.0,
  roughness: 0.16,
  envMapIntensity: 0.95,
});

// Sculptural thick torus with subtle chamfered equatorial accent collars
const heroTorus = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.64, 56, 120), chromeMat);
sculpture.add(heroTorus);

const innerGimbal = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.09, 28, 84), brushedChromeMat);
sculpture.add(innerGimbal);

// Floating machined satellite chrome spheres orbiting near the torus
const orbGeo = new THREE.SphereGeometry(0.24, 32, 24);
const orbA = new THREE.Mesh(orbGeo, chromeMat);
const orbB = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 18), chromeMat);
sculpture.add(orbA, orbB);

// Soft radial shadow pool beneath the hovering chrome sculpture
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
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
      float d = length(vUv * 2.0 - 1.0);
      float a = smoothstep(1.0, 0.0, d);
      gl_FragColor = vec4(0.01, 0.012, 0.02, a * a * 0.52);
    }
  `,
});
const shadowPool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), shadowMat);
shadowPool.rotation.x = -Math.PI / 2;
shadowPool.position.set(0.95, -2.65, 0);
scene.add(shadowPool);

const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
window.addEventListener('pointermove', (e) => {
  pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
  pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();

function renderAt(elapsed) {
  const t = elapsed + WARMUP_TIME;
  pointer.x += (pointer.tx - pointer.x) * 0.07;
  pointer.y += (pointer.ty - pointer.y) * 0.07;

  // Sweep procedural softbox reflections around the chrome torus
  const envYaw = t * ENV_ROTATION_SPEED;
  scene.environmentRotation.y = envYaw;
  scene.environmentRotation.z = Math.sin(t * 0.28) * 0.16;

  // Tumble the hero torus so curved softbox highlights glide dramatically across frames
  heroTorus.rotation.x = 0.42 + Math.sin(t * TORUS_SPIN_SPEED * 0.85) * 0.62;
  heroTorus.rotation.y = t * TORUS_SPIN_SPEED;
  heroTorus.rotation.z = Math.cos(t * TORUS_SPIN_SPEED * 0.6) * 0.25;

  innerGimbal.rotation.x = -t * 0.72 + 0.6;
  innerGimbal.rotation.y = -t * 0.54;

  orbA.position.set(Math.cos(t * 0.9) * 2.68, Math.sin(t * 1.15) * 0.95, Math.sin(t * 0.9) * 1.65);
  orbB.position.set(Math.cos(t * 0.9 + 3.1) * 2.45, Math.cos(t * 1.05) * 1.05, Math.sin(t * 0.9 + 3.1) * 1.55);

  sculpture.position.y = 0.08 + Math.sin(t * 1.2) * 0.12;
  camera.position.x = pointer.x * 0.75;
  camera.position.y = 0.35 - pointer.y * 0.45;
  camera.lookAt(0.45, 0.0, 0);

  const deg = ((Math.round((envYaw * 180) / Math.PI) % 360) + 360) % 360;
  yawEl.textContent = `${String(deg).padStart(3, '0')}\u00b0`;

  renderer.render(scene, camera);
}

function resize() {
  const w = Math.max(1, stage.clientWidth || window.innerWidth);
  const h = Math.max(1, stage.clientHeight || window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);

// Synchronous initial frame
renderAt(0);

function frame(now) {
  renderAt((now - startTime) / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
