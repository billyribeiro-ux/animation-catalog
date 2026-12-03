/**
 * Rotating cylindrical typography drum.
 *
 * Crisp stacked display bands are rendered onto a transparent canvas texture and wrapped around
 * two nested open-ended cylinders: a bright front-side shell and a muted interior shell visible
 * through the band gaps, accented by structural end-rings and a gently pitching tilt axis.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const RADIUS = 2.8; // cylinder radius in world units
const HEIGHT = 3.55; // cylinder vertical height
const ROTATION_SPEED = 0.62; // radians per second around the drum axis
const TILT_Z = -0.24; // base diagonal roll of the cylinder axis (radians)
const PITCH_AMP = 0.18; // sinusoidal pitch swing amplitude (radians)
const BANDS = [
  { text: 'CURVED FORM · ROTATING AXIS · ', color: '#f5f1e8', weight: 700 },
  { text: 'KINETIC CYLINDER · TYPE DRUM · ', color: '#ff6b35', weight: 600 },
  { text: 'SPATIAL LETTERING · ORBITAL · ', color: '#f5f1e8', weight: 700 },
  { text: 'MONOLITH ARCHIVE · EDITION 04 · ', color: '#cfd4df', weight: 500 },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const angleEl = document.querySelector('[data-angle]');
const tiltEl = document.querySelector('[data-tilt]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  38,
  (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight),
  0.1,
  100
);
camera.position.set(0, 0.1, 12.8);

const texCanvas = document.createElement('canvas');
texCanvas.width = 2048;
texCanvas.height = 1024;
const texCtx = texCanvas.getContext('2d');

function paintTexture() {
  const w = texCanvas.width;
  const h = texCanvas.height;
  texCtx.clearRect(0, 0, w, h);

  const rowH = h / BANDS.length;
  for (let i = 0; i < BANDS.length; i++) {
    const band = BANDS[i];
    const yTop = i * rowH;

    // Hairline structural rule between cylindrical bands
    texCtx.fillStyle = 'rgba(245, 241, 232, 0.22)';
    texCtx.fillRect(0, yTop + 6, w, 2);

    texCtx.font = `${band.weight} 138px "Mona Sans Var", "Inter Var", sans-serif`;
    texCtx.textBaseline = 'middle';
    texCtx.textAlign = 'left';
    texCtx.fillStyle = band.color;

    const repeated = band.text.repeat(3);
    texCtx.fillText(repeated, 24, yTop + rowH * 0.54);
  }
  texCtx.fillStyle = 'rgba(245, 241, 232, 0.22)';
  texCtx.fillRect(0, h - 8, w, 2);
}

paintTexture();

const texture = new THREE.CanvasTexture(texCanvas);
texture.wrapS = THREE.RepeatWrapping;
texture.wrapT = THREE.ClampToEdgeWrapping;
texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
texture.colorSpace = THREE.SRGBColorSpace;

const drumGroup = new THREE.Group();
drumGroup.position.set(0.45, 0.35, 0);
scene.add(drumGroup);

const geo = new THREE.CylinderGeometry(RADIUS, RADIUS, HEIGHT, 72, 1, true);

// Dimmed inner wall shows the curved inside of the cylinder through the gaps.
const backMat = new THREE.MeshBasicMaterial({
  map: texture,
  transparent: true,
  opacity: 0.24,
  color: new THREE.Color('#7f8aa3'),
  side: THREE.BackSide,
  depthWrite: false,
});
const backMesh = new THREE.Mesh(geo, backMat);
drumGroup.add(backMesh);

// Crisp convex front wall with subtle cylindrical edge falloff via custom shader.
const frontMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.FrontSide,
  uniforms: {
    uMap: { value: texture },
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vViewNorm;
    void main() {
      vUv = uv;
      vViewNorm = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    varying vec2 vUv;
    varying vec3 vViewNorm;
    void main() {
      vec4 tex = texture2D(uMap, vUv);
      float facing = clamp(vViewNorm.z, 0.0, 1.0);
      float shade = 0.35 + 0.65 * pow(facing, 0.55);
      gl_FragColor = vec4(tex.rgb * shade, tex.a * (0.28 + 0.72 * facing));
    }
  `,
});
const frontMesh = new THREE.Mesh(geo, frontMat);
drumGroup.add(frontMesh);

// Top and bottom structural end-rings highlight the elliptical cylindrical profile.
const ringGeo = new THREE.TorusGeometry(RADIUS, 0.018, 12, 96);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.72 });
const topRing = new THREE.Mesh(ringGeo, ringMat);
topRing.rotation.x = Math.PI * 0.5;
topRing.position.y = HEIGHT * 0.5 + 0.08;
drumGroup.add(topRing);

const botRing = new THREE.Mesh(ringGeo, ringMat);
botRing.rotation.x = Math.PI * 0.5;
botRing.position.y = -HEIGHT * 0.5 - 0.08;
drumGroup.add(botRing);

let pointerX = 0;
let pointerY = 0;
window.addEventListener('pointermove', (event) => {
  pointerX = (event.clientX / window.innerWidth) * 2 - 1;
  pointerY = (event.clientY / window.innerHeight) * 2 - 1;
});

const startTime = performance.now() / 1000;

function renderAt(elapsed) {
  const yaw = elapsed * ROTATION_SPEED + pointerX * 0.35;
  const pitch = 0.24 + Math.sin(elapsed * 0.85) * PITCH_AMP + pointerY * 0.18;
  const roll = TILT_Z + Math.cos(elapsed * 0.6) * 0.08;

  drumGroup.rotation.set(pitch, 0, roll);
  frontMesh.rotation.y = yaw;
  backMesh.rotation.y = yaw;

  const deg = Math.round(((yaw * 180) / Math.PI) % 360 + 360) % 360;
  const tiltDeg = (pitch * 180) / Math.PI;
  angleEl.textContent = `${String(deg).padStart(3, '0')}°`;
  tiltEl.textContent = `${tiltDeg >= 0 ? '+' : '-'}${Math.abs(tiltDeg).toFixed(1)}°`;

  renderer.render(scene, camera);
}

// Render immediately so the first frame is never blank.
renderAt(0.2);

document.fonts.ready.then(async () => {
  try {
    await document.fonts.load('700 138px "Mona Sans Var"');
  } catch {
    // proceed with ready fonts
  }
  paintTexture();
  texture.needsUpdate = true;
  renderAt(performance.now() / 1000 - startTime);
});

function animate() {
  renderAt(performance.now() / 1000 - startTime);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
