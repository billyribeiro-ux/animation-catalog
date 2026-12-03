/**
 * Shared-element card expand transition.
 *
 * Uses GSAP Flip to measure a clicked archive card in its grid slot, reparent it directly into
 * the detail page's full-bleed header banner, and morph its bounds and corner radius seamlessly
 * while the surrounding archive recedes and the monograph body enters beneath it.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.1; // seconds for the card-to-header Flip morph
const EASE = 'power2.inOut'; // balanced curve keeping the card visibly mid-expansion
const BODY_DELAY = 0.7; // seconds before the detail page copy begins rising in
const BODY_STAGGER = 0.1; // seconds between detail elements
const HEADER_TITLE_SIZE = '3.6rem'; // display scale once the card becomes the page header
const CARD_TITLE_SIZE = '1.65rem'; // resting scale inside the archive grid
// ---------------------------------------------------------------------------------------------

const EDITIONS = [
  {
    lead: 'Timber ribs filter noon sun into calibrated bands of shadow across an open courtyard gallery.',
    copy: 'Commissioned for the Kyoto autumn pavilion program, this monograph pairs 64 large-format daylight studies with measured acoustic drawings and joinery templates.',
    location: 'Kyoto, Japan',
    year: '2025',
    discipline: 'Spatial Architecture',
    edition: '500 Numbered Copies',
  },
  {
    lead: 'Concentric brass arcs track solar elevation across a cast-plaster rotunda from equinox to solstice.',
    copy: 'Photographed across four consecutive seasons in Basel, Radial Meridian documents how curved light baffles shape reverberation and stillness inside civic rooms.',
    location: 'Basel, Switzerland',
    year: '2025',
    discipline: 'Architectural Sculpture',
    edition: '350 Clothbound Copies',
  },
  {
    lead: 'Refracted ochre light glides along curved mineral walls overlooking the Tagus estuary.',
    copy: 'Compiled during a six-week coastal residency, Amber Horizon pairs pigment swatches with dusk exposure plates printed on uncoated cotton rag stock.',
    location: 'Lisbon, Portugal',
    year: '2026',
    discipline: 'Chromatic Light Study',
    edition: '400 Linen Editions',
  },
];

const indexFade = gsap.utils.toArray('[data-index-fade]');
const slots = gsap.utils.toArray('[data-slot]');
const cards = gsap.utils.toArray('[data-card]');
const detailView = document.querySelector('[data-detail]');
const headerSlot = document.querySelector('[data-header-slot]');
const detailBody = document.querySelector('[data-detail-body]');
const detailItems = gsap.utils.toArray('[data-detail-item]');
const backBtn = document.querySelector('[data-back]');

let activeCard = null;
let activeSlot = null;
let busy = false;

function populateDetail(index) {
  const data = EDITIONS[index];
  detailView.querySelector('[data-lead]').textContent = data.lead;
  detailView.querySelector('[data-copy]').textContent = data.copy;
  detailView.querySelector('[data-spec="location"]').textContent = data.location;
  detailView.querySelector('[data-spec="year"]').textContent = data.year;
  detailView.querySelector('[data-spec="discipline"]').textContent = data.discipline;
  detailView.querySelector('[data-spec="edition"]').textContent = data.edition;
}

function openCard(card) {
  if (busy || activeCard) return;
  busy = true;

  const index = Number(card.dataset.card);
  activeCard = card;
  activeSlot = slots[index];
  populateDetail(index);

  const otherSlots = slots.filter((slot) => slot !== activeSlot);
  const title = card.querySelector('.card-title');
  const state = Flip.getState(card, { props: 'borderRadius' });

  detailView.setAttribute('aria-hidden', 'false');
  headerSlot.appendChild(card);
  card.classList.add('is-header');

  gsap.set(detailView, { autoAlpha: 1, pointerEvents: 'auto' });
  gsap.set(detailBody, { autoAlpha: 0 });
  gsap.set(detailItems, { autoAlpha: 0, y: 26 });

  gsap.to([...indexFade, ...otherSlots], {
    autoAlpha: 0,
    y: 18,
    duration: DURATION * 0.48,
    ease: 'power2.inOut',
    stagger: 0.04,
  });

  gsap.to(title, {
    fontSize: HEADER_TITLE_SIZE,
    duration: DURATION,
    ease: EASE,
  });

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    zIndex: 30,
    onComplete() {
      busy = false;
    },
  });

  gsap.to(detailBody, {
    autoAlpha: 1,
    duration: DURATION * 0.45,
    delay: BODY_DELAY * 0.7,
    ease: 'power2.out',
  });

  gsap.to(detailItems, {
    autoAlpha: 1,
    y: 0,
    duration: DURATION - BODY_DELAY,
    delay: BODY_DELAY,
    stagger: BODY_STAGGER,
    ease: 'power2.out',
  });
}

function closeCard() {
  if (busy || !activeCard) return;
  busy = true;

  const card = activeCard;
  const slot = activeSlot;
  const otherSlots = slots.filter((item) => item !== slot);
  const title = card.querySelector('.card-title');
  const state = Flip.getState(card, { props: 'borderRadius' });

  gsap.to(detailItems, {
    autoAlpha: 0,
    y: 18,
    duration: DURATION * 0.3,
    ease: 'power2.in',
  });
  gsap.to(detailBody, {
    autoAlpha: 0,
    duration: DURATION * 0.35,
    ease: 'power2.in',
  });

  slot.appendChild(card);
  card.classList.remove('is-header');

  gsap.to(title, {
    fontSize: CARD_TITLE_SIZE,
    duration: DURATION,
    ease: EASE,
  });

  Flip.from(state, {
    duration: DURATION,
    ease: EASE,
    absolute: true,
    zIndex: 30,
    onComplete() {
      gsap.set(detailView, { autoAlpha: 0, pointerEvents: 'none' });
      detailView.setAttribute('aria-hidden', 'true');
      activeCard = null;
      activeSlot = null;
      busy = false;
    },
  });

  gsap.to([...indexFade, ...otherSlots], {
    autoAlpha: 1,
    y: 0,
    duration: DURATION * 0.55,
    delay: DURATION * 0.35,
    ease: 'power2.out',
    stagger: 0.04,
  });
}

cards.forEach((card) => {
  card.addEventListener('click', () => openCard(card));
});
backBtn.addEventListener('click', closeCard);
