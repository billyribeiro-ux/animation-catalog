/**
 * Pixel grid morph.
 *
 * The whole view coarsens into a blocky pixel grid — cell size follows a sine curve, so the
 * image dissolves into big squares and then sharpens back out. While the grid is coarse,
 * each cell flips from view A to view B at its own randomised moment, giving a dithered
 * machine morph; dark seams and a per-cell flicker sell the pixel look. Textures use
 * nearest-neighbour sampling so the cells stay crisp. One button drives the morph.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_SECONDS = 2.3;   // travel time of one morph
const FINE_CELLS = 240;      // cells across the screen at rest (invisible pixelation)
const COARSE_CELLS = 26;     // cells across the screen at the deepest point of the morph
const SWITCH_WINDOW = 0.4;   // span of progress over which cells flip from A to B
const SEAM_STRENGTH = 0.4;   // darkness of the grid seams at the coarsest point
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
    src: '/assets/abstract-07.jpg',
    scrim: [[0, 'rgba(10,14,12,0.5)'], [1, 'rgba(6,10,9,0.88)']],
    vignette: 0.3,
    ink: '#e9f1ea',
    dim: 'rgba(233,241,234,0.72)',
    accent: '#a4ef6a',
    kicker: 'ARCHIVE — ROOM 03',
    title: ['Signal', 'Storage'],
    titleFont: '600 96px "Inter Var", sans-serif',
    titleTop: 262,
    titleLead: 92,
    track: -2,
    em: 'selects from the tape vault',
    body: 'Four hundred hours of raw signal, indexed and stacked. Pull a reel to begin.',
    metaLeft: 'TAPE VAULT',
    metaRight: 'SHELF C — 1988–1991',
  },
  {
    src: '/assets/abstract-05.jpg',
    scrim: [[0, 'rgba(24,8,18,0.4)'], [1, 'rgba(14,5,11,0.85)']],
    vignette: 0.24,
    ink: '#ffe9f2',
    dim: 'rgba(255,233,242,0.72)',
    accent: '#ff7ab8',
    kicker: 'NOW PLAYING',
    title: ['Output', 'Hall'],
    titleFont: '600 96px "Inter Var", sans-serif',
    titleTop: 262,
    titleLead: 92,
    track: -2,
    em: 'live from the print room',
    body: 'The vault feeds the hall; every reel lands here before it hits the wall.',
    metaLeft: 'OUTPUT HALL',
    metaRight: 'LOOP 03 — DAILY',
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
uniform vec2 uRes;

float nhash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  float coarse = pow(max(sin(uP * 3.14159265), 0.0), 0.75);
  float cells = mix(${FINE_CELLS.toFixed(1)}, ${COARSE_CELLS.toFixed(1)}, coarse);
  float cellY = cells / (uRes.x / uRes.y);
  vec2 cs = vec2(1.0 / cells, 1.0 / cellY);
  vec2 id = floor(vUv / cs);
  vec2 cuv = (id + 0.5) * cs;
  float r = nhash(id + 11.0);
  float switchAt = ${(0.5 - SWITCH_WINDOW / 2).toFixed(3)} + r * ${SWITCH_WINDOW.toFixed(3)};
  float m = smoothstep(switchAt - 0.05, switchAt + 0.05, uP);
  vec3 col = mix(texture2D(uA, cuv).rgb, texture2D(uB, cuv).rgb, m);
  vec2 g = abs(fract(vUv / cs) - 0.5) * 2.0;
  float line = smoothstep(0.82, 0.98, max(g.x, g.y)) * coarse * ${SEAM_STRENGTH.toFixed(2)};
  col *= 1.0 - line;
  col *= 1.0 - coarse * 0.08 * nhash(vec2(id.x * 3.1 + id.y * 7.7, floor(uTime * 9.0)));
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
  uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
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
    document.fonts.load('600 96px "Inter Var"'),
    document.fonts.load('italic 400 44px "Lora Var"'),
    document.fonts.load('500 15px "Inter Var"'),
    document.fonts.load('400 21px "Inter Var"'),
  ]);
  imgs.forEach((img, i) => {
    const tex = new THREE.CanvasTexture(drawView({ ...VIEWS[i], img }));
    tex.generateMipmaps = false;
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    uniforms[i === 0 ? 'uA' : 'uB'].value = tex;
  });
  renderer.render(scene, camera);
};
init();

renderer.setAnimationLoop((t) => {
  uniforms.uTime.value = t / 1000;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

const flight = { p: 0 };
let going = false;
let tween = null;
button.addEventListener('click', () => {
  going = !going;
  if (tween) tween.kill();
  label.textContent = going ? 'Morph back to the vault' : 'Morph to the hall';
  tween = gsap.to(flight, {
    p: going ? 1 : 0,
    duration: MORPH_SECONDS,
    ease: 'power2.inOut',
    onUpdate: () => {
      uniforms.uP.value = flight.p;
    },
  });
});
