/**
 * Fisheye bulge optical distortion over a multi-line typographic poster.
 *
 * A crisp high-resolution canvas renders stacked headline bands and horizontal hairline rules.
 * A Three.js fragment shader applies spherical barrel magnification, subtle chromatic edge
 * separation, and perspective tilt driven smoothly by pointer position.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 0.44; // normalized radius of the spherical fisheye field
const IDLE_BULGE = 0.16; // resting center bulge before pointer enters
const ACTIVE_BULGE = 0.92; // strong magnification strength while hovered
const CHROMA_SHIFT = 0.012; // subtle RGB edge dispersion around the lens rim
const TILT_AMOUNT = 0.11; // subtle perspective keystone tilt toward pointer
const RESPONSE = 11; // exponential follow rate per second
const ROWS = [
  { idx: '01', text: 'SPHERICAL' },
  { idx: '02', text: 'FISHEYE' },
  { idx: '03', text: 'OPTICAL' },
  { idx: '04', text: 'DISTORT' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wrap = document.querySelector('[data-wrap]');
const focusEl = document.querySelector('[data-focus]');
const bulgeEl = document.querySelector('[data-bulge]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(wrap.clientWidth || window.innerWidth, wrap.clientHeight || window.innerHeight);
wrap.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const poster = document.createElement('canvas');
poster.width = 1600;
poster.height = 900;
const pCtx = poster.getContext('2d');

function paintPoster() {
  const w = poster.width;
  const h = poster.height;
  pCtx.fillStyle = '#eef2f6';
  pCtx.fillRect(0, 0, w, h);

  // Subtle architectural vertical guide ticks
  pCtx.strokeStyle = 'rgba(11, 25, 56, 0.08)';
  pCtx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const gx = (w / 8) * i;
    pCtx.beginPath();
    pCtx.moveTo(gx, 86);
    pCtx.lineTo(gx, h - 86);
    pCtx.stroke();
  }

  const topPad = 118;
  const botPad = 118;
  const rowH = (h - topPad - botPad) / ROWS.length;

  for (let i = 0; i < ROWS.length; i++) {
    const y = topPad + i * rowH;

    // Horizontal rules make the barrel curvature unmistakable.
    pCtx.strokeStyle = i === 1 || i === 2 ? 'rgba(29, 91, 255, 0.36)' : 'rgba(11, 25, 56, 0.22)';
    pCtx.lineWidth = 2;
    pCtx.beginPath();
    pCtx.moveTo(96, y);
    pCtx.lineTo(w - 96, y);
    pCtx.stroke();

    pCtx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    pCtx.fillStyle = '#1d5bff';
    pCtx.textAlign = 'left';
    pCtx.textBaseline = 'middle';
    pCtx.fillText(ROWS[i].idx, 108, y + rowH * 0.5);

    pCtx.font = '800 132px "Mona Sans Var", "Inter Var", sans-serif';
    pCtx.fillStyle = i === 1 ? '#1d5bff' : '#0b1938';
    pCtx.textAlign = 'center';
    pCtx.fillText(ROWS[i].text, w * 0.52, y + rowH * 0.54);

    pCtx.font = '500 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    pCtx.fillStyle = 'rgba(11, 25, 56, 0.42)';
    pCtx.textAlign = 'right';
    pCtx.fillText(`f/${(1.4 + i * 0.6).toFixed(1)}`, w - 108, y + rowH * 0.5);
  }

  pCtx.strokeStyle = 'rgba(11, 25, 56, 0.22)';
  pCtx.lineWidth = 2;
  pCtx.beginPath();
  pCtx.moveTo(96, h - botPad);
  pCtx.lineTo(w - 96, h - botPad);
  pCtx.stroke();
}

paintPoster();

const tex = new THREE.CanvasTexture(poster);
tex.minFilter = THREE.LinearFilter;
tex.magFilter = THREE.LinearFilter;
tex.colorSpace = THREE.SRGBColorSpace;

const uniforms = {
  uTex: { value: tex },
  uLens: { value: new THREE.Vector2(0.5, 0.5) },
  uBulge: { value: IDLE_BULGE },
  uRadius: { value: LENS_RADIUS },
  uChroma: { value: CHROMA_SHIFT },
  uTilt: { value: new THREE.Vector2(0, 0) },
  uAspect: { value: (wrap.clientWidth || window.innerWidth) / Math.max(1, wrap.clientHeight || window.innerHeight) },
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
    uniform sampler2D uTex;
    uniform vec2 uLens;
    uniform float uBulge;
    uniform float uRadius;
    uniform float uChroma;
    uniform vec2 uTilt;
    uniform float uAspect;
    varying vec2 vUv;

    vec2 tiltUv(vec2 uv, vec2 tilt) {
      vec2 centered = uv - 0.5;
      float denom = 1.0 + dot(centered, tilt);
      return centered / max(0.55, denom) + 0.5;
    }

    vec2 fisheyeMap(vec2 uv, vec2 center, float bulge, float rad) {
      vec2 delta = uv - center;
      vec2 metric = vec2(delta.x * uAspect, delta.y);
      float dist = length(metric);
      if (dist >= rad || bulge <= 0.001) return uv;
      float normDist = dist / rad;
      float smoothFalloff = cos(normDist * 1.5707963);
      float pinch = 1.0 - bulge * 0.58 * pow(smoothFalloff, 1.15);
      return center + delta * pinch;
    }

    void main() {
      vec2 baseUv = tiltUv(vUv, uTilt);
      vec2 delta = baseUv - uLens;
      float dist = length(vec2(delta.x * uAspect, delta.y));
      float normDist = clamp(dist / uRadius, 0.0, 1.0);

      float edgeMask = smoothstep(0.32, 0.98, normDist) * (1.0 - smoothstep(0.92, 1.05, normDist));
      float ca = uChroma * uBulge * edgeMask;

      vec2 uvR = fisheyeMap(baseUv, uLens, uBulge + ca * 14.0, uRadius);
      vec2 uvG = fisheyeMap(baseUv, uLens, uBulge, uRadius);
      vec2 uvB = fisheyeMap(baseUv, uLens, max(0.0, uBulge - ca * 14.0), uRadius);

      float r = texture2D(uTex, clamp(uvR, 0.0, 1.0)).r;
      float g = texture2D(uTex, clamp(uvG, 0.0, 1.0)).g;
      float b = texture2D(uTex, clamp(uvB, 0.0, 1.0)).b;
      vec3 col = vec3(r, g, b);

      // Subtle convex glass rim and specular sheen around the fisheye dome.
      float ring = exp(-pow((normDist - 0.94) / 0.028, 2.0)) * uBulge * 0.42;
      vec2 lightVec = normalize(vec2(-0.55, 0.72));
      float spec = max(0.0, dot(normalize(vec2(delta.x * uAspect, delta.y) + 0.0001), lightVec));
      float gloss = pow(spec, 5.0) * smoothstep(0.55, 0.96, normDist) * (1.0 - smoothstep(0.96, 1.02, normDist)) * uBulge;

      col = mix(col, vec3(0.11, 0.36, 1.0), ring * 0.55);
      col += vec3(0.95, 0.98, 1.0) * gloss * 0.38;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

const target = { x: 0.5, y: 0.5, bulge: IDLE_BULGE };
const current = { x: 0.5, y: 0.5, bulge: IDLE_BULGE };

function handleMove(event) {
  const rect = stage.getBoundingClientRect();
  target.x = Math.max(0.05, Math.min(0.95, (event.clientX - rect.left) / Math.max(1, rect.width)));
  target.y = 1 - Math.max(0.05, Math.min(0.95, (event.clientY - rect.top) / Math.max(1, rect.height)));
  target.bulge = ACTIVE_BULGE;
}

stage.addEventListener('pointerenter', handleMove);
stage.addEventListener('pointermove', handleMove);
stage.addEventListener('pointerleave', () => {
  target.x = 0.5;
  target.y = 0.5;
  target.bulge = IDLE_BULGE;
});

function syncRender() {
  uniforms.uLens.value.set(current.x, current.y);
  uniforms.uBulge.value = current.bulge;
  uniforms.uTilt.value.set((current.x - 0.5) * TILT_AMOUNT * 2.2, (current.y - 0.5) * TILT_AMOUNT * 2.2);
  focusEl.textContent = `${Math.round(current.x * 100)}% / ${Math.round((1 - current.y) * 100)}%`;
  bulgeEl.textContent = current.bulge.toFixed(2);
  renderer.render(scene, camera);
}

// Render initial resting state synchronously.
syncRender();

document.fonts.ready.then(async () => {
  try {
    await document.fonts.load('800 132px "Mona Sans Var"');
  } catch {
    // use ready font fallback
  }
  paintPoster();
  tex.needsUpdate = true;
  syncRender();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
  last = now;
  const alpha = 1 - Math.exp(-RESPONSE * dt);

  current.x += (target.x - current.x) * alpha;
  current.y += (target.y - current.y) * alpha;
  current.bulge += (target.bulge - current.bulge) * alpha;

  syncRender();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.addEventListener('resize', () => {
  const w = wrap.clientWidth || window.innerWidth;
  const h = wrap.clientHeight || window.innerHeight;
  renderer.setSize(w, h);
  uniforms.uAspect.value = w / Math.max(1, h);
});
