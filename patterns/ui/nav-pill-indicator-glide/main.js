/**
 * Nav pill indicator. A rounded pill lives behind the links inside the segmented track; on
 * click it glides to the chosen link — x and width tweened together, since labels differ in
 * length — while the label colours cross-fade between the muted base and the ink used on the
 * pill. Re-measured on resize so the pill always lands on its link.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const MOVE_TIME = 2; // seconds the pill takes to glide between links
const EASE = 'power3.inOut';
const PILL_INK = '#10131a'; // label colour while its link is under the pill
const MUTED = '#969eac'; // label colour of every other link
// ---------------------------------------------------------------------------------------------

const track = document.querySelector('[data-links]');
const pill = document.querySelector('[data-pill]');
const links = [...track.querySelectorAll('.link')];
let current = track.querySelector('.is-active') || links[0];

function activate(link, animate) {
  current = link;
  links.forEach((a) => a.classList.toggle('is-active', a === link));
  gsap.to(pill, {
    x: link.offsetLeft,
    width: link.offsetWidth,
    duration: animate ? MOVE_TIME : 0,
    ease: EASE,
    overwrite: true,
  });
  gsap.to(links, {
    color: (i, el) => (el === link ? PILL_INK : MUTED),
    duration: animate ? MOVE_TIME * 0.6 : 0,
    ease: 'power2.inOut',
    overwrite: true,
  });
}

links.forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    if (link !== current) activate(link, true);
  })
);

window.addEventListener('resize', () => gsap.set(pill, { x: current.offsetLeft, width: current.offsetWidth }));

document.fonts.ready.then(() => {
  gsap.set(pill, { x: current.offsetLeft, width: current.offsetWidth });
  gsap.set(links, { color: (i, el) => (el === current ? PILL_INK : MUTED) });
});
