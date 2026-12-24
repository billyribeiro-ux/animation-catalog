import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const MIN_ANGLE = -135;
const MAX_ANGLE = 135;
const CX = 200;
const CY = 200;
const TICK_INNER = 148;
const ARC_R = 138;

const knob = document.getElementById('knob');
const photo = document.getElementById('photo');
const grainFine = document.getElementById('grainFine');
const grainCoarse = document.getElementById('grainCoarse');
const vignette = document.getElementById('vignette');

const angleVal = document.getElementById('angleVal');
const isoVal = document.getElementById('isoVal');
const grainVal = document.getElementById('grainVal');
const contrastVal = document.getElementById('contrastVal');
const vignetteVal = document.getElementById('vignetteVal');
const grainBar = document.getElementById('grainBar');
const contrastBar = document.getElementById('contrastBar');
const vignetteBar = document.getElementById('vignetteBar');
const photoStatus = document.getElementById('photoStatus');

const scaleTicks = document.getElementById('scaleTicks');
const scaleLabels = document.getElementById('scaleLabels');
const arcTrack = document.getElementById('arcTrack');
const arcFill = document.getElementById('arcFill');

const SVG_NS = 'http://www.w3.org/2000/svg';

function polar(r, deg) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CX + Math.cos(rad) * r, y: CY + Math.sin(rad) * r };
}

function arcPath(r, startDeg, endDeg) {
  const s = polar(r, startDeg);
  const e = polar(r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

// Build machined silver scale ticks & labels around the 270-degree sweep
arcTrack.setAttribute('d', arcPath(ARC_R, MIN_ANGLE, MAX_ANGLE));
const TOTAL_TICKS = 40;
for (let i = 0; i <= TOTAL_TICKS; i++) {
  const f = i / TOTAL_TICKS;
  const deg = MIN_ANGLE + f * (MAX_ANGLE - MIN_ANGLE);
  const isMajor = i % 10 === 0;
  const isMid = i % 5 === 0 && !isMajor;
  const len = isMajor ? 18 : isMid ? 12 : 7;
  const p1 = polar(TICK_INNER, deg);
  const p2 = polar(TICK_INNER + len, deg);

  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', p1.x.toFixed(2));
  line.setAttribute('y1', p1.y.toFixed(2));
  line.setAttribute('x2', p2.x.toFixed(2));
  line.setAttribute('y2', p2.y.toFixed(2));
  line.setAttribute('stroke', isMajor ? '#eef0f3' : '#969ca6');
  line.setAttribute('stroke-width', isMajor ? '2.4' : isMid ? '1.6' : '1');
  line.setAttribute('stroke-linecap', 'round');
  scaleTicks.appendChild(line);

  if (isMajor) {
    const lp = polar(TICK_INNER + 35, deg);
    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('x', lp.x.toFixed(2));
    label.setAttribute('y', lp.y.toFixed(2));
    label.textContent = String(Math.round(f * 100));
    scaleLabels.appendChild(label);
  }
}

// Pre-render crisp deterministic monochrome film grain tiles once (no per-frame allocation)
function seedRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function paintGrain(canvas, strength, seed, clump = 1) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const rand = seedRandom(seed);

  for (let y = 0; y < h; y += clump) {
    for (let x = 0; x < w; x += clump) {
      const n = (rand() + rand() - 1) * strength;
      const v = Math.max(0, Math.min(255, Math.round(128 + n * 127)));
      for (let dy = 0; dy < clump && y + dy < h; dy++) {
        for (let dx = 0; dx < clump && x + dx < w; dx++) {
          const idx = ((y + dy) * w + (x + dx)) * 4;
          d[idx] = v;
          d[idx + 1] = v;
          d[idx + 2] = v;
          d[idx + 3] = 255;
        }
      }
    }
  }
  ctx.putImageData(img, 0, 0);
}

paintGrain(grainFine, 1.35, 1984, 1);
paintGrain(grainCoarse, 1.9, 2026, 2);

const proxy = { p: 0 };

function applyState() {
  const p = Math.max(0, Math.min(1, proxy.p));
  const angle = MIN_ANGLE + p * (MAX_ANGLE - MIN_ANGLE);
  const grainPct = Math.round(p * 100);
  const contrast = 1 + p * 0.92;
  const brightness = 1 - p * 0.16;
  const saturate = 1 + p * 0.14 - p * p * 0.34;
  const vigAlpha = Math.pow(p, 0.85) * 0.96;
  const iso = Math.round(100 * Math.pow(64, p) / 10) * 10;
  const ev = (p * 3.0).toFixed(1);

  knob.style.transform = `rotate(${angle.toFixed(2)}deg)`;

  if (p < 0.004) {
    arcFill.setAttribute('d', '');
  } else {
    arcFill.setAttribute('d', arcPath(ARC_R, MIN_ANGLE, angle));
  }

  photo.style.filter = `contrast(${contrast.toFixed(3)}) brightness(${brightness.toFixed(3)}) saturate(${saturate.toFixed(3)})`;
  photo.style.transform = `scale(${(1.02 + p * 0.05).toFixed(4)})`;

  grainFine.style.opacity = (Math.min(1, p * 1.15) * 0.88).toFixed(3);
  grainCoarse.style.opacity = (Math.max(0, (p - 0.18) / 0.82) * 0.92).toFixed(3);
  vignette.style.opacity = vigAlpha.toFixed(3);

  const sign = angle > 0.05 ? '+' : '';
  angleVal.textContent = `${sign}${angle.toFixed(0)}°`;

  let grade = 'Clean';
  if (p >= 0.72) grade = 'Coarse';
  else if (p >= 0.34) grade = 'Pushed';
  isoVal.textContent = `ISO ${iso} · ${grade}`;

  grainVal.textContent = `${grainPct}%`;
  contrastVal.textContent = `${contrast.toFixed(2)}×`;
  vignetteVal.textContent = `${Math.round(vigAlpha * 100)}%`;

  grainBar.style.transform = `scaleX(${p.toFixed(3)})`;
  contrastBar.style.transform = `scaleX(${((contrast - 1) / 0.92).toFixed(3)})`;
  vignetteBar.style.transform = `scaleX(${(vigAlpha / 0.96).toFixed(3)})`;

  photoStatus.textContent = `+${ev} EV · ${grade}`;
}

applyState();

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
gsap.to(proxy, {
  p: 1,
  ease: 'none',
  onUpdate: applyState,
  scrollTrigger: {
    trigger: '.track',
    start: 'top top',
    end: 'bottom bottom',
    scrub: reduced ? true : 0.6,
  },
});

window.addEventListener('resize', () => ScrollTrigger.refresh());
