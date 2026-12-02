/**
 * clip-path wipe.
 *
 * A full-screen sheet with slanted edges sweeps in from the left. While it holds, it carries
 * the next section's heading. Then it slides on through the right edge, wiping that heading
 * away with it and uncovering the page that was swapped in underneath. Both edges of the
 * sheet lean the same way, so the wipe reads as one confident diagonal.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const COVER = 0.8; // seconds for the sheet to sweep across and cover the page
const HOLD = 0.45; // seconds the page stays covered with its heading
const EXIT = 0.7; // seconds for the sheet to leave through the far edge
const LEAN = 24; // percent by which each edge leans: its top sits ahead of its bottom
const EASE_COVER = 'power4.inOut';
const EASE_EXIT = 'power3.inOut';
const CARRY = 90; // pixels the heading drifts with the sheet, so it reads as carried
// ---------------------------------------------------------------------------------------------

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A collapsed sheet whose two edges sit at `top` (and `top - LEAN` at the bottom).
const sliver = (top) => `polygon(${top}% 0%, ${top}% 0%, ${top - LEAN}% 100%, ${top - LEAN}% 100%)`;
const HIDDEN = sliver(-LEAN - 6); // just outside the left edge
const COVERED = `polygon(0% 0%, ${100 + LEAN}% 0%, 100% 100%, -${LEAN}% 100%)`;
const GONE = sliver(100 + LEAN); // just outside the right edge

const pages = Object.fromEntries([...document.querySelectorAll('.page[data-page]')].map((page) => [page.dataset.page, page]));
const navLinks = [...document.querySelectorAll('.nav [data-go]')];
const sheet = document.querySelector('.sheet');
const sheetInner = sheet.querySelector('.sheet__inner');
const SHEET = {
  programme: { index: '01', note: 'Lumen · Programme', title: 'Now <em>Showing</em>', sub: 'Week 42 · Three prints, one screen · Doors 18:00' },
  member: { index: '02', note: 'Lumen · Membership', title: 'Member<em>ship</em>', sub: 'Unlimited screenings · Reserved seats · Guests welcome' },
};

let current = 'programme';
let moving = false;

// First visit only: headline lines rise from their masks and the poster unclips.
function enter(page) {
  const frame = page.querySelector('[data-frame]');
  return gsap
    .timeline()
    .fromTo(frame, { clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)', duration: 1.1, ease: 'power3.inOut' }, 0)
    .fromTo(frame.querySelector('img'), { scale: 1.22 }, { scale: 1, duration: 1.5, ease: 'power3.out' }, 0)
    .fromTo(
      page.querySelectorAll('[data-line]'),
      { yPercent: 115, autoAlpha: 0 },
      { yPercent: 0, autoAlpha: 1, duration: 1.1, ease: 'power4.out', stagger: 0.09 },
      0.05,
    )
    .fromTo(
      page.querySelectorAll('[data-in]'),
      { y: 24, autoAlpha: 0 },
      { y: 0, autoAlpha: 1, duration: 0.9, ease: 'power3.out', stagger: 0.06 },
      0.2,
    );
}

// While the intro attribute is present the first page's content is held back by CSS. It is
// removed when the first entrance ends, after which every page is simply visible.
const finishIntro = () => delete document.documentElement.dataset.intro;

function goTo(name) {
  if (moving || !pages[name] || name === current) return;
  const from = pages[current];
  const to = pages[name];
  const copy = SHEET[name];

  navLinks.forEach((link) => link.classList.toggle('is-active', link.dataset.go === name));
  sheet.querySelector('[data-sheet-index]').textContent = copy.index;
  sheet.querySelector('[data-sheet-note]').textContent = copy.note;
  sheet.querySelector('[data-sheet-title]').innerHTML = copy.title;
  sheet.querySelector('[data-sheet-sub]').textContent = copy.sub;

  if (reduceMotion) {
    from.hidden = true;
    to.hidden = false;
    document.documentElement.dataset.page = name;
    current = name;
    return;
  }

  moving = true;
  const covered = COVER;
  const leaving = COVER + HOLD;

  gsap.set(sheet, { visibility: 'visible' });

  gsap
    .timeline({
      onComplete() {
        moving = false;
      },
    })
    // Cover: the leading edge opens out of the left edge while the trailing edge waits.
    .fromTo(sheet, { clipPath: HIDDEN }, { clipPath: COVERED, duration: COVER, ease: EASE_COVER }, 0)
    .fromTo(sheetInner, { x: -CARRY }, { x: 0, duration: COVER, ease: 'power3.out' }, 0)
    .to(from, { xPercent: -5, duration: COVER, ease: 'power2.inOut' }, 0)
    // Swap pages only once fully covered. The next page waits slightly enlarged.
    .call(
      () => {
        from.hidden = true;
        to.hidden = false;
        gsap.set(to, { scale: 1.05 });
        document.documentElement.dataset.page = name;
        current = name;
      },
      null,
      covered,
    )
    // Leave: the whole sheet slides on, so its trailing edge wipes the heading away.
    .to(sheetInner, { x: CARRY, duration: EXIT, ease: EASE_EXIT }, leaving)
    .to(sheet, { clipPath: GONE, duration: EXIT, ease: EASE_EXIT }, leaving)
    .to(to, { scale: 1, duration: EXIT * 1.3, ease: 'power3.out' }, leaving)
    .set(sheet, { visibility: 'hidden' })
    .set([from, to], { clearProps: 'transform' });
}

document.querySelectorAll('[data-go]').forEach((trigger) => {
  trigger.addEventListener('click', (event) => {
    event.preventDefault();
    goTo(trigger.dataset.go);
  });
});

if (reduceMotion) finishIntro();
else document.fonts.ready.then(() => enter(pages.programme).eventCallback('onComplete', finishIntro));
