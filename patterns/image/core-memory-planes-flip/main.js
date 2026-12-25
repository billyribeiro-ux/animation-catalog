import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const COLS = 42;
const ROWS = 26;
const TOTAL = COLS * ROWS;
const PITCH_X = 0.36;
const PITCH_Y = 0.36;
const PLANE_W = (COLS - 1) * PITCH_X;
const PLANE_H = (ROWS - 1) * PITCH_Y;
const WAVE_WIDTH = 0.14;

const canvas = document.getElementById('glCanvas');
const elAddr = document.getElementById('addrBus');
const elLatched = document.getElementById('latchedVal');
const elSense = document.getElementById('senseVal');
const elState = document.getElementById('statePill');
const elRail = document.getElementById('railFill');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 100);

const planeGroup = new THREE.Group();
scene.add(planeGroup);

// Dark phenolic / ceramic backplane chassis slightly recessed behind the woven matrix
const boardGeo = new THREE.BoxGeometry(PLANE_W + 1.5, PLANE_H + 1.35, 0.24);
const boardMat = new THREE.MeshBasicMaterial({ color: 0x160e09 });
const board = new THREE.Mesh(boardGeo, boardMat);
board.position.z = -0.26;
planeGroup.add(board);

// Subtle warm anodized edge frame rails
const frameEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(PLANE_W + 1.52, PLANE_H + 1.37, 0.26));
const frameMat = new THREE.LineBasicMaterial({ color: 0xa4632c, transparent: true, opacity: 0.55 });
const frameLines = new THREE.LineSegments(frameEdges, frameMat);
frameLines.position.z = -0.25;
planeGroup.add(frameLines);

// Inner recessed copper aperture outline
const innerOutline = new THREE.EdgesGeometry(new THREE.BoxGeometry(PLANE_W + 0.58, PLANE_H + 0.58, 0.04));
const innerLineMat = new THREE.LineBasicMaterial({ color: 0xe39644, transparent: true, opacity: 0.35 });
const innerLines = new THREE.LineSegments(innerOutline, innerLineMat);
innerLines.position.z = -0.14;
planeGroup.add(innerLines);

// Corner brass mounting posts
const postGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.32, 12);
postGeo.rotateX(Math.PI / 2);
const postMat = new THREE.MeshBasicMaterial({ color: 0xc2803e });
const cxOff = PLANE_W * 0.5 + 0.52;
const cyOff = PLANE_H * 0.5 + 0.45;
[
  [-cxOff, -cyOff],
  [cxOff, -cyOff],
  [-cxOff, cyOff],
  [cxOff, cyOff],
].forEach(([px, py]) => {
  const m = new THREE.Mesh(postGeo, postMat);
  m.position.set(px, py, -0.1);
  planeGroup.add(m);
});

// Brass edge solder pads along all 4 sides
const padGeo = new THREE.BoxGeometry(0.14, 0.06, 0.05);
const padMat = new THREE.MeshBasicMaterial({ color: 0xcf8741 });
const totalPads = COLS * 2 + ROWS * 2;
const pads = new THREE.InstancedMesh(padGeo, padMat, totalPads);
const dummy = new THREE.Object3D();
let pIdx = 0;
for (let c = 0; c < COLS; c++) {
  const x = (c - (COLS - 1) * 0.5) * PITCH_X;
  dummy.position.set(x, PLANE_H * 0.5 + 0.42, -0.04);
  dummy.rotation.set(0, 0, Math.PI * 0.5);
  dummy.updateMatrix();
  pads.setMatrixAt(pIdx++, dummy.matrix);

  dummy.position.set(x, -PLANE_H * 0.5 - 0.42, -0.04);
  dummy.updateMatrix();
  pads.setMatrixAt(pIdx++, dummy.matrix);
}
for (let r = 0; r < ROWS; r++) {
  const y = (r - (ROWS - 1) * 0.5) * PITCH_Y;
  dummy.position.set(-PLANE_W * 0.5 - 0.46, y, -0.04);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  pads.setMatrixAt(pIdx++, dummy.matrix);

  dummy.position.set(PLANE_W * 0.5 + 0.46, y, -0.04);
  dummy.updateMatrix();
  pads.setMatrixAt(pIdx++, dummy.matrix);
}
pads.instanceMatrix.needsUpdate = true;
planeGroup.add(pads);

