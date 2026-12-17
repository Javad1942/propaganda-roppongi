import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { Pill, Round } from './ui';
import { goTo } from './smooth';
import { Access, Contact, Directions, Footer, Header, Photo, Sample, asset, useVenue } from './venue';
import { QuickBar, Status, Tonight, useTokyo } from './tonight';
import { menu } from './house-data';
import { useData } from './data';
import { ShotOfDay } from './special';

// The lanterns load after the first paint. Without WebGL, or with data saver on, the page shows Blender stills instead.
function Lanterns() {
  const ref = useRef(null);
  useEffect(() => {
    const doc = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const flat = () => doc.classList.add('no3d','awake');
    if (navigator.connection?.saveData) return flat();
    const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
    idle(() => import('./scene.js').then(s => s.hang({canvas:ref.current, root:asset('lantern/'), reduced})).catch(flat));
    const late = setTimeout(() => doc.classList.add('awake'), 3500);
    return () => clearTimeout(late);
  }, []);
  return <canvas ref={ref} className="lanterns" aria-hidden="true"/>;
}

// A single stationary concept photograph. Request the venue fallback only on failure.
function BarScenes({v}) {
  const [attempt, setAttempt] = useState(0);
  const {t} = v;
  return <>
    <div className="panorama" aria-hidden="true"><i className="dusk"/>
      {attempt < 2 && <img key={attempt} fetchPriority="high" alt=""
        width={attempt ? 900 : 1536} height={attempt ? 600 : 1024}
        src={asset(attempt ? 'store_photo4.jpg' : 'song-request.webp')}
        onError={() => setAttempt(attempt+1)}/>}
    </div>
    <div className="hero-foot shell">
      <a href="#gallery"><ArrowDown size={17}/>{t('Inside the bar','店内を見る')}</a>
      <small>{v.preview}{attempt === 0 && <><span> / </span>{t('AI concept image','AIによるイメージ画像')}</>}</small>
    </div>
  </>;
}

const photos = [
  ['store_photo4.jpg', 'At the counter', 'カウンター席', 'Bar stools below the lantern and illuminated bottle shelves', '提灯とボトル棚の明かりが照らすカウンター席'],
  ['night-round.jpg', 'A round for the room', 'みんなに一杯', 'The bartender pours along the counter while the whole room raises its glasses', 'グラスを掲げる客席に、バーテンダーがカウンター越しに注いでいく'],
  ['weekly_photo1.jpg', 'Under the lanterns', '提灯の下で', 'A crowd at the bar under red paper lanterns', '赤い提灯の下でにぎわうバーカウンター'],
  ['night-shots.jpg', 'Shots, lined up', '並んだショット', 'A tray of shots, each with a slice of lemon, on the bar', 'レモンを添えたショットグラスが並ぶトレー'],
  ['store_photo3.jpg', 'The long bar', 'ロングカウンター', 'A long wooden counter with a globe and lit bottle shelves', '地球儀が置かれた長い木のカウンターと明るいボトル棚'],
  ['night-full-house.jpg', 'A full house', '満員の夜', 'Every stool taken along the counter, neon over the bottles', 'ネオンが灯るボトル棚の前、満席のカウンター'],
  ['weekly_photo3.jpg', 'A toast', '乾杯', 'Friends raising their glasses', 'グラスを合わせて乾杯する様子'],
  ['night-lantern.jpg', 'Lantern light', '提灯の灯り', 'A red paper lantern glowing in the dark', '暗がりに灯る赤い提灯'],
  ['store_photo6.jpg', 'Before the crowd', '開店前の静けさ', 'The empty room with bar stools, a brick counter and a green neon sign', 'スツールとレンガのカウンター、緑のネオンが見える無人の店内'],
  ['weekly_photo5.jpg', 'A night to celebrate', 'お祝いの夜', 'A star balloon beside a row of glowing lanterns', '灯る提灯の列と星形のバルーン'],
  ['weekly_photo2.jpg', 'On the floor', 'フロアの風景', 'Guests on the floor beneath a row of glowing lanterns', '提灯が並ぶフロアで過ごす人々']
];
const carouselSupported = typeof IntersectionObserver === 'function' && typeof ResizeObserver === 'function';
// The 3D walk needs WebGL and motion. Everyone else gets the plain carousel, which is complete on its own.
const canWalk = carouselSupported && !navigator.connection?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches
  && typeof WebGL2RenderingContext === 'function';
