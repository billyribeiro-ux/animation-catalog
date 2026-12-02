/**
 * Snowfall with depth. Ten thousand point sprites fall through a volume around the camera.
 * The vertex shader ties each flake's size to its speed and sway, so the big near flakes
 * streak past while the small far ones barely move: that mismatch is what reads as depth.
 * Flakes right at the lens go soft and faint like bokeh, far ones thin into the haze, and
 * every flake fades out as it reaches the snow. Pines, a lit cabin and a slowly wandering
 * camera give the volume something to be measured against.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 10000; // flakes
const FALL = 2.4; // world units per second for an average flake
const SWAY = 0.55; // sideways drift, in world units
const SIZE = 0.12; // flake size in world units before perspective divides it by depth
const AREA = [26, 15, 72]; // half-width, half-height, and how far back the volume reaches
const OPACITY = 0.9; // alpha of a flake in focus
const DRIFT = 0.6; // how far the camera wanders sideways, in world units
const FOV = 44; // vertical field of view, in degrees
const CAMERA = [0, 2.8, 12];
const LOOK_AT = [0, 3.4, -60];
const HORIZON = '#2f4670'; // sky at the horizon; the fog fades the ground into it
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HORIZON, 26, 160);
const camera = new THREE.PerspectiveCamera(FOV, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(...CAMERA);
camera.lookAt(...LOOK_AT);

let seed = 41;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// The snowfield is gently uneven; the same function seats the pines and the cabin on it.
const height = (x, z) =>
  0.9 * Math.sin(x * 0.07 + 1.3) * Math.cos(z * 0.055) +
  0.5 * Math.sin(z * 0.13 + x * 0.04) +
  0.2 * Math.sin(x * 0.31) * Math.cos(z * 0.27);

const snow = new THREE.MeshStandardMaterial({ color: '#e6edf7', roughness: 0.95 });
const ground = new THREE.PlaneGeometry(380, 440, 64, 64).rotateX(-Math.PI / 2).translate(0, 0, -150);
const vertices = ground.attributes.position;
for (let index = 0; index < vertices.count; index++) {
  vertices.setY(index, height(vertices.getX(index), vertices.getZ(index)));
}
ground.computeVertexNormals();
scene.add(new THREE.Mesh(ground, snow));

const pines = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 3.2, 7), new THREE.MeshStandardMaterial({ color: '#0e1c26', roughness: 1 }), 120);
const dummy = new THREE.Object3D();
for (let index = 0; index < 120; index++) {
  const scale = 1.1 + random() * 1.6;
  const x = (random() < 0.5 ? -1 : 1) * (11 + random() * 34);
  const z = 8 - random() * 210;
  dummy.position.set(x, height(x, z) + scale * 1.5, z);
  dummy.scale.setScalar(scale);
  dummy.rotation.y = random() * Math.PI;
  dummy.updateMatrix();
  pines.setMatrixAt(index, dummy.matrix);
}
scene.add(pines);

const cabin = new THREE.Group();
cabin.add(new THREE.Mesh(new THREE.BoxGeometry(5, 2.8, 4), new THREE.MeshStandardMaterial({ color: '#2a1f18', roughness: 0.9 })).translateY(1.4));
cabin.add(new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.2, 4), new THREE.MeshStandardMaterial({ color: '#16110d', roughness: 1 })).translateY(3.9).rotateY(Math.PI / 4));
cabin.add(new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), new THREE.MeshBasicMaterial({ color: '#ffc27a' })).translateX(-0.7).translateY(1.5).translateZ(2.01));
cabin.position.set(14, height(14, -48), -48);
scene.add(cabin);
const windowLight = new THREE.PointLight('#ffb060', 70, 40, 2);
windowLight.position.set(14, 1.6, -44.5);
scene.add(windowLight);

const moon = new THREE.DirectionalLight('#cfe0ff', 2.0);
moon.position.set(18, 26, 14);
scene.add(moon);
scene.add(new THREE.HemisphereLight('#6f8fc4', '#1a2438', 0.75));

// A soft disc: the shape of every flake.
const flake = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  [[0, 1], [0.4, 0.85], [0.75, 0.25], [1, 0]].forEach(([at, alpha]) => gradient.addColorStop(at, `rgba(255,255,255,${alpha})`));
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
})();

// Flakes are scattered through the volume once; their fall is a phase, never a stored position.
const geometry = new THREE.BufferGeometry();
const positions = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT * 4);
for (let index = 0; index < COUNT; index++) {
  positions.set([(random() - 0.5) * AREA[0] * 2, 0, 9 - random() * (9 + AREA[2])], index * 3);
  seeds.set([random(), random(), random(), random()], index * 4);
}
geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

const uniforms = {
  uTime: { value: 0 },
  uScale: { value: 1 },
  uSprite: { value: flake },
  uFall: { value: FALL },
  uSway: { value: SWAY },
  uSize: { value: SIZE },
  uHeight: { value: AREA[1] },
  uOpacity: { value: OPACITY },
  uColor: { value: new THREE.Color('#eaf2ff') },
};

const flakes = new THREE.Points(
  geometry,
  new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;   // fall phase, twinkle phase, sway phase, size 0..1
      uniform float uTime;
      uniform float uScale;
      uniform float uFall;
      uniform float uSway;
      uniform float uSize;
      uniform float uHeight;
      varying float vAlpha;

      void main() {
        // Bigger flakes are nearer: they fall faster and sway further, and that mismatch is the depth.
        float size = mix(0.45, 1.7, aSeed.w);
        float span = uHeight * 2.0;
        float fallen = fract(aSeed.x + uTime * uFall * size / span);
        vec3 p = position;
        p.y = uHeight - fallen * span;
        p.x += sin(uTime * (0.5 + aSeed.w) + aSeed.z * 6.2832 + p.z * 0.08) * uSway * size;
        p.z += cos(uTime * (0.4 + aSeed.w * 0.8) + aSeed.z * 4.0) * uSway * 0.6 * size;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float depth = -mv.z;
        gl_PointSize = clamp(uSize * size * uScale / depth, 1.0, 46.0);

        // Flakes at the lens are out of focus: large and faint. Far ones thin into the haze.
        float soft = mix(1.0, 0.14, 1.0 - smoothstep(2.0, 9.0, depth));
        float haze = 1.0 - smoothstep(50.0, 90.0, depth);
        float twinkle = 0.72 + 0.28 * sin(uTime * (1.2 + aSeed.y * 2.0) + aSeed.y * 20.0);
        vAlpha = soft * haze * smoothstep(-0.4, 1.8, p.y) * twinkle;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uSprite;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        float mask = texture2D(uSprite, gl_PointCoord).a;
        gl_FragColor = vec4(uColor, mask * vAlpha * uOpacity);
        #include <colorspace_fragment>
      }
    `,
  }),
);
flakes.frustumCulled = false;
scene.add(flakes);

const clock = new THREE.Clock();
const buffer = new THREE.Vector2();
const fit = () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.getDrawingBufferSize(buffer);
  uniforms.uScale.value = buffer.y / (2 * Math.tan(THREE.MathUtils.degToRad(FOV) / 2));
};
fit();

renderer.setAnimationLoop(() => {
  const time = clock.getElapsedTime();
  uniforms.uTime.value = time;
  windowLight.intensity = 70 + Math.sin(time * 7.3) * 4 + Math.sin(time * 11.1) * 3;
  camera.position.set(CAMERA[0] + Math.sin(time * 0.11) * DRIFT, CAMERA[1] + Math.sin(time * 0.07) * 0.15, CAMERA[2]);
  camera.lookAt(...LOOK_AT);
  renderer.render(scene, camera);
});
window.addEventListener('resize', fit);
