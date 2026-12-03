/**
 * Prism dispersion split lens.
 *
 * A high-contrast monochrome optical specimen sheet is drawn to a CanvasTexture and viewed
 * through a WebGL crystal prism lens following the pointer. Inside the beveled outer rim of
 * the prism, seven spectral wavelength taps (420nm to 680nm) refract at different Cauchy
 * offsets, splitting crisp white lettering and geometric linework into vivid rainbow bands.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_RADIUS = 0.27; // prism radius in normalized viewport height units
const DISPERSION_SPREAD = 0.048; // peak spectral separation across the beveled prism edge
const BEVEL_WIDTH = 0.56; // fraction of the lens radius occupied by the dispersing bevel ring
const MAGNIFY = 0.16; // gentle optical zoom inside the center plateau
const FOLLOW_RATE = 12; // exponential smoothing rate for lens tracking (1/s)
const REST_ANCHOR = [0.74, 0.38]; // normalized resting position before hover
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const posOut = document.querySelector('[data-pos]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const sheetCanvas = document.createElement('canvas');
const sheetCtx = sheetCanvas.getContext('2d');
const sheetTex = new THREE.CanvasTexture(sheetCanvas);
sheetTex.minFilter = THREE.LinearFilter;
sheetTex.magFilter = THREE.LinearFilter;
sheetTex.colorSpace = THREE.SRGBColorSpace;

const bgImage = new Image();
bgImage.src = '/assets/abstract-06.jpg';

let width = 1280;
let height = 720;

const pointer = {
  tx: REST_ANCHOR[0],
  ty: REST_ANCHOR[1],
  x: REST_ANCHOR[0],
  y: REST_ANCHOR[1],
  active: false,
};

function drawSpecimenSheet() {
  const w = 1600;
  const h = Math.round(1600 * (height / width));
  sheetCanvas.width = w;
  sheetCanvas.height = h;
  const c = sheetCtx;

  c.fillStyle = '#07080c';
  c.fillRect(0, 0, w, h);

  // Subtle monochrome texture from abstract-06 so dark areas still carry tonal richness
  if (bgImage.complete && bgImage.naturalWidth > 0) {
    c.save();
    c.filter = 'grayscale(1) contrast(1.45) brightness(0.42)';
    const imgAspect = bgImage.naturalWidth / bgImage.naturalHeight;
    const viewAspect = w / h;
    let dw = w;
    let dh = h;
    let dx = 0;
    let dy = 0;
    if (viewAspect > imgAspect) {
      dh = w / imgAspect;
      dy = (h - dh) * 0.5;
    } else {
      dw = h * imgAspect;
      dx = (w - dw) * 0.5;
    }
    c.drawImage(bgImage, dx, dy, dw, dh);
    c.restore();
  }

  // Stark optical test grid + radial starburst lines (ideal targets for spectral splitting)
  c.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  c.lineWidth = 1.4;
  const step = w / 20;
  c.beginPath();
  for (let gx = step; gx < w; gx += step) {
    c.moveTo(gx, 0);
    c.lineTo(gx, h);
  }
  for (let gy = step; gy < h; gy += step) {
    c.moveTo(0, gy);
    c.lineTo(w, gy);
  }
  c.stroke();

  // Concentric high-contrast white rings across center, lower-left, and upper-right
  const rings = [
    [w * 0.5, h * 0.5, [h * 0.34, h * 0.25, h * 0.16]],
    [w * 0.29, h * 0.7, [h * 0.17, h * 0.11, h * 0.055]],
    [w * 0.74, h * 0.38, [h * 0.18, h * 0.12, h * 0.06]],
  ];
  for (const [rx, ry, radii] of rings) {
    radii.forEach((rad, i) => {
      c.beginPath();
      c.arc(rx, ry, rad, 0, Math.PI * 2);
      c.strokeStyle = i === 0 ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.48)';
      c.lineWidth = i === 0 ? 3.2 : 1.8;
      c.stroke();
    });
    // Crosshair hairlines
    c.beginPath();
    c.moveTo(rx - radii[0] - 24, ry);
    c.lineTo(rx + radii[0] + 24, ry);
    c.moveTo(rx, ry - radii[0] - 24);
    c.lineTo(rx, ry + radii[0] + 24);
    c.strokeStyle = 'rgba(255,255,255,0.34)';
    c.lineWidth = 1.4;
    c.stroke();
  }

  // Stark white display typography (splits dramatically into full rainbow edges)
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffffff';
  c.font = `700 ${Math.round(h * 0.185)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillText('DISPERSION', w * 0.5, h * 0.45);

  c.font = `300 ${Math.round(h * 0.095)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillStyle = 'rgba(255, 255, 255, 0.92)';
  c.fillText('SPECTRAL PRISM · 420—680 NM', w * 0.5, h * 0.61);

  // Corner specimen callouts
  c.textAlign = 'left';
  c.font = `700 ${Math.round(h * 0.072)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillStyle = '#ffffff';
  c.fillText('CAUCHY B', w * 0.1, h * 0.74);
  c.font = `500 ${Math.round(h * 0.026)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  c.fillStyle = 'rgba(255, 255, 255, 0.78)';
  c.fillText('INDEX  1.5168  //  ABBE  64.17', w * 0.1, h * 0.795);

  c.textAlign = 'right';
  c.font = `700 ${Math.round(h * 0.072)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillStyle = '#ffffff';
  c.fillText('CROWN 07', w * 0.9, h * 0.245);
  c.font = `500 ${Math.round(h * 0.026)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  c.fillStyle = 'rgba(255, 255, 255, 0.78)';
  c.fillText('FACET REFRACTION  ·  7 BANDS', w * 0.9, h * 0.3);

  sheetTex.needsUpdate = true;
}

const uniforms = {
  uMap: { value: sheetTex },
  uCenter: { value: new THREE.Vector2(REST_ANCHOR[0], 1 - REST_ANCHOR[1]) },
  uAspect: { value: 16 / 9 },
  uRadius: { value: LENS_RADIUS },
  uSpread: { value: DISPERSION_SPREAD },
  uBevel: { value: BEVEL_WIDTH },
  uMagnify: { value: MAGNIFY },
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
    uniform sampler2D uMap;
    uniform vec2 uCenter;
    uniform float uAspect;
    uniform float uRadius;
    uniform float uSpread;
    uniform float uBevel;
    uniform float uMagnify;
    varying vec2 vUv;

    // Smooth 7-band spectral weights from t=0 (violet 420nm) to t=1 (deep red 680nm)
    vec3 spectralWeight(float t) {
      vec3 col = vec3(
        exp(-pow((t - 0.82) / 0.22, 2.0)) + 0.34 * exp(-pow((t - 0.08) / 0.12, 2.0)),
        exp(-pow((t - 0.48) / 0.24, 2.0)),
        exp(-pow((t - 0.18) / 0.22, 2.0))
      );
      return col;
    }

    void main() {
      vec2 delta = vUv - uCenter;
      vec2 p = vec2(delta.x * uAspect, delta.y);
      float dist = length(p);
      float rNorm = dist / uRadius;

      vec3 baseCol = texture2D(uMap, vUv).rgb;

      // Soft dark glass shadow outside the crystal rim
      float shadowRing = smoothstep(1.18, 1.0, rNorm) * step(1.0, rNorm);
      baseCol *= (1.0 - shadowRing * 0.42);

      float inside = 1.0 - smoothstep(0.985, 1.008, rNorm);
      if (inside <= 0.001) {
        gl_FragColor = vec4(baseCol, 1.0);
        return;
      }

      // Direction vector from lens center
      vec2 dirAspect = dist > 0.0001 ? p / dist : vec2(0.0, 1.0);
      vec2 dirUv = vec2(dirAspect.x / uAspect, dirAspect.y);

      // Octagonal facet modulation around the beveled prism edge for crystalline light breaks
      float phi = atan(p.y, p.x);
      float facetWave = 0.88 + 0.12 * cos(phi * 8.0);
      float bevelStart = 1.0 - uBevel;
      float bevelFactor = smoothstep(bevelStart, 1.0, rNorm);
      float bevelCurve = pow(bevelFactor, 1.45) * facetWave;

      // Subtle tangential twist at facet boundaries for crisp prism refraction lines
      float facetEdge = pow(abs(sin(phi * 4.0)), 14.0) * bevelFactor;
      vec2 perpUv = vec2(-dirAspect.y / uAspect, dirAspect.x);

      // Center optical plateau zooms gently; outer bevel refracts strongly per wavelength
      vec2 baseOffset = -delta * uMagnify * (1.0 - bevelCurve * 0.65);

      vec3 accum = vec3(0.0);
      vec3 normSum = vec3(0.0);

      for (int i = 0; i < 7; i++) {
        float t = float(i) / 6.0; // 0 = violet, 1 = red
        float lambdaShift = (t - 0.5) * 2.0; // -1 .. +1
        float radialRefract = (0.28 + 0.72 * bevelCurve) * uSpread * (0.35 + lambdaShift * 1.15);
        vec2 tapUv = vUv + baseOffset - dirUv * radialRefract + perpUv * (facetEdge * 0.012 * lambdaShift);
        vec3 texCol = texture2D(uMap, clamp(tapUv, 0.002, 0.998)).rgb;
        vec3 wSpec = spectralWeight(t);
        accum += texCol * wSpec;
        normSum += wSpec;
      }

      vec3 prismCol = accum / max(normSum, vec3(0.001));
      // Boost spectral saturation along the dispersing outer bevel
      float luma = dot(prismCol, vec3(0.299, 0.587, 0.114));
      prismCol = mix(vec3(luma), prismCol, 1.15 + bevelFactor * 0.85);
      prismCol *= 1.12;

      // Subtle inner bevel ring line where flat crown meets angled facets
      float innerBevelLine = smoothstep(0.022, 0.0, abs(rNorm - bevelStart)) * 0.24;
      // Crisp specular highlight arc on upper-left rim + opposing caustic rim
      float rimSpec = pow(max(0.0, dot(dirAspect, normalize(vec2(-0.65, 0.75)))), 5.0) * smoothstep(0.75, 0.99, rNorm);
      float oppSpec = pow(max(0.0, dot(dirAspect, normalize(vec2(0.7, -0.7)))), 7.0) * smoothstep(0.8, 0.99, rNorm);
      float outerRim = smoothstep(0.018, 0.0, abs(rNorm - 0.992));

      // Faint prismatic rainbow glint directly on the crystal outer rim
      vec3 rimHue = 0.55 + 0.45 * cos(phi * 2.0 + vec3(0.0, 2.09, 4.18));

      prismCol += vec3(0.85, 0.92, 1.0) * innerBevelLine;
      prismCol += vec3(1.0) * rimSpec * 0.45;
      prismCol += rimHue * (oppSpec * 0.55 + outerRim * 0.65);

      vec3 finalCol = mix(baseCol, prismCol, inside);
      gl_FragColor = vec4(finalCol, 1.0);
    }
  `,
});

scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

function resize() {
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  renderer.setSize(width, height, false);
  uniforms.uAspect.value = width / height;
  drawSpecimenSheet();
  renderer.render(scene, camera);
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.1, Math.min(0.9, (event.clientY - rect.top) / rect.height));
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.1, Math.min(0.9, (event.clientY - rect.top) / rect.height));
});

window.addEventListener('resize', resize);
bgImage.addEventListener('load', () => {
  drawSpecimenSheet();
  renderer.render(scene, camera);
});
document.fonts.ready.then(() => {
  drawSpecimenSheet();
  renderer.render(scene, camera);
});

resize();

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const alpha = 1 - Math.exp(-FOLLOW_RATE * dt);
  pointer.x += (pointer.tx - pointer.x) * alpha;
  pointer.y += (pointer.ty - pointer.y) * alpha;

  uniforms.uCenter.value.set(pointer.x, 1 - pointer.y);
  posOut.textContent = `${pointer.x.toFixed(2)} · ${pointer.y.toFixed(2)}`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
