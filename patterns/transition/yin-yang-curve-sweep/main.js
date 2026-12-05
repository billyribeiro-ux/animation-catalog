/**
 * Yin-yang curve sweep. The frame splits along a thick, point-symmetric S-curve through the
 * centre of the viewport: the incoming poster is clipped to one side of the curve, and the
 * whole curve rotates 180 degrees around its waist — the two states swapping places like an
 * op-graphic yin-yang — before the curve is pushed off the sheet and the new side owns the
 * screen. The seam is stroked with a hairline highlight while it moves. The curve is one
 * cubic; its path string is rebuilt every frame from the sweep state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROT_TIME = 0.68;     // seconds for the 180-degree turn around the waist
const PUSH_AT = 0.75;      // seconds in, when the seam starts sliding off the sheet
const PUSH_TIME = 0.6;     // seconds the slide-off takes
const PUSH_OVER = 1.45;    // slide distance in viewport widths (curve must clear the edge)
const BIG = 6000;          // how far the blade's far corners sit beyond the viewport
const BULGE = 0.34;        // S bulge, in viewport widths
const REACH = 0.62;        // curve endpoints distance from the waist, in viewport heights
// ---------------------------------------------------------------------------------------------

const posters = [...document.querySelectorAll('[data-poster]')];
const dim = document.querySelector('[data-dim]');
const seamGroup = document.querySelector('[data-seam-group]');
const seamSoft = document.querySelector('[data-seam-soft]');
const seamLine = document.querySelector('[data-seam-line]');

const f = (n) => n.toFixed(1);

// The S is point-symmetric about the viewport centre, so a half-turn maps it onto itself and
// swaps its two sides — the yin-yang trick. The blade region is the curve closed by two far
// corners that always sit on the blade's own rotating interior side (they never slide), and
// the slide-off retreats along the interior's own direction, so the blade swallows the whole
// viewport and the incoming poster ends alone on screen.
function pathFor(rot, push, closed) {
  const W = window.innerWidth;
  const H = window.innerHeight;
  const cx = W / 2;
  const cy = H / 2;
  const K = H * REACH;
  const A = W * BULGE;
  const th = (rot * Math.PI) / 180;
  const cos = Math.cos(th);
  const sin = Math.sin(th);
  const tx = -push * cos;
  const ty = -push * sin;
  const map = (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    return [cx + tx + dx * cos - dy * sin, cy + ty + dx * sin + dy * cos];
  };
  const [x0, y0] = map(cx, cy - K);
  const [x1, y1] = map(cx + A, cy - K * 0.55);
  const [x2, y2] = map(cx - A, cy + K * 0.55);
  const [x3, y3] = map(cx, cy + K);
  const curve =
    `M${f(x0)},${f(y0)} C${f(x1)},${f(y1)} ${f(x2)},${f(y2)} ${f(x3)},${f(y3)}`;
  if (!closed) return curve;
  const px = -sin;
  const py = cos;
  const cax = cx + BIG * cos + BIG * px;
  const cay = cy + BIG * sin + BIG * py;
  const cbx = cx + BIG * cos - BIG * px;
  const cby = cy + BIG * sin - BIG * py;
  return `${curve} L${f(cax)},${f(cay)} L${f(cbx)},${f(cby)} Z`;
}

const sweep = { rot: 0, push: 0 };
let incoming = null;
let tl = null;

function apply() {
  incoming.style.clipPath = `path('${pathFor(sweep.rot, sweep.push, true)}')`;
  const seam = pathFor(sweep.rot, sweep.push, false);
  seamSoft.setAttribute('d', seam);
  seamLine.setAttribute('d', seam);
}

function play() {
  const outgoing = posters.find((p) => p !== incoming);
  incoming = posters.find((p) => p !== outgoing);
  incoming.style.visibility = 'visible';
  incoming.style.zIndex = 3;
  outgoing.style.zIndex = 1;
  outgoing.style.clipPath = 'none';
  sweep.rot = 0;
  sweep.push = 0;
  gsap.set(dim, { opacity: 0 });
  gsap.set(seamGroup, { opacity: 1 });
  apply();

  if (tl) tl.kill();
  tl = gsap.timeline({ onUpdate: apply });
  tl.to(sweep, { rot: 180, duration: ROT_TIME, ease: 'power3.inOut' }, 0)
    .to(dim, { opacity: 0.28, duration: 0.55, ease: 'power1.inOut' }, 0.05)
    .to(sweep, { push: () => window.innerWidth * PUSH_OVER, duration: PUSH_TIME, ease: 'power2.in' }, PUSH_AT)
    .to(seamGroup, { opacity: 0, duration: 0.16, ease: 'power2.out' }, PUSH_AT + PUSH_TIME - 0.17)
    .to(dim, { opacity: 0, duration: 0.2, ease: 'power2.out' }, PUSH_AT + PUSH_TIME - 0.19);
}

document.querySelectorAll('.play').forEach((button) => button.addEventListener('click', play));
