/**
 * Folding hand fan pivot.
 *
 * A giant folding fan pivots open from its bottom rivet — lacquered guards leading, paper
 * leaves fanning through 180 degrees. The incoming page is printed across the leaves, so at
 * full open the fan IS the new page; the swap happens underneath, the fan folds shut and
 * sweeps off, revealing the same page. The pass ends about 1.16 s after the click.
 */

import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WEDGES = 14; // paper leaves in the fan
const OPEN_T = 0.05; // seconds after the click when the fan starts to open
const OPEN_DUR = 0.38; // seconds to fan through 180 degrees
const STAGGER = 0.004; // seconds between leaves starting to move
const SWAP_T = 0.5; // the swap underneath, hidden by the full-open fan
const FOLD_T = 0.53; // the fold begins
const FOLD_DUR = 0.33;
const SWEEP_T = 0.86; // the folded fan sweeps off
const SWEEP_DUR = 0.3;
const PAPER_NOISE_OPACITY = 0.1;
// ----------------------------------------------------------------------------------------------

const views = {
  act1: document.querySelector('[data-view="act1"]'),
  act2: document.querySelector('[data-view="act2"]'),
};
const fan = document.querySelector('[data-fan]');

let W = 1;
let H = 1;
let wedges = [];
let ribs = [];
let running = false;
let cur = 'act1';

const DEG = 180 / Math.PI;

function buildFan(toView) {
  fan.innerHTML = '';
  wedges = [];
  ribs = [];
  W = window.innerWidth;
  H = window.innerHeight;
  const R = Math.hypot(W / 2, H) + 60;
  const scene = toView.querySelector('[data-scene]') || toView.querySelector('.scene');
  for (let i = 0; i < WEDGES; i++) {
    const a0 = -Math.PI / 2 + (i / WEDGES) * Math.PI;
    const a1 = -Math.PI / 2 + ((i + 1) / WEDGES) * Math.PI;
    const mid = (a0 + a1) / 2;
    const wedge = document.createElement('div');
    wedge.className = 'wedge';
    wedge.style.width = `${R}px`;
    wedge.style.height = `${R}px`;
    wedge.style.left = `${W / 2 - R / 2}px`;
    wedge.style.transformOrigin = '50% 100%';
    const px = (a) => (R / 2 + R * Math.sin(a)).toFixed(1);
    const py = (a) => (R - R * Math.cos(a)).toFixed(1);
    wedge.style.clipPath = `polygon(${R / 2}px ${R}px, ${px(a0)}px ${py(a0)}px, ${px(a1)}px ${py(a1)}px)`;

    // The page printed on the leaf, pre-rotated so it lands square when the leaf is open.
    const print = document.createElement('div');
    print.className = 'wedge-print';
    print.style.width = `${W}px`;
    print.style.height = `${H}px`;
    print.style.left = `${R / 2 - W / 2}px`;
    print.style.top = `${R - H}px`;
    print.style.transformOrigin = `${W / 2}px ${H}px`;
    print.style.transform = `rotate(${(-mid).toFixed(5)}rad)`;
    print.innerHTML = scene.innerHTML;
    wedge.appendChild(print);
    gsap.set(wedge, { rotation: 0 });
    fan.appendChild(wedge);
    wedges.push({ el: wedge, midDeg: mid * DEG });
  }
  for (let i = 0; i <= WEDGES; i++) {
    const a = -Math.PI / 2 + (i / WEDGES) * Math.PI;
    const rib = document.createElement('div');
    rib.className = i === 0 || i === WEDGES ? 'rib rib--guard' : 'rib';
    rib.style.height = `${R}px`;
    rib.style.left = `${W / 2}px`;
    rib.style.transformOrigin = '50% 100%';
    gsap.set(rib, { rotation: 0 });
    fan.appendChild(rib);
    ribs.push({ el: rib, deg: a * DEG });
  }
  const rivet = document.createElement('div');
  rivet.className = 'rivet';
  fan.appendChild(rivet);
}

function run() {
  if (running) return;
  running = true;
  const to = cur === 'act1' ? 'act2' : 'act1';
  const from = cur;
  buildFan(views[to]);
  fan.style.visibility = 'visible';
  gsap.set(fan, { clearProps: 'x,y,rotation' });

  const tl = gsap.timeline({
    onComplete: () => {
      fan.style.visibility = 'hidden';
      views[from].style.visibility = 'hidden';
      views[to].style.visibility = 'visible';
      views[to].style.zIndex = '1';
      views[from].style.zIndex = '1';
      cur = to;
      running = false;
    },
  });
  // Open: lacquered ribs lead, leaves follow a beat behind.
  ribs.forEach((rib) => {
    tl.to(rib.el, { rotation: rib.deg, duration: OPEN_DUR, ease: 'power3.out' }, OPEN_T);
  });
  wedges.forEach((wd, i) => {
    tl.to(wd.el, { rotation: wd.midDeg, duration: OPEN_DUR, ease: 'power3.out' }, OPEN_T + i * STAGGER);
  });
  // Swap underneath while the open fan covers the frame with the printed page.
  tl.call(
    () => {
      views[from].style.visibility = 'hidden';
      views[to].style.visibility = 'visible';
    },
    null,
    SWAP_T
  );
  // Fold shut…
  ribs.forEach((rib) => {
    tl.to(rib.el, { rotation: 0, duration: FOLD_DUR, ease: 'power2.in' }, FOLD_T);
  });
  wedges.forEach((wd) => {
    tl.to(wd.el, { rotation: 0, duration: FOLD_DUR, ease: 'power2.in' }, FOLD_T);
  });
  // …and sweep off stage right.
  tl.to(fan, { x: W * 0.62, y: H * 0.78, rotation: -26, duration: SWEEP_DUR, ease: 'power2.in' }, SWEEP_T);
}

document.querySelector('#fan-btn').addEventListener('click', run);
document.querySelector('#return-btn').addEventListener('click', run);
