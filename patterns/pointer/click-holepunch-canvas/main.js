/**
 * Hole punch cover. The page is a paper magazine cover clipped by one SVG path that holds
 * the outer sheet plus every punched hole (even-odd fill). Each click grows a new circular
 * subpath, drops a matching cutout disc that tumbles off the page, and leaves a shadow rim
 * in the hole. The cuts are permanent — the mask only ever grows.
 */

// --- Tunables ---------------------------------------------------------------------------------
const PUNCH_R = 84;   // px radius of a punched hole
const FALL_TIME = 1.7; // seconds the cutout disc takes to fall off the page
// ---------------------------------------------------------------------------------------------

import gsap from 'gsap';

const stage = document.querySelector('[data-stage]');
const clipPath = document.querySelector('[data-clip]');
const rimLayer = document.querySelector('[data-rims]');
const counter = document.querySelector('[data-punches]');
const SVG_NS = 'http://www.w3.org/2000/svg';

const holes = [];
let punches = 0;

// Outer sheet runs clockwise, holes run the other way: even-odd keeps them as cutouts.
function rebuild() {
  let d = 'M0 0H8000V8000H0Z';
  for (const h of holes) {
    d += ` M${(h.x - h.r).toFixed(1)} ${h.y.toFixed(1)}`;
    d += `a${h.r.toFixed(1)} ${h.r.toFixed(1)} 0 1 0 ${(2 * h.r).toFixed(1)} 0`;
    d += `a${h.r.toFixed(1)} ${h.r.toFixed(1)} 0 1 0 ${(-2 * h.r).toFixed(1)} 0Z`;
  }
  clipPath.setAttribute('d', d);
}

stage.addEventListener('click', (event) => {
  const box = stage.getBoundingClientRect();
  const x = event.clientX - box.left;
  const y = event.clientY - box.top;
  if (holes.length >= 40) return;
  punches += 1;
  counter.textContent = String(punches).padStart(2, '0');

  // The cut grows into the clip path.
  const hole = { x, y, r: 1 };
  holes.push(hole);
  rebuild();
  gsap.to(hole, { r: PUNCH_R, duration: 0.26, ease: 'power2.in', onUpdate: rebuild });

  // A shadow rim seats the hole in the paper.
  const rim = document.createElement('div');
  rim.className = 'rim';
  rim.style.left = `${x - PUNCH_R}px`;
  rim.style.top = `${y - PUNCH_R}px`;
  rim.style.width = `${PUNCH_R * 2}px`;
  rim.style.height = `${PUNCH_R * 2}px`;
  rimLayer.appendChild(rim);
  gsap.from(rim, { opacity: 0, duration: 0.4 });

  // The cutout disc carries the same paper stock, noise pattern aligned, and falls away.
  const disc = document.createElement('div');
  disc.className = 'disc';
  const left = x - PUNCH_R;
  const top = y - PUNCH_R;
  disc.style.left = `${left}px`;
  disc.style.top = `${top}px`;
  disc.style.width = `${PUNCH_R * 2}px`;
  disc.style.height = `${PUNCH_R * 2}px`;
  disc.style.setProperty('--nx', `${-left}px`);
  disc.style.setProperty('--ny', `${-top}px`);
  stage.appendChild(disc);
  gsap.to(disc, {
    y: window.innerHeight - top + 280,
    x: gsap.utils.random(-80, 80),
    rotation: gsap.utils.random(-300, 300),
    scale: 0.96,
    duration: FALL_TIME,
    ease: 'power2.in',
    delay: 0.1,
    onComplete: () => disc.remove(),
  });
});
