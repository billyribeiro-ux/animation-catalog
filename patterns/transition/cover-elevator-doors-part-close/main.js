/**
 * Elevator-doors page transition. The call button closes a pair of brass doors over the old
 * view, the dial lamp pulses its floor chime while they hold, the pages swap under cover, and
 * the doors part onto the new view. The dial runs both ways, so the ride replays.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CLOSE_TIME = 0.85; // seconds for the doors to close
const HOLD_TIME = 0.55; // seconds the doors hold closed for the chime
const PART_TIME = 0.95; // seconds for the doors to part
const CHIME_PULSES = 3; // times the chime lamp pulses while the doors hold
// ---------------------------------------------------------------------------------------------

const lift = document.querySelector('[data-lift]');
const doors = {
  left: document.querySelector('[data-door="left"]'),
  right: document.querySelector('[data-door="right"]'),
};
const dial = document.querySelector('[data-dial]');
const lamp = document.querySelector('[data-lamp]');
const glow = document.querySelector('[data-glow]');
const floorEl = document.querySelector('[data-floor]');
const whereEl = document.querySelector('[data-where]');
const views = {
  lobby: document.querySelector('[data-view="lobby"]'),
  roof: document.querySelector('[data-view="roof"]'),
};

gsap.set(doors.left, { xPercent: -102 });
gsap.set(doors.right, { xPercent: 102 });
gsap.set(views.roof, { autoAlpha: 0 });

let riding = false;

function ride(toRoof) {
  if (riding) return;
  riding = true;
  lift.classList.add('transit');
  const current = toRoof ? views.lobby : views.roof;
  const arriving = toRoof ? views.roof : views.lobby;
  const closeAt = CLOSE_TIME;
  const partAt = CLOSE_TIME + HOLD_TIME;

  gsap.timeline({ onComplete: () => { lift.classList.remove('transit'); riding = false; } })
    .to(doors.left, { xPercent: 0, duration: CLOSE_TIME, ease: 'power2.inOut' }, 0)
    .to(doors.right, { xPercent: 0, duration: CLOSE_TIME, ease: 'power2.inOut' }, 0)
    .to(current.querySelector('.copy'), { scale: 0.97, autoAlpha: 0.55, duration: CLOSE_TIME, ease: 'power1.in' }, 0)
    .fromTo([dial, glow], { autoAlpha: 0, y: -12 }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' }, 0.4)
    .add(() => {
      floorEl.textContent = toRoof ? 'R' : 'G';
      whereEl.textContent = toRoof ? 'roof' : 'lobby';
      gsap.fromTo(floorEl, { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.3, ease: 'power3.out' });
    }, closeAt)
    // The chime: lamp and its warm glow pulse while the cab holds between floors.
    .fromTo(lamp, { scale: 0.75, autoAlpha: 0.5 }, { scale: 1.15, autoAlpha: 1, duration: 0.17, yoyo: true, repeat: CHIME_PULSES * 2 - 1, ease: 'sine.inOut' }, closeAt)
    .fromTo(glow, { autoAlpha: 0.2 }, { autoAlpha: 0.75, duration: 0.17, yoyo: true, repeat: CHIME_PULSES * 2 - 1, ease: 'sine.inOut' }, closeAt)
    .to(dial, { autoAlpha: 0, y: -10, duration: 0.28, ease: 'power2.in' }, partAt - 0.28)
    .to(glow, { autoAlpha: 0, duration: 0.28 }, partAt - 0.28)
    .add(() => {
      gsap.set(current, { autoAlpha: 0 });
      gsap.set(arriving, { autoAlpha: 1 });
    }, partAt)
    .to(doors.left, { xPercent: -102, duration: PART_TIME, ease: 'power3.inOut' }, partAt)
    .to(doors.right, { xPercent: 102, duration: PART_TIME, ease: 'power3.inOut' }, partAt)
    .fromTo(arriving.querySelector('.copy'), { y: 30, scale: 1, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: 0.7, ease: 'power3.out' }, partAt + 0.25);
}

document.querySelectorAll('.call-btn').forEach((button) => {
  button.addEventListener('click', () => ride(button.dataset.go === 'roof'));
});