// Build X & Y copper drive wires passing straight through every row/column
const wireVerts = [];
const wireCoord = []; // x or y normalized [0..1]
const wireAxis = [];  // 0 = horizontal X drive, 1 = vertical Y drive

for (let r = 0; r < ROWS; r++) {
  const y = (r - (ROWS - 1) * 0.5) * PITCH_Y;
  const ny = r / (ROWS - 1);
  wireVerts.push(-PLANE_W * 0.5 - 0.44, y, 0.0, PLANE_W * 0.5 + 0.44, y, 0.0);
  wireCoord.push(ny, ny);
  wireAxis.push(0.0, 0.0);
}
for (let c = 0; c < COLS; c++) {
  const x = (c - (COLS - 1) * 0.5) * PITCH_X;
  const nx = c / (COLS - 1);
  wireVerts.push(x, -PLANE_H * 0.5 - 0.4, 0.015, x, PLANE_H * 0.5 + 0.4, 0.015);
  wireCoord.push(nx, nx);
  wireAxis.push(1.0, 1.0);
}

const wireGeo = new THREE.BufferGeometry();
wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
wireGeo.setAttribute('aCoord', new THREE.Float32BufferAttribute(wireCoord, 1));
wireGeo.setAttribute('aAxis', new THREE.Float32BufferAttribute(wireAxis, 1));

const wireUniforms = {
  uProgress: { value: 0.0 },
};

