import gsap from 'gsap';

// --- Tunables ---
const MORPH_IN_DURATION = 0.48;
const SPIN_DURATION = 1.15;
const MORPH_OUT_DURATION = 0.45;
const PILL_WIDTH = 228;
const CIRCLE_SIZE = 52;

const NEXT_BATCH = [
  { img: '/assets/abstract-02.jpg', tag: 'Sculpture · 04', title: 'Arc Study IV' },
  { img: '/assets/abstract-05.jpg', tag: 'Landscape · 05', title: 'Silt & Dune' },
  { img: '/assets/abstract-08.jpg', tag: 'Ceramic · 06', title: 'Glaze Mosaic' },
];

const btn = document.getElementById('load-btn');
const label = document.getElementById('btn-label');
const spinner = document.getElementById('btn-spinner');
const grid = document.getElementById('card-grid');
const countLabel = document.getElementById('count-label');
const statusHint = document.getElementById('status-hint');

let loading = false;
let loaded = false;

function buildCard(item) {
  const el = document.createElement('article');
  el.className = 'card';
  el.innerHTML = `
    <div class="card-img"><img src="${item.img}" alt="${item.title}" /></div>
    <div class="card-body">
      <div class="card-tag">${item.tag}</div>
      <h2 class="card-title">${item.title}</h2>
    </div>
  `;
  return el;
}

btn.addEventListener('click', () => {
  if (loading || loaded) return;
  loading = true;
  statusHint.textContent = 'Fetching 3 more editions…';

  const tl = gsap.timeline();

  // Morph pill button into compact spinner circle
  tl.to(label, { opacity: 0, scale: 0.85, duration: MORPH_IN_DURATION * 0.55, ease: 'power2.in' }, 0);
  tl.to(btn, { width: CIRCLE_SIZE, duration: MORPH_IN_DURATION, ease: 'power3.inOut' }, 0);
  tl.to(spinner, { opacity: 1, duration: 0.25, ease: 'power2.out' }, MORPH_IN_DURATION * 0.55);

  // Spin the loader arc
  tl.to(
    spinner,
    {
      rotation: 540,
      duration: SPIN_DURATION,
      ease: 'none',
    },
    MORPH_IN_DURATION * 0.45,
  );

  const revealAt = MORPH_IN_DURATION + SPIN_DURATION * 0.85;

  // Fade out spinner and expand button back into confirmation pill
  tl.to(spinner, { opacity: 0, duration: 0.2, ease: 'power2.in' }, revealAt);
  tl.to(
    btn,
    {
      width: PILL_WIDTH,
      backgroundColor: '#2a5a44',
      duration: MORPH_OUT_DURATION,
      ease: 'power3.out',
      onStart: () => {
        label.textContent = 'All 6 Editions Loaded';
        countLabel.textContent = 'Showing 6 of 6 editions';
        statusHint.textContent = 'Archive complete';

        const newCards = NEXT_BATCH.map((item) => {
          const card = buildCard(item);
          grid.appendChild(card);
          return card;
        });

        gsap.fromTo(
          newCards,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.55, stagger: 0.08, ease: 'power3.out' },
        );
      },
    },
    revealAt + 0.1,
  );

  tl.to(label, { opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out' }, revealAt + 0.25);
  tl.add(() => {
    loading = false;
    loaded = true;
  });
});
