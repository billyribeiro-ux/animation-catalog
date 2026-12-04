/**
 * Jigsaw assemble transition. The next page's artwork is cut into true jigsaw pieces
 * (complementary bezier tabs on every internal edge); on click the pieces drop in from
 * scattered positions above the page and snap together piece by piece, centre outward,
 * until the new page is complete and its caption card fades in.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COLS = 6;
const ROWS = 4;
const DROP_TIME = 0.95; // seconds for one piece to fly home
const STAGGER_SPREAD = 0.6; // extra seconds given to the centre-outward stagger
const TAB_SCALE = 0.24; // tab size relative to the smaller cell side
// ---------------------------------------------------------------------------------------------

const viewA = document.querySelector('.view-a');
const canvas = document.querySelector('#board');
const card = document.querySelector('.card');
const replay = document.querySelector('#replay');
const ctx = canvas.getContext('2d');
const img = new Image();
img.src = '/assets/abstract-02.jpg';

let W = 1;
let H = 1;
let cw = 0;
let ch = 0;
let tab = 0;
let pieces = [];
let landed = 0;
let active = false;
let raf = 0;
let last = 0;
let tweens = [];

// One edge of a piece, from (x0,y0) to (x1,y1). `bulge` is the signed offset multiplier
// along the traversal's left normal; `flip` mirrors the tab fractions when the shared
// canonical edge is traversed backwards, so neighbouring pieces interlock exactly.
function jigsawEdge(path, x0, y0, x1, y1, bulge, flip) {
  if (!bulge) {
    path.lineTo(x1, y1);
    return;
  }
  const dx = x1 - x0;
  const dy = y1 - y0;
  const L = Math.hypot(dx, dy) || 1;
  const ux = dx / L;
  const uy = dy / L;
  const px = -uy * bulge;
  const py = ux * bulge;
  const P = (f, o) => {
    const ff = flip ? 1 - f : f;
    return [x0 + ux * ff * L + px * o * tab, y0 + uy * ff * L + py * o * tab];
  };
  path.lineTo(...P(0.38, 0));
  path.bezierCurveTo(...P(0.46, 0.16), ...P(0.3, 0.3), ...P(0.5, 0.3));
  path.bezierCurveTo(...P(0.7, 0.3), ...P(0.54, 0.16), ...P(0.62, 0));
  path.lineTo(x1, y1);
}

let seed = 11;
const rng = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

function build() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W;
  canvas.height = H;
  cw = W / COLS;
  ch = H / ROWS;
  tab = Math.min(cw, ch) * TAB_SCALE;
  const edgesH = [];
  const edgesV = [];
  for (let r = 0; r < ROWS - 1; r++) edgesH.push(Array.from({ length: COLS }, () => (rng() < 0.5 ? 1 : -1)));
  for (let r = 0; r < ROWS; r++) edgesV.push(Array.from({ length: COLS - 1 }, () => (rng() < 0.5 ? 1 : -1)));

  pieces = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const path = new Path2D();
      path.moveTo(0, 0);
      if (r === 0) path.lineTo(cw, 0); else jigsawEdge(path, 0, 0, cw, 0, edgesH[r - 1][c], false);
      if (c === COLS - 1) path.lineTo(cw, ch); else jigsawEdge(path, cw, 0, cw, ch, -edgesV[r][c], false);
      if (r === ROWS - 1) path.lineTo(0, ch); else jigsawEdge(path, cw, ch, 0, ch, -edgesH[r][c], true);
      if (c === 0) path.lineTo(0, 0); else jigsawEdge(path, 0, ch, 0, 0, edgesV[r][c - 1], true);
      path.closePath();

      const hx = c * cw;
      const hy = r * ch;
      const cur = {
        x: hx + (rng() - 0.5) * W * 0.7,
        y: hy - H * (0.55 + rng() * 0.9),
        r: (rng() - 0.5) * 0.9,
        flash: 0,
      };
      pieces.push({ r, c, hx, hy, path, cur });
    }
  }
  ctx.clearRect(0, 0, W, H);
}

function draw(dt) {
  ctx.clearRect(0, 0, W, H);
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const ox = (W - img.naturalWidth * scale) / 2;
  const oy = (H - img.naturalHeight * scale) / 2;
  for (const piece of pieces) {
    const o = piece.cur;
    o.flash = Math.max(0, o.flash - dt * 2.4);
    ctx.save();
    ctx.translate(o.x + cw / 2, o.y + ch / 2);
    ctx.rotate(o.r);
    ctx.translate(-cw / 2, -ch / 2);
    ctx.clip(piece.path);
    ctx.drawImage(img, (piece.hx - ox) / scale, (piece.hy - oy) / scale, cw / scale, ch / scale, 0, 0, cw, ch);
    if (o.flash > 0) {
      ctx.globalAlpha = o.flash;
      ctx.strokeStyle = '#fff8ec';
      ctx.lineWidth = 3;
      ctx.stroke(piece.path);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = Math.min(0.35, (now - last) / 1000);
  last = now;
  draw(dt);
}

function play() {
  reset();
  active = true;
  landed = 0;
  last = performance.now();
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(frame);
  gsap.to(viewA, { autoAlpha: 0, duration: 0.5, ease: 'power1.in' });

  const cx = W / 2;
  const cy = H / 2;
  const maxDist = Math.hypot(cx, cy);
  tweens = pieces.map((piece) => {
    const delay = (Math.hypot(piece.hx + cw / 2 - cx, piece.hy + ch / 2 - cy) / maxDist) * STAGGER_SPREAD + rng() * 0.08;
    return gsap.to(piece.cur, {
      x: piece.hx,
      y: piece.hy,
      r: 0,
      duration: DROP_TIME,
      delay,
      ease: 'back.out(1.25)',
      onComplete() {
        piece.cur.flash = 0.9;
        landed++;
        if (landed === pieces.length) finish();
      },
    });
  });
}

function finish() {
  gsap.fromTo(
    card,
    { autoAlpha: 0, y: 26 },
    { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out', onStart: () => gsap.set(card, { visibility: 'visible' }) }
  );
  gsap.delayedCall(1.4, () => {
    active = false;
    cancelAnimationFrame(raf);
  });
}

function reset() {
  tweens.forEach((t) => t.kill());
  gsap.killTweensOf([viewA, card]);
  landed = 0;
  pieces.forEach((p) => {
    p.cur.flash = 0;
  });
  ctx.clearRect(0, 0, W, H);
  gsap.set(viewA, { autoAlpha: 1 });
  gsap.set(card, { autoAlpha: 0, y: 26, visibility: 'hidden' });
}

document.querySelector('#go').addEventListener('click', play);
replay.addEventListener('click', () => {
  reset();
  active = false;
  cancelAnimationFrame(raf);
});

window.addEventListener('resize', () => {
  reset();
  active = false;
  cancelAnimationFrame(raf);
  build();
});

function start() {
  build();
  gsap.set(card, { autoAlpha: 0, visibility: 'hidden' });
}
if (img.complete && img.naturalWidth) start();
else img.onload = start;
