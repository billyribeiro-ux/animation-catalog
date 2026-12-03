/**
 * Ribbon wave diagonal sweep transition.
 *
 * Five curved SVG color ribbons set inside a diagonally rotated field sweep in with a
 * tight stagger to mask the viewport, trigger a crisp view swap at peak coverage, and
 * sweep out to reveal the incoming exhibition scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RIBBON_COLORS = ['#14182a', '#e94d2f', '#f2b73b', '#275dad', '#1e9e77'];
const RIBBON_ANGLE = -24; // degrees of diagonal tilt for the ribbon field
const SWEEP_IN = 0.72; // seconds for a ribbon to sweep into full coverage
const SWEEP_OUT = 0.78; // seconds for a ribbon to sweep off the far edge
const STAGGER = 0.065; // seconds between successive ribbons
const EASE_IN = 'power2.inOut';
const EASE_OUT = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const exhibits = [...document.querySelectorAll('[data-exhibit]')];
const field = document.querySelector('[data-ribbon-field]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnText = document.querySelector('[data-btn-text]');
const roomLabel = document.querySelector('[data-room]');

field.style.transform = `translate(-50%, -50%) rotate(${RIBBON_ANGLE}deg)`;

// Build five curved diagonal ribbons with expressive S-wave leading and trailing edges.
const ribbons = RIBBON_COLORS.map((color, index) => {
  const wrap = document.createElement('div');
  wrap.className = 'ribbon';
  const offset = (index % 2 === 0 ? 1 : -1) * 75;
  wrap.innerHTML = `
    <svg viewBox="0 0 1200 220" preserveAspectRatio="none">
      <path
        fill="${color}"
        d="M ${140 + offset},0 C ${240 + offset},75 ${20 + offset},145 ${140 + offset},220
           L ${1060 + offset},220 C ${940 + offset},145 ${1160 + offset},75 ${1060 + offset},0 Z"
      />
    </svg>
  `;
  field.appendChild(wrap);
  return wrap;
});

gsap.set(ribbons, { xPercent: -112 });

let active = 0;
let busy = false;

function swapExhibit(next) {
  exhibits[active].classList.remove('is-active');
  exhibits[next].classList.add('is-active');
  active = next;
  roomLabel.textContent = active === 0 ? 'Room 01 / 02' : 'Room 02 / 02';
  btnText.textContent = active === 0 ? 'Sweep to Gallery B' : 'Sweep to Gallery A';
  trigger.classList.toggle('is-night', active === 1);
}

function sweep() {
  if (busy) return;
  busy = true;
  const next = (active + 1) % exhibits.length;
  const swapAt = SWEEP_IN + STAGGER * (ribbons.length - 1) * 0.55;

  gsap.set(ribbons, { xPercent: -112 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(ribbons, { xPercent: -112 });
      busy = false;
    },
  });

  tl.to(
    ribbons,
    {
      xPercent: 0,
      duration: SWEEP_IN,
      stagger: STAGGER,
      ease: EASE_IN,
    },
    0
  )
    .call(() => swapExhibit(next), null, swapAt)
    .to(
      ribbons,
      {
        xPercent: 112,
        duration: SWEEP_OUT,
        stagger: STAGGER,
        ease: EASE_OUT,
      },
      swapAt + 0.08
    );
}

trigger.addEventListener('click', sweep);
