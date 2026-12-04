/**
 * CRT aperture-grille display.
 *
 * A 2D canvas draws a live broadcast (clock, equalizer, colour bars, lower third) and feeds
 * it to a full-screen CRT shader: barrel distortion curves the picture, a per-channel
 * triad mask splits it into RGB phosphors, row-darkening adds scanlines, and a rolling
 * sync band brightens, jitters and sparkles its way up the glass. A rounded-box SDF masks
 * the bezel.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const CURV = 0.14; // barrel distortion strength
const TRIAD = 3; // device pixels per RGB phosphor triad
const SCAN = 0.32; // scanline darkening depth
const HUM_SPEED = 0.12; // sync-hum cycles per second
const HUM_W = 0.07; // height of the rolling sync band
const SRC_W = 640;
const SRC_H = 400;
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');
const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// --- The live broadcast, drawn to an offscreen canvas ----------------------------------------
const srcCanvas = document.createElement('canvas');
srcCanvas.width = SRC_W;
srcCanvas.height = SRC_H;
const sctx = srcCanvas.getContext('2d');

const srcTex = new THREE.CanvasTexture(srcCanvas);
srcTex.minFilter = THREE.LinearFilter;
srcTex.magFilter = THREE.LinearFilter;
srcTex.generateMipmaps = false;

function drawSource(t) {
  const total = 23 * 3600 + 41 * 60 + 7 + Math.floor(t);
  const hh = String(Math.floor(total / 3600) % 24).padStart(2, '0');
  const mm = String(Math.floor(total / 60) % 60).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');

  sctx.fillStyle = '#081018';
  sctx.fillRect(0, 0, SRC_W, SRC_H);

  sctx.fillStyle = '#9fb7c8';
  sctx.font = `600 14px ${MONO}`;
  sctx.textAlign = 'left';
  sctx.textBaseline = 'alphabetic';
  sctx.fillText('NB4 · NIGHT BROADCAST', 36, 52);
  sctx.fillStyle = '#ff5d5d';
  sctx.beginPath();
  sctx.arc(SRC_W - 118, 47, 5, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillText('LIVE', SRC_W - 104, 52);

  sctx.fillStyle = '#dfe9f2';
  sctx.font = `700 86px ${MONO}`;
  sctx.fillText(`${hh}:${mm}:${ss}`, 32, 186);
  sctx.fillStyle = '#7e97a8';
  sctx.font = `500 15px ${MONO}`;
  sctx.fillText('TEMP 12.4°C · HUMIDITY 82% · WIND NW 14', 36, 218);

  const bars = ['#e8e8e8', '#d8c841', '#3fd0c8', '#41c84f', '#c841b0', '#c84a41', '#4153c8'];
  bars.forEach((color, i) => {
    sctx.fillStyle = color;
    sctx.fillRect(434 + i * 26, 110, 24, 150);
  });
  sctx.fillStyle = '#0a1520';
  sctx.fillRect(434, 260, bars.length * 26, 22);
  sctx.fillStyle = '#6f8a9c';
  sctx.font = `500 12px ${MONO}`;
  sctx.textAlign = 'center';
  sctx.fillText('COLOUR REFERENCE', 434 + (bars.length * 26) / 2, 275);

  sctx.fillStyle = 'rgba(13, 26, 38, 0.92)';
  sctx.fillRect(20, 300, SRC_W - 40, 52);
  sctx.fillStyle = '#2a4a60';
  sctx.fillRect(20, 300, SRC_W - 40, 2);
  sctx.fillStyle = '#e6eef5';
  sctx.font = `700 26px ${MONO}`;
  sctx.textAlign = 'right';
  sctx.fillText('SIGNAL / PHOSPHOR', SRC_W - 36, 336);
  sctx.fillStyle = '#6f8a9c';
  sctx.font = `500 12px ${MONO}`;
  sctx.textAlign = 'left';
  sctx.fillText('APERTURE GRILLE TEST', 36, 336);

  for (let i = 0; i < 24; i++) {
    const h = 2 + (Math.sin(t * 2.1 + i * 0.7) * 0.5 + 0.5) * 14;
    sctx.fillStyle = i % 3 === 0 ? '#3fd0c8' : '#1d5f66';
    sctx.fillRect(36 + i * 24, 396 - h, 18, h);
  }
}
drawSource(0);

// --- Renderer and CRT shader -----------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const uniforms = {
  uTime: { value: 0 },
  uRes: { value: new THREE.Vector2(1, 1) },
  uSource: { value: srcTex },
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
    uniform sampler2D uSource;
    uniform float uTime;
    uniform vec2 uRes;
    uniform vec2 uCoverScale;
    uniform vec2 uCoverOff;

    const float CURV = ${CURV.toFixed(3)};
    const float TRIAD = ${TRIAD.toFixed(1)};
    const float SCAN = ${SCAN.toFixed(3)};
    const float HUM_SPEED = ${HUM_SPEED.toFixed(3)};
    const float HUM_W = ${HUM_W.toFixed(3)};

    float hash11(float n) {
      return fract(sin(n * 127.1) * 43758.5453);
    }
    float hash21(vec2 p) {
      p = fract(p * vec2(234.34, 435.345));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }
    float roundedBox(vec2 p, vec2 b, float rad) {
      vec2 q = abs(p) - b + rad;
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;
      vec2 cc = uv * 2.0 - 1.0;

      // Curved glass: sample the flat broadcast through a bulged mapping.
      vec2 cd = cc * (1.0 + CURV * dot(cc, cc));
      vec2 tuv = clamp(cd * 0.5 + 0.5, 0.002, 0.998);
      tuv = tuv * uCoverScale + uCoverOff;

      // Rolling sync hum: bright band that jitters and sparkles as it climbs.
      float bandPos = fract(uTime * HUM_SPEED);
      float d = abs(uv.y - bandPos);
      d = min(d, min(abs(uv.y - bandPos + 1.0), abs(uv.y - bandPos - 1.0)));
      float band = smoothstep(HUM_W, HUM_W * 0.25, d);
      tuv.x += band * (hash11(floor(gl_FragCoord.y) * 1.37 + floor(uTime * 12.0)) - 0.5) * 0.012;

      vec3 col = texture2D(uSource, tuv).rgb;
      col = mix(col, col * vec3(0.85, 1.08, 0.95), 0.35);   // phosphor cast
      col += band * 0.16;
      col += band * step(0.82, hash21(floor(gl_FragCoord.xy / 2.0) + floor(uTime * 24.0))) * 0.35;

      // Aperture grille: one RGB triad every TRIAD device pixels.
      float t3 = fract(gl_FragCoord.x / TRIAD);
      vec3 mask = vec3(
        1.0 - smoothstep(0.05, 0.30, abs(t3 - 1.0 / 6.0)),
        1.0 - smoothstep(0.05, 0.30, abs(t3 - 3.0 / 6.0)),
        1.0 - smoothstep(0.05, 0.30, abs(t3 - 5.0 / 6.0))
      );
      col *= 0.28 + 0.72 * mask;

      // Scanlines and a faint flicker.
      float scan = 0.72 + 0.28 * abs(sin(gl_FragCoord.y * 3.14159));
      col *= mix(1.0, scan, SCAN * 2.4);
      col *= 0.97 + 0.03 * sin(uTime * 47.0);

      // Glass vignette and rounded bezel.
      col *= 1.0 - 0.3 * smoothstep(0.3, 1.5, dot(cc, cc));
      float sd = roundedBox(cc, vec2(0.985), 0.1);
      col *= 1.0 - smoothstep(-0.004, 0.004, sd);
      col += vec3(0.05, 0.07, 0.08) * smoothstep(0.02, 0.0, abs(sd + 0.004)) * (1.0 - step(0.004, sd));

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
  const srcAspect = SRC_W / SRC_H;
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
let lastDraw = -1;
function frame(now) {
  const t = (now - start) / 1000;
  uniforms.uTime.value = t;
  if (t - lastDraw > 0.12) {
    drawSource(t);
    srcTex.needsUpdate = true;
    lastDraw = t;
  }
  renderer.render(scene, camera);
  const hum = String(Math.round(fractJs(t * HUM_SPEED) * 100)).padStart(2, '0');
  readout.textContent = `HUM ${hum}% · TRIAD ${TRIAD}PX · SCAN ${Math.round(SCAN * 100)}%`;
  requestAnimationFrame(frame);
}
function fractJs(x) {
  return x - Math.floor(x);
}
renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
requestAnimationFrame(frame);
