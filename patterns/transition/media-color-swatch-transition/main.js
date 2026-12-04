/**
 * Color swatch transition. Clicking a product colorway swatch drops a circular wash of the
 * new ink colour at the swatch's position; the circle expands across the stage and, because
 * the artwork is blended in luminosity mode over the backdrop, it recolours the print as it
 * passes. Labels swap mid-wash and the accent rule follows once the wash has covered.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const WASH_DURATION = 1.9; // seconds for the circular wash to cover the stage
const WASH_EASE = 'power2.inOut';
const TEXT_AT = 0.55; // share of the wash at which the labels swap
const DRIFT_SCALE = 1.05; // slow ambient zoom on the artwork
const DRIFT_DURATION = 9; // seconds for one leg of the drift
// ---------------------------------------------------------------------------------------------

const stage = document.querySelector('[data-stage]');
const wash = document.querySelector('[data-wash]');
const art = document.querySelector('[data-art]');
const rule = document.querySelector('[data-rule]');
const chipName = document.querySelector('[data-chipname]');
const chipHex = document.querySelector('[data-chiphex]');
const kickerOut = document.querySelector('[data-kickerout]');
const nameOut = document.querySelector('[data-nameout]');
const swatches = [...document.querySelectorAll('.swatch')];

let active = swatches[swatches.length - 1]; // the page loads on Slate
let running = false;

// The artwork never sits perfectly still, so the proof reads as a living object.
gsap.to(art, { scale: DRIFT_SCALE, duration: DRIFT_DURATION, yoyo: true, repeat: -1, ease: 'sine.inOut' });

function swapLabels(name, hex, at) {
  const bits = [chipName, chipHex, kickerOut, nameOut];
  gsap
    .timeline({ delay: at })
    .to(bits, { autoAlpha: 0, duration: 0.18, ease: 'power1.in' })
    .add(() => {
      chipName.textContent = name;
      chipHex.textContent = hex;
      kickerOut.textContent = name;
      nameOut.textContent = name;
    })
    .to(bits, { autoAlpha: 1, duration: 0.22, ease: 'power1.out' });
}

swatches.forEach((button) => {
  button.addEventListener('click', () => {
    if (running || button === active) return;
    running = true;
    active.classList.remove('active');
    button.classList.add('active');
    active = button;
    const name = button.dataset.name;
    const hex = button.dataset.hex;
    const color = button.dataset.color;

    // The wash starts where the pointer clicked and grows to the farthest stage corner.
    const box = stage.getBoundingClientRect();
    const target = button.getBoundingClientRect();
    const x = target.left + target.width / 2 - box.left;
    const y = target.top + target.height / 2 - box.top;
    const radius = Math.hypot(Math.max(x, box.width - x), Math.max(y, box.height - y)) + 2;

    wash.style.background = color;
    wash.style.display = 'block';
    gsap.set(wash, { clipPath: `circle(0px at ${x}px ${y}px)` });
    gsap.to(wash, {
      clipPath: `circle(${radius}px at ${x}px ${y}px)`,
      duration: WASH_DURATION,
      ease: WASH_EASE,
      onComplete() {
        stage.style.setProperty('--bg', color);
        wash.style.display = 'none';
        gsap.to(rule, { backgroundColor: color, duration: 0.6, ease: 'power1.inOut' });
        running = false;
      },
    });
    swapLabels(name, hex, WASH_DURATION * TEXT_AT);
  });
});
