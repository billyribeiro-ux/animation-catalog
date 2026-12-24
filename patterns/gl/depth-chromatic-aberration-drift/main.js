/**
 * Depth-driven chromatic aberration across a row of five olive and amber glass bottles
 * on a grey table. Renders the 3D scene and a linear view-space depth buffer into offscreen
 * targets, then applies a post-processing dispersion shader whose RGB fringe grows with
 * each pixel's distance from the active focus plane.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// --- Tunables ---------------------------------------------------------------------------------
const MAX_FRINGE = 0.0155; // max UV chromatic separation at farthest out-of-focus plane
const FOCUS_LERP = 9.0; // responsiveness of focus plane transitions (1/s)
const FOCUS_DEADZONE = 0.042; // normalized depth band around focus plane that stays crisp
const BOKEH_SOFTNESS = 0.0032; // subtle optical softening coupled with chromatic fringe
// ---------------------------------------------------------------------------------------------

const BOTTLES = [
  { id: '01', name: 'Olive Bordeaux', glass: 'olive', distLabel: '1.6 m · front', swatch: '#4f6d2c', x: 2.55, z: 2.35, scaleY: 1.02, radius: 0.48, vintage: '1994', vol: '750 ML' },
  { id: '02', name: 'Amber Apothecary', glass: 'amber', distLabel: '2.5 m · near', swatch: '#b35c16', x: 1.25, z: 1.15, scaleY: 0.94, radius: 0.50, vintage: '1988', vol: '500 ML' },
  { id: '03', name: 'Olive Riesling', glass: 'olive', distLabel: '3.4 m · mid', swatch: '#476428', x: 0.0, z: 0.0, scaleY: 1.08, radius: 0.45, vintage: '2001', vol: '750 ML' },
  { id: '04', name: 'Amber Cordial', glass: 'amber', distLabel: '4.3 m · far', swatch: '#a85114', x: -1.32, z: -1.25, scaleY: 0.98, radius: 0.50, vintage: '1979', vol: '700 ML' },
  { id: '05', name: 'Olive Reserve', glass: 'olive', distLabel: '5.2 m · back', swatch: '#3d5822', x: -2.65, z: -2.55, scaleY: 1.10, radius: 0.49, vintage: '1983', vol: '750 ML' },
];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('[data-stage]');
const focusNameEl = document.querySelector('[data-focus-name]');
const focusDistEl = document.querySelector('[data-focus-dist]');
const swatchEl = document.querySelector('[data-swatch]');
const ticksHost = document.querySelector('[data-ticks]');

const tickEls = BOTTLES.map((b) => {
  const el = document.createElement('span');
  el.className = 'tick';
  el.textContent = b.id;
  ticksHost.appendChild(el);
  return el;
});

const width = window.innerWidth;
const height = window.innerHeight;
const dpr = Math.min(window.devicePixelRatio, 1.5);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(dpr);
renderer.setSize(width, height);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.88;
stage.appendChild(renderer.domElement);

// Main 3D scene
const scene = new THREE.Scene();
scene.background = new THREE.Color('#b8bdc4');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const NEAR = 4.0;
const FAR = 20.0;
const camera = new THREE.PerspectiveCamera(34, width / height, NEAR, FAR);
camera.position.set(0.1, 2.45, 11.7);
camera.lookAt(0.0, 1.72, 0.0);

// Grey architectural table with visible front surface
const tableGeo = new THREE.BoxGeometry(28, 0.6, 12);
const tableMat = new THREE.MeshStandardMaterial({
  color: '#7d838c',
  roughness: 0.82,
  metalness: 0.04,
});
const table = new THREE.Mesh(tableGeo, tableMat);
table.position.set(0, -0.3, 0.2);
scene.add(table);

// Subtle neutral grey studio backdrop wall behind the table
const wallGeo = new THREE.PlaneGeometry(36, 20);
const wallMat = new THREE.MeshStandardMaterial({
  color: '#aeb4bc',
  roughness: 0.96,
  metalness: 0.0,
});
const wall = new THREE.Mesh(wallGeo, wallMat);
wall.position.set(0, 8.5, -5.8);
scene.add(wall);

// Balanced studio lights: rich grey table & crisp specular highlights on olive/amber glass
scene.add(new THREE.HemisphereLight('#f2f4f7', '#5a6069', 0.62));
const keyLight = new THREE.DirectionalLight('#fff8ee', 1.25);
keyLight.position.set(4.5, 8.5, 6.5);
scene.add(keyLight);

const rimLeft = new THREE.DirectionalLight('#e4efff', 0.85);
rimLeft.position.set(-6.5, 5.2, 2.5);
scene.add(rimLeft);

const rimBack = new THREE.DirectionalLight('#ffffff', 0.55);
rimBack.position.set(0.5, 4.5, -5.0);
scene.add(rimBack);

// Soft contact shadow texture under each bottle
function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 58);
  g.addColorStop(0, 'rgba(20, 24, 30, 0.48)');
  g.addColorStop(0.55, 'rgba(20, 24, 30, 0.18)');
  g.addColorStop(1, 'rgba(20, 24, 30, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
const shadowTex = createContactShadowTexture();

// Crisp typographic bottle label texture (makes focus sharpness vs chromatic fringe unmistakable)
function createLabelTexture(info) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f2ede0';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = '#202328';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, c.width - 36, c.height - 36);

  ctx.strokeStyle = 'rgba(32, 35, 40, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 84);
  ctx.lineTo(c.width - 42, 84);
  ctx.moveTo(42, 244);
  ctx.lineTo(c.width - 42, 244);
  ctx.stroke();

  ctx.fillStyle = '#181b20';
  ctx.textAlign = 'center';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`LOT ${info.id}  ·  ${info.vintage}`, c.width / 2, 62);

  ctx.font = '700 44px Georgia, serif';
  ctx.fillText(info.name.split(' ')[1].toUpperCase(), c.width / 2, 162);

  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = info.glass === 'olive' ? '#395220' : '#8f440e';
  ctx.fillText(info.glass === 'olive' ? 'OLIVE GLASS' : 'AMBER GLASS', c.width / 2, 210);

  ctx.fillStyle = '#3a3f47';
  ctx.font = '600 18px ui-monospace, Menlo, monospace';
  ctx.fillText(`${info.vol}   ·   OPTICAL SERIES`, c.width / 2, 278);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// Glass materials (olive and amber)
const oliveGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#344c1d',
  roughness: 0.08,
  metalness: 0.12,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
  reflectivity: 1.0,
  envMapIntensity: 1.6,
});

const amberGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#8f440e',
  roughness: 0.08,
  metalness: 0.12,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
  reflectivity: 1.0,
  envMapIntensity: 1.6,
});

const corkMat = new THREE.MeshStandardMaterial({
  color: '#b89468',
  roughness: 0.85,
  metalness: 0.0,
});

// Lathe profile for a realistic tall glass bottle (~4.1 units high)
function createBottleGeometry(radius, scaleY) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 0.94, 0.0),
    new THREE.Vector2(radius, 0.14),
    new THREE.Vector2(radius, 2.28 * scaleY),
    new THREE.Vector2(radius * 0.96, 2.55 * scaleY),
    new THREE.Vector2(radius * 0.68, 2.86 * scaleY),
    new THREE.Vector2(radius * 0.34, 3.16 * scaleY),
    new THREE.Vector2(radius * 0.30, 3.78 * scaleY),
    new THREE.Vector2(radius * 0.36, 3.84 * scaleY),
    new THREE.Vector2(radius * 0.36, 3.96 * scaleY),
    new THREE.Vector2(radius * 0.28, 4.0 * scaleY),
    new THREE.Vector2(0.0, 4.0 * scaleY),
  ];
  return new THREE.LatheGeometry(pts, 40);
}

// Build the 5 bottles and record their normalized linear depth from the camera
const viewVec = new THREE.Vector3();
camera.updateMatrixWorld();
camera.matrixWorldInverse.copy(camera.matrixWorld).invert();

const bottleMeta = BOTTLES.map((info) => {
  const group = new THREE.Group();
  group.position.set(info.x, 0, info.z);

  const body = new THREE.Mesh(
    createBottleGeometry(info.radius, info.scaleY),
    info.glass === 'olive' ? oliveGlassMat : amberGlassMat
  );
  group.add(body);

  // Cork stopper
  const cork = new THREE.Mesh(
    new THREE.CylinderGeometry(info.radius * 0.25, info.radius * 0.23, 0.28, 20),
    corkMat
  );
  cork.position.y = 4.06 * info.scaleY;
  group.add(cork);

  // Wrapped front paper label
  const labelGeo = new THREE.CylinderGeometry(
    info.radius + 0.008,
    info.radius + 0.008,
    1.18 * info.scaleY,
    32,
    1,
    true,
    -Math.PI * 0.36,
    Math.PI * 0.72
  );
  const labelMat = new THREE.MeshStandardMaterial({
    map: createLabelTexture(info),
    roughness: 0.78,
    metalness: 0.0,
  });
  const label = new THREE.Mesh(labelGeo, labelMat);
  label.position.y = 1.28 * info.scaleY;
  group.add(label);

  // Contact shadow on the grey table
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(info.radius * 3.1, info.radius * 3.1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.006;
  group.add(shadow);

  scene.add(group);

  // Precompute normalized linear view-space depth of this bottle's center
  viewVec.set(info.x, 1.8, info.z).applyMatrix4(camera.matrixWorldInverse);
  const linearDepth = (-viewVec.z - NEAR) / (FAR - NEAR);

  return { info, group, linearDepth };
});

// Linear depth override material for exact view-space depth pass
const depthOverrideMat = new THREE.ShaderMaterial({
  uniforms: {
    uNear: { value: NEAR },
    uFar: { value: FAR },
  },
  vertexShader: /* glsl */ `
    varying float vViewZ;
    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      vViewZ = -mvPos.z;
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uNear;
    uniform float uFar;
    varying float vViewZ;
    void main() {
      float d = clamp((vViewZ - uNear) / (uFar - uNear), 0.0, 1.0);
      gl_FragColor = vec4(d, d, d, 1.0);
    }
  `,
});

