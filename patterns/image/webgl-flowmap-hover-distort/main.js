/**
 * WebGL flowmap hover distort with RGB split.
 *
 * OGL's Flowmap stamps pointer velocity into a pair of ping-pong half-float render targets
 * that dissipate over time. The display shader samples that velocity buffer to warp the
 * image UVs and offset red, green and blue channels at staggered strengths, producing a
 * viscous prismatic trail wherever the cursor sweeps.
 */
import { Renderer, Program, Mesh, Texture, Triangle, Flowmap, Vec2 } from 'ogl';

// --- Tunables ---------------------------------------------------------------------------------
const FLOW_SIZE = 128; // resolution of the ping-pong velocity buffer
const FALLOFF = 0.28; // brush radius relative to the viewport height
const DISSIPATION = 0.986; // per-60Hz-frame decay of the wake (closer to 1 lingers longer)
const DISTORT_STRENGTH = 0.14; // UV displacement scale along the flow vector
const RGB_SPLIT = 0.58; // relative chromatic separation between R, G and B samples
const FOLLOW_SPEED = 4.2; // exponential smoothing rate of the fluid brush
const VELOCITY_SCALE = 0.62; // maps smoothed cursor speed to flowmap stamp magnitude
const MAX_STAMP = 1.6; // cap on velocity magnitude so abrupt jumps stay controlled
// ---------------------------------------------------------------------------------------------

const artwork = document.querySelector('[data-artwork]');
const sourceImg = document.querySelector('[data-source]');
const velocityEl = document.querySelector('[data-velocity]');
const meterFill = document.querySelector('[data-meter]');

const renderer = new Renderer({
  dpr: Math.min(window.devicePixelRatio || 1, 1.5),
  antialias: false,
  alpha: false,
});
const { gl } = renderer;
gl.clearColor(0.06, 0.07, 0.09, 1);
artwork.insertBefore(gl.canvas, artwork.firstChild);

const flowmap = new Flowmap(gl, {
  size: FLOW_SIZE,
  falloff: FALLOFF,
  alpha: 0.92,
  dissipation: DISSIPATION,
});

const texture = new Texture(gl, {
  generateMipmaps: false,
  minFilter: gl.LINEAR,
  magFilter: gl.LINEAR,
  wrapS: gl.CLAMP_TO_EDGE,
  wrapT: gl.CLAMP_TO_EDGE,
});

const resolution = new Vec2(1, 1);
const imageSize = new Vec2(1600, 1000);

