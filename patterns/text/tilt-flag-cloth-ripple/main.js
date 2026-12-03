/**
 * Wind-rippled cloth flag typography.
 *
 * High-contrast editorial banner lettering is painted onto a textile canvas texture and
 * displaced in a custom Three.js vertex shader pinned along the left mast edge. Finite-
 * difference surface normals shade sunlit cloth crests and deep woven valleys in real time.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const FLAG_WIDTH = 7.0; // banner width in world units
const FLAG_HEIGHT = 3.95; // banner height in world units
const WIND_SPEED = 3.6; // traveling wave angular frequency (rad/s)
const WAVE_AMP = 1.38; // overall cloth billowing amplitude
const TILT_YAW = -0.36; // oblique 3D yaw so wave depth reads unmistakably
const TILT_PITCH = 0.09; // subtle vertical perspective pitch
const WARMUP = 1.1; // seconds of wind phase elapsed on initial paint
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const windEl = document.querySelector('[data-wind]');
const phaseEl = document.querySelector('[data-phase]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  38,
  (stage.clientWidth || window.innerWidth) / Math.max(1, stage.clientHeight || window.innerHeight),
  0.1,
  100
);
camera.position.set(0.15, 0.1, 10.6);

const flagCanvas = document.createElement('canvas');
flagCanvas.width = 1600;
flagCanvas.height = 920;
const fCtx = flagCanvas.getContext('2d');

function paintFlag() {
  const w = flagCanvas.width;
  const h = flagCanvas.height;

  // Heavy sailcloth cream-white field with crisp maritime navy typography & cyan edge band.
  fCtx.fillStyle = '#ece8de';
  fCtx.fillRect(0, 0, w, h);

  // Left reinforced halyard header tape
  fCtx.fillStyle = '#14263b';
  fCtx.fillRect(0, 0, 74, h);

  // Top and bottom woven stripes
  fCtx.fillStyle = '#14263b';
  fCtx.fillRect(74, 48, w - 118, 12);
  fCtx.fillRect(74, h - 60, w - 118, 12);

  // Cyan pennant stripe along the fly edge
  fCtx.fillStyle = '#2fa8d6';
  fCtx.fillRect(w - 44, 0, 44, h);

  // Grommet circles along mast tape
  for (const gy of [96, h * 0.5, h - 96]) {
    fCtx.beginPath();
    fCtx.arc(37, gy, 15, 0, Math.PI * 2);
    fCtx.fillStyle = '#0b1520';
    fCtx.fill();
    fCtx.lineWidth = 4;
    fCtx.strokeStyle = '#9bb6cf';
    fCtx.stroke();
  }

  // Subtle horizontal structural hairlines to accentuate cloth ripples
  fCtx.strokeStyle = 'rgba(20, 38, 59, 0.16)';
  fCtx.lineWidth = 2;
  for (let y = 160; y <= h - 160; y += 200) {
    fCtx.beginPath();
    fCtx.moveTo(118, y);
    fCtx.lineTo(w - 88, y);
    fCtx.stroke();
  }

  fCtx.fillStyle = '#102033';
  fCtx.textAlign = 'left';
  fCtx.textBaseline = 'middle';
  fCtx.font = '800 184px "Mona Sans Var", "Inter Var", sans-serif';
  fCtx.fillText('WINDWARD', 118, 250);
  fCtx.fillStyle = '#1d6f96';
  fCtx.fillText('CLOTH', 118, 468);
  fCtx.fillStyle = '#102033';
  fCtx.fillText('RIPPLE', 118, 686);

  fCtx.font = '600 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  fCtx.fillStyle = '#47617a';
  fCtx.textAlign = 'right';
  fCtx.fillText('BEAUFORT 05', w - 92, 114);
  fCtx.fillText('56°N · 03°E', w - 92, h - 102);
}

paintFlag();

const texture = new THREE.CanvasTexture(flagCanvas);
texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
texture.colorSpace = THREE.SRGBColorSpace;

const rig = new THREE.Group();
rig.position.set(0.32, 0.52, 0);
scene.add(rig);

// Brushed vertical flag mast on the left side of the banner
const mastGeo = new THREE.CylinderGeometry(0.06, 0.072, FLAG_HEIGHT + 0.85, 24);
const mastMat = new THREE.MeshBasicMaterial({ color: 0x627c96 });
const mast = new THREE.Mesh(mastGeo, mastMat);
mast.position.set(-FLAG_WIDTH * 0.5 - 0.1, 0.04, 0);
rig.add(mast);

const finial = new THREE.Mesh(
  new THREE.SphereGeometry(0.105, 18, 18),
  new THREE.MeshBasicMaterial({ color: 0x56ccf2 })
);
finial.position.set(-FLAG_WIDTH * 0.5 - 0.1, FLAG_HEIGHT * 0.5 + 0.52, 0);
rig.add(finial);

const uniforms = {
  uMap: { value: texture },
  uTime: { value: WARMUP },
  uSpeed: { value: WIND_SPEED },
  uAmp: { value: WAVE_AMP },
};

const clothMat = new THREE.ShaderMaterial({
  uniforms,
  side: THREE.DoubleSide,
  vertexShader: `
    uniform float uTime;
    uniform float uSpeed;
    uniform float uAmp;
    varying vec2 vUv;
    varying vec3 vClothNormal;
    varying float vCrest;

    vec3 clothOffset(vec2 uvCoord) {
      float pin = pow(clamp(uvCoord.x, 0.0, 1.0), 1.28);
      float w1 = sin(uvCoord.x * 7.8 - uTime * uSpeed + uvCoord.y * 2.1) * 0.52;
      float w2 = sin(uvCoord.x * 14.5 - uTime * (uSpeed * 1.55) - uvCoord.y * 3.6) * 0.17;
      float w3 = cos(uvCoord.y * 4.8 - uTime * (uSpeed * 0.85)) * 0.09;
      float dz = (w1 + w2 + w3) * pin * uAmp;
      float dy = -0.24 * pow(uvCoord.x, 1.7) + sin(uvCoord.x * 5.6 - uTime * uSpeed) * 0.12 * pin;
      float dx = -0.14 * pin * abs(w1);
      return vec3(dx, dy, dz);
    }

    void main() {
      vUv = uv;
      vec3 disp = clothOffset(uv);
      vec3 displaced = position + disp;

      float eps = 0.015;
      vec3 pU = vec3(position.x + eps * 7.4, position.y, position.z) + clothOffset(uv + vec2(eps, 0.0));
      vec3 pV = vec3(position.x, position.y + eps * 4.25, position.z) + clothOffset(uv + vec2(0.0, eps));
      vec3 localNorm = normalize(cross(pU - displaced, pV - displaced));

      vClothNormal = normalize(normalMatrix * localNorm);
      vCrest = disp.z;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uMap;
    varying vec2 vUv;
    varying vec3 vClothNormal;
    varying float vCrest;

    void main() {
      vec3 tex = texture2D(uMap, vUv).rgb;
      vec3 norm = normalize(vClothNormal);
      if (!gl_FrontFacing) norm = -norm;

      vec3 sunDir = normalize(vec3(0.45, 0.55, 0.72));
      vec3 fillDir = normalize(vec3(-0.6, -0.2, 0.5));
      float diff = max(0.0, dot(norm, sunDir));
      float fill = max(0.0, dot(norm, fillDir));
      float sheen = pow(max(0.0, dot(reflect(-sunDir, norm), vec3(0.0, 0.0, 1.0))), 16.0);

      // Subtle woven textile crosshatch micro-grain
      float weave = 0.985 + 0.015 * sin(vUv.x * 480.0) * sin(vUv.y * 280.0);

      float shade = 0.48 + 0.58 * diff + 0.16 * fill + vCrest * 0.14;
      vec3 col = tex * shade * weave + vec3(0.75, 0.9, 1.0) * sheen * 0.18;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const clothGeo = new THREE.PlaneGeometry(FLAG_WIDTH, FLAG_HEIGHT, 64, 36);
const clothMesh = new THREE.Mesh(clothGeo, clothMat);
rig.add(clothMesh);

let mouseX = 0;
let mouseY = 0;
window.addEventListener('pointermove', (event) => {
  mouseX = (event.clientX / window.innerWidth) * 2 - 1;
  mouseY = (event.clientY / window.innerHeight) * 2 - 1;
});

const t0 = performance.now() / 1000;

function renderAt(elapsed) {
  const simTime = WARMUP + elapsed;
  uniforms.uTime.value = simTime;
  rig.rotation.y = TILT_YAW + Math.sin(simTime * 0.7) * 0.08 + mouseX * 0.16;
  rig.rotation.x = TILT_PITCH + Math.cos(simTime * 0.55) * 0.05 - mouseY * 0.1;

  const knots = 16.8 + Math.sin(simTime * 1.1) * 3.4;
  windEl.textContent = `${knots.toFixed(1)} kt`;
  phaseEl.textContent = `${((simTime * WIND_SPEED) % (Math.PI * 2)).toFixed(2)} rad`;

  renderer.render(scene, camera);
}

// Synchronous first render so Frame 0 is immediately visible.
renderAt(0);

document.fonts.ready.then(async () => {
  try {
    await document.fonts.load('800 184px "Mona Sans Var"');
  } catch {
    // use ready font fallback
  }
  paintFlag();
  texture.needsUpdate = true;
  renderAt(performance.now() / 1000 - t0);
});

function loop() {
  renderAt(performance.now() / 1000 - t0);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
