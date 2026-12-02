/**
 * Flip book. The right-hand stack is a set of pages hinged on the centre spine; a scrubbed
 * progress value turns them one after another by setting each page's rotateY directly, so the
 * same pass can swap a page's depth once it passes vertical, light its faces by lift angle and
 * throw a cast shadow on the page beneath.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const SCRUB = 0.6; // seconds a page lags behind the scroll
const LEAD = 0.14; // share of the track before the first page turns
const TURN = 0.22; // share of the track one page takes to turn
const GAP = 0.06; // share of the track a spread holds before the next turn
const EASE = 'sine.inOut'; // shape of one turn: slow lift, quick fall, soft landing
const PLATES = [
  { file: 'abstract-07', title: 'Overlap', year: 2023, medium: 'Risograph, four passes', note: 'Translucent circles printed wet on wet, so every crossing makes a colour of its own.' },
  { file: 'abstract-05', title: 'Dunes', year: 2024, medium: 'Screen print, five inks', note: 'Five inks laid down by hand, each one a ridge. The eye walks the crests from the pale sky down to the last dark fold.' },
  { file: 'abstract-06', title: 'Signal', year: 2022, medium: 'Risograph, two colours', note: 'A broadcast cut into strips, with the white of the page doing most of the talking.' },
  { file: 'abstract-08', title: 'Tessera', year: 2025, medium: 'Screen print, eight inks', note: 'A grid that refuses to sit still: every tile turned a few degrees until the field began to shimmer.' },
];
// ---------------------------------------------------------------------------------------------

const book = document.querySelector('[data-book]');
const pageOut = document.querySelector('[data-page]');
const ease = gsap.parseEase(EASE);
const toRad = Math.PI / 180;
const two = (value) => String(value).padStart(2, '0');
document.querySelector('[data-total]').textContent = two(PLATES.length);

// One page per plate. Its front carries the plate; its back faces the plate that comes next.
const pages = PLATES.map((plate, index) => {
  const next = PLATES[index + 1];
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = `
    <div class="face front">
      <img src="/assets/${plate.file}.jpg" alt="Abstract print titled ${plate.title}" />
      <i class="cast"></i>
      <figcaption><span>Plate ${two(index + 1)}</span><span>${plate.title}</span></figcaption>
    </div>
    <div class="face back">
      ${
        next
          ? `<p class="kicker">Plate ${two(index + 2)} · ${next.year}</p>
      <h2>${next.title}</h2>
      <p class="meta">${next.medium}</p>
      <p class="note">${next.note}</p>`
          : ''
      }
      <span class="folio">North Press · ${two(index + 2)}</span>
    </div>`;
  book.append(page);
  return page;
});

const state = { progress: 0 };

function layout() {
  let spread = 1;
  pages.forEach((page, index) => {
    const local = gsap.utils.clamp(0, 1, (state.progress - LEAD - index * (TURN + GAP)) / TURN);
    const angle = -180 * ease(local); // 0 lies flat on the right, -180 lies flat on the left
    const lift = Math.sin(-angle * toRad);
    const flipped = angle <= -90;
    // Unflipped pages stack with the next one on top; past vertical a page joins the left
    // stack, where each later page lands on the one before it.
    const depth = (flipped ? index + 1 : pages.length - index) * 0.6;
    page.style.transform = `translateZ(${depth}px) rotateY(${angle}deg)`;
    page.style.setProperty('--lift', lift.toFixed(3));
    if (flipped) spread = index + 2;

    // While the page lifts it throws a shadow on the page beneath that shrinks back to the
    // spine as the page approaches vertical.
    const under = pages[index + 1];
    if (under) {
      under.style.setProperty('--cast', Math.max(0, Math.cos(-angle * toRad)).toFixed(3));
      under.style.setProperty('--cast-o', (flipped ? 0 : lift * 0.85).toFixed(3));
    }
  });
  pageOut.textContent = two(spread);
}

layout();
window.addEventListener('resize', layout);

if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  state.progress = 1;
  layout();
} else {
  gsap
    .timeline({
      defaults: { duration: 1, ease: 'none' },
      scrollTrigger: { trigger: '[data-track]', start: 'top top', end: 'bottom bottom', scrub: SCRUB },
    })
    .to(state, { progress: 1, onUpdate: layout }, 0);
}
