/**
 * Search type dissolve to results.
 * As the visitor types into the travel search field, dissolve progress advances smoothly
 * from 0 to 1. A 2D canvas erodes the sea-blue hero into fine drifting coastal grain while
 * ranked stay cards rise into a warm sand grid.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DISSOLVE_CHARS = 11; // typed characters to reach full dissolve
const GRAIN_COUNT = 3200; // fine grain flecks across the hero dissolve frontier
const TRANSITION_DURATION = 0.42; // seconds for progress to settle after a keystroke
const DRIFT_HEIGHT = 96; // upward pixel drift of dissolved grain flecks
// ---------------------------------------------------------------------------------------------

const STAYS = [
  {
    id: 'ravello',
    title: 'Casa Limonaia',
    region: 'Amalfi Coast · Ravello',
    price: '$420 / night',
    rating: '4.98',
    keywords: 'amalfi coast ravello italy cliff lemon sea terrace',
    img: '/assets/depth-color.jpg',
    baseScore: 99,
  },
  {
    id: 'positano',
    title: 'Villa Spiaggia Alta',
    region: 'Amalfi Coast · Positano',
    price: '$510 / night',
    rating: '4.95',
    keywords: 'amalfi coast positano italy cove steps sea',
    img: '/assets/abstract-05.jpg',
    baseScore: 96,
  },
  {
    id: 'praiano',
    title: 'Torre del Vento',
    region: 'Amalfi Coast · Praiano',
    price: '$365 / night',
    rating: '4.93',
    keywords: 'amalfi coast praiano italy stone watchtower bay',
    img: '/assets/abstract-01.jpg',
    baseScore: 94,
  },
  {
    id: 'atrani',
    title: 'Palazzo Arco Marino',
    region: 'Amalfi Coast · Atrani',
    price: '$340 / night',
    rating: '4.91',
    keywords: 'amalfi coast atrani italy arch harbor beach',
    img: '/assets/abstract-02.jpg',
    baseScore: 91,
  },
  {
    id: 'cetara',
    title: 'Loggia dei Pescatori',
    region: 'Amalfi Coast · Cetara',
    price: '$295 / night',
    rating: '4.89',
    keywords: 'amalfi coast cetara italy fisherman harbor',
    img: '/assets/abstract-07.jpg',
    baseScore: 88,
  },
  {
    id: 'conca',
    title: 'Terrazza Smeraldo',
    region: 'Amalfi Coast · Conca',
    price: '$445 / night',
    rating: '4.94',
    keywords: 'amalfi coast conca dei marini italy grotto sea',
    img: '/assets/abstract-03.jpg',
    baseScore: 86,
  },
];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const app = document.querySelector('[data-app]');
const heroLayer = document.querySelector('[data-hero]');
const heroCopy = document.querySelector('[data-hero-copy]');
const heroMeta = document.querySelector('[data-hero-meta]');
const dock = document.querySelector('[data-dock]');
const input = document.getElementById('search-input');
const clearBtn = document.querySelector('[data-clear]');
const badge = document.querySelector('[data-badge]');
const statusMeta = document.querySelector('[data-status]');
const resultsShell = document.querySelector('[data-results]');
const grid = document.querySelector('[data-grid]');
const canvas = document.querySelector('[data-grain]');
const ctx = canvas.getContext('2d');

// Deterministic PRNG for stable grain fleck layout
let seed = 41927;
const rand = () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const PALETTE = [
  [13, 58, 84],
  [21, 82, 114],
  [36, 108, 138],
  [126, 166, 184],
  [216, 206, 186],
  [239, 232, 216],
];

const grains = Array.from({ length: GRAIN_COUNT }, () => {
  const col = PALETTE[Math.floor(rand() * PALETTE.length)];
  return {
    nx: rand(),
    ny: rand(),
    size: 1.2 + rand() * 2.4,
    phase: rand(),
    vx: (rand() - 0.5) * 34,
    vy: 0.45 + rand() * 0.95,
    r: col[0],
    g: col[1],
    b: col[2],
  };
});

// Build the 6 result cards
const cardEls = STAYS.map((stay, idx) => {
  const card = document.createElement('article');
  card.className = 'result-card';
  card.dataset.stayId = stay.id;
  card.innerHTML = `
    <div class="card-media">
      <img src="${stay.img}" alt="${stay.title}" />
      <span class="rank-pill">#0${idx + 1}</span>
      <span class="match-pill">${stay.baseScore}% match</span>
    </div>
    <div class="card-body">
      <div>
        <p class="card-region">${stay.region}</p>
        <h2 class="card-title">${stay.title}</h2>
      </div>
      <div class="card-footer">
        <span class="card-price">${stay.price}</span>
        <span>★ ${stay.rating}</span>
      </div>
    </div>
  `;
  grid.appendChild(card);
  return card;
});

const state = { progress: 0 };
let width = 1280;
let height = 720;
let dpr = 1;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  render(state.progress);
}

function rankCards(query) {
  const q = query.trim().toLowerCase();
  const terms = q ? q.split(/\s+/) : [];
  const scored = STAYS.map((stay) => {
    let bonus = 0;
    for (const term of terms) {
      if (stay.keywords.includes(term)) bonus += 6;
      if (stay.title.toLowerCase().includes(term)) bonus += 4;
    }
    return { stay, score: Math.min(99, stay.baseScore + Math.min(bonus, 3)) };
  }).sort((a, b) => b.score - a.score);

  scored.forEach((item, idx) => {
    const el = cardEls.find((c) => c.dataset.stayId === item.stay.id);
    if (!el) return;
    el.querySelector('.rank-pill').textContent = `#0${idx + 1}`;
    el.querySelector('.match-pill').textContent = `${item.score}% match`;
    el.style.order = String(idx);
  });
}

function render(p) {
  const clamped = Math.max(0, Math.min(1, p));

  // Switch header ink color once hero dissolves past halfway
  app.classList.toggle('is-sand', clamped > 0.62);
  resultsShell.classList.toggle('active', clamped > 0.25);

  // Search dock glides from hero position (y ~ 426px) to header dock (y ~ 82px)
  const heroDockY = Math.round(height * 0.59);
  const topDockY = 82;
  const dockY = heroDockY + (topDockY - heroDockY) * clamped;
  dock.style.transform = `translate3d(0, ${dockY.toFixed(1)}px, 0)`;

  // Hero clip & dissolve from the bottom upward — keeps frontier aligned with the dock
  const heroBottomY = Math.max(0, dockY + 28 * (1 - clamped));
  const cutRatio = clamped <= 0.001 ? 0 : Math.min(1, 1 - heroBottomY / height);
  const bottomClipPct = (cutRatio * 100).toFixed(2);
  heroLayer.style.clipPath = `inset(0 0 ${bottomClipPct}% 0)`;
  heroLayer.style.opacity = String(Math.max(0, 1 - Math.max(0, (clamped - 0.78) / 0.22)));

  // Hero copy lifts slightly and fades into the grain without ever colliding with the dock
  const copyAlpha = Math.max(0, 1 - clamped * 1.38);
  heroCopy.style.opacity = copyAlpha.toFixed(3);
  heroCopy.style.transform = `translate3d(0, ${(-clamped * 54).toFixed(1)}px, 0)`;

  // Hero bottom meta fades out quickly
  heroMeta.style.opacity = Math.max(0, 1 - clamped * 3.2).toFixed(3);

  // Status readout appears cleanly once the right side of the dock is over sand
  statusMeta.style.opacity = Math.max(0, Math.min(1, (clamped - 0.52) / 0.35)).toFixed(3);

  // Results shell always sits cleanly below the search dock (80px clearance) so cards never touch it
  const resultsShift = Math.max(0, dockY - topDockY);
  resultsShell.style.transform = `translate3d(0, ${resultsShift.toFixed(1)}px, 0)`;

  cardEls.forEach((card, i) => {
    const isTopRow = i < 3;
    const start = isTopRow ? 0.14 + i * 0.05 : 0.62 + (i - 3) * 0.06;
    const span = isTopRow ? 0.28 : 0.24;
    const local = Math.max(0, Math.min(1, (clamped - start) / span));
    const eased = 1 - Math.pow(1 - local, 3);
    card.style.opacity = eased.toFixed(3);
    card.style.transform = `translate3d(0, ${((1 - eased) * 32).toFixed(1)}px, 0)`;
  });

  // Draw fine grain dissolve band along the eroding horizon
  ctx.clearRect(0, 0, width, height);
  if (clamped <= 0.01 || clamped >= 0.995) return;

  const frontierY = height * (1 - cutRatio);
  const bandHalf = height * 0.26;

  // Soft sand-mist gradient along the dissolve edge so the seam reads organic, not mechanical
  const mist = ctx.createLinearGradient(0, frontierY - bandHalf * 0.45, 0, frontierY + bandHalf * 0.65);
  mist.addColorStop(0, 'rgba(239, 232, 216, 0)');
  mist.addColorStop(0.55, `rgba(239, 232, 216, ${(0.52 * Math.sin(clamped * Math.PI)).toFixed(3)})`);
  mist.addColorStop(1, 'rgba(239, 232, 216, 0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, frontierY - bandHalf * 0.45, width, bandHalf * 1.1);

  const envelope = Math.sin(clamped * Math.PI);
  for (let i = 0; i < grains.length; i++) {
    const g = grains[i];
    const baseY = g.ny * height;
    const dist = baseY - frontierY;
    if (Math.abs(dist) > bandHalf) continue;

    // Proximity to the dissolve frontier drives lift & fade
    const norm = 1 - Math.abs(dist) / bandHalf;
    const scatter = Math.max(0, (clamped - (1 - g.ny) * 0.85) * 1.6);
    const x = g.nx * width + g.vx * scatter;
    const y = baseY - scatter * DRIFT_HEIGHT * g.vy;
    const alpha = norm * envelope * (0.35 + g.phase * 0.65);

    if (alpha <= 0.02) continue;
    ctx.fillStyle = `rgba(${g.r}, ${g.g}, ${g.b}, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, y, g.size, g.size);
  }
}

function updateFromInput() {
  const val = input.value;
  const len = val.trim().length;
  const target = Math.max(0, Math.min(1, len / DISSOLVE_CHARS));

  clearBtn.classList.toggle('visible', len > 0);
  if (len === 0) {
    badge.textContent = 'Explore';
    statusMeta.textContent = 'Ranked by shoreline match';
  } else if (target < 0.78) {
    badge.textContent = '3 top matches';
    statusMeta.textContent = `Showing top 3 for “${val.trim()}”`;
  } else {
    badge.textContent = '6 stays ranked';
    statusMeta.textContent = `6 ranked stays · “${val.trim()}”`;
  }

  rankCards(val);

  gsap.killTweensOf(state);
  if (reduced) {
    state.progress = target;
    render(state.progress);
  } else {
    gsap.to(state, {
      progress: target,
      duration: TRANSITION_DURATION,
      ease: 'power2.out',
      onUpdate: () => render(state.progress),
    });
  }
}

input.addEventListener('input', updateFromInput);
clearBtn.addEventListener('click', () => {
  input.value = '';
  updateFromInput();
  input.focus();
});

window.addEventListener('resize', resize);
resize();
