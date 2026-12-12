/**
 * Palimpsest underghost reveal: the fresh over-text is scraped away left to right in a
 * fine plaster dust, then a band of raking light sweeps the vellum and the erased
 * under-text ghosts through in iron-gall brown. One scrubbed ScrollTrigger timeline drives
 * the scrape (a clip-path wipe on two complementary copies of the over-text), the light
 * sweep and the ghost's opacity; a small canvas throws dust off the moving scrape edge.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 1.0; // seconds the reveal lags behind the scroll
const SCRAPE_FROM = 0.2; // timeline moment the scraper lands
const SCRAPE_TO = 0.58; // timeline moment the vellum is clean
const LIGHT_FROM = 0.6; // the raking light enters
const LIGHT_TO = 0.9; // the light comes to rest
const GHOST_FROM = 0.64; // the under-text starts to ghost through
const GHOST_OPACITY = 0.78; // how strongly the old hand returns
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('.stage');
const column = document.querySelector('[data-column]');
const over = document.querySelector('[data-over]');
const bruise = document.querySelector('[data-bruise]');
const under = document.querySelector('[data-under]');
const light = document.querySelector('[data-light]');
const pile = document.querySelector('[data-pile]');
const raw = document.querySelector('[data-raw]');
const note = document.querySelector('[data-note]');
const dustCanvas = document.querySelector('[data-dust]');
const dustCtx = dustCanvas.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 1.5);

// The scrape edge position, 0-100, is driven by the timeline and read by the dust loop.
const scrape = { L: 0 };
let timeline = null;

function layout() {
  dustCanvas.width = Math.round(stage.clientWidth * DPR);
  dustCanvas.height = Math.round(stage.clientHeight * DPR);
  dustCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

function build() {
  if (timeline) {
    if (timeline.scrollTrigger) timeline.scrollTrigger.kill();
    timeline.kill();
  }
  gsap.set(over, { clipPath: 'inset(0% 0% 0% 0%)' });
  gsap.set(bruise, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(under, { opacity: 0, y: 0, filter: 'blur(2.2px)' });
  gsap.set(light, { xPercent: -62, opacity: 0 });
  gsap.set(pile, { opacity: 0 });
  gsap.set(raw, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(note, { autoAlpha: 0 });
  scrape.L = 0;

  const applyScrape = () => {
    gsap.set(over, { clipPath: `inset(0% 0% 0% ${scrape.L}%)` });
    gsap.set(bruise, { clipPath: `inset(0% ${100 - scrape.L}% 0% 0%)` });
    gsap.set(raw, { clipPath: `inset(0% ${100 - scrape.L}% 0% 0%)` });
    // The pile of scraped ink and plaster travels with the edge and stays put in the stills.
    const colRect = column.getBoundingClientRect();
    const stRect = stage.getBoundingClientRect();
    const edgeX = colRect.left - stRect.left + (colRect.width * scrape.L) / 100;
    const pileW = Math.min(180, (colRect.width * scrape.L) / 100);
    pile.style.left = `${edgeX - pileW}px`;
    pile.style.width = `${pileW}px`;
    pile.style.top = `${colRect.top - stRect.top}px`;
    pile.style.height = `${colRect.height}px`;
    gsap.set(pile, { opacity: scrape.L > 1 && scrape.L < 99 ? 1 : 0 });
  };

  timeline = gsap.timeline({
    defaults: { duration: 1 },
    scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
  });

  timeline.to(
    scrape,
    {
      L: 100,
      duration: SCRAPE_TO - SCRAPE_FROM,
      ease: 'power1.out',
      onUpdate: applyScrape,
    },
    SCRAPE_FROM
  );
  timeline.to(light, { opacity: 1, duration: 0.05, ease: 'none' }, LIGHT_FROM);
  timeline.to(light, { xPercent: 16, duration: LIGHT_TO - LIGHT_FROM, ease: 'power1.inOut' }, LIGHT_FROM);
  timeline.to(under, { opacity: GHOST_OPACITY, y: -16, duration: 0.26, ease: 'power1.in' }, GHOST_FROM);
  timeline.to(under, { filter: 'blur(1.1px)', duration: LIGHT_TO - GHOST_FROM, ease: 'power1.out' }, GHOST_FROM);
  timeline.to(note, { autoAlpha: 1, duration: 0.06, ease: 'power2.out' }, 0.88);
}

// Plaster dust hangs in the air around the scrape edge. Its positions are a pure function
// of the edge position, so the cloud travels with the scraper and the settled mid frame
// still shows the scraping in progress.
const h1 = (i, s) => {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
function drawDust() {
  const stRect = stage.getBoundingClientRect();
  const colRect = column.getBoundingClientRect();
  dustCtx.clearRect(0, 0, stage.clientWidth, stage.clientHeight);
  const L = scrape.L;
  if (L <= 0.5 || L >= 99.5) return;
  const edgeX = colRect.left - stRect.left + (colRect.width * L) / 100;
  const colTop = colRect.top - stRect.top;
  for (let i = 0; i < 220; i++) {
    const side = h1(i, 1) < 0.72 ? -1 : 1; // most dust hangs on the scraped side
    const spread = 18 + h1(i, 2) * 230;
    const x = edgeX + side * spread + (h1(i, 3) - 0.5) * 26;
    const y = colTop + h1(i, 4) * colRect.height + (h1(i, 5) - 0.5) * 44;
    const s = 0.8 + h1(i, 6) * 2.6;
    dustCtx.globalAlpha = 0.35 + h1(i, 7) * 0.6;
    dustCtx.fillStyle = h1(i, 8) < 0.6 ? '#faf6ec' : '#9c8a70';
    dustCtx.fillRect(x, y, s, s);
  }
  dustCtx.globalAlpha = 1;
}

function loop() {
  drawDust();
  requestAnimationFrame(loop);
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    layout();
    build();
  }, 180);
});

layout();
requestAnimationFrame(loop);
document.fonts.ready.then(build);
