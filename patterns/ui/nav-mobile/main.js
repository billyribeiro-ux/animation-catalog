/**
 * Mobile bottom navigation bar with a sliding active pill indicator and view crossfade.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLIDE_DURATION = 1.4; // seconds for the active pill to slide to the chosen tab
const SLIDE_EASE = 'power3.inOut'; // easing curve for the sliding pill
const VIEWS = [
  {
    tag: 'Today',
    title: 'Studio Feed',
    img: '/assets/abstract-01.jpg',
    cardTitle: 'Color Study 01',
    cardSub: 'Updated 12 minutes ago · 4 collaborators',
    rows: [
      ['Typography tokens', 'v2.4'],
      ['Motion curve audit', 'In review'],
    ],
  },
  {
    tag: 'Discover',
    title: 'Curated Sets',
    img: '/assets/abstract-02.jpg',
    cardTitle: 'Arc Geometry',
    cardSub: 'Featured collection · 18 plates',
    rows: [
      ['Editorial layouts', '24 items'],
      ['Interactive shaders', '12 items'],
    ],
  },
  {
    tag: 'Bookmarks',
    title: 'Saved Archive',
    img: '/assets/abstract-05.jpg',
    cardTitle: 'Dune Surface Study',
    cardSub: 'Saved yesterday · Private board',
    rows: [
      ['Tactile UI kits', '9 saved'],
      ['Spring physics notes', '6 saved'],
    ],
  },
  {
    tag: 'Account',
    title: 'Maya Lin',
    img: '/assets/abstract-07.jpg',
    cardTitle: 'Design Systems Lead',
    cardSub: 'San Francisco · 3 active projects',
    rows: [
      ['Workspace role', 'Admin'],
      ['Notifications', 'Digest'],
    ],
  },
];
// ---------------------------------------------------------------------------------------------

const buttons = [...document.querySelectorAll('[data-nav-item]')];
const indicator = document.querySelector('[data-indicator]');
const screen = document.querySelector('[data-screen]');
const viewTag = document.querySelector('[data-view-tag]');
const viewTitle = document.querySelector('[data-view-title]');
const viewImg = document.querySelector('[data-view-img]');
const viewCardTitle = document.querySelector('[data-view-card-title]');
const viewCardSub = document.querySelector('[data-view-card-sub]');
const viewList = document.querySelector('[data-view-list]');

let activeIndex = 0;

function selectTab(index) {
  if (index === activeIndex) return;
  activeIndex = index;

  buttons.forEach((btn, i) => btn.classList.toggle('is-active', i === index));

  gsap.to(indicator, {
    xPercent: index * 100,
    duration: SLIDE_DURATION,
    ease: SLIDE_EASE,
    overwrite: 'auto',
  });

  const view = VIEWS[index];
  const tl = gsap.timeline();
  tl.to(screen, {
    opacity: 0.15,
    y: 12,
    duration: SLIDE_DURATION * 0.4,
    ease: 'power2.in',
  })
    .call(() => {
      viewTag.textContent = view.tag;
      viewTitle.textContent = view.title;
      viewImg.src = view.img;
      viewCardTitle.textContent = view.cardTitle;
      viewCardSub.textContent = view.cardSub;
      viewList.innerHTML = view.rows
        .map(([a, b]) => `<div class="list-item"><span>${a}</span><span>${b}</span></div>`)
        .join('');
    })
    .to(screen, {
      opacity: 1,
      y: 0,
      duration: SLIDE_DURATION * 0.6,
      ease: 'power3.out',
    });
}

buttons.forEach((btn) => {
  btn.addEventListener('click', () => selectTab(Number(btn.dataset.navItem)));
});
