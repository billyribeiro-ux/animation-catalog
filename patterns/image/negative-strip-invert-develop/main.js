/**
 * Negative strip develop. The frame is built from nine row slices, each holding the photo
 * twice — an orange-masked negative stacked over the positive. Scroll scrubs one timeline:
 * each row wipes open left to right off the film strip and slides the last few percent into
 * place while its negative crossfades into the positive, so the photograph develops row by
 * row. The starting states are set with plain gsap.set calls before the timeline is built.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const ROWS = 9; // row slices the frame is built from
const SPAN = 0.84; // share of the timeline the row run occupies
const WIPE = 0.17; // each row's share of the timeline
const SLIDE = -6; // percent the row content slides in from the strip
const SCRUB = 0.7; // seconds the rows lag behind the scroll
// ---------------------------------------------------------------------------------------------

const rowsHost = document.querySelector('[data-rows]');
const rows = [];
const inners = [];
const negs = [];
const SRC = '/assets/depth-color.jpg';
for (let i = 0; i < ROWS; i++) {
  const row = document.createElement('div');
  row.className = 'row';
  const inner = document.createElement('div');
  inner.className = 'in';
  const pos = document.createElement('img');
  pos.className = 'pos';
  pos.src = SRC;
  pos.alt = '';
  pos.draggable = false;
  pos.style.height = ROWS * 100 + '%';
  pos.style.transform = 'translateY(' + (-i * (100 / ROWS)).toFixed(4) + '%)';
  const neg = pos.cloneNode();
  neg.className = 'neg';
  inner.append(pos, neg);
  row.append(inner);
  rowsHost.append(row);
  rows.push(row);
  inners.push(inner);
  negs.push(neg);
}

const statusEl = document.querySelector('[data-status]');
const devEl = document.querySelector('[data-dev]');

gsap.set(rows, { clipPath: 'inset(0% 100% 0% 0%)' });
gsap.set(inners, { xPercent: SLIDE });

const STAG = (SPAN - WIPE) / (ROWS - 1);

const tl = gsap.timeline({
  defaults: { duration: 1, ease: 'none' },
  scrollTrigger: {
    trigger: '.wrap',
    start: 'top top',
    end: 'bottom bottom',
    scrub: SCRUB,
    onUpdate(self) {
      const p = self.progress;
      devEl.textContent = 'DEV ' + String(Math.round(p * 100)).padStart(3, '0');
      statusEl.textContent = p > 0.98 ? 'FIXED + WASHED' : p > 0.02 ? 'DEVELOPING' : 'UNDEVELOPED';
    },
  },
});

rows.forEach((row, i) => {
  const s = i * STAG;
  tl.to(row, { clipPath: 'inset(0% 0% 0% 0%)', duration: WIPE, ease: 'power1.inOut' }, s)
    .to(inners[i], { xPercent: 0, duration: WIPE, ease: 'power1.out' }, s)
    .to(negs[i], { opacity: 0, duration: WIPE * 0.8, ease: 'power1.inOut' }, s + WIPE * 0.2);
});
tl.to('[data-strip]', { yPercent: -10, duration: SPAN, ease: 'none' }, 0);
