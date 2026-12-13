import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight, CreditCard, MapPin, Minus, Plus, Ticket, Wallet, X } from 'lucide-react';
import { Button, Glass, Pill, Round } from './ui';
import { Photo, asset, maps } from './venue';

const limit = 8;
const kinds = [
  {name:['General admission','入場券'],price:2500},
  {name:['Entry + one drink','1ドリンク付き入場券'],price:3200}
];
const yen = n => '¥' + n.toLocaleString('en-US');
const countOf = amounts => amounts[0] + amounts[1];
const totalOf = amounts => amounts.reduce((sum,n,i)=>sum + n*kinds[i].price,0);
const steps = ['review','payment','pass'];

// The rehearsal has no account, checkout API, card fields, receipt or scan credential.
// Browser history holds only local, bounded demo choices. It never contains guest data.
function restoredOrder() {
  const saved = history.state?.velvet;
  if (!saved || !Array.isArray(saved.amounts) || saved.amounts.length!==2 ||
      !saved.amounts.every(n=>Number.isInteger(n) && n>=0) || countOf(saved.amounts)>limit ||
      !Number.isInteger(saved.depth) || saved.depth<0 || saved.depth>steps.length ||
      (saved.depth && !countOf(saved.amounts))) return {amounts:[1,0],depth:0,method:0};
  return {...saved,method:saved.method===1?1:0};
}

function useOrder(hash) {
  const [order,setOrder] = useState(restoredOrder);
  const [keyboard,setKeyboard] = useState(true);
  useEffect(() => {
    function restore() {
      setKeyboard(true);
      setOrder(restoredOrder());
    }
    window.addEventListener('popstate',restore);
    window.addEventListener('pageshow',restore);
    return () => {
      window.removeEventListener('popstate',restore);
      window.removeEventListener('pageshow',restore);
    };
  },[hash]);
  function replace(next) {
    history.replaceState({...history.state,velvet:next},'',location.href);
    setOrder(next);
  }
  function advance(e) {
    if (!countOf(order.amounts) || order.depth>=steps.length) return;
    const next = {...order,depth:order.depth+1};
    if (!order.depth) replace(order);
    history.pushState({...history.state,velvet:next},'',location.href);
    setKeyboard(e.detail===0);
    setOrder(next);
  }
  function adjust(i,delta) {
    const amounts=order.amounts.map((n,j)=>i===j?n+delta:n);
    if (amounts[i]>=0 && countOf(amounts)<=limit) replace({...order,amounts});
  }
  return {
    ...order, keyboard, advance, adjust,
    pick: method => replace({...order,method}),
    back: () => history.back(),
    close: () => { if (order.depth) history.go(-order.depth); }
  };
}

function Price({amounts,v}) {
  const count=countOf(amounts);
  return <div className="subtotal" role="status" aria-atomic="true">
    <div>{v.t('Example total','合計金額の例')}<small>{v.t(count===1?'1 ticket':count+' tickets',count+'枚')}</small></div>
    <strong className="order-total">{yen(totalOf(amounts))}</strong>
  </div>;
}

function Selection({v,order,reviewRef}) {
  const {t}=v;
  const count=countOf(order.amounts);
  return <section id="tickets" aria-labelledby="tickets-title">
    <div className="selection-title">
      <h2 id="tickets-title">{v.entry}</h2>
      <p>{t('Example prices in JPY. Choose up to 8 tickets.','料金はサンプルです。合計8枚まで選べます。')}</p>
    </div>
    <div className="types">
      {kinds.map(({name,price},i)=><div className="people" key={name[0]}>
        <div className="type-info">
          <span>{t(...name)}</span>
          <small>{yen(price)} {t('each','／枚')}</small>
        </div>
        <div className="stepper" role="group" aria-label={t(...name)}>
          <Round aria-label={t('Remove one '+name[0].toLowerCase()+' ticket',name[1]+'を1枚減らす')}
            disabled={order.amounts[i]===0} onClick={()=>order.adjust(i,-1)}><Minus/></Round>
          <output aria-label={t(name[0]+' quantity',name[1]+'の枚数')}>{order.amounts[i]}</output>
          <Round aria-label={t('Add one '+name[0].toLowerCase()+' ticket',name[1]+'を1枚増やす')}
            disabled={count>=limit} onClick={()=>order.adjust(i,1)}><Plus/></Round>
        </div>
      </div>)}
    </div>
    <div className="basket">
      <Price v={v} amounts={order.amounts}/>
      <Pill filled ref={reviewRef} className="review" aria-haspopup="dialog" disabled={!count} onClick={order.advance}>
        {count?t('Review selection','選択内容を確認'):t('Choose a ticket','チケットを選択')}<ArrowRight size={19}/>
      </Pill>
    </div>
    <p className="selection-help" role="status">{!count?t('Add a ticket to continue.','チケットを1枚以上選んでください。'):
      count===limit?t('8 selected. Remove one to change types.','上限の8枚です。種類を変えるには枚数を減らしてください。'):
      t('No payment or personal details required.','決済や個人情報の入力は不要です。')}</p>
  </section>;
}

function Review({v,order}) {
  const {t}=v;
  return <>
    <div className="event-strip">
      <img src={asset('weekly_photo1.jpg')} alt="" width="80" height="80" onError={e=>e.target.hidden=true}/>
      <div><strong>Velvet <em>Hours</em></strong><small>{t('Shot Bar Propaganda · 2F','プロパガンダ・六本木 2F')}</small></div>
    </div>
    <div className="review-lines">
      {kinds.map(({name,price},i)=>order.amounts[i]>0 &&
        <div className="line-item" key={name[0]}><div>{t(...name)}
          <small>{order.amounts[i]} × {yen(price)}</small></div>
          <span>{yen(price * order.amounts[i])}</span>
        </div>)}
    </div>
    <Price amounts={order.amounts} v={v}/>
    <Pill filled className="next" onClick={order.advance}>{t('Preview payment','決済画面を見る')}<ArrowRight size={18}/></Pill>
    <Button size="lg" className="sub-action edit" icon={<ArrowLeft/>} onClick={order.close}>{t('Edit tickets','チケットを変更')}</Button>
  </>;
}

