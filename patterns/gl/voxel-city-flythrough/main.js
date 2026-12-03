/**
 * Instanced minimalist dark voxel skyline with crisp shader-generated architectural lit window
 * grids and glowing avenues gliding seamlessly beneath an orthographic isometric camera.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const GRID_COLS = 18; // city blocks across the transverse X axis
const GRID_ROWS = 22; // city blocks along the infinite flythrough Z axis
const BLOCK_SPACING = 2.25; // world distance between block centers
const FLY_SPEED = 3.8; // forward city glide speed in world units per second
const ISO_FRUSTUM = 15.5; // half-height of the orthographic isometric view
const WINDOW_DENSITY = 0.36; // fraction of lit windows on dark building facades
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const distOut = document.querySelector('[data-dist]');
const towersOut = document.querySelector('[data-towers]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(stage.clientWidth || window.innerWidth, stage.clientHeight || window.innerHeight);
stage.appendChild(renderer.domElement);

const BG_HEX = '#07090f';
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG_HEX);

let aspect = (stage.clientWidth || window.innerWidth) / (stage.clientHeight || window.innerHeight);
const camera = new THREE.OrthographicCamera(
  -ISO_FRUSTUM * aspect,
  ISO_FRUSTUM * aspect,
  ISO_FRUSTUM,
  -ISO_FRUSTUM,
  -60,
  120
);
// Classic isometric diagonal angle (azimuth 45 deg, elevation arctan(1/sqrt(2)) = 35.26 deg).
camera.position.set(22, 22, 22);
camera.lookAt(0, 2.2, 0);

// Deterministic PRNG for reproducible urban skyline massing.
let seed = 9187;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const totalSpanZ = GRID_ROWS * BLOCK_SPACING;
const totalSpanX = GRID_COLS * BLOCK_SPACING;

// Build main voxel towers plus stepped rooftop setbacks on taller skyscrapers.
const towerData = [];
for (let ix = 0; ix < GRID_COLS; ix++) {
  for (let iz = 0; iz < GRID_ROWS; iz++) {
    // Carve two crisp wide illuminated boulevards through the city grid.
    if (ix === 6 || ix === 12 || iz === 7 || iz === 15) continue;

    const x = (ix - (GRID_COLS - 1) * 0.5) * BLOCK_SPACING + (rand() - 0.5) * 0.22;
    const z = (iz - (GRID_ROWS - 1) * 0.5) * BLOCK_SPACING + (rand() - 0.5) * 0.22;

    // Taller downtown cluster along the central corridor, stepping down at flanks.
    const centerBias = Math.exp(-Math.pow((ix - GRID_COLS * 0.52) / 5.2, 2));
    const height = 1.2 + Math.pow(rand(), 1.6) * (3.8 + centerBias * 8.2);
    const width = 1.08 + rand() * 0.62;
    const depth = 1.08 + rand() * 0.62;
    const bSeed = rand() * 100.0;
    const temp = rand(); // 0..1 warm amber vs cool ice window tint bias

    towerData.push({ x, baseY: 0, z, w: width, h: height, d: depth, seed: bSeed, temp, roofBeacon: height > 6.6 && rand() < 0.45 ? 1 : 0 });

    // Add a minimalist stepped penthouse crown on taller towers for voxel silhouette richness.
    if (height > 4.6 && rand() < 0.72) {
      const cw = width * (0.56 + rand() * 0.16);
      const cd = depth * (0.56 + rand() * 0.16);
      const ch = 0.8 + rand() * 2.2;
      towerData.push({
        x,
        baseY: height,
        z,
        w: cw,
        h: ch,
        d: cd,
        seed: bSeed + 17.3,
        temp,
        roofBeacon: height + ch > 7.8 ? 1 : 0,
      });
    }
  }
}

const instanceCount = towerData.length;
towersOut.textContent = String(instanceCount);

const baseBox = new THREE.BoxGeometry(1, 1, 1);
// Shift box origin to its bottom face so y scales cleanly upward from baseY.
baseBox.translate(0, 0.5, 0);

const instGeom = new THREE.InstancedBufferGeometry();
instGeom.index = baseBox.index;
instGeom.attributes.position = baseBox.attributes.position;
instGeom.attributes.normal = baseBox.attributes.normal;

const aOrigin = new Float32Array(instanceCount * 3);
const aScale = new Float32Array(instanceCount * 3);
const aMeta = new Float32Array(instanceCount * 3); // [seed, temp, roofBeacon]

for (let i = 0; i < instanceCount; i++) {
  const t = towerData[i];
  aOrigin[i * 3] = t.x;
  aOrigin[i * 3 + 1] = t.baseY;
  aOrigin[i * 3 + 2] = t.z;

  aScale[i * 3] = t.w;
  aScale[i * 3 + 1] = t.h;
  aScale[i * 3 + 2] = t.d;

  aMeta[i * 3] = t.seed;
  aMeta[i * 3 + 1] = t.temp;
  aMeta[i * 3 + 2] = t.roofBeacon;
}

instGeom.setAttribute('aOrigin', new THREE.InstancedBufferAttribute(aOrigin, 3));
instGeom.setAttribute('aScale', new THREE.InstancedBufferAttribute(aScale, 3));
instGeom.setAttribute('aMeta', new THREE.InstancedBufferAttribute(aMeta, 3));
instGeom.instanceCount = instanceCount;

const cityUniforms = {
  uTime: { value: 0 },
  uFlySpeed: { value: FLY_SPEED },
  uSpanZ: { value: totalSpanZ },
  uSpanX: { value: totalSpanX },
  uWindowDensity: { value: WINDOW_DENSITY },
  uBgColor: { value: new THREE.Color(BG_HEX) },
};

const cityMaterial = new THREE.ShaderMaterial({
  uniforms: cityUniforms,
  vertexShader: /* glsl */ `
    attribute vec3 aOrigin;
    attribute vec3 aScale;
    attribute vec3 aMeta;

    uniform float uTime;
    uniform float uFlySpeed;
    uniform float uSpanZ;

    varying vec3 vLocalPos;
    varying vec3 vScale;
    varying vec3 vNormalDir;
    varying vec3 vWorldPos;
    varying vec3 vMeta;

    void main() {
      // Seamless infinite flythrough wrap along Z with zero CPU overhead.
      float zWrap = mod(aOrigin.z + uTime * uFlySpeed + uSpanZ * 0.5, uSpanZ) - uSpanZ * 0.5;
      vec3 worldPos = vec3(aOrigin.x, aOrigin.y, zWrap) + position * aScale;

      vLocalPos = position;
      vScale = aScale;
      vNormalDir = normal;
      vWorldPos = worldPos;
      vMeta = aMeta;

      gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float uTime;
    uniform float uSpanZ;
    uniform float uSpanX;
    uniform float uWindowDensity;
    uniform vec3 uBgColor;

    varying vec3 vLocalPos;
    varying vec3 vScale;
    varying vec3 vNormalDir;
    varying vec3 vWorldPos;
    varying vec3 vMeta;

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    void main() {
      vec3 N = normalize(vNormalDir);
      float isRoof = step(0.5, N.y);

      // Isometric three-face architectural tonal separation (top, right-lit, left-shadow).
      vec3 darkLeft = vec3(0.048, 0.060, 0.095);
      vec3 darkRight = vec3(0.078, 0.096, 0.145);
      vec3 roofSlate = vec3(0.095, 0.115, 0.168);

      float faceLit = step(0.5, N.x) * 0.65 + step(0.5, N.z) * 0.35;
      vec3 baseCol = mix(darkLeft, darkRight, faceLit);
      baseCol = mix(baseCol, roofSlate, isRoof);

      // Subtle height ambient occlusion near street level.
      float ao = smoothstep(0.0, 2.2, vWorldPos.y);
      baseCol *= mix(0.58, 1.08, ao);

      // Architectural window grids on vertical facades (world-scaled so panes never stretch).
      vec3 litColor = vec3(0.0);
      if (isRoof < 0.5) {
        float horizCoord = abs(N.x) > 0.5 ? (vLocalPos.z + 0.5) * vScale.z : (vLocalPos.x + 0.5) * vScale.x;
        float vertCoord = vLocalPos.y * vScale.y;

        // Keep clean dark architectural margin along corners, lobby base, and roof parapet.
        float maxH = abs(N.x) > 0.5 ? vScale.z : vScale.x;
        float marginX = step(0.14, horizCoord) * step(horizCoord, maxH - 0.14);
        float marginY = step(0.32, vertCoord) * step(vertCoord, vScale.y - 0.22);

        vec2 cellCoord = vec2(horizCoord * 3.6, vertCoord * 2.9);
        vec2 cellId = floor(cellCoord);
        vec2 cellF = fract(cellCoord);

        // Crisp rectangular window glass recessed inside dark mullions.
        float pane = step(0.18, cellF.x) * step(cellF.x, 0.82) * step(0.24, cellF.y) * step(cellF.y, 0.78);
        float faceId = abs(N.x) > 0.5 ? 11.0 : 29.0;
        float h = hash21(cellId + vec2(vMeta.x, faceId));

        // Occasional horizontal floor strips of bright lit office suites.
        float floorLit = hash21(vec2(cellId.y, vMeta.x * 3.1));
        float threshold = mix(1.0 - uWindowDensity, 0.42, step(0.84, floorLit));
        float isLit = step(threshold, h) * pane * marginX * marginY;

        // Subtle slow architectural window twinkle / occupancy shimmer.
        float pulse = 0.84 + 0.16 * sin(uTime * 1.4 + h * 35.0);

        vec3 warmAmber = vec3(1.0, 0.72, 0.34);
        vec3 warmCream = vec3(1.0, 0.90, 0.68);
        vec3 coolCyan = vec3(0.42, 0.84, 1.0);

        float tonePick = hash21(cellId * 1.7 + vMeta.x);
        vec3 winTint = mix(warmAmber, warmCream, smoothstep(0.35, 0.8, tonePick));
        if (tonePick > 0.76 - vMeta.y * 0.24) {
          winTint = coolCyan;
        }
        litColor = winTint * isLit * pulse * (0.85 + 0.35 * faceLit);
      } else {
        // Crisp recessed rooftop parapet border + blinking crimson aviation beacon on tall crowns.
        vec2 roofEdge = abs(vLocalPos.xz);
        float parapet = smoothstep(0.42, 0.48, max(roofEdge.x, roofEdge.y));
        baseCol += vec3(0.06, 0.08, 0.12) * parapet;

        if (vMeta.z > 0.5) {
          float beaconDist = length(vLocalPos.xz);
          float blink = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 4.2 + vMeta.x), 3.0);
          float beacon = exp(-beaconDist * beaconDist * 52.0) * blink;
          litColor += vec3(1.0, 0.22, 0.28) * beacon * 1.45;
        }
      }

      vec3 col = baseCol + litColor;

      // Seamless boundary fog fades buildings smoothly into the exact dark sky before wrap-around.
      float fadeZ = smoothstep(uSpanZ * 0.30, uSpanZ * 0.49, abs(vWorldPos.z));
      float fadeX = smoothstep(uSpanX * 0.34, uSpanX * 0.49, abs(vWorldPos.x));
      float fog = clamp(max(fadeZ, fadeX), 0.0, 1.0);
      col = mix(col, uBgColor, fog);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
});

const skyline = new THREE.Mesh(instGeom, cityMaterial);
skyline.frustumCulled = false;
scene.add(skyline);

// Dark urban street ground plane with softly glowing avenue traffic streaks gliding in lockstep.
const groundGeom = new THREE.PlaneGeometry(totalSpanX * 1.05, totalSpanZ * 1.05);
groundGeom.rotateX(-Math.PI / 2);
const groundMesh = new THREE.Mesh(
  groundGeom,
  new THREE.ShaderMaterial({
    uniforms: {
      uTime: cityUniforms.uTime,
      uFlySpeed: cityUniforms.uFlySpeed,
      uSpacing: { value: BLOCK_SPACING },
      uSpanZ: cityUniforms.uSpanZ,
      uSpanX: cityUniforms.uSpanX,
      uBgColor: cityUniforms.uBgColor,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uFlySpeed;
      uniform float uSpacing;
      uniform float uSpanZ;
      uniform float uSpanX;
      uniform vec3 uBgColor;

      varying vec3 vWorldPos;

      void main() {
        float gz = vWorldPos.z - uTime * uFlySpeed;
        float gx = vWorldPos.x;

        // Subtle urban asphalt grid lines aligned with the city blocks.
        float lineX = 1.0 - smoothstep(0.03, 0.08, abs(fract(gx / uSpacing + 0.5) - 0.5));
        float lineZ = 1.0 - smoothstep(0.03, 0.08, abs(fract(gz / uSpacing + 0.5) - 0.5));
        float grid = max(lineX, lineZ) * 0.28;

        // Luminous traffic light trails along the two wide longitudinal boulevards (ix=6, 12).
        float blvdA = exp(-pow((gx + 5.625) * 2.2, 2.0));
        float blvdB = exp(-pow((gx - 7.875) * 2.2, 2.0));
        float trailA = pow(0.5 + 0.5 * sin(vWorldPos.z * 0.9 - uTime * 7.5), 10.0) * blvdA;
        float trailB = pow(0.5 + 0.5 * sin(vWorldPos.z * 0.9 + uTime * 6.2), 10.0) * blvdB;

        vec3 col = vec3(0.025, 0.032, 0.052);
        col += vec3(0.11, 0.16, 0.24) * grid;
        col += vec3(1.0, 0.72, 0.34) * trailA * 0.55;
        col += vec3(0.42, 0.84, 1.0) * trailB * 0.48;

        float fadeZ = smoothstep(uSpanZ * 0.30, uSpanZ * 0.49, abs(vWorldPos.z));
        float fadeX = smoothstep(uSpanX * 0.34, uSpanX * 0.49, abs(vWorldPos.x));
        col = mix(col, uBgColor, clamp(max(fadeZ, fadeX), 0.0, 1.0));

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  })
);
groundMesh.position.y = -0.01;
scene.add(groundMesh);

let ptrX = 0;
let ptrY = 0;
window.addEventListener('pointermove', (e) => {
  ptrX = (e.clientX / window.innerWidth - 0.5) * 2;
  ptrY = (e.clientY / window.innerHeight - 0.5) * 2;
});

const startTime = performance.now();
let smX = 0;
let smY = 0;

function renderAt(elapsed) {
  smX += (ptrX - smX) * 0.05;
  smY += (ptrY - smY) * 0.05;

  cityUniforms.uTime.value = elapsed;

  // Subtle lateral isometric camera sway complements the smooth continuous flythrough.
  camera.position.set(22 + Math.sin(elapsed * 0.32) * 1.4 + smX * 2.2, 22 - smY * 1.4, 22);
  camera.lookAt(Math.sin(elapsed * 0.24) * 0.6, 2.2, 0);

  distOut.textContent = `${(elapsed * FLY_SPEED * 4.5).toFixed(1).padStart(5, '0')} m`;

  renderer.render(scene, camera);
}

renderAt(0);

function animate(now) {
  renderAt((now - startTime) * 0.001);
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  const w = stage.clientWidth || window.innerWidth;
  const h = stage.clientHeight || window.innerHeight;
  aspect = w / h;
  camera.left = -ISO_FRUSTUM * aspect;
  camera.right = ISO_FRUSTUM * aspect;
  camera.top = ISO_FRUSTUM;
  camera.bottom = -ISO_FRUSTUM;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});
