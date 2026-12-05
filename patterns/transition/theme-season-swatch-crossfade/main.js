/**
 * Season swatch crossfade. Four swatches, four whole-page looks: clicking one tweens the
 * page's CSS custom properties (background, ink, soft and accent), crossfades the stacked
 * plate imagery, and swaps the season word and almanac figures with a rise-and-settle.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CROSSFADE = 2.2; // seconds for palette and imagery to swap
const SWAP = 0.85; // seconds for the season word and figures to change
const EASE = 'power1.inOut';
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
const SEASONS = {
  spring: {
    bg: '#f1efdd', ink: '#1d2b18', soft: '#4d5c42', accent: '#4a8a3f', word: 'Spring',
    hi: '11 °C', light: '13 h 40 m', note: 'Sap rise',
    plate: 'Plate I — overlapping canopies, gouache on cotton',
    copy: 'Willow breaks first, then the larch. Ground thaws from the south-facing banks and the first coulees fill with meltwater.',
  },
  summer: {
    bg: '#fbf2df', ink: '#2a1c0e', soft: '#6b543a', accent: '#d9642a', word: 'Summer',
    hi: '24 °C', light: '16 h 05 m', note: 'Drought watch',
    plate: 'Plate II — halftone field at noon, one-dot black',
    copy: 'Long light and short grass. The hay meadows cut in the last week of June and swallows work the evening channels.',
  },
  autumn: {
    bg: '#efe6d6', ink: '#241a10', soft: '#5e4d38', accent: '#b8451a', word: 'Autumn',
    hi: '13 °C', light: '10 h 22 m', note: 'Leaf fall',
    plate: 'Plate III — rust arcs on cream, ink and compass',
    copy: 'Rowan goes red before the birch turns. Field mice run the stone walls and the first geese cross high at dawn.',
  },
  winter: {
    bg: '#e7ecf3', ink: '#101a2b', soft: '#45526b', accent: '#3d6ea5', word: 'Winter',
    hi: '−2 °C', light: '6 h 12 m', note: 'First frost',
    plate: 'Plate IV — blue mesh at dusk, oil on glass',
    copy: 'Hoarfrost holds until ten. The loch skins over at the edges and tracks run crisp along the shingle to the bothy.',
  },
};
// ---------------------------------------------------------------------------------------------

const root = document.documentElement;
const swatches = [...document.querySelectorAll('.swatch')];
const layers = [...document.querySelectorAll('[data-layer]')];
const word = document.querySelector('[data-word]');
const copy = document.querySelector('[data-copy]');
const hi = document.querySelector('[data-hi]');
const light = document.querySelector('[data-light]');
const note = document.querySelector('[data-note]');
const plate = document.querySelector('[data-plate]');
const figures = [copy, hi, light, note, plate];

let current = 'winter';
let wordTl = null;

const setTexts = (d) => {
  word.textContent = d.word;
  copy.textContent = d.copy;
  hi.textContent = d.hi;
  light.textContent = d.light;
  note.textContent = d.note;
  plate.textContent = d.plate;
};

const setSeason = (name, instant = false) => {
  if (name === current && !instant) return;
  const data = SEASONS[name];
  current = name;
  swatches.forEach((s) => s.classList.toggle('active', s.dataset.season === name));
  if (instant) {
    gsap.set(root, { '--bg': data.bg, '--ink': data.ink, '--soft': data.soft, '--accent': data.accent });
    layers.forEach((img, i) => gsap.set(img, { autoAlpha: SEASON_ORDER[i] === name ? 1 : 0 }));
    setTexts(data);
    return;
  }
  gsap.to(root, {
    '--bg': data.bg, '--ink': data.ink, '--soft': data.soft, '--accent': data.accent,
    duration: CROSSFADE, ease: EASE, overwrite: 'auto',
  });
  layers.forEach((img, i) => {
    gsap.to(img, {
      autoAlpha: SEASON_ORDER[i] === name ? 1 : 0,
      duration: CROSSFADE * 0.9, ease: 'power2.inOut', overwrite: 'auto',
    });
  });
  if (wordTl) wordTl.kill();
  wordTl = gsap.timeline();
  wordTl
    .to(word, { yPercent: -26, autoAlpha: 0, duration: SWAP * 0.4, ease: 'power2.in' }, 0)
    .to(figures, { autoAlpha: 0, duration: 0.22, ease: 'power1.in' }, 0)
    .add(() => setTexts(data))
    .fromTo(word, { yPercent: 30, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: SWAP * 0.55, ease: 'power2.out' }, SWAP * 0.45)
    .to(figures, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, SWAP * 0.45);
};

swatches.forEach((s) => s.addEventListener('click', () => setSeason(s.dataset.season)));
setSeason('winter', true);
