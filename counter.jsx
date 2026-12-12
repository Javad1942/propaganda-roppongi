import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { Access, Contact, Directions, Footer, Header, Photo, Sample, asset, useVenue } from './venue';
import { QuickBar, Status, Tonight, useTokyo } from './tonight';
import { kings, menu, party } from './house-data';

// A single stationary concept photograph. Request the venue fallback only on failure.
function BarScenes({v}) {
  const [attempt, setAttempt] = useState(0);
  const {t} = v;
  return <>
    <div className="panorama" aria-hidden="true">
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
  ['weekly_photo1.jpg', 'Under the lanterns', '提灯の下で', 'A crowd at the bar under red paper lanterns', '赤い提灯の下でにぎわうバーカウンター'],
  ['store_photo2.jpg', 'Behind the bar', 'バックバー', 'Rows of bottles and beer taps behind the counter', 'カウンターの奥に並ぶボトルとビールサーバー'],
  ['weekly_photo3.jpg', 'A toast', '乾杯', 'Friends raising their glasses', 'グラスを合わせて乾杯する様子'],
  ['weekly_photo2.jpg', 'On the floor', 'フロアの風景', 'Guests on the floor beneath a row of glowing lanterns', '提灯が並ぶフロアで過ごす人々']
];
const carouselSupported = typeof IntersectionObserver === 'function' && typeof ResizeObserver === 'function';
const number = n => String(n).padStart(2,'0');

