/**
 * Tangram scatter flip. The page is a square dissected along the seven classic tangram seams.
 * On click the pieces tumble outward, each flipping face-over mid-flight — the front face
 * carries the old page's slice, the back face the new page's slice — then slam back into a
 * perfect square that shows the next view.
 */
import gsap from 'gsap';

// On a loaded gate, rAF gaps must not freeze the pass mid-scatter: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const OUT_TIME = 0.48; // seconds for the scatter
const BACK_AT = 0.52; // seconds in, when the slam back starts
const BACK_TIME = 0.44; // seconds for the slam back
const THROW_MIN = 0.18; // min throw: about a fifth of the viewport's short side
const THROW_MAX = 0.32; // max throw: about a third — the pieces stay large on stage
const TUMBLE = 100; // max extra rotation in degrees while flying
const LABELS_AT = 0.9; // seconds in, when the next page's copy arrives
// ---------------------------------------------------------------------------------------------

// Unit-square tangram dissection: two large triangles, one medium, two small, one square,
// one parallelogram. Coordinates are normalized, y pointing down.
const PIECES = [
  { pts: [[0, 0], [1, 0], [0.5, 0.5]] },
  { pts: [[0, 0], [0.5, 0.5], [0, 1]] },
  { pts: [[1, 0.5], [1, 1], [0.5, 1]] },
  { pts: [[1, 0], [1, 0.5], [0.75, 0.25]] },
  { pts: [[0.75, 0.25], [1, 0.5], [0.75, 0.75], [0.5, 0.5]] },
  { pts: [[0.25, 0.75], [0.5, 0.5], [0.75, 0.75]] },
  { pts: [[0, 1], [0.5, 1], [0.75, 0.75], [0.25, 0.75]] },
];
const FRONT_ART = '/assets/abstract-07.jpg';
// The back face is bright: mid-flight the flipped shards must read against the dark field.
const BACK_ART = '/assets/abstract-03.jpg';

const square = document.querySelector('[data-square]');
const copyA = document.querySelector('[data-copy="a"]');
const copyB = document.querySelector('[data-copy="b"]');

const pieces = PIECES.map((piece, index) => {
  const el = document.createElement('div');
  el.className = 'piece';
  const clip = `polygon(${piece.pts.map((p) => `${p[0] * 100}% ${p[1] * 100}%`).join(', ')})`;
  for (const art of [FRONT_ART, BACK_ART]) {
    const face = document.createElement('div');
    face.className = index === 0 && art === BACK_ART ? 'face face--back' : 'face';
    if (art === BACK_ART) face.classList.add('face--back');
    face.style.clipPath = clip;
    face.style.backgroundImage = `url(${art})`;
    el.appendChild(face);
  }
  square.appendChild(el);
  const cx = piece.pts.reduce((sum, p) => sum + p[0], 0) / piece.pts.length;
  const cy = piece.pts.reduce((sum, p) => sum + p[1], 0) / piece.pts.length;
  return { el, cx, cy };
});

let width = 1;
let height = 1;

function layout() {
  width = Math.hypot(window.innerWidth, window.innerHeight) * 1.04;
  height = width;
  square.style.width = width + 'px';
  square.style.height = height + 'px';
  gsap.set(square, { xPercent: -50, yPercent: -50 });
  pieces.forEach((piece) => {
    gsap.set(piece.el, { transformOrigin: `${piece.cx * width}px ${piece.cy * height}px` });
  });
}

layout();
window.addEventListener('resize', layout);

let running = false;
let showingB = false;
let flips = 0; // total quarter... half-turns applied; even = front (plate A) shows

function run() {
  if (running) return;
  running = true;
  flips += 1;
  const flipTo = flips * 180;
  const copyFrom = showingB ? copyB : copyA;
  const copyTo = showingB ? copyA : copyB;
  showingB = !showingB;

  const tl = gsap.timeline({ onComplete: () => (running = false) });

  // The current page's copy leaves first.
  tl.to(copyFrom, { autoAlpha: 0, y: -26, duration: 0.18, ease: 'power2.in' }, 0);

  // Pieces tumble outward along their seam directions, flipping face-over in flight.
  pieces.forEach((piece, index) => {
    let dx = piece.cx - 0.5;
    let dy = piece.cy - 0.5;
    let len = Math.hypot(dx, dy);
    if (len < 0.18) len = 0.18;
    // Throw relative to the viewport's short side so every piece stays inside the frame.
    const dist = Math.min(window.innerWidth, window.innerHeight) * gsap.utils.random(THROW_MIN, THROW_MAX);
    tl.to(
      piece.el,
      {
        x: (dx / len) * dist,
        y: (dy / len) * dist,
        rotation: gsap.utils.random(-TUMBLE, TUMBLE),
        rotationY: flipTo,
        duration: OUT_TIME,
        ease: 'power2.out',
      },
      0.02 + index * 0.012
    );
    // ...then slam back into the perfect square.
    tl.to(
      piece.el,
      { x: 0, y: 0, rotation: 0, duration: BACK_TIME, ease: 'power3.in' },
      BACK_AT + index * 0.008
    );
  });

  // A small landing shudder as the square closes.
  tl.fromTo(square, { scale: 1.016 }, { scale: 1, duration: 0.18, ease: 'power2.out', immediateRender: false }, BACK_AT + BACK_TIME - 0.04);

  // The next page's copy arrives on the settled square.
  tl.fromTo(
    copyTo,
    { autoAlpha: 0, y: 28 },
    { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out', immediateRender: false },
    LABELS_AT
  );
}

gsap.set(copyB, { autoAlpha: 0 });
document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));
