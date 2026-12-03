/**
 * Infinite gallery append loader.
 *
 * A sentinel sits below the grid. When scrolling brings it within NEAR viewports of the
 * bottom, the next pair of plates is requested (a short simulated fetch, spinner lit), the
 * new row fades in with a stagger, and the check runs again in case the reader is already
 * further down. After the last block the loader gives way to an end-of-archive colophon,
 * so the page always settles.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PAGE = 2; // figures appended per load
const LATENCY = 360; // ms of simulated fetch before the row appears
const NEAR = 1.3; // sentinel proximity, in viewports, that triggers a load
const DURATION = 0.85; // seconds for one figure to fade up
const STAGGER = 0.14; // seconds between the two figures
// ---------------------------------------------------------------------------------------------

const PLATES = [
  ['Kelp forest, Tasmania', '1981'],
  ['Limestone terraces, Pamukkale', '1983'],
  ['Frost line, Hokkaidō', '1985'],
  ['Mesa at noon, Colorado', '1987'],
  ['Ice shelf, Disko Bay', '1989'],
  ['Washi folds, Kōchi', '1991'],
  ['Salt evaporation, Ibiza', '1992'],
  ['Last light, the heath', '1994'],
];

const grid = document.querySelector('[data-grid]');
const loader = document.querySelector('[data-loader]');
const sentinel = document.querySelector('[data-sentinel]');
const end = document.querySelector('[data-end]');
const count = document.querySelector('[data-count]');

const TOTAL = PLATES.length + 8; // eight plates are in the initial markup
let next = 9;
let loading = false;

const pad = (n) => String(n).padStart(2, '0');

function figureHTML(n) {
  const [title, year] = PLATES[n - 9];
  const asset = `/assets/abstract-0${(((n - 1) % 8) + 1)}.jpg`;
  return `<figure><div class="ph"><img src="${asset}" alt="${title}" /></div><figcaption><span><b>Plate ${pad(n)}</b> — ${title}</span><span>${year}</span></figcaption></figure>`;
}

function appendPage() {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = Array.from({ length: PAGE }, (_, i) => figureHTML(next + i)).join('');
  next += PAGE;
  grid.appendChild(row);
  gsap.from(row.querySelectorAll('figure'), {
    y: 46,
    autoAlpha: 0,
    duration: DURATION,
    ease: 'power3.out',
    stagger: STAGGER,
  });
}

function check() {
  if (loading || next > TOTAL) return;
  const top = sentinel.getBoundingClientRect().top;
  if (top < window.innerHeight * NEAR) {
    loading = true;
    loader.classList.add('on');
    setTimeout(() => {
      appendPage();
      count.textContent = `${pad(1)}–${pad(next - 1)}`;
      loading = false;
      if (next > TOTAL) {
        loader.hidden = true;
        end.hidden = false;
      } else {
        loader.classList.remove('on');
        check();
      }
    }, LATENCY);
  }
}

window.addEventListener('scroll', check, { passive: true });
window.addEventListener('resize', check);
check();
