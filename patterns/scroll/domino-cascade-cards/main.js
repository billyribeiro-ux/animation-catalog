/**
 * Domino cascade cards: a diagonal 3D row of seven standing cards tips forward sequentially in
 * an overlapping domino wave directly scrubbed by vertical scroll.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.65; // seconds the domino fall lags behind scroll
const MAX_TIP_DEG = 56; // forward tilt angle in degrees when a domino rests against the next
const FALL_SPAN = 0.24; // fraction of total scroll progress over which one card tips completely
const CARDS = [
  { num: '01', title: 'Signal', copy: 'Initial trigger releases the first kinetic impulse.', tag: '0.00 s' },
  { num: '02', title: 'Contact', copy: 'Leading edge strikes card two at 34 degrees.', tag: '0.14 s' },
  { num: '03', title: 'Transfer', copy: 'Angular momentum carries cleanly down the axis.', tag: '0.28 s' },
  { num: '04', title: 'Midpoint', copy: 'Half the line arcs forward in synchronized stagger.', tag: '0.42 s' },
  { num: '05', title: 'Accelerate', copy: 'Phase lag tightens as the wave crosses center.', tag: '0.58 s' },
  { num: '06', title: 'Converge', copy: 'Penultimate slab sweeps into the final marker.', tag: '0.74 s' },
  { num: '07', title: 'Capstone', copy: 'Full chain settled along the perspective plane.', tag: '1.00 s', accent: true },
];
// ---------------------------------------------------------------------------------------------

const row = document.querySelector('[data-row]');
const tippedEl = document.querySelector('[data-tipped]');
const waveEl = document.querySelector('[data-wave]');
const statusEl = document.querySelector('[data-status]');
const phaseEl = document.querySelector('[data-phase]');

const count = CARDS.length;
const nodes = CARDS.map((card, idx) => {
  const slot = document.createElement('div');
  slot.className = 'domino-slot';
  // Diagonal receding perspective staircase from bottom-left to upper-right.
  const xPct = (idx / (count - 1)) * 82;
  const yPx = 112 - idx * 18;
  const zPx = -idx * 42;
  slot.style.left = `${xPct.toFixed(1)}%`;
  slot.style.top = `${yPx}px`;
  slot.style.zIndex = String(count - idx);
  slot.style.transform = `translateZ(${zPx}px) rotateY(-24deg)`;

  const shadow = document.createElement('div');
  shadow.className = 'domino-shadow';

  const body = document.createElement('article');
  body.className = `domino${card.accent ? ' accent' : ''}`;
  body.innerHTML = `
    <div class="domino-top"><span>UNIT ${card.num}</span><span class="domino-pip"></span></div>
    <div>
      <div class="domino-num">${card.num}</div>
      <h2 class="domino-title">${card.title}</h2>
      <p class="domino-copy">${card.copy}</p>
    </div>
    <div class="domino-foot">${card.tag}</div>
  `;

  slot.append(shadow, body);
  row.appendChild(slot);
  return { body, shadow };
});

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2);

function render(progress) {
  let tippedCount = 0;

  nodes.forEach(({ body, shadow }, idx) => {
    const start = (idx / count) * (1 - FALL_SPAN);
    const local = easeInOut(clamp01((progress - start) / FALL_SPAN));
    if (local > 0.5) tippedCount++;

    // Last card leans slightly further as the anchor of the settled cascade.
    const targetDeg = idx === count - 1 ? MAX_TIP_DEG + 8 : MAX_TIP_DEG;
    const tilt = local * targetDeg;
    const shiftX = local * 22;
    const shiftY = local * 8;

    gsap.set(body, {
      rotateX: -tilt,
      rotateZ: local * 10,
      x: shiftX,
      y: shiftY,
    });
    gsap.set(shadow, {
      scaleX: 1 + local * 0.45,
      scaleY: 1 + local * 1.1,
      x: shiftX * 0.7,
      opacity: 0.24 + local * 0.18,
    });
  });

  tippedEl.textContent = `${String(tippedCount).padStart(2, '0')} / ${String(count).padStart(2, '0')}`;
  waveEl.textContent = `${String(Math.round(progress * 100)).padStart(3, '0')}%`;

  if (progress < 0.08) {
    statusEl.textContent = 'STANDING · SCROLL TO TRIGGER IMPULSE WAVE';
    phaseEl.textContent = 'PHASE 01 — READY STATE';
  } else if (progress < 0.92) {
    statusEl.textContent = `PROPAGATING · CARD ${String(Math.min(count, tippedCount + 1)).padStart(2, '0')} IN MOTION`;
    phaseEl.textContent = 'PHASE 02 — ACTIVE CASCADE';
  } else {
    statusEl.textContent = 'SETTLED · ALL SEVEN MONOLITHS TRANSFERRED';
    phaseEl.textContent = 'PHASE 03 — CHAIN COMPLETE';
  }
}

render(0);

const proxy = { progress: 0 };
gsap.timeline({
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
  },
}).to(proxy, {
  progress: 1,
  duration: 1,
  ease: 'none',
  onUpdate() {
    render(proxy.progress);
  },
}, 0);
