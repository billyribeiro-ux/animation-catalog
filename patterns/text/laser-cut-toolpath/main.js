/**
 * Laser cut toolpath. A laser head traces the letter contours of a word on a dark sheet:
 * scroll drives the toolpath, the kerf glows white-hot at the head and cools to ember behind
 * it, smoke curls off the fresh cuts, and on the last pass the cut word drops free of the
 * sheet onto the parts tray, leaving a burnt word-shaped hole.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1; // seconds the cut lags behind the scroll
const CUT0 = 0.05; // timeline position where tracing starts
const CUT1 = 0.68; // timeline position where tracing ends
const COOL_AT = 0.68; // timeline position where the kerf cools to ember
const DROP_AT = 0.85; // timeline position where the part releases
const HOT_FRACTION = 0.22; // length of the white-hot segment, share of the letter path
const TRAVEL_RATE = 0.6; // head rapids between letters, relative to cut speed
const DROP = 114; // user units the cut word falls onto the tray
// ---------------------------------------------------------------------------------------------

const svg = document.querySelector('svg');
const head = svg.querySelector('[data-head]');
const smokeHost = svg.querySelector('[data-smoke]');
const kerfGroup = svg.querySelector('[data-kerf]');
const hotGroup = svg.querySelector('[data-hot]');
const burnGroup = svg.querySelector('[data-burn]');
const plate = svg.querySelector('[data-plate]');
const status = document.querySelector('[data-status]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const kerfPaths = [...svg.querySelectorAll('[data-kerf] path')];
const hotPaths = [...svg.querySelectorAll('[data-hot] path')];

// Cut sequence: each letter path, with rapid head moves between letters.
const seq = [];
let totalLen = 0;
kerfPaths.forEach((path, i) => {
  const len = path.getTotalLength();
  const start = path.getPointAtLength(0);
  const end = path.getPointAtLength(len);
  if (i > 0) {
    const prevEnd = seq[seq.length - 1].end;
    const moveLen = Math.hypot(start.x - prevEnd.x, start.y - prevEnd.y) * TRAVEL_RATE;
    seq.push({ kind: 'move', from: prevEnd, to: start, len: moveLen, end: start });
    totalLen += moveLen;
  }
  const seg = { kind: 'cut', path, hot: hotPaths[i], len, end, t0: totalLen };
  path.style.strokeDasharray = `${len}`;
  path.style.strokeDashoffset = `${len}`;
  hotPaths[i].style.strokeDasharray = `${len * HOT_FRACTION} ${len}`;
  hotPaths[i].style.strokeDashoffset = `${len * HOT_FRACTION}`;
  seq.push(seg);
  totalLen += len;
});
const cutSegs = seq.filter((s) => s.kind === 'cut');

function pointAtDist(dist) {
  for (const seg of seq) {
    if (dist <= seg.t0 + seg.len) {
      const local = Math.max(0, dist - seg.t0);
      if (seg.kind === 'move') {
        const f = seg.len ? local / seg.len : 1;
        return { x: seg.from.x + (seg.to.x - seg.from.x) * f, y: seg.from.y + (seg.to.y - seg.from.y) * f };
      }
      return seg.path.getPointAtLength(Math.min(seg.len, local));
    }
  }
  return seq[seq.length - 1].end;
}

// Smoke puffs anchored along the toolpath; each lights up once the head has passed it.
const puffs = [];
for (let i = 0; i < 12; i++) {
  const f = (i + 0.5) / 12;
  const pt = pointAtDist(f * totalLen);
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  el.setAttribute('cx', pt.x.toFixed(1));
  el.setAttribute('cy', (pt.y - 4).toFixed(1));
  el.setAttribute('r', String(12 + (i % 3) * 4));
  el.setAttribute('fill', 'url(#smokeGrad)');
  el.setAttribute('class', 'puff');
  smokeHost.appendChild(el);
  puffs.push({ el, f });
}

let tl = null;

function draw() {
  if (!tl) return;
  const pr = tl.progress();
  const cutP = gsap.utils.clamp(0, 1, (pr - CUT0) / (CUT1 - CUT0));
  const dist = cutP * totalLen;
  cutSegs.forEach((seg) => {
    const local = gsap.utils.clamp(0, seg.len, dist - seg.t0);
    seg.path.style.strokeDashoffset = `${Math.max(0, seg.len - local)}`;
    const active = local > 0 && local < seg.len && cutP > 0 && cutP < 1;
    seg.hot.style.strokeDashoffset = `${seg.len * HOT_FRACTION - local}`;
    seg.hot.style.opacity = active ? '1' : '0';
  });
  const pt = pointAtDist(Math.min(dist, totalLen));
  head.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
  const cutting = pr > CUT0 && pr < COOL_AT;
  puffs.forEach((p) => {
    p.el.classList.toggle('on', cutting && cutP > p.f);
  });
  status.textContent =
    pr <= CUT0 ? 'POSITIONING'
    : pr < CUT1 ? `TRACING · ${String(Math.round(cutP * 100)).padStart(3, '0')}%`
    : pr < DROP_AT ? 'KERF COOLING'
    : pr < 0.97 ? 'RELEASING PART'
    : 'PART RELEASED';
}

if (reduced) {
  cutSegs.forEach((seg) => {
    seg.path.style.strokeDashoffset = '0';
    seg.path.setAttribute('stroke', '#a34a16');
    seg.hot.style.opacity = '0';
  });
  kerfGroup.style.filter = 'drop-shadow(0 0 2px rgba(255, 120, 30, 0.35))';
  burnGroup.setAttribute('opacity', '0.5');
  head.style.opacity = '0';
  gsap.set(plate, { y: DROP, rotation: 2.3, transformOrigin: '50% 50%' });
  status.textContent = 'PART RELEASED';
} else {
  tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  tl.to(hotGroup, { opacity: 0, duration: 0.05 }, 0.63);
  tl.to(kerfPaths, { stroke: '#a34a16', duration: 0.08 }, COOL_AT);
  tl.to(kerfGroup, { filter: 'drop-shadow(0 0 2px rgba(255, 120, 30, 0.35))', duration: 0.08 }, COOL_AT);
  tl.to(burnGroup, { opacity: 0.5, duration: 0.08 }, COOL_AT);
  tl.to(head, { opacity: 0, duration: 0.05 }, 0.72);

  // Last pass: the part drops free of the sheet and settles on the tray.
  tl.to(plate, { stroke: '#4d5563', duration: 0.08 }, DROP_AT);
  tl.to(plate, { y: DROP - 16, rotation: 2.1, transformOrigin: '50% 50%', duration: 0.08, ease: 'power2.in' }, DROP_AT);
  tl.to(plate, { y: DROP, rotation: 2.3, duration: 0.07, ease: 'power1.out' }, 0.93);

  tl.eventCallback('onUpdate', draw);
  draw();
}
