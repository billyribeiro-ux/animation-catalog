/**
 * Scrollspy navigation with a continuous progress rail and tracking marker.
 *
 * ScrollTrigger measures each document section and maps viewport scroll progress cleanly onto
 * the sticky nav rail: the vertical progress fill grows continuously through the active item,
 * the glowing marker dot glides to the exact intra-section position, and each link displays
 * its local completion percentage.
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// --- Tunables ---------------------------------------------------------------------------------
const TRACK_DURATION = 0.28; // seconds for the rail fill and marker to ease to scroll position
const TRACK_EASE = 'power2.out';
const CLICK_OFFSET = 32; // px breathing room above a section when jumping via nav click
const FOCUS_LINE = 0.32; // viewport fraction that determines which section is active
// ---------------------------------------------------------------------------------------------

const spyWrap = document.querySelector('[data-spy-wrap]');
const spyFill = document.querySelector('[data-spy-fill]');
const spyMarker = document.querySelector('[data-spy-marker]');
const totalReadout = document.querySelector('[data-total-pct]');
const links = [...document.querySelectorAll('[data-spy-link]')];
const sections = links.map((link) => document.querySelector(`[data-section="${link.dataset.spyLink}"]`));

let ranges = [];
let itemMetrics = [];
let railHeight = 1;
let activeIndex = -1;

const fillTo = gsap.quickTo(spyFill, 'scaleY', { duration: TRACK_DURATION, ease: TRACK_EASE });
const markerTo = gsap.quickTo(spyMarker, 'y', { duration: TRACK_DURATION, ease: TRACK_EASE });

function measure() {
  const wrapRect = spyWrap.getBoundingClientRect();
  railHeight = Math.max(1, spyWrap.offsetHeight - 12);
  itemMetrics = links.map((link) => {
    const rect = link.getBoundingClientRect();
    return {
      top: rect.top - wrapRect.top,
      height: rect.height,
    };
  });

  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const focusOffset = window.innerHeight * FOCUS_LINE;

  ranges = sections.map((section, index) => {
    const start = index === 0 ? 0 : Math.max(0, section.offsetTop - focusOffset);
    const nextStart =
      index === sections.length - 1
        ? maxScroll
        : Math.max(start + 1, sections[index + 1].offsetTop - focusOffset);
    return { start, end: nextStart };
  });
}

function update(scrollY, immediate = false) {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  const clampedY = Math.max(0, Math.min(maxScroll, scrollY));
  const totalFrac = clampedY / maxScroll;

  let current = 0;
  for (let i = 0; i < ranges.length; i++) {
    if (clampedY >= ranges[i].start - 2) current = i;
  }
  if (totalFrac >= 0.995) current = sections.length - 1;

  const { start, end } = ranges[current];
  const localProgress = Math.max(0, Math.min(1, (clampedY - start) / Math.max(1, end - start)));

  const metric = itemMetrics[current];
  const itemTop = metric.top;
  const itemBottom = metric.top + metric.height;
  const targetY = itemTop + (itemBottom - itemTop) * localProgress;
  const railScale = Math.max(0.02, Math.min(1, (targetY - 6) / railHeight));
  const markerY = Math.max(2, Math.min(railHeight, targetY - 5));

  if (immediate) {
    gsap.set(spyFill, { scaleY: railScale });
    gsap.set(spyMarker, { y: markerY });
  } else {
    fillTo(railScale);
    markerTo(markerY);
  }

  if (current !== activeIndex) {
    activeIndex = current;
    links.forEach((link, index) => {
      link.classList.toggle('is-active', index === current);
      link.classList.toggle('is-passed', index < current);
    });
  }

  const localPct = Math.round(localProgress * 100);
  links[current].querySelector('[data-pct]').textContent = `${localPct}%`;
  totalReadout.textContent = `${String(Math.round(totalFrac * 100)).padStart(2, '0')}%`;
}

measure();
update(window.scrollY, true);

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate() {
    update(window.scrollY, false);
  },
  onRefresh() {
    measure();
    update(window.scrollY, true);
  },
});

links.forEach((link, index) => {
  link.addEventListener('click', () => {
    const targetTop = Math.max(0, sections[index].offsetTop - CLICK_OFFSET);
    window.scrollTo({ top: targetTop, behavior: 'smooth' });
  });
});

window.addEventListener('resize', () => {
  measure();
  ScrollTrigger.refresh();
});
