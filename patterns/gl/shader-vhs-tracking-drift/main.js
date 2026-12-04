/**
 * VHS tracking drift.
 *
 * A still from /assets feeds a tape shader: the chroma channels sample a few pixels apart
 * (composite bleed), rows wobble, rare sync tears jump whole lines sideways, a snowy
 * tracking band crawls up the frame, the bottom edge shows head-switching noise, and a
 * canvas-drawn on-screen display (PLAY, running counter, date) burns over it.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const BLEED = 0.004; // chroma bleed, as a fraction of the frame width
const WOBBLE = 0.0012; // amplitude of the per-row sine wobble
const TEAR_RATE = 0.985; // fraction of lines NOT torn per sync tick
const TEAR_SHIFT = 0.05; // strongest sideways jump of a torn line
const TRACK_SPEED = 0.045; // tracking-bar cycles per second
const TRACK_H = 0.085; // height of the tracking band
const NOISE = 0.06; // overall luma grain
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// --- On-screen display, drawn to a transparent canvas ----------------------------------------
const osdCanvas = document.createElement('canvas');
osdCanvas.width = 640;
osdCanvas.height = 360;
const octx = osdCanvas.getContext('2d');

const osdTex = new THREE.CanvasTexture(osdCanvas);
osdTex.minFilter = THREE.LinearFilter;
osdTex.generateMipmaps = false;

function drawOsd(t) {
  octx.clearRect(0, 0, 640, 360);
  octx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  octx.shadowBlur = 5;
  octx.fillStyle = '#f2f2f0';
  octx.textBaseline = 'alphabetic';

  octx.beginPath();
  octx.moveTo(46, 48);
  octx.lineTo(46, 80);
  octx.lineTo(72, 64);
  octx.closePath();
  octx.fill();
  octx.font = `700 32px ${MONO}`;
  octx.textAlign = 'left';
  octx.fillText('PLAY', 86, 76);

  octx.font = `600 22px ${MONO}`;
  octx.textAlign = 'right';
  octx.fillText('SP', 592, 70);

  const secs = 137 + Math.floor(t);
  const mm = String(Math.floor(secs / 60));
  const ss = String(secs % 60).padStart(2, '0');
  octx.font = `600 30px ${MONO}`;
  octx.textAlign = 'left';
  octx.fillText(`0:${mm}:${ss}`, 46, 318);
  octx.font = `500 22px ${MONO}`;
  octx.textAlign = 'right';
  octx.fillText('DEC 03 1996', 592, 318);
}
drawOsd(0);

// --- Renderer and tape shader ----------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const tapeTex = new THREE.TextureLoader().load('/assets/abstract-04.jpg');
tapeTex.minFilter = THREE.LinearFilter;
tapeTex.generateMipmaps = false;

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uTape: { value: tapeTex },
  uOsd: { value: osdTex },
  uCoverScale: { value: new THREE.Vector2(1, 1) },
  uCoverOff: { value: new THREE.Vector2(0, 0) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    void main() {
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uTape;
    uniform sampler2D uOsd;
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec2 uCoverScale;
    uniform vec2 uCoverOff;

    const float BLEED = ${BLEED.toFixed(4)};
    const float WOBBLE = ${WOBBLE.toFixed(4)};
    const float TEAR_RATE = ${TEAR_RATE.toFixed(3)};
    const float TEAR_SHIFT = ${TEAR_SHIFT.toFixed(3)};
    const float TRACK_SPEED = ${TRACK_SPEED.toFixed(4)};
    const float TRACK_H = ${TRACK_H.toFixed(3)};
    const float NOISE = ${NOISE.toFixed(3)};

    float hash11(float n) {
      return fract(sin(n * 127.1) * 43758.5453);
    }
    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    vec3 tapeRGB(vec2 uv) {
      vec2 tuv = uv * uCoverScale + uCoverOff;
      float r = texture2D(uTape, clamp(tuv + vec2(BLEED, 0.0), 0.0, 1.0)).r;
      float g = texture2D(uTape, clamp(tuv, 0.0, 1.0)).g;
      float b = texture2D(uTape, clamp(tuv - vec2(BLEED, 0.0), 0.0, 1.0)).b;
      return vec3(r, g, b);
    }

    void main() {
      vec2 px = gl_FragCoord.xy;
      vec2 uv = px / uRes;
      float row = floor(px.y);
      float tick = floor(uTime * 6.0);

      // Gentle row wobble, plus rare whole-line sync tears.
      uv.x += sin(uv.y * 140.0 + uTime * 2.2) * WOBBLE;
      uv.x += (hash11(row * 0.137 + tick) - 0.5) * 0.0016;
      float tear = step(TEAR_RATE, hash11(row * 3.71 + tick * 91.7));
      uv.x += tear * (hash11(row * 1.93 + tick * 17.3) - 0.5) * TEAR_SHIFT;

      // The tracking bar crawls up the frame, dragging the picture with it.
      float barPos = 1.0 - fract(uTime * TRACK_SPEED);
      float edge = (hash11(row * 7.3 + floor(uTime * 20.0)) - 0.5) * 0.02;
      float band = smoothstep(TRACK_H, TRACK_H * 0.3, abs(uv.y - barPos + edge));
      uv.x += band * (hash11(row * 13.7 + floor(uTime * 24.0)) - 0.5) * 0.045;
      uv.y += band * (hash11(row * 17.1 + floor(uTime * 24.0)) - 0.5) * 0.006;

      vec3 col = tapeRGB(uv);

      // Snow inside the band, head-switching noise along the bottom edge.
      float snow = hash21(vec2(floor(px.x / 2.0), floor(px.y / 2.0)) + floor(uTime * 24.0));
      col = mix(col, vec3(snow), band * 0.85);
      float head = smoothstep(0.035, 0.0, uv.y) * step(0.75, hash11(row * 5.1 + floor(uTime * 24.0)));
      col = mix(col, vec3(hash21(px + floor(uTime * 24.0))), head * 0.8);

      // Luma grain, slight desaturation, OSD burned on top.
      col += (hash21(px + fract(uTime) * 100.0) - 0.5) * NOISE;
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma), 0.18);
      vec4 osd = texture2D(uOsd, uv);
      col = mix(col, osd.rgb, osd.a * 0.92);

      vec2 q = uv * 2.0 - 1.0;
      col *= 1.0 - 0.28 * dot(q * 0.62, q * 0.62);

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
quad.frustumCulled = false;
scene.add(quad);

function updateCover() {
  const screenAspect = window.innerWidth / window.innerHeight;
  const srcAspect = 1.6; // the asset images are 1600x1000
  if (screenAspect > srcAspect) {
    const s = srcAspect / screenAspect;
    uniforms.uCoverScale.value.set(1, s);
    uniforms.uCoverOff.value.set(0, (1 - s) / 2);
  } else {
    const s = screenAspect / srcAspect;
    uniforms.uCoverScale.value.set(s, 1);
    uniforms.uCoverOff.value.set((1 - s) / 2, 0);
  }
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const dpr = renderer.getPixelRatio();
  uniforms.uRes.value.set(
    Math.round(window.innerWidth * dpr),
    Math.round(window.innerHeight * dpr),
  );
  updateCover();
}
window.addEventListener('resize', resize);
resize();

const start = performance.now();
let lastOsd = -1;
function frame(now) {
  const t = (now - start) / 1000;
  uniforms.uTime.value = t;
  if (Math.floor(t) !== lastOsd) {
    drawOsd(t);
    osdTex.needsUpdate = true;
    lastOsd = Math.floor(t);
  }
  renderer.render(scene, camera);
  const track = String(Math.round((1 - (t * TRACK_SPEED) % 1) * 100)).padStart(2, '0');
  readout.textContent = `SP · TRACK ${track}% · BLEED ${(BLEED * 1000).toFixed(1)}PX`;
  requestAnimationFrame(frame);
}
function fractJs(x) {
  return x - Math.floor(x);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
