/**
 * Padlock lock/unlock: clicking the security control lifts and swings open the shackle
 * with a subtle mechanical recoil on the lock body, shifting the button accent and status
 * copy from locked amber to unlocked emerald.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const DURATION = 1.65; // seconds for the full lock/unlock sequence
const SHACKLE_LIFT = -7; // px the shackle rises before pivoting
const SHACKLE_ANGLE = 28; // degrees the shackle swings open
// ---------------------------------------------------------------------------------------------

const btn = document.querySelector('[data-lock-btn]');
const shackle = document.querySelector('[data-shackle]');
const body = document.querySelector('[data-body]');
const status = document.querySelector('[data-status]');
const title = document.querySelector('[data-title]');
const copy = document.querySelector('[data-copy]');

gsap.set(shackle, { transformOrigin: '32px 21px', y: 0, rotation: 0 });
gsap.set(body, { transformOrigin: '24px 31px', y: 0, rotation: 0 });

let unlocked = false;
let activeTl = null;

function toggleLock() {
  if (activeTl) activeTl.kill();
  unlocked = !unlocked;
  status.dataset.unlocked = String(unlocked);

  activeTl = gsap.timeline();

  if (unlocked) {
    status.textContent = 'Unlocked';
    title.textContent = 'Deployments armed';
    copy.textContent = 'Production gate is open. Signed artifacts can now be promoted to edge.';

    activeTl
      .to(body, { y: 2.5, rotation: -3, duration: DURATION * 0.22, ease: 'power2.out' }, 0)
      .to(shackle, { y: SHACKLE_LIFT, duration: DURATION * 0.38, ease: 'power2.out' }, DURATION * 0.08)
      .to(shackle, { rotation: SHACKLE_ANGLE, duration: DURATION * 0.55, ease: 'back.out(1.7)' }, DURATION * 0.38)
      .to(body, { y: 0, rotation: 0, duration: DURATION * 0.45, ease: 'elastic.out(1, 0.5)' }, DURATION * 0.26)
      .to(
        btn,
        {
          color: '#4ade80',
          borderColor: 'rgba(74, 222, 128, 0.38)',
          backgroundColor: '#13261d',
          duration: DURATION * 0.7,
          ease: 'power2.inOut',
        },
        DURATION * 0.15,
      );
  } else {
    status.textContent = 'Locked';
    title.textContent = 'Deployments locked';
    copy.textContent = 'Production pushes are paused during the maintenance window. Click the padlock to arm releases.';

    activeTl
      .to(shackle, { rotation: 0, duration: DURATION * 0.45, ease: 'power2.inOut' }, 0)
      .to(shackle, { y: 0, duration: DURATION * 0.35, ease: 'power3.in' }, DURATION * 0.35)
      .to(body, { y: 3, duration: DURATION * 0.12, ease: 'power2.out' }, DURATION * 0.66)
      .to(body, { y: 0, duration: DURATION * 0.25, ease: 'back.out(2)' }, DURATION * 0.78)
      .to(
        btn,
        {
          color: '#fbbf24',
          borderColor: 'rgba(251, 191, 36, 0.28)',
          backgroundColor: '#1a212a',
          duration: DURATION * 0.65,
          ease: 'power2.inOut',
        },
        DURATION * 0.15,
      );
  }
}

btn.addEventListener('click', toggleLock);
