import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const MAX_DISTORTION = 1.8;
const SCRUB = 0.6;

function buildArchitecturePlate(width = 1600, height = 1000) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');

  const horizonY = height * 0.56;
  const cx = width * 0.5;

  // Sky gradient — crisp silver-gelatin overcast tone
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, '#181a1d');
  sky.addColorStop(0.45, '#464a50');
  sky.addColorStop(0.84, '#a2a5aa');
  sky.addColorStop(1, '#d8d9db');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY);

  // Subtle architectural cloud bands
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const y = (i / 16) * horizonY * 0.88 + 14;
    const h = 12 + (i % 5) * 11;
    const alpha = 0.04 + (i % 3) * 0.025;
    ctx.fillStyle = i % 2 === 0 ? `rgba(245,246,248,${alpha})` : `rgba(20,22,25,${alpha * 0.9})`;
    ctx.fillRect(0, y, width, h);
  }
  ctx.restore();

  // Plaza paving base
  const floor = ctx.createLinearGradient(0, horizonY, 0, height);
  floor.addColorStop(0, '#9c9e9f');
  floor.addColorStop(0.28, '#66686b');
  floor.addColorStop(0.75, '#2b2d30');
  floor.addColorStop(1, '#141517');
  ctx.fillStyle = floor;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // Architectural courtyard elevation (strong horizontal & vertical lines!)
  const facadeTop = height * 0.14;
  const facadeLeft = width * 0.05;
  const facadeRight = width * 0.95;
  const facadeW = facadeRight - facadeLeft;
  const facadeH = horizonY - facadeTop;

  // Main upper concrete slab backing
  const wallGrad = ctx.createLinearGradient(0, facadeTop, 0, horizonY);
  wallGrad.addColorStop(0, '#ecebe7');
  wallGrad.addColorStop(0.55, '#c7c6c2');
  wallGrad.addColorStop(1, '#7a7b7c');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(facadeLeft, facadeTop, facadeW, facadeH);

  // Flanking wing towers extending straight to corners for unmistakable corner distortion
  const drawWing = (x, w, flip) => {
    const wingTop = height * 0.03;
    const wingBottom = height * 0.82;
    const g = ctx.createLinearGradient(x, wingTop, x + w, wingTop);
    g.addColorStop(0, flip ? '#26282c' : '#d2d2ce');
    g.addColorStop(1, flip ? '#d2d2ce' : '#26282c');
    ctx.fillStyle = g;
    ctx.fillRect(x, wingTop, w, wingBottom - wingTop);

    // Deep brutalist horizontal louver floors
    const floors = 9;
    for (let i = 0; i < floors; i++) {
      const fy = wingTop + 18 + i * ((wingBottom - wingTop - 36) / floors);
      const fh = (wingBottom - wingTop - 36) / floors;
      ctx.fillStyle = '#0e0f11';
      ctx.fillRect(x + 14, fy + fh * 0.24, w - 28, fh * 0.48);
      ctx.fillStyle = '#e5e4df';
      ctx.fillRect(x + 6, fy, w - 12, fh * 0.14);

      // Mullions
      ctx.fillStyle = '#6c6e72';
      for (let m = 1; m < 4; m++) {
        ctx.fillRect(x + 14 + (m * (w - 28)) / 4 - 2, fy + fh * 0.24, 4, fh * 0.48);
      }
    }
    // Crisp dark vertical shadow seam
    ctx.fillStyle = '#0a0b0d';
    ctx.fillRect(flip ? x : x + w - 10, wingTop, 10, wingBottom - wingTop);
  };

  // Recessed central glass curtain-wall atrium
  const bays = 12;
  const bayW = facadeW / bays;
  const rows = 5;
  const rowH = facadeH / rows;

  for (let r = 0; r < rows; r++) {
    const y = facadeTop + r * rowH;
    // Recessed shadow band
    const glass = ctx.createLinearGradient(0, y, 0, y + rowH);
    glass.addColorStop(0, r === rows - 1 ? '#0c0d0f' : '#1b1d21');
    glass.addColorStop(0.45, r === rows - 1 ? '#17191c' : '#3a3e44');
    glass.addColorStop(1, r === rows - 1 ? '#070809' : '#24272c');
    ctx.fillStyle = glass;
    ctx.fillRect(facadeLeft, y + 10, facadeW, rowH - 18);

    // Subtle diagonal glass reflections
    for (let b = 0; b < bays; b++) {
      const bx = facadeLeft + b * bayW;
      ctx.fillStyle = b % 3 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(bx + 8, y + 14, bayW * 0.36, rowH - 26);

      // Vertical colonnade piers
      const pier = ctx.createLinearGradient(bx, 0, bx + 18, 0);
      pier.addColorStop(0, '#f1f0ec');
      pier.addColorStop(0.55, '#c9c9c4');
      pier.addColorStop(1, '#55575b');
      ctx.fillStyle = pier;
      ctx.fillRect(bx - 9, facadeTop, 18, facadeH);
    }

    // Bright horizontal cornice spandrel
    ctx.fillStyle = '#f2f1ed';
    ctx.fillRect(facadeLeft - 12, y, facadeW + 24, 10);
    ctx.fillStyle = '#333538';
    ctx.fillRect(facadeLeft - 12, y + 10, facadeW + 24, 4);
  }

  // Grand monumental parapet cornice across full width
  ctx.fillStyle = '#f5f4f0';
  ctx.fillRect(0, facadeTop - 20, width, 20);
  ctx.fillStyle = '#202226';
  ctx.fillRect(0, facadeTop, width, 7);

  // Upper floating roof canopy beams spanning left-to-right near top edge
  ctx.fillStyle = '#111214';
  ctx.fillRect(0, height * 0.055, width, 16);
  ctx.fillStyle = '#d4d4cf';
  ctx.fillRect(0, height * 0.071, width, 8);
  for (let i = 0; i <= 16; i++) {
    const x = (i / 16) * width;
    ctx.fillStyle = '#2f3136';
    ctx.fillRect(x - 4, 0, 8, height * 0.06);
  }

  // Side brutalist wing blocks drawn after facade rows & before central plaza
  // Wait — draw plaza paving grid clipped between wing edges so paving never crosses wing towers!
  const archW = width * 0.2;
  const archH = rowH * 2.1;
  ctx.fillStyle = '#090a0c';
  ctx.fillRect(cx - archW / 2, horizonY - archH, archW, archH);
  ctx.strokeStyle = '#efeee9';
  ctx.lineWidth = 10;
  ctx.strokeRect(cx - archW / 2, horizonY - archH, archW, archH);
  // Subtle receding lobby ceiling lines
  ctx.strokeStyle = 'rgba(235,235,230,0.45)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    const iw = archW * (1 - t * 0.52);
    const ih = archH * (1 - t * 0.42);
    ctx.strokeRect(cx - iw / 2, horizonY - ih, iw, ih);
  }

  // Crisp horizon datum step & balustrade
  ctx.fillStyle = '#e7e6e2';
  ctx.fillRect(0, horizonY - 4, width, 6);
  ctx.fillStyle = '#181a1c';
  ctx.fillRect(0, horizonY + 2, width, 8);

  // Strong perspective plaza paving grid (straight horizontal + radial vanishing lines)
  const vpX = cx;
  const vpY = horizonY - height * 0.04;
  ctx.strokeStyle = 'rgba(240, 239, 234, 0.72)';
  ctx.lineWidth = 2.2;
  for (let i = -14; i <= 14; i++) {
    const bx = cx + i * (width / 11);
    ctx.beginPath();
    ctx.moveTo(vpX + (bx - vpX) * 0.09, horizonY + 8);
    ctx.lineTo(bx, height);
    ctx.stroke();
  }
  // Horizontal transverse paving joints (quadratic depth spacing)
  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const y = horizonY + 8 + Math.pow(t, 1.85) * (height - horizonY - 8);
    ctx.strokeStyle = `rgba(242, 241, 236, ${0.38 + t * 0.45})`;
    ctx.lineWidth = 1.4 + t * 2.2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Side brutalist wing blocks drawn LAST so they stand cleanly in front of the plaza grid
  drawWing(0, width * 0.145, false);
  drawWing(width * 0.855, width * 0.145, true);

  // Crisp dark foreground bollards & edge light shafts
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const bx = cx + i * (width * 0.13);
    const bh = 74;
    const bw = 18;
    const bg = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
    bg.addColorStop(0, '#ededeb');
    bg.addColorStop(0.55, '#5b5d60');
    bg.addColorStop(1, '#111214');
    ctx.fillStyle = bg;
    ctx.fillRect(bx - bw / 2, horizonY - bh * 0.35, bw, bh);
    // Long shadow across plaza
    ctx.fillStyle = 'rgba(10, 11, 13, 0.42)';
    ctx.beginPath();
    ctx.moveTo(bx - bw / 2, horizonY + bh * 0.65);
    ctx.lineTo(bx + bw / 2, horizonY + bh * 0.65);
    ctx.lineTo(bx + bw * 1.9 + i * 28, height);
    ctx.lineTo(bx - bw * 0.6 + i * 22, height);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle architectural tile/checker accents along left & right edges so corner stretch pops
  const drawEdgeMarkers = (isRight) => {
    const xBase = isRight ? width - 22 : 6;
    for (let j = 0; j < 20; j++) {
      const y = (j / 20) * height;
      ctx.fillStyle = j % 2 === 0 ? 'rgba(255,255,255,0.42)' : 'rgba(0,0,0,0.55)';
      ctx.fillRect(xBase, y, 16, height / 20 - 2);
    }
  };
  drawEdgeMarkers(false);
  drawEdgeMarkers(true);

  // Subtle film grain texture across the plate
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 256;
  grainCanvas.height = 256;
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(256, 256);
  let seed = 4219;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = 110 + (seed % 38);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 22;
  }
  gctx.putImageData(img, 0, 0);
  ctx.fillStyle = ctx.createPattern(grainCanvas, 'repeat');
  ctx.fillRect(0, 0, width, height);

  return c;
}