// Offscreen render targets (color + linear depth)
function makeTarget(w, h) {
  return new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * dpr)), Math.max(1, Math.floor(h * dpr)), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
}
let colorTarget = makeTarget(width, height);
let depthTarget = makeTarget(width, height);

// Post-processing depth chromatic aberration shader
const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const postUniforms = {
  tColor: { value: colorTarget.texture },
  tDepth: { value: depthTarget.texture },
  uFocusDepth: { value: bottleMeta[0].linearDepth },
  uMaxFringe: { value: MAX_FRINGE },
  uDeadzone: { value: FOCUS_DEADZONE },
  uBokeh: { value: BOKEH_SOFTNESS },
};

const postMat = new THREE.ShaderMaterial({
  uniforms: postUniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    varying vec2 vUv;
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform float uFocusDepth;
    uniform float uMaxFringe;
    uniform float uDeadzone;
    uniform float uBokeh;

    void main() {
      vec3 centerCol = texture2D(tColor, vUv).rgb;
      float d = texture2D(tDepth, vUv).r;
      float signedCoc = d - uFocusDepth;

      // Only allow out-of-focus foreground silhouettes to bleed onto distant background pixels;
      // never bleed from a sharp in-focus bottle onto the wall behind it.
      float dL = texture2D(tDepth, vUv - vec2(0.011, 0.0)).r;
      float dR = texture2D(tDepth, vUv + vec2(0.011, 0.0)).r;
      float cocL = abs(dL - uFocusDepth);
      float cocR = abs(dR - uFocusDepth);

      float isSharpCenter = 1.0 - smoothstep(uDeadzone * 0.7, uDeadzone * 1.4, abs(signedCoc));
      float fgBleed = 0.0;
      if (dL < d - 0.04 && cocL > uDeadzone * 1.5) fgBleed = max(fgBleed, cocL);
      if (dR < d - 0.04 && cocR > uDeadzone * 1.5) fgBleed = max(fgBleed, cocR);

      // Suppress dispersion on the far studio wall unless an out-of-focus bottle bleeds over it
      float wallMask = smoothstep(0.84, 0.90, d);
      float effectiveCoc = mix(max(abs(signedCoc), fgBleed * 0.9), fgBleed, wallMask);
      effectiveCoc *= (1.0 - isSharpCenter);

      float blurAmt = smoothstep(uDeadzone, 0.42, effectiveCoc);

      if (blurAmt < 0.002) {
        gl_FragColor = vec4(centerCol, 1.0);
        return;
      }

      float dirSign = signedCoc >= 0.0 ? 1.0 : -1.0;
      vec2 dispDir = normalize(vec2(1.0, (vUv.y - 0.5) * 0.22)) * dirSign;
      vec2 shift = dispDir * blurAmt * uMaxFringe;
      vec2 perp = vec2(-dispDir.y, dispDir.x) * blurAmt * uBokeh;

      vec2 uvR = clamp(vUv + shift, vec2(0.001), vec2(0.999));
      vec2 uvB = clamp(vUv - shift, vec2(0.001), vec2(0.999));

      // Prevent background pixels from pulling dark channel ghosts off a sharp foreground bottle
      float depthR = texture2D(tDepth, uvR).r;
      float depthB = texture2D(tDepth, uvB).r;
      float rejectR = step(depthR + 0.04, d) * (1.0 - smoothstep(uDeadzone * 0.8, uDeadzone * 1.6, abs(depthR - uFocusDepth)));
      float rejectB = step(depthB + 0.04, d) * (1.0 - smoothstep(uDeadzone * 0.8, uDeadzone * 1.6, abs(depthB - uFocusDepth)));

      float rSample = (
        texture2D(tColor, uvR).r * 0.5 +
        texture2D(tColor, clamp(uvR + perp, vec2(0.001), vec2(0.999))).r * 0.25 +
        texture2D(tColor, clamp(uvR - perp, vec2(0.001), vec2(0.999))).r * 0.25
      );
      float gSample = (
        centerCol.g * 0.5 +
        texture2D(tColor, clamp(vUv + perp, vec2(0.001), vec2(0.999))).g * 0.25 +
        texture2D(tColor, clamp(vUv - perp, vec2(0.001), vec2(0.999))).g * 0.25
      );
      float bSample = (
        texture2D(tColor, uvB).b * 0.5 +
        texture2D(tColor, clamp(uvB + perp, vec2(0.001), vec2(0.999))).b * 0.25 +
        texture2D(tColor, clamp(uvB - perp, vec2(0.001), vec2(0.999))).b * 0.25
      );

      float r = mix(rSample, centerCol.r, rejectR);
      float b = mix(bSample, centerCol.b, rejectB);

      gl_FragColor = vec4(r, gSample, b, 1.0);
    }
  `,
});

postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

// Focus state: starts on front bottle (index 0) so initial load shows front crisp, back fringed
let currentFocusDepth = bottleMeta[0].linearDepth;
let targetFocusDepth = bottleMeta[0].linearDepth;
let activeIndex = 0;

function updateReadout(idx) {
  const info = BOTTLES[idx];
  focusNameEl.textContent = `${info.id} · ${info.name}`;
  focusDistEl.textContent = info.distLabel;
  swatchEl.style.background = info.swatch;
  tickEls.forEach((el, i) => el.classList.toggle('is-focus', i === idx));
}

function setFocusByNormalizedX(nx) {
  // Bottle 01 (front) sits on the right (nx ~ 0.78), Bottle 03 (mid) at center (0.50),
  // Bottle 05 (back) at left (nx ~ 0.24). Map pointer X cleanly across the 5 bottles.
  const t = Math.max(0, Math.min(1, (0.76 - nx) / 0.48));
  const idx = Math.round(t * (BOTTLES.length - 1));
  activeIndex = Math.max(0, Math.min(BOTTLES.length - 1, idx));
  targetFocusDepth = bottleMeta[activeIndex].linearDepth;
  if (reduced) {
    currentFocusDepth = targetFocusDepth;
  }
  updateReadout(activeIndex);
}

stage.addEventListener('pointermove', (e) => {
  const rect = stage.getBoundingClientRect();
  const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
  setFocusByNormalizedX(nx);
});

function renderFrame() {
  // Pass 1: Color render
  scene.overrideMaterial = null;
  renderer.setRenderTarget(colorTarget);
  renderer.render(scene, camera);

  // Pass 2: Linear view-space depth render
  const prevBg = scene.background;
  scene.background = new THREE.Color('#ffffff');
  scene.overrideMaterial = depthOverrideMat;
  renderer.setRenderTarget(depthTarget);
  renderer.render(scene, camera);
  scene.overrideMaterial = null;
  scene.background = prevBg;

  // Pass 3: Depth-driven chromatic aberration composite to screen
  postUniforms.uFocusDepth.value = currentFocusDepth;
  renderer.setRenderTarget(null);
  renderer.render(postScene, postCam);
}

updateReadout(0);
renderFrame();

let lastMs = performance.now();
function loop(nowMs) {
  const dt = Math.min(0.1, (nowMs - lastMs) / 1000);
  lastMs = nowMs;

  if (!reduced) {
    const alpha = 1 - Math.exp(-FOCUS_LERP * dt);
    currentFocusDepth += (targetFocusDepth - currentFocusDepth) * alpha;
  } else {
    currentFocusDepth = targetFocusDepth;
  }

  renderFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  colorTarget.dispose();
  depthTarget.dispose();
  colorTarget = makeTarget(w, h);
  depthTarget = makeTarget(w, h);
  postUniforms.tColor.value = colorTarget.texture;
  postUniforms.tDepth.value = depthTarget.texture;
  renderFrame();
});