const vertex = /* glsl */ `
  attribute vec2 position;
  attribute vec2 uv;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragment = /* glsl */ `
  precision highp float;

  uniform sampler2D tImage;
  uniform sampler2D tFlow;
  uniform vec2 uRes;
  uniform vec2 uImageSize;
  uniform float uDistort;
  uniform float uRgbSplit;

  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 res, vec2 imgSize) {
    float screenAspect = res.x / max(res.y, 1.0);
    float imgAspect = imgSize.x / max(imgSize.y, 1.0);
    vec2 scale = vec2(1.0);
    if (screenAspect > imgAspect) {
      scale.y = imgAspect / screenAspect;
    } else {
      scale.x = screenAspect / imgAspect;
    }
    return (uv - 0.5) * scale + 0.5;
  }

  void main() {
    vec3 flow = texture2D(tFlow, vUv).rgb;
    vec2 uv = coverUv(vUv, uRes, uImageSize);

    // Directional warp plus staggered channel offsets for a prismatic liquid edge.
    vec2 shift = flow.rg * uDistort;
    vec2 uvR = clamp(uv - shift * (1.0 + uRgbSplit), 0.002, 0.998);
    vec2 uvG = clamp(uv - shift, 0.002, 0.998);
    vec2 uvB = clamp(uv - shift * (1.0 - uRgbSplit), 0.002, 0.998);

    float r = texture2D(tImage, uvR).r;
    float g = texture2D(tImage, uvG).g;
    float b = texture2D(tImage, uvB).b;
    vec3 col = vec3(r, g, b);

    // Subtle specular sheen along high-energy flow crests.
    float energy = clamp(length(flow.rg) * 0.75 + flow.b * 0.35, 0.0, 1.0);
    vec3 prism = vec3(0.95, 0.58, 0.38) * smoothstep(0.18, 0.95, energy) * 0.16;
    col += prism;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const program = new Program(gl, {
  vertex,
  fragment,
  uniforms: {
    tImage: { value: texture },
    tFlow: flowmap.uniform,
    uRes: { value: resolution },
    uImageSize: { value: imageSize },
    uDistort: { value: DISTORT_STRENGTH },
    uRgbSplit: { value: RGB_SPLIT },
  },
  depthTest: false,
  depthWrite: false,
});

const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

const targetMouse = new Vec2(0.5, 0.5);
const smoothMouse = new Vec2(0.5, 0.5);
let hasPointer = false;
let energyReadout = 0;

function resize() {
  const w = Math.max(1, artwork.clientWidth);
  const h = Math.max(1, artwork.clientHeight);
  renderer.setSize(w, h);
  resolution.set(w, h);
  flowmap.aspect = w / h;
}

function uploadImage() {
  if (!sourceImg.complete || sourceImg.naturalWidth === 0) return;
  imageSize.set(sourceImg.naturalWidth, sourceImg.naturalHeight);
  texture.image = sourceImg;
  texture.needsUpdate = true;
  renderer.render({ scene: mesh });
}

if (sourceImg.complete && sourceImg.naturalWidth > 0) {
  uploadImage();
} else {
  sourceImg.addEventListener('load', uploadImage, { once: true });
}

function updatePointer(clientX, clientY) {
  const rect = artwork.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
  if (!hasPointer) {
    // Seed behind the entry point so entering the canvas sweeps a visible fluid wake.
    smoothMouse.set(Math.max(0.05, nx - 0.18), Math.min(0.95, ny + 0.14));
    hasPointer = true;
  }
  targetMouse.set(nx, ny);
}

artwork.addEventListener('pointerenter', (e) => updatePointer(e.clientX, e.clientY));
artwork.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY));
window.addEventListener('resize', resize);

resize();
renderer.render({ scene: mesh });

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.12, Math.max(0.004, (now - lastTime) / 1000));
  lastTime = now;

  // Sub-step under low frame rates so the wake stays a continuous ribbon instead of dots.
  const substeps = Math.min(4, Math.max(1, Math.round(dt / 0.025)));
  const subDt = dt / substeps;
  const stepDissipation = Math.pow(DISSIPATION, subDt * 60);
  flowmap.mesh.program.uniforms.uDissipation.value = stepDissipation;

  let peakSpeed = 0;

  for (let i = 0; i < substeps; i++) {
    if (hasPointer) {
      const blend = 1 - Math.exp(-FOLLOW_SPEED * subDt);
      const dx = (targetMouse.x - smoothMouse.x) * blend;
      const dy = (targetMouse.y - smoothMouse.y) * blend;
      smoothMouse.x += dx;
      smoothMouse.y += dy;

      let vx = (dx / subDt) * VELOCITY_SCALE;
      let vy = (dy / subDt) * VELOCITY_SCALE;
      const mag = Math.hypot(vx, vy);
      if (mag > MAX_STAMP) {
        const scale = MAX_STAMP / mag;
        vx *= scale;
        vy *= scale;
      }
      peakSpeed = Math.max(peakSpeed, Math.min(MAX_STAMP, mag));
      flowmap.mouse.set(smoothMouse.x, smoothMouse.y);
      flowmap.velocity.set(vx, vy);
    } else {
      flowmap.velocity.set(0, 0);
    }
    flowmap.update();
  }

  energyReadout = Math.max(peakSpeed / MAX_STAMP, energyReadout * Math.pow(0.96, dt * 60));
  velocityEl.textContent = energyReadout.toFixed(2);
  meterFill.style.transform = `scaleX(${Math.min(1, energyReadout).toFixed(3)})`;

  renderer.render({ scene: mesh });
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
