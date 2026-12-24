import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const SCRUB = 0.65;
const MAX_ANGLE_DEG = 66;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const NS = 'http://www.w3.org/2000/svg';
function el(tag, attrs = {}, parent = null) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  if (parent) parent.appendChild(n);
  return n;
}

// Deterministic pseudo-random helper so spines always compose identically
let seed = 4219;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
}

const PALETTE = [
  '#6e2226', // oxblood
  '#1f4735', // bottle green
  '#1b2d4a', // navy
  '#8b6327', // ochre
  '#4e253e', // plum
  '#38312b', // charcoal leather
  '#843525', // burnt sienna
  '#b5a282', // aged parchment
  '#264b54', // deep teal
];

const booksContainer = document.getElementById('booksContainer');
const shelfBottoms = [114, 226, 338, 450, 564];
const bays = [
  [28, 234],
  [260, 482],
  [508, 712],
];

// Populate all 5 shelves across 3 walnut bays with rich leather spines + gold tooling
shelfBottoms.forEach((baseY, rowIdx) => {
  bays.forEach(([xStart, xEnd], bayIdx) => {
    let x = xStart + 2;
    while (x < xEnd - 18) {
      // One subtle brass hourglass curio on shelf 2, bay 1
      if (rowIdx === 1 && bayIdx === 1 && x > 350 && x < 390) {
        el('rect', { x, y: baseY - 64, width: 32, height: 6, rx: 1, fill: '#d6a444' }, booksContainer);
        el('rect', { x, y: baseY - 6, width: 32, height: 6, rx: 1, fill: '#d6a444' }, booksContainer);
        el('polygon', { points: `${x + 5},${baseY - 58} ${x + 27},${baseY - 58} ${x + 16},${baseY - 32}`, fill: '#e8d9b8', opacity: 0.55 }, booksContainer);
        el('polygon', { points: `${x + 16},${baseY - 32} ${x + 27},${baseY - 6} ${x + 5},${baseY - 6}`, fill: '#d8a64e', opacity: 0.78 }, booksContainer);
        x += 40;
        continue;
      }

      const w = 13 + Math.round(rand() * 14);
      if (x + w > xEnd - 2) break;
      const h = 64 + Math.round(rand() * 26);
      const isTrigger = rowIdx === 2 && bayIdx === 2 && x > 560 && x < 600;
      const color = isTrigger ? '#a62626' : PALETTE[Math.floor(rand() * PALETTE.length)];
      const tilt = !isTrigger && rand() > 0.87 ? (rand() > 0.5 ? 7 : -6) : 0;

      const g = el('g', {}, booksContainer);
      if (tilt) {
        g.setAttribute('transform', `rotate(${tilt}, ${x + w / 2}, ${baseY})`);
      }

      const y = baseY - h - (isTrigger ? 4 : 0);
      el('rect', {
        x,
        y,
        width: w - 1,
        height: h + (isTrigger ? 4 : 0),
        rx: 1.5,
        fill: color,
        stroke: isTrigger ? '#ffdb8a' : '#160d08',
        'stroke-width': isTrigger ? 1.5 : 0.9,
      }, g);

      // Subtle vertical spine highlight
      el('rect', {
        x: x + 2,
        y: y + 1,
        width: 3,
        height: h - 2,
        fill: '#ffffff',
        opacity: 0.12,
      }, g);

      // Gold-tooled spine bands & title plate
      const bandColor = isTrigger ? '#ffeaad' : '#d6a444';
      el('rect', { x: x + 1, y: y + 12, width: w - 3, height: 2, fill: bandColor, opacity: 0.72 }, g);
      el('rect', { x: x + 1, y: y + h - 14, width: w - 3, height: 2, fill: bandColor, opacity: 0.72 }, g);
      if (w >= 17) {
        el('rect', { x: x + 3, y: y + 24, width: w - 7, height: 12, fill: bandColor, opacity: 0.25 }, g);
      }

      x += w + (tilt ? 5 : 1);
    }
  });
});

// Build golden dust motes floating inside the opening doorway gap
const dustLayer = document.getElementById('dustLayer');
const motes = [];
for (let i = 0; i < 48; i++) {
  const baseX = 160 + rand() * 520;
  const baseY = 80 + rand() * 470;
  const r = 1.1 + rand() * 2.8;
  const speedX = 16 + rand() * 48;
  const speedY = -12 - rand() * 34;
  const threshold = 0.08 + rand() * 0.45;
  const circle = el('circle', {
    cx: baseX.toFixed(1),
    cy: baseY.toFixed(1),
    r: r.toFixed(2),
    fill: rand() > 0.3 ? '#ffe6a3' : '#fff7dc',
    opacity: 0,
  }, dustLayer);
  motes.push({ circle, baseX, baseY, speedX, speedY, threshold, maxAlpha: 0.32 + rand() * 0.56 });
}

