/**
 * Morphing blob backdrop: a soft organic SVG silhouette behind a pinned editorial card morphs
 * smoothly through three sculpted contours and gradient palettes as scroll advances.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(ScrollTrigger, MorphSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.7; // seconds the blob morph lags behind scroll
const SHAPES = [
  // 01: Broad horizontal solar pebble
  'M 210 340 C 210 175 385 110 610 120 C 855 130 1015 215 1000 375 C 985 530 825 600 585 595 C 345 590 210 505 210 340 Z',
  // 02: Tall diagonal botanical arch with asymmetric upper lobe
  'M 340 165 C 460 35 765 40 875 180 C 985 320 915 475 975 590 C 835 675 570 665 405 565 C 240 465 220 295 340 165 Z',
  // 03: Sweeping twin-lobed tidal crest
  'M 135 450 C 165 260 330 230 495 160 C 660 90 925 85 1055 245 C 1155 370 1040 595 820 565 C 600 535 470 655 275 615 C 155 590 115 560 135 450 Z',
];
const HALO_SHAPES = [
  'M 178 335 C 178 150 370 82 615 92 C 885 104 1048 198 1032 378 C 1016 556 842 630 580 624 C 318 618 178 520 178 335 Z',
  'M 312 142 C 446 12 784 18 906 168 C 1022 314 948 486 1010 612 C 854 702 558 692 380 586 C 204 478 184 274 312 142 Z',
  'M 104 456 C 138 242 314 206 490 130 C 668 54 950 54 1086 226 C 1192 362 1068 624 830 592 C 594 560 460 684 252 642 C 122 614 82 574 104 456 Z',
];
const PALETTES = [
  ['#e96443', '#f3b267'],
  ['#249c8f', '#e8c468'],
  ['#3c5fe6', '#e65c9c'],
];
// ---------------------------------------------------------------------------------------------

const STATES = [
  {
    index: 'STATE 01 / 03',
    title: 'Organic <em>Continuity</em>',
    copy: 'A broad horizontal contour anchors the pinned card in warm terracotta light, setting a calm opening mass across the frame.',
    contour: 'CURVATURE · SOLAR PEBBLE',
  },
  {
    index: 'STATE 02 / 03',
    title: 'Botanical <em>Tension</em>',
    copy: 'Midway down the track, control points pull upward into a sweeping asymmetric arch while the gradient cools toward mineral jade.',
    contour: 'CURVATURE · BOTANICAL ARCH',
  },
  {
    index: 'STATE 03 / 03',
    title: 'Tidal <em>Release</em>',
    copy: 'The closing silhouette opens into a wide twin-lobed wave in cobalt and rose, framing the editorial card with brisk diagonal flow.',
    contour: 'CURVATURE · TIDAL CREST',
  },
];

const mainPath = document.querySelector('[data-blob-main]');
const haloPath = document.querySelector('[data-blob-halo]');
const stopA = document.querySelector('[data-stop-a]');
const stopB = document.querySelector('[data-stop-b]');
const indexEl = document.querySelector('[data-index]');
const titleEl = document.querySelector('[data-title]');
const copyEl = document.querySelector('[data-copy]');
const contourEl = document.querySelector('[data-contour]');
const pills = [...document.querySelectorAll('[data-pill]')];

// Set starting geometry cleanly before ScrollTrigger builds.
mainPath.setAttribute('d', SHAPES[0]);
haloPath.setAttribute('d', HALO_SHAPES[0]);
stopA.setAttribute('stop-color', PALETTES[0][0]);
stopB.setAttribute('stop-color', PALETTES[0][1]);

let activeIdx = 0;
function syncCard(progress) {
  const nextIdx = progress < 0.34 ? 0 : progress < 0.72 ? 1 : 2;
  if (nextIdx === activeIdx) return;
  activeIdx = nextIdx;
  const info = STATES[activeIdx];
  indexEl.textContent = info.index;
  titleEl.innerHTML = info.title;
  copyEl.textContent = info.copy;
  contourEl.textContent = info.contour;
  pills.forEach((pill, i) => pill.classList.toggle('active', i === activeIdx));
}

const timeline = gsap.timeline({
  defaults: { ease: 'power1.inOut' },
  scrollTrigger: {
    trigger: '[data-track]',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      syncCard(self.progress);
    },
  },
});

const proxy = { value: 0 };
timeline.to(proxy, { value: 1, duration: 1, ease: 'none' }, 0);

// Segment 1: Shape 0 -> Shape 1 (0.0 to 0.5)
timeline.to(mainPath, { morphSVG: SHAPES[1], duration: 0.5 }, 0);
timeline.to(haloPath, { morphSVG: HALO_SHAPES[1], duration: 0.5 }, 0);
timeline.to(stopA, { attr: { 'stop-color': PALETTES[1][0] }, duration: 0.5 }, 0);
timeline.to(stopB, { attr: { 'stop-color': PALETTES[1][1] }, duration: 0.5 }, 0);

// Segment 2: Shape 1 -> Shape 2 (0.5 to 1.0)
timeline.to(mainPath, { morphSVG: SHAPES[2], duration: 0.5 }, 0.5);
timeline.to(haloPath, { morphSVG: HALO_SHAPES[2], duration: 0.5 }, 0.5);
timeline.to(stopA, { attr: { 'stop-color': PALETTES[2][0] }, duration: 0.5 }, 0.5);
timeline.to(stopB, { attr: { 'stop-color': PALETTES[2][1] }, duration: 0.5 }, 0.5);
