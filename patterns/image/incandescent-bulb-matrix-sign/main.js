import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const BULB_COLS = 32;
const BULB_ROWS = 18;
const TOTAL_BULBS = BULB_COLS * BULB_ROWS;

// Dead bulb coordinates (automatically snapped to brightest lamp in lit region once image loads)
let deadCol = 15;
let deadRow = 10; // UV row measured from bottom (0 = bottom, 17 = top)

const canvas = document.getElementById('glCanvas');
const svg = document.getElementById('serviceSvg');
const railLine = document.getElementById('railLine');
const faultRing = document.getElementById('faultRing');
const serviceGlow = document.getElementById('serviceGlow');
const serviceDot = document.getElementById('serviceDot');
const serviceTag = document.getElementById('serviceTag');

const elKelvin = document.getElementById('kelvinVal');
const elLamps = document.getElementById('lampsVal');
const elStatus = document.getElementById('statusVal');
const elRail = document.getElementById('railFill');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const texLoader = new THREE.TextureLoader();
const photoTex = texLoader.load('/assets/abstract-05.jpg', (tex) => {
  pickBrightDeadSocket(tex.image);
  renderAtProgress(proxy.p);
});
photoTex.colorSpace = THREE.SRGBColorSpace;
photoTex.minFilter = THREE.LinearFilter;
photoTex.magFilter = THREE.LinearFilter;
photoTex.wrapS = THREE.ClampToEdgeWrapping;
photoTex.wrapT = THREE.ClampToEdgeWrapping;

const uniforms = {
  uMap: { value: photoTex },
  uProgress: { value: 0.0 },
  uRes: { value: new THREE.Vector2(1280, 720) },
  uGrid: { value: new THREE.Vector2(BULB_COLS, BULB_ROWS) },
  uDeadCell: { value: new THREE.Vector2(deadCol, deadRow) },
  uDeadAmount: { value: 0.0 },
};

