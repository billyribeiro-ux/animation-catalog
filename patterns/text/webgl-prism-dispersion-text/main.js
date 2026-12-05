/**
 * Prism dispersion: the headline is rasterised once and sampled a dozen times per fragment.
 * Inside a screen-space rounded-rect "slab", each sample walks a little further along the
 * refraction vector and is tinted by its own spectral hue, so the glyphs fan into a rainbow
 * wherever coverage is partial and recombine into dark ink at the core. Outside the slab the
 * word stays crisp. The tilt — pointer plus a slow ambient sway — steers the refraction
 * vector and the fringe spread.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const TILT_RANGE = 0.55;       // pointer tilt mapped to this radius
const TILT_FOLLOW = 3.2;       // how quickly the slab chases the pointer (per second)
const SWAY_X = 0.16;           // ambient sway amplitude while idle
const SWAY_Y = 0.11;
const SWAY_SPEED = 0.5;        // radians per second of the sway
const DISPERSION_BASE = 0.006; // fringe half-spread when untilted, in aspect-corrected units
const DISPERSION_GAIN = 0.07;  // extra spread per unit of tilt length
const SLAB_HALF = [0.56, 0.265];
const WORD_WIDTH = 0.86;       // fraction of the viewport the word spans
const WORD = 'CHROMA';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

async function glyphTexture() {
  await document.fonts.load('800 300px "Mona Sans Var"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.font = '800 300px "Mona Sans Var"';
  ctx.letterSpacing = '16px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WORD, 1024, 262);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return { texture, coverage: ctx.measureText(WORD).width / canvas.width };
}

const uniforms = {
  uText: { value: null },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uDraw: { value: new THREE.Vector2(1, 1) },
  uTilt: { value: new THREE.Vector2(0, 0) },
  uSlabPos: { value: new THREE.Vector2(0.5, 0.5) },
  uSlabHalf: { value: new THREE.Vector2(SLAB_HALF[0], SLAB_HALF[1]) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec2 vUv;
    uniform sampler2D uText;
    uniform float uAspect;
    uniform vec2 uDraw, uTilt, uSlabPos, uSlabHalf;

    vec3 hsv(float h) {
      vec3 k = mod(vec3(5.0, 3.0, 1.0) + h * 6.0, 6.0);
      return 1.0 - min(k, 4.0 - k);
    }
    float sdRoundBox(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
    }

    void main() {
      vec2 asp = vec2(uAspect, 1.0);
      vec3 paper = mix(vec3(0.937, 0.910, 0.862), vec3(0.886, 0.853, 0.790),
                       length((vUv - vec2(0.5, 0.42)) * asp) * 0.75);
      vec3 col = paper;

      // the slab: a rounded rect that drifts and rotates with the tilt
      vec2 sp = vUv - uSlabPos;
      float cr = cos(uTilt.x * 0.08);
      float sr = sin(uTilt.x * 0.08);
      sp = mat2(cr, -sr, sr, cr) * (sp * asp);
      float slab = sdRoundBox(sp, uSlabHalf, 0.05);
      float inSlab = smoothstep(0.004, -0.004, slab);
      col = mix(col, vec3(0.912, 0.941, 0.951), inSlab * 0.45);
      float sheen = pow(clamp(1.0 - abs(sp.x + sp.y * 0.75 - uSlabHalf.x * 0.35) * 3.2, 0.0, 1.0), 3.0);
      col += inSlab * sheen * 0.05;

      vec2 tuv = 0.5 + (vUv - vec2(0.5, 0.46)) / uDraw;

      // spectral sampling: twelve wavelengths, each offset a little further
      vec2 dir = normalize(uTilt + vec2(0.83, 0.31));
      float mag = ${DISPERSION_BASE.toFixed(3)} + length(uTilt) * ${DISPERSION_GAIN.toFixed(2)};
      const int N = 16;
      vec3 hueAcc = vec3(0.0);
      float cov = 0.0;
      for (int i = 0; i < N; i++) {
        float f = (float(i) + 0.5) / float(N);
        vec2 off = dir * mix(mag, -mag, f) / asp;
        float a = smoothstep(0.30, 0.62, texture2D(uText, tuv - off).a);
        hueAcc += hsv(f) * a;
        cov += a;
      }
      float covN = cov / float(N);
      vec3 hueAvg = hueAcc / max(cov, 0.001);
      float core = smoothstep(0.42, 0.72, covN);
      vec3 glyphCol = mix(min(hueAvg * 0.95, vec3(1.0)), vec3(0.106, 0.090, 0.071), core);
      float glyphA = smoothstep(0.02, 0.12, covN) * 0.92;

      float crisp = smoothstep(0.30, 0.62, texture2D(uText, tuv).a);
      col = mix(col, vec3(0.106, 0.090, 0.071), crisp * (1.0 - inSlab));
      col = mix(col, glyphCol, glyphA * inSlab);

      float rim = smoothstep(0.0035, 0.0, abs(slab));
      col = mix(col, vec3(0.19, 0.16, 0.12), rim);
      float shadow = smoothstep(0.0, 0.05, slab) * (1.0 - smoothstep(0.05, 0.16, slab));
      col *= 1.0 - shadow * 0.07;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

async function init() {
  const { texture, coverage } = await glyphTexture();
  uniforms.uText.value = texture;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  // word spans WORD_WIDTH of the viewport; the texture itself may overflow the frame
  const setDraw = () => {
    const drawW = Math.min(2.4, Math.max(0.4, WORD_WIDTH / coverage));
    uniforms.uDraw.value.set(drawW, (drawW * window.innerWidth) / (window.innerHeight * (2048 / 512)));
  };
  setDraw();

  let target = new THREE.Vector2(0, 0);
  window.addEventListener('pointermove', (event) => {
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = -((event.clientY / window.innerHeight) * 2 - 1);
    target.set(nx * TILT_RANGE, ny * TILT_RANGE * 0.7);
  });

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now * 0.001;
    // ambient sway keeps the glass alive even when the pointer is still
    const swayX = Math.sin(t * SWAY_SPEED) * SWAY_X;
    const swayY = Math.cos(t * SWAY_SPEED * 0.77) * SWAY_Y;
    const k = 1 - Math.exp(-dt * TILT_FOLLOW);
    uniforms.uTilt.value.x += (target.x + swayX - uniforms.uTilt.value.x) * k;
    uniforms.uTilt.value.y += (target.y + swayY - uniforms.uTilt.value.y) * k;
    uniforms.uSlabPos.value.set(
      0.5 + uniforms.uTilt.value.x * 0.05 + 0.055,
      0.5 + uniforms.uTilt.value.y * 0.04 - 0.02
    );
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  window.addEventListener('resize', () => {
    uniforms.uAspect.value = window.innerWidth / window.innerHeight;
    renderer.setSize(window.innerWidth, window.innerHeight);
    setDraw();
  });
}

init();
