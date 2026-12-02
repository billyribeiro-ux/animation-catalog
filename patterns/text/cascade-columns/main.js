/**
 * Cascade columns. A pinned contents page whose entries drop into their columns from above,
 * row after row, with the left column leading its neighbours by a small offset. Scroll
 * scrubs one timeline whose total duration is 1, so progress maps across the whole cascade.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ITEM_STEP = 0.105; // timeline gap between successive rows
const ITEM_DUR = 0.26; // timeline length of one entry's drop
const COL_STAGGER = 0.03; // timeline offset between neighbouring columns
const EASE = 'power3.out'; // arrival curve for each entry
// ---------------------------------------------------------------------------------------------

const COLUMNS = [
  {
    name: 'Features',
    entries: [
      'The gravity of slow cuts',
      'Kinetic type after print',
      'Designing the in-between',
      'A field guide to easing',
      'The camera as a pen',
      'Notes on restraint',
      'Type that reads at 4am',
    ],
  },
  {
    name: 'Interviews',
    entries: [
      'Layout as choreography',
      'The last title sequence',
      'Grids that breathe',
      'Type on tape',
      'Cutting the frame',
      'After the fold',
      'The pin and the parade',
    ],
  },
  {
    name: 'Field notes',
    entries: [
      'Twelve frames of truth',
      'The marquee rides again',
      'Scroll is a sentence',
      'Timers and heartbeats',
      'The still that moves',
      'Margins in motion',
      'A case for the loop',
    ],
  },
  {
    name: 'Archive',
    entries: [
      '1968: dot by dot',
      '1974: video walls',
      '1983: the bounce',
      '1996: gif etiquette',
      '2004: the lightbox',
      '2008: the pin',
      '2026: this issue',
    ],
  },
];

const track = document.querySelector('[data-track]');
const columns = document.querySelector('[data-columns]');

// Build the four columns.
COLUMNS.forEach((column, index) => {
  const section = document.createElement('section');
  section.className = 'col';
  const rows = column.entries
    .map(
      (title, row) =>
        `<li class="clip"><div class="entry"><span class="num">${String(row + 1).padStart(2, '0')}</span><span class="title">${title}</span></div></li>`
    )
    .join('');
  section.innerHTML = `<header><span>${column.name}</span><span>${String(index + 1).padStart(2, '0')}</span></header><ul class="entries">${rows}</ul>`;
  columns.appendChild(section);
});

const columnItems = [...document.querySelectorAll('.col')].map((col) => [
  ...col.querySelectorAll('.entry'),
]);

// Starting state lives outside the timeline: the first row of each column is already in
// place, everything after it waits above its clipped mask.
columnItems.forEach((items) => {
  gsap.set(items.slice(1), { yPercent: -115 });
});

// One scrubbed timeline, positioned on a 0-1 scale.
const timeline = gsap.timeline({
  defaults: { ease: EASE },
  scrollTrigger: {
    trigger: track,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
  },
});
columnItems.forEach((items, column) => {
  items.slice(1).forEach((entry, row) => {
    timeline.to(entry, { yPercent: 0, duration: ITEM_DUR }, row * ITEM_STEP + column * COL_STAGGER);
  });
});
