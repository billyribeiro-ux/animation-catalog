/**
 * Linear-edit transition. One press runs a real preroll: both deck counters spin back ten
 * seconds of timecode while the reels rewind under motion streaks, the decks roll forward,
 * and the record deck crashes into record at the edit point — the monitor then cuts from the
 * off-air slate to the incoming program, which keeps rolling.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PREROLL_TC = 10; // seconds of timecode both decks sit before the cut
const HOLD = 0.25; // seconds before the counters start to run back
const REWIND = 1.25; // seconds the counters take to run back to zero
const ROLL = 0.1; // seconds of forward roll before the crash into record
const REC_AT = HOLD + REWIND + ROLL; // the moment the record lamp thunks in
const ROLLING_SPIN = 6; // seconds the reels keep rolling the new program
// ---------------------------------------------------------------------------------------------

const q = (s) => document.querySelector(s);
const els = {
  console: q('[data-console]'),
  lamp: q('[data-lamp]'),
  state: q('[data-state]'),
  tcMaster: q('[data-tc-master]'),
  tcA: q('[data-tc-a]'),
  tcB: q('[data-tc-b]'),
  modeA: q('[data-mode-a]'),
  modeB: q('[data-mode-b]'),
  slateImg: q('.slate-img'),
  programImg: q('.program-img'),
  slateCard: q('[data-slate-card]'),
  lower: q('[data-lower]'),
  osd: q('[data-osd]'),
  flash: q('[data-flash]'),
  bands: q('[data-bands]'),
  status: q('[data-status]'),
  viewA: q('[data-view-a]'),
  viewB: q('[data-view-b]'),
};

function buildReels(container) {
  const rots = [];
  for (let r = 0; r < 2; r++) {
    const reel = document.createElement('div');
    reel.className = 'reel';
    const rot = document.createElement('div');
    rot.className = 'rot';
    for (let i = 0; i < 3; i++) {
      const spoke = document.createElement('div');
      spoke.className = 'spoke';
      spoke.style.transform = `rotate(${i * 60}deg)`;
      rot.appendChild(spoke);
    }
    const streak = document.createElement('div');
    streak.className = 'streak';
    rot.appendChild(streak);
    const hub = document.createElement('div');
    hub.className = 'hub';
    reel.append(rot, hub);
    container.appendChild(reel);
    rots.push(rot);
  }
  return rots;
}

const rots = [...buildReels(q('[data-reels-a]')), ...buildReels(q('[data-reels-b]'))];
const streaks = rots.map((rot) => rot.querySelector('.streak'));

const tc = { a: PREROLL_TC, b: PREROLL_TC };
const spin = { deg: 0 };
const pad = (n) => String(n).padStart(2, '0');
const fmt = (t) => {
  const v = Math.max(0, t);
  return `00:00:${pad(Math.floor(v) % 60)}:${pad(Math.floor((v % 1) * 25))}`;
};

let lastA = '';
let lastB = '';
gsap.ticker.add(() => {
  for (const rot of rots) gsap.set(rot, { rotation: spin.deg });
  const a = fmt(tc.a);
  const b = fmt(tc.b);
  if (a !== lastA) {
    els.tcA.textContent = a;
    els.tcMaster.textContent = a;
    lastA = a;
  }
  if (b !== lastB) {
    els.tcB.textContent = b;
    lastB = b;
  }
});

const WORDS = { cue: 'CUE', preroll: 'PREROLL', roll: 'ROLL', rec: 'RECORD' };
const MODE_A = { cue: 'standby', preroll: 'preroll', roll: 'roll', rec: 'record' };
const MODE_B = { cue: 'standby', preroll: 'preroll', roll: 'roll', rec: 'play' };
const OSD = { cue: '', preroll: '◂◂ Rewind', roll: '▸ Roll', rec: '' };
const STATUS = {
  cue: 'Cue — both decks parked ten seconds before the cut',
  preroll: 'Preroll — counters running back, reels at speed',
  roll: 'Roll — crossing the edit point',
};
function setState(name) {
  els.state.textContent = WORDS[name];
  els.lamp.className = `lamp ${name === 'cue' ? '' : name}`;
  els.modeA.textContent = MODE_A[name];
  els.modeA.className = `mode ${MODE_A[name]}`;
  els.modeB.textContent = MODE_B[name];
  els.modeB.className = `mode ${MODE_B[name]}`;
  els.status.textContent = STATUS[name];
  els.status.className = `status ${name}`;
  const rolling = name === 'preroll' || name === 'roll';
  els.tcMaster.classList.toggle('rolling', rolling);
  els.tcA.classList.toggle('rolling', rolling);
  els.tcB.classList.toggle('rolling', rolling);
  els.bands.classList.toggle('stream', rolling);
  if (OSD[name]) {
    els.osd.textContent = OSD[name];
    gsap.to(els.osd, { autoAlpha: 1, duration: 0.12 });
  } else {
    gsap.to(els.osd, { autoAlpha: 0, duration: 0.12 });
  }
}
setState('cue');

const tl = gsap.timeline({ paused: true });
tl.call(() => setState('preroll'), null, 0)
  .fromTo(els.bands, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.16, ease: 'none' }, 0)
  .to(els.slateImg, { x: -12, skewX: 2.5, duration: 0.14, ease: 'sine.inOut', yoyo: true, repeat: 9 }, HOLD)
  .to(streaks, { opacity: 1, duration: 0.25, ease: 'power1.out' }, HOLD - 0.05)
  .to(spin, { deg: -1080, duration: REWIND + 0.05, ease: 'power1.in' }, HOLD - 0.05)
  .to(tc, { a: 0, b: 0, duration: REWIND, ease: 'power1.inOut' }, HOLD)
  .call(() => setState('roll'), null, HOLD + REWIND)
  .to(spin, { deg: -940, duration: ROLL, ease: 'power2.out' }, HOLD + REWIND)
  .to(tc, { a: 0.12, b: 0.12, duration: ROLL, ease: 'none' }, HOLD + REWIND)
  .call(() => setState('rec'), null, REC_AT)
  .fromTo(els.flash, { opacity: 0.85 }, { opacity: 0, duration: 0.22, ease: 'power2.out', immediateRender: false }, REC_AT)
  .to(els.console, { y: 3, duration: 0.06, ease: 'power2.in' }, REC_AT)
  .to(els.console, { y: 0, duration: 0.18, ease: 'power2.out' }, REC_AT + 0.06)
  .to(els.slateCard, { autoAlpha: 0, duration: 0.1 }, REC_AT - 0.02)
  .to(els.slateImg, { autoAlpha: 0, duration: 0.08 }, REC_AT)
  .fromTo(els.programImg, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.32, ease: 'power2.inOut' }, REC_AT + 0.02)
  .fromTo(els.lower, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.22, ease: 'power2.out' }, REC_AT + 0.2)
  .to(streaks, { opacity: 0, duration: 0.3, ease: 'power1.in' }, REC_AT)
  .to(els.bands, { autoAlpha: 0, duration: 0.14, ease: 'none' }, REC_AT)
  .to(els.viewA, { autoAlpha: 0, y: -14, duration: 0.12, ease: 'power2.in' }, REC_AT - 0.06)
  .fromTo(els.viewB, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out' }, REC_AT + 0.1)
  .to(spin, { deg: 60, duration: ROLLING_SPIN, ease: 'none' }, REC_AT + 0.02)
  .to(tc, { a: 40, b: 40, duration: 40, ease: 'none' }, REC_AT + 0.02);

function resetSuite() {
  tl.pause(0);
  tc.a = PREROLL_TC;
  tc.b = PREROLL_TC;
  spin.deg = 0;
  gsap.killTweensOf(els.osd);
  gsap.set(els.osd, { autoAlpha: 0 });
  gsap.set(rots, { rotation: 0 });
  gsap.set(streaks, { opacity: 0 });
  gsap.set(els.flash, { opacity: 0 });
  gsap.set(els.console, { y: 0 });
  gsap.set(els.bands, { autoAlpha: 0 });
  gsap.set(els.slateImg, { x: 0, skewX: 0 });
  gsap.set([els.slateImg, els.slateCard], { autoAlpha: 1 });
  gsap.set(els.programImg, { clipPath: 'inset(0 100% 0 0)' });
  gsap.set(els.lower, { autoAlpha: 0, y: 12 });
  gsap.set(els.viewA, { autoAlpha: 1, y: 0 });
  gsap.set(els.viewB, { autoAlpha: 0, y: 16 });
  setState('cue');
}

q('.trigger-rec').addEventListener('click', () => {
  if (!tl.isActive()) tl.restart();
});
document.querySelectorAll('.reslate').forEach((b) => b.addEventListener('click', resetSuite));