const wireMat = new THREE.ShaderMaterial({
  uniforms: wireUniforms,
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute float aCoord;
    attribute float aAxis;
    varying float vCoord;
    varying float vAxis;
    varying vec2 vWorldUv;
    void main() {
      vCoord = aCoord;
      vAxis = aAxis;
      vWorldUv = vec2(
        (position.x / ${(PLANE_W).toFixed(2)}) + 0.5,
        (position.y / ${(PLANE_H).toFixed(2)}) + 0.5
      );
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uProgress;
    varying float vCoord;
    varying float vAxis;
    varying vec2 vWorldUv;

    void main() {
      float p = clamp(uProgress, 0.0, 1.0);

      // Wave sweep moves diagonally across the core plane
      float sweep = mix(-0.18, 1.18, p);
      float xPos = clamp(sweep * 0.92, 0.0, 1.0);
      float yPos = clamp(1.0 - sweep * 0.78, 0.0, 1.0);

      float midMask = smoothstep(0.03, 0.16, p) * (1.0 - smoothstep(0.84, 0.99, p));

      // Active X / Y drive lines blazing bright amber/gold
      float xPulse = exp(-pow((vCoord - yPos) * 14.0, 2.0)) * (1.0 - vAxis);
      float xPulse2 = exp(-pow((vCoord - clamp(yPos + 0.24, 0.0, 1.0)) * 22.0, 2.0)) * (1.0 - vAxis) * 0.55;
      float yPulse = exp(-pow((vCoord - xPos) * 16.0, 2.0)) * vAxis;
      float yPulse2 = exp(-pow((vCoord - clamp(xPos - 0.18, 0.0, 1.0)) * 24.0, 2.0)) * vAxis * 0.55;

      float pulse = (xPulse + xPulse2 + yPulse + yPulse2) * midMask;

      // Subtle energized trace behind wavefront
      float diag = vWorldUv.x * 0.68 + (1.0 - vWorldUv.y) * 0.32;
      float settled = smoothstep(diag - 0.08, diag + 0.04, sweep);

      vec3 copperDead = vec3(0.32, 0.17, 0.08);
      vec3 copperWarm = vec3(0.68, 0.36, 0.14);
      vec3 hotPulse = vec3(1.0, 0.86, 0.52);

      vec3 col = mix(copperDead, copperWarm, settled * 0.72);
      col = mix(col, hotPulse, clamp(pulse * 1.15, 0.0, 1.0));
      float alpha = mix(0.45, 0.78, settled * 0.5 + pulse * 0.8);

      gl_FragColor = vec4(col, alpha);
    }
  `,
});
const wires = new THREE.LineSegments(wireGeo, wireMat);
planeGroup.add(wires);

// Luminous X/Y coincident-current crosshair ribbons sweeping across the matrix mid-address
const crossXMat = new THREE.MeshBasicMaterial({
  color: 0xffc662,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const crossYMat = new THREE.MeshBasicMaterial({
  color: 0xffc662,
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const crossXBar = new THREE.Mesh(new THREE.PlaneGeometry(PLANE_W + 0.9, 0.24), crossXMat);
crossXBar.position.z = -0.06;
const crossYBar = new THREE.Mesh(new THREE.PlaneGeometry(0.24, PLANE_H + 0.85), crossYMat);
crossYBar.position.z = -0.05;
planeGroup.add(crossXBar, crossYBar);

// Ferrite core InstancedMesh with custom flip + amber-image shader
const coreGeo = new THREE.TorusGeometry(0.132, 0.052, 6, 12);

const aGridUv = new Float32Array(TOTAL * 2);
const aParity = new Float32Array(TOTAL);
const aSeed = new Float32Array(TOTAL);
const aColor = new Float32Array(TOTAL * 3);

// Initialize default amber palette so first render is never black before image loads
for (let i = 0; i < TOTAL; i++) {
  aColor[i * 3] = 0.82;
  aColor[i * 3 + 1] = 0.48;
  aColor[i * 3 + 2] = 0.24;
}

const colorAttr = new THREE.InstancedBufferAttribute(aColor, 3);
coreGeo.setAttribute('aGridUv', new THREE.InstancedBufferAttribute(aGridUv, 2));
coreGeo.setAttribute('aParity', new THREE.InstancedBufferAttribute(aParity, 1));
coreGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));
coreGeo.setAttribute('aTargetColor', colorAttr);

const coreUniforms = {
  uProgress: { value: 0.0 },
};

const coreMat = new THREE.ShaderMaterial({
  uniforms: coreUniforms,
  vertexShader: /* glsl */ `
    attribute vec2 aGridUv;
    attribute float aParity;
    attribute float aSeed;
    attribute vec3 aTargetColor;

    uniform float uProgress;

    varying vec3 vNormalView;
    varying vec3 vTargetColor;
    varying float vFlip;
    varying float vWaveFlash;
    varying vec2 vUvGrid;
    varying float vSeed;

    mat3 rotAxis(vec3 axis, float ang) {
      float s = sin(ang);
      float c = cos(ang);
      float oc = 1.0 - c;
      return mat3(
        oc * axis.x * axis.x + c, oc * axis.x * axis.y - axis.z * s, oc * axis.z * axis.x + axis.y * s,
        oc * axis.x * axis.y + axis.z * s, oc * axis.y * axis.y + c, oc * axis.y * axis.z - axis.x * s,
        oc * axis.z * axis.x - axis.y * s, oc * axis.y * axis.z + axis.x * s, oc * axis.z * axis.z + c
      );
    }

    void main() {
      float p = clamp(uProgress, 0.0, 1.0);

      // Diagonal addressing wavefront + slight row stagger
      float diag = aGridUv.x * 0.68 + (1.0 - aGridUv.y) * 0.32 + (aSeed - 0.5) * 0.055;
      float waveFront = mix(-0.14, 1.16, p);
      float halfW = ${(WAVE_WIDTH * 0.55).toFixed(3)};

      float flipAmt = smoothstep(diag - halfW, diag + halfW, waveFront);
      float midFlash = sin(flipAmt * 3.14159265);
      float activeGate = smoothstep(0.01, 0.08, p) * (1.0 - smoothstep(0.92, 0.995, p));
      vWaveFlash = midFlash * activeGate;

      // Also light cores sitting on active X/Y pulse lines in mid-scroll
      float xPos = clamp(waveFront * 0.92, 0.0, 1.0);
      float yPos = clamp(1.0 - waveFront * 0.78, 0.0, 1.0);
      float crossFire = max(
        exp(-pow((aGridUv.y - yPos) * 16.0, 2.0)),
        exp(-pow((aGridUv.x - xPos) * 18.0, 2.0))
      ) * activeGate * 0.58;
      vWaveFlash = max(vWaveFlash, crossFire);

      vFlip = flipAmt;
      vTargetColor = aTargetColor;
      vUvGrid = aGridUv;
      vSeed = aSeed;

      // Physical herringbone tilt + dynamic magnetic flip wave that settles cleanly face-on
      float baseTilt = (aParity > 0.5 ? 0.52 : -0.52);
      vec3 axisFlip = normalize(vec3(aParity > 0.5 ? 0.707 : -0.707, 0.707, 0.1));
      // Rotate sharply through edge-on during mid-wave flash, settling angled open so full torus reads clearly
      float dynamicSpin = sin(flipAmt * 3.14159265) * 1.32;
      float restTilt = mix(baseTilt, baseTilt * 0.42, flipAmt);
      mat3 flipMat = rotAxis(vec3(0.0, 1.0, 0.0), restTilt) * rotAxis(axisFlip, dynamicSpin);

      vec3 localPos = flipMat * position;
      vec3 localNorm = flipMat * normal;

      // Subtle forward lift during the flip pulse
      localPos.z += vWaveFlash * 0.14;

      vec4 worldPos = instanceMatrix * vec4(localPos, 1.0);
      vec3 worldNorm = normalize(mat3(instanceMatrix) * localNorm);
      vNormalView = normalize(normalMatrix * worldNorm);

      gl_Position = projectionMatrix * modelViewMatrix * worldPos;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vNormalView;
    varying vec3 vTargetColor;
    varying float vFlip;
    varying float vWaveFlash;
    varying vec2 vUvGrid;
    varying float vSeed;

    void main() {
      vec3 N = normalize(vNormalView);
      vec3 L1 = normalize(vec3(-0.45, 0.72, 0.65));
      vec3 L2 = normalize(vec3(0.65, -0.35, 0.55));
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 H1 = normalize(L1 + V);

      float diff1 = max(dot(N, L1), 0.0);
      float diff2 = max(dot(N, L2), 0.0);
      float spec = pow(max(dot(N, H1), 0.0), 22.0);
      float fres = pow(1.0 - max(dot(N, V), 0.0), 2.5);

      // Unaddressed dead oxide ferrite torus (warm bronze/charcoal, visibly sculpted)
      vec3 deadBase = vec3(0.11, 0.068, 0.042);
      vec3 deadLit = deadBase * (0.58 + diff1 * 1.15 + diff2 * 0.45)
        + vec3(0.46, 0.25, 0.11) * spec * 0.52
        + vec3(0.32, 0.16, 0.07) * fres * 0.55;

      // Energized latched ferrite core carrying the pixel value from abstract-05.jpg
      float lum = dot(vTargetColor, vec3(0.2126, 0.7152, 0.0722));
      vec3 vivid = pow(max(vTargetColor, vec3(0.001)), vec3(0.98)) * 0.94;
      vec3 latchedEmissive = vivid * (0.38 + lum * 0.58);
      vec3 latchedLit = vivid * (0.34 + diff1 * 0.58 + diff2 * 0.25)
        + latchedEmissive * 0.55
        + vec3(1.0, 0.84, 0.58) * spec * (0.24 + lum * 0.34)
        + vivid * fres * 0.26;

      vec3 col = mix(deadLit, latchedLit, vFlip);

      // Molten amber-white write pulse while flipping
      vec3 flashCol = vec3(1.0, 0.76, 0.34) * 0.92 + vec3(1.0, 0.95, 0.82) * spec * 0.55;
      col = mix(col, flashCol, clamp(vWaveFlash * 0.78, 0.0, 0.88));

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const cores = new THREE.InstancedMesh(coreGeo, coreMat, TOTAL);

function seeded(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

let idx = 0;
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const x = (c - (COLS - 1) * 0.5) * PITCH_X;
    const y = (r - (ROWS - 1) * 0.5) * PITCH_Y;
    dummy.position.set(x, y, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    cores.setMatrixAt(idx, dummy.matrix);

    aGridUv[idx * 2] = c / (COLS - 1);
    aGridUv[idx * 2 + 1] = r / (ROWS - 1);
    aParity[idx] = (r + c) % 2;
    aSeed[idx] = seeded(idx + 17);
    idx++;
  }
}
cores.instanceMatrix.needsUpdate = true;
planeGroup.add(cores);

// Sample pixel colors from /assets/abstract-05.jpg into the ferrite cores
const img = new Image();
img.src = '/assets/abstract-05.jpg';
img.onload = () => {
  const off = document.createElement('canvas');
  off.width = COLS;
  off.height = ROWS;
  const ctx = off.getContext('2d');
  ctx.drawImage(img, 0, 0, COLS, ROWS);
  const data = ctx.getImageData(0, 0, COLS, ROWS).data;

  for (let r = 0; r < ROWS; r++) {
    const imgRow = ROWS - 1 - r; // align image top to positive Y
    for (let c = 0; c < COLS; c++) {
      const di = (imgRow * COLS + c) * 4;
      const ci = (r * COLS + c) * 3;
      aColor[ci] = data[di] / 255;
      aColor[ci + 1] = data[di + 1] / 255;
      aColor[ci + 2] = data[di + 2] / 255;
    }
  }
  colorAttr.needsUpdate = true;
  renderAtProgress(proxy.p);
};

function renderAtProgress(pRaw) {
  const p = Math.max(0, Math.min(1, pRaw));
  coreUniforms.uProgress.value = p;
  wireUniforms.uProgress.value = p;

  // Pull camera back so the entire board + all 4 brass solder rails sit completely clear of topbar & bottom HUD
  const tiltX = THREE.MathUtils.lerp(-0.22, -0.04, p);
  const tiltY = THREE.MathUtils.lerp(0.11, -0.015, p);
  planeGroup.rotation.set(tiltX, tiltY, 0);
  planeGroup.position.y = THREE.MathUtils.lerp(-0.18, -0.14, p);

  const camDist = THREE.MathUtils.lerp(24.2, 23.0, p);
  camera.position.set(0, 0.2, camDist);
  camera.lookAt(0, -0.08, 0);

  // Move glowing coincident-current address crosshair bars during mid-address
  const waveFront = THREE.MathUtils.lerp(-0.14, 1.16, p);
  const curCol = Math.max(0, Math.min(COLS - 1, Math.round(waveFront * 0.92 * (COLS - 1))));
  const curRow = Math.max(0, Math.min(ROWS - 1, Math.round((1 - waveFront * 0.78) * (ROWS - 1))));
  const activeGate = THREE.MathUtils.smoothstep(p, 0.04, 0.16) * (1.0 - THREE.MathUtils.smoothstep(p, 0.84, 0.96));
  crossXBar.position.y = (curRow - (ROWS - 1) * 0.5) * PITCH_Y;
  crossYBar.position.x = (curCol - (COLS - 1) * 0.5) * PITCH_X;
  crossXMat.opacity = activeGate * 0.28;
  crossYMat.opacity = activeGate * 0.28;

  // Update telemetry readouts
  const latched = Math.round(Math.pow(p, 0.95) * TOTAL);
  const senseMv = (p > 0.04 && p < 0.96)
    ? (18.4 + Math.sin(p * 18.0) * 11.2 + 12.0 * Math.sin(p * Math.PI)).toFixed(1)
    : (p >= 0.96 ? '2.1' : '0.0');

  elAddr.textContent = p >= 0.96
    ? 'HOLD · LATCHED'
    : `X:${String(curCol).padStart(2, '0')} · Y:${String(curRow).padStart(2, '0')}`;
  elLatched.textContent = `${String(latched).padStart(4, '0')} / ${TOTAL}`;
  elSense.textContent = `${senseMv} mV`;
  elRail.style.width = `${(p * 100).toFixed(1)}%`;

  if (p < 0.14) {
    elState.textContent = 'Unaddressed Plane';
  } else if (p < 0.88) {
    elState.textContent = 'Addressing Wave Active';
  } else {
    elState.textContent = 'Array Latched';
  }

  renderer.render(scene, camera);
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderAtProgress(proxy.p);
}

const proxy = { p: 0 };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

handleResize();
window.addEventListener('resize', handleResize);

if (reducedMotion) {
  proxy.p = 1;
  renderAtProgress(1);
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.scroll-track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => renderAtProgress(proxy.p),
  });
}
