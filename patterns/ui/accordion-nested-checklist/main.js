/**
 * Nested checklist accordion. Groups collapse through a grid-template-rows transition, and
 * every group header carries a mini progress bar. Checking a task draws its check mark,
 * strikes the label, and tweens the header bar and counts so progress updates live even in
 * collapsed groups.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const BAR = 1.6;    // seconds the header progress bar takes to settle
const CHECK = 1.0;  // seconds the check mark takes to draw
const EASE = 'power3.out';
// ---------------------------------------------------------------------------------------------

const totalEl = document.querySelector('[data-total]');
const groups = [...document.querySelectorAll('[data-group]')];
const allTasks = document.querySelectorAll('[data-task]');

groups.forEach((group) => {
  const head = group.querySelector('.group-head');
  const fill = group.querySelector('.mini-fill');
  const count = group.querySelector('[data-count]');
  const tasks = [...group.querySelectorAll('[data-task]')];
  const counter = { v: tasks.filter((t) => t.classList.contains('done')).length };

  // Group collapse is the outer accordion; its own easing lives in CSS.
  head.addEventListener('click', () => {
    const closed = group.classList.toggle('closed');
    head.setAttribute('aria-expanded', String(!closed));
  });

  const paint = (animate) => {
    const done = tasks.filter((t) => t.classList.contains('done')).length;
    const pct = Math.round((done / tasks.length) * 100);
    gsap.to(fill, { width: `${pct}%`, duration: animate ? BAR : 0, ease: EASE, overwrite: true });
    gsap.to(counter, {
      v: done,
      duration: animate ? BAR * 0.55 : 0,
      ease: 'power1.out',
      overwrite: true,
      onUpdate: () => {
        count.textContent = `${Math.round(counter.v)}/${tasks.length}`;
      },
      onComplete: () => {
        count.textContent = `${done}/${tasks.length}`;
      },
    });
  };

  tasks.forEach((task) => {
    const input = task.querySelector('input');
    const path = task.querySelector('.tick-path');
    const len = path.getTotalLength();
    const startDone = task.classList.contains('done');
    input.checked = startDone;
    // The stroke is drawn from a dash offset; no stylesheet may set dasharray or dashoffset.
    gsap.set(path, { strokeDasharray: len, strokeDashoffset: startDone ? 0 : len });

    input.addEventListener('change', () => {
      const on = input.checked;
      task.classList.toggle('done', on);
      gsap.to(path, {
        strokeDashoffset: on ? 0 : len,
        duration: on ? CHECK : 0.35,
        ease: on ? 'power2.out' : 'power2.in',
        overwrite: true,
      });
      paint(true);

      const totalDone = [...allTasks].filter((t) => t.classList.contains('done')).length;
      totalEl.textContent = `${totalDone} of ${allTasks.length} shipped`;
    });
  });

  paint(false);
});
