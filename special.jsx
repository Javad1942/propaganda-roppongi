import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useData } from './data';
import { asset } from './venue';

const HEX = /^#[0-9a-f]{6}$/i;
const yen = n => '¥' + n.toLocaleString('en-US');

// The bar sets tonight's shot from the admin (preview/assets/data/shot-of-the-day.json). The section shows it only on
// the night it was set for, and only when its layers make sense; a sample is labelled and always shown in the preview.
function usable(d, date) {
  if (!d || !Array.isArray(d.name) || !Array.isArray(d.layers) || !d.layers.length) return false;
  if (!d.layers.every(l => HEX.test(l.color) && +l.share > 0 && Array.isArray(l.name))) return false;
  return d.sample === true || d.date === date;
}

export function ShotOfDay({v, now}) {
  const d = useData('shot-of-the-day');
  return usable(d, now.date) ? <Special v={v} d={d}/> : null;
}

function Special({v, d}) {
  const {t, ja} = v;
  const pick = pair => ja ? pair[1] || pair[0] : pair[0];
  const art = useRef(null), canvas = useRef(null), bars = useRef([]), api = useRef(null), mod = useRef(null);
  const [mode, setMode] = useState('poster');           // poster, then pour (WebGL) or still (drawn once without it)
  const [poured, setPoured] = useState(false);
  const layers = d.layers.slice(0, 4);

  // the layer bars beside the glass fill with it, bottom first
  const level = (value, drink) => drink.list.forEach((l, i) => bars.current[i]?.style.setProperty('--fill', Math.max(0, Math.min(1, (value - l.from) / l.share)).toFixed(3)));

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gone = false, watch;
    const still = m => {
      if (gone) return;
      setMode('still');
      m.stillShot({canvas:canvas.current, root:asset('shot/'), drink:m.recipe(layers)}).catch(() => setMode('poster'));
      bars.current.forEach(b => b?.style.setProperty('--fill', 1));
    };
    import('./shot.js').then(m => {
      if (gone) return;
      mod.current = m;
      try {
        api.current = m.pourShot({canvas:canvas.current, root:asset('shot/'), drink:m.recipe(layers), reduced, onLevel:level,
          onFail:() => still(m),
          onReady:() => {
            if (gone) return;
            setMode('pour');
            if (reduced) { api.current.fill(); setPoured(true); return; }
            // pour once, when most of the glass is on screen (at once, where the browser can't tell)
            if (typeof IntersectionObserver !== 'function') { api.current.pour(); setTimeout(() => !gone && setPoured(true), 2600); return; }
            watch = new IntersectionObserver(e => {
              if (!e[0].isIntersecting) return;
              watch.disconnect(); api.current.pour(); setTimeout(() => !gone && setPoured(true), 2600);
            }, {threshold:.4});
            watch.observe(art.current);
          }});
      } catch { still(m); }
    }).catch(() => {});
    return () => { gone = true; watch?.disconnect(); api.current?.dispose(); api.current = null; };
  }, []);

  // the bar changed the drink while the page was open
  useEffect(() => { if (mod.current && api.current) api.current.change(mod.current.recipe(layers)); }, [d]);

  const again = () => { api.current?.pour(); setPoured(false); setTimeout(() => setPoured(true), 2600); };
  const top = [...layers].reverse();
  return <section id="special" className="special shell" aria-labelledby="special-title">
    <div className="special-copy">
      <h2 id="special-title" className="rise">{t('Shot of the Day','本日のショット')}</h2>
      <p className="special-deck">{t('Tonight only. Off the menu.','今夜だけの裏メニュー。')}</p>
      <p className="special-name" lang={ja ? 'ja' : 'en'}>{pick(d.name)}</p>
      {d.about_drink && <p className="special-about">{pick(d.about_drink)}</p>}
      <ol className="special-layers" aria-label={t('Layers, top to bottom','上から順に')}>
        {top.map((l, i) => <li key={i} style={{'--c':l.color, '--share':Math.max(.12, +l.share)}}>
          <i ref={el => bars.current[layers.length - 1 - i] = el} aria-hidden="true"/>{pick(l.name)}
        </li>)}
      </ol>
      <p className="special-order">
        {+d.price > 0 && <b>{yen(+d.price)}</b>}
        <span>{t('Ask for it at the bar','カウンターでご注文ください')}</span>
      </p>
      {d.sample && <p className="special-note">{t('A sample shot. The bar posts the real one each night.','サンプルです。本物は毎晩お店が更新します。')}</p>}
    </div>
    <figure ref={art} className={'special-art ' + mode}>
      <img src={asset('shot/poster.webp')} alt="" loading="lazy" decoding="async" width="1200" height="1200"/>
      <canvas ref={canvas} role="img" aria-label={t(`A shot glass of ${pick(d.name)} on the bar, lanterns glowing behind`,`バーカウンターの${pick(d.name)}のショットグラス、後ろに提灯の明かり`)}/>
      {mode === 'pour' && <button type="button" className={'special-again' + (poured ? ' on' : '')} onClick={again} tabIndex={poured ? 0 : -1} aria-hidden={!poured}>
        <RotateCcw aria-hidden="true"/>{t('Pour again','もう一度注ぐ')}
      </button>}
    </figure>
  </section>;
}
