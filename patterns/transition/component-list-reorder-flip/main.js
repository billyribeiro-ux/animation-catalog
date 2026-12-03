/**
 * List reorder with GSAP Flip: captures every row's bounding box before permuting the DOM
 * order by the chosen sort key, then smoothly interpolates rows into their new vertical slots
 * with staggered elevation so crossing paths remain easy to follow.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const FLIP_DURATION = 1.85; // seconds for rows to travel to their reordered positions
const ROW_STAGGER = 0.05; // seconds between successive rows departing
const FLIP_EASE = 'power3.inOut'; // interpolation curve for Flip travel
// ---------------------------------------------------------------------------------------------

const ITEMS = [
  { id: 'voss', title: 'Voss Meridian', studio: 'Zurich Press', tag: 'Architecture', img: '/assets/abstract-01.jpg', impact: 96, edition: 240 },
  { id: 'kuro', title: 'Kuro Field Notes', studio: 'Kyoto Bindery', tag: 'Monograph', img: '/assets/abstract-05.jpg', impact: 89, edition: 620 },
  { id: 'alba', title: 'Alba Chromatics', studio: 'Milan Editions', tag: 'Color Study', img: '/assets/abstract-03.jpg', impact: 84, edition: 150 },
  { id: 'nord', title: 'Nordic Tectonics', studio: 'Oslo Print', tag: 'Sculpture', img: '/assets/abstract-02.jpg', impact: 78, edition: 480 },
  { id: 'solis', title: 'Solis Grid System', studio: 'Lisbon Archive', tag: 'Typography', img: '/assets/abstract-04.jpg', impact: 71, edition: 810 },
  { id: 'borea', title: 'Borea Reliefs', studio: 'Basel House', tag: 'Exhibition', img: '/assets/abstract-06.jpg', impact: 65, edition: 310 },
];

const SORT_MODES = [
  {
    key: 'impact',
    compare: (a, b) => b.impact - a.impact,
    metric: (item) => `${item.impact} pts`,
    ratio: (item) => item.impact / 100,
  },
  {
    key: 'name',
    compare: (a, b) => a.title.localeCompare(b.title),
    metric: (item) => `${item.impact} pts`,
    ratio: (item) => item.impact / 100,
  },
  {
    key: 'edition',
    compare: (a, b) => b.edition - a.edition,
    metric: (item) => `${item.edition} ed.`,
    ratio: (item) => item.edition / 850,
  },
];

const listEl = document.querySelector('[data-list]');
const sortButtons = [...document.querySelectorAll('[data-sort]')];

const rowMap = new Map();
ITEMS.forEach((item) => {
  const row = document.createElement('article');
  row.className = 'row';
  row.dataset.id = item.id;
  row.innerHTML = `
    <span class="rank"></span>
    <div class="thumb"><img src="${item.img}" alt="${item.title}" /></div>
    <div>
      <div class="name">${item.title}</div>
      <div class="sub">${item.studio}</div>
    </div>
    <span class="tag">${item.tag}</span>
    <div class="meter"><div class="meter-fill"></div></div>
    <span class="score"></span>
  `;
  rowMap.set(item.id, row);
});

let modeIndex = 0;
let activeFlip = null;

function renderOrder(mode, animate) {
  const sorted = [...ITEMS].sort(mode.compare);
  const rows = sorted.map((item) => rowMap.get(item.id));

  let state = null;
  if (animate) {
    if (activeFlip) activeFlip.progress(1).kill();
    state = Flip.getState(rows);
  }

  sorted.forEach((item, idx) => {
    const row = rowMap.get(item.id);
    row.querySelector('.rank').textContent = `0${idx + 1}`;
    row.querySelector('.score').textContent = mode.metric(item);
    listEl.appendChild(row);
    const fill = row.querySelector('.meter-fill');
    if (animate) {
      gsap.to(fill, { scaleX: mode.ratio(item), duration: FLIP_DURATION * 0.7, ease: 'power2.inOut' });
    } else {
      gsap.set(fill, { scaleX: mode.ratio(item) });
    }
  });

  sortButtons.forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.sort === mode.key ? 'true' : 'false');
  });

  if (animate && state) {
    rows.forEach((r) => r.classList.add('is-moving'));
    activeFlip = Flip.from(state, {
      duration: FLIP_DURATION,
      ease: FLIP_EASE,
      stagger: ROW_STAGGER,
      onComplete() {
        rows.forEach((r) => r.classList.remove('is-moving'));
      },
    });
  }
}

renderOrder(SORT_MODES[0], false);

sortButtons.forEach((btn, idx) => {
  btn.addEventListener('click', () => {
    if (idx === modeIndex) return;
    modeIndex = idx;
    renderOrder(SORT_MODES[modeIndex], true);
  });
});

document.querySelector('[data-sort-next]').addEventListener('click', () => {
  modeIndex = (modeIndex + 1) % SORT_MODES.length;
  renderOrder(SORT_MODES[modeIndex], true);
});
