/**
 * Ground-station dish slew & signal lock: clicking the console button steps the parabolic
 * reflector across the horizon in three damped mechanical stages, settles on the orbital
 * bearing, climbs the signal meter as the lock lamp turns green, and starts the data tape.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const STOW_ANGLE = -58; // SVG rotation degrees when parked low near the west horizon
const TARGET_ANGLE = 56; // SVG rotation degrees aimed directly at the target satellite reticle
const STEP_ANGLES = [-16, 22, TARGET_ANGLE]; // three damped slew steps
const BAR_COUNT = 10; // segments in the signal strength meter
const TAPE_SPEED_PX = 122; // pixels per second the telemetry strip scrolls once locked
// ---------------------------------------------------------------------------------------------

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const trigger = document.querySelector('[data-trigger]');
const cap = document.querySelector('[data-cap]');
const btnLabel = document.querySelector('[data-btn-label]');
const azEl = document.querySelector('[data-az]');
const elEl = document.querySelector('[data-el]');
const dbmEl = document.querySelector('[data-dbm]');
const lockLamp = document.querySelector('[data-lock-lamp]');
const lockText = document.querySelector('[data-lock-text]');
const hudStep = document.querySelector('[data-hud-step]');
const dishPivot = document.querySelector('[data-dish-pivot]');
const slewArc = document.querySelector('[data-slew-arc]');
const rfBeam = document.querySelector('[data-rf-beam]');
const feedLed = document.querySelector('[data-feed-led]');
const barsWrap = document.querySelector('[data-bars]');
const tapeState = document.querySelector('[data-tape-state]');
const tapeStrip = document.querySelector('[data-tape-strip]');
const readHead = document.querySelector('[data-read-head]');
const reelLeft = document.querySelector('[data-reel-left]');
const reelRight = document.querySelector('[data-reel-right]');

// Build 10 stepped signal bars
const barEls = [];
for (let i = 0; i < BAR_COUNT; i++) {
  const slot = document.createElement('div');
  slot.className = 'bar-slot';
  const bar = document.createElement('div');
  bar.className = 'bar';
  const pct = 24 + (i / (BAR_COUNT - 1)) * 76;
  bar.style.height = `${pct}%`;
  slot.appendChild(bar);
  barsWrap.appendChild(slot);
  barEls.push(bar);
}

// Build repeating telemetry frames for the data tape
const PACKETS = [
  ['SYNC 7F', 'SNR 18.4 dB'],
  ['PKT 0412', 'CRC OK'],
  ['ORB 64.2°', 'AZ 142.8°'],
  ['FRAME 8A', 'BIT 64.0K'],
  ['LOCK 001', 'TEMP -14C'],
  ['SYNC 7F', 'SNR 18.7 dB'],
  ['PKT 0413', 'CRC OK'],
  ['ORB 64.3°', 'AZ 142.9°'],
];
const tapeFrames = [...PACKETS, ...PACKETS];
tapeFrames.forEach(([head, sub]) => {
  const frame = document.createElement('div');
  frame.className = 'tape-frame';
  frame.innerHTML = `<b>${head}</b><span>${sub}</span>`;
  tapeStrip.appendChild(frame);
});

const rig = { angle: STOW_ANGLE, signal: 0.08 };
let state = 'parked'; // 'parked' | 'slewing' | 'locked'
let mainTl = null;
let tapeTween = null;
let reelTween = null;

function arcPath(fromDeg, toDeg, radius) {
  const cx = 290;
  const cy = 340;
  // Dish boresight points straight up (-90 deg) when rotation is 0
  const a0 = ((fromDeg - 90) * Math.PI) / 180;
  const a1 = ((toDeg - 90) * Math.PI) / 180;
  const x0 = cx + Math.cos(a0) * radius;
  const y0 = cy + Math.sin(a0) * radius;
  const x1 = cx + Math.cos(a1) * radius;
  const y1 = cy + Math.sin(a1) * radius;
  const sweep = toDeg >= fromDeg ? 1 : 0;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${radius} ${radius} 0 0 ${sweep} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

function renderRig() {
  dishPivot.setAttribute('transform', `translate(290, 340) rotate(${rig.angle.toFixed(2)})`);
  const progress = gsap.utils.clamp(0, 1, (rig.angle - STOW_ANGLE) / (TARGET_ANGLE - STOW_ANGLE));
  const az = 48 + progress * 94.8;
  const el = 12 + progress * 52.2;
  azEl.textContent = `${az.toFixed(1).padStart(5, '0')}°`;
  elEl.textContent = `${el.toFixed(1)}°`;

  if (Math.abs(rig.angle - STOW_ANGLE) < 0.8) {
    slewArc.setAttribute('d', 'M 290 340');
  } else {
    slewArc.setAttribute('d', arcPath(STOW_ANGLE, rig.angle, 150));
  }

  const litCount = Math.round(rig.signal * BAR_COUNT);
  const dbm = Math.round(-112 + rig.signal * 54);
  dbmEl.textContent = `${dbm} dBm`;

  barEls.forEach((bar, idx) => {
    if (idx < litCount) {
      if (state === 'locked' || rig.signal > 0.65) {
        bar.style.background = idx >= 7 ? '#5ef7b5' : '#2be28d';
        bar.style.boxShadow = '0 0 10px rgba(43, 226, 141, 0.45)';
      } else {
        bar.style.background = '#f5a623';
        bar.style.boxShadow = '0 0 8px rgba(245, 166, 35, 0.35)';
      }
    } else {
      bar.style.background = '#1b2430';
      bar.style.boxShadow = 'none';
    }
  });
}

function stopTape() {
  if (tapeTween) tapeTween.kill();
  if (reelTween) reelTween.kill();
  tapeTween = null;
  reelTween = null;
  gsap.set(tapeStrip, { x: 0, opacity: 0.25 });
  gsap.set(readHead, { opacity: 0.25 });
  gsap.set([reelLeft, reelRight], { rotation: 0, transformOrigin: '50% 50%' });
}

function startTape() {
  tapeState.textContent = 'RECORDING · LOCKED';
  tapeState.classList.add('live');
  gsap.set(tapeStrip, { opacity: 1 });
  gsap.set(readHead, { opacity: 1 });

  if (reduced) {
    gsap.set(tapeStrip, { x: -160 });
    return;
  }

  const loopWidth = PACKETS.length * 122;
  tapeTween = gsap.fromTo(
    tapeStrip,
    { x: 0 },
    { x: -loopWidth, duration: loopWidth / TAPE_SPEED_PX, ease: 'none', repeat: -1 }
  );
  reelTween = gsap.to([reelLeft, reelRight], {
    rotation: 360,
    duration: 2.2,
    ease: 'none',
    repeat: -1,
    transformOrigin: '50% 50%',
  });
}

function setParked() {
  if (mainTl) mainTl.kill();
  stopTape();
  state = 'parked';
  rig.angle = STOW_ANGLE;
  rig.signal = 0.08;
  renderRig();

  lockLamp.className = 'lock-lamp';
  lockText.className = 'lock-text';
  lockText.textContent = 'PARKED';
  hudStep.textContent = 'MODE: STOW · 0/3 STEPS';
  btnLabel.textContent = 'Slew & Lock';
  cap.classList.remove('is-locked');
  tapeState.textContent = 'HALTED · NO CARRIER';
  tapeState.classList.remove('live');
  gsap.set(rfBeam, { opacity: 0 });
  feedLed.setAttribute('fill', '#f5a623');
}

function runAcquire() {
  if (state === 'locked') {
    setParked();
    return;
  }
  if (state === 'slewing') return;
  state = 'slewing';

  if (reduced) {
    rig.angle = TARGET_ANGLE;
    rig.signal = 0.92;
    state = 'locked';
    renderRig();
    lockLamp.className = 'lock-lamp locked';
    lockText.className = 'lock-text locked';
    lockText.textContent = 'CARRIER LOCK';
    hudStep.textContent = 'MODE: TRACKING · 3/3 LOCKED';
    btnLabel.textContent = 'Stow Dish';
    cap.classList.add('is-locked');
    gsap.set(rfBeam, { opacity: 1 });
    feedLed.setAttribute('fill', '#3bf09c');
    startTape();
    return;
  }

  lockLamp.className = 'lock-lamp slewing';
  lockText.className = 'lock-text slewing';
  lockText.textContent = 'SLEWING…';
  btnLabel.textContent = 'Slewing…';
  tapeState.textContent = 'PRIMING · SYNC SEARCH';

  const tl = gsap.timeline({
    onUpdate: renderRig,
  });
  mainTl = tl;

  // Tactile button press feedback on inner cap
  tl.to(cap, { y: 2, duration: 0.08, ease: 'power2.out' }, 0)
    .to(cap, { y: 0, duration: 0.14, ease: 'power2.out' }, 0.08)

    // Step 1: initial damped slew
    .call(() => {
      hudStep.textContent = 'MODE: SLEWING · STEP 1/3';
    }, null, 0.04)
    .to(rig, { angle: STEP_ANGLES[0], signal: 0.22, duration: 0.36, ease: 'power3.out' }, 0.04)

    // Step 2: mid-horizon damped slew (lands squarely around preview-1 at ~0.85s)
    .call(() => {
      hudStep.textContent = 'MODE: SLEWING · STEP 2/3';
    }, null, 0.46)
    .to(rig, { angle: STEP_ANGLES[1], signal: 0.42, duration: 0.44, ease: 'power3.out' }, 0.46)

    // Step 3: final damped settle onto orbital bearing
    .call(() => {
      hudStep.textContent = 'MODE: SETTLING · STEP 3/3';
    }, null, 0.96)
    .to(rig, { angle: STEP_ANGLES[2], duration: 0.36, ease: 'back.out(1.3)' }, 0.96)

    // Carrier lock: green lamp, RF beam, climbing signal bars, and live data tape
    .call(() => {
      state = 'locked';
      lockLamp.className = 'lock-lamp locked';
      lockText.className = 'lock-text locked';
      lockText.textContent = 'CARRIER LOCK';
      hudStep.textContent = 'MODE: TRACKING · 3/3 LOCKED';
      btnLabel.textContent = 'Stow Dish';
      cap.classList.add('is-locked');
      feedLed.setAttribute('fill', '#3bf09c');
      startTape();
    }, null, 1.32)
    .to(rfBeam, { opacity: 1, duration: 0.24, ease: 'power2.out' }, 1.32)
    .to(rig, { signal: 0.92, duration: 0.32, ease: 'power2.out' }, 1.32);
}

setParked();
trigger.addEventListener('click', runAcquire);
