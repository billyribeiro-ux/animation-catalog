/**
 * List remove. The row's content slides out to the right while the row's height folds shut,
 * so the rows below glide up with it instead of jumping. An undo toast offers the row back;
 * undoing re-inserts it at its place and unfolds it.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const FADE = 0.22; // seconds for the row's content to fade at the end of the fold
const COLLAPSE = 0.7; // seconds for the row to fold shut
const SLIDE = 28; // px the content slides to the right while the row folds
const TOAST_AT = 0.5; // seconds after removal that the undo toast appears
const TOAST_FOR = 5; // seconds the undo toast stays before hiding itself
const EASE = 'power3.inOut'; // curve of the fold
// ---------------------------------------------------------------------------------------------

const list = document.querySelector('[data-list]');
const toast = document.querySelector('[data-toast]');
const toastLabel = toast.querySelector('[data-toast-label]');
const count = document.querySelector('[data-count]');
const total = document.querySelector('[data-total]');
const done = document.querySelector('[data-done]');
const bar = document.querySelector('[data-bar]');

// Under reduced motion every move takes no time, so rows still leave and come back.
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds = (value) => (reduced ? 0 : value);

const counter = { value: list.children.length }; // tweened, so the count rolls to its new value
let lastRemoved = null;
let hideTimer = 0;

gsap.set(toast, { xPercent: -50, y: 16 });

function sync() {
  const tasks = [...list.querySelectorAll('[data-task]')].filter((task) => !task.dataset.leaving);
  const finished = tasks.filter((task) => task.classList.contains('is-done')).length;
  gsap.to(counter, {
    value: tasks.length,
    duration: seconds(0.45),
    ease: 'power2.out',
    overwrite: true,
    onUpdate: () => {
      count.textContent = total.textContent = Math.round(counter.value);
    },
  });
  done.textContent = finished;
  bar.style.width = tasks.length ? `${(finished / tasks.length) * 100}%` : '0%';
}

function show(title) {
  toastLabel.textContent = `“${title}” removed`;
  clearTimeout(hideTimer);
  gsap.to(toast, { autoAlpha: 1, y: 0, duration: seconds(0.45), ease: 'back.out(1.6)', overwrite: true });
  hideTimer = setTimeout(hide, TOAST_FOR * 1000);
}

function hide() {
  clearTimeout(hideTimer);
  gsap.to(toast, { autoAlpha: 0, y: 16, duration: seconds(0.3), ease: 'power2.in', overwrite: true });
}

function remove(task) {
  if (task.dataset.leaving) return;
  task.dataset.leaving = 'true';
  const title = task.querySelector('b').textContent;
  // Keep a copy and the row it sat above, so undo can put it back where it was.
  lastRemoved = { task: task.cloneNode(true), before: task.nextElementSibling };
  sync();

  // The content stays visible, sliding right, while the row's shrinking height clips it.
  const body = task.firstElementChild;
  gsap
    .timeline({ onComplete: () => task.remove() })
    .to(body, { x: SLIDE, duration: seconds(COLLAPSE), ease: 'power2.in' }, 0)
    .to(body, { autoAlpha: 0, duration: seconds(FADE), ease: 'power1.in' }, seconds(COLLAPSE - FADE))
    .to(task, { height: 0, borderBottomWidth: 0, duration: seconds(COLLAPSE), ease: EASE }, 0)
    .add(() => show(title), seconds(TOAST_AT));
}

function undo() {
  const { task, before } = lastRemoved ?? {};
  if (!task) return;
  lastRemoved = null;
  hide();
  delete task.dataset.leaving;
  list.insertBefore(task, before?.parentElement === list ? before : null);
  gsap.fromTo(
    task,
    { height: 0, borderBottomWidth: 0 },
    {
      height: 'auto',
      borderBottomWidth: 1,
      duration: seconds(COLLAPSE),
      ease: EASE,
      onComplete: () => gsap.set(task, { clearProps: 'height,borderBottomWidth' }),
    },
  );
  sync();
}

list.addEventListener('click', (event) => {
  const removeButton = event.target.closest('[data-remove]');
  if (removeButton) remove(removeButton.closest('[data-task]'));
  const check = event.target.closest('.check');
  if (check) {
    check.closest('[data-task]').classList.toggle('is-done');
    sync();
  }
});
toast.querySelector('[data-undo]').addEventListener('click', undo);
