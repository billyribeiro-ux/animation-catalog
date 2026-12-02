/**
 * File drop zone pulse while dragging over.
 *
 * Dragging either an OS file (native dragenter/dragover) or the draggable sample tile onto the
 * drop zone activates a layered pulse: concentric sonar rings expand outward, the dashed border
 * marches continuously, and the upload icon lifts into an inviting ready state.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const PULSE_DURATION = 1.25; // seconds for one sonar ring to expand and fade
const RING_STAGGER = 0.36; // seconds between concentric pulse rings
const RING_SCALE = 2.65; // final scale of each expanding sonar ring
const MARCH_SPEED = 0.75; // seconds per full dash-offset cycle on the border
const ZONE_SCALE = 1.018; // subtle scale lift while hovering with a file
// ---------------------------------------------------------------------------------------------

const dropzone = document.querySelector('[data-dropzone]');
const dashRect = document.querySelector('[data-dash-rect]');
const rings = [...document.querySelectorAll('[data-ring]')];
const iconCore = document.querySelector('[data-icon-core]');
const dropTitle = document.querySelector('[data-drop-title]');
const dropSub = document.querySelector('[data-drop-sub]');
const pill = document.querySelector('[data-pill]');
const dragTile = document.querySelector('[data-drag-file]');

function sizeBorder() {
  const w = Math.max(20, dropzone.clientWidth - 6);
  const h = Math.max(20, dropzone.clientHeight - 6);
  dashRect.setAttribute('width', w);
  dashRect.setAttribute('height', h);
}
new ResizeObserver(sizeBorder).observe(dropzone);
sizeBorder();

gsap.set(dashRect, { strokeDasharray: '10 8', strokeDashoffset: 0 });
gsap.set(rings, { scale: 0.72, opacity: 0 });

// Continuous pulse timeline paused until a file hovers over the drop zone.
const pulseTl = gsap.timeline({ paused: true, repeat: -1 });
rings.forEach((ring, index) => {
  pulseTl.fromTo(
    ring,
    { scale: 0.75, opacity: 0.85 },
    { scale: RING_SCALE, opacity: 0, duration: PULSE_DURATION, ease: 'power2.out', immediateRender: false },
    index * RING_STAGGER,
  );
});

const marchTween = gsap.to(dashRect, {
  strokeDashoffset: -36,
  duration: MARCH_SPEED,
  ease: 'none',
  repeat: -1,
  paused: true,
});

const bobTween = gsap.to(iconCore, {
  y: -7,
  duration: 0.55,
  ease: 'sine.inOut',
  yoyo: true,
  repeat: -1,
  paused: true,
});

let isOver = false;

function setDragOver(active) {
  if (isOver === active) return;
  isOver = active;
  dropzone.classList.remove('is-dropped');
  dropzone.classList.toggle('is-over', active);

  if (active) {
    dropTitle.textContent = 'Release to import asset';
    dropSub.textContent = 'campaign-hero-4k.raw will be added to Autumn Campaign / Raw Assets.';
    pill.textContent = 'Drop zone active';
    gsap.to(dropzone, { scale: ZONE_SCALE, duration: 0.3, ease: 'power2.out' });
    pulseTl.restart();
    marchTween.play();
    bobTween.play();
  } else {
    dropTitle.textContent = 'Drop master assets here';
    dropSub.textContent = 'Supports RAW, EXR, ProRes and TIFF up to 2 GB per transfer.';
    pill.textContent = 'Waiting for files';
    gsap.to(dropzone, { scale: 1, duration: 0.3, ease: 'power2.out' });
    pulseTl.pause(0);
    marchTween.pause();
    bobTween.pause();
    gsap.to(rings, { opacity: 0, scale: 0.75, duration: 0.2 });
    gsap.to(iconCore, { y: 0, duration: 0.25, ease: 'power2.out' });
  }
}

function completeDrop(fileName) {
  setDragOver(false);
  dropzone.classList.add('is-dropped');
  dropTitle.textContent = `${fileName} queued`;
  dropSub.textContent = 'Ready for ingest. Drag another file over the zone to add more.';
  pill.textContent = 'Added to intake';
  gsap.fromTo(iconCore, { scale: 0.88 }, { scale: 1, duration: 0.42, ease: 'back.out(2)' });
}

// Native OS file drag-and-drop support.
let nativeDepth = 0;
dropzone.addEventListener('dragenter', (e) => {
  e.preventDefault();
  nativeDepth++;
  setDragOver(true);
});
dropzone.addEventListener('dragover', (e) => e.preventDefault());
dropzone.addEventListener('dragleave', () => {
  nativeDepth = Math.max(0, nativeDepth - 1);
  if (nativeDepth === 0) setDragOver(false);
});
dropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  nativeDepth = 0;
  const name = e.dataTransfer?.files?.[0]?.name || 'selected-asset.raw';
  completeDrop(name);
});

// Pointer drag for the sample export tile so dragging into the zone triggers the same pulse.
let dragging = false;
let startX = 0;
let startY = 0;

function overlapsZone() {
  const a = dragTile.getBoundingClientRect();
  const b = dropzone.getBoundingClientRect();
  return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
}

dragTile.addEventListener('pointerdown', (e) => {
  dragging = true;
  startX = e.clientX;
  startY = e.clientY;
  dragTile.classList.add('is-dragging');
  dragTile.setPointerCapture(e.pointerId);
  gsap.killTweensOf(dragTile);
  gsap.to(dragTile, { scale: 1.04, rotate: -1.5, duration: 0.2, ease: 'power2.out' });
});

dragTile.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  gsap.set(dragTile, { x: dx, y: dy });
  setDragOver(overlapsZone());
});

function endDrag() {
  if (!dragging) return;
  dragging = false;
  dragTile.classList.remove('is-dragging');
  const dropped = overlapsZone();
  gsap.to(dragTile, { x: 0, y: 0, scale: 1, rotate: 0, duration: 0.45, ease: 'power3.out' });
  if (dropped) completeDrop('campaign-hero-4k.raw');
  else setDragOver(false);
}

dragTile.addEventListener('pointerup', endDrag);
dragTile.addEventListener('pointercancel', endDrag);
