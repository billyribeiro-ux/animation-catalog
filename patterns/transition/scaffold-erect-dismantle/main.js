/**
 * Scaffold erect / dismantle transition. Steel poles snap up around the frame, ledgers run
 * between them, braces close the end bays and boards drop onto each lift — then, seen through
 * the open mesh at the centre, the old page swaps for the new one before the scaffold
 * dismantles pole by pole. Geometry is computed from the viewport so the lattice always
 * straddles the frame.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ERECT_STAGGER = 0.035;  // seconds between pole snap-ins
const SWAP_OUT_AT = 0.6;      // seconds in, when the old copy leaves (fully gone before the new arrives)
const SWAP_IN_AT = 0.9;       // seconds in, when the new copy arrives
const DISMANTLE_AT = 1.2;     // seconds in, when the scaffold starts coming down
const PASS_END = 1.5;         // the whole pass is done by here
// ---------------------------------------------------------------------------------------------

const holder = document.querySelector('[data-scaffold]');
const viewA = document.querySelector('.view-a');
const viewB = document.querySelector('.view-b');
const poles = [];
const ledgers = [];
const braces = [];
const boards = [];

// The lattice stands over the picture half and the margins only, so it never crosses the
// copy column on the left.
const POLE_X = [3.5, 52, 60, 68, 76, 84, 92, 97];
const LEDGERS = [
  { y: 5, full: true },
  { y: 22, full: false },
  { y: 44, full: false },
];
const BOARDS = [
  { lift: 22, left: 53, width: 18, tilt: -1.2 },
  { lift: 22, left: 66, width: 22, tilt: 0.8 },
  { lift: 22, left: 79, width: 16, tilt: -0.6 },
  { lift: 44, left: 56, width: 20, tilt: 1.1 },
  { lift: 44, left: 72, width: 24, tilt: -0.9 },
  { lift: 44, left: 88, width: 14, tilt: 0.7 },
];
const BAYS = [
  [52, 22, 60, 44],
  [60, 44, 68, 22],
  [84, 22, 92, 44],
  [92, 44, 97, 22],
];

function build() {
  holder.innerHTML = '';
  poles.length = ledgers.length = braces.length = boards.length = 0;
  POLE_X.forEach((x) => {
    const pole = document.createElement('div');
    pole.className = 'pole';
    pole.style.left = `${x}%`;
    holder.appendChild(pole);
    poles.push(pole);
  });
  LEDGERS.forEach(({ y, full }) => {
    const ledger = document.createElement('div');
    ledger.className = 'ledger';
    ledger.style.top = `${y}%`;
    ledger.style.left = full ? '0%' : '48%';
    ledger.style.width = full ? '100%' : '52%';
    holder.appendChild(ledger);
    ledgers.push(ledger);
  });
  BOARDS.forEach(({ lift, left, width, tilt }) => {
    const board = document.createElement('div');
    board.className = 'board';
    board.style.top = `calc(${lift}% + 7px)`;
    board.style.left = `${left}%`;
    board.style.width = `${width}%`;
    holder.appendChild(board);
    gsap.set(board, { rotation: tilt });
    boards.push(board);
  });
  BAYS.forEach(([x1, y1, x2, y2]) => {
    const px = (v) => (holder.clientWidth * v) / 100;
    const py = (v) => (holder.clientHeight * v) / 100;
    const dx = px(x2) - px(x1);
    const dy = py(y2) - py(y1);
    const brace = document.createElement('div');
    brace.className = 'brace';
    brace.style.left = `${px(x1)}px`;
    brace.style.top = `${py(y1)}px`;
    brace.style.width = `${Math.hypot(dx, dy)}px`;
    holder.appendChild(brace);
    gsap.set(brace, { rotation: (Math.atan2(dy, dx) * 180) / Math.PI, transformOrigin: '0 50%' });
    braces.push(brace);
  });
}

build();
window.addEventListener('resize', () => {
  build();
  gsap.set([...poles, ...ledgers, ...braces, ...boards], { clearProps: 'scale,scaleX,scaleY,opacity,y' });
});

let swapped = false;
let tl = null;

function play() {
  const from = swapped ? viewB : viewA;
  const to = swapped ? viewA : viewB;
  swapped = !swapped;
  if (tl) tl.kill();

  tl = gsap.timeline();

  // Erect: poles snap up, ledgers run, braces close bays, boards drop onto the lifts.
  poles.forEach((pole, i) => {
    tl.fromTo(pole,
      { scaleY: 0, transformOrigin: '50% 0%' },
      { scaleY: 1, duration: 0.2, ease: 'back.out(1.6)' },
      i * ERECT_STAGGER);
  });
  tl.fromTo(ledgers[0], { scaleX: 0, transformOrigin: '0 50%' }, { scaleX: 1, duration: 0.24, ease: 'power3.out' }, 0.16)
    .fromTo(ledgers[1], { scaleX: 0, transformOrigin: '100% 50%' }, { scaleX: 1, duration: 0.24, ease: 'power3.out' }, 0.2)
    .fromTo(braces, { scaleX: 0 }, { scaleX: 1, duration: 0.18, ease: 'power3.out', stagger: 0.03 }, 0.24);
  boards.forEach((board, i) => {
    tl.fromTo(board,
      { y: -46, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.28, ease: 'back.out(1.3)' },
      0.24 + i * 0.03);
  });

  // The swap: the old view leaves completely before the new one arrives, so no copy ever
  // ghosts through another's. The finished lattice stands holding the new view.
  tl.to(from, { autoAlpha: 0, y: -14, duration: 0.25, ease: 'power2.in' }, SWAP_OUT_AT)
    .fromTo(to, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.3, ease: 'power2.out' }, SWAP_IN_AT);

  // Dismantle: boards lift away, braces fold, ledgers retract, poles drop out one by one.
  tl.to(boards, { y: -60, opacity: 0, duration: 0.18, ease: 'power2.in', stagger: 0.02 }, DISMANTLE_AT)
    .to(braces, { scaleX: 0, duration: 0.16, ease: 'power3.in', stagger: 0.02 }, DISMANTLE_AT + 0.04)
    .to(ledgers[0], { scaleX: 0, transformOrigin: '0 50%', duration: 0.15, ease: 'power3.in' }, DISMANTLE_AT + 0.08)
    .to(ledgers[1], { scaleX: 0, transformOrigin: '0 50%', duration: 0.15, ease: 'power3.in' }, DISMANTLE_AT + 0.11)
    .to(ledgers[2], { scaleX: 0, transformOrigin: '100% 50%', duration: 0.15, ease: 'power3.in' }, DISMANTLE_AT + 0.14);
  [...poles].reverse().forEach((pole, i) => {
    tl.to(pole, { scaleY: 0, transformOrigin: '50% 100%', duration: 0.16, ease: 'power3.in' }, DISMANTLE_AT + 0.06 + i * 0.015);
  });
}

document.querySelectorAll('.play').forEach((button) => button.addEventListener('click', play));
