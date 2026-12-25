import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const COLS = 22;
const ROWS = 14;
const COUNT = COLS * ROWS;
const GALE_STRENGTH = 1.0;
const PLATE_URL = '/assets/abstract-07.jpg';

const RIG_W = 11.2;
const RIG_H = 7.0;
const RIG_Y = 0.22;
const CELL_W = RIG_W / COLS;
const CELL_H = RIG_H / ROWS;

const stage = document.querySelector('.stage');
const windEl = document.querySelector('[data-wind]');
const dotEl = document.querySelector('[data-dot]');
const regEl = document.querySelector('[data-reg]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 0, 16.5);
camera.lookAt(0, 0, 0);

// Subtle slate-blue studio backdrop plane behind the rig
const bgGeo = new THREE.PlaneGeometry(42, 24);
const bgMat = new THREE.ShaderMaterial({
  depthWrite: false,
  uniforms: {
    uProgress: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    varying vec2 vUv;
    uniform float uProgress;
    void main() {
      vec2 c = (vUv - 0.5) * vec2(1.4, 1.0);
      float d = length(c);
      vec3 top = mix(vec3(0.115, 0.155, 0.200), vec3(0.088, 0.112, 0.145), uProgress);
      vec3 bot = mix(vec3(0.062, 0.085, 0.115), vec3(0.052, 0.066, 0.088), uProgress);
      vec3 col = mix(bot, top, smoothstep(0.05, 0.92, vUv.y));
      col *= 1.0 - smoothstep(0.28, 0.95, d) * 0.36;
      // Subtle warm top-left maritime sunlight glow
      float glow = 1.0 - smoothstep(0.0, 0.72, length(vUv - vec2(0.22, 0.80)));
      col += vec3(0.055, 0.050, 0.042) * glow * (1.0 - uProgress * 0.45);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const bgMesh = new THREE.Mesh(bgGeo, bgMat);
bgMesh.position.z = -3.0;
scene.add(bgMesh);

// Rigging frame group (centered at RIG_Y)
const rigGroup = new THREE.Group();
rigGroup.position.set(0, RIG_Y, 0);
scene.add(rigGroup);

// Vertical taut dark-steel halyards + faint backing shadow lines
const halyardMat = new THREE.MeshBasicMaterial({
  color: 0x0b1016,
  transparent: true,
  opacity: 0.9,
});
const halyardShadowMat = new THREE.MeshBasicMaterial({
  color: 0x04070b,
  transparent: true,
  opacity: 0.42,
});
const halyardGeo = new THREE.PlaneGeometry(0.022, RIG_H + 0.56);
const halyardShGeo = new THREE.PlaneGeometry(0.045, RIG_H + 0.56);

const halyardsGroup = new THREE.Group();
for (let c = 0; c < COLS; c++) {
  const x = -RIG_W * 0.5 + c * CELL_W;
  const rope = new THREE.Mesh(halyardGeo, halyardMat);
  rope.position.set(x, 0, -0.02);
  halyardsGroup.add(rope);

  const sh = new THREE.Mesh(halyardShGeo, halyardShadowMat);
  sh.position.set(x + 0.08, -0.04, -0.22);
  halyardsGroup.add(sh);
}
// Closing right edge mast line
const endRope = new THREE.Mesh(halyardGeo, halyardMat);
endRope.position.set(RIG_W * 0.5, 0, -0.02);
halyardsGroup.add(endRope);

// Top & bottom anodized spars framing the signal rig
const sparMat = new THREE.MeshBasicMaterial({ color: 0x26313d });
const sparCapMat = new THREE.MeshBasicMaterial({ color: 0xc29362 });
const sparGeo = new THREE.PlaneGeometry(RIG_W + 0.5, 0.075);
const topSpar = new THREE.Mesh(sparGeo, sparMat);
topSpar.position.set(0, RIG_H * 0.5 + 0.28, -0.01);
const botSpar = new THREE.Mesh(sparGeo, sparMat);
botSpar.position.set(0, -RIG_H * 0.5 - 0.28, -0.01);
halyardsGroup.add(topSpar, botSpar);

// Small brass fairlead rivets along the top and bottom spars
const rivetGeo = new THREE.PlaneGeometry(0.048, 0.048);
for (let c = 0; c <= COLS; c++) {
  const x = -RIG_W * 0.5 + c * CELL_W;
  const rt = new THREE.Mesh(rivetGeo, sparCapMat);
  rt.position.set(x, RIG_H * 0.5 + 0.28, 0.01);
  const rb = new THREE.Mesh(rivetGeo, sparCapMat);
  rb.position.set(x, -RIG_H * 0.5 - 0.28, 0.01);
  halyardsGroup.add(rt, rb);
}
rigGroup.add(halyardsGroup);

// Deterministic pseudo-random helper
function seeded(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

// Subdivided pennant geometry with local origin at HOIST LEFT EDGE (x: 0..CELL_W, y: -CELL_H/2..CELL_H/2)
const baseGeo = new THREE.PlaneGeometry(CELL_W, CELL_H, 10, 4);
baseGeo.translate(CELL_W * 0.5, 0, 0);

const gridPos = new Float32Array(COUNT * 3);
const cellCoords = new Float32Array(COUNT * 2);
const flagColors = new Float32Array(COUNT * 3);
const seeds = new Float32Array(COUNT * 4);

const dummy = new THREE.Object3D();

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const i = r * COLS + c;
    // Place hoist edge on column halyard, vertically centered on row
    const gx = -RIG_W * 0.5 + c * CELL_W;
    const gy = RIG_H * 0.5 - (r + 0.5) * CELL_H;

    gridPos[i * 3 + 0] = gx;
    gridPos[i * 3 + 1] = gy;
    gridPos[i * 3 + 2] = 0;

    cellCoords[i * 2 + 0] = c;
    cellCoords[i * 2 + 1] = ROWS - 1 - r; // match GL UV bottom-to-top

    // Temporary fallback warm/slate palette until image loads
    flagColors[i * 3 + 0] = 0.85;
    flagColors[i * 3 + 1] = 0.82;
    flagColors[i * 3 + 2] = 0.76;

    seeds[i * 4 + 0] = seeded(i * 1.13 + 0.5);
    seeds[i * 4 + 1] = seeded(i * 2.41 + 3.1);
    seeds[i * 4 + 2] = seeded(i * 3.77 + 7.9);
    seeds[i * 4 + 3] = seeded(i * 5.09 + 11.4);
  }
}

const flagGeo = baseGeo.clone();
flagGeo.setAttribute('aGridPos', new THREE.InstancedBufferAttribute(gridPos, 3));
flagGeo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cellCoords, 2));
const colorAttr = new THREE.InstancedBufferAttribute(flagColors, 3);
flagGeo.setAttribute('aFlagColor', colorAttr);
flagGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));

