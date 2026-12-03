/**
 * Shared-element image zoom transition.
 *
 * Captures the exact bounding rect of a clicked gallery photograph with GSAP Flip, moves that
 * same media node into the full-viewport exhibition backdrop, and zooms it continuously into the
 * next page while curatorial typography enters over a soft gradient scrim.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.9; // seconds for the thumbnail-to-full-bleed Flip zoom
const EASE = 'power2.inOut'; // smooth symmetric curve that shows mid-zoom cleanly
const OVERLAY_DELAY = 0.65; // seconds before exhibition caption and scrim rise in
const GALLERY_FADE_RATIO = 0.45; // fraction of DURATION for the index wall to recede
// ---------------------------------------------------------------------------------------------

const PLATES = [
  {
    kicker: 'Plate 01 · Archival Pigment Print',
    title: 'Chromatic Orbit',
    room: 'North Wing · Room IV',
    note: 'Layered translucent rings exposed through hand-ground optical glass, examining how concentric halos bend warm tungsten across matte baryta paper.',
    dims: '160 × 100 cm · Edition of 7 · Permanent Collection',
  },
  {
    kicker: 'Plate 02 · Silver Gelatin Study',
    title: 'Meridian Field',
    room: 'North Wing · Room IV',
    note: 'A calibrated matrix of pinholes projected onto slow orthochromatic film captures subtle interference ripples across three hours of dusk.',
    dims: '140 × 90 cm · Edition of 5 · Loaned from Zurich',
  },
  {
    kicker: 'Plate 03 · Chromogenic Plate',
    title: 'Spectral Fold',
    room: 'East Pavilion · Room II',
    note: 'Prismatic horizontal refraction split across dual glass planes produces sharp tonal bands that shift intensity with viewing distance.',
    dims: '180 × 110 cm · Edition of 3 · Artist Proof',
  },
  {
    kicker: 'Plate 04 · Contact Lithograph',
    title: 'Basalt Mosaic',
    room: 'East Pavilion · Room II',
    note: 'Mineral pigment blocks registered in twelve successive impressions build a dense geometric relief with restrained specular sheen.',
    dims: '120 × 75 cm · Edition of 9 · Studio Archive',
  },
];

const galleryFade = document.querySelector('[data-gallery-fade]');
const plateButtons = gsap.utils.toArray('[data-plate]');
const exhibition = document.querySelector('[data-exhibition]');
const backdrop = document.querySelector('[data-backdrop]');
const scrim = document.querySelector('[data-scrim]');
const exhibitionItems = gsap.utils.toArray('[data-exhibition-item]');
const returnBtn = document.querySelector('[data-return]');

let activePhoto = null;
let activeSlot = null;
let busy = false;

function populatePlate(index) {
  const plate = PLATES[index];
  exhibition.querySelector('[data-kicker]').textContent = plate.kicker;
  exhibition.querySelector('[data-title]').textContent = plate.title;
  exhibition.querySelector('[data-room]').textContent = plate.room;
  exhibition.querySelector('[data-note]').textContent = plate.note;
  exhibition.querySelector('[data-dims]').textContent = plate.dims;
}

function zoomIntoPlate(index) {
  if (busy || activePhoto) return;
  busy = true;

  const slot = document.querySelector(`[data-plate-slot="${index}"]`);
  const photo = slot.querySelector('[data-photo]');
  const meta = document.querySelector(`[data-plate-meta="${index}"]`);
  const otherPlates = plateButtons.filter((btn) => Number(btn.dataset.plate) !== index);

  activePhoto = photo;
  activeSlot = slot;
  populatePlate(index);

  const state = Flip.getState(photo, { props: 'borderRadius' });

  exhibition.setAttribute('aria-hidden', 'false');
  backdrop.appendChild(photo);
  photo.classList.add('is-zoomed');

  gsap.set(exhibition, { autoAlpha: 1, pointerEvents: 'auto' });
  gsap.set(scrim, { autoAlpha: 0 });
  gsap.set(exhibitionItems, { autoAlpha: 0, y: 24 });

  gsap.to([galleryFade, meta, ...otherPlates], {
    autoAlpha: 0,
    scale: 0.96,
    duration: DURATION * GALLERY_FADE_RATIO,
    ease: 'power2.inOut',
    stagger: 0.03,
  });

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    onComplete() {
      busy = false;
    },
  });

  gsap.to(scrim, {
    autoAlpha: 1,
    duration: DURATION * 0.5,
    delay: OVERLAY_DELAY * 0.75,
    ease: 'power2.out',
  });

  gsap.to(exhibitionItems, {
    autoAlpha: 1,
    y: 0,
    duration: DURATION - OVERLAY_DELAY,
    delay: OVERLAY_DELAY,
    stagger: 0.1,
    ease: 'power2.out',
  });
}

function returnToGallery() {
  if (busy || !activePhoto) return;
  busy = true;

  const photo = activePhoto;
  const slot = activeSlot;
  const index = Number(slot.dataset.plateSlot);
  const meta = document.querySelector(`[data-plate-meta="${index}"]`);
  const otherPlates = plateButtons.filter((btn) => Number(btn.dataset.plate) !== index);

  const state = Flip.getState(photo, { props: 'borderRadius' });

  gsap.to(exhibitionItems, {
    autoAlpha: 0,
    y: 16,
    duration: DURATION * 0.3,
    ease: 'power2.in',
  });
  gsap.to(scrim, {
    autoAlpha: 0,
    duration: DURATION * 0.35,
    ease: 'power2.in',
  });

  slot.appendChild(photo);
  photo.classList.remove('is-zoomed');

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    zIndex: 20,
    onComplete() {
      gsap.set(exhibition, { autoAlpha: 0, pointerEvents: 'none' });
      exhibition.setAttribute('aria-hidden', 'true');
      activePhoto = null;
      activeSlot = null;
      busy = false;
    },
  });

  gsap.to([galleryFade, meta, ...otherPlates], {
    autoAlpha: 1,
    scale: 1,
    duration: DURATION * 0.55,
    delay: DURATION * 0.35,
    ease: 'power2.out',
    stagger: 0.03,
  });
}

plateButtons.forEach((btn) => {
  btn.addEventListener('click', () => zoomIntoPlate(Number(btn.dataset.plate)));
});
returnBtn.addEventListener('click', returnToGallery);
