/**
 * Pagination with an odometer readout. Each digit is a clipped window on a vertical strip of
 * 0–9 repeated twice; paging tweens a strip by as many cells as its digit must travel. Wheels
 * move in the direction of travel, a wheel whose digit does not change stays still, and the
 * tens wheel starts late so it lands just as the units pass nine.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PER_PAGE = 8; // issues on a page
const ISSUES = 96; // issues in the archive
const ROLL = 1; // seconds for the wheels to settle
const LAG = 0.42; // seconds a higher wheel waits before it starts
const SWAP = 0.5; // seconds before the new page of issues arrives
const STAGGER = 0.03; // seconds between incoming issues
const EASE = 'power4.inOut';
// ---------------------------------------------------------------------------------------------

const grid = document.querySelector('[data-grid]');
const pages = document.querySelector('[data-pages]');
const range = document.querySelector('[data-range]');
const strips = gsap.utils.toArray('[data-wheel]');
const last = ISSUES / PER_PAGE - 1;
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const THEMES = ['Slow', 'Signal', 'Salt', 'Field', 'Border', 'Harvest', 'Quiet', 'Tide', 'Common', 'After', 'Loud', 'Winter Light'];
const ART = ['abstract-02.jpg', 'abstract-07.jpg', 'abstract-03.jpg', 'abstract-08.jpg', 'abstract-05.jpg', 'abstract-04.jpg', 'abstract-01.jpg', 'abstract-06.jpg'];
const pad = (value, length = 2) => String(value).padStart(length, '0');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);
let current = 0;

// Two wheels of 0–9 (twice, so there is room to roll either way) and one button per page.
strips.forEach((strip) => {
  strip.innerHTML = Array.from({ length: 20 }, (_, i) => `<span>${i % 10}</span>`).join('');
});
pages.innerHTML = Array.from({ length: last + 1 }, (_, i) => `<button class="page-number" type="button" data-page="${i}">${i + 1}</button>`).join('');

function render(page) {
  const first = page * PER_PAGE;
  grid.innerHTML = Array.from({ length: PER_PAGE }, (_, i) => {
    const n = first + i;
    const art = ART[(n + page * 3) % ART.length];
    return `<article class="issue">
      <img src="/assets/${art}" alt="" width="1600" height="1000" />
      <div class="issue__meta"><span>No. ${pad(n + 1, 3)}</span><h2>${THEMES[n % THEMES.length]}</h2><p>${SEASONS[n % 4]} ${2002 + Math.floor(n / 4)}</p></div>
    </article>`;
  }).join('');
  range.textContent = `Issues ${pad(first + 1, 3)}–${pad(first + PER_PAGE, 3)} of ${ISSUES}`;
  gsap.fromTo(
    grid.children,
    { y: 16, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: seconds(0.6), ease: 'power3.out', stagger: seconds(STAGGER) },
  );
}

function roll(strip, from, to, direction, at, duration) {
  const steps = direction > 0 ? (to - from + 10) % 10 : (from - to + 10) % 10;
  if (!steps) return; // a wheel whose digit does not change stays still
  const start = direction > 0 ? from : from + 10;
  const end = direction > 0 ? from + steps : from + 10 - steps;
  // 20 cells on a strip: one cell is 5% of its height.
  gsap.fromTo(strip, { yPercent: -start * 5 }, { yPercent: -end * 5, duration, ease: EASE, delay: at });
}

function goTo(page) {
  page = gsap.utils.clamp(0, last, page);
  if (page === current) return;
  const direction = page > current ? 1 : -1;
  const from = pad(current + 1); // pages are numbered from 01
  const to = pad(page + 1);
  current = page;

  [...to].forEach((digit, i) => {
    const higher = to.length - 1 - i; // 0 for the units wheel, 1 for the tens
    roll(strips[i], Number(from[i]), Number(digit), direction, seconds(higher * LAG), seconds(ROLL - higher * LAG));
  });
  gsap
    .timeline()
    .to(grid.children, { autoAlpha: 0, y: -12, duration: seconds(0.22), ease: 'power2.in', stagger: 0.01 }, 0)
    .add(() => render(page), seconds(SWAP));

  pages.querySelectorAll('[data-page]').forEach((button, i) => {
    button.classList.toggle('is-current', i === page);
    button.setAttribute('aria-current', String(i === page));
  });
  document.querySelector('[data-prev]').disabled = page === 0;
  document.querySelector('[data-next]').disabled = page === last;
}

pages.addEventListener('click', (event) => {
  const button = event.target.closest('[data-page]');
  if (button) goTo(Number(button.dataset.page));
});
document.querySelector('[data-prev]').addEventListener('click', () => goTo(current - 1));
document.querySelector('[data-next]').addEventListener('click', () => goTo(current + 1));

gsap.set(strips, { yPercent: (i) => -Number(pad(current + 1)[i]) * 5 });
render(0);
pages.firstElementChild.classList.add('is-current');
pages.firstElementChild.setAttribute('aria-current', 'true');
document.querySelector('[data-prev]').disabled = true;
