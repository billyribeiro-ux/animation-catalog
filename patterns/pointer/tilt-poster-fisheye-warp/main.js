/**
 * Fisheye poster warp: a Swiss exhibition poster is composited onto a high-DPI canvas texture
 * and rendered on a 3D Three.js mesh with a custom spherical fisheye shader centered on the
 * pointer. Hovering lifts the bulge strength smoothly and tilts the poster toward the cursor.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const WARP_STRENGTH = 0.72; // peak fisheye bulge intensity under the pointer
const LENS_RADIUS = 0.44; // normalized radius of the spherical magnification field
const CHROMA_SHIFT = 0.016; // subtle RGB dispersion near the curved lens shoulder
const TILT_MAX = 0.22; // maximum poster tilt in radians on hover
const DAMP_RATE = 9.5; // framerate-independent exponential follow rate (per second)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-poster-stage]');
const posReadout = document.querySelector('[data-readout-pos]');
const bulgeReadout = document.querySelector('[data-readout-bulge]');

// Render the Swiss exhibition poster onto an offscreen canvas so typography, grid lines, and
// photography all bend organically together inside the WebGL fisheye shader.
const posterCanvas = document.createElement('canvas');
posterCanvas.width = 960;
posterCanvas.height = 1280;
const pctx = posterCanvas.getContext('2d');

let artImage = null;

function drawPoster() {
  const w = posterCanvas.width;
  const h = posterCanvas.height;

  // Warm Swiss poster stock
  pctx.fillStyle = '#f8f5ee';
  pctx.fillRect(0, 0, w, h);

  // Subtle architectural grid lines so the fisheye curve reads immediately anywhere on the sheet
  pctx.strokeStyle = 'rgba(20, 19, 17, 0.14)';
  pctx.lineWidth = 2;
  const cols = 8;
  const rows = 10;
  for (let i = 1; i < cols; i++) {
    const x = (w / cols) * i;
    pctx.beginPath();
    pctx.moveTo(x, 48);
    pctx.lineTo(x, h - 48);
    pctx.stroke();
  }
  for (let j = 1; j < rows; j++) {
    const y = (h / rows) * j;
    pctx.beginPath();
    pctx.moveTo(48, y);
    pctx.lineTo(w - 48, y);
    pctx.stroke();
  }

  // Outer poster border rule
  pctx.strokeStyle = '#151412';
  pctx.lineWidth = 4;
  pctx.strokeRect(48, 48, w - 96, h - 96);

  // Header metadata row
  pctx.fillStyle = '#151412';
  pctx.font = '600 22px "Inter Var", system-ui, sans-serif';
  pctx.fillText('KUNSTHALLE BASEL', 78, 102);
  pctx.textAlign = 'right';
  pctx.fillText('14 OKT — 28 NOV', w - 78, 102);
  pctx.textAlign = 'left';

  // Bold monumental Swiss display title
  pctx.fillStyle = '#151412';
  pctx.font = '800 132px "Mona Sans Var", system-ui, sans-serif';
  pctx.fillText('KINETIK', 74, 242);
  pctx.fillStyle = '#d9381e';
  pctx.font = '800 132px "Mona Sans Var", system-ui, sans-serif';
  pctx.fillText('FORM 04', 74, 368);

  // Central framed artwork panel
  const frameX = 78;
  const frameY = 416;
  const frameW = w - 156;
  const frameH = 528;

  pctx.save();
  pctx.beginPath();
  pctx.rect(frameX, frameY, frameW, frameH);
  pctx.clip();

  if (artImage) {
    const imgAspect = artImage.width / artImage.height;
    const boxAspect = frameW / frameH;
    let drawW = frameW;
    let drawH = frameH;
    let ox = frameX;
    let oy = frameY;
    if (imgAspect > boxAspect) {
      drawW = frameH * imgAspect;
      ox = frameX - (drawW - frameW) * 0.5;
    } else {
      drawH = frameW / imgAspect;
      oy = frameY - (drawH - frameH) * 0.5;
    }
    pctx.drawImage(artImage, ox, oy, drawW, drawH);
  } else {
    const grad = pctx.createLinearGradient(frameX, frameY, frameX + frameW, frameY + frameH);
    grad.addColorStop(0, '#18191e');
    grad.addColorStop(0.55, '#d9381e');
    grad.addColorStop(1, '#121318');
    pctx.fillStyle = grad;
    pctx.fillRect(frameX, frameY, frameW, frameH);
  }

  // Swiss geometric concentric rings and meridian crosshair over the artwork
  const cx = frameX + frameW * 0.5;
  const cy = frameY + frameH * 0.5;
  pctx.strokeStyle = 'rgba(248, 245, 238, 0.72)';
  pctx.lineWidth = 3;
  [70, 140, 210, 280].forEach((radius) => {
    pctx.beginPath();
    pctx.arc(cx, cy, radius, 0, Math.PI * 2);
    pctx.stroke();
  });
  pctx.fillStyle = '#d9381e';
  pctx.beginPath();
  pctx.arc(cx, cy, 24, 0, Math.PI * 2);
  pctx.fill();

  pctx.strokeStyle = 'rgba(248, 245, 238, 0.45)';
  pctx.lineWidth = 2;
  pctx.beginPath();
  pctx.moveTo(frameX, cy);
  pctx.lineTo(frameX + frameW, cy);
  pctx.moveTo(cx, frameY);
  pctx.lineTo(cx, frameY + frameH);
  pctx.stroke();
  pctx.restore();

  pctx.strokeStyle = '#151412';
  pctx.lineWidth = 3;
  pctx.strokeRect(frameX, frameY, frameW, frameH);

  // Lower Swiss typographic index columns
  pctx.fillStyle = '#151412';
  pctx.font = '700 28px "Mona Sans Var", system-ui, sans-serif';
  pctx.fillText('SPHERICAL REFRACTION', 78, 1002);
  pctx.fillText('OPTICAL ARCHIVE', 78, 1040);

  pctx.font = '500 21px "Inter Var", system-ui, sans-serif';
  pctx.fillStyle = '#433f39';
  pctx.fillText('01  CURVATURE STUDY', 78, 1106);
  pctx.fillText('02  GRID DISTORTION', 78, 1140);
  pctx.fillText('03  LENSMAN INDEX', 78, 1174);

  pctx.fillStyle = '#151412';
  pctx.textAlign = 'right';
  pctx.font = '700 96px "Mona Sans Var", system-ui, sans-serif';
  pctx.fillText('04', w - 78, 1176);
  pctx.textAlign = 'left';

  // Precision checkerboard bar at lower left to accentuate radial bending
  const cell = 18;
  for (let c = 0; c < 14; c++) {
    for (let r = 0; r < 2; r++) {
      pctx.fillStyle = (c + r) % 2 === 0 ? '#151412' : '#d9381e';
      pctx.fillRect(78 + c * cell, 1196 + r * cell, cell, cell);
    }
  }
}

drawPoster();

const posterTexture = new THREE.CanvasTexture(posterCanvas);
posterTexture.colorSpace = THREE.SRGBColorSpace;
posterTexture.anisotropy = 4;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 3 / 4, 0.1, 30);
camera.position.set(0, 0, 5.2);

const posterAspect = posterCanvas.width / posterCanvas.height;
const posterHeight = 2.65;
const posterWidth = posterHeight * posterAspect;

const uniforms = {
  uMap: { value: posterTexture },
  uPointer: { value: new THREE.Vector2(0.5, 0.5) },
  uStrength: { value: 0.0 },
  uRadius: { value: LENS_RADIUS },
  uChroma: { value: CHROMA_SHIFT },
  uAspect: { value: posterAspect },
};

const vertexShader = /* glsl */ `
  uniform vec2 uPointer;
  uniform float uStrength;
  uniform float uRadius;
  uniform float uAspect;
  varying vec2 vUv;
  varying float vDome;

  void main() {
    vUv = uv;
    vec3 pos = position;
    vec2 delta = (uv - uPointer) * vec2(uAspect, 1.0);
    float dist = length(delta);
    float dome = smoothstep(uRadius * 1.15, 0.0, dist);
    vDome = dome * uStrength;
    pos.z += dome * dome * 0.38 * uStrength;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uPointer;
  uniform float uStrength;
  uniform float uRadius;
  uniform float uChroma;
  uniform float uAspect;
  varying vec2 vUv;
  varying float vDome;

  vec2 fisheyeUv(vec2 uv, float strength) {
    vec2 aspectVec = vec2(uAspect, 1.0);
    vec2 delta = (uv - uPointer) * aspectVec;
    float dist = length(delta);
    if (dist < uRadius && dist > 0.0001) {
      float norm = dist / uRadius;
      // Spherical barrel bulge: magnifies center, compresses rim smoothly
      float warped = pow(norm, 1.0 + strength * 1.35);
      float blend = mix(norm, warped, smoothstep(1.0, 0.0, norm * 0.92));
      vec2 displaced = uPointer + (delta / dist) * (blend * uRadius) / aspectVec;
      return clamp(displaced, 0.002, 0.998);
    }
    return uv;
  }

  void main() {
    vec2 delta = (vUv - uPointer) * vec2(uAspect, 1.0);
    float dist = length(delta);
    float rim = smoothstep(uRadius * 0.2, uRadius * 0.95, dist) * smoothstep(uRadius * 1.12, uRadius * 0.72, dist);

    vec2 uvR = fisheyeUv(vUv, uStrength * (1.0 + uChroma * 14.0));
    vec2 uvG = fisheyeUv(vUv, uStrength);
    vec2 uvB = fisheyeUv(vUv, uStrength * (1.0 - uChroma * 14.0));

    float r = texture2D(uMap, uvR).r;
    float g = texture2D(uMap, uvG).g;
    float b = texture2D(uMap, uvB).b;
    vec3 color = vec3(r, g, b);

    // Specular glass dome sheen & subtle darkening along the fisheye shoulder
    vec2 lightDir = normalize(vec2(-0.35, 0.45));
    float spec = pow(max(0.0, 1.0 - length(delta - lightDir * (uRadius * 0.28)) / (uRadius * 0.62)), 3.2);
    color += vec3(1.0, 0.98, 0.94) * spec * 0.28 * uStrength;
    color -= vec3(0.08, 0.06, 0.05) * rim * 0.55 * uStrength;

    // Crisp rim glint marking the boundary of the spherical lens
    float ring = smoothstep(0.022, 0.0, abs(dist - uRadius * 0.94));
    color += vec3(0.95, 0.34, 0.18) * ring * 0.26 * uStrength;

    gl_FragColor = vec4(color, 1.0);
  }
`;

