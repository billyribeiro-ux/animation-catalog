/**
 * Text ring. Phrases are drawn to two canvas textures — no 3D font is needed — and wrapped
 * around two open cylinders. Scroll spins the outer ring one and a half turns while the camera
 * sinks past it, the inner ring counter-rotating. Exponential fog swallows the far side of each
 * ring, so the column reads as an arc of floating type. Textures are redrawn once the real
 * fonts arrive.
 */
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.1; // seconds the rotation lags behind the scroll
const RING_TURNS = 1.5; // outer-ring revolutions over the full scroll
const INNER_TURNS = 1.1; // inner-ring revolutions, counter-rotated
const RADIUS = 5.6; // outer ring radius, world units
const INNER_RADIUS = 4.9; // inner ring radius
const COLUMN_HEIGHT = 12; // height of both rings
const FOG_DENSITY = 0.05; // FogExp2 density; swallows the far side of the rings
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const captions = [...document.querySelectorAll('[data-phase]')];
const rev = document.querySelector('[data-rev]');
const fill = document.querySelector('[data-fill]');

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d0a06');
scene.fog = new THREE.FogExp2('#0d0a06', FOG_DENSITY);

const camera = new THREE.PerspectiveCamera(47, window.innerWidth / window.innerHeight, 0.1, 150);

/**
 * Draws a seamless strip of phrases with diamond separators onto a canvas texture. The drawn
 * sequence is measured once, then scaled horizontally so it fills the canvas exactly, which
 * makes the left and right edges meet without a seam when the texture repeats.
 */
const makeRingTexture = (items, { width = 4096, height = 1536, font, fillStyle, accent, sep }) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const draw = () => {
    g.clearRect(0, 0, width, height);
    g.font = font;
    g.textBaseline = 'middle';
    g.fillStyle = fillStyle;
    let total = 0;
    const widths = items.map((item) => {
      const w = g.measureText(item).width;
      total += w + sep;
      return w;
    });
    const scale = width / total;
    let x = 0;
    const middle = height / 2;
    items.forEach((item, index) => {
      g.fillText(item, x, middle);
      x += widths[index] * scale;
      const cx = x + (sep * scale) / 2;
      const r = sep * scale * 0.16;
      g.fillStyle = accent;
      g.beginPath();
      g.moveTo(cx, middle - r * 1.5);
      g.lineTo(cx + r, middle);
      g.lineTo(cx, middle + r * 1.5);
      g.lineTo(cx - r, middle);
      g.closePath();
      g.fill();
      g.fillStyle = fillStyle;
      x += sep * scale;
    });
  };
  draw();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return { texture, redraw: () => { draw(); texture.needsUpdate = true; } };
};

const outerText = makeRingTexture(['ATELIER NORD', 'FORM & FIELD', 'SET IN ORBIT', 'FOLIO 07', 'TYPE IN MOTION'], {
  font: '250 330px "Mona Sans Var", "Inter Var", system-ui, sans-serif',
  fillStyle: '#f2ead9',
  accent: '#d9a441',
  sep: 300,
});
const innerText = makeRingTexture(['no 07', 'folio', 'nord', 'orbit'], {
  font: 'italic 400 210px "Lora Var", Georgia, serif',
  fillStyle: '#d9a441',
  accent: '#f2ead9',
  sep: 240,
});
document.fonts.ready.then(() => {
  outerText.redraw();
  innerText.redraw();
});

const outer = new THREE.Mesh(
  new THREE.CylinderGeometry(RADIUS, RADIUS, COLUMN_HEIGHT, 128, 1, true),
  new THREE.MeshBasicMaterial({ map: outerText.texture, transparent: true, depthWrite: false })
);
outer.renderOrder = 2;
scene.add(outer);

const inner = new THREE.Mesh(
  new THREE.CylinderGeometry(INNER_RADIUS, INNER_RADIUS, COLUMN_HEIGHT * 0.86, 128, 1, true),
  new THREE.MeshBasicMaterial({ map: innerText.texture, transparent: true, opacity: 0.45, depthWrite: false })
);
inner.renderOrder = 1;
scene.add(inner);

// Fine gold station rings frame the band of type the camera travels past.
const stationMat = new THREE.MeshBasicMaterial({ color: '#d9a441', transparent: true, opacity: 0.55 });
[3.3, -3.3].forEach((y) => {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(RADIUS + 0.35, 0.02, 8, 128), stationMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = y;
  scene.add(ring);
});

// One scrubbed value drives both rings, the camera and the readout.
const orbit = { progress: 0 };
const timeline = gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const text = (self.progress * RING_TURNS).toFixed(2);
      if (rev.textContent !== text) rev.textContent = text;
      gsap.set(fill, { scaleX: self.progress });
    },
  },
});
timeline.to(orbit, { progress: 1, ease: 'none', duration: 1 }, 0);

const stopAt = (index) => index / (captions.length - 1);
captions.forEach((caption, index) => {
  const stop = stopAt(index);
  const first = index === 0;
  const last = index === captions.length - 1;
  const shown = first ? 0 : stop - 0.07;
  const hidden = last ? 1 : stop + 0.16;
  if (first) {
    timeline.set(caption, { autoAlpha: 1, yPercent: 0 }, 0);
  } else {
    timeline.fromTo(caption, { autoAlpha: 0, yPercent: 14 }, { autoAlpha: 1, yPercent: 0, duration: 0.05, ease: 'power2.out' }, stop - 0.12);
    timeline.to(caption, { autoAlpha: 1, duration: Math.max(0.001, hidden - shown) }, shown);
  }
  if (!last) timeline.to(caption, { autoAlpha: 0, yPercent: -12, duration: 0.07, ease: 'power2.in' }, hidden);
});

renderer.setAnimationLoop(() => {
  const p = orbit.progress;
  outer.rotation.y = p * Math.PI * 2 * RING_TURNS + 1.1; // a phrase, not the seam, faces the camera first
  inner.rotation.y = -p * Math.PI * 2 * INNER_TURNS + 0.7;
  // Stay near the band of type (it wraps the middle of the column) and sink slowly past it,
  // keeping the band centred in view at both ends of the travel.
  camera.position.set(Math.sin(p * 0.8) * 1.4, 2.1 - p * 4.2, 12.4 - p * 1.4);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
