/**
 * Hardware-style keypad. Every tap physically depresses the keycap (it sinks into its
 * shadow and glows) and feeds the LCD: the digit rolls into its slot like an odometer
 * drum on an elastic spring, motion-blurred while it spins, a scan band sweeps the
 * display, the progress dot pops and the status line advances. Four digits run a check,
 * then grant or shake-and-refuse before resetting.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLOT_H = 76; // px height of one digit row — must match the CSS
const ROLL_TIME = 2.1; // seconds for a digit to spring into place
const BLUR_TIME = 1.1; // seconds of motion blur while the drum spins
const SCAN_TIME = 2.6; // seconds for the scan band to sweep the display
const CODE = '2580'; // the code that grants access
// ---------------------------------------------------------------------------------------------

const keypad = document.querySelector('[data-keypad]');
const display = document.querySelector('[data-display]');
const slots = [...document.querySelectorAll('[data-slot]')];
const strips = slots.map((slot) => slot.firstElementChild);
const dotEls = [...document.querySelectorAll('[data-dots] i')];
const scan = document.querySelector('[data-scan]');
const status = document.querySelector('[data-status]');
const lamp = document.querySelector('[data-lamp]');
const keys = [...keypad.querySelectorAll('.key')];

let entered = 0;
let busy = false;

gsap.to(lamp, { opacity: 0.35, duration: 0.9, repeat: -1, yoyo: true, ease: 'sine.inOut' });

function setStatus(text, tone) {
  status.textContent = text;
  status.classList.toggle('good', tone === 'good');
  status.classList.toggle('bad', tone === 'bad');
}

function popKey(key) {
  gsap.timeline({ overwrite: 'auto' })
    .to(key, { y: 3, boxShadow: '0 0 0 rgba(9,10,12,1), 0 0 14px rgba(255,180,84,0.28)', duration: 0.07, ease: 'power2.out' })
    .to(key, { y: 0, boxShadow: '0 3px 0 rgba(9,10,12,1), 0 0 0 rgba(255,180,84,0)', duration: 0.42, ease: 'back.out(2.5)' });
}

function enterDigit(digit) {
  if (busy || entered >= 4) return;
  const slot = slots[entered];
  const strip = strips[entered];
  entered += 1;
  slot.classList.remove('granted', 'wrong');
  gsap.to(slot, { opacity: 1, duration: 0.5, ease: 'power2.out' });
  const dot = dotEls[entered - 1];
  dot.classList.add('on');
  gsap.fromTo(dot, { scale: 0.4 }, { scale: 1, duration: 0.4, ease: 'back.out(2.5)', overwrite: 'auto' });
  setStatus(`${entered} of 4`);

  const blur = { v: 1 };
  gsap.timeline()
    .to(strip, { y: -digit * SLOT_H, duration: ROLL_TIME, ease: 'elastic.out(1, 0.55)' }, 0)
    .fromTo(
      blur,
      { v: 1 },
      {
        v: 0,
        duration: BLUR_TIME,
        ease: 'power2.out',
        onUpdate: () => {
          strip.style.filter = blur.v > 0.03 ? `blur(${(blur.v * 2.6).toFixed(2)}px)` : 'none';
        },
      },
      0
    );
  gsap.fromTo(scan, { yPercent: -70, autoAlpha: 0.65 }, { yPercent: 200, autoAlpha: 0, duration: SCAN_TIME, ease: 'power1.inOut', overwrite: 'auto' });

  if (entered === 4) judge();
}

function judge() {
  busy = true;
  setStatus('Checking…');
  const code = slots.map((slot, i) => Math.round(-gsap.getProperty(strips[i], 'y') / SLOT_H)).join('');
  gsap.delayedCall(0.9, () => {
    const good = code === CODE;
    slots.forEach((slot) => slot.classList.add(good ? 'granted' : 'wrong'));
    dotEls.forEach((dot) => {
      dot.style.background = good ? '#7dffb0' : '#ff7a6e';
      dot.style.boxShadow = 'none';
    });
    setStatus(good ? 'Welcome back' : 'Wrong code', good ? 'good' : 'bad');
    lamp.style.background = good ? '#5eea7a' : '#ff5a47';
    if (good) {
      gsap.fromTo(display, { scale: 1 }, { scale: 1.015, duration: 0.16, yoyo: true, repeat: 1, ease: 'power2.out' });
    } else {
      gsap.fromTo(display, { x: 0 }, { x: -9, duration: 0.07, repeat: 5, yoyo: true, ease: 'power1.inOut', clearProps: 'x' });
    }
    gsap.delayedCall(1.4, reset);
  });
}

function reset() {
  slots.forEach((slot) => slot.classList.remove('granted', 'wrong'));
  dotEls.forEach((dot) => {
    dot.classList.remove('on');
    dot.style.background = '';
    dot.style.boxShadow = '';
  });
  gsap.to(slots, { opacity: 0.24, duration: 0.4, ease: 'power2.out' });
  gsap.to(strips, { y: 0, duration: 0.8, ease: 'power3.inOut' });
  lamp.style.background = '#5eea7a';
  entered = 0;
  busy = false;
  gsap.delayedCall(0.5, () => setStatus('Enter access code'));
}

function clearDisplay() {
  if (busy || entered === 0) return;
  entered = 0;
  slots.forEach((slot) => slot.classList.remove('granted', 'wrong'));
  dotEls.forEach((dot) => dot.classList.remove('on'));
  gsap.to(slots, { opacity: 0.24, duration: 0.3, ease: 'power2.out' });
  gsap.to(strips, { y: 0, duration: 0.7, ease: 'power3.inOut' });
  setStatus('Enter access code');
}

function nearestKey(event) {
  let best = null;
  let bestD = Infinity;
  for (const key of keys) {
    const rect = key.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = key;
    }
  }
  return best;
}

keypad.addEventListener('click', (event) => {
  const key = event.target.closest('.key') || nearestKey(event);
  if (!key) return;
  popKey(key);
  const digit = key.dataset.digit;
  const action = key.dataset.action;
  if (digit !== undefined) enterDigit(Number(digit));
  else if (action === 'clear') clearDisplay();
  else if (action === 'enter' && entered > 0 && !busy) judge();
});

// Physical keyboard also works.
window.addEventListener('keydown', (event) => {
  if (/^[0-9]$/.test(event.key)) {
    const key = keys.find((k) => k.dataset.digit === event.key);
    if (key) {
      popKey(key);
      enterDigit(Number(event.key));
    }
  } else if (event.key === 'Escape') {
    clearDisplay();
  }
});
