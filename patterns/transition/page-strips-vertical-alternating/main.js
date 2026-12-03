/**
 * Alternating vertical strips page transition.
 * Even columns slide down from above while odd columns slide up from below to cover the
 * outgoing view, swap views at peak coverage, then continue in alternating directions to reveal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STRIP_COUNT = 8; // number of vertical shutter columns
const COVER_DURATION = 0.68; // seconds each strip takes to enter and cover
const EXIT_DURATION = 0.68; // seconds each strip takes to leave and reveal
const STAGGER = 0.045; // seconds between successive strips
const HOLD = 0.03; // brief beat at full cover before revealing the next view
const EASE_IN = 'power3.inOut';
const EASE_OUT = 'power3.out';
// ---------------------------------------------------------------------------------------------

const views = [...document.querySelectorAll('[data-view]')];
const stripsEl = document.querySelector('[data-strips]');

stripsEl.style.gridTemplateColumns = `repeat(${STRIP_COUNT}, 1fr)`;
const strips = [];
for (let i = 0; i < STRIP_COUNT; i++) {
  const el = document.createElement('div');
  const even = i % 2 === 0;
  el.className = `strip ${even ? 'is-even' : 'is-odd'}`;
  el.innerHTML = `<span class="strip-num">${String(i + 1).padStart(2, '0')}</span><span class="strip-dir">${even ? 'SOUTH' : 'NORTH'}</span>`;
  stripsEl.appendChild(el);
  strips.push(el);
  gsap.set(el, { yPercent: even ? -104 : 104 });
}

let activeIndex = 0;
let busy = false;

function runTransition() {
  if (busy) return;
  busy = true;
  const nextIndex = (activeIndex + 1) % views.length;
  const outgoing = views[activeIndex];
  const incoming = views[nextIndex];

  // Reset alternating entry edges before each run.
  strips.forEach((strip, i) => {
    gsap.set(strip, { yPercent: i % 2 === 0 ? -104 : 104 });
  });

  const coverTotal = COVER_DURATION + (STRIP_COUNT - 1) * STAGGER;
  const tl = gsap.timeline({
    onComplete() {
      busy = false;
    },
  });

  // Phase 1: even strips sweep down, odd strips sweep up to close the curtain.
  strips.forEach((strip, i) => {
    tl.to(
      strip,
      { yPercent: 0, duration: COVER_DURATION, ease: EASE_IN },
      i * STAGGER
    );
  });

  // Swap the active view at the covered midpoint.
  tl.call(
    () => {
      outgoing.classList.remove('is-active');
      incoming.classList.add('is-active');
      document.documentElement.style.background = nextIndex === 0 ? '#f3efe7' : '#131715';
      document.body.style.background = nextIndex === 0 ? '#f3efe7' : '#131715';
      activeIndex = nextIndex;
    },
    null,
    coverTotal
  );

  // Phase 2: strips continue in their alternating directions to open the next view.
  const exitStart = coverTotal + HOLD;
  strips.forEach((strip, i) => {
    const even = i % 2 === 0;
    tl.to(
      strip,
      { yPercent: even ? 104 : -104, duration: EXIT_DURATION, ease: EASE_OUT },
      exitStart + i * STAGGER
    );
  });

  // Subtle arrival lift on the incoming headline and artwork.
  const incomingCopy = incoming.querySelector('.headline-wrap');
  const incomingImg = incoming.querySelector('.frame img');
  tl.fromTo(
    incomingCopy,
    { y: 26, opacity: 0.4 },
    { y: 0, opacity: 1, duration: 0.75, ease: 'power3.out', immediateRender: false },
    exitStart + 0.1
  );
  tl.fromTo(
    incomingImg,
    { scale: 1.09 },
    { scale: 1, duration: 0.9, ease: 'power3.out', immediateRender: false },
    exitStart + 0.05
  );
}

document.querySelectorAll('[data-transition]').forEach((btn) => {
  btn.addEventListener('click', runTransition);
});
