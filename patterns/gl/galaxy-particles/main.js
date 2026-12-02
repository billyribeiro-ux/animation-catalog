/**
 * Particle galaxy. Stars are scattered along spiral arms with a density that falls off
 * toward the rim and a colour that runs from warm at the core to cool at the edge. The whole
 * disc turns on its own and every star twinkles; nothing is simulated per frame.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const COUNT = 25000;
const ARMS = 3;
const RADIUS = 5.4;
const SPIN = 1.25; // radians the arms wind over the full radius
const SPREAD = 0.32; // scatter across an arm, as a share of the radius
const THICKNESS = 0.9; // thickness of the disc at the core, in world units
const CONCENTRATION = 1.7; // above 1, stars crowd toward the core
const SPEED = 0.12; // radians the disc turns per second; 2π is one revolution
const SIZE = 22; // star size before perspective divides it by depth
const FRAME_SHIFT = 0.1; // share of the viewport the core sits right of centre, clear of the copy
const CORE = '#ffb36b'; // colour of the stars at the centre
const RIM = '#5470ff'; // colour of the stars at the edge
const BACKGROUND = '#03040c';
// ---------------------------------------------------------------------------------------------

const readout = document.querySelector('[data-rotation]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.querySelector('[data-stage]').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(BACKGROUND);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 240);
camera.position.set(0, 4.6, 7.4);
camera.lookAt(0, 0, 0);

// A soft radial texture, reused for the haze around the core and for the core's own glow.
const canvas = document.createElement('canvas');
canvas.width = canvas.height = 128;
const brush = canvas.getContext('2d');
const falloff = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
falloff.addColorStop(0, 'rgba(255,255,255,1)');
falloff.addColorStop(0.25, 'rgba(255,255,255,0.4)');
falloff.addColorStop(1, 'rgba(255,255,255,0)');
brush.fillStyle = falloff;
brush.fillRect(0, 0, 128, 128);
const glow = new THREE.CanvasTexture(canvas);
const haze = (color, size) => {
  // Sprites face the camera; squashing one reads as a disc seen at an angle.
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }));
  sprite.scale.set(size, size * 0.55, 1);
  return sprite;
};
scene.add(haze('#3a2a8f', 12), haze(CORE, 2.4));

// Distant stars behind the galaxy, to give the frame depth.
const far = new Float32Array(900 * 3);
for (let i = 0; i < 900; i++) {
  const angle = Math.random() * Math.PI * 2;
  const rise = Math.random() * 1.6 - 0.6;
  const ring = Math.sqrt(1 - rise * rise) * 110;
  far.set([Math.cos(angle) * ring, rise * 110, Math.sin(angle) * ring], i * 3);
}
scene.add(
  new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(far, 3)),
    new THREE.PointsMaterial({ color: '#9aa6d6', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.7 }),
  ),
);

// Roughly bell-shaped in [-1, 1]: the sum of three uniforms.
const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
const positions = new Float32Array(COUNT * 3);
const colors = new Float32Array(COUNT * 3);
const phases = new Float32Array(COUNT);
const scales = new Float32Array(COUNT);
const core = new THREE.Color(CORE);
const rim = new THREE.Color(RIM);
const hot = new THREE.Color('#ffffff');
const tint = new THREE.Color();
for (let i = 0; i < COUNT; i++) {
  const radius = Math.random() ** CONCENTRATION * RADIUS;
  const angle = ((i % ARMS) / ARMS) * Math.PI * 2 + radius * SPIN + bell() * SPREAD;
  const inward = 1 - radius / RADIUS;
  positions.set([Math.cos(angle) * radius, bell() * THICKNESS * (0.15 + 0.85 * inward * inward), Math.sin(angle) * radius], i * 3);
  tint.copy(core).lerp(rim, radius / RADIUS).lerp(hot, Math.random() < 0.05 ? 0.8 : 0).multiplyScalar(0.55 + Math.random() * 0.45);
  colors.set([tint.r, tint.g, tint.b], i * 3);
  phases[i] = Math.random() * Math.PI * 2;
  scales[i] = 0.6 + Math.random() * 0.9;
}

const uniforms = { uTime: { value: 0 }, uSize: { value: SIZE }, uPixelRatio: { value: renderer.getPixelRatio() } };
const galaxy = new THREE.Points(
  new THREE.BufferGeometry()
    .setAttribute('position', new THREE.BufferAttribute(positions, 3))
    .setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
    .setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))
    .setAttribute('aScale', new THREE.BufferAttribute(scales, 1)),
  new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uSize;
      uniform float uPixelRatio;
      attribute vec3 aColor;
      attribute float aPhase;
      attribute float aScale;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * view;
        // Every star brightens and dims on its own period.
        vTwinkle = 0.75 + 0.25 * sin(uTime * (1.5 + fract(aPhase) * 2.0) + aPhase * 12.0);
        gl_PointSize = uSize * uPixelRatio * aScale * vTwinkle / -view.z;
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        float radius = length(gl_PointCoord - 0.5);
        float glow = smoothstep(0.5, 0.0, radius);
        glow = glow * glow * vTwinkle;
        if (glow < 0.01) discard;
        gl_FragColor = vec4(vColor, glow);
      }
    `,
  }),
);
scene.add(galaxy);

const frame = () => {
  const { innerWidth: width, innerHeight: height } = window;
  camera.aspect = width / height;
  camera.setViewOffset(width, height, -width * FRAME_SHIFT, 0, width, height);
  camera.updateProjectionMatrix();
  uniforms.uPixelRatio.value = renderer.getPixelRatio();
  renderer.setSize(width, height);
};
frame();
window.addEventListener('resize', frame);

const fullTurn = Math.PI * 2;
renderer.setAnimationLoop((time) => {
  const seconds = time / 1000;
  galaxy.rotation.y = seconds * SPEED;
  uniforms.uTime.value = seconds;
  readout.textContent = `${String(Math.floor(((seconds * SPEED) % fullTurn) / fullTurn * 360)).padStart(3, '0')}°`;
  renderer.render(scene, camera);
});
