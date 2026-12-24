/**
 * Polarizer Ring Kill Gloss.
 *
 * A Three.js optical shader paired with a machined SVG knurled filter bezel. Rotating the
 * ring from 0° to 90° suppresses window glass reflections and glossy foliage glare via
 * Malus's law (cos² θ) while deepening the sky to rich cobalt and applying edge vignette.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const MAX_ANGLE_DEG = 90; // polarizer rotation in degrees
const GLARE_STRENGTH = 1.0; // window & leaf specular glare intensity at 0°
const SKY_COBALT_BOOST = 1.0; // Rayleigh sky deepening at 90°
const VIGNETTE_STRENGTH = 0.52; // optical vignette falloff toward the filter rim
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvasWrap = document.querySelector('[data-canvas-wrap]');
const rotorEl = document.querySelector('[data-rotor]');
const knurlEl = document.querySelector('[data-knurl]');
const ticksEl = document.querySelector('[data-ticks]');

const angleEl = document.querySelector('[data-angle]');
const glareEl = document.querySelector('[data-glare]');
const stateEl = document.querySelector('[data-state]');
const fillEl = document.querySelector('[data-fill]');

const SVG_NS = 'http://www.w3.org/2000/svg';

function buildKnurledBezel() {
  // Fine machined knurling grooves around the outer rim of the rotating ring
  const knurlCount = 120;
  for (let i = 0; i < knurlCount; i++) {
    const a = (i / knurlCount) * Math.PI * 2;
    const x1 = 300 + Math.cos(a) * 276;
    const y1 = 300 + Math.sin(a) * 276;
    const x2 = 300 + Math.cos(a) * 285;
    const y2 = 300 + Math.sin(a) * 285;
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', x1.toFixed(1));
    line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('stroke', i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.55)');
    line.setAttribute('stroke-width', '1.8');
    knurlEl.appendChild(line);
  }

  // Degree rotation ticks & engraved markings along the filter barrel
  for (let deg = -120; deg <= 120; deg += 5) {
    const rad = ((deg - 90) * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const rOuter = 271;
    const rInner = isMajor ? 255 : isMid ? 260 : 264;
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', (300 + Math.cos(rad) * rInner).toFixed(1));
    line.setAttribute('y1', (300 + Math.sin(rad) * rInner).toFixed(1));
    line.setAttribute('x2', (300 + Math.cos(rad) * rOuter).toFixed(1));
    line.setAttribute('y2', (300 + Math.sin(rad) * rOuter).toFixed(1));
    line.setAttribute(
      'stroke',
      deg === 0 ? '#ff9d47' : isMajor ? 'rgba(238,241,247,0.82)' : 'rgba(238,241,247,0.34)',
    );
    line.setAttribute('stroke-width', isMajor ? '1.8' : '1');
    ticksEl.appendChild(line);

    if (isMajor && deg >= 0 && deg <= 90) {
      const label = document.createElementNS(SVG_NS, 'text');
      const rText = 249;
      const lx = 300 + Math.cos(rad) * rText;
      const ly = 300 + Math.sin(rad) * rText;
      label.setAttribute('x', lx.toFixed(1));
      label.setAttribute('y', ly.toFixed(1));
      label.setAttribute('fill', deg === 0 ? '#ff9d47' : 'rgba(238,241,247,0.85)');
      label.setAttribute('font-size', '10');
      label.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');
      label.setAttribute('text-anchor', 'middle');
      label.setAttribute('dominant-baseline', 'central');
      label.setAttribute('transform', `rotate(${deg} ${lx.toFixed(1)} ${ly.toFixed(1)})`);
      label.textContent = `${deg}°`;
      ticksEl.appendChild(label);
    }
  }
}

buildKnurledBezel();

// Build a crisp photographic scene texture combining /assets/depth-color.jpg with rich
// glossy foreground foliage so leaf glare, window reflection, and cobalt sky all read clearly.
const sceneCanvas = document.createElement('canvas');
sceneCanvas.width = 768;
sceneCanvas.height = 768;
const sctx = sceneCanvas.getContext('2d');

const leafMaskCanvas = document.createElement('canvas');
leafMaskCanvas.width = 768;
leafMaskCanvas.height = 768;
const lmctx = leafMaskCanvas.getContext('2d');

function traceLeafPath(c, len, wid) {
  c.beginPath();
  c.moveTo(-len, 0);
  c.bezierCurveTo(-len * 0.45, -wid * 1.15, len * 0.42, -wid * 0.92, len, 0);
  c.bezierCurveTo(len * 0.42, wid * 0.92, -len * 0.45, wid * 1.15, -len, 0);
  c.closePath();
}

function paintFoliage(ctxColor, ctxMask) {
  const leaves = [
    // Lower-left botanical laurel cluster
    { x: 118, y: 615, len: 120, wid: 42, rot: -0.46, hue: '#14442c' },
    { x: 238, y: 662, len: 126, wid: 40, rot: -0.22, hue: '#185033' },
    { x: 92, y: 508, len: 96, wid: 32, rot: -0.82, hue: '#103b25' },
    { x: 205, y: 562, len: 108, wid: 34, rot: -0.54, hue: '#1c5a3a' },
    { x: 332, y: 702, len: 104, wid: 36, rot: -0.08, hue: '#164b30' },
    // Lower-right botanical foliage cluster
    { x: 652, y: 612, len: 122, wid: 42, rot: 2.7, hue: '#13422a' },
    { x: 536, y: 668, len: 118, wid: 38, rot: 2.92, hue: '#1b5838' },
    { x: 682, y: 504, len: 94, wid: 32, rot: 2.36, hue: '#0f3822' },
    { x: 578, y: 566, len: 104, wid: 34, rot: 2.64, hue: '#174f32' },
  ];

  leaves.forEach((lf) => {
    // Rich deep green pointed leaf blade
    ctxColor.save();
    ctxColor.translate(lf.x, lf.y);
    ctxColor.rotate(lf.rot);
    const g = ctxColor.createLinearGradient(-lf.len, -lf.wid, lf.len, lf.wid);
    g.addColorStop(0, '#0d311f');
    g.addColorStop(0.45, lf.hue);
    g.addColorStop(1, '#257048');
    ctxColor.fillStyle = g;
    traceLeafPath(ctxColor, lf.len, lf.wid);
    ctxColor.fill();

    // Crisp central midrib and subtle lateral veins
    ctxColor.strokeStyle = 'rgba(136, 214, 162, 0.28)';
    ctxColor.lineWidth = 1.6;
    ctxColor.beginPath();
    ctxColor.moveTo(-lf.len * 0.88, 0);
    ctxColor.lineTo(lf.len * 0.88, 0);
    ctxColor.stroke();
    ctxColor.lineWidth = 1;
    ctxColor.strokeStyle = 'rgba(136, 214, 162, 0.16)';
    for (let v = -2; v <= 2; v++) {
      const vx = v * lf.len * 0.24;
      ctxColor.beginPath();
      ctxColor.moveTo(vx, 0);
      ctxColor.lineTo(vx + lf.len * 0.16, -lf.wid * 0.52);
      ctxColor.moveTo(vx, 0);
      ctxColor.lineTo(vx + lf.len * 0.16, lf.wid * 0.52);
      ctxColor.stroke();
    }
    ctxColor.restore();

    // Specular glare sheen along the upper blade surface
    ctxMask.save();
    ctxMask.translate(lf.x, lf.y);
    ctxMask.rotate(lf.rot);
    traceLeafPath(ctxMask, lf.len * 0.96, lf.wid * 0.92);
    ctxMask.clip();
    const mg = ctxMask.createRadialGradient(
      lf.len * 0.12,
      -lf.wid * 0.24,
      4,
      0,
      0,
      lf.len * 0.82,
    );
    mg.addColorStop(0, 'rgba(255,255,255,0.95)');
    mg.addColorStop(0.5, 'rgba(255,255,255,0.58)');
    mg.addColorStop(1, 'rgba(255,255,255,0)');
    ctxMask.fillStyle = mg;
    ctxMask.fillRect(-lf.len, -lf.wid, lf.len * 2, lf.wid * 2);
    ctxMask.restore();
  });
}

function paintSceneTexture(photoImg) {
  const w = sceneCanvas.width;
  const h = sceneCanvas.height;

  if (photoImg) {
    // Center-crop /assets/depth-color.jpg
    const aspect = photoImg.naturalWidth / photoImg.naturalHeight;
    const drawH = h;
    const drawW = drawH * aspect;
    sctx.drawImage(photoImg, (w - drawW) * 0.5, 0, drawW, drawH);
  } else {
    const sky = sctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#5a8fd4');
    sky.addColorStop(0.45, '#b6cde4');
    sky.addColorStop(0.48, '#2b473c');
    sky.addColorStop(1, '#12241d');
    sctx.fillStyle = sky;
    sctx.fillRect(0, 0, w, h);
  }

  // Slight natural sky gradient reinforcement in upper 44% so cobalt deepening reads richly
  const skyTint = sctx.createLinearGradient(0, 0, 0, h * 0.48);
  skyTint.addColorStop(0, 'rgba(54, 112, 206, 0.45)');
  skyTint.addColorStop(0.65, 'rgba(130, 174, 224, 0.28)');
  skyTint.addColorStop(1, 'rgba(130, 174, 224, 0)');
  sctx.fillStyle = skyTint;
  sctx.fillRect(0, 0, w, h * 0.48);

  lmctx.clearRect(0, 0, w, h);
  paintFoliage(sctx, lmctx);
}

paintSceneTexture(null);

const sceneTex = new THREE.CanvasTexture(sceneCanvas);
sceneTex.colorSpace = THREE.SRGBColorSpace;
sceneTex.needsUpdate = true;

const leafMaskTex = new THREE.CanvasTexture(leafMaskCanvas);
leafMaskTex.needsUpdate = true;

// Three.js WebGL setup inside the circular lens aperture
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
canvasWrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uScene: { value: sceneTex },
  uLeafMask: { value: leafMaskTex },
  uPolarize: { value: reduced ? 1.0 : 0.0 },
  uGlareStrength: { value: GLARE_STRENGTH },
  uSkyBoost: { value: SKY_COBALT_BOOST },
  uVignette: { value: VIGNETTE_STRENGTH },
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
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uScene;
    uniform sampler2D uLeafMask;
    uniform float uPolarize;
    uniform float uGlareStrength;
    uniform float uSkyBoost;
    uniform float uVignette;

    void main() {
      vec3 base = texture2D(uScene, vUv).rgb;
      float leafGlareMask = texture2D(uLeafMask, vUv).r;

      // Malus's law: polarized glare transmission drops as cos^2(theta)
      float theta = uPolarize * 1.5707963;
      float glareFactor = cos(theta) * cos(theta);

      // 1. Sky region (upper ~48% of frame) shifts from washed hazy cyan-white at 0°
      //    to deep saturated Rayleigh cobalt at 90°.
      float skyMask = smoothstep(0.46, 0.72, vUv.y);
      vec3 hazySky = mix(base, vec3(0.76, 0.85, 0.94), 0.56 * glareFactor);
      vec3 cobaltTarget = vec3(0.04, 0.21, 0.58) * (0.65 + 0.55 * (1.0 - vUv.y));
      vec3 deepSky = mix(base * vec3(0.55, 0.76, 1.24), cobaltTarget, 0.52 * uSkyBoost);
      vec3 col = mix(base, mix(deepSky, hazySky, glareFactor), skyMask);

      // Slight contrast & foliage saturation boost when glare veil is removed
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(luma), col, 1.0 + 0.32 * (1.0 - glareFactor));
      col = mix(col, pow(max(col, 0.0), vec3(1.12)), 0.45 * (1.0 - glareFactor));

      // 2. Architectural window reflection streaks & ghosted glass mullions across the frame
      float diag1 = smoothstep(0.24, 0.0, abs((vUv.x * 0.85 + vUv.y * 0.52) - 0.62));
      float diag2 = smoothstep(0.11, 0.0, abs((vUv.x * 0.85 + vUv.y * 0.52) - 0.94));
      float diag3 = smoothstep(0.16, 0.0, abs((vUv.x * 0.85 + vUv.y * 0.52) - 0.30));
      float paneBand = clamp(diag1 * 0.62 + diag2 * 0.52 + diag3 * 0.36, 0.0, 1.0);

      // Faint bright reflection of a window mullion frame
      float mullionV = smoothstep(0.018, 0.004, abs(vUv.x - 0.44)) * 0.48;
      float mullionH = smoothstep(0.018, 0.004, abs(vUv.y - 0.58)) * 0.42;
      float windowReflection = clamp(paneBand * 0.72 + (mullionV + mullionH) * 0.55, 0.0, 0.88);
      vec3 glassVeilColor = vec3(0.88, 0.93, 0.99);
      col = mix(col, glassVeilColor, windowReflection * glareFactor * 0.68 * uGlareStrength);

      // 3. Glossy specular leaf glare on the foreground foliage
      vec3 leafSpecColor = vec3(0.94, 0.97, 0.95);
      col = mix(col, leafSpecColor, leafGlareMask * glareFactor * 0.86 * uGlareStrength);

      // 4. Optical circular polarizer vignette falloff (deepens slightly with polarization)
      float dist = length((vUv - 0.5) * 2.0);
      float vig = smoothstep(0.58, 1.04, dist);
      col *= 1.0 - vig * (uVignette + 0.14 * (1.0 - glareFactor));

      // Subtle multi-coated optical glass rim glint
      float rimGlint = smoothstep(0.92, 0.99, dist) * 0.12;
      col += vec3(0.24, 0.46, 0.82) * rimGlint;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
scene.add(quad);

let currentProgress = reduced ? 1 : 0;

function resize() {
  const rect = canvasWrap.getBoundingClientRect();
  const size = Math.max(1, Math.round(Math.min(rect.width, rect.height)));
  renderer.setSize(size, size, false);
}

function renderState(progress) {
  currentProgress = Math.max(0, Math.min(1, progress));
  const deg = currentProgress * MAX_ANGLE_DEG;
  const rad = (deg * Math.PI) / 180;
  const glarePct = Math.round(Math.cos(rad) * Math.cos(rad) * 100);

  uniforms.uPolarize.value = currentProgress;
  rotorEl.setAttribute('transform', `rotate(${(-deg).toFixed(2)} 300 300)`);

  angleEl.textContent = `${String(Math.round(deg)).padStart(2, '0')}°`;
  glareEl.textContent = `${String(glarePct).padStart(3, '0')}%`;
  gsap.set(fillEl, { scaleX: currentProgress });

  if (currentProgress < 0.25) {
    stateEl.textContent = 'Glare-Laden';
  } else if (currentProgress < 0.78) {
    stateEl.textContent = 'Half-Turned';
  } else {
    stateEl.textContent = 'Clean Deep Frame';
  }

  renderer.render(scene, camera);
}

resize();
renderState(currentProgress);

const photo = new Image();
photo.src = '/assets/depth-color.jpg';
photo.onload = () => {
  paintSceneTexture(photo);
  sceneTex.needsUpdate = true;
  leafMaskTex.needsUpdate = true;
  renderState(currentProgress);
};

if (!reduced) {
  ScrollTrigger.create({
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    onUpdate(self) {
      renderState(self.progress);
    },
  });
}

window.addEventListener('resize', () => {
  resize();
  renderState(currentProgress);
});
