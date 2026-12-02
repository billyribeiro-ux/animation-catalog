/**
 * Check-off strike-through: toggling a checklist row fills its checkbox, draws the SVG tick
 * with DrawSVGPlugin, sweeps a crisp strike-through bar left to right across the title while
 * muting the copy, and updates the completion progress bar.
 */
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin);

// --- Tunables ---------------------------------------------------------------------------------
const TICK_DURATION = 0.6; // seconds to draw the SVG checkmark
const STRIKE_DURATION = 1.25; // seconds for the strike-through line to sweep across the title
const STRIKE_DELAY = 0.25; // seconds after click before the strike begins sweeping
const DIM_DURATION = 0.9; // seconds for the row text to dim once struck
const PROGRESS_DURATION = 0.95; // seconds for the top completion meter to catch up
const EASE = 'power2.inOut'; // easing curve for the strike sweep and meter
// ---------------------------------------------------------------------------------------------

const tasks = [...document.querySelectorAll('[data-task]')];
const countEl = document.querySelector('[data-count]');
const percentEl = document.querySelector('[data-percent]');
const progressFill = document.querySelector('[data-progress]');
const timelines = new WeakMap();
const counterState = { pct: 33 };

function applyInstantState(task, done) {
  const box = task.querySelector('[data-box]');
  const tick = task.querySelector('[data-tick]');
  const strike = task.querySelector('[data-strike]');
  const title = task.querySelector('[data-title]');
  const note = task.querySelector('[data-note]');

  gsap.set(box, {
    backgroundColor: done ? '#46e094' : '#12161e',
    borderColor: done ? '#46e094' : '#4d5668',
  });
  gsap.set(tick, { drawSVG: done ? '0% 100%' : '0% 0%' });
  gsap.set(strike, { scaleX: done ? 1 : 0 });
  gsap.set(title, { opacity: done ? 0.46 : 1 });
  gsap.set(note, { opacity: done ? 0.45 : 1 });
}

tasks.forEach((task) => {
  applyInstantState(task, task.dataset.initial === 'done');
});

function updateProgress() {
  const doneCount = tasks.filter((item) => item.classList.contains('is-done')).length;
  const ratio = doneCount / tasks.length;
  const targetPct = Math.round(ratio * 100);
  countEl.textContent = `${doneCount} / ${tasks.length}`;

  gsap.to(progressFill, {
    scaleX: ratio,
    duration: PROGRESS_DURATION,
    ease: EASE,
    delay: 0.45,
    overwrite: true,
  });
  gsap.to(counterState, {
    pct: targetPct,
    duration: PROGRESS_DURATION,
    ease: EASE,
    delay: 0.45,
    overwrite: true,
    onUpdate: () => {
      percentEl.textContent = `${Math.round(counterState.pct)}% complete`;
    },
  });
}

function toggleTask(task) {
  const prev = timelines.get(task);
  if (prev) prev.kill();

  const willBeDone = !task.classList.contains('is-done');
  const btn = task.querySelector('.task-btn');
  const box = task.querySelector('[data-box]');
  const tick = task.querySelector('[data-tick]');
  const strike = task.querySelector('[data-strike]');
  const title = task.querySelector('[data-title]');
  const note = task.querySelector('[data-note]');
  const status = task.querySelector('[data-status]');

  task.classList.toggle('is-done', willBeDone);
  btn.setAttribute('aria-pressed', String(willBeDone));

  const tl = gsap.timeline();

  if (willBeDone) {
    tl.to(box, { scale: 0.86, duration: 0.14, ease: 'power2.in' }, 0)
      .to(
        box,
        {
          scale: 1,
          backgroundColor: '#46e094',
          borderColor: '#46e094',
          duration: 0.4,
          ease: 'back.out(2.2)',
        },
        0.14,
      )
      .fromTo(tick, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: TICK_DURATION, ease: 'power2.out' }, 0.16)
      .to(strike, { scaleX: 1, duration: STRIKE_DURATION, ease: EASE }, STRIKE_DELAY)
      .to([title, note], { opacity: 0.46, duration: DIM_DURATION, ease: 'power2.out' }, STRIKE_DELAY + 0.45)
      .to(status, {
        y: -4,
        opacity: 0,
        duration: 0.25,
        ease: 'power2.in',
        onComplete: () => {
          status.textContent = 'Done';
        },
      }, 0.95)
      .fromTo(status, { y: 5, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, ease: 'power3.out' }, 1.25);
  } else {
    tl.to(strike, { scaleX: 0, duration: 0.65, ease: EASE }, 0)
      .to(tick, { drawSVG: '0% 0%', duration: 0.35, ease: 'power2.in' }, 0.1)
      .to(box, { backgroundColor: '#12161e', borderColor: '#4d5668', duration: 0.35 }, 0.2)
      .to([title, note], { opacity: 1, duration: 0.5, ease: 'power2.out' }, 0.18)
      .call(() => {
        status.textContent = 'Pending';
      }, [], 0.35);
  }

  timelines.set(task, tl);
  updateProgress();
}

tasks.forEach((task) => {
  task.querySelector('.task-btn').addEventListener('click', () => toggleTask(task));
});
