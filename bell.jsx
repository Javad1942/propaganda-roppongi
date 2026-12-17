// The bar's hand bell, hung at the end of the lantern string. Ring it at the bar and you buy everyone a shot.
// Two Blender layers (blender/bell.py): the body, and the clapper under it that swings on its own pivot.
// While a finger holds it the bell follows the finger; let go and a damped pendulum takes over, seeded with
// the release speed. The clapper is its own pendulum hanging inside; when it strikes the lip hard enough,
// the bell rings: the lanterns light from the bell along the string and a shot fills under every hour.
import React, { useEffect, useRef, useState } from 'react';
import frame from './preview/assets/bell/frame.json';
import { asset } from './venue';

const W0 = 7.4, C0 = 2 * .13 * W0;         // the bell: about 850 ms a swing, settles in a few seconds
const W1 = 11, C1 = 2 * .06 * W1, R = 2.2;  // the clapper: shorter, freer, pushed by the bell's own swing
const LIMIT = .56, PHI = .24, BOUNCE = .35, STRIKE = 1.6, TAP = 3.3;   // a tap rings it; the first-view sway does not
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A small hand bell, synthesised: a few inharmonic partials that die away at their own rates.
let audio = null;
function chime(strength) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const now = audio.currentTime, out = audio.createGain(); out.gain.value = .16 * Math.min(1, strength); out.connect(audio.destination);
    for (const [ratio, amp, decay] of [[1, 1, 1.8], [2.32, .42, 1.2], [2.76, .5, .95], [5.4, .22, .55], [8.93, .1, .3]]) {
      const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 1175 * ratio;
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(amp, now + .004); g.gain.exponentialRampToValueAtTime(.0001, now + decay);
      o.connect(g).connect(out); o.start(now); o.stop(now + decay + .05);
    }
  } catch { /* no sound is fine */ }
}

