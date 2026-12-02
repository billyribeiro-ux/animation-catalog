/**
 * Free-shipping progress bar fill.
 *
 * Adding a recommended item drives the progress fill smoothly toward the free-shipping threshold
 * with a sweeping light sheen and live dollar counter. Crossing the threshold triggers an
 * unlocked state: the milestone check pops with an expanding ring and the status banner confirms
 * complimentary express shipping.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const THRESHOLD = 100; // dollar subtotal required to unlock free express shipping
const INITIAL_SUBTOTAL = 74; // starting cart subtotal in dollars
const FILL_DURATION = 1.45; // seconds for the progress bar and counters to fill
const MILESTONE_POP_DURATION = 0.55; // seconds for the threshold badge bounce and ring burst
const EASE = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const shipCard = document.querySelector('[data-ship-card]');
const statusEl = document.querySelector('[data-status]');
const readoutEl = document.querySelector('[data-readout]');
const fillEl = document.querySelector('[data-fill]');
const shimmerEl = document.querySelector('[data-shimmer]');
const badgeEl = document.querySelector('[data-badge]');
const ringEl = document.querySelector('[data-ring]');
const bagList = document.querySelector('[data-bag-list]');
const bagCount = document.querySelector('[data-bag-count]');
const subtotalEl = document.querySelector('[data-subtotal]');
const upsellBtns = [...document.querySelectorAll('[data-add-upsell], [data-upsell]')];

const state = {
  subtotal: INITIAL_SUBTOTAL,
  displaySubtotal: INITIAL_SUBTOTAL,
  items: 2,
  unlocked: false,
};

gsap.set(fillEl, { scaleX: Math.min(1, INITIAL_SUBTOTAL / THRESHOLD) });

function renderNumbers(val) {
  const remaining = Math.max(0, THRESHOLD - val);
  readoutEl.textContent = `$${val.toFixed(2)} / $${THRESHOLD.toFixed(2)}`;
  subtotalEl.textContent = `$${val.toFixed(2)}`;
  if (!state.unlocked) {
    const remEl = statusEl.querySelector('[data-remaining]');
    if (remEl) remEl.textContent = `$${remaining.toFixed(2)}`;
  }
}

function celebrateUnlock() {
  state.unlocked = true;
  shipCard.classList.add('is-unlocked');
  badgeEl.classList.add('is-done');
  statusEl.innerHTML = '<strong>Complimentary express shipping</strong> unlocked for your order';

  gsap.fromTo(
    badgeEl,
    { scale: 0.72 },
    { scale: 1.08, duration: MILESTONE_POP_DURATION, ease: 'back.out(2.4)' }
  );
  gsap.fromTo(
    ringEl,
    { scale: 0.85, opacity: 0.9 },
    { scale: 2.35, opacity: 0, duration: MILESTONE_POP_DURATION * 1.4, ease: 'power2.out' }
  );
}

function addUpsell(btn) {
  if (btn.classList.contains('is-added')) return;
  btn.classList.add('is-added');
  btn.textContent = 'Added ✓';

  const price = Number(btn.dataset.price);
  const prevSubtotal = state.subtotal;
  state.subtotal += price;
  state.items += 1;
  bagCount.textContent = `${state.items} items`;

  // Insert the newly added item into the bag list with a clean reveal.
  const row = document.createElement('article');
  row.className = 'bag-item';
  row.innerHTML = `
    <img src="${btn.dataset.img}" alt="${btn.dataset.title}" />
    <div>
      <h3>${btn.dataset.title}</h3>
      <p>${btn.dataset.meta}</p>
    </div>
    <span class="amt">$${price.toFixed(2)}</span>
  `;
  bagList.appendChild(row);
  gsap.from(row, { y: 18, opacity: 0, duration: 0.65, ease: 'power2.out' });

  const targetScale = Math.min(1, state.subtotal / THRESHOLD);
  const crossedThreshold = !state.unlocked && prevSubtotal < THRESHOLD && state.subtotal >= THRESHOLD;

  const tl = gsap.timeline();
  tl.to(
    fillEl,
    {
      scaleX: targetScale,
      duration: FILL_DURATION,
      ease: EASE,
    },
    0
  )
    .fromTo(
      shimmerEl,
      { xPercent: -120 },
      { xPercent: 340, duration: FILL_DURATION * 0.95, ease: 'power1.inOut' },
      0.08
    )
    .to(
      state,
      {
        displaySubtotal: state.subtotal,
        duration: FILL_DURATION,
        ease: EASE,
        onUpdate() {
          renderNumbers(state.displaySubtotal);
        },
      },
      0
    );

  if (crossedThreshold) {
    tl.add(celebrateUnlock, FILL_DURATION * 0.78);
  }
}

upsellBtns.forEach((btn) => {
  btn.addEventListener('click', () => addUpsell(btn));
});
