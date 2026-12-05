/**
 * Diagonal Venetian blind close-open transition.
 *
 * Ten parallel slats angled at SLAT_ANGLE rotate shut around their X axis in a staggered
 * 3D perspective wave to cover the outgoing room, trigger a crisp view swap at peak closure,
 * and rotate back open in sequence onto the incoming scene.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SLAT_COUNT = 10; // number of angled Venetian slats
const SLAT_ANGLE = -22; // diagonal pitch angle of the louver bank in degrees
const CLOSE_DURATION = 0.34; // seconds for each slat to rotate from edge-on to closed
const OPEN_DURATION = 0.3; // seconds for each slat to rotate back open
const STAGGER = 0.025; // seconds between successive slats in the wave
const EASE_CLOSE = 'power2.inOut';
const EASE_OPEN = 'power2.inOut';
// ---------------------------------------------------------------------------------------------

const rooms = [...document.querySelectorAll('[data-room]')];
const field = document.querySelector('[data-louver-field]');
const trigger = document.querySelector('[data-transition-trigger]');
const btnLabel = document.querySelector('[data-btn-label]');
const pavilionLabel = document.querySelector('[data-pavilion]');

field.style.transform = `translate(-50%, -50%) rotate(${SLAT_ANGLE}deg)`;

const slats = [];
for (let i = 0; i < SLAT_COUNT; i++) {
  const slat = document.createElement('div');
  slat.className = 'slat';
  field.appendChild(slat);
  slats.push(slat);
}

gsap.set(slats, { rotateX: 90, opacity: 0 });

let activeIndex = 0;
let animating = false;

function swapRoom(nextIndex) {
  rooms[activeIndex].classList.remove('is-active');
  rooms[nextIndex].classList.add('is-active');
  activeIndex = nextIndex;
  pavilionLabel.textContent =
    activeIndex === 0 ? 'Pavilion 01 — Morning' : 'Pavilion 02 — Evening';
  btnLabel.textContent = activeIndex === 0 ? 'Cycle Louvers →' : 'Return to Morning →';
  trigger.classList.toggle('is-twilight', activeIndex === 1);
}

function cycleLouvers() {
  if (animating) return;
  animating = true;
  const nextIndex = (activeIndex + 1) % rooms.length;
  const closeEnd = CLOSE_DURATION + STAGGER * (SLAT_COUNT - 1);
  const swapAt = closeEnd - 0.06;

  gsap.set(slats, { rotateX: 90, opacity: 1 });

  const tl = gsap.timeline({
    onComplete() {
      gsap.set(slats, { rotateX: 90, opacity: 0 });
      animating = false;
    },
  });

  tl.to(
    slats,
    {
      rotateX: 0,
      duration: CLOSE_DURATION,
      stagger: STAGGER,
      ease: EASE_CLOSE,
    },
    0
  )
    .call(() => swapRoom(nextIndex), null, swapAt)
    .to(
      slats,
      {
        rotateX: -90,
        duration: OPEN_DURATION,
        stagger: STAGGER,
        ease: EASE_OPEN,
      },
      closeEnd + 0.04
    );
}

trigger.addEventListener('click', cycleLouvers);
