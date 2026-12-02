/**
 * Pricing tier toggle: switching between monthly and annual billing spins each price digit
 * vertically through a 20-slot odometer reel and pops a highlighted savings badge.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const REEL_DURATION = 1.25; // seconds for each digit slot reel to roll and seat
const DIGIT_STAGGER = 0.09; // seconds separating digits within a single price
const TIER_STAGGER = 0.14; // seconds staggering the three pricing cards left to right
const REEL_EASE = 'power3.inOut'; // smooth mechanical acceleration and deceleration
// ---------------------------------------------------------------------------------------------

const toggleBtn = document.querySelector('[data-billing-toggle]');
const thumb = document.querySelector('[data-thumb]');
const monthlyLabel = document.querySelector('[data-label-monthly]');
const annualLabel = document.querySelector('[data-label-annual]');
const saveBadge = document.querySelector('[data-save-badge]');
const tierEls = [...document.querySelectorAll('[data-tier]')];

// Build 20-slot digit strips (0-9 repeated twice) so every transition rolls smoothly across digits.
const DIGITS_HTML = Array.from({ length: 20 }, (_, i) => `<span>${i % 10}</span>`).join('');
const SLOT_STEP = 100 / 20; // 5% per digit slot

const tiers = tierEls.map((el) => {
  const monthly = el.dataset.monthly;
  const annual = el.dataset.annual;
  const saved = el.dataset.saved;
  const noteEl = el.querySelector('[data-note]');
  const group = el.querySelector('[data-reels]');

  const maxLen = Math.max(monthly.length, annual.length);
  const mDigits = monthly.padStart(maxLen, '0').split('').map(Number);
  const aDigits = annual.padStart(maxLen, '0').split('').map(Number);

  const strips = mDigits.map((digit) => {
    const win = document.createElement('span');
    win.className = 'reel-win';
    const strip = document.createElement('span');
    strip.className = 'reel-strip';
    strip.innerHTML = DIGITS_HTML;
    win.appendChild(strip);
    group.appendChild(win);
    gsap.set(strip, { yPercent: -digit * SLOT_STEP });
    return strip;
  });

  return { el, noteEl, saved, mDigits, aDigits, strips };
});

let isAnnual = false;
let switchTl = null;

function setBilling(annual) {
  isAnnual = annual;
  toggleBtn.setAttribute('aria-checked', String(annual));
  monthlyLabel.classList.toggle('is-active', !annual);
  annualLabel.classList.toggle('is-active', annual);

  if (switchTl) switchTl.kill();
  switchTl = gsap.timeline();

  switchTl
    .to(thumb, { x: annual ? 28 : 0, duration: 0.65, ease: 'elastic.out(1, 0.65)' }, 0)
    .to(toggleBtn, { backgroundColor: annual ? '#d97706' : '#161513', duration: 0.4 }, 0)
    .to(
      saveBadge,
      {
        backgroundColor: annual ? '#f59e0b' : '#e2ddd2',
        color: annual ? '#141418' : '#5c564b',
        scale: annual ? 1.12 : 1,
        boxShadow: annual ? '0 8px 24px rgba(245, 158, 11, 0.42)' : '0 0 0 rgba(0, 0, 0, 0)',
        duration: 0.45,
        ease: 'back.out(2.2)',
      },
      0.08
    )
    .to(saveBadge, { scale: 1, duration: 0.45, ease: 'power2.out' }, 0.56);

  tiers.forEach((tier, tierIndex) => {
    const tierDelay = 0.06 + tierIndex * TIER_STAGGER;

    tier.strips.forEach((strip, digitIndex) => {
      const targetSlot = annual ? tier.aDigits[digitIndex] + 10 : tier.mDigits[digitIndex];
      switchTl.to(
        strip,
        {
          yPercent: -targetSlot * SLOT_STEP,
          duration: REEL_DURATION,
          ease: REEL_EASE,
        },
        tierDelay + digitIndex * DIGIT_STAGGER
      );
    });

    switchTl
      .to(tier.noteEl, { opacity: 0.15, y: 4, duration: 0.25, ease: 'power2.in' }, tierDelay + 0.15)
      .add(() => {
        tier.noteEl.innerHTML = annual
          ? `Billed annually · <strong>Save ${tier.saved}</strong>`
          : 'Billed monthly · Cancel anytime';
      }, tierDelay + 0.42)
      .to(tier.noteEl, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' }, tierDelay + 0.44);
  });
}

toggleBtn.addEventListener('click', () => setBilling(!isAnnual));
monthlyLabel.addEventListener('click', () => {
  if (isAnnual) setBilling(false);
});
annualLabel.addEventListener('click', () => {
  if (!isAnnual) setBilling(true);
});
