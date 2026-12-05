/**
 * Cloth displacement type: the headline is a texture on a densely subdivided plane in 3D.
 * The vertex shader displaces it with layered ambient swells, and every pointer pass drops a
 * decaying circular gust into the same height field. Normals come from finite differences of
 * that height field, so the fragment shader shades a believable satin: diffuse, specular
 * sheen along the folds, a woven micro-texture and darkened hems.
 */
import * as THREE from 'three';

// --- Tunables ---------------------------------------------------------------------------------
const SWELL = 0.1;          // amplitude of the main travelling swell
const CROSS_RIPPLE = 0.05;  // diagonal cross ripple
const FINE_SHIMMER = 0.035; // fine secondary shimmer
const GUST_AMPLITUDE = 0.5; // peak height of a pointer gust
const GUST_DECAY = 1.5;     // per-second falloff of the gust after the pointer stops
const GUST_RING = 9.0;      // ring frequency across the cloth
const GUST_SPEED = 6.5;     // how fast the ring travels outward, world units per second
const CLOTH_W = 10.0;
const CLOTH_H = 3.4;
const SEG_X = 160;
const SEG_Y = 64;
const WORD_WIDTH = 0.63; // fraction of the cloth's width the word spans (~80% of the viewport)
const WORD = 'SATIN';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x0c0d12, 1);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 40);
camera.position.set(0, 0.62, 6.4);
camera.lookAt(0, 0.05, 0);

async function glyphTexture() {
  await document.fonts.load('800 300px "Mona Sans Var"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 300px "Mona Sans Var"';
  ctx.letterSpacing = '14px';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WORD, 1024, 262);
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return { texture, coverage: ctx.measureText(WORD).width / canvas.width };
}

const uniforms = {
  uTime: { value: 0 },
  uGust: { value: new THREE.Vector2(0, 0) },
  uGustAge: { value: 1000 },
  uGustAmp: { value: GUST_AMPLITUDE },
  uText: { value: null },
  uLightDir: { value: new THREE.Vector3(0.35, 0.5, 0.8).normalize() },
  uCamPos: { value: camera.position },
  uDraw: { value: new THREE.Vector2(1, 1) },
};

const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    uniform float uTime, uGustAge, uGustAmp;
    uniform vec2 uGust;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorld;

    float height(vec2 p) {
      float w = sin(p.x * 1.35 - uTime * 1.4) * ${SWELL.toFixed(3)}
              + sin(p.x * 2.6 + p.y * 1.9 - uTime * 2.2) * ${CROSS_RIPPLE.toFixed(3)}
              + sin(p.y * 3.4 + uTime * 1.1) * ${FINE_SHIMMER.toFixed(3)};
      float d = distance(p, uGust);
      float ring = sin(d * ${GUST_RING.toFixed(1)} - uGustAge * ${GUST_SPEED.toFixed(1)})
                 * exp(-d * 1.1) * exp(-uGustAge * ${GUST_DECAY.toFixed(2)});
      return w + ring * uGustAmp * smoothstep(0.0, 0.06, uGustAge);
    }

    void main() {
      vUv = uv;
      float e = 0.045;
      float hC = height(position.xy);
      float hX = height(position.xy + vec2(e, 0.0));
      float hY = height(position.xy + vec2(0.0, e));
      vec3 pos = vec3(position.xy, hC);
      vec3 nx = vec3(e, 0.0, hX - hC);
      vec3 ny = vec3(0.0, e, hY - hC);
      vNormal = normalize(cross(nx, ny));
      vWorld = (modelMatrix * vec4(pos, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D uText;
    uniform vec3 uLightDir, uCamPos;
    uniform vec2 uDraw;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorld;

    void main() {
      vec3 N = normalize(vNormal);
      vec3 L = normalize(uLightDir);
      float diff = clamp(dot(N, L), 0.0, 1.0);
      vec3 V = normalize(uCamPos - vWorld);
      vec3 H = normalize(L + V);
      float spec = pow(clamp(dot(N, H), 0.0, 1.0), 42.0);

      vec2 tuv = 0.5 + (vUv - 0.5) / uDraw;
      float a = smoothstep(0.34, 0.6, texture2D(uText, tuv).a);

      vec3 fabric = vec3(0.145, 0.153, 0.180);
      vec3 thread = vec3(0.960, 0.930, 0.870);
      float weave = sin(vUv.x * 480.0) * 0.5 + sin(vUv.y * 640.0) * 0.5;
      vec3 base = mix(fabric, thread, a) * (1.0 + weave * 0.035);

      vec3 col = base * (0.38 + 0.62 * diff) + spec * vec3(1.0, 0.93, 0.82) * (0.28 + 0.5 * a);

      float hem = smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.95, vUv.x)
                * smoothstep(0.0, 0.07, vUv.y) * smoothstep(1.0, 0.93, vUv.y);
      col *= 0.55 + 0.45 * hem;
      gl_FragColor = vec4(col, 1.0);
    }
  `,
});

async function init() {
  const { texture, coverage } = await glyphTexture();
  uniforms.uText.value = texture;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, SEG_X, SEG_Y), material));

  // word spans WORD_WIDTH of the cloth, undistorted against the glyph texture's aspect
  const drawW = WORD_WIDTH / coverage;
  uniforms.uDraw.value.set(drawW, (drawW * (CLOTH_W / CLOTH_H)) / (2048 / 512));

  // Pointer gusts: map the pointer into cloth space and stamp a fresh ripple origin.
  let gustAt = -1000;
  window.addEventListener('pointermove', (event) => {
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = -((event.clientY / window.innerHeight) * 2 - 1);
    uniforms.uGust.value.set(
      THREE.MathUtils.clamp(nx * 3.9, -CLOTH_W / 2, CLOTH_W / 2),
      THREE.MathUtils.clamp(ny * 2.2 + 0.15, -CLOTH_H / 2, CLOTH_H / 2)
    );
    gustAt = performance.now() * 0.001;
  });

  let last = performance.now();
  const frame = (now) => {
    const t = now * 0.001;
    uniforms.uTime.value = t;
    uniforms.uGustAge.value = t - gustAt;
    renderer.render(scene, camera);
    last = now;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

init();
