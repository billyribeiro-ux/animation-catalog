/**
 * Flake-metallic automotive clearcoat sphere rotating under sweeping studio strip lights.
 *
 * Authentic car paint has two optical layers: a bumpy micro-flake metallic basecoat that
 * scatters directional light into sparkling glints, sealed beneath a mirror-flat clearcoat
 * layer that carries razor-clean reflections of overhead studio light-tunnel strips.
 * Here a procedural tileable flake normal map drives the basecoat while `clearcoatNormalMap`
 * stays flat, and synchronized PMREM rotation + real sweeping lights animate both layers together.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_COLOR = '#9c1026'; // metallic automotive crimson base lacquer
const FLAKE_REPEAT = 7; // tiling density of procedural metallic micro-flakes across the sphere
const FLAKE_STRENGTH = 0.34; // normal perturbation scale of basecoat metallic flakes
const CLEARCOAT_ROUGHNESS = 0.025; // mirror sharpness of the outer clearcoat lacquer
const SWEEP_SPEED = 0.62; // radians per second of sweeping studio strip lights
const SPHERE_ROT_SPEED = 0.44; // radians per second of paint sphere rotation
const WARMUP_TIME = 0.6; // initial phase offset so frame 0 shows crisp sweeping strips
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const sweepEl = document.querySelector('[data-sweep]');

const initW = Math.max(1, stage.clientWidth || window.innerWidth);
const initH = Math.max(1, stage.clientHeight || window.innerHeight);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(initW, initH);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, initW / initH, 0.1, 100);
camera.position.set(0, 0.25, 8.2);
camera.lookAt(0.45, 0.0, 0);

// Procedural tileable micro-flake metallic normal map (flat crystal facets with random tilts)
function buildFlakeNormalTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const cell = 2; // 2x2 pixel metallic micro-flakes
  let seed = 41;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  for (let cy = 0; cy < size; cy += cell) {
    for (let cx = 0; cx < size; cx += cell) {
      // Sparse high-tilt sparkle facets mixed with subtle metallic grain
      const sparkle = rand() > 0.72 ? 0.68 : 0.24;
      const nx = (rand() * 2 - 1) * sparkle;
      const ny = (rand() * 2 - 1) * sparkle;
      const nz = Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny));
      const r = Math.round((nx * 0.5 + 0.5) * 255);
      const g = Math.round((ny * 0.5 + 0.5) * 255);
      const b = Math.round((nz * 0.5 + 0.5) * 255);

      for (let dy = 0; dy < cell; dy++) {
        for (let dx = 0; dx < cell; dx++) {
          const idx = ((cy + dy) * size + (cx + dx)) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(FLAKE_REPEAT, FLAKE_REPEAT);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

// Procedural automotive light-tunnel strip environment baked into PMREM
function buildStripLightEnvironment() {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x040508);

  const room = new THREE.Mesh(
    new THREE.BoxGeometry(34, 24, 34),
    new THREE.MeshBasicMaterial({ color: 0x06070b, side: THREE.BackSide })
  );
  studio.add(room);

  const addStrip = (w, h, pos, lookAt, rgb) => {
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2]),
        side: THREE.DoubleSide,
      })
    );
    strip.position.set(...pos);
    strip.lookAt(...lookAt);
    studio.add(strip);
  };

  // Parallel overhead LED studio light-tunnel bars (creates signature automotive reflection ribbons)
  addStrip(18.0, 0.95, [0, 9.5, -2.6], [0, 0, 0], [5.8, 5.9, 6.2]);
  addStrip(18.0, 0.85, [0, 9.5, 2.8], [0, 0, 0], [5.2, 5.3, 5.6]);
  // Angled side light-tunnel ribbons
  addStrip(16.0, 0.85, [10.5, 4.2, 0.5], [0, 0, 0], [4.6, 4.4, 4.2]);
  addStrip(16.0, 0.75, [-10.5, 3.6, -1.0], [0, 0, 0], [4.2, 4.5, 5.2]);
  // Warm low rim strip to ignite crimson-gold metallic undertones along the lower hemisphere
  addStrip(15.0, 1.3, [2.0, -7.2, 6.5], [0, 0, 0], [2.8, 1.35, 0.85]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(studio, 0.01);
  pmrem.dispose();
  return envRT.texture;
}

scene.environment = buildStripLightEnvironment();
scene.environmentIntensity = 1.25;

// Seamless tone-mapped dark showroom backdrop dome (no horizon seam)
const backdropMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    uCore: { value: new THREE.Color(0x1b0e14) },
    uEdge: { value: new THREE.Color(0x06070a) },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uCore;
    uniform vec3 uEdge;
    varying vec3 vDir;
    void main() {
      float rad = length(vDir.xy - vec2(0.12, 0.02));
      vec3 col = mix(uCore, uEdge, smoothstep(0.05, 0.78, rad));
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(new THREE.SphereGeometry(38, 28, 20), backdropMat));

// Hero automotive clearcoat paint sphere + slender titanium calibration rings
const rig = new THREE.Group();
rig.position.set(0.88, 0.06, 0);
scene.add(rig);

const flakeNormal = buildFlakeNormalTexture(256);
const carPaintMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(BASE_COLOR),
  metalness: 0.84,
  roughness: 0.34,
  normalMap: flakeNormal,
  normalScale: new THREE.Vector2(FLAKE_STRENGTH, FLAKE_STRENGTH),
  clearcoat: 1.0,
  clearcoatRoughness: CLEARCOAT_ROUGHNESS,
  clearcoatNormalMap: null,
  iridescence: 0.24,
  iridescenceIOR: 1.38,
  envMapIntensity: 1.3,
});

const heroSphere = new THREE.Mesh(new THREE.SphereGeometry(1.98, 64, 48), carPaintMat);
rig.add(heroSphere);

// Subtle brushed-titanium equatorial & orbital studio rings framing the paint sphere
const titaniumMat = new THREE.MeshStandardMaterial({
  color: 0x3b3f4a,
  metalness: 0.92,
  roughness: 0.24,
});
const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.024, 16, 96), titaniumMat);
ringOuter.rotation.set(1.22, 0.3, 0.25);
rig.add(ringOuter);

const ringInner = new THREE.Mesh(new THREE.TorusGeometry(2.22, 0.016, 14, 96), titaniumMat);
ringInner.rotation.set(-0.95, 0.6, -0.18);
rig.add(ringInner);

// Real sweeping studio lights synchronized with the environment strip rotation to ignite flake sparkles
const sweepRig = new THREE.Group();
sweepRig.position.copy(rig.position);
scene.add(sweepRig);

const keyStripLight = new THREE.PointLight(0xfff6f0, 46, 22, 1.5);
keyStripLight.position.set(4.5, 4.2, 4.6);
sweepRig.add(keyStripLight);

const warmRimLight = new THREE.PointLight(0xff6440, 32, 20, 1.5);
warmRimLight.position.set(-4.8, -2.4, 3.6);
sweepRig.add(warmRimLight);

const coolTopLight = new THREE.PointLight(0xd4e6ff, 26, 20, 1.5);
coolTopLight.position.set(0.5, 5.5, -3.5);
sweepRig.add(coolTopLight);

// Soft radial showroom floor shadow pool beneath the sphere
const shadowPool = new THREE.Mesh(
  new THREE.PlaneGeometry(5.6, 5.6),
  new THREE.ShaderMaterial({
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
        gl_FragColor = vec4(0.01, 0.004, 0.008, a * a * 0.56);
      }
    `,
  })
);
shadowPool.rotation.x = -Math.PI / 2;
shadowPool.position.set(0.88, -2.55, 0);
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

  // Sweep studio LED strip reflections + real flake-igniting lights in lockstep
  const sweepAngle = t * SWEEP_SPEED;
  scene.environmentRotation.y = sweepAngle;
  scene.environmentRotation.x = Math.sin(t * 0.42) * 0.28;
  sweepRig.rotation.y = sweepAngle;
  sweepRig.rotation.x = Math.sin(t * 0.42) * 0.22;

  // Rotate the sphere so basecoat metallic flakes glint smoothly beneath the clearcoat ribbons
  heroSphere.rotation.y = t * SPHERE_ROT_SPEED;
  heroSphere.rotation.x = Math.sin(t * 0.35) * 0.24;

  ringOuter.rotation.z = t * 0.22;
  ringInner.rotation.z = -t * 0.31;

  camera.position.x = pointer.x * 0.65;
  camera.position.y = 0.25 - pointer.y * 0.4;
  camera.lookAt(0.45, 0.0, 0);

  const deg = ((Math.round((sweepAngle * 180) / Math.PI) % 360) + 360) % 360;
  sweepEl.textContent = `${String(deg).padStart(3, '0')}\u00b0`;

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