// Pick a guaranteed bright cream-band lamp inside the left-center zone lit at p = 0.5
function pickBrightDeadSocket(image) {
  if (!image) return;
  const off = document.createElement('canvas');
  off.width = BULB_COLS;
  off.height = BULB_ROWS;
  const ctx = off.getContext('2d');
  ctx.drawImage(image, 0, 0, BULB_COLS, BULB_ROWS);
  const data = ctx.getImageData(0, 0, BULB_COLS, BULB_ROWS).data;

  let bestScore = -1;
  let bCol = 15;
  let bRow = 10;
  for (let row = 6; row <= 12; row++) {
    const imgRow = BULB_ROWS - 1 - row;
    for (let col = 9; col <= 15; col++) {
      const i = (imgRow * BULB_COLS + col) * 4;
      const lum = (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
      // Favor brightest core socket inside the glowing dune crest clearly lit at mid-scroll
      const centerBonus = 1.0 - Math.hypot(col - 12.0, row - 9.0) * 0.03;
      const score = lum * centerBonus;
      if (score > bestScore) {
        bestScore = score;
        bCol = col;
        bRow = row;
      }
    }
  }
  deadCol = bCol;
  deadRow = bRow;
  uniforms.uDeadCell.value.set(deadCol, deadRow);
}

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap;
    uniform float uProgress;
    uniform vec2 uRes;
    uniform vec2 uGrid;
    uniform vec2 uDeadCell;
    uniform float uDeadAmount;
    varying vec2 vUv;

    float hash21(vec2 n) {
      n = fract(n * vec2(127.1, 311.7));
      n += dot(n, n + 34.5);
      return fract(n.x * n.y);
    }

    // Authentic tungsten blackbody ramp from cold dark wire -> cherry -> amber -> cream-white
    vec3 tungstenRamp(float heat) {
      float h = clamp(heat, 0.0, 1.0);
      vec3 c0 = vec3(0.03, 0.015, 0.01);
      vec3 c1 = vec3(0.45, 0.09, 0.012);
      vec3 c2 = vec3(0.95, 0.36, 0.05);
      vec3 c3 = vec3(1.0, 0.70, 0.22);
      vec3 c4 = vec3(1.0, 0.88, 0.64);
      vec3 col = mix(c0, c1, smoothstep(0.0, 0.22, h));
      col = mix(col, c2, smoothstep(0.18, 0.48, h));
      col = mix(col, c3, smoothstep(0.42, 0.76, h));
      col = mix(col, c4, smoothstep(0.7, 1.0, h));
      return col;
    }

    vec3 sampleSoft(vec2 uv) {
      vec2 o = vec2(0.012, 0.018);
      vec3 c = texture2D(uMap, clamp(uv, 0.002, 0.998)).rgb * 0.4;
      c += texture2D(uMap, clamp(uv + vec2(o.x, 0.0), 0.002, 0.998)).rgb * 0.15;
      c += texture2D(uMap, clamp(uv - vec2(o.x, 0.0), 0.002, 0.998)).rgb * 0.15;
      c += texture2D(uMap, clamp(uv + vec2(0.0, o.y), 0.002, 0.998)).rgb * 0.15;
      c += texture2D(uMap, clamp(uv - vec2(0.0, o.y), 0.002, 0.998)).rgb * 0.15;
      return c;
    }

    void main() {
      float p = clamp(uProgress, 0.0, 1.0);

      vec2 cellCoord = vUv * uGrid;
      vec2 cellId = floor(cellCoord);
      vec2 local = fract(cellCoord) - 0.5;
      float dist = length(local);

      vec2 cellUv = (cellId + 0.5) / uGrid;
      vec3 srcRgb = sampleSoft(cellUv);
      float srcLum = dot(srcRgb, vec3(0.2126, 0.7152, 0.0722));

      // Per-bulb micro variance so lamps feel hand-wired
      float rnd = hash21(cellId);

      // Thermal warmup wave sweeps across marquee left-to-right with slight upward diagonal
      float wavePos = cellUv.x * 0.86 + (1.0 - cellUv.y) * 0.14 + (rnd - 0.5) * 0.045;
      float heatWave = smoothstep(wavePos - 0.14, wavePos + 0.1, mix(-0.14, 1.18, p));

      // Identify the one blown/dead lamp
      float isDeadCell = step(length(cellId - uDeadCell), 0.1);
      float deadFactor = isDeadCell * uDeadAmount;

      // Filament brightness maps source dune luminance across full blackbody range
      // so foreground dunes burn deep ember red and sky glows warm tungsten cream
      float lampTarget = smoothstep(0.02, 0.88, srcLum);
      float lampHeat = heatWave * (0.16 + 0.84 * pow(lampTarget, 0.88));
      lampHeat *= (1.0 - deadFactor);

      // Steel marquee panel backing with riveted horizontal/vertical seams
      float seamX = smoothstep(0.03, 0.0, abs(fract(vUv.x * 8.0) - 0.0));
      float seamY = smoothstep(0.03, 0.0, abs(fract(vUv.y * 6.0) - 0.0));
      float panelBevel = 0.9 + 0.1 * sin(vUv.x * 3.14159);
      vec3 steel = vec3(0.052, 0.048, 0.046) * panelBevel - vec3(0.018) * max(seamX, seamY);

      // Cast-iron circular socket flange around each lamp
      float flange = smoothstep(0.455, 0.425, dist) * smoothstep(0.32, 0.365, dist);
      float innerCup = smoothstep(0.37, 0.32, dist);
      float bulbGlass = smoothstep(0.34, 0.30, dist);

      // Faint cool overhead studio reflection on every unlit spherical glass dome
      vec2 specOff = local - vec2(-0.11, 0.11);
      float domeSpec = exp(-dot(specOff, specOff) * 58.0);
      float domeSpec2 = exp(-dot(local - vec2(0.1, -0.11), local - vec2(0.1, -0.11)) * 90.0) * 0.3;
      float domeFres = smoothstep(0.18, 0.32, dist) * bulbGlass;

      // Curved tungsten filament hairpin inside glass envelope
      vec2 fPt = local - vec2(0.0, -0.02);
      float fArch = abs(fPt.y - (0.075 - fPt.x * fPt.x * 6.5));
      float fMask = smoothstep(0.026, 0.008, fArch) * smoothstep(0.145, 0.08, abs(fPt.x));

      // Warm halation cast by neighboring glowing bulbs onto steel wall
      vec3 neighborGlow = vec3(0.0);
      for (int oy = -1; oy <= 1; oy++) {
        for (int ox = -1; ox <= 1; ox++) {
          vec2 nId = cellId + vec2(float(ox), float(oy));
          vec2 nUv = (nId + 0.5) / uGrid;
          if (nUv.x < 0.0 || nUv.x > 1.0 || nUv.y < 0.0 || nUv.y > 1.0) continue;
          float nLum = dot(texture2D(uMap, nUv).rgb, vec3(0.2126, 0.7152, 0.0722));
          float nWavePos = nUv.x * 0.86 + (1.0 - nUv.y) * 0.14;
          float nHeat = smoothstep(nWavePos - 0.14, nWavePos + 0.1, mix(-0.14, 1.18, p)) * smoothstep(0.04, 0.95, nLum);
          float nDead = step(length(nId - uDeadCell), 0.1) * uDeadAmount;
          nHeat *= (1.0 - nDead);
          vec2 dVec = (vUv - nUv) * uGrid;
          float w = exp(-dot(dVec, dVec) * 0.82);
          neighborGlow += tungstenRamp(nHeat) * nHeat * w * 0.11;
        }
      }

      // Base cold socket appearance
      vec3 socketCol = steel + neighborGlow * 0.78;
      socketCol = mix(socketCol, vec3(0.11, 0.095, 0.085) + neighborGlow * 0.55, flange * 0.92);
      socketCol = mix(socketCol, vec3(0.032, 0.026, 0.024), innerCup);

      // Cold bulb glass interior + metallic coil wire visible even when dead
      vec3 bulbOff = vec3(0.055, 0.052, 0.058)
        + vec3(0.32, 0.34, 0.38) * domeSpec * 0.65
        + vec3(0.18, 0.16, 0.14) * domeSpec2 * 0.55
        + vec3(0.16, 0.15, 0.14) * domeFres * 0.45
        + vec3(0.14, 0.11, 0.09) * fMask * 0.55;

      // Burned/smoked tint on the blown dead lamp
      vec3 blownGlass = vec3(0.022, 0.02, 0.024)
        + vec3(0.18, 0.16, 0.15) * domeSpec * 0.35
        + vec3(0.28, 0.12, 0.06) * domeFres * 0.32;
      bulbOff = mix(bulbOff, blownGlass, deadFactor);

      // Hot glowing tungsten bulb fused with bold graphic hues from abstract-07.jpg
      vec3 blackbody = tungstenRamp(lampHeat);
      vec3 tintedBulb = mix(blackbody, srcRgb * (0.48 + 1.05 * lampHeat), 0.54);

      float coreRadial = exp(-dot(local, local) * 16.0);
      float outerGlassGlow = exp(-dot(local, local) * 6.5);

      vec3 bulbOn = tintedBulb * (0.34 + outerGlassGlow * 0.68 + coreRadial * 0.46)
        + mix(blackbody, vec3(1.0, 0.95, 0.78), lampHeat * 0.65) * fMask * (0.72 + lampHeat * 1.15)
        + vec3(1.0, 0.92, 0.8) * domeSpec * (0.28 + lampHeat * 0.48);

      vec3 bulbFinal = mix(bulbOff, bulbOn, smoothstep(0.01, 0.18, lampHeat));

      // Combine socket steel and lamp globe
      vec3 col = mix(socketCol, bulbFinal, bulbGlass);

      // Subtle warm aura directly on socket rim when bulb burns intensely
      col += tintedBulb * lampHeat * smoothstep(0.49, 0.25, dist) * (1.0 - bulbGlass) * 0.42;

      // Outer theatre marquee dark iron trim vignette
      vec2 edge = abs(vUv - 0.5) * 2.0;
      float frameVig = 1.0 - smoothstep(0.88, 1.02, max(edge.x, edge.y)) * 0.42;
      col *= frameVig;

      // Subtle red-brown dead scorch notch directly on socket bezel when blown
      col += vec3(0.42, 0.08, 0.02) * deadFactor * flange * 0.35;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

function renderAtProgress(pRaw) {
  const p = Math.max(0, Math.min(1, pRaw));
  uniforms.uProgress.value = p;

  // Timeline of the dead bulb & climbing service dot:
  // 0.00 - 0.22: all cold, lamps begin warming
  // 0.24 - 0.78: dead bulb at (deadCol, deadRow) is OUT (flickers briefly near 0.26 and 0.76)
  // 0.28 - 0.78: cyan service dot climbs vertically from bottom edge up to dead bulb to swap it
  // 0.82 - 1.00: repaired! fresh bulb glows at full equilibrium, service dot parked/faded
  let deadAmt = 0;
  if (p >= 0.22 && p < 0.82) {
    const enter = THREE.MathUtils.smoothstep(p, 0.22, 0.30);
    const exit = 1.0 - THREE.MathUtils.smoothstep(p, 0.75, 0.82);
    const flicker = (p < 0.32) ? (0.65 + 0.35 * Math.sin(p * 110.0)) : 1.0;
    deadAmt = Math.min(1, enter * exit * flicker);
  }
  uniforms.uDeadAmount.value = deadAmt;

  // Update SVG service carriage coordinates in current viewport size
  const w = window.innerWidth;
  const h = window.innerHeight;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);

  const deadX = ((deadCol + 0.5) / BULB_COLS) * w;
  const deadY = h - ((deadRow + 0.5) / BULB_ROWS) * h; // SVG Y is top-down

  // Service dot climbs from bottom edge (y = h - 14) to deadY
  const climbRaw = (p - 0.26) / 0.50; // 0 at p=0.26, ~0.48 at p=0.50, 1.0 at p=0.76
  const climbT = Math.max(0, Math.min(1, climbRaw));
  const dotY = THREE.MathUtils.lerp(h - 12, deadY, climbT);
  const serviceVis = p > 0.24 && p < 0.84
    ? Math.min(1, THREE.MathUtils.smoothstep(p, 0.24, 0.32) * (1.0 - THREE.MathUtils.smoothstep(p, 0.78, 0.84)))
    : 0;

  railLine.setAttribute('x1', deadX.toFixed(1));
  railLine.setAttribute('x2', deadX.toFixed(1));
  railLine.setAttribute('y1', h.toFixed(1));
  railLine.setAttribute('y2', deadY.toFixed(1));
  railLine.setAttribute('opacity', (serviceVis * 0.82).toFixed(2));

  const ringR = Math.max(14, (w / BULB_COLS) * 0.62);
  faultRing.setAttribute('cx', deadX.toFixed(1));
  faultRing.setAttribute('cy', deadY.toFixed(1));
  faultRing.setAttribute('r', ringR.toFixed(1));
  faultRing.setAttribute('opacity', (deadAmt * 0.92).toFixed(2));

  serviceGlow.setAttribute('cx', deadX.toFixed(1));
  serviceGlow.setAttribute('cy', dotY.toFixed(1));
  serviceGlow.setAttribute('opacity', serviceVis.toFixed(2));

  serviceDot.setAttribute('cx', deadX.toFixed(1));
  serviceDot.setAttribute('cy', dotY.toFixed(1));
  serviceDot.setAttribute('opacity', serviceVis.toFixed(2));

  // Position service pill cleanly beside the climbing dot
  const labelRow = BULB_ROWS - deadRow;
  serviceTag.style.left = `${deadX.toFixed(1)}px`;
  serviceTag.style.top = `${dotY.toFixed(1)}px`;
  serviceTag.style.opacity = serviceVis.toFixed(2);
  serviceTag.textContent = p < 0.73
    ? `SWAP → C${String(deadCol + 1).padStart(2, '0')}·R${String(labelRow).padStart(2, '0')}`
    : `SEATED ✓`;

  // Readouts
  const kelvin = Math.round(THREE.MathUtils.lerp(300, 3150, Math.pow(p, 0.85)));
  const activeLamps = Math.max(
    0,
    Math.round(THREE.MathUtils.clamp(p * 1.05, 0, 1) * TOTAL_BULBS) - (deadAmt > 0.5 ? 1 : 0)
  );
  elKelvin.textContent = `${String(kelvin).padStart(4, '0')} K`;
  elLamps.textContent = `${String(activeLamps).padStart(3, '0')} / ${TOTAL_BULBS}`;
  elRail.style.width = `${(p * 100).toFixed(1)}%`;

  elStatus.classList.remove('fault', 'ok');
  if (p < 0.16) {
    elStatus.textContent = 'Cold Grid';
  } else if (deadAmt > 0.25) {
    elStatus.textContent = `1 Out · C${deadCol + 1}R${labelRow}`;
    elStatus.classList.add('fault');
  } else if (p < 0.86) {
    elStatus.textContent = 'Swapping Bulb';
  } else {
    elStatus.textContent = 'Nominal · 576';
    elStatus.classList.add('ok');
  }

  renderer.render(scene, camera);
}

function handleResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  uniforms.uRes.value.set(w, h);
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
