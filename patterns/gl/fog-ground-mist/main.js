/**
 * Ground mist. Three wide horizontal planes sit just above a twilight pine ridge; each is a
 * shader that samples one noise texture at two scales, drifting the samples at different
 * speeds so the banks churn where the layers overlap. A threshold shapes the noise into mist
 * with soft holes, a radial fade hides the plane edges, and the layers breathe by moving the
 * threshold. A depth fog ties the trees into the haze.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const DRIFT_A = [0.014, 0.005]; // uv per second on the broad noise octave
const DRIFT_B = [-0.024, 0.01]; // uv per second on the fine octave; opposite direction churns
const SCALE_A = 0.008; // broad octave: one noise tile spans 1/SCALE_A world units
const SCALE_B = 0.03; // fine octave
const MIST_COVER = 0.4; // lower fills the valley, higher leaves scattered banks
const MIST_COLOR = '#b9c8e0';
const LAYERS = [
  { y: 3.1, alpha: 0.44, speed: 0.8, phase: 0, order: 0 },
  { y: 2.0, alpha: 0.54, speed: 1.0, phase: 2.1, order: 1 },
  { y: 1.0, alpha: 0.64, speed: 1.25, phase: 4.2, order: 2 },
];
const TREE_COUNT = 170;
const HEARTH_POSITION = [13, 2.4, -20];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1420');
scene.fog = new THREE.FogExp2('#0d1420', 0.02);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Rolling ground; flatter near the middle so the mist planes hug the valley floor.
const terrainHeight = (x, z) => {
  const centre = smoothstep(6, 22, Math.hypot(x, z + 4));
  const hills =
    Math.sin(x * 0.05 + 1.3) * Math.cos(z * 0.045 - 0.6) +
    0.55 * Math.sin(z * 0.08 + x * 0.021) +
    0.3 * Math.sin((x + z) * 0.11);
  return hills * (0.3 + 0.7 * centre);
};

const groundGeometry = new THREE.PlaneGeometry(220, 220, 72, 72).rotateX(-Math.PI / 2);
const groundPositions = groundGeometry.attributes.position;
for (let i = 0; i < groundPositions.count; i++) {
  groundPositions.setY(i, terrainHeight(groundPositions.getX(i), groundPositions.getZ(i)));
}
groundGeometry.computeVertexNormals();
const ground = new THREE.Mesh(
  groundGeometry,
  new THREE.MeshStandardMaterial({ color: 0x151f19, roughness: 1 })
);
scene.add(ground);

const treeGeometry = new THREE.ConeGeometry(0.6, 2.8, 7);
const trees = new THREE.InstancedMesh(
  treeGeometry,
  new THREE.MeshStandardMaterial({ color: 0x14201a, roughness: 1 }),
  TREE_COUNT
);
const dummy = new THREE.Object3D();
let seed = 11;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
let planted = 0;
while (planted < TREE_COUNT) {
  const angle = random() * Math.PI * 2;
  const distance = 7 + random() * 58;
  const x = Math.cos(angle) * distance;
  const z = Math.sin(angle) * distance - 6;
  if (z > 8 && Math.abs(x) < 9) continue; // keep the camera path clear
  const scale = 0.8 + random() * 1.7;
  dummy.position.set(x, terrainHeight(x, z) + 1.4 * scale, z);
  dummy.scale.set(scale, scale, scale);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  trees.setMatrixAt(planted, dummy.matrix);
  planted++;
}
scene.add(trees);

const moon = new THREE.DirectionalLight(0x9db8d9, 1.15);
moon.position.set(-8, 12, 6);
scene.add(moon);
scene.add(new THREE.HemisphereLight(0x2a3550, 0x0c100d, 0.42));
const hearth = new THREE.PointLight(0xff9548, 42, 32, 2);
hearth.position.set(...HEARTH_POSITION);
scene.add(hearth);
for (const [x, y, z, size] of [[13, 2.4, -20, 0.3], [17, 1.6, -26, 0.2], [9, 1.8, -24, 0.18]]) {
  const ember = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffb073 }));
  ember.position.set(x, y, z);
  scene.add(ember);
}

const noise = new THREE.TextureLoader().load('/assets/noise.png');
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
const displayColor = (hex) => new THREE.Color(hex).convertLinearToSRGB();

const mistMaterial = (layer) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uNoise: { value: noise },
      uTime: { value: 0 },
      uCover: { value: MIST_COVER },
      uAlpha: { value: layer.alpha },
      uColor: { value: displayColor(MIST_COLOR) },
      uDriftA: { value: new THREE.Vector2(DRIFT_A[0] * layer.speed, DRIFT_A[1] * layer.speed) },
      uDriftB: { value: new THREE.Vector2(DRIFT_B[0] * layer.speed, DRIFT_B[1] * layer.speed) },
      uScaleA: { value: new THREE.Vector2(SCALE_A, SCALE_A * 0.8) },
      uScaleB: { value: new THREE.Vector2(SCALE_B, SCALE_B * 0.8) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uNoise;
      uniform float uTime;
      uniform float uCover;
      uniform float uAlpha;
      uniform vec3 uColor;
      uniform vec2 uDriftA;
      uniform vec2 uDriftB;
      uniform vec2 uScaleA;
      uniform vec2 uScaleB;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float n = texture2D(uNoise, p * uScaleA + uDriftA * uTime).r * 0.62
                + texture2D(uNoise, p * uScaleB + uDriftB * uTime + vec2(0.37, 0.19)).r * 0.38;
        float body = smoothstep(uCover, uCover + 0.3, n);
        float edge = 1.0 - smoothstep(30.0, 105.0, length(p));
        float alpha = body * edge * uAlpha;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });

const mistLayers = LAYERS.map((layer) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 150).rotateX(-Math.PI / 2), mistMaterial(layer));
  mesh.position.y = layer.y;
  mesh.renderOrder = layer.order; // higher planes are farther: draw them first
  scene.add(mesh);
  return { mesh, material: mesh.material, phase: layer.phase };
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;

  for (const layer of mistLayers) {
    layer.material.uniforms.uTime.value = t;
    layer.material.uniforms.uCover.value = MIST_COVER + 0.05 * Math.sin(t * 0.21 + layer.phase);
  }
  hearth.intensity = 42 * (0.88 + 0.09 * Math.sin(t * 6.3) + 0.05 * Math.sin(t * 11.7));

  camera.position.set(Math.sin(t * 0.1) * 2.4, 3.7 + Math.sin(t * 0.13) * 0.2, 15.5);
  camera.lookAt(0, 1.6, -12);

  renderer.render(scene, camera);
});
