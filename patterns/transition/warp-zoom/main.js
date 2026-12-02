/**
 * Warp zoom. Both views are painted once into canvas textures, type and all. A full-viewport
 * plane then hands over from one to the other through a radial warp: the outgoing view scales
 * up around a focus, bulges outward and fringes into its channels as it rushes past, and the
 * incoming view floods out of the same focus, arriving pinched and magnified before it
 * relaxes flat.
 */
import * as THREE from 'three';
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRAVEL = 1.8; // seconds from one view at rest to the other at rest
const HANDOVER = 0.5; // share of the travel at which the incoming view starts to flood in
const ZOOM = 0.9; // how much the outgoing view scales up before the hand-over
const ARRIVE = 0.42; // how magnified the incoming view is when it first appears
const WARP = 0.22; // strength of the radial bend at its height
const FRINGE = 0.04; // how far the colour channels separate at the height of the warp
const VIGNETTE = 0.45; // darkening toward the edges while a view is in flight
const FOCUS = [0.6, 0.5]; // centre of the warp in uv; the hand-over starts here
// ---------------------------------------------------------------------------------------------

const DESIGN = [1280, 720]; // the views are painted once at this size and cover-fitted
// Each view: a flat colour, a picture in `box` (x, y, width, height), then the type. In
// `title` a word between asterisks is set in italic serif in the accent colour.
const VIEWS = [
  {
    bg: '#0b0d16',
    ink: '#f1efe8',
    soft: 'rgba(241, 239, 232, 0.66)',
    accent: '#b9a7ff',
    image: '/assets/abstract-01.jpg',
    box: [640, 0, 640, 720],
    kicker: 'Chapter 01 · The room',
    title: ['Listen where', 'you *are*'],
    copy: ['A listening room in Malmö built around one chair,', 'two speakers and nothing else that makes a sound.'],
  },
  {
    bg: '#f1efe8',
    ink: '#12121a',
    soft: 'rgba(18, 18, 26, 0.66)',
    accent: '#4b3fd6',
    image: '/assets/abstract-07.jpg',
    box: [0, 0, 560, 720],
    kicker: 'Chapter 02 · The walk',
    title: ['Take the room', 'with *you*'],
    copy: ['The same tuning in a pair of open earphones, made', 'for the walk between the tram and the door.'],
  },
];

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const stage = document.querySelector('.stage');
const hud = document.querySelector('.hud');

