/**
 * Search results stagger.
 *
 * Typing into the search bar filters the directory and staggers the matching rows in from a
 * slight vertical offset so each update feels crisp and ordered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 0.45; // seconds for each result row to settle
const STAGGER = 0.065; // seconds between successive rows
const OFFSET_Y = 22; // starting vertical offset in px
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const ITEMS = [
  { title: 'Design tokens & color scales', desc: 'Semantic palette, contrast pairs and spacing ramp', tag: 'Design', img: '/assets/abstract-01.jpg' },
  { title: 'Desktop navigation shell', desc: 'Collapsible rail with keyboard shortcuts and breadcrumbs', tag: 'Components', img: '/assets/abstract-02.jpg' },
  { title: 'Design review checklist', desc: 'Typography, motion timing and accessibility sign-off', tag: 'Design', img: '/assets/abstract-03.jpg' },
  { title: 'Billing & usage webhooks', desc: 'Signed event payloads and retry backoff policy', tag: 'API', img: '/assets/abstract-04.jpg' },
  { title: 'Design system typography', desc: 'Variable font axes, optical sizes and editorial scale', tag: 'Design', img: '/assets/abstract-05.jpg' },
  { title: 'Release notes generator', desc: 'Automated changelog drafts from merged pull requests', tag: 'Tooling', img: '/assets/abstract-06.jpg' },
];

const input = document.querySelector('[data-search]');
const list = document.querySelector('[data-results]');
const status = document.querySelector('[data-status]');

let staggerTween = null;

function render(query, animate = true) {
  if (staggerTween) staggerTween.kill();
  const q = query.trim().toLowerCase();
  const matches = q
    ? ITEMS.filter((item) => `${item.title} ${item.desc} ${item.tag}`.toLowerCase().includes(q))
    : ITEMS;

  status.textContent = `${matches.length} ${matches.length === 1 ? 'resource' : 'resources'}`;

  list.innerHTML = matches
    .map(
      (item) => `
      <article class="row">
        <img class="thumb" src="${item.img}" alt="" />
        <div>
          <h2>${item.title}</h2>
          <p>${item.desc}</p>
        </div>
        <span class="tag">${item.tag}</span>
      </article>`
    )
    .join('');

  if (!animate) return;
  const rows = [...list.querySelectorAll('.row')];
  if (!rows.length) return;

  staggerTween = gsap.fromTo(
    rows,
    { opacity: 0, y: OFFSET_Y, scale: 0.98 },
    { opacity: 1, y: 0, scale: 1, duration: DURATION, stagger: STAGGER, ease: EASE }
  );
}

render('', false);

input.addEventListener('input', (event) => {
  render(event.target.value, true);
});
