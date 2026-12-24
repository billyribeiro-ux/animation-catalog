/**
 * Holographic Foil Card Specular
 *
 * A 3D collector-edition metallic card rendered in WebGL with a custom diffraction grating
 * shader. Procedural canvas textures supply the embossed seal, micro-typography, and normal
 * height relief; pointer position tilts the card in perspective and sweeps rainbow foil
 * interference bands across the brushed silver surface.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_Y = 0.44; // max horizontal yaw in radians
const MAX_TILT_X = 0.26; // max vertical pitch in radians
const GRATING_PITCH = 140.0; // spatial frequency of micro-etched diffraction grooves
const FOIL_STRENGTH = 1.05; // peak spectral interference intensity
const TILT_DAMPING = 9.0; // exponential smoothing rate for pointer tilt
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const targetEl = document.querySelector('[data-target]');
const tiltOut = document.querySelector('[data-tilt]');
const bandOut = document.querySelector('[data-band]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0, 7.6);

/**
 * Build high-resolution embossed artwork & height-map textures on offscreen 2D canvases.
 * Channel R = height/emboss relief, G = foil grating mask, B = brushed metal mask.
 */
function buildCardTextures() {
  const w = 768;
  const h = 1104;

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = w;
  maskCanvas.height = h;
  const mctx = maskCanvas.getContext('2d');

  // Base background: subtle brushed metal (B=220), moderate foil (G=115), flat height (R=90)
  mctx.fillStyle = 'rgb(90, 115, 220)';
  mctx.fillRect(0, 0, w, h);

  // Outer recessed border groove
  mctx.strokeStyle = 'rgb(210, 240, 255)';
  mctx.lineWidth = 6;
  mctx.strokeRect(38, 38, w - 76, h - 76);

  mctx.strokeStyle = 'rgb(160, 200, 230)';
  mctx.lineWidth = 2;
  mctx.strokeRect(54, 54, w - 108, h - 108);

  // Corner guilloche brackets
  const corners = [
    [66, 66, 1, 1],
    [w - 66, 66, -1, 1],
    [66, h - 66, 1, -1],
    [w - 66, h - 66, -1, -1],
  ];
  mctx.strokeStyle = 'rgb(235, 255, 255)';
  mctx.lineWidth = 3;
  corners.forEach(([cx, cy, sx, sy]) => {
    mctx.beginPath();
    mctx.moveTo(cx, cy + sy * 44);
    mctx.lineTo(cx, cy);
    mctx.lineTo(cx + sx * 44, cy);
    mctx.stroke();
    mctx.beginPath();
    mctx.arc(cx + sx * 16, cy + sy * 16, 6, 0, Math.PI * 2);
    mctx.stroke();
  });

  // Central embossed sovereign seal (radial guilloche + concentric rings + star)
  const cx = w * 0.5;
  const cy = h * 0.455;

  // Radial sunburst rays inside seal
  mctx.save();
  mctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    mctx.strokeStyle = i % 2 === 0 ? 'rgb(225, 255, 240)' : 'rgb(155, 210, 220)';
    mctx.lineWidth = i % 2 === 0 ? 3.2 : 1.6;
    mctx.beginPath();
    mctx.moveTo(Math.cos(a) * 110, Math.sin(a) * 110);
    mctx.lineTo(Math.cos(a) * 214, Math.sin(a) * 214);
    mctx.stroke();
  }

  // Guilloche spirograph rosette
  mctx.strokeStyle = 'rgb(250, 255, 255)';
  mctx.lineWidth = 2.6;
  mctx.beginPath();
  for (let i = 0; i <= 360; i++) {
    const t = (i / 360) * Math.PI * 2;
    const r = 166 + 26 * Math.cos(12 * t);
    const px = Math.cos(t) * r;
    const py = Math.sin(t) * r;
    if (i === 0) mctx.moveTo(px, py);
    else mctx.lineTo(px, py);
  }
  mctx.closePath();
  mctx.stroke();

  // Concentric embossed rings
  [224, 212, 134, 112].forEach((r, idx) => {
    mctx.strokeStyle = idx % 2 === 0 ? 'rgb(255, 255, 255)' : 'rgb(185, 235, 245)';
    mctx.lineWidth = idx === 0 ? 5 : 3;
    mctx.beginPath();
    mctx.arc(0, 0, r, 0, Math.PI * 2);
    mctx.stroke();
  });

  // Eight-pointed compass star at center
  mctx.fillStyle = 'rgb(255, 255, 255)';
  mctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 96 : 36;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) mctx.moveTo(px, py);
    else mctx.lineTo(px, py);
  }
  mctx.closePath();
  mctx.fill();

  // Inner engraved diamond core
  mctx.fillStyle = 'rgb(120, 255, 200)';
  mctx.beginPath();
  mctx.arc(0, 0, 22, 0, Math.PI * 2);
  mctx.fill();
  mctx.restore();

  // Embossed header & footer lettering
  mctx.fillStyle = 'rgb(245, 255, 255)';
  mctx.textAlign = 'center';
  mctx.font = '600 22px "Inter Var", Inter, sans-serif';
  mctx.fillText('ATELIER  MINT  ·  PROOF  RESERVE', cx, 128);

  mctx.font = '700 42px "Inter Var", Inter, sans-serif';
  mctx.fillText('SOVEREIGN IV', cx, h - 220);

  mctx.fillStyle = 'rgb(200, 235, 245)';
  mctx.font = '500 20px ui-monospace, Menlo, monospace';
  mctx.fillText('NO. 014 / 250   ·   999.9 FINE Ag', cx, h - 166);

  // Horizontal rule lines
  mctx.fillStyle = 'rgb(220, 245, 255)';
  mctx.fillRect(110, h - 278, w - 220, 2);
  mctx.fillRect(180, h - 122, w - 360, 2);

  // Subtle geometric lattice in upper/lower margins
  mctx.strokeStyle = 'rgb(135, 195, 210)';
  mctx.lineWidth = 1.2;
  for (let x = 90; x <= w - 90; x += 28) {
    mctx.beginPath();
    mctx.moveTo(x, 158);
    mctx.lineTo(x + 14, 178);
    mctx.lineTo(x, 198);
    mctx.stroke();
  }

  const maskTex = new THREE.CanvasTexture(maskCanvas);
  maskTex.colorSpace = THREE.NoColorSpace;
  maskTex.anisotropy = 4;
  maskTex.needsUpdate = true;
  return maskTex;
}

