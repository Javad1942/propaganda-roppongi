// Weighted wheel scrolling for mouse users. Touch, keyboard and reduced motion keep the browser's own scrolling.
import Lenis from 'lenis';

let lenis = null, gliding = false, watching = false;
export const isGliding = () => gliding;

// Moves the page to a position: gliding for a mouse or a finger, at once for the keyboard.
export function goTo(top, instant) {
  if (lenis && !instant) lenis.scrollTo(top, {duration:1.05, easing:x => 1 - Math.pow(1 - x, 4)});
  else { if (lenis) lenis.scrollTo(top, {immediate:true}); else scrollTo({top, behavior:instant ? 'instant' : 'smooth'}); }
}

// Chromium redraws the bend of every piece of glass on each scrolled frame, which halves the frame rate.
// The bend rests while the page moves and returns when it stops; frost, tint and rim stay throughout.
function restGlass() {
  if (watching) return;
  watching = true;
  const root = document.documentElement;
  let timer;
  addEventListener('scroll', () => {
    if (!timer) root.dataset.glisseRefraction = 'off';
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; delete root.dataset.glisseRefraction; }, 180);
  }, {passive:true});
}

export function startSmooth() {
  restGlass();
  if (lenis || matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  lenis = new Lenis({lerp:.092, autoRaf:true, prevent:node => !!node.closest?.('dialog')});
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[href^="#"]');
    // Keyboard presses (detail 0) and new-tab clicks stay native, so focus moves with the jump.
    if (!a || !e.detail || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const hash = a.getAttribute('href'), target = document.getElementById(hash.slice(1));
    if (!target) return;
    e.preventDefault();
    gliding = true;
    if (hash !== location.hash) {
      const oldURL = location.href;
      history.pushState(null, '', hash);
      dispatchEvent(new HashChangeEvent('hashchange', {oldURL, newURL:location.href}));
    }
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
    const top = hash === '#home' ? 0 : target.getBoundingClientRect().top + scrollY - pad;
    lenis.scrollTo(top, {duration:1.15, easing:x => 1 - Math.pow(1 - x, 4), onComplete:() => { gliding = false; }});
    setTimeout(() => { gliding = false; }, 1300);
  });
}
