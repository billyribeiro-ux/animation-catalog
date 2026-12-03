/**
 * Anamorphic cylinder stretch lens.
 *
 * Renders an editorial cinema optics poster into an offscreen CanvasTexture and passes it
 * through a WebGL cylindrical refraction shader. A vertical optical glass cylinder tracks the
 * pointer and stretches pixels exclusively along the horizontal axis while adding curved glass
 * specular ribs and subtle chromatic fringing at the left and right cylinder walls.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const LENS_HALF_W = 0.125; // half-width of the cylinder lens as a fraction of viewport width
const LENS_HALF_H = 0.285; // half-height of the cylinder lens as a fraction of viewport height
const STRETCH_FACTOR = 2.4; // horizontal anamorphic magnification strength
const CHROMA_EDGE = 0.012; // horizontal chromatic dispersion at the curved vertical edges
const FOLLOW_RATE = 12; // exponential smoothing rate for lens motion (1/s)
const REST_ANCHOR = [0.74, 0.44]; // normalized resting lens position (x, y from top-left)
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const coordsOut = document.querySelector('[data-coords]');
const ratioOut = document.querySelector('[data-ratio]');
ratioOut.textContent = `${STRETCH_FACTOR.toFixed(2)}×`;

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

// Offscreen 2D canvas that composites the editorial poster + geometric targets
const posterCanvas = document.createElement('canvas');
const posterCtx = posterCanvas.getContext('2d');
const posterTexture = new THREE.CanvasTexture(posterCanvas);
posterTexture.minFilter = THREE.LinearFilter;
posterTexture.magFilter = THREE.LinearFilter;
posterTexture.colorSpace = THREE.SRGBColorSpace;

const bgImage = new Image();
bgImage.src = '/assets/abstract-02.jpg';

let width = 1280;
let height = 720;

const pointer = {
  tx: REST_ANCHOR[0],
  ty: REST_ANCHOR[1],
  x: REST_ANCHOR[0],
  y: REST_ANCHOR[1],
  active: false,
};

function drawPoster() {
  const w = 1600;
  const h = Math.round(1600 * (height / width));
  posterCanvas.width = w;
  posterCanvas.height = h;
  const c = posterCtx;

  c.fillStyle = '#0c0e13';
  c.fillRect(0, 0, w, h);

  // Draw cover-fitted abstract-02 artwork with rich cinema contrast
  if (bgImage.complete && bgImage.naturalWidth > 0) {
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
    c.save();
    c.globalAlpha = 0.52;
    c.drawImage(bgImage, dx, dy, dw, dh);
    c.restore();
  }

  // Subtle calibration grid so horizontal stretching reads instantaneously everywhere
  c.strokeStyle = 'rgba(244, 241, 234, 0.11)';
  c.lineWidth = 1.2;
  const stepX = w / 24;
  const stepY = h / 14;
  c.beginPath();
  for (let gx = stepX; gx < w; gx += stepX) {
    c.moveTo(gx, 0);
    c.lineTo(gx, h);
  }
  for (let gy = stepY; gy < h; gy += stepY) {
    c.moveTo(0, gy);
    c.lineTo(w, gy);
  }
  c.stroke();

  // Concentric calibration circles (turn into unmistakable wide ovals inside the cylinder lens)
  const circles = [
    { x: w * 0.5, y: h * 0.5, r: h * 0.27, color: 'rgba(240, 174, 74, 0.72)' },
    { x: w * 0.5, y: h * 0.5, r: h * 0.18, color: 'rgba(244, 241, 234, 0.45)' },
    { x: w * 0.28, y: h * 0.68, r: h * 0.125, color: 'rgba(240, 174, 74, 0.75)' },
    { x: w * 0.28, y: h * 0.68, r: h * 0.075, color: 'rgba(244, 241, 234, 0.6)' },
    { x: w * 0.74, y: h * 0.44, r: h * 0.145, color: 'rgba(240, 174, 74, 0.75)' },
    { x: w * 0.74, y: h * 0.44, r: h * 0.088, color: 'rgba(244, 241, 234, 0.6)' },
  ];
  for (const circ of circles) {
    c.beginPath();
    c.arc(circ.x, circ.y, circ.r, 0, Math.PI * 2);
    c.strokeStyle = circ.color;
    c.lineWidth = 2.4;
    c.stroke();
  }

  // Fine vertical optical vernier bars
  c.fillStyle = 'rgba(244, 241, 234, 0.42)';
  for (let i = 0; i < 48; i++) {
    const bx = w * 0.06 + (i / 47) * (w * 0.88);
    const bh = i % 4 === 0 ? 32 : 16;
    c.fillRect(bx, h * 0.16, 2, bh);
    c.fillRect(bx, h * 0.82 - bh, 2, bh);
  }

  // Condensed bold poster typography across the stage (visibly expands under the cylinder)
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#f4f1ea';
  c.font = `700 ${Math.round(h * 0.175)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillText('ANAMORPHIC', w * 0.5, h * 0.46);

  c.fillStyle = '#f0ae4a';
  c.font = `600 ${Math.round(h * 0.085)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillText('CYLINDRICAL OPTICS  ·  50MM  T1.8', w * 0.5, h * 0.61);

  // Lower-left and upper-right poster callouts so every region has dense targets to stretch
  c.textAlign = 'left';
  c.fillStyle = '#f4f1ea';
  c.font = `700 ${Math.round(h * 0.068)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillText('FIELD 2.39', w * 0.12, h * 0.74);
  c.fillStyle = 'rgba(244, 241, 234, 0.72)';
  c.font = `500 ${Math.round(h * 0.028)}px "Inter Var", system-ui, sans-serif`;
  c.fillText('HORIZONTAL SQUEEZE RATIO', w * 0.12, h * 0.795);

  c.textAlign = 'right';
  c.fillStyle = '#f4f1ea';
  c.font = `700 ${Math.round(h * 0.068)}px "Mona Sans Var", system-ui, sans-serif`;
  c.fillText('GLASS 04', w * 0.88, h * 0.245);
  c.fillStyle = 'rgba(244, 241, 234, 0.72)';
  c.font = `500 ${Math.round(h * 0.028)}px "Inter Var", system-ui, sans-serif`;
  c.fillText('CURVED BARREL REFRACTION', w * 0.88, h * 0.3);

  posterTexture.needsUpdate = true;
}

const uniforms = {
  uMap: { value: posterTexture },
  uLensPos: { value: new THREE.Vector2(REST_ANCHOR[0], 1 - REST_ANCHOR[1]) },
  uLensHalf: { value: new THREE.Vector2(LENS_HALF_W, LENS_HALF_H) },
  uAspect: { value: 16 / 9 },
  uStretch: { value: STRETCH_FACTOR },
  uChroma: { value: CHROMA_EDGE },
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
    uniform vec2 uLensPos;
    uniform vec2 uLensHalf;
    uniform float uAspect;
    uniform float uStretch;
    uniform float uChroma;
    varying vec2 vUv;

    // Signed distance to a rounded vertical optical cylinder in aspect-corrected space
    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + vec2(r);
      return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      vec2 delta = vUv - uLensPos;
      vec2 pAspect = vec2(delta.x * uAspect, delta.y);
      vec2 halfAspect = vec2(uLensHalf.x * uAspect, uLensHalf.y);
      float cornerR = min(halfAspect.x, halfAspect.y) * 0.55;

      float dist = sdRoundBox(pAspect, halfAspect, cornerR);
      float inside = 1.0 - smoothstep(-0.004, 0.004, dist);

      // Soft drop shadow outside the glass cylinder
      float shadowMask = (1.0 - inside) * smoothstep(0.06, 0.0, sdRoundBox(pAspect - vec2(0.012, -0.014), halfAspect, cornerR));

      vec3 baseColor = texture2D(uMap, vUv).rgb;
      baseColor *= (1.0 - shadowMask * 0.45);

      if (inside <= 0.001) {
        gl_FragColor = vec4(baseColor, 1.0);
        return;
      }

      // Normalized horizontal coordinate across the cylinder [-1, 1]
      float nx = clamp(delta.x / uLensHalf.x, -1.0, 1.0);
      float ny = clamp(delta.y / uLensHalf.y, -1.0, 1.0);

      // Cylindrical horizontal magnification: strong stretch across center, barrel wrap at edges
      float cylProfile = sqrt(max(0.0, 1.0 - nx * nx * 0.88));
      float stretchedDx = delta.x / mix(1.0, uStretch, 0.35 + 0.65 * cylProfile);
      // Slight horizontal cubic compression right at the extreme vertical edges of the cylinder glass
      stretchedDx += sign(nx) * pow(abs(nx), 4.0) * uLensHalf.x * 0.14;

      // Vertical stays 1:1 (pure cylindrical axis!) with tiny meniscus bend only at top/bottom caps
      float capBend = pow(abs(ny), 5.0) * 0.015 * sign(ny);
      vec2 refrUv = vec2(uLensPos.x + stretchedDx, vUv.y - capBend);

      // Chromatic dispersion strongest along the curved vertical glass flanks
      float edgeDisp = uChroma * (0.2 + 0.8 * nx * nx) * sign(nx + 0.0001);
      float rCh = texture2D(uMap, clamp(refrUv + vec2(edgeDisp, 0.0), 0.002, 0.998)).r;
      float gCh = texture2D(uMap, clamp(refrUv, 0.002, 0.998)).g;
      float bCh = texture2D(uMap, clamp(refrUv - vec2(edgeDisp, 0.0), 0.002, 0.998)).b;
      vec3 glassColor = vec3(rCh, gCh, bCh);

      // Subtle warm cinema optical glass tint + brightness boost inside lens
      glassColor = glassColor * vec3(1.04, 1.02, 0.98) + vec3(0.018, 0.016, 0.014);

      // Vertical cylindrical specular ribs along curved left and right walls
      float leftRib = exp(-pow((nx + 0.72) / 0.11, 2.0)) * (1.0 - pow(abs(ny), 6.0));
      float rightRib = exp(-pow((nx - 0.84) / 0.07, 2.0)) * (1.0 - pow(abs(ny), 6.0));
      float fresnelEdge = smoothstep(-0.022, 0.0, dist) * inside;

      glassColor += vec3(1.0, 0.96, 0.88) * (leftRib * 0.24 + rightRib * 0.18);
      glassColor += vec3(0.95, 0.76, 0.44) * fresnelEdge * 0.55;

      // Subtle dark outer bezel ring around the glass edge
      float rimLine = smoothstep(0.0045, 0.0, abs(dist));
      vec3 finalCol = mix(baseColor, glassColor, inside);
      finalCol = mix(finalCol, vec3(0.95, 0.74, 0.42), rimLine * 0.75);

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
  drawPoster();
  renderer.render(scene, camera);
}

stage.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.12, Math.min(0.88, (event.clientY - rect.top) / rect.height));
});

stage.addEventListener('pointerenter', (event) => {
  const rect = stage.getBoundingClientRect();
  pointer.active = true;
  pointer.tx = Math.max(0.08, Math.min(0.92, (event.clientX - rect.left) / rect.width));
  pointer.ty = Math.max(0.12, Math.min(0.88, (event.clientY - rect.top) / rect.height));
});

window.addEventListener('resize', resize);
bgImage.addEventListener('load', () => {
  drawPoster();
  renderer.render(scene, camera);
});

document.fonts.ready.then(() => {
  drawPoster();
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

  uniforms.uLensPos.value.set(pointer.x, 1 - pointer.y);
  coordsOut.textContent = `${pointer.x.toFixed(2)}, ${pointer.y.toFixed(2)}`;

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
