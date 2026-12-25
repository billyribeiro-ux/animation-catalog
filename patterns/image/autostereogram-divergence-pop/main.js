import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.6;
const BASE_REPEAT = 112;
const SIRDS_W = 800;
const SIRDS_H = 500;
const TILE_SIZE = 128;
const DEPTH_SRC = '/assets/depth-map.jpg';
const COLOR_SRC = '/assets/depth-color.jpg';

const canvas = document.getElementById('gl');
const track = document.getElementById('track');
const fixPair = document.getElementById('fixPair');
const repeatText = document.getElementById('repeatText');
const depthText = document.getElementById('depthText');
const lockText = document.getElementById('lockText');
const kickerText = document.getElementById('kickerText');
const meterLabel = document.getElementById('meterLabel');
const meterFill = document.getElementById('meterFill');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Generate an archival mineral wallpaper tile (richer and warmer than binary TV noise)
function buildWallpaperTile() {
  const c = document.createElement('canvas');
  c.width = TILE_SIZE;
  c.height = TILE_SIZE;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(TILE_SIZE, TILE_SIZE);
  const rand = mulberry32(90817);

  // Subtle lithograph palette: deep slate, teal-blue, muted ochre, warm bone flecks
  const palette = [
    [22, 30, 44],
    [40, 60, 82],
    [66, 108, 128],
    [118, 152, 162],
    [192, 146, 102],
    [224, 212, 190],
    [152, 86, 68],
  ];

  for (let y = 0; y < TILE_SIZE; y++) {
    for (let x = 0; x < TILE_SIZE; x++) {
      const idx = (y * TILE_SIZE + x) * 4;
      const base = palette[Math.floor(rand() * palette.length)];
      const n = (rand() - 0.5) * 34;
      // Add faint vertical engraving harmonic so column repeats read authentically
      const stripe = Math.sin((x / TILE_SIZE) * Math.PI * 16) * 8;
      img.data[idx] = Math.max(0, Math.min(255, base[0] + n + stripe));
      img.data[idx + 1] = Math.max(0, Math.min(255, base[1] + n + stripe * 0.8));
      img.data[idx + 2] = Math.max(0, Math.min(255, base[2] + n));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Stamp small subtle diamond/dot motifs wrapped cleanly across tile edges
  for (let i = 0; i < 64; i++) {
    const px = Math.floor(rand() * TILE_SIZE);
    const py = Math.floor(rand() * TILE_SIZE);
    const rad = 1.6 + rand() * 3.2;
    const col = rand() > 0.45 ? 'rgba(232, 224, 206, 0.28)' : 'rgba(22, 32, 46, 0.42)';
    ctx.fillStyle = col;
    for (const ox of [-TILE_SIZE, 0, TILE_SIZE]) {
      for (const oy of [-TILE_SIZE, 0, TILE_SIZE]) {
        ctx.beginPath();
        ctx.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return c;
}

// Precompute an authentic Thimbleby-Inglis-Witten linked-pixel autostereogram from depth-map.jpg
function buildSIRDS(depthImg, tileCanvas) {
  const dc = document.createElement('canvas');
  dc.width = SIRDS_W;
  dc.height = SIRDS_H;
  const dctx = dc.getContext('2d', { willReadFrequently: true });
  dctx.drawImage(depthImg, 0, 0, SIRDS_W, SIRDS_H);
  const depthPixels = dctx.getImageData(0, 0, SIRDS_W, SIRDS_H).data;

  const tctx = tileCanvas.getContext('2d', { willReadFrequently: true });
  const tileData = tctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = SIRDS_W;
  outCanvas.height = SIRDS_H;
  const octx = outCanvas.getContext('2d');
  const outImg = octx.createImageData(SIRDS_W, SIRDS_H);
  const out = outImg.data;

  const eyeSep = 112;
  const mu = 0.34;
  const same = new Int32Array(SIRDS_W);

  for (let y = 0; y < SIRDS_H; y++) {
    for (let x = 0; x < SIRDS_W; x++) same[x] = x;

    for (let x = 0; x < SIRDS_W; x++) {
      const z = depthPixels[(y * SIRDS_W + x) * 4] / 255;
      const sep = Math.round(((1 - mu * z) * eyeSep) / (2 - mu * z) * 2);
      const left = x - Math.floor(sep / 2);
      const right = left + sep;

      if (left >= 0 && right < SIRDS_W) {
        let l = left;
        let r = right;
        while (same[l] !== l && same[l] !== r) {
          if (same[l] < r) {
            l = same[l];
          } else {
            const tmp = same[l];
            same[l] = r;
            r = tmp;
          }
        }
        same[l] = r;
      }
    }

    const colorRef = new Int32Array(SIRDS_W).fill(-1);
    const ty = y % TILE_SIZE;
    for (let x = SIRDS_W - 1; x >= 0; x--) {
      if (same[x] === x) {
        colorRef[x] = x;
      } else {
        colorRef[x] = colorRef[same[x]];
      }
      const srcX = (colorRef[x] >= 0 ? colorRef[x] : x) % TILE_SIZE;
      const ti = (ty * TILE_SIZE + srcX) * 4;
      const oi = (y * SIRDS_W + x) * 4;
      out[oi] = tileData[ti];
      out[oi + 1] = tileData[ti + 1];
      out[oi + 2] = tileData[ti + 2];
      out[oi + 3] = 255;
    }
  }
  octx.putImageData(outImg, 0, 0);
  return outCanvas;
}

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uTile: { value: null },
  uSirds: { value: null },
  uDepth: { value: null },
  uColor: { value: null },
  uProg: { value: 0 },
  uAspect: { value: 16 / 9 },
  uImgAspect: { value: 16 / 10 },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uTile;
    uniform sampler2D uSirds;
    uniform sampler2D uDepth;
    uniform sampler2D uColor;
    uniform float uProg;
    uniform float uAspect;
    uniform float uImgAspect;
    varying vec2 vUv;

    vec2 coverUv(vec2 uv, float viewA, float imgA) {
      vec2 s = vec2(1.0);
      if (viewA > imgA) {
        s.y = imgA / viewA;
      } else {
        s.x = viewA / imgA;
      }
      return (uv - 0.5) * s + 0.5;
    }

    void main() {
      vec2 uv = coverUv(vUv, uAspect, uImgAspect);
      float d = texture2D(uDepth, uv).r;

      // Smooth three-act curves: 0 = flat noise, 0.5 = bands crawling, 1.0 = figure standing clear
      float crawlAmt = smoothstep(0.06, 0.48, uProg) * (1.0 - smoothstep(0.56, 0.94, uProg));
      float popAmt = smoothstep(0.46, 0.96, uProg);
      float sirdsMix = smoothstep(0.08, 0.46, uProg);

      // Horizontal repeat period shifts dramatically with scroll
      float repeatFreq = mix(11.4, 7.2, smoothstep(0.0, 1.0, uProg));
      vec2 flatTileUv = vec2(uv.x * repeatFreq, uv.y * (repeatFreq / uImgAspect));
      vec3 flatNoise = texture2D(uTile, fract(flatTileUv)).rgb;

      // Real linked-pixel SIRDS with progressive horizontal parallax shift by depth plane
      float shear = (d - 0.35) * mix(0.0, 0.052, smoothstep(0.16, 0.72, uProg));
      vec2 sirdsUv = vec2(clamp(uv.x + shear, 0.002, 0.998), uv.y);
      vec3 sirdsCol = texture2D(uSirds, sirdsUv).rgb;

      // Crawling horizontal moire/disparity bands buckling across depth contours at mid-scroll
      float bandFreq = 22.0 + d * 30.0;
      float bandWave = sin((uv.x * bandFreq - uProg * 14.0) + d * 12.5);
      float contourBand = smoothstep(0.22, 0.90, bandWave) * crawlAmt;

      // Analytical depth normal for crisp 3D relief shading when popped
      vec2 texStep = vec2(0.0045, 0.0072);
      float dL = texture2D(uDepth, clamp(uv - vec2(texStep.x, 0.0), 0.0, 1.0)).r;
      float dR = texture2D(uDepth, clamp(uv + vec2(texStep.x, 0.0), 0.0, 1.0)).r;
      float dD = texture2D(uDepth, clamp(uv - vec2(0.0, texStep.y), 0.0, 1.0)).r;
      float dU = texture2D(uDepth, clamp(uv + vec2(0.0, texStep.y), 0.0, 1.0)).r;
      float edgeMask = smoothstep(0.0, 0.02, uv.x) * smoothstep(1.0, 0.98, uv.x);
      float edgeMag = clamp(length(vec2(dR - dL, dU - dD)) * 11.5, 0.0, 1.0) * edgeMask;

      vec3 surfN = normalize(vec3((dL - dR) * 14.0, (dD - dU) * 14.0, 1.0));
      vec3 keyL = normalize(vec3(-0.45, 0.62, 0.64));
      float reliefLight = 0.56 + 0.58 * max(0.0, dot(surfN, keyL));

      // Binocular cyan/amber disparity fringe separating planes during crawl and pop
      float dCyan = texture2D(uDepth, clamp(uv + vec2(0.011 * (crawlAmt * 0.9 + popAmt * 0.35) * d, 0.0), 0.0, 1.0)).r;
      float dAmber = texture2D(uDepth, clamp(uv - vec2(0.011 * (crawlAmt * 0.9 + popAmt * 0.35) * d, 0.0), 0.0, 1.0)).r;
      vec3 stereoFringe = vec3(
        max(0.0, dAmber - d) * 1.45,
        abs(dCyan - dAmber) * 0.55,
        max(0.0, dCyan - d) * 1.65
      );

      // Start from flat noise -> shift into crawling depth-sheared SIRDS bands
      vec3 col = mix(flatNoise, sirdsCol, sirdsMix);

      // Accentuate crawling bands clearly around ridges & sky planes at mid-scroll
      vec3 bandTint = mix(vec3(0.06, 0.10, 0.18), vec3(0.42, 0.82, 0.92), d);
      col = mix(col, col * 0.62 + bandTint * 0.68, contourBand * 0.58);
      col += vec3(0.96, 0.72, 0.42) * edgeMag * crawlAmt * 0.52;
      col += stereoFringe * (0.75 * crawlAmt + 0.38 * popAmt);

      // At stop 2, lock the subject into stark naked-eye 3D relief while preserving wallpaper grain
      vec3 plateCol = texture2D(uColor, uv).rgb;
      float castSample = texture2D(uDepth, clamp(uv + vec2(-0.014, 0.022), 0.0, 1.0)).r;
      float ridgeShadow = smoothstep(0.02, 0.14, castSample - d) * 0.48;

      // Keep subtle fine grain etched into every plane so it reads as the same stereogram fused
      vec2 microUv = vec2(uv.x * 16.0 - d * 0.35, uv.y * 10.0);
      vec3 microGrain = texture2D(uTile, fract(microUv)).rgb;
      vec3 fused = mix(plateCol, plateCol * (0.82 + 0.36 * microGrain), 0.24);
      fused *= reliefLight * (1.0 - ridgeShadow);
      // Add luminous rim tracing each stepped depth shelf so foreground pops right off the sheet
      fused += vec3(0.98, 0.88, 0.74) * edgeMag * 0.34 * (0.3 + 0.7 * d);
      // Push atmospheric depth separation (far dark cool indigo, near bright lifted relief)
      fused = mix(fused * vec3(0.76, 0.80, 0.92), fused * 1.12, smoothstep(0.18, 0.82, d));

      col = mix(col, fused, popAmt);

      // Subtle museum vignette framing the optical plate
      vec2 vc = vUv - 0.5;
      float vig = smoothstep(0.84, 0.32, length(vc * vec2(1.0, 1.15)));
      col *= mix(0.66, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

let currentP = 0;

function updateHUD(p) {
  meterFill.style.transform = `scaleX(${p.toFixed(4)})`;
  meterLabel.textContent = `Disparity ${String(Math.round(p * 100)).padStart(2, '0')}%`;

  const rep = Math.round(BASE_REPEAT + p * 66);
  repeatText.textContent = `${rep}px`;
  depthText.textContent = `${(p * 1.0).toFixed(1)}`;
  fixPair.style.gap = `${Math.round(BASE_REPEAT + p * 66)}px`;

  if (p < 0.32) {
    kickerText.textContent = '01 / Flat Wallpaper Noise';
    lockText.textContent = 'Flat';
  } else if (p < 0.72) {
    kickerText.textContent = '02 / Bands Crawling';
    lockText.textContent = 'Shift';
  } else {
    kickerText.textContent = '03 / Naked-Eye 3D Relief';
    lockText.textContent = 'Locked';
  }
}

function render(p) {
  currentP = THREE.MathUtils.clamp(p, 0, 1);
  uniforms.uProg.value = currentP;
  updateHUD(currentP);
  renderer.render(scene, camera);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  uniforms.uAspect.value = w / h;
  renderer.setSize(w, h, false);
  render(currentP);
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

Promise.all([loadImage(DEPTH_SRC), loadImage(COLOR_SRC)]).then(([depthImg, colorImg]) => {
  const tileCanvas = buildWallpaperTile();
  const sirdsCanvas = buildSIRDS(depthImg, tileCanvas);

  const tileTex = new THREE.CanvasTexture(tileCanvas);
  tileTex.wrapS = THREE.RepeatWrapping;
  tileTex.wrapT = THREE.RepeatWrapping;
  tileTex.minFilter = THREE.LinearFilter;
  tileTex.magFilter = THREE.LinearFilter;

  const sirdsTex = new THREE.CanvasTexture(sirdsCanvas);
  sirdsTex.minFilter = THREE.LinearFilter;
  sirdsTex.magFilter = THREE.LinearFilter;

  const depthTex = new THREE.Texture(depthImg);
  depthTex.needsUpdate = true;

  const colorTex = new THREE.Texture(colorImg);
  colorTex.needsUpdate = true;

  uniforms.uTile.value = tileTex;
  uniforms.uSirds.value = sirdsTex;
  uniforms.uDepth.value = depthTex;
  uniforms.uColor.value = colorTex;
  uniforms.uImgAspect.value = colorImg.naturalWidth / colorImg.naturalHeight;

  resize();
  window.addEventListener('resize', resize);

  const proxy = { p: 0 };
  if (reducedMotion) {
    ScrollTrigger.create({
      trigger: track,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => render(self.progress),
    });
    render(0);
  } else {
    gsap.to(proxy, {
      p: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        scrub: SCRUB,
      },
      onUpdate: () => render(proxy.p),
    });
    render(0);
  }
});
