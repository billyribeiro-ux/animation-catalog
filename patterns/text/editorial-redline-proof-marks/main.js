/**
 * Red-line proof marks: hand-wobbled SVG circles, underlines and a strike are measured from the
 * headline's own words, then drawn one per beat with a stroke-dash wipe, signed with a squeezed
 * "stet", held, and faded before the pass loops. One master timeline repeats forever.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STEP = 0.8; // seconds between the start of successive marks
const DRAW = 1.05; // seconds one mark takes to draw
const HOLD = 1.9; // seconds the finished pass stays on the page
const FADE = 0.7; // seconds the pass takes to fade out
const REST = 1.3; // seconds of blank headline before the pass restarts
const INK = '#bf2f1d';
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const svg = document.querySelector('[data-marks]');
const stet = document.querySelector('[data-stet]');
const targets = [...stage.querySelectorAll('[data-mark]')];

let timeline = null;
let resizeTimer = 0;

function wobbleEllipse(cx, cy, rx, ry, seed) {
  const loops = 1.85;
  const steps = 56;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * loops * Math.PI * 2 - Math.PI / 2;
    const jitter = 1 + 0.05 * Math.sin(t * 2.7 + seed) + 0.04 * Math.sin(t * 6.3 + seed * 2.1);
    const x = cx + Math.cos(t) * rx * jitter;
    const y = cy + Math.sin(t) * ry * jitter;
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return d;
}

function wavyLine(x0, x1, y, waves, amp, seed) {
  const steps = waves * 8;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = x0 + (x1 - x0) * t;
    const yj = y + Math.sin(t * Math.PI * 2 * waves + seed) * amp + Math.sin(t * 17.3 + seed) * 0.7;
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + yj.toFixed(1);
  }
  return d;
}

function build() {
  if (timeline) timeline.kill();
  svg.replaceChildren();
  svg.setAttribute('viewBox', `0 0 ${stage.offsetWidth} ${stage.offsetHeight}`);
  const box = stage.getBoundingClientRect();

  const paths = targets.map((el, i) => {
    const rect = el.getBoundingClientRect();
    const x = rect.left - box.left;
    const y = rect.top - box.top;
    const kind = el.dataset.mark;
    let d;
    if (kind === 'circle') {
      d = wobbleEllipse(
        x + rect.width / 2,
        y + rect.height / 2,
        rect.width / 2 + 13,
        rect.height / 2 + 9,
        i * 2.4 + 1
      );
    } else if (kind === 'underline') {
      d = wavyLine(x - 3, x + rect.width + 3, y + rect.height + 2, 3, 2.1, i);
    } else {
      const mid = y + rect.height * 0.52;
      d =
        wavyLine(x - 5, x + rect.width + 5, mid, 2, 1.6, i) +
        ' ' +
        wavyLine(x - 4, x + rect.width + 4, mid + 4.5, 2, 1.3, i + 3);
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', INK);
    path.setAttribute('stroke-width', kind === 'underline' ? '3.2' : '3.4');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('opacity', '0.92');
    svg.appendChild(path);
    const len = path.getTotalLength();
    path.setAttribute('stroke-dasharray', String(len));
    path.setAttribute('stroke-dashoffset', String(len));
    return path;
  });

  const strike = targets.find((el) => el.dataset.mark === 'strike');
  if (strike) {
    const rect = strike.getBoundingClientRect();
    stet.style.left = `${rect.right - box.left + 14}px`;
    stet.style.top = `${rect.top - box.top - 10}px`;
  }

  const total = (paths.length - 1) * STEP + DRAW;
  timeline = gsap.timeline({ repeat: -1, repeatDelay: REST });
  timeline.set(paths, { opacity: 1 }, 0);
  timeline.set(stet, { autoAlpha: 0, y: 6 }, 0);
  paths.forEach((path, i) => {
    const len = Number(path.getAttribute('stroke-dasharray'));
    timeline.fromTo(
      path,
      { strokeDashoffset: len },
      { strokeDashoffset: 0, duration: DRAW, ease: 'power1.inOut' },
      i * STEP
    );
  });
  timeline.to(stet, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, total - 0.15);
  timeline.to([...paths, stet], { opacity: 0, duration: FADE, ease: 'power2.in' }, total + HOLD);
}

function scheduleRebuild() {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(build, 220);
}

document.fonts.ready.then(build);
window.addEventListener('resize', scheduleRebuild);
