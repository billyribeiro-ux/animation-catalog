/**
 * Photobooth strip. Each press on the machine fires a white flash, drops a fresh
 * exposure into the next slot of the strip, and develops it: the shot fades from
 * overexposed white (lifted brightness, crushed contrast, no saturation, slight blur)
 * down to full contrast while the strip bumps downward like it is being printed.
 * After four exposures the strip ejects and a fresh one loads from the top.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DEVELOP = 2.2; // seconds from overexposed to fully developed
const OVER = 'brightness(2.6) contrast(0.5) saturate(0.15) blur(1.5px)'; // exposed state
const FULL = 'brightness(1) contrast(1) saturate(1) blur(0px)'; // developed state
const BUMP = 8; // px the strip jolts down when a frame is printed
const SHOTS = [
  { size: '170% 170%', pos: '22% 28%' },
  { size: '210% 210%', pos: '68% 42%' },
  { size: '190% 190%', pos: '40% 74%' },
  { size: '230% 230%', pos: '58% 16%' },
];
const SOURCE = '/assets/abstract-06.jpg';
// ---------------------------------------------------------------------------------------------

const booth = document.querySelector('[data-booth]');
const strip = document.querySelector('[data-strip]');
const flash = document.querySelector('[data-flash]');
const led = document.querySelector('[data-led]');
const counter = document.querySelector('[data-counter]');
const slots = [...document.querySelectorAll('.slot')];

let taken = 0;
let busy = false;

function stamp() {
  const time = new Date();
  const hh = String(time.getHours()).padStart(2, '0');
  const mm = String(time.getMinutes()).padStart(2, '0');
  const ss = String(time.getSeconds()).padStart(2, '0');
  return `${String(taken).padStart(2, '0')} · ${hh}:${mm}:${ss}`;
}

function ejectAndReload() {
  counter.textContent = 'EJECTING STRIP…';
  gsap
    .timeline({ onComplete: () => (busy = false) })
    .to(strip, { yPercent: 118, duration: 0.55, ease: 'power2.in' })
    .add(() => {
      slots.forEach((slot) => {
        slot.classList.remove('paper');
        const shot = slot.querySelector('.shot');
        if (shot) shot.remove();
      });
      taken = 0;
      gsap.set(strip, { yPercent: -118 });
    })
    .to(strip, { yPercent: 0, duration: 0.65, ease: 'power2.out' })
    .add(() => {
      counter.textContent = 'READY · 0 / 4';
      led.classList.remove('busy');
    });
}

function expose() {
  busy = true;
  led.classList.add('busy');

  // Flash blink: hard pop on, soft fade off.
  gsap
    .timeline()
    .to(flash, { opacity: 0.95, duration: 0.09, ease: 'power1.in' })
    .to(flash, { opacity: 0, duration: 0.3, ease: 'power1.out' });

  const slot = slots[taken];
  const crop = SHOTS[taken];
  taken += 1;

  const shot = document.createElement('div');
  shot.className = 'shot';
  shot.style.backgroundImage = `url('${SOURCE}')`;
  shot.style.backgroundSize = crop.size;
  shot.style.backgroundPosition = crop.pos;
  const mark = document.createElement('span');
  mark.className = 'stamp';
  mark.textContent = stamp();
  slot.appendChild(shot);
  slot.appendChild(mark);
  slot.classList.add('paper');

  gsap.fromTo(shot, { filter: OVER }, { filter: FULL, duration: DEVELOP, ease: 'power1.inOut' });
  gsap.fromTo(strip, { y: -BUMP }, { y: 0, duration: 0.7, ease: 'elastic.out(1, 0.55)' });

  counter.textContent = taken < 4 ? `DEVELOPING · ${taken} / 4` : 'STRIP COMPLETE · 4 / 4';
  gsap.delayedCall(DEVELOP + 0.15, () => {
    led.classList.remove('busy');
    if (taken < 4) counter.textContent = `READY · ${taken} / 4`;
    busy = false;
  });
}

booth.addEventListener('click', () => {
  if (busy) return;
  if (taken >= 4) {
    busy = true;
    ejectAndReload();
    return;
  }
  expose();
});

// Ready lamp breathes so the machine reads as live while it waits.
gsap.to('.lamp.on', { opacity: 0.55, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