const number = n => String(n).padStart(2,'0');

function NightRoll({v}) {
  const {ja,t} = v;
  const [walk,setWalk] = useState(canWalk);
  const section = useRef(null);
  const touch = useRef(null);
  const [viewport, api] = useEmblaCarousel({
    active:carouselSupported && !walk, align:'start', duration:23, breakpoints:{'(prefers-reduced-motion: reduce)':{duration:0}}
  });
  const [index,setIndex] = useState(0);
  const [near,setNear] = useState(false);
  const [lit,setLit] = useState(false);
  const [loaded,setLoaded] = useState(false);
  const frame = useRef(null);
  useEffect(() => {
    if (!api || !carouselSupported) return;
    const sync = () => setIndex(api.selectedScrollSnap());
    sync();
    api.on('select',sync).on('reInit',sync);
    return () => { api.off('select',sync).off('reInit',sync); };
  }, [api]);

  useEffect(() => {
    if (!walk) return;
    const node = section.current, root = document.documentElement;
    const flat = () => /\b(no3d|flat)\b/.test(root.className) && setWalk(false);
    // Follows the scroll on its own, so the captions are right before the 3D has loaded too.
    const step = () => {
      const area = node.getBoundingClientRect(), room = area.height - node.firstElementChild.offsetHeight;
      setIndex(Math.min(photos.length - 1, Math.max(0, Math.round(-area.top / room * (photos.length - 1)) || 0)));
    };
    const watch = new MutationObserver(flat);
    watch.observe(root, {attributes:true, attributeFilter:['class']});
    addEventListener('scroll', step, {passive:true});
    step();
    flat();
    return () => { watch.disconnect(); removeEventListener('scroll', step); };
  }, [walk]);
  useEffect(() => {
    const node = frame.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!carouselSupported) {
      setNear(true);
      setLit(true);
      return;
    }
    let visible = false;
    const preload = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setNear(true); preload.disconnect(); }
    }, {rootMargin:'140px 0px'});
    const reveal = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .32;
      check();
    }, {threshold:[0,.32]});
    function check() {
      if (reduce.matches || (visible && !document.hidden)) {
        setLit(true);
        reveal.disconnect();
      }
    }
    preload.observe(node);
    reveal.observe(node);
    check();
    document.addEventListener('visibilitychange',check);
    reduce.addEventListener('change',check);
    return () => {
      preload.disconnect();
      reveal.disconnect();
      document.removeEventListener('visibilitychange',check);
      reduce.removeEventListener('change',check);
    };
  }, []);
  function choose(n,keyboard) {
    if (n<0 || n>=photos.length) return;
    if (!carouselSupported) return setIndex(n);
    if (walk) {
      const area = section.current.getBoundingClientRect();
      return goTo(area.top + scrollY + (area.height - section.current.firstElementChild.offsetHeight) * n / (photos.length - 1), keyboard);
    }
    const instant = keyboard || Math.abs(index-n)>1 || matchMedia('(prefers-reduced-motion: reduce)').matches;
    api?.scrollTo(n,instant);
  }
  function onKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') choose(index+1,true);
    else if (e.key === 'ArrowLeft') choose(index-1,true);
    else if (e.key === 'Home') choose(0,true);
    else if (e.key === 'End') choose(photos.length-1,true);
    else return;
    e.preventDefault();
  }
  const caption = photos[index][ja ? 2 : 1];
  // A sideways swipe also steps through the walk.
  const swipe = walk ? {
    onTouchStart:e => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; },
    onTouchEnd:e => {
      const [x,y] = touch.current || [0,0], dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.6) choose(index + (dx < 0 ? 1 : -1));
    }
  } : {};
  return <section id="gallery" ref={section} className={'gallery' + (walk ? ' walk' : '')} style={{'--prints':photos.length}} aria-labelledby="gallery-title" aria-roledescription={t('carousel','カルーセル')}>
    <div className="shell walk-stage" {...swipe}>
    <div className="gallery-intro">
      <h2 id="gallery-title" className="rise">{t('Inside the bar','店内の様子')}</h2>
      <p>{t('Pull up a stool under the red lanterns. If you’ve got a song in mind, ask for it at the bar.',
      '赤い提灯の下、カウンターで一杯。聴きたい曲があれば、スタッフにリクエストしてみてください。')}</p>
    </div>
    <div className={'gallery-frame' + (walk ? '' : ' rise')} ref={frame}>
      <div ref={viewport} id="roll-track" tabIndex={0} role="group" aria-label={t('Bar photos','店内写真')} onKeyDown={onKey}>
        <div className="album-track">
          {photos.map(([file,en,jp,alt,altJa],n) =>
            <div className="album-slide" data-photo={asset(file)} hidden={!carouselSupported && n!==index} key={file} aria-hidden={n!==index}>
              {near && (n===index || (lit && Math.abs(n-index)===1)) && <Photo file={file} alt={ja?altJa:alt} draggable={false}
                className={n===0 && index===0 && !(lit && loaded) ? 'warm' : ''}
                fetchPriority={n===index?'auto':'low'} decoding="async" onLoad={n===0 ? () => setLoaded(true) : undefined}
                fallback={t('Photo unavailable','写真を表示できません')}/>}
            </div>)}
        </div>
      </div>
    </div>
    <div className="album-foot">
      <div className="album-label" role="status" aria-atomic="true">
        <span>{number(index+1)} <i>/</i> {number(photos.length)}</span><span>{caption}</span>
      </div>
      <div className="roll-controls">
        <Round aria-controls="roll-track" aria-label={t('Previous photo','前の写真')} disabled={index===0}
          onClick={e => choose(index-1,!e.detail)}><ArrowLeft/></Round>
        <Round aria-controls="roll-track" aria-label={t('Next photo','次の写真')} disabled={index===photos.length-1}
          onClick={e => choose(index+1,!e.detail)}><ArrowRight/></Round>
      </div>
    </div>
    <div className="film" role="group" aria-label={t('Choose a photo','写真を選ぶ')}>
      {photos.map(([file,en,jp],n) => <button key={file} aria-label={ja ? jp : en} aria-controls="roll-track"
        aria-current={index===n?'true':undefined} onClick={e => choose(n,!e.detail)}>
        <span aria-hidden="true">{number(n+1)}</span>
      </button>)}
    </div>
    </div>
  </section>;
}

