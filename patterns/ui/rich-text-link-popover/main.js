/**
 * Rich text link popover: clicking the Link control on a selection bar swaps the compact
 * formatting strip for an anchored link popover, progressively populates the destination URL,
 * sweeps an underline across the selected phrase, and unfurls a rich destination preview card.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const TARGET_URL = 'https://folio.design/tokens/type-scale';
const POPOVER_OPEN_DURATION = 0.5; // seconds for the popover shell to unfold
const URL_TYPE_DURATION = 0.85; // seconds for the URL string to populate
const PREVIEW_EXPAND_DURATION = 0.52; // seconds for the rich preview drawer to expand
const ACTION_STAGGER = 0.08; // seconds between popover action buttons
// ---------------------------------------------------------------------------------------------

const triggerBtn = document.querySelector('[data-link-trigger]');
const dismissBtn = document.querySelector('[data-dismiss-btn]');
const miniBar = document.querySelector('[data-mini-bar]');
const popover = document.querySelector('[data-popover]');
const urlTyped = document.querySelector('[data-url-typed]');
const urlCursor = document.querySelector('[data-url-cursor]');
const previewWrap = document.querySelector('[data-preview-wrap]');
const underline = document.querySelector('[data-link-underline]');
const actions = [...document.querySelectorAll('[data-pop-action]')];
const statusPill = document.querySelector('[data-status-pill]');

let open = false;
let activeTl = null;
const typeProxy = { chars: 0 };

function openPopover() {
  if (activeTl) activeTl.kill();
  open = true;
  typeProxy.chars = 0;
  urlTyped.textContent = '';

  activeTl = gsap.timeline();

  // Beat 1: compact toolbar retreats as the anchored link popover unfolds from the selection.
  activeTl
    .to(
      miniBar,
      {
        autoAlpha: 0,
        y: 6,
        scale: 0.92,
        duration: 0.28,
        ease: 'power2.in',
      },
      0
    )
    .fromTo(
      popover,
      { autoAlpha: 0, y: 16, scale: 0.88 },
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: POPOVER_OPEN_DURATION,
        ease: 'back.out(1.4)',
      },
      0.1
    )
    .to(
      typeProxy,
      {
        chars: TARGET_URL.length,
        duration: URL_TYPE_DURATION,
        ease: 'none',
        onUpdate() {
          urlTyped.textContent = TARGET_URL.slice(0, Math.round(typeProxy.chars));
        },
      },
      0.28
    )
    .to(
      underline,
      {
        scaleX: 1,
        duration: 0.7,
        ease: 'power3.out',
      },
      0.35
    );

  // Beat 2: destination preview card unfurls and action controls stagger into view.
  const previewAt = 0.96;
  activeTl
    .to(
      urlCursor,
      {
        opacity: 0,
        duration: 0.22,
      },
      previewAt + 0.14
    )
    .to(
      previewWrap,
      {
        height: 'auto',
        opacity: 1,
        duration: PREVIEW_EXPAND_DURATION,
        ease: 'power3.out',
      },
      previewAt
    )
    .to(
      actions,
      {
        opacity: 1,
        y: 0,
        duration: 0.32,
        stagger: ACTION_STAGGER,
        ease: 'power2.out',
      },
      previewAt + 0.14
    )
    .to(
      statusPill,
      {
        opacity: 1,
        duration: 0.28,
        ease: 'power2.out',
      },
      previewAt + 0.28
    );
}

function closePopover() {
  if (activeTl) activeTl.kill();
  open = false;

  activeTl = gsap.timeline();
  activeTl
    .to(
      popover,
      {
        autoAlpha: 0,
        y: 12,
        scale: 0.92,
        duration: 0.34,
        ease: 'power2.in',
      },
      0
    )
    .set(previewWrap, { height: 0, opacity: 0 }, 0.34)
    .set(actions, { opacity: 0, y: 5 }, 0.34)
    .set(statusPill, { opacity: 0 }, 0.34)
    .set(urlCursor, { opacity: 1 }, 0.34)
    .to(
      underline,
      {
        scaleX: 0,
        duration: 0.35,
        ease: 'power2.in',
      },
      0
    )
    .to(
      miniBar,
      {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.36,
        ease: 'power2.out',
      },
      0.22
    );
}

triggerBtn.addEventListener('click', () => {
  if (!open) openPopover();
});
dismissBtn.addEventListener('click', closePopover);
window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    if (open) closePopover();
    else openPopover();
  }
  if (event.key === 'Escape' && open) closePopover();
});
