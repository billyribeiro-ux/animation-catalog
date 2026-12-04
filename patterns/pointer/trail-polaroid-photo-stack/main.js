/**
 * Polaroid photo trail: every time the pointer has travelled a fixed distance, a framed
 * mini-photograph drops onto the wall at the pointer, lands with a springy overshoot tilt,
 * then sways gently like a print resting on a table. The oldest prints fade away first, so
 * the wall always shows the most recent stretch of the walk.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SPAWN_DISTANCE = 150; // px of pointer travel between prints
const LIFE = 8; // seconds a print stays on the wall
const MAX_PRINTS = 14; // prints kept at once; the oldest fades first
const TILT_RANGE = 24; // degrees a print may rest at, either side of vertical
const DRIFT = 44; // px a print may land away from the pointer
const IMAGES = [
  { src: '/assets/abstract-01.jpg', caption: 'harbour fog' },
  { src: '/assets/abstract-02.jpg', caption: 'dune walk' },
  { src: '/assets/abstract-03.jpg', caption: 'arc study' },
  { src: '/assets/abstract-04.jpg', caption: 'pigment test' },
  { src: '/assets/abstract-05.jpg', caption: 'night swim' },
  { src: '/assets/abstract-06.jpg', caption: 'paper fold' },
  { src: '/assets/abstract-07.jpg', caption: 'mosaic wall' },
  { src: '/assets/abstract-08.jpg', caption: 'studio corner' },
];
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const layer = document.querySelector('[data-photos]');

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

let last = null;
let travelled = 0;
let sequence = 0;
const prints = [];

function retire(record, fade = 0.7) {
  if (!record || record.retired) return;
  record.retired = true;
  record.sway.kill();
  gsap.to(record.fig, {
    autoAlpha: 0,
    y: '+=16',
    rotation: '+=4',
    duration: fade,
    ease: 'power2.in',
    onComplete: () => record.fig.remove(),
  });
}

function spawn(px, py) {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  const item = IMAGES[sequence % IMAGES.length];
  sequence += 1;

  const fig = document.createElement('figure');
  fig.className = 'photo';
  const img = document.createElement('img');
  img.src = item.src;
  img.alt = '';
  const caption = document.createElement('figcaption');
  caption.textContent = item.caption;
  fig.append(img, caption);

  const x = clamp(px + (Math.random() * 2 - 1) * DRIFT, 84, Math.max(85, width - 84));
  const y = clamp(py + (Math.random() * 2 - 1) * DRIFT, 120, Math.max(121, height - 92));
  fig.style.left = `${Math.round(x - 64)}px`;
  fig.style.top = `${Math.round(y - 80)}px`;
  layer.appendChild(fig);

  const tilt = (Math.random() * 2 - 1) * TILT_RANGE;
  gsap.fromTo(
    fig,
    { autoAlpha: 0, scale: 0.55, y: -20, rotation: tilt * 2.2 },
    { autoAlpha: 1, scale: 1, y: 0, rotation: tilt, duration: 0.8, ease: 'back.out(1.5)' }
  );
  const sway = gsap.to(fig, {
    rotation: tilt + (Math.random() * 2 - 1) * 2.2,
    duration: 1.5 + Math.random() * 0.8,
    yoyo: true,
    repeat: -1,
    ease: 'sine.inOut',
    delay: 0.8,
  });

  const record = { fig, sway, retired: false };
  prints.push(record);
  gsap.delayedCall(LIFE, () => {
    const index = prints.indexOf(record);
    if (index !== -1) prints.splice(index, 1);
    retire(record);
  });
  if (prints.length > MAX_PRINTS) retire(prints.shift(), 0.3);
}

window.addEventListener('pointermove', (event) => {
  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  if (last) travelled += Math.hypot(x - last.x, y - last.y);
  last = { x, y };
  if (travelled >= SPAWN_DISTANCE) {
    travelled = 0;
    spawn(x, y);
  }
});