// A short pour list. Names only: the prices come from the same data as the full menu.
const picks = ['Lemon Drop','Moscow Mule','Kirin draft','Jäger Bomb','Tokyo Iced Tea','Yamazaki'];
const tiers = menu.flatMap(s => s.groups).flatMap(g => g.tiers || []);
const pours = picks.map(name => {
  const tier = tiers.find(x => x.items.some(([en]) => en === name));
  const [en,jp] = tier.items.find(([en]) => en === name);
  return [en, jp, tier.price];
});
const yen = n => '¥' + n.toLocaleString('en-US');

function Drinks({v}) {
  const {t,ja,link} = v;
  return <section id="bar" className="drinks shell" aria-labelledby="drinks-title">
    <div className="drinks-photo drift">
      <Photo file="store_photo2.jpg" loading="lazy" alt={t('Backlit bottle shelves and beer taps behind the counter','明かりに照らされたボトル棚とビールサーバー')}
        fallback={t('Photo unavailable','写真を表示できません')}/>
    </div>
    <div className="drinks-copy">
      <h2 id="drinks-title" className="rise">{t('Over 150 drinks, from ¥1,000','150種類以上、1,000円から')}</h2>
      <ul className="pours">
        {pours.map(([en,jp,price]) => <li key={en}><span>{ja ? jp : en}</span><b>{yen(price)}</b></li>)}
      </ul>
      <Pill href={link('menu')}>{t('See the full menu','メニューを見る')}<ArrowRight/></Pill>
    </div>
  </section>;
}

