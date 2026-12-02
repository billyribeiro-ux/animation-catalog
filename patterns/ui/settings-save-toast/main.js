/**
 * Settings save flow with button state morph, top sync bar, and animated confirmation toast.
 *
 * Clicking Save enters a spinning sync phase while a progress hairline sweeps the settings panel,
 * then morphs the button to emerald, slides in a confirmation toast, draws its SVG checkmark,
 * and drains an auto-dismiss countdown bar.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const SYNC_DURATION = 0.95; // seconds spent in the saving / syncing phase
const TOAST_ENTER = 0.55; // seconds for the toast card to spring into view
const CHECK_DRAW = 0.48; // seconds for the SVG checkmark stroke to draw
const TOAST_TTL = 5.2; // seconds before the toast auto-dismisses
// ---------------------------------------------------------------------------------------------

const saveBtn = document.querySelector('[data-save]');
const saveLabel = document.querySelector('[data-save-label]');
const spinner = document.querySelector('[data-spinner]');
const resetBtn = document.querySelector('[data-reset]');
const undoBtn = document.querySelector('[data-undo]');
const syncLine = document.querySelector('[data-sync]');
const pill = document.querySelector('[data-pill]');
const note = document.querySelector('[data-note]');
const modFields = gsap.utils.toArray('[data-mod]');
const modTags = gsap.utils.toArray('[data-mod-tag]');
const toast = document.querySelector('[data-toast]');
const checkPath = document.querySelector('[data-check]');
const timerFill = document.querySelector('[data-timer]');

const checkLength = checkPath.getTotalLength();
checkPath.setAttribute('stroke-dasharray', String(checkLength));
checkPath.setAttribute('stroke-dashoffset', String(checkLength));

let flowTl = null;
let spinTween = null;

function setUnsavedState() {
  if (flowTl) flowTl.kill();
  if (spinTween) spinTween.kill();
  spinner.style.display = 'none';
  saveLabel.textContent = 'Save changes';
  gsap.set(saveBtn, { backgroundColor: '#6366f1', scale: 1 });
  gsap.set(syncLine, { scaleX: 0, opacity: 1 });
  gsap.set(toast, { autoAlpha: 0, y: 36, scale: 0.94 });
  gsap.set(timerFill, { scaleX: 1 });
  checkPath.setAttribute('stroke-dashoffset', String(checkLength));
  pill.classList.remove('saved');
  pill.textContent = '2 unsaved changes';
  note.textContent = 'Last synced 14 minutes ago by Marcus H.';
  modFields.forEach((f) => f.classList.add('modified'));
  modTags.forEach((t) => {
    t.style.opacity = '1';
  });
}

function triggerSave() {
  if (flowTl) flowTl.kill();
  if (spinTween) spinTween.kill();

  spinner.style.display = 'inline-block';
  saveLabel.textContent = 'Saving…';
  pill.classList.remove('saved');
  pill.textContent = 'Syncing clusters…';
  checkPath.setAttribute('stroke-dashoffset', String(checkLength));
  gsap.set(timerFill, { scaleX: 1 });

  spinTween = gsap.to(spinner, { rotation: 360, duration: 0.7, ease: 'none', repeat: -1 });

  const checkState = { offset: checkLength };
  flowTl = gsap.timeline();

  flowTl.fromTo(
    syncLine,
    { scaleX: 0, opacity: 1 },
    { scaleX: 1, duration: SYNC_DURATION, ease: 'power2.inOut' },
    0,
  );
  flowTl.to(saveBtn, { backgroundColor: '#4f46e5', duration: 0.25 }, 0);

  flowTl.add(() => {
    if (spinTween) spinTween.kill();
    spinner.style.display = 'none';
    saveLabel.textContent = 'Saved ✓';
    pill.classList.add('saved');
    pill.textContent = 'All changes saved';
    note.textContent = 'Synced just now · Revision #419';
    modFields.forEach((f) => f.classList.remove('modified'));
    modTags.forEach((t) => {
      t.style.opacity = '0';
    });
  }, SYNC_DURATION);

  flowTl.to(saveBtn, { backgroundColor: '#059669', duration: 0.35, ease: 'power2.out' }, SYNC_DURATION);
  flowTl.to(syncLine, { opacity: 0, duration: 0.45 }, SYNC_DURATION + 0.15);

  flowTl.fromTo(
    toast,
    { autoAlpha: 0, y: 36, scale: 0.94 },
    { autoAlpha: 1, y: 0, scale: 1, duration: TOAST_ENTER, ease: 'back.out(1.5)' },
    SYNC_DURATION + 0.04,
  );

  flowTl.to(
    checkState,
    {
      offset: 0,
      duration: CHECK_DRAW,
      ease: 'power2.out',
      onUpdate() {
        checkPath.setAttribute('stroke-dashoffset', String(checkState.offset));
      },
    },
    SYNC_DURATION + 0.18,
  );

  flowTl.to(
    timerFill,
    { scaleX: 0, duration: TOAST_TTL, ease: 'none' },
    SYNC_DURATION + 0.2,
  );

  flowTl.to(
    toast,
    { autoAlpha: 0, y: 20, scale: 0.96, duration: 0.35, ease: 'power2.in' },
    SYNC_DURATION + 0.2 + TOAST_TTL,
  );
}

saveBtn.addEventListener('click', triggerSave);
resetBtn.addEventListener('click', setUnsavedState);
undoBtn.addEventListener('click', setUnsavedState);

setUnsavedState();
