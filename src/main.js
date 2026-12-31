import { duration } from './duration.js';

for (const el of document.querySelectorAll('[data-since]')) {
  el.textContent = duration(el.dataset.since, null);
}

const root = document.documentElement;
const themeToggle = document.querySelector('.theme');
const darkSwitch = themeToggle.querySelector('input');
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const systemTheme = () => (systemDark.matches ? 'dark' : 'light');

const showTheme = () => { darkSwitch.checked = (root.dataset.theme ?? systemTheme()) === 'dark'; };
showTheme();
systemDark.addEventListener('change', showTheme);

// Only a choice that differs from the system is kept, so switching back
// returns to following the system.
darkSwitch.addEventListener('change', () => {
  const theme = darkSwitch.checked ? 'dark' : 'light';
  const followSystem = theme === systemTheme();
  if (followSystem) delete root.dataset.theme;
  else root.dataset.theme = theme;
  try {
    if (followSystem) localStorage.removeItem('theme');
    else localStorage.setItem('theme', theme);
  } catch {
    // Storage can be blocked; the choice still applies to this visit.
  }
});
themeToggle.hidden = false;

const dialog = document.querySelector('#card');
const front = dialog.querySelector('.front');
const back = dialog.querySelector('.back');
const flip = dialog.querySelector('[data-flip]');

// Half-turns made so far. Counting them, rather than storing the side, lets the
// card keep spinning the way it was swiped.
let turns = 0;

// The side facing away is inert, so it can't be tabbed to or read out.
const turnTo = (count) => {
  turns = count;
  const showBack = turns % 2 !== 0;
  dialog.style.setProperty('--turn', `${turns * 180}deg`);
  front.inert = showBack;
  back.inert = !showBack;
  flip.ariaPressed = String(showBack);
};

flip.addEventListener('click', () => turnTo(turns % 2 ? turns + 1 : turns - 1));

const SWIPE_DISTANCE = 40;
const cardFaces = dialog.querySelector('.card');
let swipeStart = null;

// A second finger means a pinch, and on a zoomed-in page a drag is a pan.
cardFaces.addEventListener('touchstart', ({ touches }) => {
  swipeStart = touches.length === 1 && (window.visualViewport?.scale ?? 1) <= 1.01 ? touches[0] : null;
}, { passive: true });
cardFaces.addEventListener('touchcancel', () => { swipeStart = null; });
cardFaces.addEventListener('touchend', ({ changedTouches: [end] }) => {
  if (!swipeStart) return;
  const x = end.clientX - swipeStart.clientX;
  const y = end.clientY - swipeStart.clientY;
  swipeStart = null;
  // Mostly vertical movement is a scroll.
  if (Math.abs(x) >= SWIPE_DISTANCE && Math.abs(x) > 2 * Math.abs(y)) turnTo(turns + Math.sign(x));
});

dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());

const openCard = document.querySelector('.card-open');
openCard.addEventListener('click', () => {
  turnTo(0);
  dialog.showModal();
});
openCard.hidden = false;
