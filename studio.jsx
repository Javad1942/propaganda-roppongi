import {ArrowRight,ArrowUpRight,ArrowDown,ChevronLeft,ChevronRight} from 'lucide-react';
﻿import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Button, Stepper, Dialog, Glass} from 'glisse';

const asset = name => '../assets/' + name;
const yen = amount => '¥' + amount.toLocaleString('en-US');
const photos = ['weekly_photo2.jpg', 'weekly_photo1.jpg', 'store_photo4.jpg'];
const map = 'https://www.google.com/maps?cid=4595415016639323247';

function App() {
  const [route,setRoute] = useState(location.hash);
  const [ja,setJa] = useState(()=>new URLSearchParams(location.search).get('lang')==='ja');
  const [photo,setPhoto] = useState(0);
  const [menu,setMenu] = useState(false);
  const [review,setReview] = useState(false);
  const [qty,setQty] = useState(1);
  const t = (en,jp) => ja ? jp : en;
  const party = route === '#party';
  useEffect(()=>{
    const update = () => {setRoute(location.hash);setMenu(false);setReview(false)};
    window.addEventListener('hashchange',update);
    return ()=>window.removeEventListener('hashchange',update);
  },[]);
  useEffect(()=>{
    if(route==='#schedule'||route==='#access') document.getElementById(route.slice(1))?.scrollIntoView();
    else window.scrollTo(0,0);
  },[route]);
  useEffect(()=>{document.documentElement.lang=ja?'ja':'en';document.title=(party?'Velvet Hours':'Propaganda')+' · Roppongi'},[party,ja]);
  function go(hash) {
    setMenu(false);
    if(location.hash!==hash) location.hash=hash;
    else if(hash==='#schedule'||hash==='#access') document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0,0);
  }
  const access = <section id="access" className="access page"><div><p className="kicker">六本木 / ROPPONGI</p><h2>{t('Access','アクセス')}</h2><p>{t('Three minutes from Roppongi Station.','六本木駅から徒歩3分。')}</p><address>{t('Your Roppongi 2F, 3-14-9 Roppongi, Minato-ku','東京都港区六本木3-14-9 ユア六本木2F')}</address><a className="map" href={map}>{t('Open in Maps','地図を開く')} <ArrowUpRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></a></div><img loading="lazy" src={asset('store_photo1.jpg')} alt={t('Wooden Propaganda sign at the bar','プロパガンダの木製看板')}/></section>;

  return <><header className="mast"><button className="menu-trigger" onClick={()=>setMenu(true)} aria-haspopup="dialog"><i/> MENU</button><a className="logo" href={party ? (ja ? "../counter/?lang=ja" : "../counter/") : "#home"} aria-label="Propaganda home"><img src={asset('propaganda-wordmark.png')} alt="Propaganda Shot Bar"/></a><Button variant="filled" style={{color:"#171409"}} size="md" tint="#ffca12" onClick={()=>go('#schedule')}>EVENT</Button></header>
  <main>{party ? <>
    <div className="party-layout page"><div className="artwork"><img data-glisse-backdrop="" src={asset('bar-poster.jpg')} alt="Propaganda Shot Bar"/><div className="art-caption"><span>DISCO / HOUSE</span><strong>Velvet Hours</strong></div></div>
    <article className="event-copy"><p className="kicker">2026.12.18 FRI　/　22:00 JST</p><h1>Velvet Hours</h1><p>{t('From disco to house under the red lights of Roppongi. Meet us upstairs at Propaganda.','六本木の赤い灯りの下で、ディスコからハウスへ。2階のプロパガンダでお待ちしています。')}</p>
    <section id="tickets"><img className="ticket-backdrop" data-glisse-backdrop="" src={asset('song-request.webp')} alt=""/><Glass className="ticket-panel" variant="clear" tint="rgba(18,12,16,.69)" style={{borderRadius:20,'--lg-blur':'11px'}}><h2>{t('Tickets','チケット')}</h2><div className="row"><span>{t('General admission','一般入場')}</span><b>¥2,500</b></div><div className="row"><span>{t('Guests','人数')}　<b>{qty}</b></span><Stepper aria-label={t('Ticket quantity','チケット枚数')} min={1} max={8} value={qty} onValueChange={setQty} size="lg"/></div><div className="row"><span>{t('Total','合計')}</span><b aria-live="polite">{yen(qty*2500)}</b></div><Button variant="filled" style={{color:"#171409"}} size="lg" tint="#ffca12" onClick={()=>setReview(true)}>{t('Review tickets','購入内容を確認')} <ArrowUpRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></Button><p className="demo">{t('Sample event · Preview checkout','サンプルイベント・購入プレビュー')}</p></Glass></section></article></div>{access}
    <div className="mobile-buy"><Glass style={{borderRadius:28,padding:'5px 5px 5px 18px'}}><span>¥2,500</span><Button variant="filled" style={{color:"#171409"}} tint="#ffca12" onClick={()=>document.getElementById('tickets').scrollIntoView()}>{t('Select tickets','チケットを選ぶ')} <ArrowDown size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></Button></Glass></div>
  </> : <>
    <section className="hero"><img className="scene" data-glisse-backdrop="" src={asset(photos[photo])} alt={t('Inside Propaganda shot bar in Roppongi','六本木のショットバー・プロパガンダ店内')}/><h1 className="sr">Propaganda Shot Bar · Roppongi</h1>
    <div className="hero-actions"><a href="#schedule"><span><ArrowRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></span>{t('Event schedule','イベント情報')}</a><a href="#access"><span><ArrowUpRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></span>{t('Access','アクセス')}</a></div><div className="photo-controls"><Glass variant="clear" style={{borderRadius:24,padding:'0 4px'}}><button aria-label={t('Previous photo','前の写真')} onClick={()=>setPhoto((photo+2)%3)}><ChevronLeft size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></button><output aria-live="polite">0{photo+1} / 03</output><button aria-label={t('Next photo','次の写真')} onClick={()=>setPhoto((photo+1)%3)}><ChevronRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></button></Glass></div></section>
    <section id="schedule" className="page schedule"><p className="kicker">{t('Roppongi, Tokyo · Since 1997','東京・六本木 · 1997年創業')}</p><h2>{t('Upcoming event','イベント情報')}</h2><article className="listing"><a className="poster-thumb" href="#party"><img src={asset('bar-seal.jpg')} alt="Velvet Hours"/></a><div><time>12.18　FRI　22:00 JST</time><h3><a href="#party">Velvet Hours</a></h3><p>Disco / House</p><p className="demo">{t('Sample event','サンプルイベント')}</p></div><a className="ticket-link" href="#party">{t('Tickets','チケット')}　<ArrowUpRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></a></article></section>{access}
  </>}</main>
  <footer><img src={asset('propaganda-wordmark.png')} alt="Propaganda"/><span>ROPPONGI · TOKYO</span><button onClick={()=>setJa(!ja)}>{t('日本語','EN')}</button></footer>
  <Dialog open={menu} onOpenChange={setMenu} title={t('Menu','メニュー')}><nav className="menu-list">{[['#home',t('Home','ホーム')],['#schedule',t('Event schedule','イベント情報')],['#access',t('Access','アクセス')]].map(([hash,label])=><button key={hash} onClick={()=>go(hash)}>{label} <ArrowUpRight size={18} aria-hidden="true" style={{verticalAlign:"middle"}}/></button>)}<button onClick={()=>{setJa(!ja);setMenu(false)}}>{t('日本語','EN')}</button></nav></Dialog>
  <Dialog open={review} onOpenChange={setReview} title={t('Your tickets','チケット内容')} description={'Velvet Hours · 12.18 · 22:00 JST'} actions={<Button onClick={()=>setReview(false)}>{t('Back to party','イベントに戻る')}</Button>}><p>{qty} × ¥2,500 = <strong>{yen(qty*2500)}</strong></p><p>{t('Preview only. No payment or ticket issued.','プレビューです。決済や発券は行われません。')}</p></Dialog></>;
}
createRoot(document.getElementById('app')).render(<App/>);

