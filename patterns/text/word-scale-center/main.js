/**
 * Word scale center: editorial lines are split into words whose scale, brightness and warm gold
 * tint swell smoothly via a Gaussian bell curve as each word crosses the viewport centerline.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(ScrollTrigger, SplitText);

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SCALE = 0.68; // scale of words far outside the focal band
const PEAK_SCALE = 1.34; // peak scale when a word crosses the viewport center
const BASE_OPACITY = 0.24; // opacity of outer resting words
const BAND_RADIUS = 170; // px half-width of the Gaussian vertical focal band
const READING_TILT = 0.14; // subtle horizontal phase bias so words crest left-to-right
const INK_REST = '#cfc9bd'; // resting word color
const INK_PEAK = '#f2b857'; // highlight color right at viewport center
// ---------------------------------------------------------------------------------------------

const rows = [...document.querySelectorAll('[data-line]')];
const focalEl = document.querySelector('[data-focal]');
const progressEl = document.querySelector('[data-progress]');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mixColor = gsap.utils.interpolate(INK_REST, INK_PEAK);

let items = [];

function measure() {
  const scrollY = window.scrollY;
  items.forEach((item) => {
    gsap.set(item.el, { scale: 1 });
  });
  items.forEach((item) => {
    const rect = item.el.getBoundingClientRect();
    item.docX = rect.left + rect.width * 0.5;
    item.docY = rect.top + scrollY + rect.height * 0.5;
  });
}

function render() {
  const vh = window.innerHeight;
  const vw = window.innerWidth;
  const centerY = vh * 0.5;
  const scrollY = window.scrollY;
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  const progress = Math.max(0, Math.min(1, scrollY / maxScroll));
  progressEl.textContent = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;

  let bestItem = null;
  let bestFocus = -1;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const viewY = item.docY - scrollY;
    const bias = (item.docX - vw * 0.5) * READING_TILT;
    const dist = viewY + bias - centerY;
    const focus = Math.exp(-((dist / BAND_RADIUS) ** 2));
    const scale = BASE_SCALE + (PEAK_SCALE - BASE_SCALE) * focus;
    const opacity = BASE_OPACITY + (1 - BASE_OPACITY) * Math.pow(focus, 0.72);
    const tint = Math.max(0, Math.min(1, (focus - 0.52) / 0.48));

    gsap.set(item.el, {
      scale,
      opacity,
      color: mixColor(tint),
    });

    if (focus > bestFocus) {
      bestFocus = focus;
      bestItem = item;
    }
  }

  if (bestItem) {
    const peakNow = BASE_SCALE + (PEAK_SCALE - BASE_SCALE) * bestFocus;
    focalEl.textContent = `${bestItem.text.toUpperCase()} · ${peakNow.toFixed(2)}×`;
  }
}

document.fonts.ready.then(() => {
  const splits = rows.map((row) =>
    SplitText.create(row, {
      type: 'words',
      wordsClass: 'focus-word',
    })
  );

  items = splits.flatMap((split) =>
    split.words.map((el) => ({
      el,
      text: el.textContent.trim(),
      docX: 0,
      docY: 0,
    }))
  );

  if (reduced) {
    gsap.set(
      items.map((i) => i.el),
      { scale: 1, opacity: 1, color: INK_REST }
    );
    return;
  }

  measure();
  render();

  ScrollTrigger.create({
    start: 0,
    end: 'max',
    onUpdate: render,
  });

  window.addEventListener('resize', () => {
    measure();
    render();
  });
});
