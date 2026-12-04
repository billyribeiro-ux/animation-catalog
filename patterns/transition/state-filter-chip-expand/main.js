/**
 * A compact filter button eases open into an inline row of selectable chips: the container's
 * width animates to the row's natural width while the chips cascade in, the row live-filters
 * the work grid below, and the close chip collapses it all back into the button.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const EXPAND_DURATION = 0.85;   // seconds the container takes to reach its open width
const CHIP_STAGGER = 0.09;      // seconds between chips arriving
const SELECT_AT = [1.35, 1.65]; // seconds after the first open when the demo selects two chips
const DIM = { opacity: 0.22, scale: 0.965, grayscale: 0.9 }; // how filtered-out cards sit
// ---------------------------------------------------------------------------------------------

const filter = document.querySelector('[data-filter]');
const btn = filter.querySelector('[data-filter-btn]');
const chipsRow = filter.querySelector('[data-chips]');
const closeBtn = filter.querySelector('[data-close]');
const chips = [...filter.querySelectorAll('[data-chip]')];
const allChip = chips.find((chip) => chip.dataset.cat === 'all');
const count = document.querySelector('[data-count]');
const grid = document.querySelector('[data-grid]');
const cards = [...grid.querySelectorAll('[data-card]')];
const search = document.querySelector('[data-search]');
const sortBtn = document.querySelector('[data-sort]');

let open = false;
let interacted = false;
let newest = true;
const selected = new Set();

gsap.set(cards, { filter: 'grayscale(0)' });
// Both children are absolutely positioned, so the container needs its collapsed width set
// explicitly or it collapses to zero and the toolbar breaks. The chip row starts hidden too:
// it is transparent but still swallows the button's clicks, and the chips inside start scaled
// down for their staggered entrance.
gsap.set(filter, { width: btn.offsetWidth });
gsap.set(chipsRow, { autoAlpha: 0 });
gsap.set(chips, { autoAlpha: 0, scale: 0.7, y: 8 });

function applyFilter() {
  const query = search.value.trim().toLowerCase();
  cards.forEach((card) => {
    const matches = (!query || card.querySelector('b').textContent.toLowerCase().includes(query))
      && (selected.size === 0 || selected.has(card.dataset.cat));
    gsap.to(card, {
      opacity: matches ? 1 : DIM.opacity,
      scale: matches ? 1 : DIM.scale,
      filter: matches ? 'grayscale(0)' : `grayscale(${DIM.grayscale})`,
      duration: 0.55,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  });
  count.textContent = String(selected.size);
  gsap.to(count, { autoAlpha: selected.size ? 1 : 0, scale: selected.size ? 1 : 0.4, duration: 0.3, ease: 'back.out(1.8)', overwrite: 'auto' });
}

function toggleChip(chip, silent) {
  const cat = chip.dataset.cat;
  if (!silent) interacted = true;
  if (cat === 'all') selected.clear();
  else if (selected.has(cat)) selected.delete(cat);
  else selected.add(cat);
  chips.forEach((c) => {
    c.classList.toggle('on', c.dataset.cat === 'all' ? selected.size === 0 : selected.has(c.dataset.cat));
  });
  if (!silent) {
    gsap.fromTo(chip, { scale: 1 }, { keyframes: { scale: [1, 1.12, 1] }, duration: 0.38, ease: 'power2.out', overwrite: 'auto' });
  }
  applyFilter();
}

function openFilter() {
  if (open) return;
  open = true;
  filter.classList.add('open');
  btn.setAttribute('aria-expanded', 'true');
  gsap.set(chipsRow, { autoAlpha: 1 });
  const target = chipsRow.offsetWidth + 10;
  gsap.to(filter, { width: target, duration: EXPAND_DURATION, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(btn, { autoAlpha: 0, scale: 0.92, duration: 0.25, ease: 'power2.in', overwrite: 'auto' });
  chips.forEach((chip, i) => {
    gsap.fromTo(chip, { autoAlpha: 0, scale: 0.7, y: 8 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.45, ease: 'back.out(1.7)', delay: 0.3 + i * CHIP_STAGGER, overwrite: 'auto' });
  });
  // On the very first open the demo selects two categories, so the filtering reads at once.
  if (!interacted && selected.size === 0) {
    interacted = true;
    gsap.delayedCall(SELECT_AT[0], () => { toggleChip(chips.find((c) => c.dataset.cat === 'editorial'), true); interacted = false; });
    gsap.delayedCall(SELECT_AT[1], () => { toggleChip(chips.find((c) => c.dataset.cat === 'motion'), true); interacted = false; });
  }
}

function closeFilter() {
  if (!open) return;
  open = false;
  filter.classList.remove('open');
  btn.setAttribute('aria-expanded', 'false');
  gsap.to(filter, { width: btn.offsetWidth, duration: 0.55, ease: 'power3.inOut', overwrite: 'auto' });
  gsap.to(btn, { autoAlpha: 1, scale: 1, duration: 0.3, delay: 0.18, ease: 'power2.out', overwrite: 'auto' });
  [...chips].reverse().forEach((chip, i) => {
    gsap.to(chip, { autoAlpha: 0, scale: 0.7, y: 8, duration: 0.28, delay: i * 0.035, ease: 'power2.in', overwrite: 'auto' });
  });
  gsap.to(chipsRow, { autoAlpha: 0, duration: 0.05, delay: 0.55, overwrite: 'auto' });
}

btn.addEventListener('click', openFilter);
closeBtn.addEventListener('click', closeFilter);
chips.forEach((chip) => chip.addEventListener('click', () => toggleChip(chip)));
search.addEventListener('input', () => { interacted = true; applyFilter(); });

sortBtn.addEventListener('click', () => {
  newest = !newest;
  sortBtn.classList.toggle('flip', !newest);
  sortBtn.firstChild.textContent = newest ? 'Newest' : 'Oldest';
  const order = newest ? cards : [...cards].reverse();
  order.forEach((card) => grid.append(card));
  gsap.fromTo(cards, { autoAlpha: 0.4, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.05, ease: 'power2.out', overwrite: 'auto' });
  applyFilter();
});

gsap.set(count, { autoAlpha: 0, scale: 0.4 });

gsap.from('.masthead > *', { y: 18, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 });
gsap.from('.toolbar > *', { y: 14, autoAlpha: 0, duration: 0.55, ease: 'power3.out', stagger: 0.07, delay: 0.1 });
gsap.from('.card', { y: 26, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.07, delay: 0.15 });
