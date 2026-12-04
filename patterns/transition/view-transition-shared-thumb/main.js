/**
 * Shared-element morph with the View Transitions API.
 *
 * Every thumbnail owns a unique `view-transition-name`. Opening a card swaps the grid for the
 * detail view inside `document.startViewTransition` and lends the hero the clicked photo's
 * name: the browser captures both states, crossfades the page through the root pair, and
 * animates the photo's rectangle from its thumbnail slot to the hero. Closing hands the name
 * back, so the hero flies home. Thumbnail and hero share a 16:10 aspect ratio, so the travel
 * is a clean uniform scale with no distortion.
 */

// --- Tunables ---------------------------------------------------------------------------------
const MORPH_DURATION = 2.2; // seconds the shared element travels
const MORPH_EASE = 'cubic-bezier(0.72, 0, 0.28, 1)'; // easing of the shared-element travel
const ROOT_FADE = 0.85; // seconds the surrounding page crossfades
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
root.style.setProperty('--morph-duration', `${MORPH_DURATION}s`);
root.style.setProperty('--morph-ease', MORPH_EASE);
root.style.setProperty('--root-fade', `${ROOT_FADE}s`);

const PHOTOS = [
  {
    src: '/assets/abstract-01.jpg',
    title: 'Chromatic Drift',
    plate: 'Plate 01',
    year: '2019',
    medium: 'Archival pigment print',
    edition: 'Edition of 12',
    desc: 'Two spectra pulled through a wet lens. The colour separates only where the plate was held perfectly still, so the drift you see is the record of a steady hand.',
  },
  {
    src: '/assets/abstract-02.jpg',
    title: 'Dune Study',
    plate: 'Plate 02',
    year: '2020',
    medium: 'Archival pigment print',
    edition: 'Edition of 8',
    desc: 'A wind model rendered until the grain of the paper and the grain of the sand became the same decision. Printed in a single pass, no local dodging.',
  },
  {
    src: '/assets/abstract-03.jpg',
    title: 'Signal Bloom',
    plate: 'Plate 03',
    year: '2021',
    medium: 'Archival pigment print',
    edition: 'Edition of 20',
    desc: 'Interference patterns borrowed from a radio telescope and printed at the scale of a table. The bloom is the moment two sources agreed for one frame.',
  },
  {
    src: '/assets/abstract-04.jpg',
    title: 'Quiet Machine',
    plate: 'Plate 04',
    year: '2022',
    medium: 'Silver gelatin print',
    edition: 'Edition of 12',
    desc: 'The fourth plate records an idle loom: repetition softened by a hand-held exposure. What reads as texture is the machine deciding not to move.',
  },
  {
    src: '/assets/abstract-05.jpg',
    title: 'Field Notes',
    plate: 'Plate 05',
    year: '2024',
    medium: 'Archival pigment print',
    edition: 'Edition of 16',
    desc: 'Contact sheets from a season spent photographing weather at the coast. Kept at working scale, marks and all, because the margins are the diary.',
  },
  {
    src: '/assets/abstract-06.jpg',
    title: 'Glass Weather',
    plate: 'Plate 06',
    year: '2025',
    medium: 'Archival pigment print',
    edition: 'Edition of 8',
    desc: 'Condensation on studio glass, lit from behind and printed without correction. Each sheet carries the humidity of the hour it was exposed.',
  },
];

const gridView = document.querySelector('[data-view="grid"]');
const detailView = document.querySelector('[data-view="detail"]');
const heroImg = document.querySelector('[data-hero-img]');
const heroBits = {
  plate: document.querySelector('[data-hero-plate]'),
  title: document.querySelector('[data-hero-title]'),
  desc: document.querySelector('[data-hero-desc]'),
  year: document.querySelector('[data-hero-year]'),
  medium: document.querySelector('[data-hero-medium]'),
  edition: document.querySelector('[data-hero-edition]'),
};

const runTransition = (swap) => {
  if (!document.startViewTransition) {
    swap();
    return;
  }
  const t = document.startViewTransition(swap);
  t.ready.catch(() => {});
  t.finished.catch(() => {});
};

gridView.addEventListener('click', (event) => {
  const card = event.target.closest('.card');
  if (!card) return;
  const photo = PHOTOS[Number(card.dataset.index)];
  runTransition(() => {
    heroImg.src = photo.src;
    heroImg.alt = photo.title;
    heroImg.style.viewTransitionName = `photo-${card.dataset.index}`;
    heroBits.plate.textContent = `${photo.plate} — ${photo.year}`;
    heroBits.title.textContent = photo.title;
    heroBits.desc.textContent = photo.desc;
    heroBits.year.textContent = photo.year;
    heroBits.medium.textContent = photo.medium;
    heroBits.edition.textContent = photo.edition;
    gridView.hidden = true;
    detailView.hidden = false;
  });
});

document.querySelector('[data-back]').addEventListener('click', () => {
  runTransition(() => {
    heroImg.style.viewTransitionName = 'none';
    detailView.hidden = true;
    gridView.hidden = false;
  });
});
