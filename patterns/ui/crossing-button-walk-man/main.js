/**
 * Pedestrian crossing request button: clicking the steel plunger compresses it with spring
 * travel, illuminates the amber WAIT box in the cast housing, then switches the far-side
 * signal to the green walking man with a live countdown.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PRESS_DEPTH_PX = 8; // inward travel of the steel plunger cap
const WAIT_HOLD_SEC = 1.05; // seconds the amber WAIT box holds before walk clears
const WALK_SECONDS = 12; // starting countdown on the far-side walk signal
const SPRING_RELEASE_SEC = 0.28; // elastic return time for the steel plunger
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const trigger = document.querySelector('[data-trigger]');
const plungerCap = document.querySelector('[data-plunger-cap]');
const plungerRing = document.querySelector('[data-plunger-ring]');
const waitGlow = document.querySelector('[data-wait-glow]');
const waitWord = document.querySelector('[data-wait-word]');
const castGlow = document.querySelector('[data-cast-glow]');
const redMan = document.querySelector('[data-red-man]');
const redHalo = document.querySelector('[data-red-halo]');
const greenMan = document.querySelector('[data-green-man]');
const greenHalo = document.querySelector('[data-green-halo]');
const countdownEl = document.querySelector('[data-countdown]');
const sheenRed = document.querySelector('[data-sheen-red]');
const sheenAmber = document.querySelector('[data-sheen-amber]');
const sheenGreen = document.querySelector('[data-sheen-green]');
const pill = document.querySelector('[data-pill]');
const detail = document.querySelector('[data-detail]');
const kickerDot = document.querySelector('[data-kicker-dot]');

let phase = 'idle'; // 'idle' | 'running' | 'walk'
let activeTimeline = null;
let countdownTimer = null;

function setIdleState() {
  if (activeTimeline) activeTimeline.kill();
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = null;
  phase = 'idle';

  gsap.set(plungerCap, {
    y: 0,
    scale: 1,
    boxShadow:
      'inset 0 3px 4px rgba(255,255,255,0.85), inset 0 -5px 8px rgba(18,22,28,0.55), 0 10px 14px rgba(0,0,0,0.75)',
  });
  gsap.set(plungerRing, { opacity: 0, scale: 0.92 });
  gsap.set([waitGlow, castGlow, sheenAmber, greenHalo, sheenGreen], { opacity: 0 });
  gsap.set([redHalo, sheenRed], { opacity: 0.9 });
  gsap.set(redMan, { opacity: 1, fill: '#ff453a', filter: 'drop-shadow(0 0 12px rgba(255,69,58,0.95))' });
  gsap.set(greenMan, { opacity: 0.24, fill: '#1b2a22', filter: 'none' });

  waitWord.classList.remove('lit');
  countdownEl.classList.remove('active');
  countdownEl.textContent = '--';

  pill.className = 'status-pill';
  pill.textContent = 'HOLD · RED';
  detail.textContent = 'Waiting for pedestrian request.';
  kickerDot.style.background = '#ff453a';
  kickerDot.style.boxShadow = '0 0 10px rgba(255, 69, 58, 0.8)';
}

function startCountdown() {
  let remaining = WALK_SECONDS;
  countdownEl.textContent = String(remaining).padStart(2, '0');
  countdownEl.classList.add('active');
  if (countdownTimer) clearInterval(countdownTimer);
  countdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      countdownEl.textContent = '00';
      return;
    }
    countdownEl.textContent = String(remaining).padStart(2, '0');
    detail.textContent = `Walk signal active — ${remaining}s remaining to cross.`;
  }, 1000);
}

function triggerCrossing() {
  if (phase === 'walk') {
    setIdleState();
    return;
  }
  if (phase === 'running') return;
  phase = 'running';

  if (reduced) {
    gsap.set([waitGlow, castGlow, sheenAmber, redHalo, sheenRed], { opacity: 0 });
    gsap.set(redMan, { opacity: 0.22, fill: '#311a1a', filter: 'none' });
    gsap.set([greenHalo, sheenGreen], { opacity: 0.95 });
    gsap.set(greenMan, { opacity: 1, fill: '#2ef295', filter: 'drop-shadow(0 0 14px rgba(46,242,149,0.95))' });
    waitWord.classList.remove('lit');
    pill.className = 'status-pill is-walk';
    pill.textContent = 'WALK · GREEN';
    detail.textContent = `Walk signal active — ${WALK_SECONDS}s remaining to cross.`;
    kickerDot.style.background = '#2ef295';
    kickerDot.style.boxShadow = '0 0 10px rgba(46, 242, 149, 0.85)';
    startCountdown();
    phase = 'walk';
    return;
  }

  const walkAt = 0.22 + WAIT_HOLD_SEC;
  const tl = gsap.timeline({
    onComplete() {
      phase = 'walk';
    },
  });
  activeTimeline = tl;

  // 1. Steel plunger compresses with spring resistance
  tl.to(
    plungerCap,
    {
      y: PRESS_DEPTH_PX,
      scale: 0.94,
      boxShadow:
        'inset 0 2px 3px rgba(255,255,255,0.45), inset 0 -2px 5px rgba(10,12,16,0.7), 0 2px 4px rgba(0,0,0,0.9)',
      duration: 0.16,
      ease: 'power2.out',
    },
    0
  )
    .to(plungerRing, { opacity: 0.95, scale: 1.03, duration: 0.2, ease: 'power2.out' }, 0.04)
    // 2. Amber WAIT lens ignites and bathes cast box + wet road
    .call(
      () => {
        waitWord.classList.add('lit');
        pill.className = 'status-pill is-wait';
        pill.textContent = 'REGISTERED · WAIT';
        detail.textContent = 'Request latched in cast box — clearing traffic.';
        kickerDot.style.background = '#ffb72b';
        kickerDot.style.boxShadow = '0 0 10px rgba(255, 183, 43, 0.85)';
      },
      null,
      0.14
    )
    .to(waitGlow, { opacity: 1, duration: 0.18, ease: 'power2.out' }, 0.14)
    .to([castGlow, sheenAmber], { opacity: 0.95, duration: 0.28, ease: 'power2.out' }, 0.16)
    // 3. Plunger rebounds with damped spring as WAIT clears and green man illuminates
    .to(
      plungerCap,
      {
        y: 0,
        scale: 1,
        boxShadow:
          'inset 0 3px 4px rgba(255,255,255,0.85), inset 0 -5px 8px rgba(18,22,28,0.55), 0 10px 14px rgba(0,0,0,0.75)',
        duration: SPRING_RELEASE_SEC,
        ease: 'back.out(2.2)',
      },
      walkAt
    )
    .to(plungerRing, { opacity: 0, scale: 1.12, duration: 0.24, ease: 'power2.out' }, walkAt)
    .to([waitGlow, castGlow, sheenAmber], { opacity: 0, duration: 0.2, ease: 'power2.in' }, walkAt)
    .to([redHalo, sheenRed], { opacity: 0, duration: 0.18, ease: 'power2.in' }, walkAt)
    .to(redMan, { opacity: 0.2, fill: '#331c1c', filter: 'none', duration: 0.18 }, walkAt)
    .call(
      () => {
        waitWord.classList.remove('lit');
        pill.className = 'status-pill is-walk';
        pill.textContent = 'WALK · GREEN';
        detail.textContent = `Walk signal active — ${WALK_SECONDS}s remaining to cross.`;
        kickerDot.style.background = '#2ef295';
        kickerDot.style.boxShadow = '0 0 10px rgba(46, 242, 149, 0.85)';
        startCountdown();
      },
      null,
      walkAt + 0.06
    )
    .to([greenHalo, sheenGreen], { opacity: 0.95, duration: 0.24, ease: 'power2.out' }, walkAt + 0.06)
    .to(
      greenMan,
      {
        opacity: 1,
        fill: '#2ef295',
        filter: 'drop-shadow(0 0 14px rgba(46,242,149,0.95))',
        duration: 0.2,
        ease: 'power2.out',
      },
      walkAt + 0.06
    );
}

setIdleState();
trigger.addEventListener('click', triggerCrossing);
