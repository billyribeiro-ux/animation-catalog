/**
 * Timed subtitle captions synced to a film reel clock.
 *
 * Each cue owns an explicit [start, end] window on the master timeline. When the clock enters
 * a new cue, the previous caption lifts out cleanly while the incoming speaker badge and masked
 * lines rise into place with a short stagger. Clicking any cue segment seeks directly to it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const CUES = [
  {
    start: 0.0,
    end: 1.38,
    speaker: 'NARRATOR',
    tag: '01 · DUSK',
    lines: ['At six thousand meters, the valley', 'holds its <em>last amber light</em>.'],
  },
  {
    start: 1.42,
    end: 2.8,
    speaker: 'DR. SOLIS',
    tag: '02 · SIGNAL',
    lines: ['Listen to the dishes turning east —', 'the wind carries every gear click.'],
  },
  {
    start: 2.84,
    end: 4.22,
    speaker: 'NARRATOR',
    tag: '03 · ARCHIVE',
    lines: ['Forty winters of tape sit behind', 'those cedar walls, labeled by storm.'],
  },
  {
    start: 4.26,
    end: 5.64,
    speaker: 'DR. SOLIS',
    tag: '04 · DRIFT',
    lines: ['When the snow settles on the lens,', 'we measure time by <em>atmospheric hum</em>.'],
  },
  {
    start: 5.68,
    end: 7.06,
    speaker: 'ENGINEER',
    tag: '05 · LOCK',
    lines: ['Telemetry steady at minus fourteen.', 'Array three is clear for calibration.'],
  },
  {
    start: 7.1,
    end: 8.5,
    speaker: 'NARRATOR',
    tag: '06 · NIGHT',
    lines: ['And when the dome opens to the dark,', 'the entire ridge falls silent.'],
  },
];
const LOOP_DURATION = 8.6; // total reel seconds before looping
const START_OFFSET = 0.25; // initial seconds so cue 1 is settled on load
const ENTER_DURATION = 0.36; // seconds for incoming subtitle lines to rise
const EXIT_DURATION = 0.2; // seconds for outgoing subtitle to exit
const LINE_STAGGER = 0.06; // seconds between lines within a cue
// ---------------------------------------------------------------------------------------------

const slot = document.querySelector('[data-cue-slot]');
const segmentsRoot = document.querySelector('[data-segments]');
const timecodeEl = document.querySelector('[data-timecode]');
const tcBadgeEl = document.querySelector('[data-tc-badge]');
const cueStatusEl = document.querySelector('[data-cue-status]');
const toggleBtn = document.querySelector('[data-toggle]');
const toggleLabel = document.querySelector('[data-toggle-label]');
const backdrop = document.querySelector('[data-backdrop]');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const segmentRefs = CUES.map((cue, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'seg-btn';
  button.dataset.active = 'false';

  const label = document.createElement('span');
  label.className = 'seg-label';
  label.textContent = cue.tag;

  const bar = document.createElement('span');
  bar.className = 'seg-bar';

  const fill = document.createElement('span');
  fill.className = 'seg-fill';
  bar.appendChild(fill);

  button.append(label, bar);
  button.addEventListener('click', () => {
    elapsed = cue.start + 0.02;
    lastTick = performance.now();
    sync(elapsed, true);
  });
  segmentsRoot.appendChild(button);
  return { button, fill, cue, index };
});

let playing = true;
let elapsed = START_OFFSET;
let lastTick = performance.now();
let activeCueIndex = -1;
let activeCard = null;

toggleBtn.addEventListener('click', () => {
  playing = !playing;
  toggleBtn.dataset.playing = String(playing);
  toggleLabel.textContent = playing ? 'Pause' : 'Play';
  lastTick = performance.now();
});

function formatClock(sec) {
  const whole = Math.floor(sec);
  const tenths = Math.floor((sec - whole) * 10);
  const mins = String(Math.floor(whole / 60)).padStart(2, '0');
  const rem = String(whole % 60).padStart(2, '0');
  return `${mins}:${rem}.${tenths}`;
}

function formatSMPTE(sec) {
  const whole = Math.floor(sec);
  const frames = String(Math.floor((sec - whole) * 24)).padStart(2, '0');
  const mins = String(Math.floor(whole / 60)).padStart(2, '0');
  const rem = String(whole % 60).padStart(2, '0');
  return `01:${mins}:${rem}:${frames}`;
}

function buildCueCard(cue) {
  const card = document.createElement('div');
  card.className = 'cue-card';

  const speaker = document.createElement('div');
  speaker.className = 'cue-speaker';
  speaker.textContent = cue.speaker;

  const linesWrap = document.createElement('div');
  linesWrap.className = 'cue-lines';

  const lineEls = cue.lines.map((html) => {
    const mask = document.createElement('div');
    mask.className = 'cue-line-mask';
    const line = document.createElement('span');
    line.className = 'cue-line';
    line.innerHTML = html;
    mask.appendChild(line);
    linesWrap.appendChild(mask);
    return line;
  });

  card.append(speaker, linesWrap);
  return { card, speaker, lineEls };
}

function mountCue(index, immediate) {
  const outgoing = activeCard;
  if (outgoing) {
    gsap.killTweensOf(outgoing);
    if (immediate || reduced) {
      outgoing.remove();
    } else {
      gsap.to(outgoing, {
        opacity: 0,
        y: -12,
        duration: EXIT_DURATION,
        ease: 'power2.in',
        onComplete: () => outgoing.remove(),
      });
    }
    activeCard = null;
  }

  if (index < 0) return;

  const { card, speaker, lineEls } = buildCueCard(CUES[index]);
  slot.appendChild(card);
  activeCard = card;

  if (immediate || reduced) {
    gsap.set([speaker, ...lineEls], { opacity: 1, yPercent: 0, y: 0 });
    return;
  }

  gsap.fromTo(
    speaker,
    { opacity: 0, y: 8 },
    { opacity: 1, y: 0, duration: ENTER_DURATION * 0.7, ease: 'power2.out' }
  );
  gsap.fromTo(
    lineEls,
    { yPercent: 112, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: ENTER_DURATION,
      stagger: LINE_STAGGER,
      ease: 'power3.out',
    }
  );
}

function findCueIndex(sec) {
  for (let i = 0; i < CUES.length; i++) {
    if (sec >= CUES[i].start && sec <= CUES[i].end) return i;
  }
  return -1;
}

function sync(sec, immediate = false) {
  const index = findCueIndex(sec);
  if (index !== activeCueIndex) {
    activeCueIndex = index;
    mountCue(index, immediate);
  }

  const displayIndex = index >= 0 ? index + 1 : Math.min(CUES.length, Math.floor((sec / LOOP_DURATION) * CUES.length) + 1);
  cueStatusEl.textContent = `CUE ${String(displayIndex).padStart(2, '0')} / ${String(CUES.length).padStart(2, '0')}`;
  tcBadgeEl.textContent = formatSMPTE(sec);
  timecodeEl.innerHTML = `${formatClock(sec)} <span>/ ${formatClock(LOOP_DURATION)}</span>`;

  for (let i = 0; i < segmentRefs.length; i++) {
    const ref = segmentRefs[i];
    const progress =
      sec <= ref.cue.start
        ? 0
        : sec >= ref.cue.end
          ? 1
          : (sec - ref.cue.start) / (ref.cue.end - ref.cue.start);
    ref.button.dataset.active = String(i === index);
    ref.fill.style.transform = `scaleX(${progress.toFixed(4)})`;
  }

  const norm = sec / LOOP_DURATION;
  const scale = 1.02 + Math.sin(norm * Math.PI) * 0.045;
  const panX = (norm - 0.5) * -2.2;
  backdrop.style.transform = `translate3d(${panX.toFixed(2)}%, 0, 0) scale(${scale.toFixed(4)})`;
}

sync(elapsed, true);

function frame(now) {
  const dt = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  if (playing) {
    elapsed = (elapsed + dt) % LOOP_DURATION;
    sync(elapsed, false);
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