// Soft drop shadow card behind the poster so 3D tilt reads crisply on warm gallery paper
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 30, 128, 128, 124);
sgrad.addColorStop(0, 'rgba(20, 18, 14, 0.28)');
sgrad.addColorStop(0.7, 'rgba(20, 18, 14, 0.1)');
sgrad.addColorStop(1, 'rgba(20, 18, 14, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);

const shadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(posterWidth * 1.18, posterHeight * 1.14),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
);
shadowMesh.position.set(0.08, -0.1, -0.35);
scene.add(shadowMesh);

const posterMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(posterWidth, posterHeight, 64, 80),
  new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }),
);
scene.add(posterMesh);

const state = {
  hovered: false,
  targetX: 0.5,
  targetY: 0.5,
  curX: 0.5,
  curY: 0.5,
  strength: 0,
  rotX: 0,
  rotY: 0,
};

function resize() {
  const width = Math.max(1, stage.clientWidth);
  const height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}

new ResizeObserver(resize).observe(stage);
resize();

// Load local exhibition image and refresh the canvas texture once ready
const img = new Image();
img.src = '/assets/abstract-02.jpg';
img.onload = () => {
  artImage = img;
  drawPoster();
  posterTexture.needsUpdate = true;
  renderer.render(scene, camera);
};
document.fonts.ready.then(() => {
  drawPoster();
  posterTexture.needsUpdate = true;
  renderer.render(scene, camera);
});