const fallbackTex = new THREE.DataTexture(new Uint8Array([220, 212, 198, 255]), 1, 1);
fallbackTex.needsUpdate = true;

const commonVertDeform = /* glsl */ `
  // Shared physical wind wave + pennant taper math for cloth and cast shadow
  vec3 computeFlagPoint(
    vec3 localPos,
    vec3 anchor,
    vec4 seed,
    float progress,
    float gale,
    float time,
    float isShadow,
    out float waveSlopeX,
    out float waveSlopeY,
    out vec2 flagUvOut
  ) {
    float p = clamp(progress, 0.0, 1.0);
    // Wind calm curve: strong gale at 0, graceful breeze at 0.5, dead flat at 1.0
    float wind = pow(1.0 - p, 1.32) * gale;
    float disorder = pow(1.0 - p, 1.65);

    // Local coordinates along hoist -> fly
    float u = clamp(localPos.x / uCellSize.x, 0.0, 1.0);
    float v = localPos.y / (uCellSize.y * 0.5); // -1..1
    flagUvOut = vec2(u, v * 0.5 + 0.5);

    // Taper from full rectangular hoist into a classic signal pennant at wind > 0
    float taperAmt = smoothstep(0.0, 0.92, 1.0 - p);
    float pennantScaleY = mix(1.0, mix(0.92, 0.36 + 0.22 * seed.y, u), taperAmt * 0.88);
    // Subtle vertical shrinkage when whipping in open wind so halyard air gaps show clearly
    float gapScale = mix(1.0, 0.82 + 0.08 * seed.z, disorder);
    float xStretch = mix(1.0, 0.84 + 0.26 * seed.x, disorder);

    vec3 pos = vec3(localPos.x * xStretch, localPos.y * pennantScaleY * gapScale, 0.0);

    // Subtle fluttered pitch/yaw chaos around hoist axis
    float phase = seed.x * 6.28318 + time * (2.6 + seed.y * 1.4);
    float yaw = ((seed.z - 0.5) * 0.62 + sin(phase * 0.7) * 0.14) * disorder;
    float roll = ((seed.w - 0.5) * 0.76 + cos(phase * 0.55) * 0.12) * disorder;

    // Travelling cloth ripple along hoist -> fly (anchored tightly at u = 0)
    float waveEnv = pow(u, 1.15);
    float freq = mix(5.5, 11.5, disorder);
    float amp = mix(0.0, 0.22 + 0.10 * seed.w, wind);
    float arg1 = u * freq - phase * 0.9 + v * (1.2 + seed.z * 0.8);
    float arg2 = u * (freq * 1.85) - phase * 1.45 - v * 1.6;
    float zWave = (sin(arg1) * 0.72 + sin(arg2) * 0.28) * amp * waveEnv;

    // Secondary vertical whip at the fly tail
    float tailDrop = (-(0.11 + 0.12 * seed.y) * wind + sin(arg1 * 0.8) * 0.09 * wind) * u * u;
    pos.y += tailDrop;
    pos.z += zWave;

    // Analytical slope for crisp directional sunlight highlights on cloth folds
    waveSlopeX = (cos(arg1) * 0.72 * freq + cos(arg2) * 0.28 * freq * 1.85) * amp * waveEnv / max(uCellSize.x, 0.01);
    waveSlopeY = (cos(arg1) * 0.72 * 1.2 - cos(arg2) * 0.28 * 1.6) * amp * waveEnv / max(uCellSize.y * 0.5, 0.01);

    // Apply roll (Z) and yaw (Y) around hoist edge
    float cr = cos(roll);
    float sr = sin(roll);
    pos.xy = vec2(pos.x * cr - pos.y * sr, pos.x * sr + pos.y * cr);

    float cy = cos(yaw);
    float sy = sin(yaw);
    pos.xz = vec2(pos.x * cy + pos.z * sy, -pos.x * sy + pos.z * cy);

    // Slight crosswind horizontal & vertical jitter out of strict grid alignment
    vec2 jitter = vec2(
      (seed.x - 0.35) * 0.22 + 0.08 * sin(phase),
      (seed.y - 0.5) * 0.18
    ) * disorder;

    vec3 worldP = anchor + pos + vec3(jitter.x, jitter.y, 0.0);

    // Push fluttering flags forward slightly in Z to prevent z-fighting
    worldP.z += (seed.z - 0.5) * 0.08 * disorder + 0.02 * u * wind;

    if (isShadow > 0.5) {
      // Project onto backing wall slightly down-right along raking sunlight vector
      float lift = max(0.0, worldP.z + 0.25);
      worldP.x += 0.12 + lift * 0.42;
      worldP.y -= 0.10 + lift * 0.38;
      worldP.z = -0.20;
    }

    return worldP;
  }
`;

