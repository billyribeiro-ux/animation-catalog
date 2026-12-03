/**
 * Circular iris top-center transition.
 * A CSS clip-path circle expands radially downward from the top-center header trigger to
 * reveal the incoming full-bleed view, traced by a luminous edge ring.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 2.05; // seconds for the circular mask to sweep from top-center to full cover
const EASE = 'power2.inOut';
const IMAGE_SCALE_FROM = 1.08; // subtle zoom-out settle on the incoming artwork
const RING_PAD = 24; // extra px added to the target radius so corners clear cleanly
// ---------------------------------------------------------------------------------------------

const scenes = [...document.querySelectorAll('[data-scene]')];
const trigger = document.querySelector('[data-trigger]');
const labelEl = document.querySelector('[data-label]');
const seasonEl = document.querySelector('[data-season]');
const topbar = document.querySelector('[data-topbar]');
const ring = document.querySelector('[data-ring]');

let activeIndex = 0;
let busy = false;

function getOrigin() {
  const rect = trigger.getBoundingClientRect();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const maxR = Math.hypot(Math.max(x, window.innerWidth - x), window.innerHeight - y) + RING_PAD;
  return { x, y, maxR };
}

function updateHeader(index) {
  const dark = index === 1;
  topbar.classList.toggle('topbar--dark', dark);
  topbar.classList.toggle('topbar--light', !dark);
  labelEl.textContent = dark ? 'Switch to Daylight' : 'Switch to Nocturne';
  seasonEl.textContent = dark ? 'Edition 02 · Night' : 'Edition 01 · Day';
}

function runTransition() {
  if (busy) return;
  busy = true;

  const fromScene = scenes[activeIndex];
  const nextIndex = (activeIndex + 1) % scenes.length;
  const toScene = scenes[nextIndex];
  const toImg = toScene.querySelector('img');
  const { x, y, maxR } = getOrigin();

  toScene.classList.add('is-incoming');
  toScene.style.clipPath = `circle(0px at ${x}px ${y}px)`;
  gsap.set(toImg, { scale: IMAGE_SCALE_FROM });

  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.width = '0px';
  ring.style.height = '0px';
  ring.style.opacity = '0.9';

  const iris = { radius: 0 };

  const tl = gsap.timeline({
    onUpdate() {
      const r = iris.radius;
      toScene.style.clipPath = `circle(${r.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`;
      ring.style.width = `${(r * 2).toFixed(1)}px`;
      ring.style.height = `${(r * 2).toFixed(1)}px`;
    },
    onComplete() {
      fromScene.classList.remove('is-base');
      toScene.classList.remove('is-incoming');
      toScene.classList.add('is-base');
      toScene.style.clipPath = '';
      ring.style.opacity = '0';
      activeIndex = nextIndex;
      busy = false;
    },
  });

  tl.to(iris, { radius: maxR, duration: DURATION, ease: EASE }, 0)
    .to(toImg, { scale: 1, duration: DURATION, ease: 'power2.out' }, 0)
    .to(ring, { opacity: 0, duration: 0.4, ease: 'power2.out' }, DURATION - 0.35)
    .call(() => updateHeader(nextIndex), null, DURATION * 0.22);
}

trigger.addEventListener('click', runTransition);
