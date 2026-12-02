/**
 * Anchor navigation with an eased scroll. A click on any in-page link glides the window to its
 * section with a GSAP tween and stops exactly below the fixed header, while a scroll-spy keeps
 * the matching nav link highlighted with a pill that slides from link to link.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const DURATION_BASE = 0.7; // seconds of travel before the distance is added
const SECONDS_PER_1000PX = 0.35; // extra seconds per 1000px of distance, so long hops take longer
const DURATION_MIN = 0.8; // shortest travel time in seconds
const DURATION_MAX = 1.4; // longest travel time in seconds
const EASE = 'power3.inOut'; // the glide
const HEADER_GAP = 0; // extra pixels of air between the fixed header and the section it lands on
const MARKER_DURATION = 0.45; // seconds the active-link pill takes to slide to a new link
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const header = document.querySelector('[data-header]');
const nav = document.querySelector('[data-nav]');
const marker = document.querySelector('[data-marker]');
const links = gsap.utils.toArray('a', nav);
const sections = links.map((link) => document.getElementById(link.getAttribute('href').slice(1)));

const maxScroll = () => document.scrollingElement.scrollHeight - window.innerHeight;
// Where the window must land for the section to sit flush under the header.
const landingTop = (section) => section.getBoundingClientRect().top + window.scrollY - header.offsetHeight - HEADER_GAP;

// The scroll position lives on a plain object; each tick of the tween writes it to the window.
const ride = { y: 0 };
let rideTween = null;

function travelTo(section) {
  const from = window.scrollY;
  const to = gsap.utils.clamp(0, maxScroll(), landingTop(section));
  rideTween?.kill();
  if (reduced || to === from) {
    window.scrollTo(0, to);
    return;
  }
  ride.y = from;
  rideTween = gsap.to(ride, {
    y: to,
    duration: gsap.utils.clamp(DURATION_MIN, DURATION_MAX, DURATION_BASE + (Math.abs(to - from) / 1000) * SECONDS_PER_1000PX),
    ease: EASE,
    onUpdate() {
      window.scrollTo(0, ride.y);
      sync();
    },
    onComplete() {
      rideTween = null;
      history.replaceState(null, '', `#${section.id}`);
    },
  });
}

let current = -1;

function sync() {
  const y = window.scrollY;
  header.classList.toggle('is-scrolled', y > 8);
  // A section becomes current once its top has passed the header line; at the very end of the
  // page the last one wins even if it is shorter than the viewport.
  let index = 0;
  const line = header.offsetHeight + HEADER_GAP + 1;
  sections.forEach((section, i) => {
    if (section.getBoundingClientRect().top <= line) index = i;
  });
  if (y >= maxScroll() - 2) index = sections.length - 1;
  if (index === current) return;
  current = index;
  links.forEach((link, i) => link.classList.toggle('is-active', i === index));
  gsap.to(marker, { x: links[index].offsetLeft, width: links[index].offsetWidth, duration: MARKER_DURATION, ease: 'power3.out', overwrite: true });
}

document.querySelectorAll('a[href^="#"]').forEach((link) => {
  const section = document.getElementById(link.getAttribute('href').slice(1));
  if (!section) return;
  link.addEventListener('click', (event) => {
    event.preventDefault();
    travelTo(section);
  });
});

// A wheel or touch during the glide hands control straight back to the visitor.
['wheel', 'touchstart'].forEach((type) => window.addEventListener(type, () => rideTween?.kill(), { passive: true }));

ScrollTrigger.create({ trigger: document.body, start: 0, end: 'max', onUpdate: sync });
window.addEventListener('resize', () => {
  if (current >= 0) gsap.set(marker, { x: links[current].offsetLeft, width: links[current].offsetWidth });
  sync();
});

// Opening the page on a hash lands on the section at once, already offset for the header.
const opening = sections.find((section) => `#${section.id}` === location.hash);
if (opening) window.scrollTo(0, landingTop(opening));
sync();
