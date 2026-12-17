import React from 'react';
import { ArrowLeft, ArrowUpRight, CreditCard, MapPin, ShieldCheck } from 'lucide-react';
import { Pill } from './ui';
import { Photo, maps } from './venue';
import { useData } from './data';

// Tickets are sold on Square, through the bar's own payment link. This page never sees a card or a name.
function Tickets({v}) {
  const {t} = v;
  const {square} = useData('site');
  return <section id="tickets" aria-labelledby="tickets-title">
    <div className="selection-title">
      <h2 id="tickets-title">{v.entry}</h2>
      <p>{t('Tickets are sold on Square, the bar’s payment page. The price and ticket types are shown there before you pay.',
        'チケットはお店の決済ページ（Square）で販売しています。料金と券種はお支払い前にSquareで確認できます。')}</p>
    </div>
    <div className="basket square">
      <Pill filled href={square.tickets} target="_blank" rel="noreferrer"><CreditCard size={19}/>{t('Buy tickets on Square','Squareでチケットを購入')}<ArrowUpRight size={18}/></Pill>
    </div>
    <p className="selection-help"><ShieldCheck size={16}/> {t('Opens Square in a new tab. You pay on Square; this site never sees your card.',
      '新しいタブでSquareが開きます。お支払いはSquare上で行われ、このサイトがカード情報を扱うことはありません。')}</p>
  </section>;
}

export default function Party({v}) {
  const {t}=v;
  return <article id="party" className="party">
    <div className="party-layout">
      <div className="print">
        <Photo file="weekly_photo1.jpg" fetchPriority="high" alt="" fallback={t('Photo unavailable','写真を表示できません')}/>
        <div className="poster-meta">
          <a className="back" href="#schedule"><ArrowLeft size={17}/>{t('Sample schedule','日程のサンプル')}</a>
          <small>{v.preview}</small>
        </div>
        <div className="print-copy">
          <small className="genre">{t('Disco / House','ディスコ / ハウス')}</small>
          <h1 lang="en">Velvet <em>Hours</em></h1>
          <a className="event-location" href={maps} rel="noreferrer" target="_blank"><MapPin size={16}/>{t('Shot Bar Propaganda · Roppongi, 2F','プロパガンダ・六本木 2F')}<ArrowUpRight size={15}/></a>
          <p>{v.disclosure}</p>
        </div>
      </div>
      <Tickets v={v}/>
    </div>
  </article>;
}
