/**
 * Shutter snap to polaroid print. The viewfinder holds six wedge blades arranged around the
 * centre; a click slides them shut, fires a white flash, slides them open again, and drops a
 * fresh polaroid onto the drying rack. The print slides up with a tilt and "develops" — its
 * image animates from a washed-out sepia to full saturation. Shots land in six rotating
 * rack slots, so a busy session keeps the newest six prints.
 */

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_T = 0.3;   // seconds for the blades to close
const FLASH_T = 0.5;   // seconds for the flash to fade
const OPEN_T = 0.48;   // seconds for the blades to reopen
const PRINT_T = 0.85;  // seconds for the print to slide out
const DEVELOP_T = 1.6; // seconds for the image to develop
const SLOTS = 6;       // prints kept on the rack
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const finder = document.querySelector('[data-finder]');
const bladesLayer = document.querySelector('[data-blades]');
const flash = document.querySelector('[data-flash]');
const tray = document.querySelector('[data-tray]');
const counter = document.querySelector('[data-count]');
const shutterline = document.querySelector('[data-shutter]');

const blades = [];
const prints = {};
let D = 1;
let busy = false;
let shots = 6;

function buildBlades() {
  bladesLayer.textContent = '';
  blades.length = 0;
  const w = finder.clientWidth;
  const h = finder.clientHeight;
  const diag = Math.hypot(w, h);
  const S = diag * 2.6;
  D = diag * 0.72;
  for (let i = 0; i < 6; i++) {
    const a1 = ((i * 60 - 38) * Math.PI) / 180;
    const a2 = ((i * 60 + 38) * Math.PI) / 180;
    const blade = document.createElement('div');
    blade.className = 'blade';
    blade.style.width = `${S}px`;
    blade.style.height = `${S}px`;
    blade.style.left = '50%';
    blade.style.top = '50%';
    blade.style.marginLeft = `${-S / 2}px`;
    blade.style.marginTop = `${-S / 2}px`;
    blade.style.clipPath = `polygon(50% 50%, ${(50 + Math.cos(a1) * 200).toFixed(2)}% ${(50 + Math.sin(a1) * 200).toFixed(2)}%, ${(50 + Math.cos(a2) * 200).toFixed(2)}% ${(50 + Math.sin(a2) * 200).toFixed(2)}%)`;
    blade.dataset.dx = Math.cos((i * 60) * Math.PI / 180).toFixed(4);
    blade.dataset.dy = Math.sin((i * 60) * Math.PI / 180).toFixed(4);
    bladesLayer.appendChild(blade);
    blades.push(blade);
  }
  gsap.set(blades, {
    x: (i) => Number(blades[i].dataset.dx) * D,
    y: (i) => Number(blades[i].dataset.dy) * D,
  });
}

function addPrint() {
  const slot = shots % SLOTS;
  if (prints[slot]) prints[slot].remove();
  const el = document.createElement('div');
  el.className = 'print';
  el.style.left = `${10 + slot * 44}px`;
  el.innerHTML = '<div class="photo"><img src="/assets/abstract-03.jpg" alt=""></div>';
  tray.appendChild(el);
  prints[slot] = el;

  const img = el.querySelector('img');
  img.style.objectPosition = `${20 + Math.random() * 60}% 50%`;
  const rot = [-6, -2, 3, -4, 5, -1][slot] + gsap.utils.random(-2, 2);
  gsap.fromTo(el, { y: -175, rotation: rot - 6 }, { y: 0, rotation: rot, duration: PRINT_T, ease: 'power2.out' });
  gsap.fromTo(
    img,
    { filter: 'saturate(0.15) contrast(0.75) brightness(1.3) sepia(0.4)' },
    { filter: 'saturate(1.05) contrast(1) brightness(1)', duration: DEVELOP_T, ease: 'power1.inOut', delay: 0.15 }
  );
}

finder.addEventListener('click', () => {
  if (busy) return;
  busy = true;
  shots += 1;
  shutterline.textContent = 'shutter — firing';
  const tl = gsap.timeline({
    onComplete: () => {
      shutterline.textContent = 'shutter — ready';
    },
  });
  tl.set(flash, { opacity: 0 });
  tl.to(blades, { x: 0, y: 0, duration: CLOSE_T, ease: 'power3.in', stagger: 0.012 });
  tl.to(flash, { opacity: 1, duration: 0.07, ease: 'power1.in' }, CLOSE_T);
  tl.to(flash, { opacity: 0, duration: FLASH_T, ease: 'power2.out' }, CLOSE_T + 0.09);
  tl.call(() => {
    counter.textContent = String(shots).padStart(2, '0');
  }, null, CLOSE_T + 0.05);
  tl.to(blades, {
    x: (i) => Number(blades[i].dataset.dx) * D,
    y: (i) => Number(blades[i].dataset.dy) * D,
    duration: OPEN_T,
    ease: 'power3.out',
    stagger: 0.012,
  }, CLOSE_T + 0.16);
  tl.call(addPrint, null, CLOSE_T + 0.25);
  tl.call(() => {
    busy = false;
  }, null, CLOSE_T + 0.85);
});

buildBlades();
window.addEventListener('resize', buildBlades);
