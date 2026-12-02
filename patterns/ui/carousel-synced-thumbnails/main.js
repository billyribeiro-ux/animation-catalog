/**
 * Carousel synced with a thumbnail filmstrip.
 *
 * Clicking any thumbnail or stepping with Prev/Next slides the main hero track while GSAP
 * Flip smoothly animates the active frame indicator across the thumbnail strip in lockstep,
 * paired with a subtle zoom settle on the incoming hero plate.
 */
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.75; // seconds for both hero slide and thumbnail FLIP indicator
const EASE = 'power2.inOut'; // shared curve keeping hero stage and thumbnail ring synchronized
const ZOOM_FROM = 1.1; // subtle scale settle on the incoming hero image
// ---------------------------------------------------------------------------------------------

const PLATES = [
  {
    series: 'SERIES 01 · PIGMENT',
    title: 'Solar Veil',
    desc: 'Selecting any frame on the lower filmstrip drives the main viewport and FLIP-glides the coral selection frame across the strip in lockstep.',
    medium: 'Cast Dichroic Glass',
    format: '1600 × 1000 Archive',
  },
  {
    series: 'SERIES 02 · ACOUSTIC',
    title: 'Radial Arch',
    desc: 'Concentric ribs sweep past the viewport while the thumbnail indicator travels at the exact same duration and easing curve.',
    medium: 'Brushed Alloy Ribbing',
    format: '1600 × 1000 Archive',
  },
  {
    series: 'SERIES 03 · LINEAR',
    title: 'Louver Study',
    desc: 'Fine parallel stripes accentuate horizontal travel across intermediate plates as the active outline glides across the filmstrip.',
    medium: 'Anodized Aluminum',
    format: '1600 × 1000 Archive',
  },
  {
    series: 'SERIES 04 · RELIEF',
    title: 'Dune Relief',
    desc: 'Warm mineral shadows reveal low-angle contour ridges once the hero viewport eases gently into the selected frame.',
    medium: 'Sculpted Limestone',
    format: '1600 × 1000 Archive',
  },
  {
    series: 'SERIES 05 · OPTICS',
    title: 'Orbital Lens',
    desc: 'Layered circular apertures bring high-contrast depth to the lightbox stage as the thumbnail preview brightens into focus.',
    medium: 'Optical Crown Glass',
    format: '1600 × 1000 Archive',
  },
  {
    series: 'SERIES 06 · CERAMIC',
    title: 'Tessera Wall',
    desc: 'Glazed stoneware color blocks complete the six-plate study before wrapping cleanly back to the opening frame.',
    medium: 'Kiln-Fired Ceramic',
    format: '1600 × 1000 Archive',
  },
];

const heroTrack = document.querySelector('[data-hero-track]');
const heroImgs = [...document.querySelectorAll('[data-hero-slide] img')];
const thumbs = [...document.querySelectorAll('.thumb')];
const indicator = document.querySelector('[data-indicator]');
const currentEl = document.querySelector('[data-current]');
const seriesEl = document.querySelector('[data-series]');
const titleEl = document.querySelector('[data-title]');
const descEl = document.querySelector('[data-desc]');
const mediumEl = document.querySelector('[data-medium]');
const formatEl = document.querySelector('[data-format]');
const prevBtn = document.querySelector('[data-prev]');
const nextBtn = document.querySelector('[data-next]');

let activeIndex = 0;
let trackTween = null;

function updateMeta(index) {
  const plate = PLATES[index];
  currentEl.textContent = String(index + 1).padStart(2, '0');
  seriesEl.textContent = plate.series;
  titleEl.textContent = plate.title;
  descEl.textContent = plate.desc;
  mediumEl.textContent = plate.medium;
  formatEl.textContent = plate.format;
  thumbs.forEach((thumb, i) => thumb.classList.toggle('is-active', i === index));
}

function selectSlide(targetIndex) {
  const nextIndex = (targetIndex + PLATES.length) % PLATES.length;
  if (nextIndex === activeIndex) return;

  const flipState = Flip.getState(indicator);
  thumbs[nextIndex].querySelector('[data-frame]').prepend(indicator);

  activeIndex = nextIndex;
  updateMeta(activeIndex);

  if (trackTween) trackTween.kill();

  trackTween = gsap.timeline();
  trackTween.to(
    heroTrack,
    {
      xPercent: -activeIndex * 100,
      duration: DURATION,
      ease: EASE,
    },
    0,
  );
  trackTween.fromTo(
    heroImgs[activeIndex],
    { scale: ZOOM_FROM },
    { scale: 1, duration: DURATION, ease: EASE },
    0,
  );

  Flip.from(flipState, {
    duration: DURATION,
    ease: EASE,
    simple: true,
    overwrite: true,
  });
}

thumbs.forEach((thumb) => {
  thumb.addEventListener('click', () => selectSlide(Number(thumb.dataset.index)));
});

prevBtn.addEventListener('click', () => selectSlide(activeIndex - 1));
nextBtn.addEventListener('click', () => selectSlide(activeIndex + 1));

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') selectSlide(activeIndex + 1);
  if (event.key === 'ArrowLeft') selectSlide(activeIndex - 1);
});

updateMeta(0);
