import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Build crisp oxidized verdigris green patina coin SVG markup
function coinSVG(year, numeral, tone = 0, idSuffix = '') {
  const greens = [
    ['#84bca7', '#4e8471', '#2c4d41', '#b4925e'],
    ['#7eb49f', '#447664', '#264238', '#a88755'],
    ['#92c4b0', '#588c79', '#315447', '#bc9a63'],
  ];
  const [hi, mid, deep, bronze] = greens[tone % greens.length];
  const gId = `pat-${year}-${idSuffix}`;
  return `
    <svg viewBox="0 0 110 110" width="102" height="102" aria-hidden="true">
      <defs>
        <radialGradient id="${gId}" cx="34%" cy="30%" r="72%">
          <stop offset="0%" stop-color="${hi}" />
          <stop offset="48%" stop-color="${mid}" />
          <stop offset="88%" stop-color="${deep}" />
          <stop offset="100%" stop-color="#1d3029" />
        </radialGradient>
      </defs>
      <circle cx="55" cy="55" r="51" fill="${bronze}" stroke="#3c2e1c" stroke-width="1.4" />
      <circle cx="55" cy="55" r="46" fill="url(#${gId})" stroke="#263e35" stroke-width="1.2" />
      <circle cx="55" cy="55" r="40" fill="none" stroke="${bronze}" stroke-width="1.3" stroke-dasharray="2.5 3.1" opacity="0.82" />
      <circle cx="55" cy="55" r="35" fill="none" stroke="#9fd1be" stroke-width="0.9" opacity="0.45" />
      <path d="M36,68 C42,56 49,50 55,40 C61,50 68,56 74,68 Z" fill="#315447" opacity="0.58" />
      <path d="M40,68 L55,43 L70,68" fill="none" stroke="#c3a470" stroke-width="1.2" opacity="0.78" />
      <text x="55" y="34" text-anchor="middle" fill="#e6dcc6" font-family="'Inter Var', sans-serif" font-size="7.5" font-weight="600" letter-spacing="1.6" opacity="0.88">${numeral}</text>
      <text x="55" y="81" text-anchor="middle" fill="#f0e7d0" font-family="'Lora Var', serif" font-size="11.5" font-weight="700" letter-spacing="0.6">${year}</text>
    </svg>
  `;
}

function buildSlot({ year, mint, numeral, tone = 0, featured = false }, suffix) {
  const slot = document.createElement('div');
  slot.className = 'slot';

  const well = document.createElement('div');
  well.className = featured ? 'slot-well empty-dashed' : 'slot-well';
  if (featured) {
    well.innerHTML = `<span class="empty-hint">1943 Slot</span>`;
  } else {
    well.innerHTML = coinSVG(year, numeral, tone, suffix);
  }
  slot.appendChild(well);

  if (featured) {
    const flap = document.createElement('div');
    flap.className = 'slot-flap';
    flap.id = 'featured-flap';
    slot.appendChild(flap);

    const guide = document.createElement('div');
    guide.className = 'insert-guide';
    guide.id = 'insert-guide';
    guide.textContent = '1943 S · Unseated';
    slot.appendChild(guide);

    const sliding = document.createElement('div');
    sliding.className = 'sliding-coin';
    sliding.id = 'sliding-coin';
    sliding.innerHTML = coinSVG('1943', 'LIBERTY', 2, 'hero');
    slot.appendChild(sliding);
  }

  const sleeve = document.createElement('div');
  sleeve.className = 'mylar-sleeve';
  const glaze = document.createElement('div');
  glaze.className = 'mylar-glaze';
  if (featured) glaze.id = 'featured-glaze';
  sleeve.appendChild(glaze);
  slot.appendChild(sleeve);

  const meta = document.createElement('div');
  meta.className = 'slot-meta';
  meta.innerHTML = `
    <div class="slot-year">${year}</div>
    <div class="slot-mint">${mint}</div>
  `;
  slot.appendChild(meta);

  return slot;
}

// Populate all archival coin spreads
const left1 = document.getElementById('slots-left-1');
[
  { year: '1908', mint: 'SAN FRANCISCO', numeral: 'E PLURIBUS', tone: 0 },
  { year: '1914', mint: 'DENVER MINT', numeral: 'E PLURIBUS', tone: 1 },
  { year: '1922', mint: 'PHILADELPHIA', numeral: 'LIBERTY', tone: 2 },
  { year: '1929', mint: 'SAN FRANCISCO', numeral: 'LIBERTY', tone: 0 },
].forEach((c, i) => left1.appendChild(buildSlot(c, `l1-${i}`)));

const right1 = document.getElementById('slots-right-1');
[
  { year: '1932', mint: 'DENVER MINT', numeral: 'LIBERTY', tone: 1 },
  { year: '1943', mint: 'BRONZE · NEW', numeral: 'LIBERTY', tone: 2, featured: true },
  { year: '1936', mint: 'PHILADELPHIA', numeral: 'E PLURIBUS', tone: 0 },
  { year: '1939', mint: 'SAN FRANCISCO', numeral: 'E PLURIBUS', tone: 1 },
].forEach((c, i) => right1.appendChild(buildSlot(c, `r1-${i}`)));

const left2 = document.getElementById('slots-left-2');
[
  { year: '1944', mint: 'VERSO PLATE', numeral: 'LIBERTY', tone: 1 },
  { year: '1946', mint: 'VERSO PLATE', numeral: 'E PLURIBUS', tone: 0 },
].forEach((c, i) => left2.appendChild(buildSlot(c, `l2-${i}`)));

