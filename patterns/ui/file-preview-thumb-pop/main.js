/**
 * File preview thumbnails popping into a media vault grid.
 *
 * Clicking the import button replaces empty slot placeholders with real file preview cards
 * that pop in with a staggered spring overshoot, followed by per-card scan progress fills
 * and ready badges.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const POP_DURATION = 0.72; // seconds for each thumbnail card to pop in
const POP_STAGGER = 0.25; // seconds between successive thumbnails entering
const POP_EASE = 'back.out(1.75)'; // spring overshoot curve on entrance
const START_SCALE = 0.42; // initial scale of a popping thumbnail
const START_ROTATE = -5; // initial tilt in degrees as each card pops
// ---------------------------------------------------------------------------------------------

const INITIAL_FILES = [
  { name: 'cover-mesh-01.jpg', size: '6.8 MB', dim: '1600×1000', src: '/assets/abstract-01.jpg' },
  { name: 'arc-study-02.jpg', size: '7.4 MB', dim: '1600×1000', src: '/assets/abstract-02.jpg' },
];

const BATCH_FILES = [
  { name: 'stripe-plate-03.jpg', size: '5.9 MB', dim: '1600×1000', src: '/assets/abstract-03.jpg' },
  { name: 'dot-matrix-04.jpg', size: '4.6 MB', dim: '1600×1000', src: '/assets/abstract-04.jpg' },
  { name: 'dune-gradient-05.jpg', size: '8.1 MB', dim: '1600×1000', src: '/assets/abstract-05.jpg' },
  { name: 'signal-glitch-06.jpg', size: '6.3 MB', dim: '1600×1000', src: '/assets/abstract-06.jpg' },
  { name: 'orbit-rings-07.jpg', size: '7.0 MB', dim: '1600×1000', src: '/assets/abstract-07.jpg' },
  { name: 'tile-mosaic-08.jpg', size: '5.5 MB', dim: '1600×1000', src: '/assets/abstract-08.jpg' },
];

const gridEl = document.querySelector('[data-grid]');
const uploadBtn = document.querySelector('[data-upload]');
const resetBtn = document.querySelector('[data-reset]');
const countEl = document.querySelector('[data-count]');
const sizeEl = document.querySelector('[data-size]');
const barFillEl = document.querySelector('[data-bar-fill]');
const barLabelEl = document.querySelector('[data-bar-label]');

let imported = false;
let activeTl = null;

function createCard(file, isBatch) {
  const card = document.createElement('article');
  card.className = 'thumb-card';
  card.innerHTML = `
    <div class="thumb-media">
      <img src="${file.src}" alt="${file.name}" />
      <span class="thumb-badge">${isBatch ? 'New' : 'Ready'}</span>
    </div>
    <div class="thumb-meta">
      <div class="thumb-name">${file.name}</div>
      <div class="thumb-sub"><span>${file.size}</span><span>${file.dim}</span></div>
      <div class="thumb-progress"><span></span></div>
    </div>
  `;
  return card;
}

function createPlaceholder(slotNumber) {
  const slot = document.createElement('div');
  slot.className = 'thumb-card is-empty';
  slot.textContent = `SLOT 0${slotNumber}`;
  return slot;
}

function renderInitial() {
  if (activeTl) activeTl.kill();
  imported = false;
  gridEl.innerHTML = '';
  INITIAL_FILES.forEach((file) => gridEl.appendChild(createCard(file, false)));
  for (let i = 3; i <= 8; i++) {
    gridEl.appendChild(createPlaceholder(i));
  }
  countEl.textContent = '2 / 8 files';
  sizeEl.textContent = '14.2 MB staged';
  gsap.set(barFillEl, { width: '25%' });
  barLabelEl.textContent = '25% synced';
  uploadBtn.textContent = 'Import 6 plates';
}

function importBatch() {
  if (imported) {
    renderInitial();
    return;
  }
  imported = true;
  uploadBtn.textContent = 'Importing…';

  const placeholders = [...gridEl.querySelectorAll('.is-empty')];
  const newCards = [];
  const totalSizes = [20.1, 24.7, 32.8, 39.1, 46.1, 51.6];

  BATCH_FILES.forEach((file, idx) => {
    const card = createCard(file, true);
    const badge = card.querySelector('.thumb-badge');
    const bar = card.querySelector('.thumb-progress span');
    const img = card.querySelector('img');
    placeholders[idx].replaceWith(card);

    gsap.set(card, { autoAlpha: 0, scale: START_SCALE, y: 26, rotation: START_ROTATE });
    gsap.set(img, { scale: 1.18 });
    gsap.set(badge, { autoAlpha: 0, scale: 0.6 });
    gsap.set(bar, { scaleX: 0 });
    newCards.push({ card, badge, bar, img, idx });
  });

  activeTl = gsap.timeline({
    onComplete() {
      uploadBtn.textContent = 'Clear batch';
    },
  });

  newCards.forEach(({ card, badge, bar, img, idx }) => {
    const start = idx * POP_STAGGER;
    const pct = Math.round(((idx + 3) / 8) * 100);
    activeTl
      .to(
        card,
        {
          autoAlpha: 1,
          scale: 1,
          y: 0,
          rotation: 0,
          duration: POP_DURATION,
          ease: POP_EASE,
          onStart() {
            countEl.textContent = `${idx + 3} / 8 files`;
            sizeEl.textContent = `${totalSizes[idx].toFixed(1)} MB staged`;
            barLabelEl.textContent = `${pct}% synced`;
          },
        },
        start,
      )
      .to(img, { scale: 1, duration: POP_DURATION * 1.05, ease: 'power3.out' }, start)
      .to(bar, { scaleX: 1, duration: 0.45, ease: 'power2.out' }, start + 0.14)
      .to(badge, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(2.2)' }, start + 0.28)
      .to(barFillEl, { width: `${pct}%`, duration: 0.36, ease: 'power2.out' }, start);
  });
}

renderInitial();
uploadBtn.addEventListener('click', importBatch);
resetBtn.addEventListener('click', renderInitial);