// 正 is how Japan counts in fives, one stroke per shot. 下 is its first three strokes.
function Kings({v}) {
  const {t,link} = v;
  const {champions, month} = useData('kings');
  const [year,name,shots] = champions.reduce((a,b) => b[2] > a[2] ? b : a);
  const tally = '正'.repeat(Math.floor(shots/5)) + ['','一','丅','下','止'][shots%5];
  const total = shots.toLocaleString('en-US');
  return <section id="kings" className="tally" aria-labelledby="kings-title">
    <div className="tally-hold"><div className="shell tally-row">
      <div className="tally-copy">
        <h2 id="kings-title" className="rise"><span className="tally-number"><span className="sr">{total}</span><span className="tally-count" aria-hidden="true">{total}</span></span>{' '}{t('shots in one year','杯。1年間のショット記録')}</h2>
        <p>{t(<>{name} set the bar’s record in {year}. In Japan you count in fives with the five strokes of <span lang="ja">正</span>, so here is every single shot.</>,
          <>{year}年、{name}さんが打ち立てた店の最高記録。「正」の字で一杯ずつ数えると、こうなります。</>)}</p>
        <div className="tally-actions">
          <Pill href={link('ranking')}>{t('Meet the Shot Kings','歴代ショットキングを見る')}<ArrowRight/></Pill>
          <a className="line-link" href={link('ranking', '#month')}>{t(`This month: ${month.rows[0][0]} leads with ${month.rows[0][1]}`,`今月のトップ：${month.rows[0][0]}（${month.rows[0][1]}杯）`)}</a>
        </div>
      </div>
      <div className="tally-pin"><p className="tally-wall" lang="ja" aria-hidden="true" data-shots={shots}>{tally}</p></div>
      <i className="perch" aria-hidden="true"/>
    </div></div>
  </section>;
}

function Private({v}) {
  const {t,link} = v;
  return <section id="private" className="private shell" aria-labelledby="private-title">
    <div className="private-copy">
      <h2 id="private-title" className="rise">{t('Bring the whole party','貸切パーティー')}</h2>
      <p>{t('Birthdays, wedding after-parties and farewells, for up to 120 guests. Tell the bar your night and it puts the plan and price together with you.',
        '誕生日、結婚式の二次会、送別会に。最大120名様まで。ご希望の日をお知らせいただければ、プランと料金をご相談のうえご案内します。')}</p>
      <Pill filled href={link('parties', '#enquiry-title')}>{t('Message us about a party','パーティーの相談をする')}<ArrowRight/></Pill>
      <Contact v={v}/>
    </div>
    <div className="private-photo drift">
      <Photo file="store_photo5.jpg" loading="lazy" alt={t('Black leather booth behind a rope, with a small red table','ロープで仕切られた黒い革のソファ席と赤いテーブル')}
        fallback={t('Photo unavailable','写真を表示できません')}/>
    </div>
  </section>;
}

function Landing() {
  const v = useVenue();
  const {t} = v;
  const now = useTokyo();
  return <div id="home">
    <Lanterns/>
    <Header v={v}/>
    <main id="content">
      <section className="hero" aria-labelledby="hero-title">
        <BarScenes v={v}/>
        <div className="hero-body shell">
          <p className="place"><MapPin size={16}/>{t('Roppongi, Tokyo','東京・六本木')} <span/> 2F</p>
          <h1 id="hero-title">{t(<>Meet me<br/><em>upstairs.</em></>,<>六本木の<br/>二階で。</>)}</h1>
          <p className="deck">{t('Shot Bar Propaganda, since 1997.','ショットバー・プロパガンダ　1997年創業')}<Status v={v} now={now}/></p>
          <div className="actions">
            <Directions v={v}/>
            <Pill href={v.link('menu')}>{t('Drinks menu','ドリンクメニュー')}<ArrowRight/></Pill>
          </div>
        </div>
      </section>
      <Tonight v={v} now={now}/>
      <ShotOfDay v={v} now={now}/>
      <NightRoll v={v}/>
      <Drinks v={v}/>
      <Kings v={v}/>
      <Private v={v}/>
      <Sample v={v}/>
      <div className="gather" aria-hidden="true"><i className="perch"/></div>
      <Access v={v}/>
    </main>
    <Footer v={v}/>
    <QuickBar v={v} now={now}/>
  </div>;
}
createRoot(document.getElementById('root')).render(<Landing/>);
