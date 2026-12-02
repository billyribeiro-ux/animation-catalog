/**
 * Bubbles rising in 3D.
 *
 * An InstancedMesh of spheres: each instance keeps its radius, column and phase, and its
 * matrix is recomposed every frame — rise speed scales with radius (buoyancy), and the
 * column sways on a sine wobble with a slight vertical squash. A custom shader gives the
 * bubble look: nearly transparent faces, a bright fresnel rim with a thin-film iridescence
 * ramp, and a specular glint, drawn additively against a deep-water gradient dome.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 240; // bubbles
const RISE_HEIGHT = 8.5; // metres of rise before a bubble wraps to the bottom
const FLOOR_Y = -1.4; // where bubbles spawn
const X_SPREAD = 3.4; // half-width of the bubble field
const Z_NEAR = -3.4; // depth range of the bubble field
const Z_FAR = 1.6;
const SWAY = 0.4; // camera sway amplitude, metres
// ---------------------------------------------------------------------------------------------

const canvas = document.querySelector('[data-canvas]');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 140);

// Deep-water gradient dome.
const dome = new THREE.Mesh(
  new THREE.SphereGeometry(60, 32, 16),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uBottom: { value: new THREE.Color('#03161d') },
      uTop: { value: new THREE.Color('#0d4152') },
      uGlow: { value: new THREE.Color('#144b5c') },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uBottom;
      uniform vec3 uTop;
      uniform vec3 uGlow;
      varying vec3 vWorld;
      void main() {
        float h = clamp(normalize(vWorld).y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uTop, smoothstep(0.1, 0.95, h));
        col += uGlow * smoothstep(0.6, 1.0, h);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
);
dome.renderOrder = -1;
scene.add(dome);

// The bubbles.
const bubbleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uDeep: { value: new THREE.Color('#0a3540') },
    uRim: { value: new THREE.Color('#dff6ff') },
    uLightDir: { value: new THREE.Vector3(0.3, 1, 0.25).normalize() },
  },
  vertexShader: `
    varying vec3 vWorld;
    varying vec3 vNormal;
    void main() {
      vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      vNormal = normalize(mat3(instanceMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform vec3 uDeep;
    uniform vec3 uRim;
    uniform vec3 uLightDir;
    varying vec3 vWorld;
    varying vec3 vNormal;
    void main() {
      vec3 n = normalize(vNormal);
      vec3 v = normalize(cameraPosition - vWorld);
      float ndv = clamp(dot(n, v), 0.0, 1.0);
      float fres = pow(1.0 - ndv, 2.4);
      vec3 irid = 0.5 + 0.5 * cos(6.2831853 * (fres * 1.35 + n.y * 0.4 + vWorld.y * 0.22) + vec3(0.0, 2.09, 4.18));
      vec3 col = uDeep * 0.4 + irid * fres * uRim;
      vec3 h = normalize(uLightDir + v);
      col += vec3(1.0, 0.98, 0.92) * pow(max(dot(n, h), 0.0), 90.0) * 1.4;
      gl_FragColor = vec4(col, 0.06 + fres * 0.85);
      #include <colorspace_fragment>
    }
  `,
});

const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), bubbleMat, COUNT);
mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
mesh.frustumCulled = false;
scene.add(mesh);

// Per-bubble state; y is a pure function of time, so the field is full on the first frame.
let seed = 11;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const bubbles = [];
for (let i = 0; i < COUNT; i++) {
  const r = 0.07 + Math.pow(rand(), 1.6) * 0.42;
  bubbles.push({
    r,
    x: (rand() * 2 - 1) * X_SPREAD,
    z: Z_NEAR + rand() * (Z_FAR - Z_NEAR),
    y0: rand() * RISE_HEIGHT,
    speed: 0.45 + r * 1.9, // buoyancy scales with radius
    phase: rand() * Math.PI * 2,
    amp: 0.1 + Math.max(0, 0.5 - r) * 0.35, // small bubbles wobble more
    freq: 0.5 + r * 1.2,
  });
}

const matrix = new THREE.Matrix4();
const quat = new THREE.Quaternion();
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();
function updateBubbles(t) {
  for (let i = 0; i < COUNT; i++) {
    const b = bubbles[i];
    const y = FLOOR_Y + ((b.y0 + b.speed * t) % RISE_HEIGHT);
    pos.set(
      b.x + Math.sin(t * b.freq + b.phase) * b.amp,
      y,
      b.z + Math.cos(t * b.freq * 0.8 + b.phase * 1.7) * b.amp * 0.8
    );
    const squash = 1 + Math.sin(t * 2.4 + b.phase * 3) * 0.07;
    scl.set(b.r, b.r * squash, b.r);
    matrix.compose(pos, quat, scl);
    mesh.setMatrixAt(i, matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  updateBubbles(t);
  camera.position.set(Math.sin(t * 0.14) * SWAY, 2.3 + Math.sin(t * 0.21) * 0.1, 7.4);
  camera.lookAt(0, 2.6, -0.5);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