const right2 = document.getElementById('slots-right-2');
[
  { year: '1948', mint: 'PHILADELPHIA', numeral: 'LIBERTY', tone: 2 },
  { year: '1953', mint: 'DENVER MINT', numeral: 'E PLURIBUS', tone: 0 },
  { year: '1961', mint: 'SAN FRANCISCO', numeral: 'LIBERTY', tone: 1 },
  { year: '1966', mint: 'ARCHIVE SEAL', numeral: 'E PLURIBUS', tone: 2 },
].forEach((c, i) => right2.appendChild(buildSlot(c, `r2-${i}`)));

// DOM animation handles
const slidingCoin = document.getElementById('sliding-coin');
const featuredGlaze = document.getElementById('featured-glaze');
const featuredFlap = document.getElementById('featured-flap');
const insertGuide = document.getElementById('insert-guide');
const turningLeaf = document.getElementById('turning-leaf');
const turnShadow = document.getElementById('turn-shadow');
const dateLightBar = document.getElementById('date-light-bar');
const allRight2Glazes = Array.from(right2.querySelectorAll('.mylar-glaze'));

const mLeaf = document.getElementById('m-leaf');
const mSeat = document.getElementById('m-seat');
const mTurn = document.getElementById('m-turn');
const phaseName = document.getElementById('phase-name');
const phasePct = document.getElementById('phase-pct');
const railFill = document.getElementById('rail-fill');
const stepEls = [
  document.getElementById('step-0'),
  document.getElementById('step-1'),
  document.getElementById('step-2'),
];

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function render(rawP) {
  const p = clamp01(rawP);

  // Phase 1 (0..0.46): 1943 patina coin slides vertically down into Mylar sleeve slot
  const seatT = smooth(0.02, 0.44, p);
  const coinY = lerp(-86, 0, seatT);
  const coinScale = lerp(1.10, 1.0, seatT);
  const coinRot = lerp(-12, 0, seatT);
  slidingCoin.style.transform = `translate(-50%, ${coinY.toFixed(1)}px) scale(${coinScale.toFixed(3)}) rotate(${coinRot.toFixed(1)}deg)`;

  // Mylar thumb flap tilts gently up as coin slides past, then lies flat
  const flapOpen = Math.sin(clamp01(p / 0.46) * Math.PI);
  featuredFlap.style.transform = `perspective(180px) rotateX(${(flapOpen * -56).toFixed(1)}deg)`;
  insertGuide.style.opacity = (1 - smooth(0.28, 0.42, p)).toFixed(3);
  insertGuide.textContent = seatT < 0.45 ? '1943 S · Unseated' : 'Seating…';

  // Phase 2 (0.28..0.64): Bright diagonal Mylar shine pass glides across pocket at mid-stop!
  const glazeT = smooth(0.28, 0.64, p);
  featuredGlaze.style.transform = `rotate(22deg) translateX(${lerp(-140, 210, glazeT).toFixed(1)}px)`;

  // Phase 3 (0.56..0.94): Heavy archival cardboard leaf swings 0 -> -180deg over spine
  const turnT = smooth(0.56, 0.94, p);
  const leafDeg = -turnT * 180;
  turningLeaf.style.transform = `rotateY(${leafDeg.toFixed(2)}deg)`;

  // Cast shadow peaks at 90deg vertical mid-turn
  const shadowPeak = Math.sin(turnT * Math.PI);
  turnShadow.style.opacity = (shadowPeak * 0.72).toFixed(3);
  slidingCoin.style.opacity = turnT > 0.45 ? '0' : '1';

  // Subtle museum light bar drifts across revealed Folio II dates & Mylar windows (0.80..1.0)
  const lightT = smooth(0.76, 1.0, p);
  dateLightBar.style.left = `${lerp(-140, 440, lightT).toFixed(1)}px`;
  dateLightBar.style.opacity = smooth(0.76, 0.86, p).toFixed(3);

  allRight2Glazes.forEach((g, idx) => {
    const localT = smooth(0.78 + idx * 0.03, 0.98, p);
    g.style.transform = `rotate(22deg) translateX(${lerp(-140, 190, localT).toFixed(1)}px)`;
  });

  // Readouts
  mSeat.textContent = `${Math.round(seatT * 100)}%`;
  mTurn.textContent = `${Math.round(Math.abs(leafDeg))}°`;
  mLeaf.textContent = turnT < 0.5 ? 'I · Open' : 'II · Revealed';
  phasePct.textContent = `${String(Math.round(p * 100)).padStart(2, '0')}%`;
  railFill.style.width = `${(p * 100).toFixed(1)}%`;

  let phaseIdx = 0;
  let label = 'Open Album';
  if (p >= 0.25 && p < 0.62) {
    phaseIdx = 1;
    label = 'Coin Seating & Glaze';
  } else if (p >= 0.62) {
    phaseIdx = 2;
    label = 'Page Turned · Folio II';
  }
  phaseName.textContent = label;
  stepEls.forEach((s, i) => s.classList.toggle('active', i === phaseIdx));
}

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) {
  render(0.5);
} else {
  render(0);
  const proxy = { p: 0 };
  gsap.to(proxy, {
    p: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.track',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.6,
    },
    onUpdate: () => render(proxy.p),
  });
}

window.addEventListener('resize', () => ScrollTrigger.refresh());