function Payment({v,order}) {
  const {t}=v;
  return <>
    <p className="sim-info">{t('Choose a demo method. No money will move and no card details are needed.',
      'デモ用の支払い方法を選んでください。カード情報の入力や実際の決済はありません。')}</p>
    <div className="methods" role="group" aria-label={t('Simulated payment methods','デモ用の支払い方法')}>
      {[[CreditCard,t('Demo card','デモカード')],[Wallet,t('Demo wallet','デモウォレット')]].map(([Icon,label],i)=>
        <button key={i} onClick={()=>order.pick(i)} aria-pressed={order.method===i}><Glass interactive className="method-face">
          <Icon size={22}/>{label}<span>{order.method===i && <Check size={14}/>}</span>
        </Glass></button>)}
    </div>
    <Price v={v} amounts={order.amounts}/>
    <Pill filled className="next" onClick={order.advance}>{t('Simulate payment','決済をシミュレーション')}<ArrowRight size={18}/></Pill>
    <Button size="lg" className="sub-action previous" icon={<ArrowLeft/>} onClick={order.back}>{t('Back to review','確認画面に戻る')}</Button>
  </>;
}

function Pass({v,order}) {
  const {t}=v;
  const [index,setIndex] = useState(0);
  const count=countOf(order.amounts);
  const type=kinds[index<order.amounts[0]?0:1];
  return <>
    <div className="pass-card">
      <div className="pass-top">
        <div><small>{t('Design preview','デザインプレビュー')}</small><strong>Velvet <em>Hours</em></strong></div>
        <img src={asset('propaganda-wordmark.webp')} width="88" height="37" alt="Propaganda" onError={e=>e.target.hidden=true}/>
      </div>
      <div className="pass-stub" role="status" aria-atomic="true">
        <div><small>{t('Sample','サンプル')} {String(index+1).padStart(2,'0')} / {String(count).padStart(2,'0')}</small>
          <b>{t(...type.name)}</b></div>
        <Ticket size={32} aria-hidden="true"/>
      </div>
      <div className="void">{t('Not valid for entry','入場には使えません')}</div>
    </div>
    {count>1 && <div className="pass-controls">
      <Round aria-label={t('Previous sample','前のサンプル')} disabled={!index} onClick={()=>setIndex(index-1)}><ChevronLeft/></Round>
      <span>{t('Ticket '+(index+1)+' of '+count,(index+1)+'枚目 / 全'+count+'枚')}</span>
      <Round aria-label={t('Next sample','次のサンプル')} disabled={index===count-1} onClick={()=>setIndex(index+1)}><ChevronRight/></Round>
    </div>}
    <p className="sim-info">{t('Simulation complete. No charge was made and no tickets were issued.','シミュレーションが完了しました。決済も発券も行われていません。')}</p>
    <Pill filled className="finish" onClick={order.close}>{t('Back to the party','イベントに戻る')}<Check size={18}/></Pill>
  </>;
}

function Checkout({v,order,reviewRef}) {
  const {t}=v;
  const ref=useRef(null);
  const step=steps[order.depth-1];
  const title={review:t('Your selection','選択内容の確認'),payment:t('Payment preview','決済プレビュー'),pass:t('Ticket preview','チケット見本')}[step];
  useLayoutEffect(()=>{
    const node=ref.current,trigger=reviewRef.current;
    node.showModal();
    return ()=>{
      node.close();
      // Chromium can reset focus after the popstate that dismisses a native dialog.
      requestAnimationFrame(()=>{
        if (trigger?.isConnected && document.activeElement===document.body) {
          trigger.focus({preventScroll:true});
        }
      });
    };
  },[reviewRef]);
  useLayoutEffect(()=>{
    ref.current.querySelector('.dialog-body').scrollTop=0;
    ref.current.querySelector('.close').focus({preventScroll:true});
  },[step]);
  return <dialog className={'checkout'+(order.keyboard?' instant':'')} ref={ref} aria-labelledby="review-title" aria-describedby="demo-note"
      onCancel={e=>{e.preventDefault();order.close();}}
      onClick={e=>{if(e.target===ref.current)order.close();}}>
    <Glass variant="regular" className="dialog-glass" aria-hidden="true"/>
    <div className="dialog-body">
      <div className="progress" aria-hidden="true">{steps.map((name,i)=><span key={name} className={i<order.depth?'done':''}/>)}</div>
      <div className="dialog-head">
        <h2 id="review-title" aria-live="polite">{title}</h2>
        <Round className="close" aria-label={t('Close preview','プレビューを閉じる')} onClick={order.close}><X/></Round>
      </div>
      <p className="note" id="demo-note">{v.disclosure}</p>
      <div key={step} data-step={step}>
        {step==='review'?<Review v={v} order={order}/>:step==='payment'?<Payment v={v} order={order}/>:<Pass v={v} order={order}/>}
      </div>
    </div>
  </dialog>;
}

export default function Party({v}) {
  const {t}=v;
  const order=useOrder(v.hash);
  const reviewRef=useRef(null);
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
      <Selection v={v} order={order} reviewRef={reviewRef}/>
    </div>
    {order.depth>0 && <Checkout v={v} order={order} reviewRef={reviewRef}/>}
  </article>;
}
