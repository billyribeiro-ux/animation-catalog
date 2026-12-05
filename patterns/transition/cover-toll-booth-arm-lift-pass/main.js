/**
 * Toll booth arm lift pass. Paying lifts the striped barrier arm; the next page then drives
 * through the gate on wheels with a rush of motion blur and speed lines, decelerates, and
 * expands until it fills the viewport as the new view.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const ARM_LIFT = 0.6; // seconds the barrier arm takes to rise
const DRIVE_AT = 0.45; // timeline second the pass starts
const DRIVE_TIME = 0.9; // seconds to cross the gate
const BLUR = 9; // px of motion blur at the start of the pass
const SKEW = -12; // deg of speed skew at the start of the pass
const EXPAND_AT = 1.35; // timeline second the page starts filling the viewport
const EXPAND_TIME = 0.95; // seconds the fill takes
const STREAKS = 8; // speed lines drawn during the pass
// ---------------------------------------------------------------------------------------------

const arm = document.querySelector('.arm');
const booth = document.querySelector('.booth');
const car = document.querySelector('.car');
const carPage = document.querySelector('.car-page');
const wheels = document.querySelectorAll('.wheel');
const plateTag = document.querySelector('.plate-tag');
const payBtn = document.querySelector('.pay-btn');
const replay = document.querySelector('.replay');
const streaksBox = document.querySelector('.streaks');
const furniture = [booth, arm, document.querySelector('.toll-copy'), document.querySelector('.exit-sign')];

// Pre-build the speed lines at random heights and hues of amber.
const streaks = [];
for (let i = 0; i < STREAKS; i++) {
  const s = document.createElement('div');
  s.className = 'streak';
  s.style.top = 12 + Math.random() * 74 + 'vh';
  s.style.width = 18 + Math.random() * 16 + 'vw';
  streaksBox.appendChild(s);
  streaks.push(s);
}

gsap.set(car, { left: '-95vw', top: '19vh', width: '76vw', height: '62vh' });
gsap.set(replay, { autoAlpha: 0 });

let tl = null;

function payToll() {
  if (tl) tl.kill();
  tl = gsap.timeline();

  // Reset the previous pass.
  tl.set(car, { left: '-95vw', top: '19vh', width: '76vw', height: '62vh', filter: 'blur(0px)', skewX: 0 }, 0);
  tl.set(wheels, { rotation: 0, opacity: 1 }, 0);
  tl.set(plateTag, { opacity: 1 }, 0);
  tl.set(replay, { autoAlpha: 0 }, 0);
  tl.set(furniture, { autoAlpha: 1 }, 0);

  // The arm lifts.
  tl.to(arm, { rotation: -74, duration: ARM_LIFT, ease: 'back.out(1.5)' }, 0);

  // The page drives through, blurred and skewed while at speed.
  tl.to(car, { left: '12vw', duration: DRIVE_TIME, ease: 'power3.out' }, DRIVE_AT);
  tl.fromTo(
    car,
    { filter: 'blur(' + BLUR + 'px)', skewX: SKEW },
    { filter: 'blur(0px)', skewX: 0, duration: DRIVE_TIME + 0.15, ease: 'power2.out', immediateRender: false },
    DRIVE_AT
  );
  tl.to(wheels, { rotation: 640, duration: DRIVE_TIME + 0.1, ease: 'power2.out' }, DRIVE_AT);

  // Speed lines rush past the gate.
  streaks.forEach((s, i) => {
    tl.fromTo(
      s,
      { x: '-90vw', opacity: 0.9 },
      { x: '230vw', duration: 0.45 + Math.random() * 0.2, ease: 'power1.in', immediateRender: false },
      DRIVE_AT + 0.05 + i * 0.05
    );
  });

  // Arrived: the page expands to become the new view.
  tl.to(car, { left: 0, top: 0, width: '100vw', height: '100vh', duration: EXPAND_TIME, ease: 'power3.inOut' }, EXPAND_AT);
  tl.to(wheels, { opacity: 0, duration: 0.3 }, EXPAND_AT);
  tl.to(plateTag, { opacity: 0, duration: 0.3 }, EXPAND_AT);
  tl.to(furniture, { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, EXPAND_AT);
  tl.to(carPage, { borderRadius: 0, duration: EXPAND_TIME, ease: 'power3.inOut' }, EXPAND_AT);

  // The arm drops behind the new page.
  tl.to(arm, { rotation: 0, duration: 0.6, ease: 'power2.inOut' }, EXPAND_AT + 0.35);
  tl.to(replay, { autoAlpha: 1, duration: 0.3 }, EXPAND_AT + EXPAND_TIME + 0.15);
}

payBtn.addEventListener('click', payToll);
replay.addEventListener('click', payToll);