export function Bell({v, cheering, onRing}) {
  const {t} = v;
  const wrap = useRef(null), hang = useRef(null), clapper = useRef(null), button = useRef(null);
  const [sound, setSound] = useState(() => { try { return localStorage.getItem('bell-sound') === 'on'; } catch { return false; } });
  const live = useRef({th:0, w:0, ps:0, pw:0, held:false, quiet:false, raf:0, last:0, dir:1});
  const ring = useRef(() => {}); ring.current = strength => { if (sound) chime(strength); if (!cheering) onRing(); };

  // The cord ties on at the height of the last lantern's hook.
  useEffect(() => {
    const box = wrap.current; if (!box) return;
    const place = () => {
      const spot = document.querySelector('.string li:last-child .spot'); if (!spot) return;
      const s = spot.getBoundingClientRect(), b = box.getBoundingClientRect();
      box.style.setProperty('--tie', Math.max(0, s.top - b.top - s.width * .31).toFixed(1) + 'px');
    };
    place();
    const watch = new ResizeObserver(place); watch.observe(box); watch.observe(document.querySelector('.string') || box);
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    const s = live.current, node = hang.current, ball = clapper.current;
    const draw = () => { node.style.transform = `rotate(${-s.th}rad)`; ball.style.transform = `rotate(${-(s.ps - s.th)}rad)`; };
    function step(dt, alpha) {
      // the clapper hangs from the bell, so the bell's swing throws it the other way
      const pa = -W1 * W1 * Math.sin(s.ps) - C1 * (s.pw - s.w) - R * alpha;
      s.pw += pa * dt; s.ps += s.pw * dt;
      const phi = s.ps - s.th;
      if (Math.abs(phi) > PHI) {
        const side = Math.sign(phi), rel = s.pw - s.w;
        s.ps = s.th + side * PHI;
        if (Math.sign(rel) === side) {
          if (Math.abs(rel) > STRIKE && !s.quiet) ring.current(Math.abs(rel) / 6);
          s.pw = s.w - BOUNCE * rel;
        }
      }
    }
    function tick(ms) {
      const dt = Math.min(.05, (ms - (s.last || ms)) / 1000 || 1 / 60); s.last = ms;
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (let i = 0; i < n; i++) {
        if (s.held) { step(h, s.alpha || 0); continue; }
        const a = -W0 * W0 * Math.sin(s.th) - C0 * s.w;
        s.w += a * h; s.th += s.w * h; step(h, a);
      }
      draw();
      const still = !s.held && Math.abs(s.th) < .002 && Math.abs(s.w) < .01 && Math.abs(s.ps) < .003 && Math.abs(s.pw) < .02;
      if (still) { s.th = s.w = s.ps = s.pw = 0; s.quiet = false; s.raf = 0; s.last = 0; draw(); return; }
      s.raf = requestAnimationFrame(tick);
    }
    s.run = () => { if (!s.raf) { s.last = 0; s.raf = requestAnimationFrame(tick); } };
    // Once, when it first comes into view, it sways a little by itself: a hint that it moves.
    const seen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || reduce()) return;
      seen.disconnect();
      setTimeout(() => { if (!s.held && !s.raf) { s.quiet = true; s.w = 1.05; s.run(); } }, 1200);
    }, {threshold:.8}) : null;       // an older browser just skips the hint
    seen?.observe(node);
    return () => { cancelAnimationFrame(s.raf); s.raf = 0; seen?.disconnect(); };
  }, []);

  // Drag: the angle from the tie to the finger, less where it was first held. Rubber band past 32°.
  function down(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const s = live.current;
    if (reduce()) return;
    const box = wrap.current.getBoundingClientRect(), pivot = {x:box.left + box.width / 2, y:box.top + (parseFloat(getComputedStyle(wrap.current).getPropertyValue('--tie')) || 0)};
    const angle = ev => Math.atan2(ev.clientX - pivot.x, Math.max(8, ev.clientY - pivot.y));
    const grab = angle(e) - s.th, t0 = performance.now(), x0 = e.clientX, y0 = e.clientY;
    let moved = false, prev = s.th, prevT = t0, prevW = 0;
    s.held = true; s.quiet = false; s.run();
    button.current.setPointerCapture?.(e.pointerId);
    const move = ev => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) moved = true;
      if (!moved) return;
      let th = angle(ev) - grab;
      if (Math.abs(th) > LIMIT) th = Math.sign(th) * Math.min(.8, LIMIT + (Math.abs(th) - LIMIT) * .25);
      const now = performance.now(), dt = Math.max(.008, (now - prevT) / 1000);
      const w = (th - prev) / dt; s.w = s.w * .4 + w * .6; s.alpha = Math.max(-220, Math.min(220, (s.w - prevW) / dt));
      prevW = s.w; prev = th; prevT = now; s.th = th;
    };
    const up = ev => {
      button.current.removeEventListener('pointermove', move); button.current.removeEventListener('pointerup', up); button.current.removeEventListener('pointercancel', up);
      s.held = false; s.alpha = 0;
      if (performance.now() - prevT > 80) s.w = 0;            // held still before letting go
      s.w = Math.max(-9, Math.min(9, s.w));
      if (!moved && ev.type === 'pointerup' && performance.now() - t0 < 400) {
        const r = button.current.getBoundingClientRect();
        s.w += (ev.clientX < r.left + r.width / 2 ? 1 : -1) * TAP;   // push it away from where you tapped
      }
      s.run();
    };
    button.current.addEventListener('pointermove', move); button.current.addEventListener('pointerup', up); button.current.addEventListener('pointercancel', up);
  }
  // Keyboard, and every click that isn't a pointer gesture.
  function click(e) {
    if (e.detail !== 0) return;                                  // pointer clicks were handled on pointerdown
    const s = live.current;
    if (reduce()) { ring.current(.8); return; }
    if (Math.abs(s.w) < .5) s.dir = -s.dir; else s.dir = Math.sign(s.w);   // at rest: the other way each time; swinging: along the swing
    s.quiet = false; s.w += s.dir * TAP; s.run();
  }
  function tapReduced(e) { if (reduce() && e.detail !== 0) ring.current(.8); }
  const toggle = () => { const on = !sound; setSound(on); try { localStorage.setItem('bell-sound', on ? 'on' : 'off'); } catch { /* private mode */ } if (on) chime(.7); };

  const src = (layer, h) => asset(`bell/${layer}-${h}.webp`);
  return <>
    <div className="bell" ref={wrap} style={{'--px':frame.pivot[1], '--cx':frame.clapper[0] * 100 + '%', '--cy':frame.clapper[1] * 100 + '%'}}>
      <i className="bell-tie" aria-hidden="true"/>
      <p className={'bell-cheer' + (cheering ? ' on' : '')} aria-hidden="true">{t('A shot for everyone!', 'みんなに一杯！')}</p>
      <div className="bell-hang" ref={hang}>
        <i className="bell-drop" aria-hidden="true"/>
        <button type="button" className="bell-body" ref={button} onPointerDown={down} onClick={e => { click(e); tapReduced(e); }}
          aria-label={t('Ring the bell', 'ベルを鳴らす')} aria-describedby="bell-note">
          <img ref={clapper} className="bell-clapper" src={src('clapper', 1024)} srcSet={`${src('clapper', 512)} 256w, ${src('clapper', 1024)} 512w`} sizes="(max-width: 760px) 76px, 110px" alt="" draggable="false"/>
          <img className="bell-shell" src={src('body', 1024)} srcSet={`${src('body', 512)} 256w, ${src('body', 1024)} 512w`} sizes="(max-width: 760px) 76px, 110px" alt="" draggable="false"/>
        </button>
      </div>
    </div>
    <p className="bell-note" id="bell-note">
      <b>{t('Shake it.', '鳴らしてみる。')}</b> {t('Ring the bell at the bar and you buy everyone a shot.', 'お店でベルを鳴らすと、店内のみんなにショットを一杯ずつおごるのがルール。')}
      <button type="button" className="bell-sound" aria-pressed={sound} onClick={toggle}>{sound ? t('Sound on', '音あり') : t('Sound off', '音なし')}</button>
    </p>
    <p className="sr" aria-live="polite">{cheering ? t('A shot for everyone!', 'みんなに一杯！') : ''}</p>
  </>;
}
