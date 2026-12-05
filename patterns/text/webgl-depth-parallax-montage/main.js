/**
 * Depth parallax montage: a landscape and its depth map (dark = far) are sampled with an
 * iterative parallax pass, so the photo shears by each pixel's depth while the headline rides
 * the nearest plane at a stronger shift, with a soft shadow lagging behind it. The pointer
 * steers the view direction; a slow ambient drift keeps the montage moving when idle. The
 * headline is a canvas texture composited in the same shader, so type and photo live in one
 * parallax space.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const PARALLAX_STRENGTH = 0.08; // max uv shift of the nearest backdrop layer
const TEXT_PARALLAX = 1.6;      // the headline rides this many times the nearest-layer shift
const FOLLOW = 3.0;             // how quickly the view chases the pointer, per second
const AMBIENT_DRIFT = 0.35;     // radius of the idle drift, in pointer units
const POM_STEPS = 4;            // relief iterations per pixel
const HEADLINE = ['ABOVE', 'THE PASS'];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const readout = document.querySelector('[data-readout]');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

async function loadTexture(url) {
  const loader = new THREE.TextureLoader();
  return loader.loadAsync(url);
}

async function headlineTexture() {
  await document.fonts.load('700 170px "Lora Var"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 190px "Lora Var"';
  ctx.letterSpacing = '6px';
  ctx.fillText(HEADLINE[0], 1024, 400);
  ctx.font = '400 italic 150px "Lora Var"';
  ctx.letterSpacing = '10px';
  ctx.fillText(HEADLINE[1], 1024, 620);
  return new THREE.CanvasTexture(canvas);
}

const uniforms = {
  uColor: { value: null },
  uDepth: { value: null },
  uText: { value: null },
  uCover: { value: new THREE.Vector2(1, 1) },
  uPar: { value: new THREE.Vector2(0, 0) },
  uAspect: { value: window.innerWidth / window.innerHeight },
  uTextAspect: { value: 2 },
  uStrength: { value: PARALLAX_STRENGTH },
  uTextParallax: { value: TEXT_PARALLAX },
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
    uniform sampler2D uColor, uDepth, uText;
    uniform vec2 uCover, uPar;
    uniform float uAspect, uTextAspect, uStrength, uTextParallax;

    vec2 coverUv(vec2 uv) {
      return 0.5 + (uv - 0.5) * uCover;
    }
    float depthAt(vec2 uv) {
      return texture2D(uDepth, coverUv(uv)).r;
    }
    vec2 pom(vec2 uv) {
      vec2 cur = uv + uPar * uStrength * 0.5;
      for (int i = 0; i < ${POM_STEPS}; i++) {
        cur = uv + uPar * uStrength * depthAt(cur);
      }
      return cur;
    }

    void main() {
      vec2 bg = pom(vUv);
      vec3 col = texture2D(uColor, coverUv(bg)).rgb;
      col = mix(col, col * vec3(1.06, 1.0, 0.93), 0.55);
      col = pow(col, vec3(0.96));

      vec2 fit = (uAspect <= uTextAspect)
        ? vec2(1.0, uAspect / uTextAspect)
        : vec2(uTextAspect / uAspect, 1.0);
      vec2 tuv = 0.5 + (vUv - 0.5) * fit + uPar * uStrength * uTextParallax;

      // soft shadow lagging behind the type, then the type itself
      float shadow = smoothstep(0.30, 0.6, texture2D(uText, tuv - uPar * 0.014).a);
      col = mix(col, vec3(0.05, 0.06, 0.05), shadow * 0.5);
      float ink = smoothstep(0.30, 0.6, texture2D(uText, tuv).a);
      col = mix(col, vec3(0.965, 0.945, 0.905), ink);
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

async function init() {
  const [color, depth, headline] = await Promise.all([
    loadTexture('/assets/depth-color.jpg'),
    loadTexture('/assets/depth-map.jpg'),
    headlineTexture(),
  ]);
  uniforms.uColor.value = color;
  uniforms.uDepth.value = depth;
  uniforms.uText.value = headline;
  const ia = color.image.width / color.image.height;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  const applyCover = () => {
    const a = window.innerWidth / window.innerHeight;
    uniforms.uCover.value.set(Math.min(1, a / ia), Math.min(1, ia / a));
    uniforms.uAspect.value = a;
  };
  applyCover();
  renderer.render(scene, camera);

  const target = new THREE.Vector2(0, 0);
  window.addEventListener('pointermove', (event) => {
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = -((event.clientY / window.innerHeight) * 2 - 1);
    target.set(nx, ny * 0.8);
  });

  let last = performance.now();
  let lastLabel = '';
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now * 0.001;
    // idle drift keeps the montage moving when the pointer rests
    const dx = Math.sin(t * 0.45) * AMBIENT_DRIFT;
    const dy = Math.cos(t * 0.34) * AMBIENT_DRIFT * 0.7;
    const k = 1 - Math.exp(-dt * FOLLOW);
    uniforms.uPar.value.x += (target.x * 0.5 + dx - uniforms.uPar.value.x) * k;
    uniforms.uPar.value.y += (target.y * 0.5 + dy - uniforms.uPar.value.y) * k;
    renderer.render(scene, camera);

    const label = `shift x ${uniforms.uPar.value.x >= 0 ? '+' : ''}${uniforms.uPar.value.x.toFixed(2)} · y ${uniforms.uPar.value.y >= 0 ? '+' : ''}${uniforms.uPar.value.y.toFixed(2)}`;
    if (label !== lastLabel) {
      readout.textContent = label;
      lastLabel = label;
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  window.addEventListener('resize', () => {
    applyCover();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

init();
