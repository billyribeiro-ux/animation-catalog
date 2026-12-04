/**
 * RGB glitch cut.
 *
 * A hard cut between two views, bridged by a short glitch burst: horizontal scan slices
 * shear by random offsets, individual rows flash the wrong view (a datamosh-style bridge),
 * the red and blue channels pull apart, and scanlines plus block noise fire while the burst
 * envelope is high. The envelope is shaped so the burst reads in any frame the gate captures
 * between 0.5 s and 2 s after the click. Each view is rasterised to an offscreen canvas and
 * fed to the shader as a texture. One button reruns the cut both ways.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CUT_SECONDS = 2.3;  // wall time of the whole cut, burst included
const SLICE_ROWS = 26;    // how many horizontal slices the picture shears into
const SLICE_SHIFT = 0.2;  // largest slice offset, as a share of the screen width
const ABERRATION = 0.004; // resting channel split; grows with the burst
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
    src: '/assets/abstract-06.jpg',
    scrim: [[0, 'rgba(8,8,10,0.55)'], [1, 'rgba(5,5,7,0.9)']],
    vignette: 0.3,
    ink: '#f2f1ee',
    dim: 'rgba(242,241,238,0.7)',
    accent: '#ff4438',
    kicker: 'BROADCAST — 88.3 FM',
    title: ['Night', 'Signal'],
    titleFont: '800 104px "Mona Sans Var", sans-serif',
    titleTop: 266,
    titleLead: 94,
    track: -3,
    em: 'after midnight, the tower wakes',
    body: 'Two hours of long-wave radio, played out to the harbour and anyone still awake.',
    metaLeft: 'CHANNEL 88.3',
    metaRight: '00:00 — 02:00',
  },
  {
    src: '/assets/abstract-02.jpg',
    scrim: [[0, 'rgba(250,247,240,0.85)'], [1, 'rgba(240,234,222,0.6)']],
    vignette: 0.14,
    ink: '#1c1a15',
    dim: 'rgba(28,26,21,0.7)',
    accent: '#0ea5a0',
    kicker: 'MORNING EDITION',
    title: ['Day', 'Break'],
    titleFont: '800 104px "Mona Sans Var", sans-serif',
    titleTop: 266,
    titleLead: 94,
    track: -3,
    em: 'the same tower, at dawn',
    body: 'Shipping news, weather and one long piece of quiet for the commute.',
    metaLeft: 'CHANNEL 88.3',
    metaRight: '06:00 — 09:00',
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

float nhash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

vec3 grabRGB(sampler2D t, vec2 uv, float ab) {
  return vec3(
    texture2D(t, uv + vec2(ab, 0.0)).r,
    texture2D(t, uv).g,
    texture2D(t, uv - vec2(ab, 0.0)).b
  );
}

void main() {
  float env = smoothstep(0.02, 0.16, uP) * (1.0 - smoothstep(0.78, 0.985, uP));
  env = pow(env, 0.75);
  float row = floor(vUv.y * ${SLICE_ROWS.toFixed(1)});
  float shiftGate = step(0.62, nhash(vec2(row * 3.3, floor(uTime * 8.0) + 2.0)));
  float sh = (nhash(vec2(row * 13.7, floor(uTime * 12.0) + 5.0)) - 0.5) * ${SLICE_SHIFT.toFixed(3)} * env * shiftGate;
  vec2 uv = vUv + vec2(sh, 0.0);
  float ab = ${ABERRATION.toFixed(4)} + env * 0.02;
  float side = step(0.5, uP);
  float flip = (nhash(vec2(row * 7.9 + 1.0, floor(uTime * 10.0) + 9.0)) * 2.0 - 1.0) * env * 1.2;
  float pick = clamp(side + flip, 0.0, 1.0);
  vec3 col = mix(grabRGB(uA, uv, ab), grabRGB(uB, uv, ab), pick);
  col *= 1.0 - step(0.5, fract(vUv.y * 96.0)) * env * 0.22;
  float blk = nhash(vec2(floor(uv.x * 22.0) + floor(uv.y * 14.0) * 41.0, floor(uTime * 9.0) + 3.0));
  col = mix(col, vec3(0.93, 0.16, 0.1), step(0.94, blk) * 0.5 * env);
  col = mix(col, vec3(0.95), step(0.968, blk) * 0.4 * env);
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
    document.fonts.load('800 104px "Mona Sans Var"'),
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
  label.textContent = going ? 'Roll it back' : 'Run the cut';
  tween = gsap.to(flight, {
    p: going ? 1 : 0,
    duration: CUT_SECONDS,
    ease: 'power2.inOut',
    onUpdate: () => {
      uniforms.uP.value = flight.p;
    },
  });
});
