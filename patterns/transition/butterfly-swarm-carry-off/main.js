/**
 * Butterfly swarm carry-off. The outgoing page is printed on a grid of seamless panels;
 * on click a butterfly pops onto each panel and flies it away along its own quadratic
 * bezier path, staggered centre-outward, revealing the new page beneath panel by panel.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 4;
const FLIGHT_TIME = 1.9; // seconds for one panel to fly off
const STAGGER_SPREAD = 0.9; // extra seconds across the centre-outward stagger
const WING_BEATS = 2.2; // rotation wobbles per flight
// ---------------------------------------------------------------------------------------------

const tilesWrap = document.querySelector('#tiles');
const front = document.querySelector('.front');
const replay = document.querySelector('#replay');
const imgSrc = '/assets/abstract-05.jpg';

const FLY_SVG = `
<svg viewBox="0 0 44 36" width="44" height="36" aria-hidden="true">
  <g class="wing">
    <path d="M22 17 C14 4 3 3 4 12 C5 20 15 24 22 20 Z" fill="#f2a03d"/>
    <path d="M22 19 C15 26 6 30 8 23 C10 18 17 16 22 19 Z" fill="#d4701c"/>
  </g>
  <g class="wing">
    <path d="M22 17 C30 4 41 3 40 12 C39 20 29 24 22 20 Z" fill="#f2a03d"/>
    <path d="M22 19 C29 26 38 30 36 23 C34 18 27 16 22 19 Z" fill="#d4701c"/>
  </g>
  <ellipse cx="22" cy="17" rx="2" ry="9" fill="#3a2a1e"/>
</svg>`;

let W = 1;
let H = 1;
let tiles = [];
let tweens = [];
let seed = 23;
const rng = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function build() {
  W = window.innerWidth;
  H = window.innerHeight;
  tilesWrap.innerHTML = '';
  tiles = [];
  const cw = W / COLS;
  const ch = H / ROWS;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = c * cw;
      const y = r * ch;
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.style.left = `${x}px`;
      tile.style.top = `${y}px`;
      tile.style.width = `${cw + 1}px`;
      tile.style.height = `${ch + 1}px`;
      const img = document.createElement('img');
      img.src = imgSrc;
      img.alt = '';
      img.draggable = false;
      img.style.left = `${-x}px`;
      img.style.top = `${-y}px`;
      img.style.width = `${W}px`;
      img.style.height = `${H}px`;
      tile.appendChild(img);
      const fly = document.createElement('div');
      fly.className = 'fly';
      fly.innerHTML = FLY_SVG;
      tile.appendChild(fly);
      tilesWrap.appendChild(tile);
      tiles.push({ tile, fly, x, y, cw, ch });
    }
  }
  reset();
}

function play() {
  reset();
  const cx = W / 2;
  const cy = H / 2;
  const maxDist = Math.hypot(cx, cy);
  const diag = Math.hypot(W, H);
  tweens = tiles.map((t) => {
    const away = Math.hypot(t.x + t.cw / 2 - cx, t.y + t.ch / 2 - cy) / maxDist;
    const delay = away * STAGGER_SPREAD + rng() * 0.06;
    let dx = t.x + t.cw / 2 - cx;
    let dy = t.y + t.ch / 2 - cy - H * 0.12;
    const n = Math.hypot(dx, dy) || 1;
    dx = dx / n + (rng() - 0.5) * 0.5;
    dy = dy / n + (rng() - 0.5) * 0.5;
    const nn = Math.hypot(dx, dy);
    dx /= nn;
    dy /= nn;
    const len = diag * (0.85 + rng() * 0.45);
    const gx = dx * len;
    const gy = dy * len;
    const px = -dy * len * 0.35 * (rng() - 0.5) * 2;
    const py = dx * len * 0.35 * (rng() - 0.5) * 2;
    const cpx = gx * 0.45 + px;
    const cpy = gy * 0.45 + py;
    const prog = { p: 0 };
    t.fly.style.left = `${dx >= 0 ? t.cw - 46 : 4}px`;
    t.fly.style.top = `${dy >= 0 ? t.ch - 38 : 2}px`;
    return gsap.to(prog, {
      p: 1,
      duration: FLIGHT_TIME,
      delay,
      ease: 'power1.in',
      onStart() {
        gsap.fromTo(t.fly, { scale: 0 }, { scale: 1, duration: 0.25, ease: 'back.out(2)' });
      },
      onUpdate() {
        const p = prog.p;
        const bx = 2 * (1 - p) * p * cpx + p * p * gx;
        const by = 2 * (1 - p) * p * cpy + p * p * gy;
        gsap.set(t.tile, {
          x: bx,
          y: by,
          rotation: Math.sin(p * Math.PI * WING_BEATS) * 10 + dx * 8,
          scale: 1 - 0.25 * p,
        });
      },
      onComplete() {
        t.tile.style.visibility = 'hidden';
      },
    });
  });
  gsap.to(front, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' });
  gsap.fromTo(
    '.base .copy > *',
    { y: 26, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, stagger: 0.09, duration: 0.7, ease: 'power2.out', delay: 1.1 }
  );
  gsap.fromTo(replay, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4, delay: 1.9 });
}

function reset() {
  tweens.forEach((tw) => tw.kill());
  gsap.killTweensOf([front, replay, '.base .copy > *']);
  tiles.forEach((t) => {
    t.tile.style.visibility = 'visible';
    t.fly.style.left = '0px';
    t.fly.style.top = '0px';
  });
  gsap.set('.tile', { clearProps: 'x,y,rotation,scale' });
  gsap.set('.fly', { scale: 0 });
  gsap.set(front, { autoAlpha: 1 });
  gsap.set('.base .copy > *', { autoAlpha: 1, y: 0 });
  gsap.set(replay, { autoAlpha: 0 });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', reset);

window.addEventListener('resize', () => {
  build();
});

const preload = new Image();
preload.onload = build;
preload.src = imgSrc;
if (preload.complete) build();