function updatePointer(event) {
  const rect = stage.getBoundingClientRect();
  state.hovered = true;
  state.targetX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  state.targetY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
}

stage.addEventListener('pointerenter', updatePointer);
stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.targetX = 0.5;
  state.targetY = 0.5;
});

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.4, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-DAMP_RATE * dt);

  state.curX += (state.targetX - state.curX) * alpha;
  state.curY += (state.targetY - state.curY) * alpha;
  const targetStrength = state.hovered ? WARP_STRENGTH : 0;
  state.strength += (targetStrength - state.strength) * alpha;

  const targetRotY = state.hovered ? (state.curX - 0.5) * 2 * TILT_MAX : 0;
  const targetRotX = state.hovered ? (state.curY - 0.5) * 2 * TILT_MAX : 0;
  state.rotX += (targetRotX - state.rotX) * alpha;
  state.rotY += (targetRotY - state.rotY) * alpha;

  posterMesh.rotation.x = state.rotX;
  posterMesh.rotation.y = state.rotY;
  posterMesh.position.z = state.strength * 0.22;
  shadowMesh.position.x = 0.06 - state.rotY * 0.45;
  shadowMesh.position.y = -0.08 + state.rotX * 0.45;

  uniforms.uPointer.value.set(state.curX, 1.0 - state.curY);
  uniforms.uStrength.value = state.strength;

  posReadout.textContent = `${state.curX.toFixed(2)} · ${state.curY.toFixed(2)}`;
  bulgeReadout.textContent = `${(1 + state.strength * 1.4).toFixed(2)}×`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// Synchronous first frame so software WebGL capture never lands on an empty canvas
renderer.render(scene, camera);
requestAnimationFrame(frame);