function NightRoll({v}) {
  const {ja,t} = v;
  const [viewport, api] = useEmblaCarousel({
    active:carouselSupported, align:'start', duration:23, breakpoints:{'(prefers-reduced-motion: reduce)':{duration:0}}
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
  return <section id="gallery" className="shell gallery" aria-labelledby="gallery-title" aria-roledescription={t('carousel','カルーセル')}>
    <div className="gallery-intro">
      <h2 id="gallery-title">{t('Inside the bar','店内の様子')}</h2>
      <p>{t('Pull up a stool under the red lanterns. If you’ve got a song in mind, ask for it at the bar.',
      '赤い提灯の下、カウンターで一杯。聴きたい曲があれば、スタッフにリクエストしてみてください。')}</p>
    </div>
    <div className="gallery-frame" ref={frame}>
      <div ref={viewport} id="roll-track" tabIndex={0} role="group" aria-label={t('Bar photos','店内写真')} onKeyDown={onKey}>
        <div className="album-track">
          {photos.map(([file,en,jp,alt,altJa],n) =>
            <div className="album-slide" hidden={!carouselSupported && n!==index} key={file} aria-hidden={n!==index}>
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
        <button className="circle" aria-controls="roll-track" aria-label={t('Previous photo','前の写真')} disabled={index===0}
          onClick={e => choose(index-1,!e.detail)}><ArrowLeft/></button>
        <button className="circle" aria-controls="roll-track" aria-label={t('Next photo','次の写真')} disabled={index===photos.length-1}
          onClick={e => choose(index+1,!e.detail)}><ArrowRight/></button>
      </div>
    </div>
    <div className="film" role="group" aria-label={t('Choose a photo','写真を選ぶ')}>
      {photos.map(([file,en,jp],n) => <button key={file} aria-label={ja ? jp : en} aria-controls="roll-track"
        aria-current={index===n?'true':undefined} onClick={e => choose(n,!e.detail)}>
        <span aria-hidden="true">{number(n+1)}</span>
      </button>)}
    </div>
  </section>;
}

// A short pour list. Names only: the prices come from the same data as the full menu.
const picks = ['Kirin Ichiban draft','Lemon Drop (shaken)','Moscow Mule','Samurai Bomb','The Macallan 12 years','Patrón'];
const tiers = menu.flatMap(s => s.groups).flatMap(g => g.tiers || []);
const pours = picks.map(name => {
  const tier = tiers.find(x => x.items.some(([en]) => en === name));
  const [en,jp] = tier.items.find(([en]) => en === name);
  return [en.replace(' (shaken)',''), jp.replace('（シェイク）',''), tier.price];
});
const yen = n => '¥' + n.toLocaleString('en-US');

function Drinks({v}) {
  const {t,ja,link} = v;
  return <section id="bar" className="drinks shell" aria-labelledby="drinks-title">
    <div className="drinks-photo">
      <Photo file="store_photo2.jpg" loading="lazy" alt={t('Backlit bottle shelves and beer taps behind the counter','明かりに照らされたボトル棚とビールサーバー')}
        fallback={t('Photo unavailable','写真を表示できません')}/>
    </div>
    <div className="drinks-copy">
      <h2 id="drinks-title">{t('Over 150 drinks, from ¥900','150種類以上、900円から')}</h2>
      <ul className="pours">
        {pours.map(([en,jp,price]) => <li key={en}><span>{ja ? jp : en}</span><b>{yen(price)}</b></li>)}
      </ul>
      <a className="line-link" href={link('menu')}>{t('See the full menu','メニューを見る')}<ArrowRight/></a>
    </div>
  </section>;
}

// 正 is how Japan counts in fives, one stroke per shot. 下 is its first three strokes.
function Kings({v}) {
  const {t,link} = v;
  const [year,name,shots] = kings.reduce((a,b) => b[2] > a[2] ? b : a);
  const tally = '正'.repeat(Math.floor(shots/5)) + ['','一','丅','下','止'][shots%5];
  return <section id="kings" className="tally" aria-labelledby="kings-title">
    <div className="shell tally-row">
      <div className="tally-copy">
        <h2 id="kings-title"><span className="tally-number">{shots.toLocaleString('en-US')}</span>{' '}{t('shots in one year','杯。1年間のショット記録')}</h2>
        <p>{t(<>{name} set the bar’s record in {year}. In Japan you count in fives with the five strokes of <span lang="ja">正</span>, so here is every single shot.</>,
          <>{year}年、{name}さんが打ち立てた店の最高記録。「正」の字で一杯ずつ数えると、こうなります。</>)}</p>
        <a className="line-link" href={link('ranking')}>{t('Meet the Shot Kings','歴代ショットキングを見る')}<ArrowRight/></a>
      </div>
      <p className="tally-wall" lang="ja" aria-hidden="true">{tally}</p>
    </div>
  </section>;
}

function Private({v}) {
  const {t,link} = v;
  return <section id="private" className="private shell" aria-labelledby="private-title">
    <div className="private-copy">
      <h2 id="private-title">{t('Bring the whole party','貸切パーティー')}</h2>
      <p>{t('Birthdays, wedding after-parties and farewells, with two hours of free-flow drinks.','誕生日、結婚式の二次会、送別会に。2時間飲み放題のプランです。')}</p>
      <dl className="private-facts">
        <div><dt>{t('Men','男性')}</dt><dd>{yen(party.men)}</dd></div>
        <div><dt>{t('Women','女性')}</dt><dd>{yen(party.women)}</dd></div>
        <div><dt>{t('Guests','人数')}</dt><dd>{party.minimum}–{party.standing}</dd></div>
      </dl>
      <a className="line-link" href={link('parties')}>{t('Plans and estimate','プランと見積もり')}<ArrowRight/></a>
      <Contact v={v}/>
    </div>
    <div className="private-photo">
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
            <a className="line-link" href={v.link('menu')}>{t('Drinks menu','ドリンクメニュー')}<ArrowRight/></a>
          </div>
        </div>
      </section>
      <Tonight v={v} now={now}/>
      <NightRoll v={v}/>
      <Drinks v={v}/>
      <Kings v={v}/>
      <Private v={v}/>
      <Sample v={v}/>
      <Access v={v}/>
    </main>
    <Footer v={v}/>
    <QuickBar v={v} now={now}/>
  </div>;
}
createRoot(document.getElementById('root')).render(<Landing/>);