/**
 * Create a rounded-rectangle card geometry with beveled thickness so edges catch metallic light.
 */
function createRoundedCardGeometry(width, height, radius, depth) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 4,
    curveSegments: 16,
  });
  geo.center();

  // Normalize UVs on the front face to [0, 1] x [0, 1]
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) + width * 0.5) / width;
    const v = (pos.getY(i) + height * 0.5) / height;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

const maskTex = buildCardTextures();
const cardGeo = createRoundedCardGeometry(2.58, 3.7, 0.16, 0.05);

const foilUniforms = {
  uMaskTex: { value: maskTex },
  uTime: { value: 0 },
  uTilt: { value: new THREE.Vector2(0, 0) },
  uFoilMix: { value: 0.16 },
  uSpectralShift: { value: 0.0 },
  uGratingPitch: { value: GRATING_PITCH },
  uFoilStrength: { value: FOIL_STRENGTH },
};

const cardMat = new THREE.ShaderMaterial({
  uniforms: foilUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalNormal;

    void main() {
      vUv = uv;
      vLocalNormal = normalize(normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMaskTex;
    uniform float uTime;
    uniform vec2 uTilt;
    uniform float uFoilMix;
    uniform float uSpectralShift;
    uniform float uGratingPitch;
    uniform float uFoilStrength;

    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying vec3 vWorldNormal;
    varying vec3 vLocalNormal;

    // Cosine spectral palette for thin-film & diffraction grating dispersion
    vec3 spectralColor(float phase) {
      vec3 a = vec3(0.54, 0.54, 0.56);
      vec3 b = vec3(0.46, 0.46, 0.44);
      vec3 c = vec3(1.0, 1.0, 1.0);
      vec3 d = vec3(0.00, 0.33, 0.67);
      return a + b * cos(6.283185 * (c * phase + d));
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec2 uv = clamp(vUv, 0.001, 0.999);
      vec3 texCenter = texture2D(uMaskTex, uv).rgb;
      float relief = texCenter.r;
      float foilMask = texCenter.g;

      // Finite-difference normal perturbation from embossed seal relief
      vec2 eps = vec2(1.0 / 768.0, 1.0 / 1104.0) * 1.8;
      float hL = texture2D(uMaskTex, uv - vec2(eps.x, 0.0)).r;
      float hR = texture2D(uMaskTex, uv + vec2(eps.x, 0.0)).r;
      float hD = texture2D(uMaskTex, uv - vec2(0.0, eps.y)).r;
      float hU = texture2D(uMaskTex, uv + vec2(0.0, eps.y)).r;

      float isFront = smoothstep(0.65, 0.95, abs(vLocalNormal.z));
      vec3 N = normalize(vWorldNormal);
      vec3 bump = vec3((hL - hR) * 2.4, (hD - hU) * 2.4, 0.0) * isFront;
      N = normalize(N + bump);

      vec3 V = normalize(cameraPosition - vWorldPos);

      // Fine horizontal brushed-metal micro-grain
      float brush = hash12(vec2(floor(uv.y * 520.0), floor(uv.x * 26.0))) * 0.5
                  + hash12(vec2(floor(uv.y * 920.0), floor(uv.x * 14.0))) * 0.5;
      float brushStretch = sin(uv.y * 420.0 + brush * 4.0) * 0.04;

      // Studio key + fill + rim lighting
      vec3 L1 = normalize(vec3(-2.6, 3.4, 4.8));
      vec3 L2 = normalize(vec3(3.4, -1.8, 3.6));
      vec3 L3 = normalize(vec3(0.2, 4.2, -2.0));

      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);

      float ndl1 = max(dot(N, L1), 0.0);
      float ndl2 = max(dot(N, L2), 0.0);
      float ndv = max(dot(N, V), 0.0);
      float fresnel = pow(1.0 - ndv, 3.2);

      // Anisotropic brushed silver specular
      float spec1 = pow(max(dot(N, H1), 0.0), 48.0) * (1.0 + brushStretch * 3.0);
      float spec2 = pow(max(dot(N, H2), 0.0), 26.0);
      float broadSheen = pow(max(dot(N, H1), 0.0), 8.0);

      // Base brushed platinum-silver metallic body (kept in mid-range so foil bands stay saturated)
      vec3 silverDark = vec3(0.085, 0.095, 0.115);
      vec3 silverMid = vec3(0.30, 0.33, 0.38);
      vec3 silverBright = vec3(0.76, 0.80, 0.86);

      vec3 baseMetal = mix(silverDark, silverMid, 0.32 + 0.55 * ndl1 + 0.22 * ndl2);
      baseMetal *= (0.88 + 0.16 * brush);
      // Embossed seal catches crisp brushed silver relief
      baseMetal += silverBright * (relief - 0.36) * 0.24 * isFront;
      baseMetal += silverBright * (spec1 * 0.42 + spec2 * 0.20 + broadSheen * 0.14);

      // Diagonal specular studio reflection band sweeping with tilt
      float sweepCoord = dot(uv - 0.5, vec2(0.84, -0.54)) - uTilt.x * 1.15 + uTilt.y * 0.55;
      float studioBand = exp(-pow(sweepCoord * 4.6, 2.0));
      baseMetal += vec3(0.65, 0.70, 0.78) * studioBand * 0.18 * isFront;

      // Micro-etched diffraction grating dispersion
      // Radial grating inside central seal, diagonal linear grating on outer field
      vec2 sealCenter = vec2(0.5, 0.545);
      vec2 dSeal = (uv - sealCenter) * vec2(1.0, 1.43);
      float sealDist = length(dSeal);
      float inSeal = 1.0 - smoothstep(0.24, 0.34, sealDist);

      float radialAngle = atan(dSeal.y, dSeal.x);
      float microGroove = sin(uv.x * uGratingPitch + uv.y * uGratingPitch * 0.65 + uTilt.x * 16.0) * 0.5 + 0.5;
      float radialGroove = sin(radialAngle * 24.0 + sealDist * 55.0 - uTilt.x * 10.0) * 0.5 + 0.5;
      float gratingTerm = mix(microGroove, radialGroove, inSeal);

      // Interference phase shifts strongly with view/tilt angle and surface position
      float phase = dot(uv - 0.5, vec2(1.25, 0.78))
                  + uTilt.x * 1.45
                  + uTilt.y * 0.85
                  + (1.0 - ndv) * 0.95
                  + uSpectralShift
                  + (relief - 0.35) * 0.32;

      vec3 rainbow = spectralColor(phase);
      // Rich saturated cyan-gold (tilt left) & magenta-emerald (tilt right) foil bands
      vec3 cyanGold = mix(vec3(0.05, 0.84, 0.96), vec3(0.98, 0.74, 0.18), smoothstep(-0.32, 0.32, sweepCoord));
      vec3 magentaEmerald = mix(vec3(0.92, 0.14, 0.72), vec3(0.08, 0.86, 0.54), smoothstep(-0.32, 0.32, -sweepCoord));
      vec3 tiltPalette = mix(magentaEmerald, cyanGold, smoothstep(-0.18, 0.18, -uTilt.x));
      vec3 foilColor = mix(rainbow, tiltPalette, 0.72);

      // Crisp luminous diffraction bands sweeping across the brushed metal
      float band1 = exp(-pow((sweepCoord + 0.08) * 3.0, 2.0));
      float band2 = exp(-pow((sweepCoord - 0.30) * 4.2, 2.0)) * 0.78;
      float band3 = exp(-pow((sweepCoord + 0.38) * 4.6, 2.0)) * 0.55;
      float foilEnvelope = (0.24 + 0.76 * clamp(band1 + band2 + band3, 0.0, 1.15)) * (0.72 + 0.28 * gratingTerm);

      float foilAmt = clamp(foilEnvelope * foilMask * uFoilMix * uFoilStrength * isFront, 0.0, 0.92);
      // Blend metallic surface into saturated prismatic foil instead of overexposing to white
      vec3 col = mix(baseMetal, foilColor * (0.48 + 0.52 * foilEnvelope + 0.35 * spec1), foilAmt * 0.84);
      // Prismatic edge catchlight on embossed seal ridges
      col += foilColor * pow(max(relief - 0.58, 0.0), 1.4) * uFoilMix * 0.58 * isFront;

      // Metallic bevel edge highlight
      float edgeRim = (1.0 - isFront) * (0.42 + 0.52 * fresnel + spec1 * 0.5);
      vec3 edgeColor = mix(vec3(0.62, 0.68, 0.76), foilColor, uFoilMix * 0.75) * edgeRim;
      col += edgeColor;

      // Fresnel rim catchlight & back-light
      col += mix(vec3(0.55, 0.62, 0.72), foilColor, uFoilMix * 0.82) * fresnel * 0.32;
      col += vec3(0.20, 0.25, 0.34) * max(dot(N, L3), 0.0) * 0.18;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const cardMesh = new THREE.Mesh(cardGeo, cardMat);
scene.add(cardMesh);

// Subtle charcoal velvet pedestal glow behind the card
const glowGeo = new THREE.PlaneGeometry(5.6, 5.6);
const glowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uTilt: foilUniforms.uTilt,
    uFoilMix: foilUniforms.uFoilMix,
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec2 uTilt;
    uniform float uFoilMix;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5;
      float d = length(p);
      float halo = smoothstep(0.5, 0.06, d) * 0.26;
      vec3 leftCol = vec3(0.18, 0.68, 0.82);
      vec3 rightCol = vec3(0.76, 0.26, 0.64);
      vec3 neutral = vec3(0.45, 0.50, 0.58);
      vec3 tint = mix(rightCol, leftCol, smoothstep(-0.22, 0.22, -uTilt.x));
      vec3 col = mix(neutral, tint, uFoilMix * 0.85);
      gl_FragColor = vec4(col, halo);
    }
  `,
});
const glowMesh = new THREE.Mesh(glowGeo, glowMat);
glowMesh.position.set(0, 0, -0.65);
scene.add(glowMesh);

// Position the card cleanly on the right-center of the 1280x720 composition
function layoutCard() {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  // Keep card centered at ~61.5% across viewport so left copy has generous clear dark ground
  const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5)) * camera.position.z;
  const halfWidth = halfHeight * aspect;
  const cardX = aspect > 1.15 ? halfWidth * 0.23 : halfWidth * 0.28;
  cardMesh.position.set(cardX, 0, 0);
  glowMesh.position.set(cardX, 0, -0.65);
  const scale = aspect < 1.1 ? 0.82 : 0.96;
  cardMesh.scale.setScalar(scale);
}
layoutCard();

// Pointer state: card center aligns with u = 0.40 of .card-stage so center hover tilts left
// (cyan-gold) and lower-left hover tilts right (magenta-emerald).
let hasPointer = false;
let targetTiltY = 0;
let targetTiltX = 0;
let targetFoilMix = 0.16;

let curTiltY = 0;
let curTiltX = 0;
let curFoilMix = 0.16;

function updatePointer(clientX, clientY) {
  const rect = targetEl.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const u = (clientX - rect.left) / rect.width;
  const v = (clientY - rect.top) / rect.height;
  const nx = THREE.MathUtils.clamp((u - 0.40) / 0.135, -1, 1);
  const ny = THREE.MathUtils.clamp((v - 0.54) / 0.22, -1, 1);

  hasPointer = true;
  targetTiltY = -nx * MAX_TILT_Y;
  targetTiltX = ny * MAX_TILT_X;
  targetFoilMix = 0.98;
}

targetEl.addEventListener('pointerenter', (e) => updatePointer(e.clientX, e.clientY));
targetEl.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY));
targetEl.addEventListener('pointerleave', () => {
  hasPointer = false;
  targetTiltY = 0;
  targetTiltX = 0;
  targetFoilMix = 0.16;
});

function updateReadout() {
  const degY = (curTiltY * 180) / Math.PI;
  const degX = (curTiltX * 180) / Math.PI;
  tiltOut.textContent = `${degY >= 0 ? '+' : ''}${degY.toFixed(1)}° / ${degX >= 0 ? '+' : ''}${degX.toFixed(1)}°`;
  if (curFoilMix < 0.35) {
    bandOut.textContent = 'Neutral Silver';
  } else if (curTiltY < -0.06) {
    bandOut.textContent = 'Cyan — Gold';
  } else if (curTiltY > 0.06) {
    bandOut.textContent = 'Magenta — Emerald';
  } else {
    bandOut.textContent = 'Prismatic Sweep';
  }
}

let lastMs = performance.now();

function renderFrame(nowMs) {
  const dt = Math.min((nowMs - lastMs) / 1000, 0.1);
  lastMs = nowMs;
  const t = nowMs / 1000;

  const alpha = reduced ? 1.0 : 1.0 - Math.exp(-TILT_DAMPING * dt);
  curTiltY += (targetTiltY - curTiltY) * alpha;
  curTiltX += (targetTiltX - curTiltX) * alpha;
  curFoilMix += (targetFoilMix - curFoilMix) * alpha;

  const idleFloat = reduced || hasPointer ? 0 : Math.sin(t * 1.4) * 0.03;
  cardMesh.rotation.y = curTiltY;
  cardMesh.rotation.x = curTiltX;
  cardMesh.position.y = idleFloat;

  foilUniforms.uTime.value = t;
  foilUniforms.uTilt.value.set(curTiltY, curTiltX);
  foilUniforms.uFoilMix.value = curFoilMix;
  foilUniforms.uSpectralShift.value = curTiltY * 0.65 - curTiltX * 0.35;

  updateReadout();
  renderer.render(scene, camera);
  requestAnimationFrame(renderFrame);
}

// Synchronous first render so initial frame is never blank under software WebGL
updateReadout();
renderer.render(scene, camera);
requestAnimationFrame(renderFrame);

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  layoutCard();
});
