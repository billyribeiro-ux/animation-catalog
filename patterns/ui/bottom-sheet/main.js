/**
 * Bottom sheet. Clicking a photo fills the sheet with that photo's details, fades a scrim in
 * and slides the sheet up from the bottom edge on a strong out-curve. Its picture and text
 * rise in behind, a short stagger after the sheet itself. The scrim, the close button or
 * Escape slide it back down and hide both layers once they are out of the way.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const RISE = 0.75; // seconds for the sheet to come up
const DROP = 0.45; // seconds for it to go back down
const SCRIM = 0.5; // seconds for the scrim to fade in
const STAGGER = 0.05; // seconds between blocks of the sheet's content
const EASE_UP = 'power4.out';
const EASE_DOWN = 'power3.in';
// ---------------------------------------------------------------------------------------------

// [title, place, time, camera, file] for each photo in the album, in grid order.
const ALBUM = [
  ['Tram 28 at Miradouro', 'Alfama', '12 Oct 2026 · 18:42', 'X-T5 · 33 mm · f/2', '24.6 MP · 8.4 MB'],
  ['Arcs above the door', 'Baixa', '12 Oct 2026 · 09:15', 'X-T5 · 23 mm · f/4', '24.6 MP · 7.9 MB'],
  ['River from the bridge', 'Ponte 25 de Abril', '13 Oct 2026 · 07:50', 'X-T5 · 56 mm · f/5.6', '24.6 MP · 9.1 MB'],
  ['Market crates', 'Mercado da Ribeira', '13 Oct 2026 · 11:30', 'X-T5 · 33 mm · f/2.8', '24.6 MP · 8.0 MB'],
  ['Linen and shadow', 'Baixa', '14 Oct 2026 · 15:05', 'X-T5 · 90 mm · f/2', '24.6 MP · 8.6 MB'],
  ['Tiles, blue series', 'Palácio Fronteira', '15 Oct 2026 · 10:10', 'X-T5 · 56 mm · f/4', '24.6 MP · 9.3 MB'],
  ['Signal on the line', 'Alcântara', '15 Oct 2026 · 19:35', 'X-T5 · 33 mm · f/1.4', '24.6 MP · 8.8 MB'],
  ['Night bloom', 'Jardim da Estrela', '16 Oct 2026 · 21:10', 'X-T5 · 56 mm · f/1.8', '24.6 MP · 8.2 MB'],
  ['Funicular at Graça', 'Graça', '16 Oct 2026 · 17:20', 'X-T5 · 23 mm · f/4', '24.6 MP · 7.7 MB'],
  ['Dunes at Guincho', 'Cascais', '17 Oct 2026 · 08:45', 'X-T5 · 33 mm · f/8', '24.6 MP · 7.6 MB'],
  ['Halftone wall', 'Museu do Azulejo', '17 Oct 2026 · 13:05', 'X-T5 · 90 mm · f/2.8', '24.6 MP · 8.5 MB'],
  ['Last light in Alfama', 'Alfama', '17 Oct 2026 · 19:50', 'X-T5 · 23 mm · f/2.8', '24.6 MP · 9.0 MB'],
];

const scrim = document.querySelector('[data-scrim]');
const sheet = document.querySelector('[data-sheet]');
const parts = gsap.utils.toArray('[data-part]');
const photos = gsap.utils.toArray('[data-photo]');
const field = (name) => sheet.querySelector(`[data-${name}]`);
let open = false;
let timeline = null;

function fill(photo) {
  const [title, place, time, camera, file] = ALBUM[Number(photo.dataset.photo)];
  field('art').src = photo.querySelector('img').src;
  field('title').textContent = title;
  field('place').textContent = place;
  field('time').textContent = time;
  field('camera').textContent = camera;
  field('file').textContent = file;
  field('desc').textContent = `Taken in ${place} on ${time}. Added to the shared album by Ana Ribeiro; prints up to A2 stay sharp at 300 dpi.`;
}

function show(photo) {
  open = true;
  fill(photo);
  timeline?.kill();
  timeline = gsap
    .timeline()
    .set([scrim, sheet], { visibility: 'visible' })
    .fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: SCRIM, ease: 'power2.out' }, 0)
    .fromTo(sheet, { yPercent: 100 }, { yPercent: 0, duration: RISE, ease: EASE_UP }, 0.04)
    .fromTo(parts, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out', stagger: STAGGER }, 0.22);
}

function hide() {
  if (!open) return;
  open = false;
  timeline?.kill();
  timeline = gsap
    .timeline()
    .to(sheet, { yPercent: 100, duration: DROP, ease: EASE_DOWN }, 0)
    .to(scrim, { autoAlpha: 0, duration: 0.32, ease: 'power2.out' }, 0.08)
    .set([scrim, sheet], { visibility: 'hidden' });
}

photos.forEach((photo) => photo.addEventListener('click', () => (open ? hide() : show(photo))));
document.querySelector('[data-close]').addEventListener('click', hide);
scrim.addEventListener('click', hide);
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hide();
});
