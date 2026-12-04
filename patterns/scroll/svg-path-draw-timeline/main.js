/**
 * Spine path draw timeline. A winding vertical SVG spine draws itself down the page in
 * lockstep with scroll: the path's stroke-dashoffset is scrubbed from full length to zero,
 * and each chapter node switches on at the moment the drawn line passes it. The path is
 * generated from the track's pixel size, so line, nodes and chapter cards always line up,
 * and everything is rebuilt on resize.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7;       // seconds the line lags behind the scroll
const CENTER = 0.24;     // horizontal centre of the spine, as a fraction of track width
const AMPLITUDE = 0.15;  // how far the spine winds, as a fraction of track width
const TURNS = 2.2;       // how many half-waves the spine makes down the page
const STEPS = 160;       // samples along the spine
// -----------------------------------------------------------------------------------------------

const track = document.querySelector('[data-track]');
const svg = document.querySelector('[data-spine]');
const line = document.querySelector('[data-line]');
const chapters = [...track.querySelectorAll('.chapter')];
const nodes = [...track.querySelectorAll('.node')];

let length = 0;
let nodeFracs = [];
let progress = 0;
let draw = null;

function build() {
  const W = track.clientWidth;
  const H = track.clientHeight;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  const pts = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS;
    pts.push([W * (CENTER + Math.sin(t * Math.PI * TURNS) * AMPLITUDE), t * H]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    d += ` L ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
  }
  line.setAttribute('d', d);
  length = line.getTotalLength();

  // Arc length walked up to each chapter's height, as a fraction of the whole line.
  nodeFracs = chapters.map((chapter, index) => {
    const f = (index + 0.5) / chapters.length;
    const y = f * H;
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (pts[i][1] >= y) break;
    }
    return acc / length;
  });

  chapters.forEach((chapter, index) => {
    const f = (index + 0.5) / chapters.length;
    const pt = pts[Math.round(f * STEPS)];
    chapter.style.top = `${f * 100}%`;
    chapter.style.left = `${Math.round(pt[0] + 60)}px`;
    nodes[index].setAttribute('transform', `translate(${pt[0].toFixed(1)} ${pt[1].toFixed(1)})`);
  });

  gsap.set(line, { strokeDasharray: length, strokeDashoffset: length * (1 - progress) });
}

function apply() {
  nodes.forEach((node, i) => {
    const on = progress >= nodeFracs[i] - 0.02;
    node.classList.toggle('on', on);
    chapters[i].classList.toggle('on', on);
  });
}

function makeDraw() {
  return gsap.to(line, {
    strokeDashoffset: 0,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'top 72%',
      end: 'bottom 72%',
      scrub: SCRUB,
      onUpdate(self) {
        progress = self.progress;
        apply();
      },
    },
  });
}

build();
draw = makeDraw();
progress = draw.scrollTrigger.progress;
apply();

let resizeTimer = 0;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    draw.scrollTrigger.kill();
    draw.kill();
    build();
    draw = makeDraw();
    progress = draw.scrollTrigger.progress;
    apply();
  }, 160);
});
