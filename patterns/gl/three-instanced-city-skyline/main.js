/**
 * Procedural glowing night city blocks rising and pulsing in isometric view.
 *
 * A single unit cube anchored at y = 0 is instanced across an urban grid with carved
 * avenues. A custom vertex/fragment shader animates tower heights in travelling energy
 * waves and synthesizes crisp lit architectural window bands, rooftop crowns, and mist.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_SIZE = 22; // grid cells per axis before carving boulevards
const PULSE_SPEED = 1.65; // wave speed across city blocks
const HEIGHT_AMPLITUDE = 0.44; // relative height breathing amplitude
const WINDOW_DENSITY = 0.56; // fraction of windows illuminated per facade
const ISO_ZOOM = 13.8; // orthographic half-height for isometric view
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const blocksEl = document.querySelector('[data-blocks]');
const loadEl = document.querySelector('[data-load]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
renderer.setSize(stage.clientWidth, stage.clientHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#070b14');

function makeIsoCamera(w, h) {
  const aspect = w / h;
  const cam = new THREE.OrthographicCamera(
    -ISO_ZOOM * aspect,
    ISO_ZOOM * aspect,
    ISO_ZOOM,
    -ISO_ZOOM,
    -60,
    120
  );
  cam.position.set(22, 20, 22);
  cam.lookAt(-2.0, 2.2, 1.0);
  return cam;
}
const camera = makeIsoCamera(stage.clientWidth, stage.clientHeight);

// Deterministic PRNG.
let seed = 8821;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

// Glowing isometric ground plane with arterial avenue pulses fading cleanly into #070b14.
const groundGeo = new THREE.PlaneGeometry(56, 56);
groundGeo.rotateX(-Math.PI / 2);
const groundMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSpeed: { value: PULSE_SPEED },
  },
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpeed;
    varying vec3 vWorld;
    void main() {
      vec2 p = vWorld.xz;
      float r = length(p);
      float fade = smoothstep(23.5, 9.0, r);

      vec2 cell = abs(fract(p / 1.35 + 0.5) - 0.5) / 0.03;
      float fineGrid = 1.0 - min(min(cell.x, cell.y), 1.0);

      // Travelling energy ring across the street network.
      float ring = 0.5 + 0.5 * sin(r * 0.55 - uTime * uSpeed * 1.4);
      vec3 bg = vec3(0.027, 0.043, 0.078);
      vec3 road = vec3(0.055, 0.085, 0.145);
      vec3 lineCol = mix(vec3(0.11, 0.34, 0.52), vec3(0.32, 0.88, 1.0), ring * ring);

      vec3 col = mix(bg, road, fade * 0.7);
      col += lineCol * fineGrid * fade * (0.28 + 0.52 * ring);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
scene.add(new THREE.Mesh(groundGeo, groundMat));

// Build instanced city geometry from a unit box anchored at y = 0.
const baseBox = new THREE.BoxGeometry(1, 1, 1);
baseBox.translate(0, 0.5, 0);

const cellPitch = 1.35;
const halfSpan = (GRID_SIZE - 1) * 0.5;
const blocks = [];

for (let gx = 0; gx < GRID_SIZE; gx++) {
  for (let gz = 0; gz < GRID_SIZE; gz++) {
    // Carve clean metropolitan avenues every 5 blocks.
    if (gx === 6 || gx === 15 || gz === 6 || gz === 15) continue;
    const x = (gx - halfSpan) * cellPitch;
    const z = (gz - halfSpan) * cellPitch;
    const dist = Math.hypot(x - 1.2, z + 0.8);
    if (dist > 15.6) continue;

    // Downtown core rises taller toward center-right, tapering to mid-rise districts.
    const coreFactor = Math.exp(-((dist * dist) / 92));
    const spireBoost = random() > 0.86 ? 2.4 + random() * 2.8 : 0;
    const baseHeight = 1.1 + coreFactor * (4.2 + random() * 5.2) + random() * 1.8 + spireBoost;
    const footW = 0.66 + random() * 0.42;
    const footD = 0.66 + random() * 0.42;
    const accentMix = random();
    const bSeed = random() * 100;
    blocks.push({ x, z, footW, footD, baseHeight, accentMix, bSeed });
  }
}

const blockCount = blocks.length;
blocksEl.textContent = String(blockCount);

const cityGeo = new THREE.InstancedBufferGeometry();
cityGeo.index = baseBox.index;
cityGeo.setAttribute('position', baseBox.attributes.position);
cityGeo.setAttribute('normal', baseBox.attributes.normal);

const aBlock = new Float32Array(blockCount * 4);
const aTower = new Float32Array(blockCount * 4);
for (let i = 0; i < blockCount; i++) {
  const b = blocks[i];
  aBlock[i * 4] = b.x;
  aBlock[i * 4 + 1] = b.z;
  aBlock[i * 4 + 2] = b.footW;
  aBlock[i * 4 + 3] = b.footD;

  aTower[i * 4] = b.baseHeight;
  aTower[i * 4 + 1] = Math.hypot(b.x, b.z) * 0.48;
  aTower[i * 4 + 2] = b.accentMix;
  aTower[i * 4 + 3] = b.bSeed;
}
cityGeo.setAttribute('aBlock', new THREE.InstancedBufferAttribute(aBlock, 4));
cityGeo.setAttribute('aTower', new THREE.InstancedBufferAttribute(aTower, 4));
cityGeo.instanceCount = blockCount;

const cityMat = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uSpeed: { value: PULSE_SPEED },
    uAmp: { value: HEIGHT_AMPLITUDE },
    uWinDensity: { value: WINDOW_DENSITY },
  },
  vertexShader: /* glsl */ `
    attribute vec4 aBlock;
    attribute vec4 aTower;

    uniform float uTime;
    uniform float uSpeed;
    uniform float uAmp;

    varying vec3 vNormal;
    varying vec3 vScaledLocal;
    varying vec3 vWorldPos;
    varying float vHeight;
    varying float vPulse;
    varying float vAccent;
    varying float vSeed;
    varying vec2 vFoot;

    void main() {
      vec2 baseXZ = aBlock.xy;
      vec2 foot = aBlock.zw;
      float baseH = aTower.x;
      float radial = aTower.y;
      vAccent = aTower.z;
      vSeed = aTower.w;
      vFoot = foot;

      // Dual travelling waves: outward radial pulse + sweeping diagonal data crest.
      float waveA = sin(radial - uTime * uSpeed * 1.45);
      float waveB = sin((baseXZ.x * 0.32 - baseXZ.y * 0.28) - uTime * uSpeed * 0.95 + vSeed * 0.1);
      float pulse = 0.5 + 0.5 * (waveA * 0.68 + waveB * 0.32);
      vPulse = pulse;

      float h = baseH * (1.0 - uAmp * 0.38 + pulse * uAmp);
      vHeight = h;

      vec3 scaled = vec3(position.x * foot.x, position.y * h, position.z * foot.y);
      vScaledLocal = scaled;
      vNormal = normal;

      vec3 worldPos = vec3(baseXZ.x + scaled.x, scaled.y, baseXZ.y + scaled.z);
      vWorldPos = worldPos;
      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uWinDensity;

    varying vec3 vNormal;
    varying vec3 vScaledLocal;
    varying vec3 vWorldPos;
    varying float vHeight;
    varying float vPulse;
    varying float vAccent;
    varying float vSeed;
    varying vec2 vFoot;

    float hashCell(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec3 n = normalize(vNormal);
      vec3 bgCol = vec3(0.027, 0.043, 0.078);

      // Distinct architectural face shading for crisp isometric readability.
      float topFace = step(0.5, n.y);
      float eastFace = step(0.5, n.x);
      float southFace = step(0.5, n.z);

      vec3 facade = vec3(0.042, 0.068, 0.125);
      if (eastFace > 0.5) facade = vec3(0.075, 0.122, 0.210);
      if (southFace > 0.5) facade = vec3(0.028, 0.046, 0.088);
      if (topFace > 0.5) facade = vec3(0.105, 0.155, 0.245);

      // Ambient occlusion near street level and smooth vertical rise glow.
      float hFrac = clamp(vScaledLocal.y / max(vHeight, 0.01), 0.0, 1.0);
      facade *= 0.48 + 0.72 * smoothstep(0.0, 0.75, hFrac);

      // Accent palette per tower (cyan, warm amber, coral-magenta).
      vec3 cyanCol = vec3(0.24, 0.92, 1.0);
      vec3 amberCol = vec3(1.0, 0.71, 0.26);
      vec3 coralCol = vec3(1.0, 0.38, 0.58);
      vec3 towerGlow = vAccent < 0.54 ? cyanCol : (vAccent < 0.86 ? amberCol : coralCol);

      if (topFace < 0.5) {
        // Clean horizontal architectural ribbon windows (aliasing-free at isometric scale).
        float uCoord = abs(n.x) > 0.5 ? vScaledLocal.z : vScaledLocal.x;
        float span = abs(n.x) > 0.5 ? vFoot.y : vFoot.x;
        float uNorm = (uCoord / max(span, 0.01)) + 0.5;

        float cols = floor(span * 2.2 + 1.5);
        vec2 winUV = vec2(uNorm * cols, vScaledLocal.y * 1.45);
        vec2 cellId = floor(winUV);
        vec2 cellF = fract(winUV);

        float frameMask =
          smoothstep(0.12, 0.20, cellF.x) * (1.0 - smoothstep(0.80, 0.88, cellF.x)) *
          smoothstep(0.26, 0.34, cellF.y) * (1.0 - smoothstep(0.72, 0.80, cellF.y)) *
          step(0.42, vScaledLocal.y) *
          step(vScaledLocal.y, vHeight - 0.28);

        float floorRnd = hashCell(vec2(cellId.y, vSeed));
        float cellRnd = hashCell(cellId + vec2(vSeed, floor(abs(n.x) * 7.0)));
        float floorWave = 0.5 + 0.5 * sin(cellId.y * 0.55 - uTime * 2.8 + vSeed);
        float lit = step(1.0 - uWinDensity * 0.75 - vPulse * 0.18, mix(cellRnd, floorRnd, 0.55));

        vec3 winCol = mix(amberCol, cyanCol, step(0.46, fract(floorRnd * 7.3 + vAccent)));
        winCol = mix(winCol, towerGlow, 0.42);
        float faceBoost = eastFace > 0.5 ? 1.15 : 0.78;
        float intensity = (0.55 + 0.85 * vPulse) * (0.65 + 0.42 * floorWave) * faceBoost;
        facade += winCol * frameMask * lit * intensity;

        // Crisp glowing vertical edge trim pulsing with height wave.
        float cornerEdge = smoothstep(0.42, 0.495, abs(uNorm - 0.5));
        facade += towerGlow * cornerEdge * (0.14 + 0.52 * pow(vPulse, 1.8)) * hFrac;
      } else {
        // Glowing rooftop cornice rim and pulsing spire pad.
        vec2 edgeDist = abs(vScaledLocal.xz / max(vFoot, vec2(0.01)));
        float border = smoothstep(0.32, 0.46, max(edgeDist.x, edgeDist.y));
        float beacon = smoothstep(0.20, 0.05, length(edgeDist));
        float roofPulse = pow(vPulse, 1.6);
        facade += towerGlow * border * (0.38 + 0.95 * roofPulse);
        facade += mix(towerGlow, vec3(1.0), 0.55) * beacon * step(4.2, vHeight) * (0.45 + 0.95 * roofPulse);
      }

      // Soft nocturnal city mist at outer perimeter matching background exactly.
      float dist = length(vWorldPos.xz);
      float haze = smoothstep(11.5, 22.0, dist);
      vec3 finalCol = mix(facade, bgCol, haze * 0.85);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

const skyline = new THREE.Mesh(cityGeo, cityMat);
skyline.frustumCulled = false;
scene.add(skyline);

const startMs = performance.now();
function renderFrame(elapsed) {
  const t = elapsed + 1.8;
  cityMat.uniforms.uTime.value = t;
  groundMat.uniforms.uTime.value = t;

  // Subtle architectural camera orbit while maintaining crisp isometric angle.
  const orbit = Math.sin(t * 0.22) * 0.18;
  const dist = 31;
  camera.position.set(
    Math.cos(Math.PI * 0.25 + orbit) * dist,
    21.5,
    Math.sin(Math.PI * 0.25 + orbit) * dist
  );
  camera.lookAt(-1.8, 2.3, 0.8);

  const mw = 68.4 + 19.6 * (0.5 + 0.5 * Math.sin(t * PULSE_SPEED * 1.1));
  loadEl.textContent = `${mw.toFixed(1)} MW`;

  renderer.render(scene, camera);
}

renderFrame(0);
renderer.setAnimationLoop(() => {
  renderFrame((performance.now() - startMs) / 1000);
});

window.addEventListener('resize', () => {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  const aspect = w / h;
  camera.left = -ISO_ZOOM * aspect;
  camera.right = ISO_ZOOM * aspect;
  camera.top = ISO_ZOOM;
  camera.bottom = -ISO_ZOOM;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
