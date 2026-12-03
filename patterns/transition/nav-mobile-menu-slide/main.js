/**
 * Off-canvas mobile menu drawer slide from the side.
 *
 * Opening translates the drawer smoothly from off the right edge while pushing and scaling
 * the page canvas back in depth, dimming the scrim, and staggering the drawer's navigation
 * rows in horizontally behind the leading edge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.85; // seconds for the off-canvas drawer to glide into view
const SLIDE_EASE = 'power2.inOut'; // ease keeping the drawer visibly mid-slide across the edge
const ITEM_STAGGER = 0.14; // seconds between staggered nav items inside the drawer
const PUSH_OFFSET = -58; // px the underlying page shifts left for depth
const PAGE_SCALE = 0.96; // subtle scale-back applied to the background shell
// ---------------------------------------------------------------------------------------------

const shell = document.querySelector('[data-shell]');
const trigger = document.querySelector('[data-trigger]');
const scrim = document.querySelector('[data-scrim]');
const drawer = document.querySelector('[data-drawer]');
const closeBtn = document.querySelector('[data-close]');
const drawerItems = [...document.querySelectorAll('[data-drawer-item]')];
const sectionLinks = [...document.querySelectorAll('[data-section]')];
const heroTag = document.querySelector('[data-hero-tag]');
const heroTitle = document.querySelector('[data-hero-title]');
const heroCopy = document.querySelector('[data-hero-copy]');
const heroImg = document.querySelector('[data-hero-img]');

const SECTIONS = [
  {
    tag: '01 · Current Edition',
    title: 'Concrete acoustics and coastal light.',
    copy: 'An architectural quarterly printed in Basel on heavy cotton rag, examining raw masonry, timber vaults, and quiet public thresholds.',
    img: '/assets/abstract-06.jpg',
  },
  {
    tag: '02 · Back Catalogue',
    title: 'Eight volumes of spatial photography.',
    copy: 'Complete index of out-of-print issues, measured axonometrics, and archival silver-gelatin plates digitized at press resolution.',
    img: '/assets/abstract-07.jpg',
  },
  {
    tag: '03 · Visiting Studios',
    title: 'Workshops across Lisbon, Kyoto, and Zurich.',
    copy: 'Intimate portraits of model rooms, timber joinery benches, and daylight studies shared by collaborating practices.',
    img: '/assets/abstract-02.jpg',
  },
  {
    tag: '04 · Critical Essays',
    title: 'Notes on thermal mass and silence.',
    copy: 'Long-form essays by structural engineers and acoustic designers exploring buildings designed to age without cladding.',
    img: '/assets/abstract-05.jpg',
  },
  {
    tag: '05 · Bookshops',
    title: 'Independent counters in thirty cities.',
    copy: 'Available at architectural bookshops and museum reading rooms from Antwerp to Melbourne.',
    img: '/assets/abstract-01.jpg',
  },
];

let isOpen = false;
let slideTl = null;

function setMenuOpen(open) {
  isOpen = open;
  trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  drawer.setAttribute('aria-hidden', open ? 'false' : 'true');

  if (slideTl) slideTl.kill();
  slideTl = gsap.timeline();

  if (open) {
    gsap.set(drawerItems, { autoAlpha: 0, x: 46 });
    slideTl
      .to(scrim, { autoAlpha: 1, duration: SLIDE_DURATION * 0.85, ease: 'power2.out' }, 0)
      .to(shell, { x: PUSH_OFFSET, scale: PAGE_SCALE, duration: SLIDE_DURATION, ease: SLIDE_EASE }, 0)
      .to(drawer, { xPercent: 0, duration: SLIDE_DURATION, ease: SLIDE_EASE }, 0)
      .to(
        drawerItems,
        { autoAlpha: 1, x: 0, duration: 0.82, stagger: ITEM_STAGGER, ease: 'power2.out' },
        SLIDE_DURATION * 0.32
      );
  } else {
    slideTl
      .to(drawerItems, { autoAlpha: 0, x: 24, duration: 0.35, stagger: 0.04, ease: 'power2.in' }, 0)
      .to(drawer, { xPercent: 100, duration: SLIDE_DURATION * 0.72, ease: SLIDE_EASE }, 0.1)
      .to(shell, { x: 0, scale: 1, duration: SLIDE_DURATION * 0.72, ease: SLIDE_EASE }, 0.1)
      .to(scrim, { autoAlpha: 0, duration: SLIDE_DURATION * 0.65, ease: 'power2.in' }, 0.15);
  }
}

trigger.addEventListener('click', () => setMenuOpen(!isOpen));
closeBtn.addEventListener('click', () => setMenuOpen(false));
scrim.addEventListener('click', () => setMenuOpen(false));

sectionLinks.forEach((btn) => {
  btn.addEventListener('click', () => {
    const data = SECTIONS[Number(btn.dataset.section)];
    heroTag.textContent = data.tag;
    heroTitle.textContent = data.title;
    heroCopy.textContent = data.copy;
    heroImg.src = data.img;
    setMenuOpen(false);
  });
});

gsap.set(drawer, { xPercent: 100 });
gsap.set(scrim, { autoAlpha: 0 });