// Cast shadow layer behind flags (fast, crisp, zero shadow-map artifacts)
const shadowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  uniforms: {
    uProgress: { value: 0 },
    uGale: { value: GALE_STRENGTH },
    uTime: { value: 0 },
    uCellSize: { value: new THREE.Vector2(CELL_W, CELL_H) },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aGridPos;
    attribute vec4 aSeed;
    uniform float uProgress;
    uniform float uGale;
    uniform float uTime;
    uniform vec2 uCellSize;
    varying vec2 vFlagUv;
    varying float vNotch;
    ${commonVertDeform}
    void main() {
      float sx; float sy; vec2 fUv;
      vec3 p = computeFlagPoint(position, aGridPos, aSeed, uProgress, uGale, uTime, 1.0, sx, sy, fUv);
      vFlagUv = fUv;
      vNotch = aSeed.x;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;
    uniform float uProgress;
    varying vec2 vFlagUv;
    varying float vNotch;
    void main() {
      float alpha = (1.0 - smoothstep(0.55, 1.0, uProgress)) * 0.34;
      // Match swallowtail cutout so shadows mirror real pennant shapes
      float notchDepth = (1.0 - smoothstep(0.0, 0.90, uProgress)) * (0.28 + 0.14 * step(0.35, vNotch));
      float dFly = vFlagUv.x - (1.0 - notchDepth * (1.0 - abs(vFlagUv.y * 2.0 - 1.0)));
      if (dFly > 0.0) discard;
      gl_FragColor = vec4(0.015, 0.025, 0.04, alpha);
    }
  `,
});
const shadowMesh = new THREE.InstancedMesh(flagGeo, shadowMat, COUNT);
for (let i = 0; i < COUNT; i++) shadowMesh.setMatrixAt(i, dummy.matrix);
shadowMesh.frustumCulled = false;
rigGroup.add(shadowMesh);

// Main cloth signal pennant InstancedMesh
const flagMat = new THREE.ShaderMaterial({
  side: THREE.DoubleSide,
  uniforms: {
    uPlate: { value: fallbackTex },
    uProgress: { value: 0 },
    uGale: { value: GALE_STRENGTH },
    uTime: { value: 0 },
    uCellSize: { value: new THREE.Vector2(CELL_W, CELL_H) },
    uGrid: { value: new THREE.Vector2(COLS, ROWS) },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aGridPos;
    attribute vec2 aCell;
    attribute vec3 aFlagColor;
    attribute vec4 aSeed;

    uniform float uProgress;
    uniform float uGale;
    uniform float uTime;
    uniform vec2 uCellSize;
    uniform vec2 uGrid;

    varying vec2 vFlagUv;
    varying vec2 vPlateUv;
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vNotchSeed;
    varying float vDepthZ;
    varying float vHalyardShadow;

    ${commonVertDeform}

    void main() {
      float sx;
      float sy;
      vec2 fUv;
      vec3 p = computeFlagPoint(position, aGridPos, aSeed, uProgress, uGale, uTime, 0.0, sx, sy, fUv);

      // Analytical surface normal from cloth wave slope
      vec3 n = normalize(vec3(-sx * 0.42, -sy * 0.34, 1.0));
      vNormal = n;
      vFlagUv = fUv;
      vPlateUv = (aCell + fUv) / uGrid;
      vColor = aFlagColor;
      vNotchSeed = aSeed.x;
      vDepthZ = p.z;

      // Subtle oblique halyard shadow falling across the hoist edge of each flag
      vHalyardShadow = (1.0 - smoothstep(0.0, 0.16, fUv.x)) * (1.0 - smoothstep(0.65, 1.0, uProgress));

      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    precision highp float;

    uniform sampler2D uPlate;
    uniform float uProgress;

    varying vec2 vFlagUv;
    varying vec2 vPlateUv;
    varying vec3 vColor;
    varying vec3 vNormal;
    varying float vNotchSeed;
    varying float vDepthZ;
    varying float vHalyardShadow;

    void main() {
      float p = clamp(uProgress, 0.0, 1.0);
      float resolveMix = smoothstep(0.52, 0.96, p);
      float windAmt = 1.0 - p;

      // Classic maritime swallowtail notch at the fly end that closes flat at p = 1
      float notchDepth = (1.0 - smoothstep(0.0, 0.90, p)) * (0.28 + 0.14 * step(0.35, vNotchSeed));
      float dFly = vFlagUv.x - (1.0 - notchDepth * (1.0 - abs(vFlagUv.y * 2.0 - 1.0)));
      if (dFly > 0.0) discard;

      // Sample exact crisp photograph UV
      vec3 plateCol = texture2D(uPlate, clamp(vPlateUv, 0.002, 0.998)).rgb;

      // Signal flag carries ONE sampled solid color at rest, crossfading to full plate when settled
      vec3 baseCol = mix(vColor, plateCol, resolveMix);

      // Subtle stitched cotton-canvas weave texture
      float warp = sin(vFlagUv.x * 92.0) * 0.5 + 0.5;
      float weft = sin(vFlagUv.y * 44.0) * 0.5 + 0.5;
      float weave = (warp * 0.5 + weft * 0.5 - 0.5) * mix(0.045, 0.014, resolveMix);
      baseCol += weave;

      // Crisp off-white canvas hoist header tape & tiny brass grommets along left edge (fade out at p = 1)
      float tapeMask = (1.0 - smoothstep(0.048, 0.068, vFlagUv.x)) * (1.0 - smoothstep(0.42, 0.96, p));
      baseCol = mix(baseCol, vec3(0.90, 0.87, 0.80), tapeMask * 0.65);

      float gromTop = 1.0 - smoothstep(0.022, 0.042, length(vFlagUv - vec2(0.032, 0.82)));
      float gromBot = 1.0 - smoothstep(0.022, 0.042, length(vFlagUv - vec2(0.032, 0.18)));
      float gromMask = max(gromTop, gromBot) * (1.0 - smoothstep(0.35, 0.92, p));
      baseCol = mix(baseCol, vec3(0.76, 0.60, 0.34), gromMask * 0.9);

      // Subtle hem border line along top/bottom edge while wind blows
      float hem = max(
        1.0 - smoothstep(0.0, 0.06, vFlagUv.y),
        1.0 - smoothstep(0.94, 1.0, vFlagUv.y)
      );
      baseCol *= 1.0 - hem * 0.08 * windAmt;

      // Crisp raking marine sunlight + sky fill + soft cotton sheen
      vec3 N = normalize(vNormal);
      if (!gl_FrontFacing) N = -N;
      vec3 L = normalize(vec3(-0.48, 0.58, 0.66));
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      float ndl = max(dot(N, L), 0.0);
      float diff = mix(1.0, 0.58 + 0.56 * ndl, 0.34 + 0.66 * windAmt);
      float spec = pow(max(dot(N, H), 0.0), 14.0) * 0.18 * windAmt;

      // Halyard shadow band across hoist edge + subtle plate seam hairline at p = 1
      float seamLine = (1.0 - smoothstep(0.0, 0.024, vFlagUv.x)) * resolveMix * 0.065;
      float shadowShade = 1.0 - vHalyardShadow * 0.24 - seamLine;

      // Slight self-occlusion darkening near trailing edge of deeply tucked waves
      float foldAo = 1.0 + clamp(vDepthZ * 0.55, -0.16, 0.14) * windAmt;

      vec3 outCol = baseCol * diff * shadowShade * foldAo + vec3(1.0, 0.97, 0.92) * spec;
      gl_FragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
    }
  `,
});

