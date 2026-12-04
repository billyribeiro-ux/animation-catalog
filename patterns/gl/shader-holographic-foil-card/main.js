/**
 * Tilt-reactive holographic foil card shader.
 *
 * Combines a procedurally drawn high-resolution collector card texture (artwork + foil mask)
 * with a custom GLSL view-angle diffraction grating that sweeps rainbow stripes, radial
 * guilloche shimmers and micro-foil glints across the embossed card as the pointer tilts it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_Y = 0.56; // maximum horizontal yaw tilt in radians
const MAX_TILT_X = 0.38; // maximum vertical pitch tilt in radians
const GRATING_DENSITY = 7.5; // diagonal diffraction stripe frequency across the card
const FOIL_INTENSITY = 1.35; // luminance of holographic diffraction bands
const REST_TILT_Y = 0.36; // showcase yaw angle before pointer hover
const REST_TILT_X = -0.14; // showcase pitch angle before pointer hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const zone = document.querySelector('[data-card-zone]');
const rxEl = document.querySelector('[data-rx]');
const ryEl = document.querySelector('[data-ry]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth, stage.clientHeight);
renderer.setClearColor(0x000000, 0);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, stage.clientWidth / stage.clientHeight, 0.1, 30);
camera.position.set(0, 0, 6.2);

// Build procedural artwork + foil mask textures on offscreen canvases (no external assets needed).
function createCardTextures() {
  const W = 768;
  const H = 1080;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = W;
  colorCanvas.height = H;
  const ctx = colorCanvas.getContext('2d');

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mctx = maskCanvas.getContext('2d');

  // Card dark obsidian base.
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#171922');
  bg.addColorStop(0.55, '#0f1016');
  bg.addColorStop(1, '#181a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle base foil level across entire card (0.28) so ambient sheen touches the card everywhere.
  mctx.fillStyle = 'rgb(76, 76, 76)';
  mctx.fillRect(0, 0, W, H);

  // Inner metallic hairline border + corner brackets.
  const pad = 42;
  ctx.strokeStyle = '#d4d8e2';
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
  mctx.strokeStyle = 'rgb(255, 255, 255)';
  mctx.lineWidth = 6;
  mctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);

  // Concentric guilloche rose emblem in the center of the card.
  const cx = W * 0.5;
  const cy = H * 0.47;

  // Metallic halo medallion disc in foil mask.
  const discGrad = mctx.createRadialGradient(cx, cy, 24, cx, cy, 250);
  discGrad.addColorStop(0, 'rgb(255, 255, 255)');
  discGrad.addColorStop(0.75, 'rgb(225, 225, 225)');
  discGrad.addColorStop(1, 'rgb(76, 76, 76)');
  mctx.fillStyle = discGrad;
  mctx.beginPath();
  mctx.arc(cx, cy, 250, 0, Math.PI * 2);
  mctx.fill();

  // Concentric geometric rings + rosette petals.
  for (let ring = 0; ring < 5; ring++) {
    const r = 72 + ring * 40;
    ctx.strokeStyle = ring % 2 === 0 ? 'rgba(235, 240, 252, 0.85)' : 'rgba(180, 192, 215, 0.45)';
    ctx.lineWidth = ring === 4 ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Guilloche wave ring.
  ctx.strokeStyle = '#eef2fa';
  ctx.lineWidth = 2.2;
  mctx.strokeStyle = 'rgb(255, 255, 255)';
  mctx.lineWidth = 4;
  for (let layer = 0; layer < 2; layer++) {
    ctx.beginPath();
    mctx.beginPath();
    const baseR = layer === 0 ? 155 : 198;
    const amp = layer === 0 ? 22 : 14;
    const lobes = layer === 0 ? 12 : 24;
    for (let i = 0; i <= 360; i++) {
      const a = (i / 360) * Math.PI * 2;
      const rr = baseR + Math.sin(a * lobes + layer * 0.7) * amp;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) {
        ctx.moveTo(x, y);
        mctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
        mctx.lineTo(x, y);
      }
    }
    ctx.closePath();
    mctx.closePath();
    ctx.stroke();
    mctx.stroke();
  }

  // Center faceted prism diamond seal.
  ctx.fillStyle = '#e8ecf6';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 86);
  ctx.lineTo(cx + 62, cy);
  ctx.lineTo(cx, cy + 86);
  ctx.lineTo(cx - 62, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#141722';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 42);
  ctx.lineTo(cx + 30, cy);
  ctx.lineTo(cx, cy + 42);
  ctx.lineTo(cx - 30, cy);
  ctx.closePath();
  ctx.fill();

  // Horizontal holographic security ribbon band near bottom.
  ctx.fillStyle = 'rgba(220, 228, 244, 0.14)';
  ctx.fillRect(pad + 20, H - 235, W - (pad + 20) * 2, 74);
  mctx.fillStyle = 'rgb(245, 245, 245)';
  mctx.fillRect(pad + 20, H - 235, W - (pad + 20) * 2, 74);

  // Card typography (top header & bottom serial stamp).
  ctx.fillStyle = '#eef1f8';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('AURELIA ARCHIVE', pad + 32, pad + 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#a7b0c4';
  ctx.font = '500 22px ui-monospace, Menlo, monospace';
  ctx.fillText('SERIES IV', W - pad - 32, pad + 62);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5f7fc';
  ctx.font = '600 32px ui-monospace, Menlo, monospace';
  ctx.fillText('NO. 042 / 500', pad + 36, H - 188);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cfd6e6';
  ctx.font = '500 22px ui-monospace, Menlo, monospace';
  ctx.fillText('OPTICAL FOIL', W - pad - 36, H - 188);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#8b93a8';
  ctx.font = '500 18px ui-monospace, Menlo, monospace';
  ctx.fillText('ZURICH · PRISM EDITION · 2026', pad + 32, H - pad - 34);

  // Embossed text in foil mask.
  mctx.fillStyle = 'rgb(255, 255, 255)';
  mctx.font = '600 26px system-ui, -apple-system, sans-serif';
  mctx.fillText('AURELIA ARCHIVE', pad + 32, pad + 64);

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;

  const maskTex = new THREE.CanvasTexture(maskCanvas);
  maskTex.anisotropy = 4;

  return { colorTex, maskTex };
}

const { colorTex, maskTex } = createCardTextures();

// Rounded 3D card geometry with metallic edge bevel.
function createRoundedCardGeometry(w, h, r, depth) {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 14,
  });
  geo.center();

  // Normalize planar front/back UVs cleanly to [0, 1].
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + w * 0.5) / w;
    const v = (pos.getY(i) + h * 0.5) / h;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

const cardVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;

  void main() {
    vUv = uv;
    vLocalNormal = normal;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const cardFragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uColorMap;
  uniform sampler2D uMaskMap;
  uniform vec2 uTilt;
  uniform float uHover;
  uniform float uTime;
  uniform float uGratingDensity;
  uniform float uFoilIntensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalNormal;

  const float TWO_PI = 6.2831853;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  // Vivid cosine diffraction rainbow palette.
  vec3 rainbow(float t) {
    return 0.52 + 0.48 * cos(TWO_PI * (t + vec3(0.0, 0.33, 0.67)));
  }

  void main() {
    vec2 uv = clamp(vUv, 0.0, 1.0);
    vec3 baseCol = texture2D(uColorMap, uv).rgb;
    float foilMask = texture2D(uMaskMap, uv).r;

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Side metallic bevel rim gets crisp brushed silver shading.
    float isEdge = 1.0 - smoothstep(0.65, 0.92, abs(vLocalNormal.z));

    // Primary overhead studio light + tilt-coupled key light so diffraction bands sweep cleanly.
    vec3 L1 = normalize(vec3(0.45 - uTilt.y * 1.4, 0.72 + uTilt.x * 1.2, 1.05));
    vec3 L2 = normalize(vec3(-0.75 + uTilt.y * 0.9, -0.35 - uTilt.x * 0.8, 0.95));
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    // Build orthonormal card tangent frame in world space.
    vec3 worldUp = vec3(0.0, 1.0, 0.0);
    vec3 T = normalize(cross(worldUp, N));
    vec3 B = normalize(cross(N, T));

    // Diagonal micro-diffraction grating projected onto half-vector + card UV stripes.
    float diagCoord = uv.x * 1.15 + uv.y * 0.82;
    float radialCoord = length((uv - vec2(0.5, 0.53)) * vec2(1.0, 1.4));
    float gratingAngle = dot(T, H1) * 2.6 + dot(B, H1) * 1.8;

    // Sharp sweeping diffraction stripes that shift rapidly with card tilt.
    float bandPhase = diagCoord * uGratingDensity * 0.34
                    + gratingAngle * 1.65
                    + uTilt.y * 1.9 - uTilt.x * 1.4
                    + uTime * 0.06;
    vec3 diffStripes = rainbow(bandPhase);

    // Secondary concentric radial hologram shimmer inside the center medallion.
    float radialPhase = radialCoord * 4.2 - dot(T, H2) * 2.2 + uTilt.x * 2.1;
    vec3 diffRadial = rainbow(radialPhase);

    // Specular glare sweep travelling across the card face.
    float glareBand = exp(-pow((diagCoord - 0.95 + uTilt.y * 1.15 - uTilt.x * 0.85) * 4.2, 2.0));
    float spec1 = pow(max(0.0, dot(N, H1)), 28.0);
    float spec2 = pow(max(0.0, dot(N, H2)), 18.0);
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.2);

    // Fine holographic micro-glitter flakes.
    vec2 flakeCell = floor(uv * vec2(140.0, 195.0));
    float flakeRnd = hash21(flakeCell);
    float flakeFlash = pow(max(0.0, sin(flakeRnd * 40.0 + uTilt.y * 9.0 + uTilt.x * 7.0)), 18.0);
    vec3 glitter = rainbow(flakeRnd + bandPhase) * flakeFlash * foilMask * 0.9;

    // Fine diagonal metallic scanline micro-grooves.
    float grooves = 0.86 + 0.14 * sin((uv.x * 140.0 + uv.y * 110.0) * 1.6);

    float ndotl = 0.45 + 0.55 * max(0.0, dot(N, L1));
    vec3 holoMix = mix(diffStripes, diffRadial, smoothstep(0.38, 0.14, radialCoord) * 0.58);
    float holoStrength = (0.30 + 0.65 * glareBand + 0.55 * spec1 + 0.32 * spec2 + 0.35 * fresnel)
                       * foilMask * uFoilIntensity * grooves;

    vec3 faceCol = baseCol * (0.76 + 0.36 * ndotl)
                 + holoMix * holoStrength
                 + vec3(1.0, 0.98, 0.96) * (spec1 * 0.52 + glareBand * 0.22) * (0.4 + 0.6 * foilMask)
                 + glitter;

    // Brushed titanium edge rim.
    vec3 edgeCol = vec3(0.72, 0.74, 0.78) * (0.45 + 0.65 * max(0.0, dot(N, L1)))
                 + diffStripes * (0.35 + 0.4 * fresnel);

    vec3 col = mix(faceCol, edgeCol, isEdge);
    // Subtle hover brightness lift.
    col *= 1.0 + uHover * 0.08;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const cardUniforms = {
  uColorMap: { value: colorTex },
  uMaskMap: { value: maskTex },
  uTilt: { value: new THREE.Vector2(REST_TILT_X, REST_TILT_Y) },
  uHover: { value: 0 },
  uTime: { value: 0 },
  uGratingDensity: { value: GRATING_DENSITY },
  uFoilIntensity: { value: FOIL_INTENSITY },
};

const cardGeo = createRoundedCardGeometry(1.98, 2.78, 0.12, 0.036);
const cardMat = new THREE.ShaderMaterial({
  vertexShader: cardVertexShader,
  fragmentShader: cardFragmentShader,
  uniforms: cardUniforms,
});

const cardPivot = new THREE.Group();
cardPivot.position.set(0.75, 0, 0);
scene.add(cardPivot);

const cardMesh = new THREE.Mesh(cardGeo, cardMat);
cardPivot.add(cardMesh);

// Soft architectural shadow beneath the card on the light alabaster backdrop.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = 256;
shadowCanvas.height = 256;
const sctx = shadowCanvas.getContext('2d');
const sgrad = sctx.createRadialGradient(128, 128, 18, 128, 128, 118);
sgrad.addColorStop(0, 'rgba(20, 18, 15, 0.32)');
sgrad.addColorStop(0.55, 'rgba(20, 18, 15, 0.14)');
sgrad.addColorStop(1, 'rgba(20, 18, 15, 0)');
sctx.fillStyle = sgrad;
sctx.fillRect(0, 0, 256, 256);

const shadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, 4.0),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
);
shadowMesh.position.set(0.75, -0.18, -0.9);
scene.add(shadowMesh);

const state = {
  hovered: false,
  targetRx: REST_TILT_X,
  targetRy: REST_TILT_Y,
  targetZ: 0,
  rx: REST_TILT_X,
  ry: REST_TILT_Y,
  z: 0,
  hoverAmount: 0,
};

function updateTargetFromPointer(clientX, clientY) {
  const rect = zone.getBoundingClientRect();
  const nx = ((clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
  const ny = ((clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
  const cx = Math.max(-1, Math.min(1, nx));
  const cy = Math.max(-1, Math.min(1, ny));

  // At zone center (0,0), card levels nearly straight-on with a close-up cyan sheen,
  // distinctly different from both the angled showcase rest pose and off-center tilts.
  state.targetRy = cx * MAX_TILT_Y - 0.06;
  state.targetRx = cy * MAX_TILT_X + 0.08;
  state.targetZ = 0.42;
}

zone.addEventListener('pointerenter', (event) => {
  state.hovered = true;
  updateTargetFromPointer(event.clientX, event.clientY);
});

zone.addEventListener('pointermove', (event) => {
  state.hovered = true;
  updateTargetFromPointer(event.clientX, event.clientY);
});

zone.addEventListener('pointerleave', () => {
  state.hovered = false;
  state.targetRx = REST_TILT_X;
  state.targetRy = REST_TILT_Y;
  state.targetZ = 0;
});

function applyAndRender(seconds, dt) {
  const alpha = 1 - Math.exp(-Math.min(dt, 0.25) * 10.5);
  state.rx += (state.targetRx - state.rx) * alpha;
  state.ry += (state.targetRy - state.ry) * alpha;
  state.z += (state.targetZ - state.z) * alpha;
  state.hoverAmount += ((state.hovered ? 1 : 0) - state.hoverAmount) * alpha;

  cardPivot.rotation.x = state.rx;
  cardPivot.rotation.y = state.ry;
  cardPivot.position.z = state.z;

  shadowMesh.position.x = 0.75 - state.ry * 0.52;
  shadowMesh.position.y = -0.18 + state.rx * 0.42;
  shadowMesh.scale.setScalar(1.0 + state.z * 0.14);

  cardUniforms.uTilt.value.set(state.rx, state.ry);
  cardUniforms.uHover.value = state.hoverAmount;
  cardUniforms.uTime.value = seconds;

  const degX = (state.rx * 180) / Math.PI;
  const degY = (state.ry * 180) / Math.PI;
  rxEl.textContent = `${degX >= 0 ? '+' : ''}${degX.toFixed(1)}°`;
  ryEl.textContent = `${degY >= 0 ? '+' : ''}${degY.toFixed(1)}°`;

  renderer.render(scene, camera);
}

// Synchronous first frame in showcase rest pose.
applyAndRender(0, 0);

let lastMs = performance.now();
const startMs = lastMs;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.max(0.001, (now - lastMs) * 0.001);
  lastMs = now;
  applyAndRender((now - startMs) * 0.001, dt);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
