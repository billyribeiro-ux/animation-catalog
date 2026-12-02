/**
 * Random slot-spin counter: each digit occupies a clipped mechanical reel that cycles rapidly
 * through random numerals before decelerating and locking left-to-right onto its final value.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BASE_SETTLE_SEC = 0.92; // seconds before the first digit reel begins locking in
const DIGIT_STAGGER_SEC = 0.13; // extra spin duration added per digit position
const REEL_SPEED = 20; // random digit rolls per second while spinning
const LOCK_BOUNCE = 0.26; // seconds for the mechanical lock-in settle bounce
const DATASETS = [
  { label: 'Q3 2026 · Verified', next: 'Recalculate Q4', values: ['$2,184,590', '18,420', '1,042', '99.42%'] },
  { label: 'Q4 2026 · Verified', next: 'Recalculate Q1', values: ['$4,927,836', '46,915', '1,294', '99.94%'] },
  { label: 'Q1 2027 · Verified', next: 'Recalculate Q3', values: ['$6,403,128', '61,308', '1,640', '99.98%'] },
];
// ---------------------------------------------------------------------------------------------

const containers = [...document.querySelectorAll('[data-counter]')];
const spinBtn = document.querySelector('[data-spin]');
const periodEl = document.querySelector('[data-period]');
const badgeEl = document.querySelector('[data-badge]');
const progressEl = document.querySelector('[data-progress]');

let datasetIndex = 0;
let activeSpin = null;

// Deterministic PRNG for clean, varied random slot sequences.
let seed = 419;
const nextDigit = () => {
  seed = (seed * 16807) % 2147483647;
  return seed % 10;
};

const reels = containers.map((container, idx) => buildCounter(container, DATASETS[0].values[idx]));

function buildCounter(container, initialText) {
  container.innerHTML = '';
  const slots = [];
  for (const ch of initialText) {
    if (/\d/.test(ch)) {
      const cell = document.createElement('span');
      cell.className = 'slot-cell';
      const strip = document.createElement('span');
      strip.className = 'slot-strip';
      const dTop = document.createElement('span');
      const dMid = document.createElement('span');
      const dBot = document.createElement('span');
      dTop.className = dMid.className = dBot.className = 'slot-digit';
      dMid.textContent = ch;
      dTop.textContent = String((Number(ch) + 9) % 10);
      dBot.textContent = String((Number(ch) + 1) % 10);
      strip.append(dTop, dMid, dBot);
      // Rest centered on dMid (offset -1 slot height = -33.333% of 3-item strip).
      gsap.set(strip, { y: 0, yPercent: -33.333 });
      cell.appendChild(strip);
      container.appendChild(cell);
      slots.push({ cell, strip, dTop, dMid, dBot, value: Number(ch), target: Number(ch), locked: true });
    } else {
      const sep = document.createElement('span');
      sep.className = 'slot-static';
      sep.textContent = ch;
      container.appendChild(sep);
    }
  }
  return slots;
}

function triggerSpin() {
  datasetIndex = (datasetIndex + 1) % DATASETS.length;
  const targetSet = DATASETS[datasetIndex];
  const startedAt = performance.now();

  let maxDuration = 0;
  const jobs = [];
  reels.forEach((slots, counterIdx) => {
    const digits = targetSet.values[counterIdx].replace(/\D/g, '');
    slots.forEach((slot, digitIdx) => {
      const settleAt = BASE_SETTLE_SEC + digitIdx * DIGIT_STAGGER_SEC + counterIdx * 0.08;
      maxDuration = Math.max(maxDuration, settleAt);
      slot.target = Number(digits[digitIdx] ?? 0);
      slot.locked = false;
      slot.cell.classList.remove('locked');
      slot.cell.classList.add('spinning');
      jobs.push({ slot, settleAt, lastStep: -1, offset: nextDigit() });
    });
  });

  periodEl.textContent = 'Sampling Ledger…';
  periodEl.classList.add('spinning');
  badgeEl.textContent = 'Spinning Slots';
  badgeEl.classList.add('live');
  spinBtn.textContent = targetSet.next;

  const spinId = Symbol('spin');
  activeSpin = spinId;

  function step() {
    if (activeSpin !== spinId) return;
    const elapsed = (performance.now() - startedAt) / 1000;
    const overall = Math.min(1, elapsed / maxDuration);
    progressEl.style.transform = `scaleX(${overall.toFixed(4)})`;

    let allLocked = true;
    for (const job of jobs) {
      const { slot, settleAt } = job;
      if (slot.locked) continue;

      if (elapsed >= settleAt) {
        slot.locked = true;
        slot.value = slot.target;
        slot.dMid.textContent = String(slot.target);
        slot.dTop.textContent = String((slot.target + 9) % 10);
        slot.dBot.textContent = String((slot.target + 1) % 10);
        slot.cell.classList.remove('spinning');
        slot.cell.classList.add('locked');
        gsap.fromTo(
          slot.strip,
          { y: 0, yPercent: -16 },
          { y: 0, yPercent: -33.333, duration: LOCK_BOUNCE, ease: 'back.out(2.2)', overwrite: true },
        );
      } else {
        allLocked = false;
        // Slow down gradually in the final 0.35s before lock-in.
        const remain = settleAt - elapsed;
        const speedFactor = remain < 0.35 ? 0.4 + (remain / 0.35) * 0.6 : 1;
        const pos = elapsed * REEL_SPEED * speedFactor + job.offset;
        const whole = Math.floor(pos);
        const frac = pos - whole;
        if (whole !== job.lastStep) {
          job.lastStep = whole;
          const cur = (whole * 7 + job.offset) % 10;
          slot.dTop.textContent = String((cur + 3) % 10);
          slot.dMid.textContent = String(cur);
          slot.dBot.textContent = String((cur + 7) % 10);
        }
        // Slide continuously through the clipped window so motion is legible even mid-frame.
        const yPct = -frac * 33.333 - 16.666;
        gsap.set(slot.strip, { y: 0, yPercent: yPct });
      }
    }

    if (allLocked) {
      periodEl.textContent = targetSet.label;
      periodEl.classList.remove('spinning');
      badgeEl.textContent = 'Settled';
      badgeEl.classList.remove('live');
      progressEl.style.transform = 'scaleX(1)';
      return;
    }
    requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

spinBtn.addEventListener('click', triggerSpin);
