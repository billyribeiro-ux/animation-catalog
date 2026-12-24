/**
 * Restored gas pump register: clicking the chrome crank handle pulls it down, spins the
 * previous-sale drums to zero, then rolls the gallons and price wheels at linked speeds
 * (price = gallons * PRICE_PER_GAL) with mechanical Geneva-carry drum transitions.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRICE_PER_GAL = 1.75; // linked ratio between sale and gallons drums
const PREV_GALLONS = 8.4; // previous sale shown while handle is up (8.40 * 1.75 = $14.70 exact)
const TARGET_GALLONS = 12.4; // full tank reading at end of dispense
const RESET_DURATION = 0.34; // seconds to spin drums back to 00.00
const DISPENSE_DURATION = 1.02; // seconds for the linked gallons & price roll
const DIGIT_HEIGHT = 46; // pixel height of one numeral on each cylindrical drum
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const trigger = document.querySelector('[data-trigger]');
const crankArm = document.querySelector('[data-crank-arm]');
const crankTag = document.querySelector('[data-crank-tag]');
const globe = document.querySelector('[data-globe]');
const globeAura = document.querySelector('[data-globe-aura]');
const impeller = document.querySelector('[data-impeller]');
const phaseBadge = document.querySelector('[data-phase]');
const liveReadout = document.querySelector('[data-live-readout]');
const saleBank = document.querySelector('[data-sale-bank]');
const galBank = document.querySelector('[data-gal-bank]');

// Build a 4-digit mechanical drum bank (tens, ones, decimal point, tenths, hundredths)
function createWheelBank(container) {
  const strips = [];
  for (let i = 0; i < 4; i++) {
    if (i === 2) {
      const sep = document.createElement('span');
      sep.className = 'wheel-sep';
      sep.textContent = '.';
      container.appendChild(sep);
    }
    const win = document.createElement('div');
    win.className = i >= 2 ? 'wheel-window frac' : 'wheel-window';
    const strip = document.createElement('div');
    strip.className = 'wheel-strip';
    // 0..9 plus trailing 0 for seamless wrap-around carry
    for (let d = 0; d <= 10; d++) {
      const cell = document.createElement('div');
      cell.className = 'wheel-digit';
      cell.textContent = String(d % 10);
      strip.appendChild(cell);
    }
    win.appendChild(strip);
    container.appendChild(win);
    strips.push(strip);
  }
  return strips;
}

const saleStrips = createWheelBank(saleBank);
const galStrips = createWheelBank(galBank);

// Compute continuous mechanical wheel position with Geneva-carry roll on higher digits
function updateBank(strips, value) {
  const clamped = Math.max(0, value);
  const hundredths = clamped * 100;

  // Least significant drum rolls continuously
  const d3 = hundredths % 10;

  // Higher drums engage smoothly only during the last 0.15 of the previous drum's 9->0 turn
  const carry = (lowerPos) => {
    if (lowerPos <= 9) return 0;
    return Math.min(1, (lowerPos - 9) / 1);
  };

  const raw2 = Math.floor(hundredths / 10) % 10;
  const d2 = raw2 + carry(d3);

  const raw1 = Math.floor(hundredths / 100) % 10;
  const d1 = raw1 + (raw2 === 9 ? carry(d3) : 0);

  const raw0 = Math.floor(hundredths / 1000) % 10;
  const d0 = raw0 + (raw1 === 9 && raw2 === 9 ? carry(d3) : 0);

  const positions = [d0, d1, d2, d3];
  for (let i = 0; i < 4; i++) {
    strips[i].style.transform = `translate3d(0, ${(-positions[i] * DIGIT_HEIGHT).toFixed(2)}px, 0)`;
  }
}

const meter = { gallons: PREV_GALLONS, spin: 0 };
let state = 'idle'; // 'idle' | 'dispensing' | 'full'
let activeTl = null;

function renderMeter() {
  const sale = meter.gallons * PRICE_PER_GAL;
  updateBank(galStrips, meter.gallons);
  updateBank(saleStrips, sale);
  liveReadout.textContent = `${meter.gallons.toFixed(2).padStart(5, '0')} GAL · $${sale.toFixed(2).padStart(5, '0')}`;
  impeller.style.transform = `rotate(${meter.spin.toFixed(1)}deg)`;
}

function setIdle() {
  if (activeTl) activeTl.kill();
  state = 'idle';
  meter.gallons = PREV_GALLONS;
  meter.spin = 0;
  renderMeter();

  gsap.set(crankArm, { rotation: -56 });
  gsap.set(globeAura, { opacity: 0.32 });
  gsap.set(globe, {
    boxShadow:
      'inset 0 0 18px rgba(255,255,255,0.85), 0 0 24px rgba(255,224,158,0.4), 0 10px 24px rgba(0,0,0,0.55)',
  });
  phaseBadge.className = 'phase-badge';
  phaseBadge.textContent = 'HANDLE UP · IDLE';
  crankTag.textContent = 'Crank Handle';
}

function dispense() {
  if (state === 'full') {
    setIdle();
    return;
  }
  if (state === 'dispensing') return;
  state = 'dispensing';

  if (reduced) {
    meter.gallons = TARGET_GALLONS;
    meter.spin = 720;
    renderMeter();
    gsap.set(crankArm, { rotation: 24 });
    gsap.set(globeAura, { opacity: 0.95 });
    phaseBadge.className = 'phase-badge full';
    phaseBadge.textContent = 'FULL READING';
    crankTag.textContent = 'Reset Pump';
    state = 'full';
    return;
  }

  const tl = gsap.timeline({
    onUpdate: renderMeter,
    onComplete() {
      state = 'full';
      phaseBadge.className = 'phase-badge full';
      phaseBadge.textContent = 'FULL READING';
      crankTag.textContent = 'Reset Pump';
    },
  });
  activeTl = tl;

  // 1. Chrome handle cranks down & milk-glass globe brightens
  tl.to(crankArm, { rotation: 28, duration: 0.24, ease: 'power2.inOut' }, 0)
    .to(globeAura, { opacity: 0.96, duration: 0.3, ease: 'power2.out' }, 0.04)
    .to(
      globe,
      {
        boxShadow:
          'inset 0 0 24px rgba(255,255,255,0.98), 0 0 68px rgba(255,224,152,0.92), 0 10px 24px rgba(0,0,0,0.55)',
        duration: 0.3,
        ease: 'power2.out',
      },
      0.04
    )
    .call(() => {
      phaseBadge.className = 'phase-badge rolling';
      phaseBadge.textContent = 'RESETTING TO ZERO';
      crankTag.textContent = 'Dispensing…';
    }, null, 0.1)

    // 2. Mechanical reset spin to 00.00
    .to(meter, { gallons: 0, duration: RESET_DURATION, ease: 'power2.inOut' }, 0.16)

    // 3. Linked dispensing roll (lands squarely mid-roll around preview-1 at ~0.85s, full at ~1.58s)
    .call(() => {
      phaseBadge.textContent = 'DISPENSING · ROLLING';
    }, null, 0.54)
    .to(
      meter,
      {
        gallons: TARGET_GALLONS,
        spin: 1260,
        duration: DISPENSE_DURATION,
        ease: 'power1.inOut',
      },
      0.54
    );
}

setIdle();
trigger.addEventListener('click', dispense);
