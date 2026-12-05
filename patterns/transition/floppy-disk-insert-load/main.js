/**
 * Floppy disk insert and load transition.
 *
 * Clicking the disk sends it gliding across the desk to the tower's slot, then it
 * foreshortens into the groove and disappears behind the front panel, ending half-inserted.
 * The drive clunks, the amber LED blinks, and the read head steps across its track window
 * while the LCD counts tracks. When the volume mounts, the green LED lights, the old view
 * leaves through a brief CRT flicker, and the archive view boots in with a stagger.
 */
import gsap from 'gsap';

// --- Tunables ---------------------------------------------------------------------------------
const GLIDE = 0.5;        // seconds for the disk to glide to the slot
const INSERT = 0.28;      // seconds to foreshorten into the groove
const INSERT_END = 0.34;  // scaleX the disk keeps, so it stays half-inserted
const READ = 0.85;        // seconds the read head takes to cross the track
const TRACKS = 39;        // track count shown on the LCD
const MOUNT_AT = 1.72;    // second the volume mounts (green LED, LCD text)
const EXIT_AT = 1.85;     // second the old view starts leaving
const ENTER_AT = 1.95;    // second the archive view starts arriving
const BOOT_STAGGER = 0.07; // seconds between booting elements
// ---------------------------------------------------------------------------------------------

const disk = document.querySelector('[data-disk]');
const tower = document.querySelector('[data-tower]');
const slot = document.querySelector('[data-slot]');
const head = document.querySelector('[data-head]');
const readout = document.querySelector('[data-readout]');
const ledRed = document.querySelector('[data-led-red]');
const ledGreen = document.querySelector('[data-led-green]');
const crt = document.querySelector('[data-crt]');
const libraryView = document.querySelector('.view--library');
const archiveView = document.querySelector('.view--archive');

const read = { v: 0 };

function renderRead() {
  const track = Math.max(0, Math.min(TRACKS, Math.round(read.v * TRACKS)));
  const pad = String(track).padStart(2, '0');
  readout.textContent = read.v >= 1 ? 'MOUNTED · NIGHTSHIFT.DSK' : `TRK ${pad}/${TRACKS} · RD`;
}

function resetStage() {
  gsap.set(disk, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, transformOrigin: '100% 50%', autoAlpha: 1, zIndex: 3 });
  gsap.set(head, { x: 0, opacity: 0 });
  gsap.set(ledRed, { opacity: 0 });
  gsap.set(ledGreen, { opacity: 0 });
  gsap.set(crt, { opacity: 0 });
  gsap.set(libraryView, { autoAlpha: 1, scale: 1, yPercent: 0 });
  gsap.set(archiveView, { autoAlpha: 0, scale: 1.03 });
  gsap.set('[data-boot]', { autoAlpha: 0, y: 16 });
  read.v = 0;
  readout.textContent = 'NO DISK';
}

resetStage();

const tl = gsap.timeline({ paused: true });

function insert() {
  if (tl.isActive()) return;
  resetStage();

  // Where the disk must land: right edge against the groove, centred on it vertically.
  const towerBox = tower.getBoundingClientRect();
  const diskBox = disk.getBoundingClientRect();
  const grooveX = towerBox.left + towerBox.width * 0.1 + 8;
  const grooveY = towerBox.top + towerBox.height * 0.48;
  const dx = grooveX + 8 - diskBox.right;
  const dy = grooveY - (diskBox.top + diskBox.height / 2);

  tl.to(disk, { x: dx, y: dy, rotation: -1.5, duration: GLIDE, ease: 'power2.inOut' }, 0)
    .set(disk, { zIndex: 1 }, GLIDE - 0.06)
    .to(disk, { scaleX: INSERT_END, rotation: 0, duration: INSERT, ease: 'power2.in' }, GLIDE)
    .to(tower, { y: 3, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, GLIDE + INSERT)
    .to(ledRed, { opacity: 1, duration: 0.05 }, GLIDE + INSERT)
    .to(head, { opacity: 1, duration: 0.06 }, GLIDE + INSERT + 0.1)
    .to(head, { x: () => head.parentElement.clientWidth * 0.78, duration: READ, ease: 'steps(9)' }, GLIDE + INSERT + 0.16)
    .to(read, { v: 1, duration: READ, ease: 'steps(9)', onUpdate: renderRead }, GLIDE + INSERT + 0.16)
    .to(ledRed, { opacity: 0.25, duration: 0.09, yoyo: true, repeat: 9, ease: 'none' }, GLIDE + INSERT + 0.16)
    .to(ledRed, { opacity: 0, duration: 0.05 }, MOUNT_AT)
    .to(ledGreen, { opacity: 1, duration: 0.06 }, MOUNT_AT)
    .call(renderRead, null, MOUNT_AT)
    .to(libraryView, { autoAlpha: 0, scale: 0.97, yPercent: -3, duration: 0.45, ease: 'power2.in' }, EXIT_AT)
    .fromTo(crt, { opacity: 0.45 }, { opacity: 0, duration: 0.28, ease: 'steps(3)', immediateRender: false }, ENTER_AT)
    .fromTo(archiveView, { autoAlpha: 0, scale: 1.03 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power2.out', immediateRender: false }, ENTER_AT)
    .fromTo(
      '[data-boot]',
      { autoAlpha: 0, y: 16 },
      { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: BOOT_STAGGER, immediateRender: false },
      ENTER_AT + 0.1
    );
  tl.play(0);
}

function eject() {
  tl.pause(0);
  resetStage();
}

disk.addEventListener('click', insert);
document.querySelector('.back-btn').addEventListener('click', eject);
