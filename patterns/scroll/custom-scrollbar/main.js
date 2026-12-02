/**
 * Custom scrollbar. Lenis drives the page and reports scroll, limit and progress. The thumb's
 * height is the viewport's share of the document and its position is progress along what is left
 * of the rail, so it mirrors a native scrollbar exactly. Chapter ticks sit where the thumb's top
 * will be when each section starts, a chip on the thumb reads out the percentage and the chapter,
 * and the whole thing relaxes a beat after the scroll stops. The thumb drags, the track jumps,
 * the ticks glide and the rail answers the keyboard.
 */
import Lenis from 'lenis';

// --- Tunables ---------------------------------------------------------------------------------
const LERP = 0.1; // Lenis easing per frame: lower feels heavier, higher feels crisper
const LIVE_MS = 700; // milliseconds after the last scroll before the scrollbar relaxes
const MIN_THUMB = 56; // smallest thumb height in pixels
const MARKER = 0.35; // a section counts as current once its top passes this share of the viewport
// ---------------------------------------------------------------------------------------------

const lenis = new Lenis({ lerp: LERP, autoRaf: true });
const bar = document.querySelector('[data-scrollbar]');
const track = document.querySelector('[data-track]');
const ticks = document.querySelector('[data-ticks]');
const thumb = document.querySelector('[data-thumb]');
const percentOut = document.querySelector('[data-percent]');
const chapterOut = document.querySelector('[data-chapter]');
const stops = [...document.querySelectorAll('[data-stop]')].map((section) => ({ section, name: section.dataset.stop }));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
let chapter = null;
let idle = 0;

// One tick per section; picking one glides there.
stops.forEach(({ section, name }) => {
  const tick = document.createElement('button');
  tick.type = 'button';
  tick.className = 'tick';
  tick.setAttribute('aria-label', `Scroll to ${name}`);
  tick.addEventListener('click', () => lenis.scrollTo(section));
  ticks.append(tick);
});

const travel = () => bar.clientHeight - thumb.offsetHeight;
const ratioAt = (clientY) => clamp((clientY - bar.getBoundingClientRect().top) / travel(), 0, 1);

const render = () => {
  const { scroll, limit, progress } = lenis;
  thumb.style.transform = `translateY(${(progress * travel()).toFixed(1)}px)`;
  percentOut.textContent = String(Math.round(progress * 100)).padStart(2, '0');
  bar.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  bar.setAttribute('aria-valuetext', `${Math.round(progress * 100)} percent, ${chapterOut.textContent}`);
  bar.classList.add('is-live');
  clearTimeout(idle);
  idle = setTimeout(() => bar.classList.remove('is-live'), LIVE_MS);

  let next = stops[0];
  for (const stop of stops) if (stop.section.offsetTop <= scroll + window.innerHeight * MARKER) next = stop;
  if (next !== chapter) {
    chapter = next;
    chapterOut.textContent = chapter.name;
    [...ticks.children].forEach((tick, index) => tick.classList.toggle('is-past', index <= stops.indexOf(chapter)));
  }
};

const measure = () => {
  const { limit } = lenis;
  const span = bar.clientHeight;
  thumb.style.height = `${Math.max(MIN_THUMB, (span * window.innerHeight) / (limit + window.innerHeight))}px`;
  stops.forEach(({ section }, index) => {
    ticks.children[index].style.top = `${(section.offsetTop / limit) * travel()}px`;
  });
  render();
};

// Dragging the thumb scrolls immediately, so the page stays glued to the pointer.
let grabAt = null;
thumb.addEventListener('pointerdown', (event) => {
  grabAt = event.clientY - thumb.getBoundingClientRect().top;
  thumb.setPointerCapture(event.pointerId);
  event.preventDefault();
});
thumb.addEventListener('pointermove', (event) => {
  if (grabAt !== null) lenis.scrollTo(ratioAt(event.clientY - grabAt) * lenis.limit, { immediate: true });
});
thumb.addEventListener('pointerup', () => (grabAt = null));
thumb.addEventListener('pointercancel', () => (grabAt = null));

// Clicking the rail glides to that point; the keyboard steps by lines and pages.
track.addEventListener('click', (event) => lenis.scrollTo(ratioAt(event.clientY) * lenis.limit));
bar.addEventListener('keydown', (event) => {
  const page = window.innerHeight * 0.9;
  const keys = { ArrowDown: 120, ArrowUp: -120, PageDown: page, PageUp: -page, Home: -lenis.scroll, End: lenis.limit - lenis.scroll };
  if (event.key in keys) lenis.scrollTo(lenis.scroll + keys[event.key]);
  else return;
  event.preventDefault();
});

lenis.on('scroll', render);
new ResizeObserver(measure).observe(document.body);
window.addEventListener('resize', measure);