// Paint one view at design size: colour, a cover-fitted picture, then the type.
function paint(view, picture) {
  const canvas = Object.assign(document.createElement('canvas'), { width: DESIGN[0], height: DESIGN[1] });
  const ctx = canvas.getContext('2d');
  const [x, y, width, height] = view.box;
  const fit = Math.max(width / picture.width, height / picture.height);
  const tx = x === 0 ? 640 : 64;
  ctx.fillStyle = view.bg;
  ctx.fillRect(0, 0, ...DESIGN);
  ctx.drawImage(
    picture,
    (picture.width - width / fit) / 2,
    (picture.height - height / fit) / 2,
    width / fit,
    height / fit,
    x,
    y,
    width,
    height,
  );
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = view.soft;
  ctx.font = '500 12px "Inter Var"';
  ctx.letterSpacing = '2.6px';
  ctx.fillText(view.kicker.toUpperCase(), tx, 232);
  view.title.forEach((line, index) => {
    let cursor = tx;
    line.split('*').forEach((part, piece) => {
      const italic = piece % 2 === 1;
      ctx.font = italic ? 'italic 400 76px "Lora Var"' : '300 84px "Mona Sans Var"';
      ctx.letterSpacing = italic ? '-1px' : '-3.6px';
      ctx.fillStyle = italic ? view.accent : view.ink;
      ctx.fillText(part, cursor, 326 + index * 86);
      cursor += ctx.measureText(part).width;
    });
  });
  ctx.font = '400 17px "Inter Var"';
  ctx.letterSpacing = '0px';
  ctx.fillStyle = view.soft;
  view.copy.forEach((line, index) => ctx.fillText(line, tx, 500 + index * 28));
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const uniforms = {
  uFrom: { value: null },
  uTo: { value: null },
  uProgress: { value: 0 },
  uHandover: { value: HANDOVER },
  uZoom: { value: ZOOM },
  uArrive: { value: ARRIVE },
  uWarp: { value: WARP },
  uFringe: { value: FRINGE },
  uVignette: { value: VIGNETTE },
  uFocus: { value: new THREE.Vector2(...FOCUS) },
  uAspect: { value: 1 },
};

scene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uFrom;
        uniform sampler2D uTo;
        uniform float uProgress;
        uniform float uHandover;
        uniform float uZoom;
        uniform float uArrive;
        uniform float uWarp;
        uniform float uFringe;
        uniform float uVignette;
        uniform vec2 uFocus;
        uniform float uAspect;
        varying vec2 vUv;

        // A 16:9 texture covers a viewport of any shape.
        vec2 cover(vec2 uv) {
          float ratio = uAspect / 1.7778;
          return (uv - 0.5) * vec2(min(ratio, 1.0), min(1.0 / ratio, 1.0)) + 0.5;
        }

        // One view, bent around the focus: k above zero pinches it in, below zero bulges it
        // out. The channels are sampled at slightly different bends so they part toward the
        // edges, and the whole view is scaled by "zoom" around the same point.
        vec3 look(sampler2D tex, vec2 uv, float zoom, float k, float fringe) {
          vec2 d = uv - uFocus;
          d.x *= uAspect;
          vec2 dir = d / max(length(d), 1e-4);
          vec2 bend = dir * k * dot(d, d) / vec2(uAspect, 1.0);
          vec2 p = uFocus + (uv - uFocus) / zoom;
          return vec3(
            texture2D(tex, cover(p - bend * (1.0 + fringe))).r,
            texture2D(tex, cover(p - bend)).g,
            texture2D(tex, cover(p - bend * (1.0 - fringe))).b
          );
        }

        void main() {
          float gone = clamp(uProgress / uHandover, 0.0, 1.0);
          float here = clamp((uProgress - uHandover) / (1.0 - uHandover), 0.0, 1.0);
          vec2 d = vUv - uFocus;
          d.x /= uAspect;
          float ring = smoothstep(0.0, 0.8, length(d));

          // Outgoing: it scales up, bulges outward and fringes as it rushes past.
          vec3 leaving = look(uFrom, vUv, 1.0 + uZoom * gone * gone, -uWarp * sin(gone * 1.5708), uFringe * gone);
          leaving *= 1.0 - uVignette * gone * ring;
          // Incoming: it arrives pinched and magnified, then relaxes to rest.
          vec3 arriving = look(uTo, vUv, 1.0 + uArrive * (1.0 - here) * (1.0 - here), uWarp * cos(here * 1.5708) * 0.8, uFringe * (1.0 - here));
          arriving *= 1.0 - uVignette * (1.0 - here) * ring;

          // The hand-over starts at the focus and spreads outward as a growing disc.
          float flood = smoothstep(0.0, 0.16, (uProgress - uHandover) * 1.6 - ring * 0.3);
          gl_FragColor = vec4(mix(leaving, arriving, flood), 1.0);
        }
      `,
    }),
  ),
);

const render = () => renderer.render(scene, camera);
const resize = () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  render();
};
window.addEventListener('resize', resize);

const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });

// Canvas type needs the fonts loaded by hand; the page itself only uses one of them.
await document.fonts.ready;
await Promise.all(['300 84px "Mona Sans Var"', 'italic 400 76px "Lora Var"', '500 12px "Inter Var"', '400 17px "Inter Var"'].map((font) => document.fonts.load(font)));
const textures = [];
for (const view of VIEWS) textures.push(paint(view, await loadImage(view.image)));

uniforms.uFrom.value = textures[0];
resize();
if (!reduceMotion) gsap.from(renderer.domElement, { opacity: 0, duration: 0.9, ease: 'power2.out' });

const buttons = [...document.querySelectorAll('[data-go]')];
let index = 0;
let moving = false;

function go(next) {
  if (moving || next === index) return;
  moving = true;
  const duration = reduceMotion ? 0 : TRAVEL;
  uniforms.uFrom.value = textures[index];
  uniforms.uTo.value = textures[next];
  gsap
    .timeline({
      onComplete() {
        moving = false;
      },
    })
    .to(hud.querySelector('.controls'), { autoAlpha: 0, duration: 0.2, ease: 'power1.in' }, 0)
    .to(uniforms.uProgress, { value: 1, duration, ease: 'none', onUpdate: render }, 0)
    // The chrome changes colour as the new view floods under it, and the buttons swap once
    // that view is at rest.
    .call(() => document.body.classList.toggle('is-second', next === 1), null, duration * 0.72)
    .call(() => {
      uniforms.uProgress.value = 0;
      uniforms.uFrom.value = textures[next];
      buttons.forEach((button) => (button.hidden = Number(button.dataset.go) === next));
      hud.querySelector('[data-count]').textContent = String(next + 1).padStart(2, '0');
      index = next;
      render();
    }, null, duration)
    .to(hud.querySelector('.controls'), { autoAlpha: 1, duration: 0.45, ease: 'power2.out' }, duration + 0.05);
}

buttons.forEach((button) => button.addEventListener('click', () => go(Number(button.dataset.go))));