const flagMesh = new THREE.InstancedMesh(flagGeo, flagMat, COUNT);
for (let i = 0; i < COUNT; i++) flagMesh.setMatrixAt(i, dummy.matrix);
flagMesh.frustumCulled = false;
rigGroup.add(flagMesh);

// Sample each grid cell's average RGB directly from the loaded plate image
function sampleFlagPalette(img) {
  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = COLS;
  sampleCanvas.height = ROWS;
  const ctx = sampleCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, COLS, ROWS);
  const data = ctx.getImageData(0, 0, COLS, ROWS).data;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const i = r * COLS + c;
      const idx = i * 4;
      flagColors[i * 3 + 0] = data[idx + 0] / 255;
      flagColors[i * 3 + 1] = data[idx + 1] / 255;
      flagColors[i * 3 + 2] = data[idx + 2] / 255;
    }
  }
  colorAttr.needsUpdate = true;
}

function updateReadout(p) {
  const knots = Math.round(gsap.utils.interpolate(34, 0, Math.pow(p, 0.9)));
  const reg = Math.round(gsap.utils.interpolate(10, 100, p));

  regEl.textContent = `${reg}%`;
  fillEl.style.transform = `scaleX(${p.toFixed(4)})`;

  if (p < 0.25) {
    windEl.textContent = `${knots} KT Gale`;
    dotEl.style.background = '#f0924b';
    stateEl.textContent = 'Disorder · Open Wind';
  } else if (p < 0.78) {
    windEl.textContent = `${knots} KT Fresh`;
    dotEl.style.background = '#d8bc78';
    stateEl.textContent = 'Settling · Partial Sync';
  } else {
    windEl.textContent = `${String(knots).padStart(2, '0')} KT Calm`;
    dotEl.style.background = '#7fbba3';
    stateEl.textContent = 'Registered · Full Plate';
  }
}

