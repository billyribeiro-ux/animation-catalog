/**
 * FLIP list-to-detail shared-element transition: reparents the selected edition's artwork
 * container directly into the full-stage detail view and animates its geometry with GSAP Flip
 * while sibling rows recede and editorial metadata staggers into place.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // seconds for the shared artwork to expand into the detail slot
const EASE = 'power2.inOut'; // smooth symmetric travel visible throughout mid-flight
const COPY_DELAY = 0.72; // seconds before detail typography begins staggering in
const COPY_STAGGER = 0.14; // seconds between detail copy blocks
// ---------------------------------------------------------------------------------------------

const EDITIONS = [
  {
    kicker: 'EDITION 01 / 25 · ARCHIVAL FOLIO',
    title: 'Chromatic Arc Study IV',
    desc: 'Sweeping bands of cobalt and warm amber intersect across matte rag stock, pressed in eleven archival pigment passes to hold deep tonal transitions without surface glare.',
    artist: 'Sora Lindqvist',
    size: '70 × 100 cm',
    medium: '11-ink pigment giclée',
    price: '$1,450 · Framed',
  },
  {
    kicker: 'EDITION 02 / 18 · MINERAL SERIES',
    title: 'Ochre Dune Relief',
    desc: 'Layered earth pigments printed over blind-debossed contours create shifting shadows as daylight moves across the sheet.',
    artist: 'Mateo Alcaraz',
    size: '60 × 90 cm',
    medium: 'Mineral pigment & deboss',
    price: '$1,800 · Unframed',
  },
  {
    kicker: 'EDITION 03 / 30 · KYOTO PRESS',
    title: 'Concentric Meridian II',
    desc: 'Hand-pulled silkscreen geometry registered on warm dyed mulberry paper, balancing razor-sharp ink edges with organic fiber.',
    artist: 'Hana Takahashi',
    size: '80 × 80 cm',
    medium: 'Silkscreen on Kozo',
    price: '$1,200 · Framed',
  },
  {
    kicker: 'EDITION 04 / 15 · INTAGLIO',
    title: 'Lattice Resonance',
    desc: 'Dense dot matrices etched into photopolymer plates produce a velvety halftone field that vibrates optically at viewing distance.',
    artist: 'Jules Vermeer',
    size: '50 × 70 cm',
    medium: 'Photopolymer gravure',
    price: '$2,100 · Framed',
  },
];

const cards = [...document.querySelectorAll('[data-card]')];
const listView = document.querySelector('[data-list-view]');
const detailView = document.querySelector('[data-detail-view]');
const detailSlot = document.querySelector('[data-detail-slot]');
const detailItems = [...document.querySelectorAll('[data-detail-item]')];
const closeBtn = document.querySelector('[data-close-detail]');

let activeCard = null;
let activeArtwork = null;
let busy = false;

function populateDetail(index) {
  const item = EDITIONS[index];
  detailView.querySelector('[data-detail-kicker]').textContent = item.kicker;
  detailView.querySelector('[data-detail-title]').textContent = item.title;
  detailView.querySelector('[data-detail-desc]').textContent = item.desc;
  detailView.querySelector('[data-spec-artist]').textContent = item.artist;
  detailView.querySelector('[data-spec-size]').textContent = item.size;
  detailView.querySelector('[data-spec-medium]').textContent = item.medium;
  detailView.querySelector('[data-spec-price]').textContent = item.price;
}

function openDetail(card) {
  if (busy || activeCard) return;
  busy = true;
  activeCard = card;
  activeArtwork = card.querySelector('[data-artwork]');
  populateDetail(Number(card.dataset.card));

  // Capture artwork bounds inside the list before moving it to the detail stage.
  const state = Flip.getState(activeArtwork, { props: 'borderRadius' });

  detailView.classList.add('is-open');
  detailView.setAttribute('aria-hidden', 'false');
  detailSlot.appendChild(activeArtwork);

  gsap.set(detailItems, { autoAlpha: 0, y: 26 });

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  tl.to(listView, { autoAlpha: 0, scale: 0.96, duration: 0.75, ease: 'power2.inOut' }, 0)
    .to(detailView, { autoAlpha: 1, duration: 0.85, ease: 'power2.out' }, 0.05)
    .add(
      Flip.from(state, {
        duration: DURATION,
        ease: EASE,
        absolute: true,
        zIndex: 30,
      }),
      0
    )
    .to(
      detailItems,
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.85,
        stagger: COPY_STAGGER,
        ease: 'power2.out',
      },
      COPY_DELAY
    );
}

function closeDetail() {
  if (busy || !activeCard || !activeArtwork) return;
  busy = true;

  const returnSlot = activeCard.querySelector('[data-slot]');
  const state = Flip.getState(activeArtwork, { props: 'borderRadius' });
  returnSlot.appendChild(activeArtwork);

  const tl = gsap.timeline({
    onComplete() {
      detailView.classList.remove('is-open');
      detailView.setAttribute('aria-hidden', 'true');
      activeCard = null;
      activeArtwork = null;
      busy = false;
    },
  });

  tl.to(detailItems, { autoAlpha: 0, y: 16, duration: 0.45, stagger: 0.05, ease: 'power2.in' }, 0)
    .to(detailView, { autoAlpha: 0, duration: 0.85, ease: 'power2.inOut' }, 0.25)
    .to(listView, { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'power2.out' }, 0.35)
    .add(
      Flip.from(state, {
        duration: DURATION * 0.85,
        ease: EASE,
        absolute: true,
        zIndex: 30,
      }),
      0.1
    );
}

cards.forEach((card) => {
  card.addEventListener('click', () => openDetail(card));
});
closeBtn.addEventListener('click', closeDetail);
