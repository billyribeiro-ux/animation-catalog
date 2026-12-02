/**
 * CSS scroll snap does the motion: the document is a mandatory snap container and every panel
 * is a stop with scroll-snap-stop: always, so a fling can never skip a chapter. The pager only
 * reports which panel is on screen and scrolls to a chapter when one of its dots is clicked.
 */

// --- Tunables ---------------------------------------------------------------------------------
const VISIBLE = 0.6; // share of a panel that must be on screen before the pager counts it as current
// ---------------------------------------------------------------------------------------------

const panels = [...document.querySelectorAll('.panel')];
const dots = [...document.querySelectorAll('.pager button')];
const counter = document.querySelector('[data-count]');
const pad = (value) => String(value).padStart(2, '0');

const setCurrent = (index) => {
  dots.forEach((dot, i) => {
    dot.classList.toggle('is-active', i === index);
    dot.setAttribute('aria-current', i === index ? 'true' : 'false');
  });
  counter.textContent = `${pad(index + 1)} / ${pad(panels.length)}`;
};

const observer = new IntersectionObserver(
  (entries) => entries.forEach((entry) => entry.isIntersecting && setCurrent(panels.indexOf(entry.target))),
  { threshold: VISIBLE },
);
panels.forEach((panel) => observer.observe(panel));

const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
dots.forEach((dot, index) => dot.addEventListener('click', () => panels[index].scrollIntoView({ behavior })));

setCurrent(0);
