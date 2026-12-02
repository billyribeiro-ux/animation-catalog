/**
 * Badge count roller: each digit lives inside a 1em clipped window holding a vertical 0–9 strip.
 * When the count changes, each column rolls independently with staggered timing while the badge
 * gives a subtle elastic pop.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ROLL_DURATION = 0.82; // seconds for a digit strip to roll to its target
const COLUMN_STAGGER = 0.08; // seconds between ones, tens and hundreds columns
const ROLL_EASE = 'power3.inOut'; // smooth odometer roll curve
const BADGE_POP_SCALE = 1.09; // subtle scale pop on the badge when the count updates
const SURGE_DELAY = 0.85; // seconds between the first and second wave during a surge
// ---------------------------------------------------------------------------------------------

const bell = document.querySelector('[data-bell]');
const captionEl = document.querySelector('[data-caption]');
const logEl = document.querySelector('[data-log]');
const surgeBtn = document.querySelector('[data-increment]');
const resetBtn = document.querySelector('[data-reset]');
const stepButtons = [...document.querySelectorAll('[data-step]')];

function createRoller(container) {
  const digitsCount = Number(container.dataset.digits) || 2;
  let value = Number(container.dataset.value) || 0;
  const strips = [];

  for (let col = 0; col < digitsCount; col++) {
    const win = document.createElement('span');
    win.className = 'digit-window';
    const strip = document.createElement('span');
    strip.className = 'digit-strip';
    for (let d = 0; d <= 9; d++) {
      const cell = document.createElement('span');
      cell.textContent = String(d);
      strip.appendChild(cell);
    }
    win.appendChild(strip);
    container.appendChild(win);
    strips.push(strip);
  }

  function setValue(next, immediate = false) {
    const max = 10 ** digitsCount - 1;
    value = Math.max(0, Math.min(max, next));
    const padded = String(value).padStart(digitsCount, '0');

    // Animate right-to-left (ones first, then tens, then hundreds) for mechanical odometer feel
    strips.forEach((strip, index) => {
      const digit = Number(padded[index]);
      const fromRight = digitsCount - 1 - index;
      // 10 equal cells -> each digit is exactly 10% of the strip height
      const yPercent = -digit * 10;
      if (immediate) {
        gsap.set(strip, { yPercent });
      } else {
        gsap.to(strip, {
          yPercent,
          duration: ROLL_DURATION,
          delay: fromRight * COLUMN_STAGGER,
          ease: ROLL_EASE,
          overwrite: 'auto',
        });
      }
    });

    if (!immediate) {
      gsap.fromTo(
        container,
        { scale: BADGE_POP_SCALE },
        { scale: 1, duration: 0.65, ease: 'elastic.out(1, 0.45)', overwrite: 'auto' }
      );
    }
    return value;
  }

  setValue(value, true);
  return {
    get value() {
      return value;
    },
    setValue,
  };
}

const rollers = {};
document.querySelectorAll('[data-roller]').forEach((el) => {
  rollers[el.dataset.roller] = createRoller(el);
});

let surgeTimer = null;

function ringBell() {
  gsap.fromTo(
    bell,
    { rotation: -12 },
    { rotation: 0, duration: 0.85, ease: 'elastic.out(1.2, 0.35)', overwrite: 'auto' }
  );
}

function updateCopy(heroVal, note) {
  captionEl.textContent = `${heroVal} unread events in workspace queue`;
  if (note) logEl.textContent = note;
}

surgeBtn.addEventListener('click', () => {
  if (surgeTimer) surgeTimer.kill();
  const baseHero = rollers.hero.value >= 100 ? 48 : rollers.hero.value;
  const basePrs = rollers.prs.value >= 19 ? 12 : rollers.prs.value;
  const baseMentions = rollers.mentions.value >= 14 ? 7 : rollers.mentions.value;

  // Wave 1: immediate roll across ones and tens
  const midHero = baseHero + 16;
  rollers.hero.setValue(midHero);
  rollers.prs.setValue(basePrs + 4);
  rollers.mentions.setValue(baseMentions + 3);
  ringBell();
  updateCopy(midHero, `+16 events ingested · rolling tens place (${midHero})`);

  // Wave 2: carry over into hundreds place so all three columns visibly roll
  surgeTimer = gsap.delayedCall(SURGE_DELAY, () => {
    const finalHero = baseHero + 61;
    rollers.hero.setValue(finalHero);
    rollers.prs.setValue(basePrs + 7);
    rollers.mentions.setValue(baseMentions + 7);
    ringBell();
    updateCopy(finalHero, `Batch settled · ${finalHero} total unread across queues`);
  });
});

stepButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (surgeTimer) surgeTimer.kill();
    const delta = Number(btn.dataset.step);
    const next = rollers.hero.setValue(rollers.hero.value + delta);
    ringBell();
    updateCopy(next, `Manual step ${delta > 0 ? '+1' : '-1'} · badge at ${next}`);
  });
});

resetBtn.addEventListener('click', () => {
  if (surgeTimer) surgeTimer.kill();
  rollers.hero.setValue(48);
  rollers.prs.setValue(12);
  rollers.mentions.setValue(7);
  updateCopy(48, 'Queue reset to baseline · 48 unread');
});
