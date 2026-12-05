/**
 * Tri-state checkbox cycle.
 *
 * Each click walks the box through indeterminate (dash), checked and empty. Between the first
 * two states the dash does not swap for a checkmark — its three points bend and stretch until
 * they land as the drawn check, while the box fills, a ring pings and the state chip rolls to
 * its new label. Leaving the checked or dash state draws the stroke back out.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MORPH = { duration: 2.6, ease: 'power1.inOut' }; // dash-to-check point morph
const BOX_TIME = 0.45; // seconds the box fill and border take
const DRAW_TIME = 0.5; // seconds the dash or check takes to draw in or out
const PING = { duration: 0.9, ease: 'power2.out' }; // ring pulse on a morph
const CHIP_TIME = 0.5; // seconds the state chip roll takes
const DASH_PTS = [8, 14, 14, 14, 20, 14];
const CHECK_PTS = [7.5, 14.5, 12, 19, 20.5, 9.5];
// ---------------------------------------------------------------------------------------------

const tri = document.querySelector('[data-tri]');
const path = document.querySelector('[data-path]');
const ping = document.querySelector('[data-ping]');
const chip = document.querySelector('[data-chip]');
const lines = [...document.querySelectorAll('[data-line]')];

const len = path.getTotalLength();
path.style.strokeDasharray = String(len);
path.style.strokeDashoffset = String(0);

const STYLE = {
  empty: {
    label: 'Off',
    chipBg: 'rgba(32, 26, 16, 0.06)',
    chipFg: '#6e6552',
    boxBg: 'rgba(32, 26, 16, 0)',
    boxBorder: 'rgba(32, 26, 16, 0.22)',
    stroke: 'rgba(32, 26, 16, 0)',
  },
  dash: {
    label: 'Mentions only',
    chipBg: 'rgba(109, 90, 224, 0.12)',
    chipFg: '#5442c8',
    boxBg: 'rgba(109, 90, 224, 0.14)',
    boxBorder: '#6d5ae0',
    stroke: '#6d5ae0',
  },
  check: {
    label: 'Everything',
    chipBg: '#6d5ae0',
    chipFg: '#fdfaf3',
    boxBg: '#6d5ae0',
    boxBorder: '#6d5ae0',
    stroke: '#fdfaf3',
  },
};

const ORDER = ['dash', 'check', 'empty'];
let idx = 0;

const setPath = (pts) => {
  path.setAttribute('d', 'M' + pts[0] + ' ' + pts[1] + ' L' + pts[2] + ' ' + pts[3] + ' L' + pts[4] + ' ' + pts[5]);
};

let cur = DASH_PTS.slice();
let morphObj = null;

const morphTween = (toPts, duration, ease) => {
  const from = cur.slice();
  if (morphObj) gsap.killTweensOf(morphObj);
  morphObj = { t: 0 };
  gsap.to(morphObj, {
    t: 1,
    duration,
    ease,
    onUpdate: () => {
      const t = morphObj.t;
      cur = from.map((v, i) => v + (toPts[i] - v) * t);
      setPath(cur);
    },
  });
};

let activeLine = 0;
const swapChip = (style) => {
  const show = lines[activeLine ^ 1];
  const hide = lines[activeLine];
  activeLine ^= 1;
  show.textContent = style.label;
  gsap.set(show, { yPercent: 110, visibility: 'visible', opacity: 1 });
  gsap.to(show, { yPercent: 0, duration: CHIP_TIME, ease: 'power3.out' });
  gsap.to(hide, { yPercent: -110, opacity: 0, duration: CHIP_TIME, ease: 'power3.in' });
  gsap.to(chip, { backgroundColor: style.chipBg, color: style.chipFg, duration: BOX_TIME, ease: 'power2.out' });
};

const applyStyle = (style, duration = BOX_TIME) => {
  gsap.to(tri, { backgroundColor: style.boxBg, borderColor: style.boxBorder, duration, ease: 'power1.inOut' });
  gsap.to(path, { stroke: style.stroke, duration, ease: 'power1.inOut' });
};

const pingRing = (delay = 0) => {
  gsap.fromTo(ping, { scale: 1, opacity: 0.55 }, { scale: 1.45, opacity: 0, duration: PING.duration, delay, ease: PING.ease });
};

const transition = (from, to) => {
  const target = STYLE[to];
  const wasEmpty = from === 'empty';
  const toEmpty = to === 'empty';
  if (toEmpty) {
    applyStyle(target, BOX_TIME);
    swapChip(target);
    gsap.to(path, { strokeDashoffset: len, duration: DRAW_TIME, ease: 'power2.in' });
  } else if (wasEmpty) {
    applyStyle(target, BOX_TIME);
    swapChip(target);
    cur = (to === 'check' ? CHECK_PTS : DASH_PTS).slice();
    setPath(cur);
    gsap.to(path, { strokeDashoffset: 0, duration: DRAW_TIME, ease: 'power2.out' });
  } else {
    // The morph: box fill, stroke colour, chip roll and two ring pings all travel with the
    // bending path, so the state change unfolds over the same two and a half seconds.
    applyStyle(target, MORPH.duration);
    morphTween(to === 'check' ? CHECK_PTS : DASH_PTS, MORPH.duration, MORPH.ease);
    gsap.delayedCall(MORPH.duration * 0.45, () => swapChip(target));
    pingRing(0.05);
    pingRing(MORPH.duration * 0.42);
  }
};

tri.addEventListener('click', () => {
  const from = ORDER[idx];
  idx = (idx + 1) % ORDER.length;
  transition(from, ORDER[idx]);
});

// Seat the initial indeterminate state: box tint, accent stroke, chip label.
gsap.set(tri, { backgroundColor: STYLE.dash.boxBg, borderColor: STYLE.dash.boxBorder });
setPath(DASH_PTS);
