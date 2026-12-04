/**
 * Expanding water-ripple ring swap.
 *
 * A circular wavefront expands from the centre of the screen — exactly where the trigger
 * button sits, so the ripple appears to burst out of it. View A is refracted by the crest
 * and its trailing sine waves while view B is revealed inside the growing circle; the crest
 * glints as it travels and the displacement relaxes as the front nears the edge. Each view
 * is rasterised to an offscreen canvas and fed to the shader as a texture. One button
 * replays the drop in both directions.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIPPLE_SECONDS = 2.3; // travel time of the wavefront
const RING_WIDTH = 0.085;   // width of the crest, in aspect units
const WAVE_K = 30.0;        // frequency of the trailing waves behind the crest
const PUSH = 0.05;          // peak displacement at the crest
const REACH = 1.32;         // final radius as a multiple of the half-width of the screen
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
    src: '/assets/abstract-08.jpg',
    scrim: [[0, 'rgba(8,20,22,0.42)'], [1, 'rgba(4,12,14,0.86)']],
    vignette: 0.3,
    ink: '#e6f0ee',
    dim: 'rgba(230,240,238,0.72)',
    accent: '#8fd8cd',
    kicker: 'HARBOUR FILMS — N°1',
    title: ['Still', 'Water'],
    titleFont: '300 126px "Mona Sans Var", sans-serif',
    titleTop: 270,
    titleLead: 112,
    track: -3,
    em: 'a film in three tides',
    body: 'Shot over one winter at the outer docks; the tide does the editing.',
    metaLeft: 'A FILM BY R. BRAND',
    metaRight: 'RUNTIME 24 MIN',
  },
  {
    src: '/assets/abstract-03.jpg',
    scrim: [[0, 'rgba(46,30,16,0.38)'], [1, 'rgba(26,16,8,0.82)']],
    vignette: 0.26,
    ink: '#f6ead6',
    dim: 'rgba(246,234,214,0.75)',
    accent: '#e29a58',
    kicker: 'CHAPTER TWO',
    title: ['Dune', 'Country'],
    titleFont: '300 126px "Mona Sans Var", sans-serif',
    titleTop: 270,
    titleLead: 112,
    track: -3,
    em: 'inland, the light changes',
    body: 'The second movement leaves the water and follows the wind into the dunes.',
    metaLeft: 'HARBOUR FILMS',
    metaRight: 'CHAPTER 02 / 03',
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
uniform vec2 uRes;

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 rel = (vUv - vec2(0.5)) * vec2(aspect, 1.0);
  float dist = length(rel);
  float maxR = aspect * 0.5 * ${REACH.toFixed(2)};
  float radius = uP * maxR;
  float ramp = min(1.0, uP * 14.0);
  float w = ${RING_WIDTH.toFixed(3)};
  float x = dist - radius;
  float ring = exp(-(x * x) / (w * w));
  float trail = sin(x * ${WAVE_K.toFixed(1)}) * exp(-(max(x, 0.0) * max(x, 0.0)) / 0.0676);
  vec2 dirv = dist > 0.0001 ? rel / dist : vec2(0.0);
  float amp = (ring * ${PUSH.toFixed(3)} + trail * ${(PUSH * 0.45).toFixed(4)}) * ramp * (1.0 - uP * 0.5);
  vec3 a = texture2D(uA, vUv + dirv * amp).rgb;
  float inside = smoothstep(w * 0.5, -w * 0.5, x);
  vec3 b = texture2D(uB, vUv - dirv * ring * 0.03 * ramp).rgb;
  vec3 col = mix(a, b, inside * step(0.0001, uP));
  col += vec3(0.8, 0.93, 1.0) * ring * 0.3 * ramp * (1.0 - step(0.999, uP));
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
    document.fonts.load('300 126px "Mona Sans Var"'),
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
  uniforms.uRes.value.set(window.innerWidth, window.innerHeight);
});

const flight = { p: 0 };
let going = false;
let tween = null;
button.addEventListener('click', () => {
  going = !going;
  if (tween) tween.kill();
  const next = going ? 'Raise the water' : 'Drop a stone';
  tween = gsap.to(flight, {
    p: going ? 1 : 0,
    duration: RIPPLE_SECONDS,
    ease: 'power2.inOut',
    onUpdate: () => {
      uniforms.uP.value = flight.p;
    },
  });
  gsap.to(button, {
    autoAlpha: 0,
    y: 14,
    duration: 0.25,
    ease: 'power2.in',
    onComplete: () => {
      label.textContent = next;
      gsap.to(button, { autoAlpha: 1, y: 0, duration: 0.35, delay: 0.15, ease: 'power2.out' });
    },
  });
});
