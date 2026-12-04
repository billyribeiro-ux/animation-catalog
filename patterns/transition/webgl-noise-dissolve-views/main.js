/**
 * Simplex-noise threshold dissolve between two composed views.
 *
 * Each view — photograph, scrim, typography and meta — is rasterised once to an offscreen
 * canvas and uploaded to a full-screen shader as a texture. A two-octave simplex field
 * decides, per pixel, whether view A or view B shows: as the threshold rises with progress,
 * view B surfaces along organic noise contours behind a hot burning edge. One button drives
 * the dissolve forward and back.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DISSOLVE_SECONDS = 2.2; // travel time of one dissolve
const NOISE_SCALE = 3.1;      // base frequency of the dissolve field; higher = finer tendrils
const DETAIL_WEIGHT = 0.32;   // share of the finer second octave in the threshold
const EDGE = 0.16;            // threshold softness; higher = grainier, softer contour
const EDGE_GLOW = [1.0, 0.72, 0.38]; // colour of the burning contour
// ---------------------------------------------------------------------------------------------

const VIEW_W = 1280;
const VIEW_H = 720;

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function wrapText(x, text, mx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (x.measureText(next).width > maxWidth && line) {
      x.fillText(line, mx, y);
      y += lineHeight;
      line = word;
    } else {
      line = next;
    }
  });
  if (line) x.fillText(line, mx, y);
}

function drawView(v) {
  const c = document.createElement('canvas');
  c.width = VIEW_W;
  c.height = VIEW_H;
  const x = c.getContext('2d');
  const ia = v.img.width / v.img.height;
  let dw = VIEW_W;
  let dh = VIEW_W / ia;
  if (dh < VIEW_H) {
    dh = VIEW_H;
    dw = VIEW_H * ia;
  }
  x.drawImage(v.img, (VIEW_W - dw) / 2, (VIEW_H - dh) / 2, dw, dh);
  const scrim = x.createLinearGradient(0, 0, 0, VIEW_H);
  v.scrim.forEach(([at, col]) => scrim.addColorStop(at, col));
  x.fillStyle = scrim;
  x.fillRect(0, 0, VIEW_W, VIEW_H);
  if (v.vignette) {
    const r = x.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 280, VIEW_W / 2, VIEW_H / 2, 800);
    r.addColorStop(0, 'rgba(0,0,0,0)');
    r.addColorStop(1, `rgba(0,0,0,${v.vignette})`);
    x.fillStyle = r;
    x.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  const M = 84;
  x.fillStyle = v.ink;
  x.font = '500 15px "Inter Var", sans-serif';
  x.letterSpacing = '5px';
  x.fillText(v.kicker, M, 112);
  x.letterSpacing = '0px';
  x.fillStyle = v.accent;
  x.fillRect(M, 130, 64, 2);
  x.fillStyle = v.ink;
  x.font = v.titleFont;
  x.letterSpacing = `${v.track || 0}px`;
  let ty = v.titleTop;
  v.title.forEach((line) => {
    x.fillText(line, M, ty);
    ty += v.titleLead;
  });
  x.letterSpacing = '0px';
  if (v.em) {
    x.font = 'italic 400 44px "Lora Var", serif';
    x.fillStyle = v.accent;
    x.fillText(v.em, M, ty + 6);
    ty += 62;
  }
  if (v.body) {
    x.font = '400 21px "Inter Var", sans-serif';
    x.fillStyle = v.dim;
    wrapText(x, v.body, M, ty + 44, v.bodyWidth || 520, 34);
  }
  x.font = '500 13px "Inter Var", sans-serif';
  x.letterSpacing = '3px';
  x.fillStyle = v.dim;
  x.fillText(v.metaLeft, M, 664);
  x.textAlign = 'right';
  x.fillText(v.metaRight, VIEW_W - M, 664);
  x.textAlign = 'left';
  x.letterSpacing = '0px';
  return c;
}

const VIEWS = [
  {
    src: '/assets/abstract-02.jpg',
    scrim: [[0, 'rgba(12,10,8,0.30)'], [0.55, 'rgba(12,10,8,0.52)'], [1, 'rgba(9,8,6,0.85)']],
    vignette: 0.35,
    ink: '#f4efe4',
    dim: 'rgba(244,239,228,0.75)',
    accent: '#e2a45c',
    kicker: 'FIELD STUDIES — VOL. II',
    title: ['Terra', 'Forma'],
    titleFont: '300 124px "Mona Sans Var", sans-serif',
    titleTop: 268,
    titleLead: 112,
    track: -3,
    em: 'notes from the low countries',
    body: 'A slow inventory of dunes, dykes and the light that reroutes them, photographed between tides.',
    metaLeft: 'ATELIER NORD',
    metaRight: 'PLATE 02 / 05',
  },
  {
    src: '/assets/abstract-06.jpg',
    scrim: [[0, 'rgba(243,238,228,0.85)'], [1, 'rgba(235,228,214,0.62)']],
    vignette: 0.16,
    ink: '#211b13',
    dim: 'rgba(33,27,19,0.72)',
    accent: '#b4551e',
    kicker: 'THE COLLECTION',
    title: ['Salt &', 'Light'],
    titleFont: '300 124px "Mona Sans Var", sans-serif',
    titleTop: 268,
    titleLead: 112,
    track: -3,
    em: 'twelve recent acquisitions',
    body: 'Bronze vessels, salt prints and one moving image, hung in the long gallery from December.',
    metaLeft: 'LONG GALLERY — ROOM 3',
    metaRight: 'DEC 2026 — MAR 2027',
  },
];

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const fragmentShader = `
varying vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uP;
uniform float uTime;

vec2 nmod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 nmod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 npermute(vec3 x) { return nmod289((x * 34.0 + 1.0) * x); }

float nsnoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = nmod289(i);
  vec3 p = npermute(npermute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

void main() {
  float n1 = nsnoise(vUv * ${NOISE_SCALE.toFixed(2)} + vec2(uTime * 0.03, uTime * 0.012));
  float n2 = nsnoise(vUv * ${(NOISE_SCALE * 2.6).toFixed(2)} - vec2(0.0, uTime * 0.02));
  float field = (n1 * 0.5 + 0.5) * (1.0 - ${DETAIL_WEIGHT.toFixed(2)}) + (n2 * 0.5 + 0.5) * ${DETAIL_WEIGHT.toFixed(2)};
  float th = uP * (1.0 + ${EDGE.toFixed(3)});
  float m = smoothstep(th - ${EDGE.toFixed(3)}, th, field);
  vec3 col = mix(texture2D(uB, vUv).rgb, texture2D(uA, vUv).rgb, m);
  float band = exp(-((field - th) * (field - th)) / (${(EDGE * EDGE * 0.5).toFixed(5)}));
  float live = step(0.001, uP) * (1.0 - step(0.999, uP));
  col = mix(col, vec3(${EDGE_GLOW.map((c) => c.toFixed(2)).join(', ')}), band * 0.9 * live);
  gl_FragColor = vec4(col, 1.0);
}
`;

const stage = document.querySelector('[data-stage]');
const button = document.querySelector('[data-trigger]');
const label = document.querySelector('[data-label]');

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const uniforms = {
  uA: { value: null },
  uB: { value: null },
  uP: { value: 0 },
  uTime: { value: 0 },
};
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms })
);
quad.frustumCulled = false;
scene.add(quad);

const init = async () => {
  const imgs = await Promise.all(VIEWS.map((v) => loadImage(v.src)));
  await Promise.all([
    document.fonts.load('300 124px "Mona Sans Var"'),
    document.fonts.load('italic 400 44px "Lora Var"'),
    document.fonts.load('500 15px "Inter Var"'),
    document.fonts.load('400 21px "Inter Var"'),
  ]);
  imgs.forEach((img, i) => {
    const tex = new THREE.CanvasTexture(drawView({ ...VIEWS[i], img }));
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    uniforms[i === 0 ? 'uA' : 'uB'].value = tex;
  });
  renderer.render(scene, camera); // one synchronous frame so the first capture is never blank
};
init();

renderer.setAnimationLoop((t) => {
  uniforms.uTime.value = t / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const flight = { p: 0 };
let going = false;
let tween = null;
button.addEventListener('click', () => {
  going = !going;
  if (tween) tween.kill();
  label.textContent = going ? 'Back to the cover' : 'Open the collection';
  tween = gsap.to(flight, {
    p: going ? 1 : 0,
    duration: DISSOLVE_SECONDS,
    ease: 'power2.inOut',
    onUpdate: () => {
      uniforms.uP.value = flight.p;
    },
  });
});
