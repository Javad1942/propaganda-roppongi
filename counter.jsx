import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowDown, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, MapPin } from 'lucide-react';
import { Access, Contact, Directions, Footer, Header, Hours, Photo, Sample, asset, useVenue } from './venue';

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
      <h2 id="gallery-title">{t(<>Inside <em>The Prop</em></>,'店内の様子')}</h2>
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

function Details({v}) {
  const {t,link} = v;
  return <div className="shell details">
    <section id="bar" aria-labelledby="drinks-title">
      <h2 id="drinks-title">{t('Drinks','ドリンク')}</h2>
      <div><p>{t('From a cold draft beer to a Lemon Drop shot: more than 150 drinks, from ¥900.', '生ビールからレモンドロップまで。150種類以上のドリンクを900円から。')}</p>
        <a className="line-link" href={link('menu')}>{t('See the full menu','メニューを見る')}<ArrowRight/></a>
      </div>
    </section>
    <section id="private" aria-labelledby="private-title">
      <h2 id="private-title">{t('Private parties','貸切パーティー')}</h2>
      <div><p>{t('Birthdays, wedding after-parties and farewells for groups of ten or more, with a two-hour free-flow plan.',
        '誕生日や結婚式の二次会、送別会に。10名様から、2時間飲み放題のプランをご用意しています。')}</p>
        <a className="line-link" href={link('parties')}>{t('Plans and estimate','プランと見積もり')}<ArrowRight/></a>
        <Contact v={v}/>
      </div>
    </section>
    <section id="kings" aria-labelledby="kings-title">
      <h2 id="kings-title">{t(<>Shot <em>Kings</em></>,'ショットキング')}</h2>
      <div><p>{t('One guest drank 1,113 shots here in a single year. Meet the champions of 2009 to 2016.',
        '1年間で1,113杯のショットを飲んだお客様も。2009年から2016年の王者たち。')}</p>
        <a className="line-link" href={link('ranking')}>{t('Hall of fame','殿堂入りを見る')}<ArrowRight/></a>
      </div>
    </section>
  </div>;
}

function Landing() {
  const v = useVenue();
  const {t} = v;
  return <div id="home">
    <Header v={v}/>
    <main id="content">
      <section className="hero" aria-labelledby="hero-title">
        <BarScenes v={v}/>
        <div className="hero-body shell">
          <p className="place"><MapPin size={16}/>{t('Roppongi, Tokyo','東京・六本木')} <span/> 2F</p>
          <h1 id="hero-title">{t(<>Meet me<br/><em>upstairs.</em></>,<>六本木の<br/>二階で。</>)}</h1>
          <p className="deck">{t('Shot Bar Propaganda, since 1997.','ショットバー・プロパガンダ　1997年創業')}</p>
          <div className="actions">
            <Directions v={v}/>
            <a className="line-link" href={v.link('menu')}>{t('Drinks menu','ドリンクメニュー')}<ArrowRight/></a>
          </div>
        </div>
      </section>
      <Hours v={v}/>
      <NightRoll v={v}/>
      <Details v={v}/>
      <Sample v={v}/>
      <Access v={v}/>
    </main>
    <Footer v={v}/>
  </div>;
}
createRoot(document.getElementById('root')).render(<Landing/>);
