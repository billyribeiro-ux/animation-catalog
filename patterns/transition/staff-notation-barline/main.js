/**
 * Staff notation transition. Five staff lines draw across the frame, notes cascade in along
 * them with stems snapping in, a double barline closes the system — then the whole staff
 * rolls up like paper around its bottom edge, revealing the next movement's page behind it.
 */
import gsap from 'gsap';

// On a loaded gate, rAF gaps must not freeze the pass mid-roll: run on the wall clock.
gsap.ticker.lagSmoothing(0);

// --- Tunables ---------------------------------------------------------------------------------
const LINE_STEP = 0.05; // seconds between staff lines drawing
const LINE_TIME = 0.3; // seconds for one line to draw
const NOTE_START = 0.26; // seconds in, when the first note lands
const NOTE_STEP = 0.028; // seconds between notes
const NOTE_COUNT = 14; // notes in the run
const BAR_AT = 0.6; // seconds in, when the double barline draws
const ROLL_AT = 0.78; // seconds in, when the staff rolls up
const ROLL_TIME = 0.4; // seconds for the roll
// ---------------------------------------------------------------------------------------------

const staff = document.querySelector('[data-staff]');
const curl = document.querySelector('[data-curl]');
const views = {
  a: document.querySelector('[data-view="a"]'),
  b: document.querySelector('[data-view="b"]'),
};
gsap.set(views.a, { zIndex: 2 });
gsap.set(views.b, { zIndex: 1 });

// Staff lines, drawn left to right.
const lines = [];
for (let i = 0; i < 5; i++) {
  const line = document.createElement('i');
  line.className = 'line';
  line.style.top = i * 25 + '%';
  staff.appendChild(line);
  lines.push(line);
}

// Notes: a random walk over the line/space slots, alternating stem direction.
const heads = [];
const stems = [];
for (let i = 0; i < NOTE_COUNT; i++) {
  const note = document.createElement('div');
  note.className = 'note';
  const x = 7 + (i * 77) / (NOTE_COUNT - 1) + (Math.random() * 3 - 1.5);
  note.style.left = x + '%';
  note.style.top = '50%';
  const head = document.createElement('i');
  head.className = 'head';
  const stem = document.createElement('i');
  stem.className = 'stem' + (i % 2 ? ' down' : '');
  if (i % 3 === 1) {
    const flag = document.createElement('i');
    flag.className = 'flag';
    stem.appendChild(flag);
  }
  note.append(head, stem);
  staff.appendChild(note);
  heads.push(head);
  stems.push(stem);
}

// Double barline: thin and thick rules at the end of the system.
const barline = document.createElement('div');
barline.className = 'barline';
barline.innerHTML = '<i></i><i></i>';
staff.appendChild(barline);
const barRules = [...barline.children];

let running = false;
let showingB = false;

function reset() {
  gsap.set(lines, { scaleX: 0 });
  gsap.set(heads, { rotation: -18, scale: 0 });
  gsap.set(stems, { scaleY: 0 });
  gsap.set(barRules, { scaleY: 0 });
  gsap.set(staff, { autoAlpha: 0, rotationX: 0, yPercent: 0 });
  gsap.set(curl, { opacity: 0 });
}
reset();

function run() {
  if (running) return;
  running = true;
  const from = showingB ? views.b : views.a;
  const to = showingB ? views.a : views.b;
  showingB = !showingB;
  reset();

  const tl = gsap.timeline({ onComplete: () => (running = false) });

  // The old page's copy gives way as the staff arrives, so the band never slices the headline.
  tl.to(from.querySelectorAll('.rise'), { autoAlpha: 0, y: -22, duration: 0.22, ease: 'power2.in', stagger: 0.03 }, 0.1);

  // The paper strip appears and the five lines draw across it.
  tl.to(staff, { autoAlpha: 1, duration: 0.16, ease: 'power1.out' }, 0.02);
  lines.forEach((line, i) => {
    tl.to(line, { scaleX: 1, duration: LINE_TIME, ease: 'power2.out' }, i * LINE_STEP);
  });

  // Notes cascade in along the staff; heads pop, stems snap in after them.
  let slot = 3;
  for (let i = 0; i < NOTE_COUNT; i++) {
    slot = Math.max(1, Math.min(7, slot + [(-2), -1, 1, 2][(Math.random() * 4) | 0]));
    heads[i].parentNode.style.top = 8 + slot * 11 + '%';
    const at = NOTE_START + i * NOTE_STEP;
    tl.to(heads[i], { scale: 1, duration: 0.16, ease: 'back.out(1.7)' }, at);
    tl.to(stems[i], { scaleY: 1, duration: 0.1, ease: 'power3.out' }, at + 0.05);
  }

  // The double barline closes the system.
  barRules.forEach((rule, i) => {
    tl.to(rule, { scaleY: 1, duration: 0.12, ease: 'power3.out' }, BAR_AT + i * 0.04);
  });

  // At the barline the pages swap and the staff rolls up like paper.
  tl.add(() => {
    gsap.set(to, { zIndex: 2 });
    gsap.set(from, { zIndex: 1 });
  }, ROLL_AT - 0.02);
  tl.to(staff, { rotationX: -97, yPercent: -7, duration: ROLL_TIME, ease: 'power2.in' }, ROLL_AT);
  tl.to(curl, { opacity: 0.85, duration: ROLL_TIME, ease: 'power2.in' }, ROLL_AT);

  // The next movement's page settles.
  tl.fromTo(
    to.querySelectorAll('.rise'),
    { y: 34, autoAlpha: 0 },
    { y: 0, autoAlpha: 1, duration: 0.28, ease: 'power2.out', stagger: 0.03, immediateRender: false },
    ROLL_AT + 0.06
  );
}

document.querySelectorAll('.cta').forEach((button) => button.addEventListener('click', run));
