/**
 * Seat slider plan morph. Dragging the seat slider live-morphs every tier card at once:
 * per-seat prices and monthly totals count to their new values, gated perks unlock at their
 * seat thresholds, and the recommended tier's border, lift and badge slide to whichever card
 * the current seat count calls for.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SEAT_MIN = 1;
const SEAT_MAX = 60;
const ROW_MAX = 10; // seats at or below this stay on the Row tier
const CREW_MAX = 20; // seats at or below this stay on the Crew tier
const BASE = { row: 9, crew: 14, fleet: 22 }; // list price per seat per tier
const DISCOUNT_PER_SEAT = 0.007; // volume discount added per seat
const MAX_DISCOUNT = 0.42; // ceiling on the volume discount
const MORPH = 0.45; // seconds the numbers take to count to a new value
const LIFT = -10; // px the recommended card rises
// ---------------------------------------------------------------------------------------------

const ACCENT = '#c2502a';
const BORDER = '#ddd5c4';
const RING = '0 18px 40px rgba(194, 80, 42, 0.18)';
const SHADOW = '0 10px 24px rgba(29, 35, 43, 0.07)';

const slider = document.querySelector('[data-slider]');
const thumb = document.querySelector('[data-thumb]');
const fill = document.querySelector('[data-fill]');
const seatRead = document.querySelector('.sread');
const cards = [...document.querySelectorAll('.card')];
const badges = new Map(cards.map((c) => [c.dataset.tier, c.querySelector('.badge')]));
const priceEls = new Map(cards.map((c) => [c.dataset.tier, c.querySelector('[data-price]')]));
const totalEls = new Map(cards.map((c) => [c.dataset.tier, c.querySelector('[data-total]')]));
const forSeatsEls = new Map(cards.map((c) => [c.dataset.tier, c.querySelector('.forseats')]));
const gates = [...document.querySelectorAll('[data-gate]')];

const TIERS = ['row', 'crew', 'fleet'];

const perSeat = (tier, seats) =>
  Math.round(BASE[tier] * (1 - Math.min(MAX_DISCOUNT, seats * DISCOUNT_PER_SEAT)));
const tierFor = (seats) => (seats <= ROW_MAX ? 'row' : seats <= CREW_MAX ? 'crew' : 'fleet');

let seats = 31;
const nums = {};
const tots = {};
TIERS.forEach((tier) => {
  nums[tier] = { v: perSeat(tier, seats) };
  tots[tier] = { v: nums[tier].v * seats };
});

// Keep the "for N seats" copy in the totals line truthful.
seatRead.querySelector('b').textContent = String(seats);
const writeForSeats = () => {
  forSeatsEls.forEach((el) => {
    el.textContent = ' / month for ' + seats + ' seats';
  });
};
writeForSeats();

function render() {
  const pct = (seats - SEAT_MIN) / (SEAT_MAX - SEAT_MIN);
  thumb.style.left = pct * 100 + '%';
  fill.style.transform = 'scaleX(' + Math.max(0.02, pct) + ')';
  seatRead.querySelector('b').textContent = String(seats);

  TIERS.forEach((tier) => {
    const price = perSeat(tier, seats);
    gsap.to(nums[tier], {
      v: price,
      duration: MORPH,
      ease: 'power1.out',
      overwrite: true,
      onUpdate() {
        priceEls.get(tier).textContent = String(Math.round(nums[tier].v));
      },
    });
    gsap.to(tots[tier], {
      v: price * seats,
      duration: MORPH,
      ease: 'power1.out',
      overwrite: true,
      onUpdate() {
        totalEls.get(tier).textContent = '$' + Math.round(tots[tier].v).toLocaleString('en-US');
        writeForSeats();
      },
    });
  });

  const rec = tierFor(seats);
  cards.forEach((card) => {
    const on = card.dataset.tier === rec;
    gsap.to(card, {
      y: on ? LIFT : 0,
      borderColor: on ? ACCENT : BORDER,
      boxShadow: on ? RING : SHADOW,
      duration: 0.5,
      ease: 'power2.out',
      overwrite: true,
    });
    gsap.to(badges.get(card.dataset.tier), { autoAlpha: on ? 1 : 0, duration: 0.35, overwrite: true });
  });

  gates.forEach((li) => {
    li.classList.toggle('on', seats >= Number(li.dataset.gate));
  });
}

function seatsFromEvent(event) {
  const rect = slider.getBoundingClientRect();
  const t = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  seats = SEAT_MIN + Math.round(t * (SEAT_MAX - SEAT_MIN));
  render();
}

let dragging = false;
slider.addEventListener('pointerdown', (event) => {
  dragging = true;
  slider.setPointerCapture(event.pointerId);
  seatsFromEvent(event);
});
slider.addEventListener('pointermove', (event) => {
  if (dragging) seatsFromEvent(event);
});
['pointerup', 'pointercancel'].forEach((type) =>
  slider.addEventListener(type, () => {
    dragging = false;
  })
);

render();
