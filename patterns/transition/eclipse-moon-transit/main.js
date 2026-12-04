/**
 * Eclipse moon transit. Clicking the sky sends a cratered moon disc sliding across the sun
 * on a slight arc; as it reaches totality the corona blooms, a white flash covers the frame,
 * and the scene behind swaps from day to night (or back on the next click) while the moon
 * keeps travelling and exits the other side.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TRANSIT = 2.3; // seconds the moon takes to cross the full sky
const TOTALITY_AT = 1.15; // seconds into the transit when the moon sits on the sun
const CORONA_BLOOM = 0.55; // seconds for the corona to bloom into totality
const FLASH_HOLD = 0.32; // seconds the white flash stays near full before it thins
const MOON_SPAN = 560; // px either side of centre the moon travels
// ---------------------------------------------------------------------------------------------

const sky = document.querySelector('[data-sky]');
const skyday = document.querySelector('[data-skyday]');
const skynight = document.querySelector('[data-skynight]');
const starsBox = document.querySelector('[data-stars]');
const sunday = document.querySelector('[data-sunday]');
const corona = document.querySelector('[data-corona]');
const moon = document.querySelector('[data-moon]');
const flash = document.querySelector('[data-flash]');
const scenes = [document.querySelector('[data-scene="0"]'), document.querySelector('[data-scene="1"]')];
const plates = [document.querySelector('[data-plate="0"]'), document.querySelector('[data-plate="1"]')];
const topbar = document.querySelector('[data-topbar]');
const hint = document.querySelector('[data-hint]');
const clock = document.querySelector('[data-clock]');

for (let i = 0; i < 44; i++) {
  const star = document.createElement('div');
  star.className = 'star';
  star.style.left = Math.random() * 100 + '%';
  star.style.top = Math.random() * 62 + '%';
  star.style.setProperty('--d', 2.2 + Math.random() * 3 + 's');
  star.style.animationDelay = -Math.random() * 4 + 's';
  if (Math.random() > 0.75) star.style.transform = 'scale(1.6)';
  starsBox.appendChild(star);
}

gsap.set(skynight, { autoAlpha: 0 });
gsap.set(scenes[1], { autoAlpha: 0 });
gsap.set(plates[1], { autoAlpha: 0 });
gsap.set(moon, { x: -MOON_SPAN });

let showing = 0; // 0 = day, 1 = night
let busy = false;

function settleScene(next) {
  showing = next;
  const night = next === 1;
  gsap.set(skyday, { autoAlpha: night ? 0 : 1 });
  gsap.set(skynight, { autoAlpha: night ? 1 : 0 });
  gsap.set(sunday, { opacity: night ? 0 : 1 });
  gsap.set(scenes[0], { autoAlpha: night ? 0 : 1 });
  gsap.set(scenes[1], { autoAlpha: night ? 1 : 0 });
  gsap.set(plates[0], { autoAlpha: night ? 0 : 1 });
  gsap.set(plates[1], { autoAlpha: night ? 1 : 0 });
  clock.textContent = night ? '14:03 LOCAL' : '14:02 LOCAL';
  topbar.classList.toggle('nightmode', night);
  hint.classList.toggle('nightmode', night);
}

function transit(next) {
  if (busy) return;
  busy = true;
  const forward = next === 1;
  const x0 = forward ? -MOON_SPAN : MOON_SPAN;
  const x1 = -x0;

  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // The transit itself: across the sun on a slight arc.
  tl.fromTo(moon, { x: x0 }, { x: x1, duration: TRANSIT, ease: 'power1.inOut' }, 0);
  tl.fromTo(moon, { y: 26 }, { y: -26, duration: TRANSIT / 2, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0);

  // Corona blooms into totality.
  tl.fromTo(corona, { opacity: 0, scale: 1 }, { opacity: 1, scale: 2.3, duration: CORONA_BLOOM, ease: 'power2.out' }, TOTALITY_AT - 0.25);
  tl.to(corona, { opacity: 0, scale: 3.2, duration: 0.5, ease: 'power2.in' }, TOTALITY_AT + 0.3);

  // The flash hides the swap.
  tl.fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.14, ease: 'power1.in' }, TOTALITY_AT - 0.11);
  tl.to(flash, { opacity: 0, duration: 0.42, ease: 'power1.out' }, TOTALITY_AT - 0.11 + 0.14 + FLASH_HOLD);
  tl.call(() => settleScene(next), null, TOTALITY_AT + 0.03);
}

sky.addEventListener('click', () => transit((showing + 1) % 2));