const proxy = { p: 0 };

function render() {
  renderer.render(scene, camera);
}

function applyProgress(p) {
  bgMat.uniforms.uProgress.value = p;
  flagMat.uniforms.uProgress.value = p;
  shadowMat.uniforms.uProgress.value = p;
  // Slightly soften the visible mast cables as the plate resolves edge-to-edge
  halyardMat.opacity = gsap.utils.interpolate(0.92, 0.28, Math.pow(p, 1.5));
  halyardShadowMat.opacity = gsap.utils.interpolate(0.45, 0.04, Math.pow(p, 1.3));
  updateReadout(p);
  render();
}

const loader = new THREE.TextureLoader();
loader.load(PLATE_URL, (tex) => {
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  flagMat.uniforms.uPlate.value = tex;
  if (tex.image) {
    sampleFlagPalette(tex.image);
  }
  applyProgress(proxy.p);
});

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (prefersReduced) {
  applyProgress(1);
  window.addEventListener('scroll', () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    proxy.p = gsap.utils.clamp(0, 1, window.scrollY / maxScroll);
    applyProgress(proxy.p);
  }, { passive: true });
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '[data-track]',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
    },
    onUpdate: () => applyProgress(proxy.p),
  });

  // Gentle live flutter scaled down to zero when wind calms at scroll end
  const startTime = performance.now();
  function tick(now) {
    const t = (now - startTime) / 1000;
    flagMat.uniforms.uTime.value = t;
    shadowMat.uniforms.uTime.value = t;
    render();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(w, h);
  render();
});

applyProgress(0);
