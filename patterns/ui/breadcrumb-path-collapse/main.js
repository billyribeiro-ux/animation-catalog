/**
 * Deep file-path breadcrumb that smoothly expands its collapsed ellipsis segments
 * and glides a glowing active underline across the breadcrumb track.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 0.85; // seconds for hidden path segments to expand open
const GLIDE_DURATION = 0.78; // seconds for the active underline to glide to a segment
const STAGGER = 0.08; // stagger across newly revealed breadcrumb items
const EASE = 'power3.inOut';
// ---------------------------------------------------------------------------------------------

const nav = document.querySelector('[data-breadcrumbs]');
const expandBtn = document.querySelector('[data-expand-btn]');
const resetBtn = document.querySelector('[data-reset-btn]');
const hiddenGroup = document.querySelector('[data-hidden-group]');
const underline = document.querySelector('[data-underline]');
const depthPill = document.querySelector('[data-depth-pill]');
const activeHeading = document.querySelector('[data-active-heading]');
const fullPath = document.querySelector('[data-full-path]');
const crumbs = [...document.querySelectorAll('[data-crumb]')];
const hiddenItems = [...hiddenGroup.querySelectorAll('.crumb-item, .crumb-sep')];
const rows = [...document.querySelectorAll('[data-row]')];

let isExpanded = false;
let activeCrumb = crumbs[crumbs.length - 1];
let masterTl = null;

function measureTarget(el) {
  const navRect = nav.getBoundingClientRect();
  const rect = el.getBoundingClientRect();
  return { x: rect.left - navRect.left, width: rect.width };
}

function positionUnderline(el, immediate = false) {
  const { x, width } = measureTarget(el);
  if (immediate) {
    gsap.set(underline, { x, width });
  } else {
    gsap.to(underline, { x, width, duration: GLIDE_DURATION, ease: EASE });
  }
}

function setActive(el, immediate = false) {
  crumbs.forEach((c) => c.classList.toggle('is-active', c === el));
  activeCrumb = el;
  const key = el.dataset.crumb;
  activeHeading.textContent = key;
  rows.forEach((row) => row.classList.toggle('is-highlighted', row.dataset.row === key));
  positionUnderline(el, immediate);
}

function measureHiddenWidth() {
  const prevWidth = hiddenGroup.style.width;
  hiddenGroup.style.width = 'auto';
  const targetWidth = hiddenGroup.scrollWidth;
  hiddenGroup.style.width = prevWidth;
  return targetWidth;
}

function expandPath() {
  if (isExpanded) return;
  isExpanded = true;
  if (masterTl) masterTl.kill();

  const targetWidth = measureHiddenWidth();
  const primitivesCrumb = document.querySelector('[data-crumb="primitives"]');
  expandBtn.setAttribute('aria-expanded', 'true');
  depthPill.textContent = 'Expanded · 6 full levels';
  fullPath.textContent = 'monolith / packages / ui-kit / primitives / components / tokens.json';

  masterTl = gsap.timeline({
    onUpdate: () => {
      if (!masterTl || masterTl.progress() < 0.52) {
        const { x, width } = measureTarget(activeCrumb);
        gsap.set(underline, { x, width });
      }
    },
  });

  masterTl
    .to(expandBtn, {
      width: 0,
      paddingLeft: 0,
      paddingRight: 0,
      borderWidth: 0,
      opacity: 0,
      duration: EXPAND_DURATION * 0.55,
      ease: 'power2.inOut',
    }, 0)
    .to(hiddenGroup, {
      width: targetWidth,
      opacity: 1,
      duration: EXPAND_DURATION,
      ease: EASE,
    }, 0.08)
    .fromTo(
      hiddenItems,
      { y: 10, opacity: 0 },
      { y: 0, opacity: 1, duration: EXPAND_DURATION * 0.65, stagger: STAGGER, ease: 'power3.out' },
      0.16
    )
    .add(() => {
      setActive(primitivesCrumb, false);
    }, EXPAND_DURATION + 0.05);
}

function collapsePath() {
  if (!isExpanded) return;
  isExpanded = false;
  if (masterTl) masterTl.kill();

  const tokensCrumb = document.querySelector('[data-crumb="tokens.json"]');
  expandBtn.setAttribute('aria-expanded', 'false');
  depthPill.textContent = 'Collapsed · 3 hidden levels';
  fullPath.textContent = 'monolith / … / components / tokens.json';

  masterTl = gsap.timeline({
    onUpdate: () => {
      const { x, width } = measureTarget(activeCrumb);
      gsap.set(underline, { x, width });
    },
  });

  masterTl
    .add(() => setActive(tokensCrumb, false), 0)
    .to(hiddenItems, { opacity: 0, y: -6, duration: 0.3, ease: 'power2.in' }, 0.15)
    .to(hiddenGroup, { width: 0, opacity: 0, duration: EXPAND_DURATION * 0.8, ease: EASE }, 0.25)
    .to(expandBtn, {
      width: 'auto',
      paddingLeft: 12,
      paddingRight: 12,
      borderWidth: 1,
      opacity: 1,
      duration: 0.45,
      ease: 'power2.out',
    }, 0.55);
}

expandBtn.addEventListener('click', expandPath);
resetBtn.addEventListener('click', () => (isExpanded ? collapsePath() : expandPath()));
crumbs.forEach((crumb) => crumb.addEventListener('click', () => setActive(crumb)));

window.addEventListener('resize', () => positionUnderline(activeCrumb, true));
document.fonts.ready.then(() => positionUnderline(activeCrumb, true));
positionUnderline(activeCrumb, true);
