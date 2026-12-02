/**
 * Autocomplete suggestions stagger.
 *
 * Opening or typing in the destination combobox reveals the dropdown panel and staggers each
 * matching suggestion row into place with an upward settle, highlighting the matched prefix.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ITEM_DURATION = 0.52; // seconds for each suggestion row to settle
const ITEM_STAGGER = 0.14; // seconds between consecutive suggestion rows
const ITEM_OFFSET_Y = 18; // px upward travel distance per row
const PANEL_DURATION = 0.34; // seconds for the dropdown surface to unfold
const EASE = 'power3.out'; // arrival curve for staggered rows
const DEFAULT_QUERY = 'San'; // prefix populated on first click
// ---------------------------------------------------------------------------------------------

const DESTINATIONS = [
  { code: 'SFO', city: 'San Francisco', region: 'California, United States', time: '11h 15m' },
  { code: 'EAS', city: 'San Sebastián', region: 'Basque Country, Spain', time: '1h 35m' },
  { code: 'JTR', city: 'Santorini', region: 'Cyclades, Greece', time: '4h 10m' },
  { code: 'SCL', city: 'Santiago', region: 'Metropolitan Region, Chile', time: '12h 40m' },
  { code: 'SAN', city: 'San Diego', region: 'California, United States', time: '11h 45m' },
  { code: 'SJO', city: 'San José', region: 'Central Valley, Costa Rica', time: '10h 20m' },
  { code: 'LIS', city: 'Lisbon', region: 'Lisboa, Portugal', time: 'Hub' },
  { code: 'ZRH', city: 'Zurich', region: 'Switzerland', time: '2h 40m' },
];

const input = document.querySelector('[data-combo-trigger]');
const cell = document.querySelector('[data-combo-cell]');
const dropdown = document.querySelector('[data-dropdown]');
const list = document.querySelector('[data-list]');
const matchCount = document.querySelector('[data-match-count]');

let open = false;
let activeIndex = 0;
let currentRows = [];
let staggerTween = null;

function highlight(text, query) {
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) return text;
  return `${text.slice(0, idx)}<mark>${text.slice(idx, idx + query.length)}</mark>${text.slice(idx + query.length)}`;
}

function renderList(query) {
  const q = query.trim().toLowerCase();
  const matches = DESTINATIONS.filter(
    (d) => !q || d.city.toLowerCase().includes(q) || d.code.toLowerCase().includes(q) || d.region.toLowerCase().includes(q),
  ).slice(0, 6);

  matchCount.textContent = `${matches.length} ${matches.length === 1 ? 'route' : 'routes'}`;
  activeIndex = 0;
  list.innerHTML = '';

  matches.forEach((item, index) => {
    const li = document.createElement('li');
    li.className = `option${index === 0 ? ' is-active' : ''}`;
    li.innerHTML = `
      <span class="code">${item.code}</span>
      <div>
        <div class="city">${highlight(item.city, query.trim())}</div>
        <div class="region">${item.region}</div>
      </div>
      <span class="duration">${item.time}</span>
    `;
    li.addEventListener('mouseenter', () => setActive(index));
    li.addEventListener('click', () => {
      input.value = `${item.city} (${item.code})`;
      closePanel();
    });
    list.appendChild(li);
  });

  currentRows = [...list.querySelectorAll('.option')];
  if (staggerTween) staggerTween.kill();
  gsap.set(currentRows, { autoAlpha: 0, y: ITEM_OFFSET_Y });
  staggerTween = gsap.to(currentRows, {
    autoAlpha: 1,
    y: 0,
    duration: ITEM_DURATION,
    stagger: ITEM_STAGGER,
    ease: EASE,
    delay: 0.08,
  });
}

function setActive(index) {
  if (!currentRows.length) return;
  activeIndex = (index + currentRows.length) % currentRows.length;
  currentRows.forEach((row, i) => row.classList.toggle('is-active', i === activeIndex));
}

function openPanel(query) {
  open = true;
  cell.classList.add('is-open');
  gsap.killTweensOf(dropdown);
  gsap.fromTo(
    dropdown,
    { autoAlpha: 0, y: -8, scaleY: 0.94 },
    { autoAlpha: 1, y: 0, scaleY: 1, duration: PANEL_DURATION, ease: 'power3.out' },
  );
  renderList(query);
}

function closePanel() {
  if (!open) return;
  open = false;
  cell.classList.remove('is-open');
  if (staggerTween) staggerTween.kill();
  gsap.to(dropdown, { autoAlpha: 0, y: -6, scaleY: 0.96, duration: 0.22, ease: 'power2.in' });
}

input.addEventListener('click', () => {
  if (!input.value.trim()) input.value = DEFAULT_QUERY;
  openPanel(input.value);
});

input.addEventListener('input', () => {
  if (!open) openPanel(input.value);
  else renderList(input.value);
});

input.addEventListener('keydown', (event) => {
  if (!open) return;
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    setActive(activeIndex + 1);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    setActive(activeIndex - 1);
  } else if (event.key === 'Enter' && currentRows[activeIndex]) {
    event.preventDefault();
    currentRows[activeIndex].click();
  } else if (event.key === 'Escape') {
    closePanel();
  }
});
