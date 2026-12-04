/**
 * Directional warp swap.
 *
 * A soft Gaussian band travels diagonally across the full-screen shader quad. Pixels near
 * the band are displaced along the sweep direction — view A smears forward with a motion
 * ghost — while view B is uncovered behind the band, so view A appears to be pulled off the
 * frame corner-first. Each view is rasterised to an offscreen canvas (photograph, scrim,
 * typography) and fed to the shader as a texture. One button sweeps forward and back.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SWEEP_SECONDS = 2.2; // travel time of one sweep
const BAND_WIDTH = 0.16;   // width of the travelling Gaussian band; higher = softer edge
const PUSH = 0.14;         // how far pixels near the band are dragged along the direction
const DIRECTION = [0.72, -0.7]; // sweep direction, down-and-to-the-right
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
    src: '/assets/abstract-04.jpg',
    scrim: [[0, 'rgba(10,12,16,0.38)'], [1, 'rgba(6,8,11,0.88)']],
    vignette: 0.32,
    ink: '#eceadf',
    dim: 'rgba(236,234,223,0.74)',
    accent: '#c6e34f',
    kicker: 'MERIDIAN WORKS — SYSTEMS 04',
    title: ['MOTION', 'IS THE', 'MATERIAL'],
    titleFont: '800 96px "Mona Sans Var", sans-serif',
    titleTop: 252,
    titleLead: 90,
    track: 2,
    body: 'A studio for kinetic identity systems — broadcast packages, wayfinding and stage work, built frame by frame.',
    metaLeft: 'ANTWERP / BERLIN',
    metaRight: 'SHOWREEL 26',
  },
  {
    src: '/assets/abstract-01.jpg',
    scrim: [[0, 'rgba(242,236,224,0.82)'], [1, 'rgba(233,226,212,0.6)']],
    vignette: 0.14,
    ink: '#221c12',
    dim: 'rgba(34,28,18,0.72)',
    accent: '#7a8f2e',
    kicker: 'PROCESS — AT REST',
    title: ['Quiet', 'Systems'],
    titleFont: '300 122px "Mona Sans Var", sans-serif',
    titleTop: 272,
    titleLead: 110,
    track: -3,
    em: 'the same studio, unhurried',
    body: 'Between productions the systems rest: type scaled back, motion softened, surfaces left open.',
    metaLeft: 'MERIDIAN WORKS',
    metaRight: 'PLATE 01 / 06',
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

void main() {
  vec2 dir = normalize(vec2(${DIRECTION[0].toFixed(3)}, ${DIRECTION[1].toFixed(3)}));
  float d = dot(vUv - vec2(0.5), dir) + 0.5;
  float w = ${BAND_WIDTH.toFixed(3)};
  float c = mix(-0.55, 1.55, uP);
  float x = (d - c) / w;
  float band = exp(-(x * x));
  float front = smoothstep(-1.0, 1.0, x);
  float swing = 0.35 + 0.65 * sin(min(uP, 1.0) * 3.14159265);
  vec2 push = dir * band * ${PUSH.toFixed(3)} * swing;
  vec3 a = texture2D(uA, vUv + push).rgb;
  vec3 smear = texture2D(uA, vUv + push * 2.1).rgb;
  vec3 b = texture2D(uB, vUv - push * 0.45).rgb;
  vec3 col = mix(b, a, front);
  float live = step(0.001, uP) * (1.0 - step(0.999, uP));
  col = mix(col, mix(a, smear, 0.6), band * 0.55 * live);
  col += vec3(0.82, 0.95, 0.6) * exp(-(x * x) * 1.6) * 0.32 * live;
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
    document.fonts.load('800 96px "Mona Sans Var"'),
    document.fonts.load('300 122px "Mona Sans Var"'),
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
  renderer.render(scene, camera);
};
init();

renderer.setAnimationLoop(() => {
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
  label.textContent = going ? 'Sweep back to the reel' : 'Sweep to the studio';
  tween = gsap.to(flight, {
    p: going ? 1 : 0,
    duration: SWEEP_SECONDS,
    ease: 'power2.inOut',
    onUpdate: () => {
      uniforms.uP.value = flight.p;
    },
  });
});