const bookcaseLeaf = document.getElementById('bookcaseLeaf');
const leafShade = document.getElementById('leafShade');
const passageBloom = document.getElementById('passageBloom');
const candlePools = document.getElementById('candlePools');
const floorSpill = document.getElementById('floorSpill');
const floorArc = document.getElementById('floorArc');
const floorArcHi = document.getElementById('floorArcHi');
const hingePlate = document.getElementById('hingePlate');
const hingeCallout = document.getElementById('hingeCallout');
const planLeaf = document.getElementById('planLeaf');
const planCone = document.getElementById('planCone');

const angleVal = document.getElementById('angleVal');
const gapVal = document.getElementById('gapVal');
const passageVal = document.getElementById('passageVal');
const stageLabel = document.getElementById('stageLabel');
const progressFill = document.getElementById('progressFill');

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function applyProgress(p) {
  const t = clamp01(p);
  const angle = t * MAX_ANGLE_DEG;

  // Swing entire bookcase smoothly around offset left pivot (12% 50%)
  bookcaseLeaf.style.transform = `rotateY(${angle.toFixed(2)}deg)`;
  leafShade.style.opacity = (t * 0.65).toFixed(3);

  // Passage illumination & warm bloom spilling out onto library floor
  const glowT = clamp01((t - 0.06) / 0.88);
  passageBloom.style.opacity = (glowT * 0.96).toFixed(3);
  candlePools.setAttribute('opacity', (0.35 + glowT * 0.65).toFixed(3));
  floorSpill.style.opacity = (clamp01((t - 0.08) / 0.78) * 0.96).toFixed(3);
  floorArc.setAttribute('opacity', (clamp01((t - 0.14) / 0.52) * 0.62).toFixed(3));
  floorArcHi.setAttribute('opacity', (clamp01((t - 0.22) / 0.52) * 0.78).toFixed(3));

  // Polished brass pivot hinge plate catches increasing warm specular gleam once door swings
  hingePlate.style.opacity = clamp01((t - 0.12) / 0.52).toFixed(3);
  hingeCallout.style.opacity = clamp01((t - 0.66) / 0.28).toFixed(3);

  // Sync top-down pivot plan schematic
  planLeaf.setAttribute('transform', `translate(80, 49) rotate(${(-angle).toFixed(1)})`);
  planCone.setAttribute('opacity', (glowT * 0.44).toFixed(3));

  // Dust motes emerge and drift diagonally through the new candle-lit gap
  motes.forEach((m) => {
    const localT = clamp01((t - m.threshold) / 0.55);
    const x = m.baseX + localT * m.speedX;
    const y = m.baseY + localT * m.speedY;
    m.circle.setAttribute('cx', x.toFixed(1));
    m.circle.setAttribute('cy', y.toFixed(1));
    m.circle.setAttribute('opacity', (localT * m.maxAlpha).toFixed(3));
  });

  // HUD readouts
  progressFill.style.transform = `scaleX(${t.toFixed(4)})`;
  angleVal.textContent = `${Math.round(angle)}°`;
  angleVal.classList.toggle('lit', t > 0.25);

  if (t < 0.26) {
    gapVal.textContent = 'Sealed';
    passageVal.textContent = 'Hidden';
    stageLabel.textContent = '01 · Concealed Wall';
  } else if (t < 0.72) {
    gapVal.textContent = 'Partial';
    passageVal.textContent = 'Dawning';
    stageLabel.textContent = '02 · Swinging Pivot';
  } else {
    gapVal.textContent = 'Open';
    passageVal.textContent = 'Lit';
    stageLabel.textContent = '03 · Passage Revealed';
  }
  gapVal.classList.toggle('lit', t > 0.55);
  passageVal.classList.toggle('lit', t > 0.55);
}

if (REDUCED) {
  applyProgress(1);
} else {
  const state = { p: 0 };
  applyProgress(0);

  gsap.to(state, {
    p: 1,
    ease: 'none',
    onUpdate: () => applyProgress(state.p),
    scrollTrigger: {
      trigger: '#track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: SCRUB,
      invalidateOnRefresh: true,
    },
  });
}
