/**
 * Sliding navigation underline.
 *
 * A single shared underline indicator and subtle backdrop pill glide smoothly to the exact
 * horizontal offset and width of whichever nav item is hovered, returning to the active item
 * when the pointer leaves and committing on click.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 0.42; // seconds for the underline to glide and resize to the target item
const SLIDE_EASE = 'power3.out';
const PILL_INSET = 10; // px horizontal padding around the active backdrop tint
const CONTENT_DURATION = 0.34; // seconds for the preview panel crossfade
// ---------------------------------------------------------------------------------------------

const ITEMS = [
  {
    eyebrow: '01 · Current Exhibitions',
    title: 'Chromatic Studies in Cast Light',
    desc: 'Twelve large-format installations examining how folded concrete walls modulate northern daylight across the autumn solstice.',
    metaA: 'Hall A — North Wing',
    metaB: '14 Oct — 18 Jan',
    metaC: 'Maren Lindholm',
    plateLabel: 'Plate I — Linear Refraction Study',
    plateCode: 'EX-01',
    img: '/assets/abstract-03.jpg',
  },
  {
    eyebrow: '02 · Permanent Collections',
    title: 'Post-War Geometric Works on Paper',
    desc: 'Over four hundred newly conserved silkscreens, embossed folios and architectural ink drawings drawn from the Nordic archive.',
    metaA: 'Vault II — East Wing',
    metaB: 'Permanent Display',
    metaC: 'Henrik Solberg',
    plateLabel: 'Plate II — Dot Matrix Folio 1968',
    plateCode: 'CL-02',
    img: '/assets/abstract-04.jpg',
  },
  {
    eyebrow: '03 · Spatial Architecture',
    title: 'Monolithic Vaults & Acoustic Timber',
    desc: 'A structural walk through the 1974 limestone pavilion, highlighting sawtooth roof lanterns and cantilevered stair cores.',
    metaA: 'Atrium & Courtyard',
    metaB: 'Daily Tours · 14:00',
    metaC: 'Studio Kvadrat',
    plateLabel: 'Plate III — Concentric Dome Section',
    plateCode: 'AR-03',
    img: '/assets/abstract-07.jpg',
  },
  {
    eyebrow: '04 · Monograph Press',
    title: 'Catalogues & Critical Essays',
    desc: 'Cloth-bound exhibition monographs, bilingual symposium transcripts and limited print editions produced in our basement bindery.',
    metaA: 'Reading Room',
    metaB: 'Issue 19 Available',
    metaC: 'Editorial Board',
    plateLabel: 'Plate IV — Terrain Relief Monograph',
    plateCode: 'PB-04',
    img: '/assets/abstract-05.jpg',
  },
  {
    eyebrow: '05 · Patron Circle',
    title: 'Private Previews & Studio Visits',
    desc: 'Year-round admission, early evening curator walkthroughs and invitations to annual artist residency open studios.',
    metaA: 'Members Lounge',
    metaB: 'Annual Pass · €85',
    metaC: 'Patron Desk',
    plateLabel: 'Plate V — Arc Series Edition',
    plateCode: 'MB-05',
    img: '/assets/abstract-02.jpg',
  },
];

const navList = document.querySelector('[data-nav-list]');
const underline = document.querySelector('[data-underline]');
const pill = document.querySelector('[data-pill]');
const navItems = [...document.querySelectorAll('[data-nav-item]')];

const eyebrowEl = document.querySelector('[data-eyebrow]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const metaAEl = document.querySelector('[data-meta-a]');
const metaBEl = document.querySelector('[data-meta-b]');
const metaCEl = document.querySelector('[data-meta-c]');
const plateImg = document.querySelector('[data-plate-img]');
const plateLabel = document.querySelector('[data-plate-label]');
const plateCode = document.querySelector('[data-plate-code]');

ITEMS.forEach((item) => {
  const preload = new Image();
  preload.src = item.img;
});

let committedIndex = 0;
let highlightedIndex = 0;

function moveIndicator(index, instant = false) {
  const item = navItems[index];
  const label = item.querySelector('.nav-label');
  const listRect = navList.getBoundingClientRect();
  const itemRect = item.getBoundingClientRect();
  const labelRect = label.getBoundingClientRect();

  // Align the underline tightly beneath the number + label pair for balanced proportion.
  const barX = labelRect.left - listRect.left - 24;
  const barW = labelRect.width + 30;
  const pillX = itemRect.left - listRect.left + PILL_INSET;
  const pillW = Math.max(40, itemRect.width - PILL_INSET * 2);

  if (instant) {
    gsap.set(underline, { x: barX, width: barW });
    gsap.set(pill, { x: pillX, width: pillW });
  } else {
    gsap.to(underline, { x: barX, width: barW, duration: SLIDE_DURATION, ease: SLIDE_EASE, overwrite: true });
    gsap.to(pill, { x: pillX, width: pillW, duration: SLIDE_DURATION, ease: SLIDE_EASE, overwrite: true });
  }
}

function previewSection(index, instant = false) {
  if (index === highlightedIndex && !instant) return;
  highlightedIndex = index;
  const data = ITEMS[index];

  navItems.forEach((btn, i) => btn.classList.toggle('is-lit', i === index));
  moveIndicator(index, instant);

  eyebrowEl.textContent = data.eyebrow;
  titleEl.textContent = data.title;
  descEl.textContent = data.desc;
  metaAEl.textContent = data.metaA;
  metaBEl.textContent = data.metaB;
  metaCEl.textContent = data.metaC;
  plateImg.src = data.img;
  plateLabel.textContent = data.plateLabel;
  plateCode.textContent = data.plateCode;

  if (!instant) {
    gsap.fromTo(
      [eyebrowEl, titleEl, descEl],
      { opacity: 0.45, y: 8 },
      { opacity: 1, y: 0, duration: CONTENT_DURATION, stagger: 0.03, ease: 'power2.out', overwrite: true },
    );
  }
}

document.fonts.ready.then(() => {
  previewSection(committedIndex, true);
});

navItems.forEach((item, index) => {
  item.addEventListener('pointerenter', () => previewSection(index, false));
  item.addEventListener('focus', () => previewSection(index, false));
  item.addEventListener('click', () => {
    committedIndex = index;
    previewSection(index, false);
  });
});

navList.addEventListener('pointerleave', () => {
  previewSection(committedIndex, false);
});

window.addEventListener('resize', () => {
  moveIndicator(highlightedIndex, true);
});
