/**
 * Sonner-style toast stack. Publishing fires a success toast, a second one lands a beat
 * later, older toasts peek out scaled behind the front one, the whole stack fans out when
 * a toast is hovered, and every toast drains its own life bar before sliding out.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const LIFE = 4.4;        // seconds a toast stays before dismissing itself
const ENTER = 0.7;       // seconds a new toast takes to spring in
const PEEK = 18;         // px an older toast peeks above the front one
const FAN_GAP = 10;      // extra px between toasts when the stack is fanned on hover
const SCALE_STEP = 0.05; // shrink per toast behind the front one
// ---------------------------------------------------------------------------------------------

const ICONS = {
  success:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M5.2 8.3l1.9 1.9 3.7-4.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  info: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M8 7.4v3.4M8 5.1v.25" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
};

const stack = document.querySelector('[data-stack]');
const publish = document.querySelector('[data-publish]');
const publishLabel = publish.querySelector('span');
const toasts = [];

function restack(fanned) {
  toasts.forEach((el, index) => {
    gsap.to(el, {
      y: fanned ? -(index * (el.offsetHeight + FAN_GAP)) : -(index * PEEK),
      scale: 1 - index * SCALE_STEP,
      zIndex: 40 - index,
      duration: 0.5,
      ease: 'power3.out',
    });
  });
}

function dismiss(el) {
  const index = toasts.indexOf(el);
  if (index === -1) return;
  toasts.splice(index, 1);
  gsap.to(el, { x: 60, autoAlpha: 0, scale: 0.94, duration: 0.45, ease: 'power3.in', onComplete: () => el.remove() });
  restack(false);
}

function fire(tone, title, desc) {
  const el = document.createElement('div');
  el.className = `toast ${tone}`;
  el.innerHTML = `
    <span class="icon ${tone}">${ICONS[tone]}</span>
    <span class="body"><b>${title}</b><small>${desc}</small></span>
    <button class="close" type="button" aria-label="Dismiss">&times;</button>
    <span class="life"><span class="life-fill"></span></span>`;
  stack.appendChild(el);
  toasts.unshift(el);
  gsap.fromTo(el, { y: 34, scale: 0.9, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: ENTER, ease: 'back.out(1.5)' });
  restack(false);
  el.querySelector('.close').addEventListener('click', () => dismiss(el));
  el.addEventListener('mouseenter', () => restack(true));
  el.addEventListener('mouseleave', () => restack(false));
  gsap.fromTo(
    el.querySelector('.life-fill'),
    { scaleX: 1 },
    { scaleX: 0, duration: LIFE, ease: 'none', onComplete: () => dismiss(el) }
  );
}

publish.addEventListener('click', () => {
  if (publish.classList.contains('busy')) return;
  publish.classList.add('busy');
  publishLabel.textContent = 'Publishing…';
  fire('success', 'Changes published', 'Release 24 is live on production.');
  setTimeout(() => fire('info', 'Snapshot saved', 'Restore point v24 kept for 30 days.'), 1150);
  setTimeout(() => {
    publish.classList.remove('busy');
    publishLabel.textContent = 'Publish changes';
  }, 1500);
});
