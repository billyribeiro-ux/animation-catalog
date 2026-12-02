/**
 * Holographic foil card: a beveled 3D card mesh rendered with a custom anisotropic
 * diffraction shader and procedural micro-engraved geometric guilloche texture. Tilts toward
 * the pointer while keeping a gentle ambient sway so the spectral sheen continuously travels.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_TILT_X = 0.44; // max vertical tilt in radians
const MAX_TILT_Y = 0.56; // max horizontal tilt in radians
const FOLLOW_SPEED = 7.5; // pointer smoothing rate
const AMBIENT_SWAY = 0.16; // continuous gentle tilt amplitude
const RAINBOW_STRENGTH = 1.15; // intensity of spectral thin-film diffraction
const GROOVE_DENSITY = 44.0; // frequency of micro-engraved geometric lattice
const CARD_OFFSET_X = 1.18; // horizontal placement to balance editorial copy
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const tiltReadout = document.querySelector('[data-tilt]');

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 50);
camera.position.set(0, 0, 7.6);

// Paint crisp card face graphics and micro-engraving mask to an offscreen canvas.
function makeCardTextures() {
  const w = 1024;
  const h = 640;

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = w;
  faceCanvas.height = h;
  const ctx = faceCanvas.getContext('2d');

  // Deep brushed titanium base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#141722');
  bg.addColorStop(0.5, '#1b1f2e');
  bg.addColorStop(1, '#10121a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushed lines
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < h; y += 3) {
    ctx.fillRect(0, y, w, 1);
  }

  // Border frame
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(28, 28, w - 56, h - 56, 28);
  ctx.stroke();

  // Concentric guilloche rose emblem on right side
  ctx.save();
  ctx.translate(w * 0.72, h * 0.5);
  ctx.strokeStyle = 'rgba(235, 242, 255, 0.55)';
  ctx.lineWidth = 1.5;
  for (let ring = 0; ring < 18; ring++) {
    ctx.beginPath();
    const rBase = 55 + ring * 8.2;
    const petals = 12;
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const r = rBase + Math.sin(a * petals + ring * 0.35) * (10 + ring * 0.65);
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();

  // Chip outline
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(82, 212, 118, 86, 14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(82, 242);
  ctx.lineTo(200, 242);
  ctx.moveTo(82, 268);
  ctx.lineTo(200, 268);
  ctx.moveTo(122, 212);
  ctx.lineTo(122, 298);
  ctx.moveTo(160, 212);
  ctx.lineTo(160, 298);
  ctx.stroke();

  // Card typography
  ctx.fillStyle = '#eef2ff';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('SOLSTICE  //  PRISM IV', 82, 112);

  ctx.fillStyle = 'rgba(218, 226, 248, 0.62)';
  ctx.font = '500 17px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('OPTICAL DIFFRACTION CREDENTIAL', 82, 148);

  ctx.fillStyle = '#f8faff';
  ctx.font = '500 34px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('4092  8814  0048  7190', 82, 430);

  ctx.fillStyle = 'rgba(220, 228, 246, 0.72)';
  ctx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText('HOLDER', 82, 505);
  ctx.fillText('VALID THRU', 410, 505);

  ctx.fillStyle = '#ffffff';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('ELENA VANCE', 82, 542);
  ctx.fillText('09 / 29', 410, 542);

  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;
  return faceTex;
}

// Build a rounded-rectangle beveled 3D card mesh with normalized planar UVs.
function makeCardGeometry(width, height, radius, depth) {
  const hw = width / 2;
  const hh = height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.032,
    bevelSegments: 3,
    curveSegments: 18,
  });
  geo.center();

  // Remap planar UVs into [0, 1] across the card face.
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + hw) / width, (y + hh) / height);
  }
  uv.needsUpdate = true;
  return geo;
}

const cardTex = makeCardTextures();

const foilMaterial = new THREE.ShaderMaterial({
  uniforms: {
    uMap: { value: cardTex },
    uTime: { value: 0 },
    uRainbow: { value: RAINBOW_STRENGTH },
    uGroove: { value: GROOVE_DENSITY },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;

    void main() {
      vUv = uv;
      vLocalPos = position;
      vec4 worldPos = modelMatrix * vec4(position, 1.0);
      vWorldPos = worldPos.xyz;
      vWorldNormal = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * worldPos;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uRainbow;
    uniform float uGroove;

    varying vec2 vUv;
    varying vec3 vWorldNormal;
    varying vec3 vWorldPos;
    varying vec3 vLocalPos;

    vec3 spectralPalette(float t) {
      vec3 a = vec3(0.55, 0.52, 0.58);
      vec3 b = vec3(0.45, 0.44, 0.42);
      vec3 c = vec3(1.0, 1.0, 1.0);
      vec3 d = vec3(0.02, 0.34, 0.68);
      return a + b * cos(6.2831853 * (c * t + d));
    }

    void main() {
      vec3 N = normalize(vWorldNormal);
      vec3 V = normalize(cameraPosition - vWorldPos);
      vec3 L1 = normalize(vec3(2.8, 3.6, 5.2));
      vec3 L2 = normalize(vec3(-3.6, -2.2, 4.0));

      vec4 tex = texture2D(uMap, clamp(vUv, 0.0, 1.0));
      float inkMask = smoothstep(0.22, 0.72, max(tex.r, max(tex.g, tex.b)));

      // Procedural micro-engraved geometric wave & diamond interference lattice
      vec2 p = (vUv - vec2(0.72, 0.5)) * vec2(1.6, 1.0);
      float rad = length(p);
      float ang = atan(p.y, p.x);
      float guilloche = sin(rad * uGroove * 2.1 + sin(ang * 12.0) * 1.4);
      float diamond = sin((vUv.x * 1.6 + vUv.y) * uGroove * 1.35) * sin((vUv.x * 1.6 - vUv.y) * uGroove * 1.35);
      float brushed = sin(vUv.y * 260.0 + sin(vUv.x * 24.0) * 0.5) * 0.5 + 0.5;
      float engraving = smoothstep(0.15, 0.95, abs(guilloche)) * 0.55 + (diamond * 0.5 + 0.5) * 0.45;

      // Perturb normal anisotropically with the micro-engraving
      vec3 T = normalize(cross(N, vec3(0.0, 1.0, 0.001)));
      vec3 B = normalize(cross(N, T));
      vec3 anisoN = normalize(N + T * (guilloche * 0.065) + B * (diamond * 0.055));

      float ndotv = clamp(dot(anisoN, V), 0.0, 1.0);
      float fresnel = pow(1.0 - ndotv, 2.8);

      vec3 H1 = normalize(L1 + V);
      vec3 H2 = normalize(L2 + V);
      float spec1 = pow(max(dot(anisoN, H1), 0.0), 42.0);
      float spec2 = pow(max(dot(anisoN, H2), 0.0), 22.0);

      // Anisotropic diffraction phase driven by view angle, surface normal and micro-grooves
      float viewShift = dot(V, T) * 1.9 + dot(V, B) * 1.4;
      float phase = viewShift + (1.0 - ndotv) * 1.65 + engraving * 0.42 + vUv.x * 0.65 - vUv.y * 0.35 + uTime * 0.14;
      vec3 rainbow = spectralPalette(phase);
      vec3 rainbowAlt = spectralPalette(phase + 0.36 + diamond * 0.25);

      // Travelling diagonal studio sheen band
      float bandPos = (vUv.x * 0.85 + vUv.y * 0.55) - (0.65 + dot(V, T) * 0.95 + sin(uTime * 0.9) * 0.12);
      float sheenBand = exp(-(bandPos * bandPos) * 18.0);
      float fineBand = exp(-((bandPos + 0.18) * (bandPos + 0.18)) * 65.0);

      // Combine metallic obsidian body, engraved holographic lines, and crisp typography
      vec3 baseMetal = tex.rgb * (0.62 + 0.45 * max(dot(N, L1), 0.0));
      float holoFactor = (0.28 + 0.72 * sheenBand + 0.55 * fresnel + 0.42 * inkMask) * uRainbow;
      vec3 holoGlow = mix(rainbow, rainbowAlt, brushed * 0.5 + 0.25) * (0.24 + 0.65 * engraving) * holoFactor;

      // Bevel edge metallic catchlight
      float edgeMask = 1.0 - smoothstep(0.03, 0.09, abs(vLocalPos.z));
      vec3 edgeRim = mix(vec3(0.75, 0.82, 0.95), rainbow, 0.65) * (0.55 + spec1) * edgeMask;

      vec3 color = baseMetal;
      color += holoGlow * (0.34 + 0.52 * inkMask);
      color += rainbow * fineBand * 0.65;
      color += vec3(0.95, 0.97, 1.0) * (spec1 * 0.85 + spec2 * 0.35);
      color += mix(vec3(0.7, 0.8, 1.0), rainbow, 0.5) * fresnel * 0.62;
      color += edgeRim * 0.7;

      // Keep crisp embossed text legible against intense sheen
      color = mix(color, vec3(0.97, 0.98, 1.0) + rainbow * 0.22, inkMask * 0.38);

      gl_FragColor = vec4(color, 1.0);
    }
  `,
});

const cardGroup = new THREE.Group();
const cardMesh = new THREE.Mesh(makeCardGeometry(3.48, 2.18, 0.16, 0.04), foilMaterial);
cardGroup.add(cardMesh);

// Subtle specular halo ring behind the card to ground it in 3D space
const haloGeo = new THREE.RingGeometry(1.92, 1.955, 96);
const haloMat = new THREE.MeshBasicMaterial({
  color: 0x7b8ec9,
  transparent: true,
  opacity: 0.22,
  side: THREE.DoubleSide,
});
const halo = new THREE.Mesh(haloGeo, haloMat);
halo.position.z = -0.75;
cardGroup.add(halo);

scene.add(cardGroup);

const pointer = { nx: -0.35, ny: 0.22, hovered: false };
const current = { rx: -0.14, ry: -0.28 };

function updateLayout() {
  const wide = window.innerWidth >= 860;
  cardGroup.position.set(wide ? CARD_OFFSET_X : 0, wide ? 0.02 : -0.35, 0);
  const scale = wide ? 1.0 : 0.78;
  cardGroup.scale.setScalar(scale);
}
updateLayout();

window.addEventListener('pointermove', (event) => {
  pointer.hovered = true;
  pointer.nx = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.ny = (event.clientY / window.innerHeight) * 2 - 1;
});

window.addEventListener('pointerleave', () => {
  pointer.hovered = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateLayout();
});

const startTime = performance.now();
let lastNow = startTime;

function renderFrame(nowMs) {
  const t = (nowMs - startTime) * 0.001;
  const dt = Math.min(0.1, Math.max(0.001, (nowMs - lastNow) * 0.001));
  lastNow = nowMs;

  const targetRy = (pointer.hovered ? pointer.nx * MAX_TILT_Y : -0.32) + Math.sin(t * 1.15) * AMBIENT_SWAY;
  const targetRx = (pointer.hovered ? pointer.ny * MAX_TILT_X : 0.14) + Math.cos(t * 0.85) * (AMBIENT_SWAY * 0.65);

  const blend = 1 - Math.exp(-FOLLOW_SPEED * dt);
  current.rx += (targetRx - current.rx) * blend;
  current.ry += (targetRy - current.ry) * blend;

  cardMesh.rotation.x = current.rx;
  cardMesh.rotation.y = current.ry;
  cardMesh.rotation.z = -current.ry * 0.14;
  cardMesh.position.y = Math.sin(t * 1.3) * 0.055;

  halo.rotation.z = t * 0.18;
  halo.rotation.y = current.ry * 0.35;

  foilMaterial.uniforms.uTime.value = t;

  const degY = (current.ry * 180) / Math.PI;
  const degX = (current.rx * 180) / Math.PI;
  const fmt = (v) => `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(1).padStart(4, '0')}°`;
  tiltReadout.textContent = `${fmt(degY)} / ${fmt(degX)}`;

  renderer.render(scene, camera);
}

// Synchronous first render before the animation loop starts
renderFrame(startTime);
renderer.setAnimationLoop(renderFrame);