const wrap = document.getElementById('wrap');
const canvas = document.getElementById('gl');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const plateCanvas = buildArchitecturePlate(1600, 1000);
const plateTex = new THREE.CanvasTexture(plateCanvas);
plateTex.minFilter = THREE.LinearFilter;
plateTex.magFilter = THREE.LinearFilter;
plateTex.wrapS = THREE.ClampToEdgeWrapping;
plateTex.wrapT = THREE.ClampToEdgeWrapping;

const uniforms = {
  uTex: { value: plateTex },
  uResolution: { value: new THREE.Vector2(1280, 560) },
  uTexAspect: { value: 1600 / 1000 },
  uDistortion: { value: MAX_DISTORTION },
  uProgress: { value: 0 },
};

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
    precision highp float;
    uniform sampler2D uTex;
    uniform vec2 uResolution;
    uniform float uTexAspect;
    uniform float uDistortion;
    uniform float uProgress;
    varying vec2 vUv;

    vec2 fisheyeMap(vec2 p, float k) {
      // Positive k shrinks sampling radius near corners -> straight lines bulge OUT (barrel fisheye)
      float r2 = dot(p, p);
      return p / (1.0 + k * r2 + 0.16 * k * r2 * r2);
    }

    // Thin matte calibration ruler ticks
    float tickGrid(vec2 p, float aspect) {
      vec2 g = vec2(p.x * aspect, p.y);
      float sx = abs(fract(g.x * 6.0 + 0.5) - 0.5) / (6.0 * 0.009);
      float sy = abs(fract(g.y * 5.0 + 0.5) - 0.5) / (5.0 * 0.009);
      float line = (1.0 - smoothstep(0.0, 1.0, min(sx, sy))) * 0.085;
      return line;
    }

    void main() {
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      vec2 ndc = vUv * 2.0 - 1.0;

      // Quiet dark optical bench around plate so outer barrel bulge & corner pull both read clearly
      float plateScale = mix(0.86, 0.90, uProgress);
      vec2 p = ndc / plateScale;
      p.x *= aspect / uTexAspect;

      // Keep horizon pixel-accurate while the edges bow strongly outward at t=0
      float k = uDistortion * 0.48;
      // Zoom adjusts subtly so corners visibly expand outward from t=0 to t=1
      float zoomComp = mix(1.06, 1.0, uProgress);
      vec2 warped = fisheyeMap(p / zoomComp, k);

      // Inverse-shaped display crop mask: rounded bulging barrel at t=0 -> crisp sharp rectangle at t=1
      vec2 edgeTest = p / mix(1.0, 1.0, uProgress);
      float r2Edge = dot(edgeTest, edgeTest);
      vec2 frameMaskCoord = edgeTest * (1.0 + k * 0.44 * r2Edge);
      float maxBox = max(abs(frameMaskCoord.x), abs(frameMaskCoord.y));
      float inside = 1.0 - smoothstep(0.985, 1.0, maxBox);

      // Sample plate inside distorted UVs
      vec2 uv = warped * 0.5 + 0.5;
      vec3 bg = vec3(0.036, 0.037, 0.043);
      bg += vec3(tickGrid(ndc, aspect));

      vec3 photo = texture2D(uTex, clamp(uv, 0.0, 1.0)).rgb;

      // Optical corner falloff relaxes as rectilinear pulls edges taut
      float r2 = dot(p, p);
      float vig = 1.0 - smoothstep(0.42, 1.95, r2) * mix(0.32, 0.06, uProgress);
      photo *= vig;

      // Faint warm highlight on the stretched outer corners once rectilinear snaps straight
      float cornerStretch = smoothstep(0.82, 1.42, length(p)) * uProgress;
      photo += vec3(cornerStretch * 0.14, cornerStretch * 0.06, cornerStretch * 0.03);

      // Thin ivory perimeter along the bulging barrel / rectilinear frame
      float border = smoothstep(0.972, 0.986, maxBox) * (1.0 - smoothstep(0.996, 1.012, maxBox));

      vec3 col = mix(bg, photo, inside);
      col = mix(col, vec3(0.92, 0.90, 0.86), border * 0.58);

      // Straight horizon datum rule (plate horizon is at texture y=0.44 -> ndc.y = -0.12)
      float horizonTargetNdc = (0.44 * 2.0 - 1.0) * zoomComp * plateScale;
      float dHorizon = abs(ndc.y - horizonTargetNdc);
      float dashH = step(0.45, fract((ndc.x * aspect) * 14.0));
      float hLine = (1.0 - smoothstep(0.0, 0.0042, dHorizon)) * dashH * step(abs(ndc.x), 0.95);
      col = mix(col, vec3(1.0, 0.353, 0.122), hLine * 0.78);

      // Vertical plumb datum rules aligned to wing seams (x = ±0.71)
      float plumbX = 0.71 * (uTexAspect / aspect) * zoomComp * plateScale;
      float dV = min(abs(ndc.x + plumbX), abs(ndc.x - plumbX));
      float dashV = step(0.48, fract(ndc.y * 12.0));
      float vLine = (1.0 - smoothstep(0.0, 0.0038, dV)) * dashV * step(abs(ndc.y), 0.90);
      col = mix(col, vec3(1.0, 0.353, 0.122), vLine * 0.58);

      // Center optical crosshair
      float crossD = min(abs(ndc.x * aspect), abs(ndc.y));
      float crossLen = step(length(vec2(ndc.x * aspect, ndc.y)), 0.042);
      float cross = (1.0 - smoothstep(0.0, 0.003, crossD)) * crossLen;
      col = mix(col, vec3(0.96, 0.94, 0.9), cross * 0.45);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(mesh);

const valK = document.getElementById('val-k');
const valLens = document.getElementById('val-lens');
const valStretch = document.getElementById('val-stretch');
const valState = document.getElementById('val-state');
const meterFill = document.getElementById('meter-fill');

const proxy = { p: 0 };

function updateReadouts(p) {
  const k = MAX_DISTORTION * (1 - p);
  const focal = Math.round(8 + p * 8);
  const stretch = 1 + p * 0.94;
  valK.textContent = k > 0.01 ? `+${k.toFixed(2)}` : '0.00';
  valLens.textContent = p < 0.35 ? `${focal} mm Fisheye` : p < 0.85 ? `${focal} mm Corrected` : `${focal} mm Rectilinear`;
  valStretch.textContent = `${stretch.toFixed(2)}×`;
  valState.textContent = p < 0.25 ? 'Barrel Bow' : p < 0.78 ? 'Uncurling Horizon' : 'True Perspective';
  meterFill.style.width = `${(p * 100).toFixed(1)}%`;
}

function renderFrame() {
  const p = Math.max(0, Math.min(1, proxy.p));
  uniforms.uProgress.value = p;
  uniforms.uDistortion.value = MAX_DISTORTION * (1 - p);
  updateReadouts(p);
  renderer.render(scene, camera);
}

function resize() {
  const w = Math.max(1, wrap.clientWidth);
  const h = Math.max(1, wrap.clientHeight);
  renderer.setSize(w, h, false);
  uniforms.uResolution.value.set(w, h);
  renderFrame();
}

window.addEventListener('resize', resize);
resize();

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduceMotion) {
  proxy.p = 1;
  renderFrame();
} else {
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
    onUpdate: renderFrame,
  });
}
